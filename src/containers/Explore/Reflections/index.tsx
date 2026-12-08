import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import ErrorBoundary from '~/components/ErrorBoundary';
import Loading from '~/components/Loading';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import HomeFeedCard from '~/containers/Home/Stories/FeedCard';

const containerClass = css`
  width: 100%;
  margin: 0 auto 4rem;
  display: flex;
  flex-direction: column;
  gap: 16px;
`;

const emptyCardClass = css`
  padding: 4rem 2.4rem;
  text-align: center;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-size: 1.5rem;
`;

export default function ExploreReflections() {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadFeeds = useAppContext((v) => v.requestHelpers.loadFeeds);
  const [feeds, setFeeds] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreButton, setLoadMoreButton] = useState(false);
  const [nextCursor, setNextCursor] = useState<any>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const response = await loadFeeds({
          filter: 'dailyReflection',
          order: 'desc',
          orderBy: 'lastInteraction'
        });
        if (cancelled || !mountedRef.current) return;
        const payload = response?.data || response || {};
        setFeeds(Array.isArray(payload.feeds) ? payload.feeds : []);
        setLoadMoreButton(Boolean(payload.loadMoreButton));
        setNextCursor(payload.nextCursor || null);
      } catch (error) {
        console.error('Error loading reflections:', error);
      } finally {
        if (!cancelled && mountedRef.current) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  async function handleLoadMore() {
    if (loadingMore || !loadMoreButton) return;
    setLoadingMore(true);
    try {
      const lastFeed = feeds[feeds.length - 1];
      const response = await loadFeeds({
        filter: 'dailyReflection',
        order: 'desc',
        orderBy: 'lastInteraction',
        lastFeedId: lastFeed?.feedId,
        lastTimeStamp: lastFeed?.lastInteraction,
        lastCursor: nextCursor || undefined
      });
      if (!mountedRef.current) return;
      const payload = response?.data || response || {};
      const incoming = Array.isArray(payload.feeds) ? payload.feeds : [];
      setFeeds((prev) => {
        const seen = new Set(prev.map((f) => Number(f.feedId)));
        return prev.concat(
          incoming.filter((f: any) => !seen.has(Number(f.feedId)))
        );
      });
      setLoadMoreButton(Boolean(payload.loadMoreButton));
      setNextCursor(payload.nextCursor || null);
    } finally {
      if (mountedRef.current) setLoadingMore(false);
    }
  }

  return (
    <ErrorBoundary componentPath="Explore/Reflections">
      <div className={containerClass} data-testid="explore-reflections-view">
        {loading ? (
          <Loading text="Loading Daily Reflections..." />
        ) : feeds.length === 0 ? (
          <div className={emptyCardClass}>
            No shared reflections yet today. Check back soon!
          </div>
        ) : (
          <>
            {feeds.map((feed, index) => (
              <HomeFeedCard
                key={feed.feedId}
                feed={feed}
                index={index}
                totalCount={feeds.length}
              />
            ))}
            {loadMoreButton ? (
              <LoadMoreButton
                filled
                loading={loadingMore}
                onClick={handleLoadMore}
                style={{ marginTop: '0.8rem' }}
              />
            ) : null}
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}
