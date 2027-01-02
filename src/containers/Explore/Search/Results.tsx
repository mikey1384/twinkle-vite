import { countBand } from '~/helpers/analyticsEvents';
import React, { useEffect, useRef, useState } from 'react';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import ContentListItem from '~/components/ContentListItem';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { trackEvent } from '~/helpers/analytics';
import { Color } from '~/constants/css';
import { useAppContext, useExploreContext, useKeyContext } from '~/contexts';
import { mergeResults, SEARCH_TYPES, type SearchType } from './mergeResults';

// every kind of post is searched at once, so the page keeps one list
const filter = 'all';

export default function Results({ searchText }: { searchText: string }) {
  const searchContent = useAppContext((v) => v.requestHelpers.searchContent);
  const resultObj = useExploreContext((v) => v.state.search.resultObj);
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const page = useExploreContext((v) => v.state.search.pages?.[filter]);
  const cached = page?.viewerId === viewerId && page?.text === searchText;
  const more: SearchType[] = cached ? page.more || [] : [];
  const onLoadSearchResults = useExploreContext(
    (v) => v.actions.onLoadSearchResults
  );
  const onLoadMoreSearchResults = useExploreContext(
    (v) => v.actions.onLoadMoreSearchResults
  );
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const requestVersion = useRef(0);
  const searching = !cached && !stringIsEmpty(searchText);
  useEffect(() => {
    const version = ++requestVersion.current;
    setFailed(false);
    setLoadingMore(false);
    const timer = searching ? setTimeout(doSearch, 500) : undefined;
    return () => {
      requestVersion.current = version + 1;
      clearTimeout(timer);
    };

    async function doSearch() {
      try {
        const { results, more } = await searchTypes(SEARCH_TYPES);
        if (version !== requestVersion.current) return;
        trackEvent('search', {
          search_filter: filter,
          result_count_band: countBand(results?.length || 0)
        });
        onLoadSearchResults({
          filter,
          results,
          more,
          searchText,
          viewerId
        });
      } catch (error) {
        if (version !== requestVersion.current) return;
        console.error('Error during search:', error);
        setFailed(true);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, searching, viewerId, retry]);

  const resultsShown = !searching && searchText.length > 1;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        justifyContent: 'center'
      }}
    >
      {searching &&
        (failed ? (
          <Button onClick={() => setRetry(retry + 1)}>Try again</Button>
        ) : (
          <Loading />
        ))}
      {resultsShown &&
        (resultObj[filter] || []).map(
          (result: any) => (
            <div
              key={`${result.contentType}:${result.id}`}
              data-scroll-anchor-id={`explore-search:${result.contentType}:${result.id}`}
              data-scroll-anchor-secondary-id={`${result.contentType}:${result.id}`}
              data-scroll-anchor-content-key={`${result.contentType}:${result.id}`}
            >
              <ContentListItem
                style={{ marginBottom: '1rem' }}
                contentObj={result}
              />
            </div>
          )
        )}
      {resultsShown && resultObj[filter]?.length === 0 && (
        <p
          style={{
            margin: '5rem 0',
            fontSize: '2rem',
            fontWeight: 'bold',
            color: Color.darkerGray(),
            textAlign: 'center',
            overflowWrap: 'anywhere'
          }}
        >
          Nothing found for “{searchText.trim()}”
        </p>
      )}
      {!searching && more.length > 0 && (
        <div style={{ paddingBottom: '8rem' }}>
          <LoadMoreButton
            filled
            loading={loadingMore}
            onClick={loadMoreSearchResults}
          />
        </div>
      )}
    </div>
  );

  async function searchTypes(types: readonly SearchType[], shown: any[] = []) {
    const pages = await Promise.all(
      types.map(async (type) => {
        const shownResults = shown.filter((r) => r.contentType === type);
        const { results, loadMoreButton } = await searchContent({
          filter: type,
          searchText,
          ...(shownResults.length ? { shownResults } : {})
        });
        return { type, results, loadMoreButton };
      })
    );
    return mergeResults(pages);
  }

  async function loadMoreSearchResults() {
    const version = requestVersion.current;
    try {
      setLoadingMore(true);
      const next = await searchTypes(more, resultObj[filter] || []);
      if (version !== requestVersion.current) return;
      onLoadMoreSearchResults({ filter, ...next });
    } catch (error) {
      console.error('Failed to load more search results:', error);
    } finally {
      if (version === requestVersion.current) setLoadingMore(false);
    }
  }
}
