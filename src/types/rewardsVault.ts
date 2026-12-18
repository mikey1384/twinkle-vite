// Canonical Rewards vault contract (API 2.7.63). Every amount, balance and
// rank here is server-owned: the client renders it, never derives it.

export type VaultSource =
  | 'peer_recommendation'
  | 'subject_spark'
  | 'original_subject';

// Author response state (API 2.7.68) on live recommendation notes. A
// historical receipt can keep its display text after withdrawal; only a live
// numeric recommendationId offers Thanks ♥ / Reply.
export interface RecommendationResponseFields {
  recommendationId?: number | null;
  promotedCommentId?: number | null;
  authorThanked?: boolean;
  authorThankedAt?: number | null;
  authorReply?: string | null;
  authorRepliedAt?: number | null;
  authorReplyEditedAt?: number;
}

export interface VaultRecommendationNote extends RecommendationResponseFields {
  userId: number;
  username: string;
  profilePicUrl: string | null;
  noteText: string;
  timeStamp: number;
}

export interface CollectedItem extends RecommendationResponseFields {
  id: number;
  sourceType: VaultSource;
  xpAmount: number;
  contentType: string;
  contentId: number;
  contentTitle: string | null;
  contentPath: string | null;
  recommender: {
    id: number;
    username: string;
    profilePicUrl: string | null;
  } | null;
  noteText: string | null;
  allRecommendationNotes: VaultRecommendationNote[];
  sparkLevel: number | null;
  reason: string | null;
  createdAt: number;
}

export interface CollectionReceipt {
  xp: number;
  previousXP: number;
  xpCollected: number;
  rank: number;
  coins: number;
  coinsCollected: number;
  legacyTwinklesCollected: number;
  totalCollectedCount: number;
  collectedItems: CollectedItem[];
}
