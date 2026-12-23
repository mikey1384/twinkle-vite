import type { PlayerWorld } from '~/contexts/Chat/worldFrame';

export type SharedMediaKind = 'all' | 'game' | 'media' | 'files';
export interface SharedAttachment {
  id: number;
  channelId: number;
  topicId: number;
  subchannelId: number;
  subchannelPath: string;
  userId: number;
  username: string;
  timeStamp: number;
  name: string;
  fileType: 'image' | 'video' | 'audio' | 'file';
  size: number;
  url: string;
  thumbUrl: string;
  topicTitle: string;
  downloadUrl?: string;
  // A picture of the game world that went out with a message.
  game?: {
    world: PlayerWorld;
    landmarkId: string;
    // The message is in the older history above the room's own messages.
    fromHistory: boolean;
    // Only when one item is opened: where that history page starts.
    historyBefore?: string | null;
  };
}
export interface SharedMediaPage {
  items: SharedAttachment[];
  nextCursor: number | null;
  // Set by the server when this chat has a game pictures section.
  gamePictures?: true;
}
export interface SharedMediaQuery {
  channelId: number;
  topicId?: number;
  kind?: SharedMediaKind;
  beforeId?: number;
  games?: true;
}
export interface SharedMediaCacheEntry {
  channelId: number;
  page: SharedMediaPage;
  checkedAt: number;
}
export type SharedMediaCache = Record<string, SharedMediaCacheEntry>;

export const sharedMediaInvalidationEvents = [
  'human_topic_state_changed'
];
export const sharedMediaRemovalEvents = [
  'chat_message_deleted',
  'message_attachment_hid'
];

// Answers with and without the game section are different pages.
export function sharedMediaCacheKey(userId: number, query: SharedMediaQuery) {
  return `${userId}:${query.channelId}:${query.topicId || 0}:${query.kind || 'all'}${query.games ? ':games' : ''}`;
}

export function sharedMediaEventChannel(event: any) {
  return Number(
    event?.channelId || event?.channel?.id || event?.message?.channelId
  );
}

// Pictures from General Chat also show in the game chats.
export function refreshGamePicturePages(cache: SharedMediaCache) {
  return Object.fromEntries(
    Object.entries(cache).map(([key, entry]) => [
      key,
      entry.page.gamePictures ? { ...entry, checkedAt: 0 } : entry
    ])
  );
}

export function invalidateSharedMediaCache(
  cache: SharedMediaCache,
  channelId?: number,
  preserve = false
): SharedMediaCache {
  if (!channelId) return {};
  return Object.fromEntries(
    Object.entries(cache).flatMap(([key, entry]) =>
      entry.channelId !== channelId
        ? [[key, entry]]
        : preserve
          ? [[key, { ...entry, checkedAt: 0 }]]
          : []
    )
  );
}

// Message ids are unique across chats, and a game chat also lists pictures from
// General Chat, so the id alone decides.
export function removeSharedMediaMessage(
  cache: SharedMediaCache,
  messageId: number
): SharedMediaCache {
  return Object.fromEntries(
    Object.entries(cache).map(([key, entry]) => [
      key,
      entry.page.items.some((item) => item.id === messageId)
        ? {
            ...entry,
            page: {
              ...entry.page,
              items: entry.page.items.filter((item) => item.id !== messageId)
            }
          }
        : entry
    ])
  );
}

export function mergeSharedMedia(
  current: SharedMediaPage,
  next: SharedMediaPage
): SharedMediaPage {
  return {
    items: [
      ...new Map(
        [...current.items, ...next.items].map((item) => [item.id, item])
      ).values()
    ].sort((a, b) => b.id - a.id),
    nextCursor: next.nextCursor,
    ...((current.gamePictures || next.gamePictures) && {
      gamePictures: true as const
    })
  };
}

export function refreshSharedMediaPage(
  current: SharedMediaPage,
  head: SharedMediaPage
): SharedMediaPage {
  // Without overlap, retaining old pages would skip the uploads between the
  // new head and our previous cursor. Let the canonical head fill that gap.
  if (
    !head.nextCursor ||
    !head.items.some((item) =>
      current.items.some((existing) => existing.id === item.id)
    )
  )
    return head;

  // Replace the entire range the server just checked, including attachments
  // it no longer returns. Keep only older pages outside that range.
  return mergeSharedMedia(
    {
      items: current.items.filter((item) => item.id < head.nextCursor!),
      nextCursor: null
    },
    {
      ...head,
      nextCursor:
        current.nextCursor === null
          ? null
          : Math.min(current.nextCursor, head.nextCursor)
    }
  );
}
export function attachmentSize(bytes: number) {
  if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
export function attachmentDate(timeStamp: number) {
  return new Date(timeStamp * 1000).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function sharedAttachmentPath(
  channelPath: string,
  item: SharedAttachment
) {
  if (item.subchannelId && !item.subchannelPath) return null;
  return `/chat/${encodeURIComponent(channelPath)}${item.subchannelId ? `/${encodeURIComponent(item.subchannelPath)}` : ''}${item.topicId ? `/topic/${item.topicId}` : ''}`;
}
