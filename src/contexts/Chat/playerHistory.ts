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
  pages: EarlierMessage[][],
  blocked: ReadonlySet<number>
): EarlierMessage[] {
  const seen = new Set<string>();
  const merged: EarlierMessage[] = [];
  for (const page of pages) {
    for (const row of page) {
      if (blocked.has(row.userId) || seen.has(row.key)) continue;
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

export function toChronologicalHistory(
  messages: EarlierMessage[]
): EarlierMessage[] {
  return [...messages].reverse();
}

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
  const seenNextCursors = new Set<string>();
  if (cursor) seenNextCursors.add(cursor);

  for (let attempt = 0; attempt < Math.max(1, maxEmptyPages); attempt++) {
    const data = await loadPage(cursor);
    const page = playerHistoryPage(data, world, channelId, blocked);
    cursorsUsed.push(cursor);
    const nextCursor = page.before;
    if (
      page.messages.length > 0 ||
      !nextCursor ||
      seenNextCursors.has(nextCursor)
    ) {
      return {
        messages: page.messages,
        cursorsUsed,
        nextCursor: nextCursor && !seenNextCursors.has(nextCursor) ? nextCursor : null
      };
    }
    seenNextCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return {
    messages: [],
    cursorsUsed,
    nextCursor: cursor ?? null
  };
}

export function mergeHeadPlayerHistoryRefresh({
  prevMessages,
  prevHeadKeys,
  prevHeadNextCursor,
  headMessages,
  headNextCursor,
  blocked
}: {
  prevMessages: EarlierMessage[];
  prevHeadKeys: ReadonlySet<string>;
  prevHeadNextCursor: string | null;
  headMessages: EarlierMessage[];
  headNextCursor: string | null;
  blocked: ReadonlySet<number>;
}): {
  messages: EarlierMessage[];
  nextHeadKeys: Set<string>;
  nextHeadNextCursor: string | null;
} {
  const boundaryUnchanged = headNextCursor === prevHeadNextCursor;
  const retainedOlder = boundaryUnchanged
    ? prevMessages.filter((row) => !prevHeadKeys.has(row.key))
    : prevMessages;
  return {
    messages: mergePlayerHistoryPages([headMessages, retainedOlder], blocked),
    nextHeadKeys: new Set(headMessages.map((row) => row.key)),
    nextHeadNextCursor: headNextCursor
  };
}

export async function reloadPlayerHistoryCursors({
  loadPage,
  pageCount,
  headPageCount,
  world,
  channelId,
  blocked
}: {
  loadPage: (before?: string) => Promise<any>;
  pageCount: number;
  headPageCount?: number;
  world: PlayerWorld;
  channelId: number;
  blocked: ReadonlySet<number>;
}): Promise<{
  messages: EarlierMessage[];
  pagesLoaded: number;
  nextCursor: string | null;
  headMessages: EarlierMessage[];
  headNextCursor: string | null;
}> {
  const targetPages = Math.max(1, pageCount);
  const headTarget = Math.min(
    targetPages,
    Math.max(1, headPageCount ?? targetPages)
  );
  const pages: EarlierMessage[][] = [];
  const headPages: EarlierMessage[][] = [];
  const seenNextCursors = new Set<string>();
  let cursor: string | undefined;
  let nextCursor: string | null = null;
  let headNextCursor: string | null = null;
  let pagesLoaded = 0;

  for (let i = 0; i < targetPages; i++) {
    const data = await loadPage(cursor);
    const page = playerHistoryPage(data, world, channelId, blocked);
    pages.push(page.messages);
    pagesLoaded++;
    nextCursor =
      page.before && !seenNextCursors.has(page.before) ? page.before : null;
    if (pagesLoaded <= headTarget) {
      headPages.push(page.messages);
      headNextCursor = nextCursor;
    }
    if (!nextCursor) break;
    seenNextCursors.add(nextCursor);
    cursor = nextCursor;
  }

  return {
    messages: mergePlayerHistoryPages(pages, blocked),
    pagesLoaded,
    nextCursor,
    headMessages: mergePlayerHistoryPages(headPages, blocked),
    headNextCursor
  };
}
