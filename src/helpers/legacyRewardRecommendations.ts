// Members used to reward posts with Twinkles, often with a written note. That
// feature is retired, so the website shows those rewards as recommendations.
// Display only: nothing is saved, and these rows carry no Karma or boost.
//
// - Someone who also recommended the post keeps their one real row, which
//   gains `legacyNote`.
// - Everyone else gets one row marked `isLegacyReward`.
// - The viewer's own reward becomes a row only when it has a note, so an empty
//   heart never sits beside "Recommended by you" for no visible reason.
export function withLegacyRewards(
  recommendations: any[],
  rewards: any,
  viewerId?: number | null
): any[] {
  if (!Array.isArray(rewards) || rewards.length === 0) return recommendations;
  const byRewarder = new Map<number, any>();
  for (const reward of rewards) {
    const userId = Number(reward?.rewarderId || 0);
    if (!userId) continue;
    const note = String(reward.rewardComment || '').trim();
    const row = byRewarder.get(userId);
    if (row) {
      if (note) row.legacyNote = row.legacyNote ? `${row.legacyNote}\n${note}` : note;
      continue;
    }
    byRewarder.set(userId, {
      userId,
      username: reward.rewarderUsername,
      profilePicUrl: reward.rewarderProfilePicUrl,
      timeStamp: reward.timeStamp,
      weight: 1,
      isLegacyReward: true,
      legacyNote: note
    });
  }
  const rows = recommendations.map((row) => {
    const legacy = byRewarder.get(Number(row?.userId));
    if (!legacy) return row;
    byRewarder.delete(legacy.userId);
    return legacy.legacyNote ? { ...row, legacyNote: legacy.legacyNote } : row;
  });
  for (const row of byRewarder.values()) {
    if (row.userId === Number(viewerId) && !row.legacyNote) continue;
    rows.push(row);
  }
  return rows;
}
