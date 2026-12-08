import type { ExploreCategory } from '~/helpers/exploreNav';
import React, { useEffect, useMemo, useRef } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth, tabletMaxWidth } from '~/constants/css';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { useExploreContext, useKeyContext } from '~/contexts';
import DisplayedContent from './DisplayedContent';
import ErrorBoundary from '~/components/ErrorBoundary';
import Search from './Search';
import Categories from './Categories';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';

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
  const SearchBoxRef: React.RefObject<any> = useRef(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    onSetPrevUserId(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const exploreAnchorKey = useMemo(
    () =>
      `explore:${category}:${
        stringIsEmpty(searchText) ? 'browse' : `search:${searchText}`
      }`,
    [category, searchText]
  );

  useScrollAnchorRestoration({
    anchorKey: exploreAnchorKey,
    containerRef: contentRef,
    initialScroll: { type: 'top' },
    itemsReady: true
  });

  const showGlobalContentSearch =
    category === 'subjects' || category === 'videos' || category === 'links';

  return (
    <ErrorBoundary componentPath="Explore/index">
      <div className={pageShellClass} data-welcome-tour="videos">
        <div
          ref={contentRef}
          className={canvasClass}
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
