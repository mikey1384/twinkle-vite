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
    rows.set(key, {
      key, kind, sourceId, userId, username, content, timeStamp, landmarkId,
      landmarkLabel: firestarPlaces.get(landmarkId),
      ...(frame ? { frame } : {})
    });
  }
  return { messages: Array.from(rows.values()), before: data.before as string | null };
}
