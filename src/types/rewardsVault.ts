// Canonical Rewards vault contract (API 2.7.63). Every amount, balance and
// rank here is server-owned: the client renders it, never derives it.

export type VaultSource =
  | 'peer_recommendation'
  | 'subject_spark'
  | 'original_subject';

export interface VaultRecommendationNote {
  userId: number;
  username: string;
  profilePicUrl: string | null;
  noteText: string;
  timeStamp: number;
}

export interface CollectedItem {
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
