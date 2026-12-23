import { useLocation } from 'react-router-dom';
import {
  aiCardSearchFiltersDiffer,
  readCardFilters
} from './AICards/searchFilterUtils';
import { parseTradeSearchParams } from './Trade/queryParams';
import { isSavedAICardsView } from '~/contexts/Explore/savedAICards';
import type { SavedNewspaperEdition } from '~/contexts/Explore/savedNewspaper';
import {
  newspaperArrival,
  newspaperEditionKey,
  requestedNewspaperEdition
} from '~/containers/Newspaper/helpers';
import { useAppNavigationType } from '~/helpers/hooks/useAppNavigationType';
import type { ExploreCategory } from '~/helpers/exploreNav';
import React, { useEffect, useMemo, useRef } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { useExploreContext, useKeyContext } from '~/contexts';
import DisplayedContent from './DisplayedContent';
import ErrorBoundary from '~/components/ErrorBoundary';
import Search from './Search';
import Categories, { EXPLORE_TAB_BAR_HEIGHT } from './Categories';
import {
  getSavedScrollAnchor,
  useScrollAnchorRestoration
} from '~/helpers/hooks/useScrollAnchorRestoration';

const pageShellClass = css`
  width: 100%;
  min-height: 100%;
`;

const canvasClass = css`
  width: 100%;
  max-width: 1200px;
  margin: 0 auto;
  padding: 24px 32px 64px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  @media (max-width: ${tabletMaxWidth}) {
    padding: 20px 24px 64px;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px 16px 80px;
  }
`;

export default function Explore({ category }: { category: ExploreCategory }) {
  const searchText = useExploreContext((v) => v.state.search.searchText);
  const onSetPrevUserId = useExploreContext((v) => v.actions.onSetPrevUserId);
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const SearchBoxRef: React.RefObject<any> = useRef(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onSetPrevUserId(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const showGlobalContentSearch =
    category === 'subjects' || category === 'videos' || category === 'links';
  const { search, pathname, key: locationKey } = useLocation();
  const viewerId = Number(userId || 0);
  const searching = showGlobalContentSearch && !stringIsEmpty(searchText);
  const filters = useMemo(() => readCardFilters(search), [search]);
  const saved = category === 'ai-cards' && isSavedAICardsView(search);
  const filtered = Object.keys(filters).length > 0;
  const view = useMemo(() => {
    if (searching) return 'search:' + searchText;
    if (saved) return 'saved';
    if (category === 'ai-cards') return JSON.stringify(filters);
    if (category === 'trade')
      return JSON.stringify(parseTradeSearchParams(search));
    if (category === 'newspaper') {
      const query = new URLSearchParams(search);
      return JSON.stringify([
        pathname,
        query.get('page'),
        query.get('revision'),
        query.get('story'),
        query.get('focus')
      ]);
    }
    return 'browse';
  }, [category, filters, pathname, saved, search, searchText, searching]);
  const edition: SavedNewspaperEdition | null = useExploreContext((v) => {
    if (category !== 'newspaper') return null;
    const { dayIndex, revision } = requestedNewspaperEdition(pathname, search);
    return v.state.newspaper?.viewerId === viewerId
      ? v.state.newspaper.editions[newspaperEditionKey(dayIndex, revision)] ||
          null
      : null;
  });
  const itemsReady = useExploreContext((v) => {
    if (searching) {
      const page = v.state.search.pages?.[category];
      return page?.viewerId === viewerId && page.text === searchText;
    }
    switch (category) {
      case 'discover':
        return (
          v.state.discover?.viewerId === viewerId && v.state.discover.loaded
        );
      case 'reflections':
        return v.state.reflectionPage?.viewerId === viewerId;
      case 'ai-cards':
        if (saved) {
          return !viewerId || (v.saved.userId === viewerId && v.savedCards.cards !== null);
        }
        return filtered
          ? v.state.aiCards.filteredLoaded &&
              !aiCardSearchFiltersDiffer(v.state.aiCards.prevFilters, filters)
          : v.state.aiCards.loaded;
      case 'newspaper':
        return Boolean(edition);
      default:
        return true;
    }
  });

  const anchorKey = `explore:${viewerId}:${category}:${view}`;
  // A link to one newspaper story opens the paper there, once per visit: Back
  // and Forward return to where the reader was, if this session knows it.
  const navigationType = useAppNavigationType();
  const followedLink = useMemo(
    () => navigationType !== 'POP' || !getSavedScrollAnchor(anchorKey),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [locationKey]
  );
  const arrival = useMemo(
    () =>
      followedLink && edition
        ? newspaperArrival(edition.edition, search, { userId, username })
        : null,
    [edition, followedLink, search, userId, username]
  );

  useScrollAnchorRestoration({
    anchorKey,
    containerRef: contentRef,
    initialScroll: arrival
      ? {
          type: 'anchor',
          primaryId: arrival.primaryId,
          topOffset: arrival.topOffset + EXPLORE_TAB_BAR_HEIGHT
        }
      : { type: 'top' },
    itemsReady
  });

  return (
    <ErrorBoundary componentPath="Explore/index">
      <div className={pageShellClass} data-welcome-tour="videos">
        <div
          ref={contentRef}
          className={canvasClass}
          data-scroll-anchor-group-key={anchorKey}
          data-testid="explore-single-canvas"
        >
          <Categories filter={category} />
          {showGlobalContentSearch && (
            <Search
              innerRef={SearchBoxRef}
              style={{
                width: '100%',
                marginTop: '20px',
                marginBottom: '20px'
              }}
            />
          )}
          <DisplayedContent category={category} />
        </div>
      </div>
    </ErrorBoundary>
  );
}
