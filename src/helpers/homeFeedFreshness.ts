import { getBountyStacks } from './homeBountyStacks';

const TOP_HOME_FEED_ID_COUNT = 10;

// The first ten feed ids of the cards Home actually renders, in server
// order. Rows Home skips (no content, an empty reward digest) and bounty rows
// collapsed under a stack head are not on screen, so they never count:
// otherwise a change to a hidden row reads as "fresh" and a change to a
// visible row past the window reads as "All caught up". `expandedStacks` is
// Home's open bounty stacks (absent: every stack collapsed, the default).
export function getTopHomeFeedIds(
  feeds: { feedId?: unknown; [key: string]: any }[] | null | undefined,
  expandedStacks: Record<string, boolean> = {}
) {
  const list = Array.isArray(feeds) ? feeds : [];
  const { hidden } = getBountyStacks(list);
  const ids: number[] = [];
  for (let index = 0; index < list.length; index++) {
    const feed = list[index];
    if (!feed || !feed.contentId) continue;
    if (feed.contentType === 'rewardDigest' && !feed.previewContent) continue;
    const hiddenUnder = hidden.get(index);
    if (hiddenUnder && !expandedStacks[hiddenUnder]) continue;
    const rawId = feed.feedId;
    const id = typeof rawId === 'string' ? Number(rawId) : rawId;
    if (typeof id === 'number' && Number.isSafeInteger(id) && id > 0) ids.push(id);
    if (ids.length === TOP_HOME_FEED_ID_COUNT) break;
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

export type HomeRefreshOutcome =
  | { kind: 'fresh'; freshCount: number }
  | { kind: 'refreshed' }
  | { kind: 'caughtUp' };

/**
 * What a manual Home refresh brought, judged on the top feed ids in server
 * order: new ids at the top are "fresh", a reordered top (seen posts rotated
 * down) is "refreshed", and the same top in the same order is "caught up".
 */
export function compareRefreshedHomeTop(
  previousTopIds: number[],
  nextTopIds: number[]
): HomeRefreshOutcome {
  const previous = new Set(previousTopIds);
  const freshCount = nextTopIds.filter((id) => !previous.has(id)).length;
  if (freshCount > 0) return { kind: 'fresh', freshCount };
  if (nextTopIds.join(',') !== previousTopIds.join(',')) {
    return { kind: 'refreshed' };
  }
  return { kind: 'caughtUp' };
}

export function formatHomeRefreshOutcome(outcome: HomeRefreshOutcome) {
  if (outcome.kind === 'fresh') return `+${outcome.freshCount} fresh`;
  if (outcome.kind === 'refreshed') return 'Refreshed';
  return 'All caught up';
}

// "just now", "3m ago", "2h ago" for the feed's Updated line
export function formatFeedUpdatedAgo(updatedAtMs: number, nowMs = Date.now()) {
  const seconds = Math.max(0, Math.floor((nowMs - updatedAtMs) / 1000));
  if (!Number.isFinite(seconds) || seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export const HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS = 250;
export const HOME_FEED_BROADCAST_CHECK_JITTER_MS = 2000;

/**
 * Spreads broadcast-triggered Home feed freshness checks across a randomized
 * jitter window so a single `new_upload` / `home_outdated` broadcast never
 * causes a synchronized lockstep stampede across connected tabs.
 */
export function getHomeFeedBroadcastCheckDelayMs(
  random: () => number = Math.random
): number {
  const value = Number(random());
  const clamped = Number.isFinite(value)
    ? Math.min(0.999999, Math.max(0, value))
    : 0;
  return (
    HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS +
    Math.floor(clamped * HOME_FEED_BROADCAST_CHECK_JITTER_MS)
  );
}

/**
 * Broadcast-triggered Home feed verification only matters while the tab is
 * visible on Home (`/`). Hidden tabs and off-Home routes re-check on return
 * via the existing visibility/focus/mount hooks.
 */
export function shouldRunHomeBroadcastFeedCheck({
  pathname,
  visibilityState
}: {
  pathname?: string | null;
  visibilityState?: string | null;
}): boolean {
  if (visibilityState && visibilityState !== 'visible') return false;
  return pathname === '/';
}

/**
 * Reconciles `numNewPosts` after a manual Refresh or New Posts load finishes.
 * - If new posts arrived mid-refresh (`latest > initial`), keep only the delta.
 * - If the count stayed the same OR dropped (`latest <= initial`) while still
 *   non-zero (e.g. canonical verification lowered it mid-refresh), clear to 0.
 * - Returns `null` when no state change is needed.
 */
export function getReconciledNumNewPostsAfterRefresh({
  initialNumNewPosts,
  latestNumNewPosts
}: {
  initialNumNewPosts: number;
  latestNumNewPosts: number;
}): number | null {
  if (latestNumNewPosts > initialNumNewPosts) {
    return latestNumNewPosts - initialNumNewPosts;
  }
  if (latestNumNewPosts <= initialNumNewPosts && latestNumNewPosts !== 0) {
    return 0;
  }
  return null;
}
