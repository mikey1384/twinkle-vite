import {
  getMessageWorldOrigin,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';
import type { EarlierMessage } from './playerHistory';
import { playerRegionLabel } from './playerRooms';
import type { PlayerWorld } from './worldFrame';

// One line of a chat. `message` is the chat message itself, or for a message
// typed inside the game (`row`) the fields the shared chat rules look at.
export interface TimelineEntry {
  key: string;
  message: any;
  row?: EarlierMessage;
}

export function toRoomEntry(message: any): TimelineEntry {
  return { key: `room:${message.id || message.tempMessageId}`, message };
}

export function toGameEntry(
  row: EarlierMessage,
  world: PlayerWorld,
  channelId: number
): TimelineEntry {
  return {
    key: row.key,
    row,
    message: {
      id: row.sourceId,
      channelId,
      userId: row.userId,
      content: row.content,
      timeStamp: row.timeStamp,
      // Nothing marks these as they come in, and they are only ever compared
      // with what was the newest line before.
      isNewMessage: true,
      settings: {
        worldOrigin: {
          buildId: WORLD_ORIGIN_BUILD_ID,
          landmarkId: row.landmarkId,
          landmarkLabel:
            row.landmarkLabel || playerRegionLabel(world, row.landmarkId),
          frame: row.frame
        }
      }
    }
  };
}

interface TimelineSource {
  // Newest first.
  entries: readonly TimelineEntry[];
  hasOlder: boolean;
}

// One list from two sources that page separately, newest first. It ends where
// either source runs out with older messages still to load, because one of
// those could belong before the next line. `behind` says which to load.
// Each source keeps its own order. At the same second the room's is newer.
// The lines of `hidden` people count for how far it reaches, but never show.
export function mergeTimeline(
  room: TimelineSource,
  game: TimelineSource,
  hidden: ReadonlySet<number> = new Set()
) {
  const entries: TimelineEntry[] = [];
  const seen = new Set<string>();
  let r = 0;
  let g = 0;
  for (;;) {
    const fromRoom = room.entries[r];
    const fromGame = game.entries[g];
    // A message that is still sending has no server time yet. It is the newest.
    const sending = !!fromRoom && !isSent(fromRoom.message);
    if (!sending) {
      const behind = {
        room: !fromRoom && room.hasOlder,
        game: !fromGame && game.hasOlder
      };
      if (behind.room || behind.game || (!fromRoom && !fromGame))
        return { entries, behind };
    }
    const takeRoom =
      sending ||
      !fromGame ||
      (!!fromRoom &&
        Number(fromRoom.message.timeStamp) >=
          Number(fromGame.message.timeStamp));
    const entry = takeRoom ? fromRoom : fromGame;
    if (takeRoom) r += 1;
    else g += 1;
    if (seen.has(entry.key) || (entry.row && hidden.has(entry.row.userId)))
      continue;
    seen.add(entry.key);
    entries.push(entry);
  }
}

function isSent(message: any) {
  return (
    Number.isSafeInteger(message.id) &&
    message.id > 0 &&
    Number(message.timeStamp) > 0
  );
}

// Someone live in the game can be joined from their newest game message only.
// What they typed on the website or have not finished sending does not count.
// Newest first.
export function newestGameMessages(entries: readonly TimelineEntry[]) {
  const senders = new Set<number>();
  const keys = new Set<string>();
  for (const { key, message, row } of entries) {
    const senderId = Number(message?.userId || 0);
    if (
      !senderId ||
      senders.has(senderId) ||
      !(row || isSent(message)) ||
      getMessageWorldOrigin(message.settings)?.buildId !== WORLD_ORIGIN_BUILD_ID
    )
      continue;
    senders.add(senderId);
    keys.add(key);
  }
  return keys;
}
