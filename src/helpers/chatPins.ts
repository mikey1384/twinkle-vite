export interface ChatPin {
  id: number;
  messageId: number;
  content: string;
  userId: number;
  username: string;
  timeStamp: number;
  pinnedAt: number;
  pinnedBy: number;
  pinnedByUsername: string;
  topicId: number;
  subchannelId: number;
  fileName?: string;
  isLumineSender?: boolean;
}

export interface ChatPinScope {
  channelId: number;
  subchannelId: number;
  topicId: number;
}

export interface ChatPinSnapshot extends ChatPinScope {
  revision: number;
  canManage: boolean;
  pins: ChatPin[];
  pinnedMessageIds: number[];
  total: number;
  nextCursor: number | null;
}

export interface ChatPinHistory {
  jumpKey?: number;
  messageId: number;
  messages: any[];
  hasOlder: boolean;
  hasNewer: boolean;
}

export function chatPinAuthorLabel(
  pin: Pick<ChatPin, 'username' | 'isLumineSender'>
) {
  return pin.isLumineSender ? 'Lumine' : pin.username;
}

export function chatPinPreview(pin: Pick<ChatPin, 'content' | 'fileName'>) {
  return (
    pin.content?.trim() ||
    (pin.fileName ? `Attachment: ${pin.fileName}` : 'Message')
  );
}

export function mergePinPage(
  current: ChatPinSnapshot | null,
  incoming: ChatPinSnapshot,
  append = false
) {
  if (current && incoming.revision < current.revision) return current;
  if (!append || !current || incoming.revision !== current.revision)
    return incoming;
  const pins = new Map(
    [...current.pins, ...incoming.pins].map((pin) => [
      Number(pin.messageId),
      pin
    ])
  );
  return {
    ...incoming,
    pins: [...pins.values()]
      .filter((pin) =>
        incoming.pinnedMessageIds.includes(Number(pin.messageId))
      )
      .sort((a, b) => b.id - a.id)
  };
}

type PinHistoryPage = Pick<
  ChatPinHistory,
  'messages' | 'hasOlder' | 'hasNewer'
>;

/**
 * Merges a paginated page into a detached pin-history window. Returns null
 * when a newer page reaches the live latest messages: there is nothing left
 * to browse, so the chat must return to its live list instead of trapping the
 * user in a detached copy of it.
 */
export function mergePinHistoryPage(
  current: ChatPinHistory,
  page: PinHistoryPage,
  direction: 'older' | 'newer'
): ChatPinHistory | null {
  if (direction === 'newer' && !page.hasNewer) return null;
  return {
    ...current,
    messages: sortHistoryMessages([...current.messages, ...page.messages]),
    ...(direction === 'older'
      ? { hasOlder: page.hasOlder }
      : { hasNewer: page.hasNewer })
  };
}

/**
 * After a socket gap, a window that already reaches the latest messages
 * returns to live chat; a window still detached in older history is refreshed
 * in place. Never re-jump to the pinned anchor: that discards every page the
 * user scrolled through and drags them back to the original pin.
 */
export function pinHistoryReconnectAction(
  history: ChatPinHistory | null
): 'none' | 'exit' | 'refresh' {
  if (!history) return 'none';
  if (!history.hasNewer) return 'exit';
  return history.messages.length ? 'refresh' : 'none';
}

// The server's cursor page size for /chat/pins/context.
export const PIN_HISTORY_PAGE_SIZE = 20;

/**
 * 403 (access revoked) and 404 (the pinned anchor was deleted or hidden) are
 * the server's definitive answer for every cursor read of a pin window: the
 * window must be cleared. Anything else (network, 5xx, a revision race) is
 * transient and keeps the window on screen.
 */
export function isDefinitivePinHistoryDenial(error: unknown) {
  const status = Number((error as { status?: unknown } | null)?.status);
  return status === 403 || status === 404;
}

/**
 * A jump whose context already reaches the newest messages hands off to the
 * live list immediately (highlighting the requested target there); only a
 * window with newer messages beyond it stays detached.
 */
export function pinJumpDestination(
  result: Pick<ChatPinHistory, 'hasNewer'>
): 'live' | 'history' {
  return result.hasNewer ? 'history' : 'live';
}

/**
 * Re-reads exactly the message range currently displayed (newest to oldest,
 * using cursor pages so the server never re-centers on the anchor) and
 * returns the refreshed window. jumpKey, the anchor and the newer edge are
 * preserved, so the view never scrolls back to the original pin. Messages
 * that were deleted or hidden during the gap disappear.
 *
 * The whole window is revalidated: the page budget scales with the window
 * size, so deep history is never left unverified. If the budget is still
 * exhausted (or the server stops making progress), rows that could not be
 * verified are dropped rather than kept, and hasOlder lets the reader page
 * back to them from verified ground.
 */
export async function reloadPinHistoryWindow({
  history,
  loadPage,
  maxPages
}: {
  history: ChatPinHistory;
  loadPage: (input: {
    cursor: number;
    direction: 'older';
  }) => Promise<PinHistoryPage | null>;
  maxPages?: number;
}): Promise<ChatPinHistory | null> {
  const ids = history.messages.map((message) => Number(message.id));
  if (!ids.length) return history;
  const newest = Math.max(...ids);
  const oldest = Math.min(...ids);
  // Enough pages for every displayed row plus rows revealed during the gap.
  const budget =
    maxPages ?? Math.ceil(ids.length / PIN_HISTORY_PAGE_SIZE) * 2 + 5;
  const fetched: any[] = [];
  let cursor = newest + 1;
  // Lowest id whose range [coveredDownTo, newest] has been re-read.
  let coveredDownTo = Infinity;
  // Whether anything exists below the displayed window (null = unknown).
  let olderBeyond: boolean | null = null;
  for (let page = 0; page < budget; page++) {
    const result = await loadPage({ cursor, direction: 'older' });
    if (!result) return null;
    fetched.push(...result.messages);
    const last = result.messages[result.messages.length - 1];
    if (!result.hasOlder || !last) {
      coveredDownTo = -Infinity;
      olderBeyond = fetched.some((message) => Number(message.id) < oldest);
      break;
    }
    const lastId = Number(last.id);
    // A page that does not move the cursor older can never finish.
    if (!(lastId < cursor)) break;
    coveredDownTo = lastId;
    if (coveredDownTo <= oldest) {
      olderBeyond = true;
      break;
    }
    cursor = coveredDownTo;
  }
  return applyPinHistoryRefresh(history, { fetched, coveredDownTo, olderBeyond });
}

/**
 * Revalidates the window as one consistent read. Each page is read without
 * per-page retries; if any edit, deletion or hide arrived while any page was
 * in flight (the chat revision moved), the entire window is read again from
 * the newest edge so no earlier page can reinstall a stale row. getHistory
 * returns the latest displayed window (or null once it was replaced).
 */
export async function reloadPinHistoryWindowAtRevision({
  getHistory,
  readRevision,
  loadPage,
  attempts = 3,
  maxPages
}: {
  getHistory: () => ChatPinHistory | null;
  readRevision: () => number;
  loadPage: (input: {
    cursor: number;
    direction: 'older';
  }) => Promise<PinHistoryPage | null>;
  attempts?: number;
  maxPages?: number;
}): Promise<ChatPinHistory | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    const history = getHistory();
    if (!history) return null;
    const revision = readRevision();
    const next = await reloadPinHistoryWindow({ history, loadPage, maxPages });
    if (!next) return null;
    if (readRevision() === revision) return next;
  }
  throw new Error('Chat changed while loading messages');
}

export function applyPinHistoryRefresh(
  current: ChatPinHistory,
  {
    fetched,
    coveredDownTo,
    olderBeyond
  }: { fetched: any[]; coveredDownTo: number; olderBeyond: boolean | null }
): ChatPinHistory {
  const ids = current.messages.map((message) => Number(message.id));
  if (!ids.length) return current;
  const newest = Math.max(...ids);
  const oldest = Math.min(...ids);
  const verified = fetched.filter((message) => {
    const id = Number(message.id);
    return id >= oldest && id <= newest && id >= coveredDownTo;
  });
  // Rows below the re-read range were never verified and are dropped (a
  // deleted row must not survive); the reader can page back to them.
  const truncated = coveredDownTo > oldest;
  return {
    ...current,
    messages: sortHistoryMessages(verified),
    hasOlder: truncated ? true : olderBeyond ?? current.hasOlder
  };
}

function sortHistoryMessages(messages: any[]) {
  return [
    ...new Map(messages.map((message) => [message.id, message])).values()
  ].sort((a, b) => b.id - a.id);
}
