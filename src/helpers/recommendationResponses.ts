import type { RecommendationNoteReward } from '~/types';
import { readMaxRecommenderLevel } from '~/helpers/contentPermissions';
import {
  readRecommendationNoteEligibility,
  type RecommendationNoteEligibility
} from '~/helpers/recommendationNotes';

// Shapes of the recommendation API responses the client relies on. Kept out
// of requestHelpers so the adapters' mapping can be tested without axios.

export type RecommendationNoteStatusResult = RecommendationNoteReward &
  RecommendationNoteEligibility & { karmaPoints?: number };

// GET /content/recommendation-note-status: the reward decision, the
// viewer's balance and the server's eligibility ruling for this target.
export function adaptRecommendationNoteStatus(
  data: any
): RecommendationNoteStatusResult {
  return {
    ...(data?.noteReward || {}),
    ...readRecommendationNoteEligibility(data),
    karmaPoints: data?.karmaPoints
  };
}

// POST /content/recommend. maxRecommenderLevel is kept even when it is 0, so
// withdrawing the last higher-level pick unlocks Edit and Delete at once.
export function adaptRecommendResponse(data: any) {
  return {
    coins: data?.newTwinkleCoins ?? data?.coins,
    chargedCoins: data?.chargedCoins,
    recommendations: data?.recommendations,
    maxRecommenderLevel: readMaxRecommenderLevel(data),
    picksV2: Boolean(data?.picksV2),
    picks: data?.picks,
    welcomeScout: data?.welcomeScout,
    noteReward: data?.noteReward as RecommendationNoteReward | undefined,
    karmaPoints: data?.karmaPoints,
    ...readRecommendationNoteEligibility(data)
  };
}
