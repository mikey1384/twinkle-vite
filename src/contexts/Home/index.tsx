import React, { useReducer, ReactNode, useMemo } from 'react';
import { createContext } from '../selectableContext';
import HomeActions from './actions';
import HomeReducer from './reducer';
import { initialEarnHomeState } from './earnCache';
import type { HomeFeedPaginationCursor } from './types';

export const HomeContext = createContext({});
export const initialHomeState = {
  category: 'uploads',
  currentFeaturedIndex: 0,
  displayOrder: 'desc',
  topMenuSection: 'start',
  feeds: [],
  feedPaginationCursor: null as HomeFeedPaginationCursor | null,
  feedsOutdated: false,
  fileUploadProgress: null,
  chessPuzzleModalShown: false,
  chessOptionsTargetUser: null,
  groupIds: [],
  groupsObj: {},
  searchedGroupIds: [],
  loadMoreGroupsShown: false,
  isGroupsLoaded: false,
  previewGroups: [],
  inputModalShown: false,
  secretAttachmentUploadProgress: null,
  loadMoreButton: false,
  subFilter: 'all',
  submittingSubject: false,
  uploadingFile: false,
  leaderboardsObj: {},
  grammarLoadingStatus: '',
  grammarGenerationProgress: null as null | { current: number; total: number },
  teacherHomeCache: null,
  // Home's Spotlight carousel as last shown, so coming back to Home paints it
  // at once (keyed by viewer; Spotlight ignores another viewer's copy).
  spotlightCache: null as null | {
    viewerId: number;
    items: any[];
    nextOffset: number | null;
    currentIndex: number;
    fetchedAt: number;
  },
  // XP & KP (/earn) as last shown, so coming back paints it at once:
  // earnHubByKey, earnBoardTab, earnRewardBoardPeriod, earnBountiesShowAll,
  // secondLookCache
  // (viewer-scoped; cleared by RESET_FEEDS on account switch / logout).
  ...initialEarnHomeState
};

export function HomeContextProvider({ children }: { children: ReactNode }) {
  const [homeState, homeDispatch] = useReducer(HomeReducer, initialHomeState);
  const memoizedActions = useMemo(
    () => HomeActions(homeDispatch),
    [homeDispatch]
  );
  const contextValue = useMemo(
    () => ({
      state: homeState,
      actions: memoizedActions
    }),
    [homeState, memoizedActions]
  );

  return (
    <HomeContext.Provider value={contextValue}>
      {children}
    </HomeContext.Provider>
  );
}
