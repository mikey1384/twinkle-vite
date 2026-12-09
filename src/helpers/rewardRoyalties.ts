// Creator royalty receipts in Rewards (API 2.7.67). This client renders
// them, so it opts in on every Rewards read with `includeRoyalties=1` and
// acknowledges both watermarks. Kept free of app-env imports for tests.

export const REWARDS_ROYALTY_QUERY = 'includeRoyalties=1';

export function rewardsFirstPagePath() {
  return `/notification/rewards?${REWARDS_ROYALTY_QUERY}`;
}

// The last row's full string id (e.g. "royalty:17") and numeric timestamp.
export function rewardsMorePagePath(lastId: number | string, lastTimeStamp?: number) {
  const cursorTimeStamp = Number(lastTimeStamp || 0);
  return `/notification/more/rewards?${REWARDS_ROYALTY_QUERY}&lastId=${encodeURIComponent(
    String(lastId)
  )}${cursorTimeStamp ? `&lastTimeStamp=${cursorTimeStamp}` : ''}`;
}

function positiveId(value: unknown) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

// POST /notification/rewards/viewed body with only the positive watermarks;
// null when there is nothing to acknowledge.
export function buildRewardsViewedBody({
  throughId,
  throughRoyaltyId
}: {
  throughId?: number | null;
  throughRoyaltyId?: number | null;
}): { throughId?: number; throughRoyaltyId?: number } | null {
  const body: { throughId?: number; throughRoyaltyId?: number } = {};
  const recommendation = positiveId(throughId);
  const royalty = positiveId(throughRoyaltyId);
  if (royalty) body.throughRoyaltyId = royalty;
  if (recommendation) body.throughId = recommendation;
  return royalty || recommendation ? body : null;
}

// Unread receipts that light up the Rewards tab and header badge.
export function hasUnreadRewardReceipts(stats?: {
  unreadRecommendationId?: number | null;
  unreadRoyaltyId?: number | null;
} | null) {
  return (
    positiveId(stats?.unreadRecommendationId) > 0 ||
    positiveId(stats?.unreadRoyaltyId) > 0
  );
}

export function isRoyaltyReward(reward: any) {
  return reward?.source === 'royalty';
}

// `/app/<buildId>` while the app exists; null for `{ notFound: true }`.
export function royaltyAppPath(reward: any) {
  const buildId = positiveId(reward?.contentId);
  if (!buildId || !reward?.targetObj || reward.targetObj.notFound) return null;
  return `/app/${buildId}`;
}
