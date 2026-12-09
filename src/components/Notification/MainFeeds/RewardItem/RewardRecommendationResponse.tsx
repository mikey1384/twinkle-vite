import React from 'react';
import AuthorRecommendationResponse from '~/components/RecommendationResponse';

// Thanks ♥ / Reply under a peer's note on a Rewards row. The control merges
// the canonical response into Rewards (by recommendationId) and every other
// cached copy of the note itself.
export default function RewardRecommendationResponse({
  reward
}: {
  reward: any;
}) {
  return (
    <AuthorRecommendationResponse
      row={reward}
      noteText={reward?.reason}
      recommenderId={reward?.rewarderId}
      target={{ contentType: reward?.contentType, contentId: reward?.contentId }}
    />
  );
}
