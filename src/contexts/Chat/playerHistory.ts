import { readFrame, type PlayerWorld, type WorldFrame } from './worldFrame';
import {
  GENERAL_CHAT_ID,
  sanitizeWorldLandmarkId,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';

const firestarPlaces = new Map([
  ['firestar.main', "Firestar's World"],
  ['firestar.previous-world', 'Previous World'],
  ['firestar.tnt-world', 'TNT World'],
  ['firestar.cliff-world', 'Cliff World'],
  ['firestar.cave-world', 'Cave World'],
  ['firestar.jungle-world', 'Jungle World'],
  ['firestar.ocean-world', 'Ocean World'],
  ['firestar.snow-mountain', 'Snow Mountain'],
  ['firestar.glass-island', 'Glass Island'],
  ['firestar.desert-world', 'Desert World'],
  ['firestar.maze-world', 'Maze World'],
  ['firestar.ender-world', 'Ender World']
]);

export interface EarlierMessage {
  key: string;
  kind: 'general' | 'runtime';
  sourceId: string;
  userId: number;
  username: string;
  profilePicUrl?: string;
  content: string;
  timeStamp: number;
  landmarkId: string;
  landmarkLabel?: string;
  frame?: WorldFrame;
}

// The server authorizes and hydrates each original. Keep only the fields
// displayed in this read-only page, never a second Chat message or reply.
export function playerHistoryPage(
  data: any,
  world: PlayerWorld,
  channelId: number,
  blocked: ReadonlySet<number>
) {
  if (
    data?.room?.world !== world ||
    data.room.channelId !== channelId ||
    data.room.isMember !== true ||
    !Array.isArray(data.messages) ||
    !(data.before === null ||
      (typeof data.before === 'string' && /^[\w-]{1,120}$/.test(data.before)))
  ) throw new Error('Chat unavailable');

  const rows = new Map<string, EarlierMessage>();
  for (const raw of data.messages) {
    const landmarkId = sanitizeWorldLandmarkId(raw?.landmarkId);
    if (
      !landmarkId ||
      landmarkId !== raw.landmarkId ||
      (world === 'firestar'
        ? !firestarPlaces.has(landmarkId)
        : landmarkId.startsWith('firestar.')) ||
      !(raw.kind === 'general' || (world === 'firestar' && raw.kind === 'runtime')) ||
      typeof raw.sourceId !== 'string' || !/^[1-9]\d{0,18}$/.test(raw.sourceId) ||
      !Number.isSafeInteger(raw.userId) || raw.userId <= 0 ||
      blocked.has(raw.userId) ||
      typeof raw.username !== 'string' || typeof raw.content !== 'string' ||
      !Number.isSafeInteger(raw.timeStamp) || raw.timeStamp <= 0
    ) continue;
    const { key, kind, sourceId, userId, username, content, timeStamp } = raw;
    const namespace = kind === 'general' ? GENERAL_CHAT_ID : WORLD_ORIGIN_BUILD_ID;
    if (key !== `${kind}:${namespace}:${sourceId}`) continue;
    // Runtime IDs can exceed Number.MAX_SAFE_INTEGER and never identify a
    // General frame. Only the original General message can own a screenshot.
    const frame = kind === 'general' ? readFrame(raw.frame, Number(sourceId)) : null;
    const profilePicUrl =
      typeof raw.profilePicUrl === 'string' && raw.profilePicUrl.trim()
        ? raw.profilePicUrl.trim()
        : undefined;
    rows.set(key, {
      key, kind, sourceId, userId, username,
      ...(profilePicUrl ? { profilePicUrl } : {}),
      content, timeStamp, landmarkId,
      landmarkLabel: firestarPlaces.get(landmarkId),
      ...(frame ? { frame } : {})
    });
  }
  return { messages: Array.from(rows.values()), before: data.before as string | null };
}

export function isPlayerHistoryAccessError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as {
    status?: unknown;
    message?: unknown;
    response?: { status?: unknown };
  };
  const status = Number(err.status ?? err.response?.status ?? 0);
  if (status === 403 || status === 404) return true;
  return err.message === 'Chat unavailable';
}

export function mergePlayerHistoryPages(
  pages: EarlierMessage[][]
): EarlierMessage[] {
  const seen = new Set<string>();
  const merged: EarlierMessage[] = [];
  for (const page of pages) {
    for (const row of page) {
      if (seen.has(row.key)) continue;
      seen.add(row.key);
      merged.push(row);
    }
  }
  return merged;
}

// One reveal for each request, once its page has loaded. A failed load is not
// an answer: "Try again" still has to end at the message.
export function shouldRevealFocus(
  focus: { key: number } | null,
  revealedKey: number,
  status: 'loading' | 'ready' | 'error'
) {
  return !!focus && status === 'ready' && revealedKey !== focus.key;
}

const NOBODY: ReadonlySet<number> = new Set();

// Reads on past pages that hold nothing to show. The rows of blocked people
// are kept, for the list to hide: they still say how far back it is loaded.
export async function loadPlayerHistorySlice({
  loadPage,
  startCursor,
  world,
  channelId,
  blocked,
  maxEmptyPages = 5
}: {
  loadPage: (before?: string) => Promise<any>;
  startCursor?: string;
  world: PlayerWorld;
  channelId: number;
  blocked: ReadonlySet<number>;
  maxEmptyPages?: number;
}): Promise<{
  messages: EarlierMessage[];
  cursorsUsed: (string | undefined)[];
  nextCursor: string | null;
}> {
  let cursor = startCursor;
  const cursorsUsed: (string | undefined)[] = [];
  const pages: EarlierMessage[][] = [];
  const seenNextCursors = new Set<string>();
  if (cursor) seenNextCursors.add(cursor);

  for (let attempt = 0; attempt < Math.max(1, maxEmptyPages); attempt++) {
    const data = await loadPage(cursor);
    const page = playerHistoryPage(data, world, channelId, NOBODY);
    pages.push(page.messages);
    cursorsUsed.push(cursor);
    const nextCursor = page.before;
    if (
      page.messages.some((row) => !blocked.has(row.userId)) ||
      !nextCursor ||
      seenNextCursors.has(nextCursor)
    ) {
      return {
        messages: mergePlayerHistoryPages(pages),
        cursorsUsed,
        nextCursor: nextCursor && !seenNextCursors.has(nextCursor) ? nextCursor : null
      };
    }
    seenNextCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return {
    messages: mergePlayerHistoryPages(pages),
    cursorsUsed,
    nextCursor: cursor ?? null
  };
}

// The server's order: time, then source, then id. Positive when a is newer.
// Runtime IDs can be larger than a safe integer, so they stay strings.
function compareHistory(a: EarlierMessage, b: EarlierMessage) {
  if (a.timeStamp !== b.timeStamp) return a.timeStamp - b.timeStamp;
  if (a.kind !== b.kind) return a.kind > b.kind ? 1 : -1;
  if (a.sourceId.length !== b.sourceId.length)
    return a.sourceId.length - b.sourceId.length;
  return a.sourceId === b.sourceId ? 0 : a.sourceId > b.sourceId ? 1 : -1;
}

const HISTORY_PAGE_SIZE = 20;
// Pages read past what is already loaded before the older part is let go.
const HISTORY_CATCH_UP_PAGES = 10;

// Reads from the newest page down until it meets what is already loaded: its
// newest row picks up arrivals, its oldest row re-reads all of it for edits and
// deletions. Rows below the last page read are kept, so nothing that arrived in
// between is ever skipped.
export async function refreshPlayerHistory({
  loadPage,
  messages,
  nextCursor,
  reach,
  world,
  channelId
}: {
  loadPage: (before?: string) => Promise<any>;
  messages: EarlierMessage[];
  nextCursor: string | null;
  reach: 'newest' | 'oldest';
  world: PlayerWorld;
  channelId: number;
}): Promise<{ messages: EarlierMessage[]; nextCursor: string | null }> {
  const target = messages[reach === 'newest' ? 0 : messages.length - 1];
  const budget =
    Math.ceil(messages.length / HISTORY_PAGE_SIZE) + HISTORY_CATCH_UP_PAGES;
  const pages: EarlierMessage[][] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  let last: EarlierMessage | undefined;

  while (pages.length < budget) {
    const page = playerHistoryPage(
      await loadPage(cursor),
      world,
      channelId,
      NOBODY
    );
    pages.push(page.messages);
    last = page.messages[page.messages.length - 1] || last;
    if (!page.before || seenCursors.has(page.before)) {
      return { messages: mergePlayerHistoryPages(pages), nextCursor: null };
    }
    cursor = page.before;
    seenCursors.add(cursor);
    if (last && (!target || compareHistory(last, target) <= 0)) {
      const floor = last;
      const kept = messages.filter((row) => compareHistory(row, floor) < 0);
      return {
        messages: mergePlayerHistoryPages([...pages, kept]),
        nextCursor: kept.length ? nextCursor : cursor
      };
    }
  }
  return {
    messages: mergePlayerHistoryPages(pages),
    nextCursor: cursor ?? null
  };
}
