import React, { useEffect, useState, useRef } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext, useExploreContext, useKeyContext } from '~/contexts';
import ErrorBoundary from '~/components/ErrorBoundary';
import SectionPanel from '~/components/SectionPanel';
import VideoThumb from '~/components/VideoThumb';
import Icon from '~/components/Icon';
const continueWatchingLabel = 'Continue Watching';
const emptyMessageLabel = `We don't have any videos to recommend to you at the moment`;
const loadingLabel = 'Loading';
const recommendedLabel = 'Recommended';

export default function ContinueWatchingPanel() {
  const userId = useKeyContext((v) => v.myState.userId);
  const loadContinueWatching = useAppContext(
    (v) => v.requestHelpers.loadContinueWatching
  );
  const continueWatchingVideos = useExploreContext(
    (v) => v.state.videos.continueWatchingVideos
  );
  const continueWatchingLoaded = useExploreContext(
    (v) => v.state.videos.continueWatchingLoaded
  );
  const loadMoreContinueWatchingButton = useExploreContext(
    (v) => v.state.videos.loadMoreContinueWatchingButton
  );
  const showingRecommendedVideos = useExploreContext(
    (v) => v.state.videos.showingRecommendedVideos
  );
  const prevUserId = useExploreContext((v) => v.state.prevUserId);
  const onLoadContinueWatching = useExploreContext(
    (v) => v.actions.onLoadContinueWatching
  );
  const onLoadMoreContinueWatching = useExploreContext(
    (v) => v.actions.onLoadMoreContinueWatching
  );

  const [loaded, setLoaded] = useState(continueWatchingLoaded);
  const loadingRef = useRef(false);
  const loadedRef = useRef(false);

  useEffect(() => {
    if (
      !loadingRef.current &&
      (!(continueWatchingLoaded || loadedRef.current) || userId !== prevUserId)
    ) {
      init();
    }

    async function init() {
      loadingRef.current = true;
      const { videos, loadMoreButton, noVideosToContinue } =
        await loadContinueWatching();
      onLoadContinueWatching({
        videos,
        loadMoreButton,
        showingRecommendedVideos: !!noVideosToContinue
      });
      loadedRef.current = true;
      setLoaded(true);
      loadingRef.current = false;
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [continueWatchingLoaded, userId, prevUserId]);

  return (
    <ErrorBoundary componentPath="Explore/Videos/ContinueWatchingPanel">
      <SectionPanel
        loaded={loaded || loadedRef.current}
        innerStyle={{ fontSize: '1.5rem' }}
        emptyMessage={emptyMessageLabel}
        isEmpty={!continueWatchingVideos?.length}
        title={
          loaded || loadedRef.current ? (
            showingRecommendedVideos ? (
              recommendedLabel
            ) : (
              continueWatchingLabel
            )
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                verticalAlign: 0
              }}
            >
              <span>{loadingLabel}</span>
              <Icon style={{ marginLeft: '1rem' }} icon="spinner" pulse />
            </div>
          )
        }
        onLoadMore={handleLoadMoreContinueWatching}
        loadMoreButtonShown={loadMoreContinueWatchingButton}
      >
        <div
          className={css`
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
            gap: 16px;
            width: 100%;
            margin-bottom: 1rem;
            @media (max-width: ${mobileMaxWidth}) {
              grid-template-columns: 1fr;
              gap: 14px;
            }
          `}
        >
          {(continueWatchingVideos || []).map((video: any, index: number) => (
            <div
              key={video.id || index}
              data-scroll-anchor-id={`explore-videos:continue:${video.id || index}`}
              data-scroll-anchor-secondary-id={String(video.id || index)}
              data-scroll-anchor-content-key={
                video.id ? `video:${video.id}` : undefined
              }
              style={{ width: '100%', minWidth: 0 }}
            >
              <VideoThumb
                to={`videos/${video.id}${
                  showingRecommendedVideos ? '' : '?continue=true'
                }`}
                style={{ width: '100%' }}
                video={video}
                user={video.uploader}
              />
            </div>
          ))}
        </div>
      </SectionPanel>
    </ErrorBoundary>
  );

  async function handleLoadMoreContinueWatching() {
    if (!continueWatchingVideos?.length) {
      return;
    }
    try {
      const { videos, loadMoreButton } = await loadContinueWatching(
        continueWatchingVideos[continueWatchingVideos.length - 1]?.viewTimeStamp
      );
      onLoadMoreContinueWatching({ videos, loadMoreButton });
    } catch (error) {
      console.error('Error loading more continue watching videos:', error);
    }
  }
}
