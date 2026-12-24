import { channelHasCanonicalUnread } from '~/helpers/chatUnreadProjection';

// Chat's Lumine tab holds three kinds of chat under fixed headings.
export const LUMINE_CHAT_KINDS = ['player', 'team', 'movie'] as const;
export type LumineChatKind = (typeof LUMINE_CHAT_KINDS)[number];
export type LumineChannelIds = Partial<Record<LumineChatKind, number[]>>;
export type LumineLoadMore = Partial<Record<LumineChatKind, boolean>>;

export function getLumineChatKind(channel: any): LumineChatKind | null {
  if (channel?.projectChannel?.buildId) {
    return channel.projectChannel.projectKind === 'movie' ? 'movie' : 'team';
  }
  // the server only sets these on a published app's player room
  return channel?.playerChannel || channel?.playerWorld ? 'player' : null;
}

export function lumineKindOfListType(type: string): LumineChatKind | null {
  return LUMINE_CHAT_KINDS.find((kind) => type === `lumine_${kind}`) ?? null;
}

// The server's list for each heading, plus any chat already listed in Home or
// Favorites, newest first. What a chat is comes from the chat itself, so one
// that was just made, joined, linked or left needs no list of its own.
export function groupLumineChannels({
  channelsObj,
  homeChannelIds,
  favoriteChannelIds,
  lumineChannelIds
}: {
  channelsObj: Record<number, any>;
  homeChannelIds: number[];
  favoriteChannelIds: number[];
  lumineChannelIds: LumineChannelIds;
}): Record<LumineChatKind, any[]> {
  const result: Record<LumineChatKind, any[]> = {
    player: [],
    team: [],
    movie: []
  };
  const ids = new Set<number>([
    ...(homeChannelIds || []),
    ...(favoriteChannelIds || []),
    ...LUMINE_CHAT_KINDS.flatMap((kind) => lumineChannelIds?.[kind] || [])
  ]);
  for (const id of ids) {
    const channel = channelsObj?.[id];
    const kind = getLumineChatKind(channel);
    if (!channel?.id || channel.isHidden || !kind) continue;
    result[kind].push(channel);
  }
  for (const kind of LUMINE_CHAT_KINDS) {
    result[kind].sort(
      (a, b) =>
        Number(b.lastUpdated || 0) - Number(a.lastUpdated || 0) ||
        Number(b.id) - Number(a.id)
    );
  }
  return result;
}

// A busy player room would keep the tab lit all day, so only team chats light
// it. A player room shows its unread mark on its own row.
export function lumineTabHasUnread(groups: Record<LumineChatKind, any[]>) {
  return [...groups.team, ...groups.movie].some(channelHasCanonicalUnread);
}

// Where the next page of a heading starts: the oldest chat the server has
// sent for it. A chat that moved up since must not move the cursor with it.
export function getLumineListCursor({
  channelIds,
  channelsObj
}: {
  channelIds: number[];
  channelsObj: Record<number, any>;
}) {
  let cursor: { lastId: number; lastUpdated: number } | null = null;
  for (const id of channelIds) {
    const channel = channelsObj?.[id];
    if (!channel) continue;
    const lastUpdated = Number(channel.lastUpdated || 0);
    if (
      !cursor ||
      lastUpdated < cursor.lastUpdated ||
      (lastUpdated === cursor.lastUpdated && id < cursor.lastId)
    ) {
      cursor = { lastId: id, lastUpdated };
    }
  }
  return cursor;
}
