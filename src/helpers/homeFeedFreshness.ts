export function getTopHomeFeedIds(feeds: { feedId?: unknown }[] | null | undefined) {
  const ids: number[] = [];
  for (const feed of feeds || []) {
    const rawId = feed?.feedId;
    const id = typeof rawId === 'string' ? Number(rawId) : rawId;
    if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) ids.push(id);
    if (ids.length === 10) break;
  }
  return ids;
}

/**
 * Returns the newest canonical `lastInteraction` watermark across the currently
 * loaded Home feed. Because page 1 can weave high-gravity gems (`homeCardKind:
 * 'gem'`) ahead of strictly newer chronological posts, checking `feeds[0]`
 * alone would use an older gem's timestamp and falsely flag already-loaded
 * posts as "new".
 */
export function getNewestFeedLastInteraction(feeds: any[] | null | undefined): number {
  if (!Array.isArray(feeds) || feeds.length === 0) return 0;
  let newest = 0;
  for (const feed of feeds) {
    const ts = Number(feed?.lastInteraction || 0);
    if (Number.isFinite(ts) && ts > newest) {
      newest = ts;
    }
  }
  return newest;
}

/**
 * Prepends newly fetched Home feeds while guaranteeing unique `feedId`s across
 * both the incoming batch and the existing feed list. When an already-loaded
 * post receives fresh activity and appears in `incoming`, the newer snapshot
 * stays at the top and its older copy is removed from `existing`.
 */
export function prependUniqueHomeFeeds(
  incoming: any[] | null | undefined,
  existing: any[] | null | undefined
): any[] {
  const safeExisting = Array.isArray(existing) ? existing : [];
  if (!Array.isArray(incoming) || incoming.length === 0) {
    return safeExisting;
  }
  const seenIncomingIds = new Set<number>();
  const uniqueIncoming: any[] = [];
  for (const item of incoming) {
    const id = Number(item?.feedId || 0);
    if (id > 0) {
      if (seenIncomingIds.has(id)) continue;
      seenIncomingIds.add(id);
    }
    uniqueIncoming.push(item);
  }
  const remainingExisting = safeExisting.filter((item) => {
    const id = Number(item?.feedId || 0);
    return !(id > 0 && seenIncomingIds.has(id));
  });
  return uniqueIncoming.concat(remainingExisting);
}
