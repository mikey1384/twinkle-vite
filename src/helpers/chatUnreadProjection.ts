export function canonicalUnreadBadgeIsShown(numUnreads: unknown) {
  const canonicalCount = Number(numUnreads || 0);
  return Number.isFinite(canonicalCount) && canonicalCount > 0;
}

export function channelHasCanonicalUnread(channel: any) {
  if (!channel || channel.isHidden) return false;
  if (canonicalUnreadBadgeIsShown(channel.numUnreads)) return true;
  return Object.values(channel.subchannelObj || {}).some(
    (subchannel: any) =>
      canonicalUnreadBadgeIsShown(subchannel?.numUnreads)
  );
}

export function chatRealtimeChannelNeedsCanonicalSummary({
  channel,
  isListed
}: {
  channel: any;
  isListed: boolean;
}) {
  return Boolean(
    !channel?.id || !channel.pathId || channel.isHidden || !isListed
  );
}

export function mergeChatUnreadResyncRequirement<
  T extends { includeChannelSummary: boolean }
>(existing: T | undefined, next: T): T {
  return {
    ...next,
    includeChannelSummary:
      next.includeChannelSummary ||
      Boolean(existing?.includeChannelSummary)
  };
}

export function hasVisibleCanonicalChatUnread({
  channelsObj,
  homeChannelIds,
  favoriteChannelIds,
  lumineChannelIds
}: {
  channelsObj: Record<number, any>;
  homeChannelIds: number[];
  favoriteChannelIds: number[];
  lumineChannelIds?: Record<string, number[] | undefined>;
}) {
  const listedChannelIds = new Set<number>([
    ...(homeChannelIds || []),
    ...(favoriteChannelIds || []),
    ...Object.values(lumineChannelIds || {}).flatMap((ids) => ids || [])
  ]);
  for (const channelId of listedChannelIds) {
    if (channelHasCanonicalUnread(channelsObj?.[channelId])) return true;
  }
  return false;
}

function prependUniqueChannelId(channelIds: number[], channelId: number) {
  return [
    channelId,
    ...(channelIds || []).filter(
      (listedChannelId) => Number(listedChannelId) !== channelId
    )
  ];
}

export function projectCanonicalUnreadChannelLists({
  channelId,
  favorited,
  homeChannelIds,
  favoriteChannelIds
}: {
  channelId: number;
  favorited: boolean;
  homeChannelIds: number[];
  favoriteChannelIds: number[];
}) {
  const normalizedChannelId = Number(channelId);
  const withoutChannel = (channelIds: number[]) =>
    (channelIds || []).filter(
      (listedChannelId) => Number(listedChannelId) !== normalizedChannelId
    );
  return {
    homeChannelIds: prependUniqueChannelId(homeChannelIds, normalizedChannelId),
    favoriteChannelIds: favorited
      ? prependUniqueChannelId(favoriteChannelIds, normalizedChannelId)
      : withoutChannel(favoriteChannelIds)
  };
}
