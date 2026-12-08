import React, { useReducer, ReactNode, useMemo } from 'react';
import { createContext } from '../selectableContext';
import ExploreActions from './actions';
import ExploreReducer from './reducer';
import { initialDiscoverState } from './discoverSnapshot';

export const ExploreContext = createContext({});
export const initialExploreState = {
  aiCards: {
    cards: [],
    loaded: false,
    loadMoreShown: false,
    prevFilters: {},
    filteredCards: [],
    filteredLoaded: false,
    filteredLoadMoreShown: false,
    numCards: 0,
    numFilteredCards: 0,
    filteredCardsTotalBv: 0,
    filteredCardsNumHiddenBv: 0
  },
  links: {
    byUserLoaded: false,
    byUserLinks: [],
    loadMoreByUserLinksButtonShown: false,
    loaded: false,
    links: [],
    loadMoreLinksButtonShown: false,
    recommendedsLoaded: false,
    recommendeds: [],
    loadMoreRecommendedsButtonShown: false
  },
  subjects: {
    byUsers: [],
    byUsersExpanded: false,
    byUsersLoadMoreButton: false,
    byUsersLoaded: false,
    featureds: [],
    featuredLoaded: false,
    featuredExpanded: false,
    recommendeds: [],
    recommendedExpanded: false,
    recommendedLoadMoreButton: false,
    loaded: false
  },
  search: {
    resultObj: {
      subjects: [],
      links: [],
      videos: []
    },
    loadMoreButton: false,
    searchText: '',
    prevSearchText: ''
  },
  videos: {
    addPlaylistModalShown: false,
    allPlaylists: [],
    allPlaylistsLoaded: false,
    allVideoThumbs: [],
    continueWatchingVideos: [],
    continueWatchingLoaded: false,
    loadMoreContinueWatchingButton: false,
    featuredPlaylists: [],
    featuredPlaylistsLoaded: false,
    searchedPlaylists: [],
    loadMorePlaylistsButton: false,
    navVideos: {
      nextVideos: [],
      relatedVideos: [],
      otherVideos: [],
      playlistVideos: [],
      continueWatching: []
    },
    loadMoreFeaturedPlaylistsButton: false,
    loadMoreSearchedPlaylistsButton: false,
    playlistsToPin: [],
    selectFeaturedPlaylistsModalShown: false,
    showingRecommendedVideos: false,
    reorderFeaturedPlaylistsShown: false
  },
  // Explore's Discover shelves as last shown (see discoverSnapshot.ts)
  discover: initialDiscoverState,
  prevUserId: null
};

export function ExploreContextProvider({ children }: { children: ReactNode }) {
  const [exploreState, exploreDispatch] = useReducer(
    ExploreReducer,
    initialExploreState
  );
  const memoizedActions = useMemo(
    () => ExploreActions(exploreDispatch),
    [exploreDispatch]
  );
  const contextValue = useMemo(
    () => ({ state: exploreState, actions: memoizedActions }),
    [exploreState, memoizedActions]
  );
  return (
    <ExploreContext.Provider value={contextValue}>
      {children}
    </ExploreContext.Provider>
  );
}
