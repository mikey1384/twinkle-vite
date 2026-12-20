import { countBand } from '~/helpers/analyticsEvents';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import ContentListItem from '~/components/ContentListItem';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Link from '~/components/Link';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { trackEvent } from '~/helpers/analytics';
import { Color } from '~/constants/css';
import { useAppContext, useExploreContext, useKeyContext } from '~/contexts';
import { User } from '~/types';

export default function Results({
  filter,
  searchText
}: {
  filter: string;
  searchText: string;
}) {
  const searchContent = useAppContext((v) => v.requestHelpers.searchContent);
  const resultObj = useExploreContext((v) => v.state.search.resultObj);
  const viewerId = Number(useKeyContext((v) => v.myState.userId) || 0);
  const page = useExploreContext((v) => v.state.search.pages?.[filter]);
  const cached = page?.viewerId === viewerId && page?.text === searchText;
  const loadMoreButton = cached && page.loadMoreButton;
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
        const { results, loadMoreButton } = await searchContent({
          filter: filter === 'links' ? 'url' : filter.slice(0, -1),
          searchText
        });
        if (version !== requestVersion.current) return;
        trackEvent('search', {
          search_filter: filter,
          result_count_band: countBand(results?.length || 0)
        });
        onLoadSearchResults({
          filter,
          results,
          loadMoreButton,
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
  }, [filter, searchText, searching, viewerId, retry]);

  const availableFilters = useMemo(
    () =>
      ['videos', 'links', 'subjects'].filter(
        (availableFilter) => availableFilter !== filter
      ),
    [filter]
  );

  const resultsShown = useMemo(() => {
    return !searching && searchText.length > 1;
  }, [searchText.length, searching]);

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
          (result: { id: number; contentType: string; uploader: User }) => (
            <div
              key={result.id}
              data-scroll-anchor-id={`explore-search:${filter}:${result.contentType}:${result.id}`}
              data-scroll-anchor-secondary-id={String(result.id)}
              data-scroll-anchor-content-key={`${result.contentType}:${result.id}`}
            >
              <ContentListItem
                style={{ marginBottom: '1rem' }}
                contentObj={result}
              />
            </div>
          )
        )}
      {!searching && resultObj[filter]?.length === 0 && (
        <div
          style={{
            marginTop: '5rem',
            fontSize: '2.5rem',
            fontWeight: 'bold',
            color: Color.darkerGray(),
            justifyContent: 'center',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <p>{`No ${filter} found`}</p>
            <div
              style={{ marginTop: '5rem', fontSize: '2rem', lineHeight: 1.7 }}
            >
              Search {`"${searchText}"`} for:
              <div style={{ marginTop: '2rem' }}>
                {availableFilters.map((availableFilter, index) => (
                  <p style={{ textTransform: 'capitalize' }} key={index}>
                    <Link
                      style={{ cursor: 'pointer' }}
                      to={`../${availableFilter}`}
                    >
                      {availableFilter}
                    </Link>
                  </p>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {!searching && loadMoreButton && (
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

  async function loadMoreSearchResults() {
    const version = requestVersion.current;
    try {
      setLoadingMore(true);
      const { results: moreResults, loadMoreButton } = await searchContent({
        filter:
          filter === 'links' ? 'url' : filter.substring(0, filter.length - 1),
        searchText,
        shownResults: resultObj[filter] || []
      });
      if (version !== requestVersion.current) return;
      onLoadMoreSearchResults({ results: moreResults, filter, loadMoreButton });
    } catch (error) {
      console.error('Failed to load more search results:', error);
    } finally {
      if (version === requestVersion.current) setLoadingMore(false);
    }
  }
}
