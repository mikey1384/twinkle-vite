import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import {
  borderRadius,
  Color,
  lineClamp,
  mobileMaxWidth,
  tabletMaxWidth
} from '~/constants/css';
import { useAppContext } from '~/contexts';
import { trackEvent } from '~/helpers/analytics';
import {
  isAnalyticsForegroundActive,
  subscribeToAnalyticsForegroundResume
} from '~/helpers/analyticsActivity';
import {
  selectPostVideoDiscoveryBuilds,
  type PostVideoDiscoveryBuild,
  type PostVideoDiscoveryTrigger
} from './postVideoDiscoveryState';

const DISCOVERY_CACHE_TTL_MS = 5 * 60 * 1000;
const DISCOVERY_BUILD_LIMIT = 3;

interface DiscoveryCacheEntry {
  userId: number;
  fetchedAt: number;
  builds: PostVideoDiscoveryBuild[];
}

let cachedDiscoveryBuilds: DiscoveryCacheEntry | null = null;

export function resetPostVideoDiscoveryCacheForTest() {
  cachedDiscoveryBuilds = null;
}

const cardClass = css`
  background: ${Color.white()};
  border: 1px solid ${Color.logoBlue(0.24)};
  border-radius: ${borderRadius};
  padding: 1.6rem 1.8rem;
  margin-top: 1rem;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.05);

  @media (max-width: ${tabletMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    padding: 1.4rem 1.4rem;
  }

  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.5rem 1.4rem;
  }
`;

const headerRowClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
`;

const headerCopyClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
`;

const statusPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  width: fit-content;
  padding: 0.28rem 0.85rem;
  border-radius: 999px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #047857;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.3;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.5rem;
    padding: 0.35rem 1rem;
  }
`;

const headingClass = css`
  margin: 0;
  color: ${Color.darkBlueGray()};
  font-size: 1.85rem;
  font-weight: 800;
  line-height: 1.25;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 2.1rem;
  }
`;

const dismissButtonClass = css`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 44px;
  min-height: 44px;
  margin: -0.6rem -0.6rem 0 0;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 999px;
  background: transparent;
  color: ${Color.lightBlueGray()};
  font-size: 1.5rem;
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;

  @media (hover: hover) {
    &:hover {
      background: ${Color.extraLightGray()};
      color: ${Color.darkBlueGray()};
    }
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.85rem;
  }
`;

function getBuildsGridClass(columnCount: number) {
  return css`
    display: grid;
    grid-template-columns: repeat(${columnCount}, minmax(0, 1fr));
    gap: 1.2rem;
    margin-top: 1.2rem;

    @media (max-width: ${mobileMaxWidth}) {
      grid-template-columns: minmax(0, 1fr);
      gap: 1rem;
      margin-top: 1.2rem;
    }
  `;
}

const buildCardClass = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow: hidden;
  border-radius: 10px;
  border: 1px solid ${Color.logoBlue(0.2)};
  background: ${Color.whiteBlueGray()};
  color: inherit;
  text-decoration: none;
  transition:
    border-color 0.15s ease,
    box-shadow 0.15s ease,
    transform 0.15s ease;

  &:hover {
    text-decoration: none;
  }

  @media (hover: hover) {
    &:hover {
      border-color: ${Color.logoBlue()};
      box-shadow: 0 4px 12px rgba(30, 110, 183, 0.12);
      transform: translateY(-1px);
    }
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    align-items: stretch;
    min-height: 68px;
  }
`;

const thumbnailWrapClass = css`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: ${Color.logoBlue(0.1)};
  color: ${Color.darkOceanBlue()};
  font-size: 2.2rem;

  img {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    background: ${Color.logoBlue(0.1)};
  }

  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: auto;
    height: 100%;
    min-height: 68px;
  }
`;

const buildBodyClass = css`
  min-width: 0;
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  flex: 1;

  @media (max-width: ${mobileMaxWidth}) {
    padding: 1rem 1.25rem;
    justify-content: center;
  }
`;

const buildTitleClass = css`
  color: ${Color.darkBlueGray()};
  font-size: 1.45rem;
  font-weight: 800;
  line-height: 1.3;
  overflow-wrap: anywhere;
  ${lineClamp(2)}

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.75rem;
  }
`;

const buildMetaRowClass = css`
  margin-top: auto;
  padding-top: 0.3rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
`;

const buildAuthorClass = css`
  min-width: 0;
  color: ${Color.lightBlueGray()};
  font-size: 1.3rem;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.5rem;
  }
`;

const buildPlayCueClass = css`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  color: ${Color.darkOceanBlue()};
  font-size: 1.3rem;
  font-weight: 800;

  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.5rem;
  }
`;

const skeletonCardClass = css`
  border-radius: 10px;
  border: 1px solid var(--ui-border);
  background: ${Color.whiteBlueGray()};
  overflow: hidden;
  display: flex;
  flex-direction: column;

  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    min-height: 68px;
  }
`;

const skeletonThumbClass = css`
  width: 100%;
  aspect-ratio: 16 / 10;
  background: ${Color.logoBlue(0.1)};

  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: auto;
    height: 100%;
    min-height: 68px;
  }
`;

const skeletonBodyClass = css`
  min-height: 7.6rem;
  padding: 1rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  justify-content: center;

  @media (max-width: ${mobileMaxWidth}) {
    min-height: 0;
    padding: 1rem 1.25rem;
  }
`;

const skeletonLineClass = css`
  height: 1.35rem;
  border-radius: 6px;
  background: ${Color.logoBlue(0.14)};
`;

const footerClass = css`
  margin-top: 1.4rem;
  padding-top: 1.3rem;
  border-top: 1px solid var(--ui-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;

  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 1.3rem;
    padding-top: 1.2rem;
    flex-direction: column;
    align-items: stretch;
    gap: 1rem;
  }
`;

const footerNoBorderClass = css`
  margin-top: 0.9rem;
  padding-top: 0;
  border-top: 0;
`;

const footerCopyClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;

  strong {
    color: ${Color.darkBlueGray()};
    font-size: 1.5rem;
    font-weight: 800;
    line-height: 1.3;
  }

  span {
    color: ${Color.lightBlueGray()};
    font-size: 1.3rem;
    line-height: 1.4;
  }

  @media (max-width: ${mobileMaxWidth}) {
    strong {
      font-size: 1.8rem;
    }

    span {
      font-size: 1.55rem;
    }
  }
`;

const footerSubtitleCompactOnMobileClass = css`
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

const footerActionsClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;

  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
  }
`;

const primaryCtaClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  min-height: 44px;
  padding: 0 1.6rem;
  border-radius: 999px;
  background: ${Color.darkOceanBlue()};
  color: ${Color.white()};
  font-size: 1.4rem;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.15s ease;

  &:hover {
    text-decoration: none;
    color: ${Color.white()};
  }

  @media (hover: hover) {
    &:hover {
      background: ${Color.darkerOceanBlue()};
    }
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    flex: 1 1 auto;
    font-size: 1.7rem;
    padding: 0 1.8rem;
  }
`;

const secondaryCtaClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 1.35rem;
  border-radius: 999px;
  border: 1px solid ${Color.logoBlue(0.32)};
  background: ${Color.white()};
  color: ${Color.darkBlueGray()};
  font-size: 1.35rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  transition: background-color 0.15s ease, border-color 0.15s ease;

  &:hover {
    text-decoration: none;
    color: ${Color.darkBlueGray()};
  }

  @media (hover: hover) {
    &:hover {
      background: ${Color.whiteBlueGray()};
      border-color: ${Color.logoBlue(0.55)};
    }
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (max-width: ${mobileMaxWidth}) {
    flex: 1 1 auto;
    font-size: 1.65rem;
    padding: 0 1.6rem;
  }
`;

export default function PostVideoDiscoveryCard({
  completedVideoId,
  trigger,
  userId,
  onDismiss
}: {
  completedVideoId: number;
  trigger: PostVideoDiscoveryTrigger;
  userId: number;
  onDismiss: () => void;
}) {
  const location = useLocation();
  const headingId = useId();
  const loadTodayTopViewedBuild = useAppContext(
    (v) => v.requestHelpers.loadTodayTopViewedBuild
  );
  const loadPublicBuilds = useAppContext(
    (v) => v.requestHelpers.loadPublicBuilds
  );
  const [builds, setBuilds] = useState<PostVideoDiscoveryBuild[]>(() => {
    if (
      cachedDiscoveryBuilds &&
      cachedDiscoveryBuilds.userId === userId &&
      Date.now() - cachedDiscoveryBuilds.fetchedAt < DISCOVERY_CACHE_TTL_MS
    ) {
      return cachedDiscoveryBuilds.builds;
    }
    return [];
  });
  const [loading, setLoading] = useState(() => {
    return !(
      cachedDiscoveryBuilds &&
      cachedDiscoveryBuilds.userId === userId &&
      Date.now() - cachedDiscoveryBuilds.fetchedAt < DISCOVERY_CACHE_TTL_MS
    );
  });
  const [failedThumbIds, setFailedThumbIds] = useState<Record<number, boolean>>(
    {}
  );
  const trackedRevealKeyRef = useRef('');

  const runtimeBackTo = `${location.pathname}${location.search}${location.hash}`;

  useEffect(() => {
    setFailedThumbIds({});
    const hasFreshCache =
      cachedDiscoveryBuilds &&
      cachedDiscoveryBuilds.userId === userId &&
      Date.now() - cachedDiscoveryBuilds.fetchedAt < DISCOVERY_CACHE_TTL_MS;
    if (hasFreshCache && cachedDiscoveryBuilds) {
      setBuilds(cachedDiscoveryBuilds.builds);
      setLoading(false);
      return;
    }

    let canceled = false;
    setBuilds([]);
    setLoading(true);
    void handleLoadBuilds();

    async function handleLoadBuilds() {
      try {
        const [todayResult, popularResult] = await Promise.allSettled([
          loadTodayTopViewedBuild(),
          loadPublicBuilds({
            sort: 'popular',
            scope: 'all',
            excludeMine: true,
            limit: 6
          })
        ]);
        if (canceled) return;
        const todayData =
          todayResult.status === 'fulfilled' ? todayResult.value : null;
        const popularData =
          popularResult.status === 'fulfilled' ? popularResult.value : null;
        const selected = selectPostVideoDiscoveryBuilds({
          trendingBuild: todayData?.build,
          topBuilds: todayData?.topBuilds,
          popularBuilds: popularData?.builds,
          excludeUserId: userId,
          limit: DISCOVERY_BUILD_LIMIT
        });
        if (selected.length > 0) {
          cachedDiscoveryBuilds = {
            userId,
            fetchedAt: Date.now(),
            builds: selected
          };
        }
        setBuilds(selected);
      } catch (error) {
        console.error('Failed to load post-video discovery builds:', error);
        if (!canceled) {
          setBuilds([]);
        }
      } finally {
        if (!canceled) {
          setLoading(false);
        }
      }
    }

    return () => {
      canceled = true;
    };
    // loadTodayTopViewedBuild and loadPublicBuilds are stable request helpers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (loading) return;
    const revealKey = `${userId}:${completedVideoId}:${trigger}`;
    if (trackedRevealKeyRef.current === revealKey) return;
    function trackIfForeground() {
      if (
        trackedRevealKeyRef.current === revealKey ||
        !isAnalyticsForegroundActive()
      ) {
        return;
      }
      trackedRevealKeyRef.current = revealKey;
      trackEvent('post_video_discovery_shown', {
        video_id: completedVideoId,
        trigger,
        build_count: builds.length
      });
    }
    trackIfForeground();
    return subscribeToAnalyticsForegroundResume(trackIfForeground);
  }, [builds.length, completedVideoId, loading, trigger, userId]);

  const hasBuilds = builds.length > 0;
  const showEmptyFallback = !loading && !hasBuilds;
  const gridColumnCount = loading
    ? DISCOVERY_BUILD_LIMIT
    : Math.max(1, Math.min(builds.length, DISCOVERY_BUILD_LIMIT));

  return (
    <section
      className={cardClass}
      aria-labelledby={headingId}
      aria-busy={loading}
      data-post-video-discovery=""
    >
      <div className={headerRowClass}>
        <div className={headerCopyClass}>
          {trigger === 'playlist_complete' && (
            <span className={statusPillClass}>
              <Icon icon="check-circle" />
              <span>Playlist complete</span>
            </span>
          )}
          <h2 id={headingId} className={headingClass}>
            {showEmptyFallback
              ? 'Build your own game with AI'
              : 'Play a game made by a student'}
          </h2>
        </div>
        <button
          type="button"
          className={dismissButtonClass}
          aria-label="Hide game suggestions for this session"
          title="Hide for this session"
          onClick={handleDismiss}
        >
          <Icon icon="times" />
        </button>
      </div>

      {loading ? (
        <div className={getBuildsGridClass(gridColumnCount)} aria-hidden="true">
          {[0, 1, 2].map((slot) => (
            <div key={slot} className={skeletonCardClass}>
              <div className={skeletonThumbClass} />
              <div className={skeletonBodyClass}>
                <div className={skeletonLineClass} style={{ width: '78%' }} />
                <div className={skeletonLineClass} style={{ width: '52%' }} />
              </div>
            </div>
          ))}
        </div>
      ) : (
        hasBuilds && (
          <div className={getBuildsGridClass(gridColumnCount)}>
            {builds.map((build, index) => {
              const showThumbnail =
                Boolean(build.thumbnailUrl) && !failedThumbIds[build.id];
              return (
                <Link
                  key={build.id}
                  to={`/app/${build.id}`}
                  state={{ runtimeBackTo }}
                  className={buildCardClass}
                  onClick={() => handleBuildClick(build.id, index + 1)}
                >
                  <div className={thumbnailWrapClass} aria-hidden="true">
                    <Icon icon="laptop-code" />
                    {showThumbnail && build.thumbnailUrl && (
                      <img
                        src={build.thumbnailUrl}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => handleThumbnailError(build.id)}
                      />
                    )}
                  </div>
                  <div className={buildBodyClass}>
                    <strong className={buildTitleClass}>{build.title}</strong>
                    <div className={buildMetaRowClass}>
                      <span className={buildAuthorClass}>
                        {build.username ? `by ${build.username}` : 'Student app'}
                      </span>
                      <span className={buildPlayCueClass}>
                        <span>Play</span>
                        <Icon icon="chevron-right" />
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )
      )}

      <div
        className={
          showEmptyFallback
            ? `${footerClass} ${footerNoBorderClass}`
            : footerClass
        }
      >
        <div className={footerCopyClass}>
          {!showEmptyFallback && <strong>Build your own game with AI</strong>}
          <span
            className={
              showEmptyFallback
                ? undefined
                : footerSubtitleCompactOnMobileClass
            }
          >
            Describe an idea and make a playable game others can try.
          </span>
        </div>
        <div className={footerActionsClass}>
          <Link
            to="/build"
            className={primaryCtaClass}
            onClick={() => handleBuildCtaClick('build_studio')}
          >
            <Icon icon="wand-magic-sparkles" />
            <span>Build with AI</span>
          </Link>
          <Link
            to="/build/community/leaderboard"
            className={secondaryCtaClass}
            onClick={() => handleBuildCtaClick('browse_builds')}
          >
            <span>More games</span>
            <Icon icon="chevron-right" />
          </Link>
        </div>
      </div>
    </section>
  );

  function handleThumbnailError(buildId: number) {
    setFailedThumbIds((prev) =>
      prev[buildId] ? prev : { ...prev, [buildId]: true }
    );
  }

  function handleBuildClick(buildId: number, position: number) {
    trackEvent('post_video_discovery_play_click', {
      video_id: completedVideoId,
      build_id: buildId,
      position
    });
  }

  function handleBuildCtaClick(target: 'build_studio' | 'browse_builds') {
    trackEvent('post_video_discovery_build_cta_click', {
      video_id: completedVideoId,
      target
    });
  }

  function handleDismiss() {
    trackEvent('post_video_discovery_dismiss', {
      video_id: completedVideoId
    });
    onDismiss();
  }
}
