import { countBand } from '~/helpers/analyticsEvents';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Loading from '~/components/Loading';
import ContentListItem from '~/components/ContentListItem';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Link from '~/components/Link';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { trackEvent } from '~/helpers/analytics';
import { Color } from '~/constants/css';
import { useAppContext, useExploreContext } from '~/contexts';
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
  const prevSearchText = useExploreContext(
    (v) => v.state.search.prevSearchText
  );
  const loadMoreButton = useExploreContext(
    (v) => v.state.search.loadMoreButton
  );
  const onLoadSearchResults = useExploreContext(
    (v) => v.actions.onLoadSearchResults
  );
  const onLoadMoreSearchResults = useExploreContext(
    (v) => v.actions.onLoadMoreSearchResults
  );
  const [searching, setSearching] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const prevFilter = useRef(filter);
  const searchTextRef = useRef(searchText);
  const timerRef: React.RefObject<any> = useRef(null);

  useEffect(() => {
    let cancelled = false;

    if (filter !== prevFilter.current) {
      setSearching(true);
      doSearch(searchTextRef.current);
    }
    prevFilter.current = filter;

    return () => {
      cancelled = true;
    };

    async function doSearch(text: string) {
      try {
        const { results, loadMoreButton } = await searchContent({
          filter:
            filter === 'links' ? 'url' : filter.substring(0, filter.length - 1),
          searchText: text
        });
        if (cancelled) return;
        trackEvent('search', {
          search_filter: filter,
          result_count_band: countBand(results?.length || 0)
        });
        onLoadSearchResults({ filter, results, loadMoreButton, searchText: text });
      } catch (error) {
        if (!cancelled) {
          console.error('Error during search:', error);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  useEffect(() => {
    let cancelled = false;
    searchTextRef.current = searchText;

    if (stringIsEmpty(searchText) || searchText === prevSearchText) {
      setSearching(false);
    } else {
      clearTimeout(timerRef.current);
      setSearching(true);
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        doSearch(searchText);
      }, 500);
    }

    return () => {
      cancelled = true;
      clearTimeout(timerRef.current);
      timerRef.current = null;
    };

    async function doSearch(text: string) {
      try {
        const { results, loadMoreButton } = await searchContent({
          filter:
            filter === 'links' ? 'url' : filter.substring(0, filter.length - 1),
          searchText: text
        });
        if (cancelled) return;
        trackEvent('search', {
          search_filter: filter,
          result_count_band: countBand(results?.length || 0)
        });
        onLoadSearchResults({ filter, results, loadMoreButton, searchText: text });
      } catch (error) {
        if (!cancelled) {
          console.error('Error during search:', error);
        }
      } finally {
        if (!cancelled) {
          setSearching(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchText, prevSearchText]);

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
      {(searching || filter !== prevFilter.current) && <Loading />}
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
      {!searching &&
        resultObj[filter]?.length === 0 &&
        filter === prevFilter.current && (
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
    try {
      setLoadingMore(true);
      const { results: moreResults, loadMoreButton } = await searchContent({
        filter:
          filter === 'links' ? 'url' : filter.substring(0, filter.length - 1),
        searchText,
        shownResults: resultObj[filter] || []
      });
      onLoadMoreSearchResults({ results: moreResults, filter, loadMoreButton });
    } catch (error) {
      console.error('Failed to load more search results:', error);
    } finally {
      setLoadingMore(false);
    }
  }
}
