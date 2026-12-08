export interface HomeFeedResponseCursor {
  feedId: number;
  lastRewardLevel: number;
  lastTimeStamp: number;
  lastViewDuration: number;
}

export interface HomeFeedPaginationCursor extends HomeFeedResponseCursor {
  scopeKey: string;
  // Healthy Home Feed (picks redesign): Recommended pages the gem snapshot
  // by offset from a frozen anchor instead of a feed-row cursor.
  gemFeed?: { anchor: number; nextOffset: number };
}

export interface HomeFeedPage {
  feeds: any[];
  loadMoreButton: boolean;
  nextCursor?: HomeFeedResponseCursor | null;
}
