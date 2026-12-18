import type { RecommendationNoteReward } from '~/types';
import { readMaxRecommenderLevel } from '~/helpers/contentPermissions';
import {
  readOwnRecommendationNote,
  readRecommendationNoteEligibility,
  type OwnRecommendationNote,
  type RecommendationNoteEligibility
} from '~/helpers/recommendationNotes';

// Shapes of the recommendation API responses the client relies on. Kept out
// of requestHelpers so the adapters' mapping can be tested without axios.

export interface PromotedCommentResponse {
  comment: any;
  target: {
    commentId?: number | null;
    replyId?: number | null;
    contentId: number;
    contentType: string;
  };
}

export interface UpdatedPromotedCommentResponse {
  id: number;
  content: string;
  editedAt: number | null;
  isAiPolished: number;
  originalContent?: string | null;
}

export type RecommendationNoteStatusResult = RecommendationNoteReward &
  RecommendationNoteEligibility & {
    karmaPoints?: number;
    // the viewer's canonical note (public line + private text when private)
    recommendationNote?: OwnRecommendationNote | null;
    promotedComment?: PromotedCommentResponse;
  };

// GET /content/recommendation-note-status: the reward decision, the
// viewer's balance and the server's eligibility ruling for this target.
export function adaptRecommendationNoteStatus(
  data: any
): RecommendationNoteStatusResult {
  const recommendationNote = readOwnRecommendationNote(data);
  return {
    ...(data?.noteReward || {}),
    ...readRecommendationNoteEligibility(data),
    karmaPoints: data?.karmaPoints,
    ...(recommendationNote !== undefined ? { recommendationNote } : {}),
    ...(data?.promotedComment?.comment?.id
      ? { promotedComment: data.promotedComment as PromotedCommentResponse }
      : {})
  };
}

// POST /content/recommend and PUT /content/recommend/note. maxRecommenderLevel is kept even when it is 0, so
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
    ...(data?.promotedComment?.comment?.id
      ? { promotedComment: data.promotedComment as PromotedCommentResponse }
      : {}),
    ...(data?.updatedPromotedComment?.id
      ? {
          updatedPromotedComment:
            data.updatedPromotedComment as UpdatedPromotedCommentResponse
        }
      : {}),
    ...(Number(data?.deletedPromotedCommentId) > 0
      ? { deletedPromotedCommentId: Number(data.deletedPromotedCommentId) }
      : {}),
    ...(typeof data?.detachedNotice === 'string' && data.detachedNotice
      ? { detachedNotice: data.detachedNotice }
      : {}),
    ...readRecommendationNoteEligibility(data)
  };
}
