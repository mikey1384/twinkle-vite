import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import Banner from '~/components/Banner';
import ErrorBoundary from '~/components/ErrorBoundary';
import HomeFilter from './HomeFilter';
import TopMenu from '../TopMenu';
import Featured from './Featured';
import RewardDigestCard from './RewardDigestCard';
import PublicGroupCard from './PublicGroupCard';
import HomeFeedRefreshBar from './HomeFeedRefreshBar';
import ClassOfferCard from '~/containers/Classrooms/OfferCard';
import ContentPanel from '~/components/ContentPanel';
import HomeFeedCard from './FeedCard';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useInfiniteScroll } from '~/helpers/hooks';
import {
  useAppContext,
  useHomeContext,
  useNotiContext,
  useKeyContext
} from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { useScrollAnchor } from './hooks/useScrollAnchor';
import { useHomeFeedImpressions } from './useHomeFeedImpressions';
import {
  getSavedScrollAnchor,
  seedSavedScrollAnchor
} from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  HOME_FEED_LIFELINE_ANCHOR_KEY,
  saveHomeFeedLifeline,
  saveHomeFeedLifelineAnchor,
  takeHomeFeedLifeline
} from '~/helpers/homeFeedLifeline';
import {
  compareRefreshedHomeTop,
  getNewestFeedLastInteraction,
  getReconciledNumNewPostsAfterRefresh,
  getTopHomeFeedIds,
  type HomeRefreshOutcome
} from '~/helpers/homeFeedFreshness';
import { isPublicGroupFeed } from '~/helpers/publicGroupFeed';
import { getStoredItem } from '~/helpers/userDataHelpers';
import { HOME_FEED_PERFORMANCE_FORCE_KEY } from '~/constants/defaultValues';
import { resetAppShellScroll } from '~/helpers/appShellScroll';
import { getBountyStacks } from '~/helpers/homeBountyStacks';
import type {
  HomeFeedPage,
  HomeFeedPaginationCursor,
  HomeFeedResponseCursor
} from '~/contexts/Home/types';

const hiThereLabel = 'Hi there!';
const HOME_FEED_CLIENT_PERFORMANCE_DEFAULT_PROD_SAMPLE_RATE = 0.02;
const homeFeedNewPostsScrollResetSuppressionMs = 1200;

const categoryObj: Record<string, any> = {
  uploads: {
    filter: 'all',
    orderBy: 'lastInteraction'
  },
  recommended: {
    filter: 'all',
    isRecommended: true,
    orderBy: 'lastInteraction'
  },
  responses: {
    filter: 'comment',
    orderBy: 'totalRewards'
  },
  dailyReflections: {
    filter: 'dailyReflection',
    orderBy: 'lastInteraction'
  }
};

type HomeFeedLoadMoreSource = 'button' | 'scroll';

// Healthy Home Feed (picks redesign). Whether the server's gem feed is on is
// remembered for 30 minutes (across reloads), so a cold Home load makes one
// request, not two in a row. Unknown: both are asked in parallel.
const GEM_FEED_STATE_KEY = 'twinkle:gem-feed-state';
const GEM_FEED_STATE_TTL_MS = 30 * 60 * 1000;

function readGemFeedState(): boolean | null {
  try {
    const saved = JSON.parse(localStorage.getItem(GEM_FEED_STATE_KEY) || 'null');
    if (!saved || Date.now() - Number(saved.at) > GEM_FEED_STATE_TTL_MS) return null;
    return Boolean(saved.on);
  } catch {
    return null;
  }
}

function writeGemFeedState(on: boolean) {
  try {
    localStorage.setItem(GEM_FEED_STATE_KEY, JSON.stringify({ on, at: Date.now() }));
  } catch {
    // storage unavailable: the next load just asks again
  }
}

interface GemFeedHomePage extends HomeFeedPage {
  gemFeedCursor: { anchor: number; nextOffset: number } | null;
  // the Home visit this page belongs to (null when the response has none)
  anchor: number | null;
}

function toGemFeedHomePage(data: any): GemFeedHomePage | null {
  if (!data?.gemFeed || !Array.isArray(data.feeds)) return null;
  const anchor = Number(data.anchor);
  const nextOffset = Number(data.nextOffset);
  const loadMoreButton =
    Boolean(data.loadMoreButton) &&
    !data.caughtUp &&
    Number.isFinite(anchor) &&
    Number.isFinite(nextOffset);
  return {
    feeds: data.feeds,
    loadMoreButton,
    gemFeedCursor: loadMoreButton ? { anchor, nextOffset } : null,
    anchor: Number.isFinite(anchor) && anchor > 0 ? anchor : null
  };
}

interface HomeFeedLoadMoreFeedback {
  message: string;
  recovery: 'continue' | 'refresh' | 'reset';
  tone: 'error' | 'notice';
}

function getCanonicalHomeFeedPage(data: unknown): HomeFeedPage {
  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray((data as HomeFeedPage).feeds) ||
    typeof (data as HomeFeedPage).loadMoreButton !== 'boolean'
  ) {
    throw new Error('Invalid home feed response');
  }

  const page = data as HomeFeedPage;
  if (!Object.prototype.hasOwnProperty.call(page, 'nextCursor')) {
    // Transitional compatibility while API instances roll over. The fallback
    // still comes from confirmed response rows, never locally guessed state.
    return page;
  }
  if (page.nextCursor === null) return page;
  const nextCursor = normalizeHomeFeedResponseCursor(page.nextCursor);
  if (!nextCursor) {
    throw new Error('Invalid home feed pagination cursor');
  }
  return { ...page, nextCursor };
}

function normalizeHomeFeedResponseCursor(
  value: unknown
): HomeFeedResponseCursor | null {
  if (!value || typeof value !== 'object') return null;
  const cursor = value as HomeFeedResponseCursor;
  const feedId = Number(cursor.feedId);
  const lastRewardLevel = Number(cursor.lastRewardLevel);
  const lastTimeStamp = Number(cursor.lastTimeStamp);
  const lastViewDuration = Number(cursor.lastViewDuration);
  if (
    !Number.isFinite(feedId) ||
    feedId <= 0 ||
    !Number.isFinite(lastRewardLevel) ||
    !Number.isFinite(lastTimeStamp) ||
    !Number.isFinite(lastViewDuration)
  ) {
    return null;
  }
  return { feedId, lastRewardLevel, lastTimeStamp, lastViewDuration };
}

function getHomeFeedPaginationScopeKey({
  category,
  displayOrder,
  orderBy,
  subFilter
}: {
  category: string;
  displayOrder: string;
  orderBy: string;
  subFilter: string | null;
}) {
  return `${category}:${subFilter || ''}:${displayOrder}:${orderBy}`;
}

function getHomeFeedPaginationCursor({
  feeds,
  filter,
  orderBy,
  page,
  scopeKey
}: {
  feeds: any[];
  filter: string;
  orderBy: string;
  page?: HomeFeedPage;
  scopeKey: string;
}): HomeFeedPaginationCursor | null {
  if (page && Object.prototype.hasOwnProperty.call(page, 'nextCursor')) {
    const responseCursor = normalizeHomeFeedResponseCursor(page.nextCursor);
    return responseCursor ? { ...responseCursor, scopeKey } : null;
  }

  const lastFeed = feeds[feeds.length - 1];
  const feedId = Number(lastFeed?.feedId || 0);
  if (feedId <= 0) return null;
  const lastTimeStamp = Number(
    filter === 'watched'
      ? lastFeed?.viewTimeStamp ?? 0
      : orderBy === 'timeStamp'
      ? lastFeed?.timeStamp ?? lastFeed?.lastInteraction ?? 0
      : lastFeed?.lastInteraction ?? lastFeed?.timeStamp ?? 0
  );
  return {
    feedId,
    lastRewardLevel: Number(lastFeed?.rewardLevel || 0),
    lastTimeStamp: Number.isFinite(lastTimeStamp) ? lastTimeStamp : 0,
    lastViewDuration: Number(lastFeed?.totalViewDuration || 0),
    scopeKey
  };
}

function getHomeFeedPerformanceNow() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

function getHomeFeedClientPerformanceSampleRate() {
  const configuredRate = Number(
    import.meta.env.VITE_HOME_FEED_CLIENT_PERF_SAMPLE_RATE
  );
  if (Number.isFinite(configuredRate)) {
    return Math.min(Math.max(configuredRate, 0), 1);
  }
  return import.meta.env.PROD
    ? HOME_FEED_CLIENT_PERFORMANCE_DEFAULT_PROD_SAMPLE_RATE
    : 0;
}

function shouldSampleHomeFeedClientPerformance() {
  if (getStoredItem(HOME_FEED_PERFORMANCE_FORCE_KEY) === '1') return true;
  const sampleRate = getHomeFeedClientPerformanceSampleRate();
  return sampleRate > 0 && Math.random() < sampleRate;
}

function createHomeFeedClientRequestId() {
  const randomId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2);
  // The "force" prefix is set ONLY when the owner's Capture toggle is on, never
  // for the random client sample (which also sends clientRequestId/feedPerf).
  // The server uses it as the distinct opt-in signal that gates the expensive
  // EXPLAIN capture, so random samples stay cheap.
  const forced = getStoredItem(HOME_FEED_PERFORMANCE_FORCE_KEY) === '1';
  return `home-feed${forced ? '-force' : ''}:${Date.now().toString(36)}:${randomId}`;
}

function getHomeFeedScrollSnapshot() {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return {
      remainingPx: 0,
      scrollHeight: 0,
      scrollTop: 0,
      viewportHeight: 0
    };
  }

  const appElement = document.getElementById('App');
  const scrollingElement =
    document.scrollingElement || document.documentElement;
  const scrollHeight = Math.max(
    appElement?.scrollHeight || 0,
    scrollingElement?.scrollHeight || 0
  );
  const scrollTop = Math.max(
    appElement?.scrollTop || 0,
    scrollingElement?.scrollTop || 0
  );
  const viewportHeight = window.innerHeight || 0;

  return {
    remainingPx: Math.max(0, scrollHeight - scrollTop - viewportHeight),
    scrollHeight,
    scrollTop,
    viewportHeight
  };
}

function getHomeFeedIds(feeds: any[] = []) {
  return feeds
    .map((feed) => Number(feed?.feedId || 0))
    .filter((feedId) => feedId > 0);
}

function countDuplicateHomeFeedIds(feeds: any[] = []) {
  const feedIds = getHomeFeedIds(feeds);
  return feedIds.length - new Set(feedIds).size;
}

function countReturnedExistingFeedIds({
  existingFeeds,
  returnedFeeds
}: {
  existingFeeds: any[];
  returnedFeeds: any[];
}) {
  const existingFeedIds = new Set(getHomeFeedIds(existingFeeds));
  return getHomeFeedIds(returnedFeeds).filter((feedId) =>
    existingFeedIds.has(feedId)
  ).length;
}

function getHomeFeedAnchorId(feed: { [key: string]: any } = {}, index: number) {
  const parts = [
    getHomeFeedAnchorPart('feed', feed.feedId),
    getHomeFeedAnchorPart('type', feed.contentType),
    getHomeFeedAnchorPart('content', feed.contentId),
    getHomeFeedAnchorPart('activity', feed.feedActivityType),
    getHomeFeedAnchorPart('rootType', feed.rootType),
    getHomeFeedAnchorPart('root', feed.rootId),
    getHomeFeedAnchorPart('rootComment', feed.rootCommentId),
    getHomeFeedAnchorPart('subject', feed.subjectId),
    getHomeFeedAnchorPart('uploader', feed.uploaderId),
    getHomeFeedAnchorPart('time', feed.timeStamp),
    getHomeFeedAnchorPart('last', feed.lastInteraction),
    getHomeFeedAnchorPart('view', feed.viewTimeStamp),
    getHomeFeedAnchorPart('position', index)
  ].filter(Boolean);

  return parts.length > 0 ? parts.join('|') : `position:${index}`;
}

function getHomeFeedAnchorPart(label: string, value: unknown) {
  const normalizedValue =
    value === null || typeof value === 'undefined' ? '' : String(value).trim();
  return normalizedValue ? `${label}:${normalizedValue}` : '';
}

export default function Stories() {
  const loadingMoreRef = useRef(false);
  const loadFeeds = useAppContext((v) => v.requestHelpers.loadFeeds);
  const loadGemFeed = useAppContext((v) => v.requestHelpers.loadGemFeed);
  const loadNewFeeds = useAppContext((v) => v.requestHelpers.loadNewFeeds);
  const recordHomeFeedPerformance = useAppContext(
    (v) => v.requestHelpers.recordHomeFeedPerformance
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const { observeCard, markFeedSeen, flushImpressions } =
    useHomeFeedImpressions();
  const username = useKeyContext((v) => v.myState.username);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const alertRole = useRoleColor('alert', { fallback: 'gold' });
  const alertColorKey = alertRole.colorKey;
  const warningRole = useRoleColor('warning', { fallback: 'redOrange' });
  const warningColorKey = warningRole.colorKey;
  const numNewPosts = useNotiContext((v) => v.state.numNewPosts);
  const onResetNumNewPosts = useNotiContext(
    (v) => v.actions.onResetNumNewPosts
  );
  const navigate = useNavigate();
  const onSetNumNewPosts = useNotiContext((v) => v.actions.onSetNumNewPosts);
  const category = useHomeContext((v) => v.state.category);
  const displayOrder = useHomeContext((v) => v.state.displayOrder);
  const feedPaginationCursor = useHomeContext(
    (v) => v.state.feedPaginationCursor
  ) as HomeFeedPaginationCursor | null;
  const feeds = useHomeContext((v) => v.state.feeds);
  const loadMoreButton = useHomeContext((v) => v.state.loadMoreButton);
  const loaded = useHomeContext((v) => v.state.loaded);
  const feedsOutdated = useHomeContext((v) => v.state.feedsOutdated);
  const subFilter = useHomeContext((v) => v.state.subFilter);
  const onSetInputModalShown = useHomeContext(
    (v) => v.actions.onSetInputModalShown
  );
  const onChangeCategory = useHomeContext((v) => v.actions.onChangeCategory);
  const onChangeSubFilter = useHomeContext((v) => v.actions.onChangeSubFilter);
  const onLoadFeeds = useHomeContext((v) => v.actions.onLoadFeeds);
  const onLoadMoreFeeds = useHomeContext((v) => v.actions.onLoadMoreFeeds);
  const onLoadNewFeeds = useHomeContext((v) => v.actions.onLoadNewFeeds);
  const onSetDisplayOrder = useHomeContext((v) => v.actions.onSetDisplayOrder);
  const onSetFeedsOutdated = useHomeContext(
    (v) => v.actions.onSetFeedsOutdated
  );

  const [loadingFeeds, setLoadingFeeds] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreFeedback, setLoadMoreFeedback] =
    useState<HomeFeedLoadMoreFeedback | null>(null);
  const [loadingNewFeeds, setLoadingNewFeeds] = useState(false);
  // the Refresh bar above the first card
  const [feedUpdatedAt, setFeedUpdatedAt] = useState(() => Date.now());
  const [refreshingFeed, setRefreshingFeed] = useState(false);
  const [refreshOutcome, setRefreshOutcome] =
    useState<HomeRefreshOutcome | null>(null);
  const refreshOutcomeTimerRef = useRef<number | undefined>(undefined);
  useEffect(
    () => () => window.clearTimeout(refreshOutcomeTimerRef.current),
    []
  );
  const [gemFeedActive, setGemFeedActive] = useState(false);
  const categoryRef: React.RefObject<any> = useRef(category);
  const ContainerRef = useRef(null);
  const FeedListRef = useRef<HTMLDivElement | null>(null);
  const subFilterRef = useRef<string | null>(subFilter);
  const displayOrderRef = useRef(displayOrder);
  const numNewPostsRef = useRef(numNewPosts);
  const mountedRef = useRef(true);
  const feedRequestSeqRef = useRef(0);
  const loadMoreGenerationRef = useRef(0);
  const loadMoreRequestCountRef = useRef(0);
  const loadMoreAbortRef = useRef<AbortController | null>(null);

  const loadingPosts = loadingFeeds;

  const { panelVars } = useHomePanelVars(0.08);
  const feedListClass = useMemo(
    () => css`
      display: flex;
      flex-direction: column;
      width: 100%;
    `,
    []
  );
  const [expandedBountyStacks, setExpandedBountyStacks] = useState<
    Record<string, boolean>
  >({});
  const { stacks: bountyStacks, hidden: hiddenBountyFeeds } = useMemo(
    () => getBountyStacks(feeds || []),
    [feeds]
  );
  /* The layers sit below the card's bottom edge instead of behind it, so no
     z-index or stacking context is needed (cards rely on their own z-index
     to keep menus above the next card). */
  const bountyStackClass = useMemo(
    () => css`
      position: relative;
      &.stacked {
        margin-bottom: 1.6rem;
        &::before,
        &::after {
          content: '';
          position: absolute;
          height: 0.7rem;
          border: 1px solid var(--ui-border);
          border-top: 0;
          border-radius: 0 0 14px 14px;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05);
          pointer-events: none;
        }
        &::before {
          top: calc(100% - 1px);
          left: 1.2rem;
          right: 1.2rem;
          background: #eef2f8;
        }
        &::after {
          top: calc(100% + 0.7rem - 1px);
          left: 2.4rem;
          right: 2.4rem;
          background: #e2e8f2;
        }
      }
    `,
    []
  );
  const bountyStackToggleClass = useMemo(
    () => css`
      display: block;
      margin: 0.3rem auto 0;
      padding: 0.5rem 1.4rem;
      border: 1px solid var(--ui-border);
      border-radius: 999px;
      background: #fff;
      color: inherit;
      font: inherit;
      font-size: 1.3rem;
      font-weight: 600;
      cursor: pointer;
      &:hover {
        background: rgba(0, 0, 0, 0.03);
      }
    `,
    []
  );
  const feedItemCustomClass = useMemo(
    () => css`
      /* spacing only; no background, no border */
      padding: 0.55rem 0.9rem;
      transition: background 0.15s ease;
      &:first-of-type {
        padding-top: 0;
      }
      @media (max-width: ${mobileMaxWidth}) {
        padding: 0.65rem 0;
      }
    `,
    []
  );
  useEffect(() => {
    subFilterRef.current = subFilter;
  }, [subFilter]);

  useEffect(() => {
    categoryRef.current = category;
  }, [category]);

  useEffect(() => {
    displayOrderRef.current = displayOrder;
  }, [displayOrder]);

  useEffect(() => {
    numNewPostsRef.current = numNewPosts;
  }, [numNewPosts]);

  useEffect(() => {
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = null;
    loadMoreGenerationRef.current += 1;
    feedRequestSeqRef.current += 1;
    loadingMoreRef.current = false;
    setLoadMoreFeedback(null);
    setLoadingFeeds(false);
    setLoadingMore(false);
    setLoadingNewFeeds(false);
    // a refresh the previous viewer started never finishes for this one
    window.clearTimeout(refreshOutcomeTimerRef.current);
    setRefreshingFeed(false);
    setRefreshOutcome(null);
  }, [userId]);

  useInfiniteScroll({
    scrollable:
      feeds?.length > 0 &&
      loadMoreButton &&
      !loadingMoreRef.current &&
      !loadMoreFeedback,
    feedsLength: feeds?.length,
    onScrollToBottom: () => handleLoadMoreFeeds('scroll')
  });

  const homeFeedAnchorKey = useMemo(
    () => `${category}:${subFilter}:${displayOrder}`,
    [category, displayOrder, subFilter]
  );

  useScrollAnchor({
    anchorKey: homeFeedAnchorKey,
    containerRef: FeedListRef,
    feedsReady: loaded && !loadingPosts && feeds?.length > 0
  });

  // Keep the default feed and the viewer's place where a tab reload after a
  // crash can find them (homeFeedLifeline.ts).
  const lifelineView =
    homeFeedAnchorKey === HOME_FEED_LIFELINE_ANCHOR_KEY && loaded && feeds?.length > 0;
  useEffect(() => {
    if (!lifelineView) return;
    const timer = window.setTimeout(() => {
      saveHomeFeedLifeline(userId, {
        feeds,
        loadMoreButton: Boolean(loadMoreButton),
        feedPaginationCursor,
        gemFeed: gemFeedActive
          ? {
              anchor: feedPaginationCursor?.gemFeed?.anchor || 0,
              nextOffset: feedPaginationCursor?.gemFeed?.nextOffset ?? null,
              caughtUp: !loadMoreButton
            }
          : null
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    feedPaginationCursor,
    feeds,
    gemFeedActive,
    lifelineView,
    loadMoreButton,
    userId
  ]);
  useEffect(() => {
    if (!lifelineView) return;
    let timer: number | null = null;
    function saveAnchor() {
      timer = null;
      saveHomeFeedLifelineAnchor(
        userId,
        getSavedScrollAnchor(HOME_FEED_LIFELINE_ANCHOR_KEY)
      );
    }
    function saveAnchorSoon() {
      if (timer === null) timer = window.setTimeout(saveAnchor, 1000);
    }
    document.addEventListener('scroll', saveAnchorSoon, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', saveAnchorSoon, { capture: true });
      if (timer !== null) {
        window.clearTimeout(timer);
        saveAnchor();
      }
    };
  }, [lifelineView, userId]);

  useEffect(() => {
    const maxRetries = 3;
    const retryDelay = 1000;

    if (!loaded) {
      const seq = ++feedRequestSeqRef.current;
      handleLoadFeeds(0, seq);
    }

    async function handleLoadFeeds(attempts = 0, seq = feedRequestSeqRef.current) {
      if (!mountedRef.current || feedRequestSeqRef.current !== seq) return;
      const requestUserId = userId;
      if (shouldIgnoreStoryRequest(requestUserId)) return;

      // The tab was reloaded after the browser killed it: put the feed back
      // where the viewer was instead of starting from the top.
      const lifeline = attempts === 0 ? takeHomeFeedLifeline(requestUserId) : null;
      if (lifeline) {
        categoryRef.current = 'uploads';
        subFilterRef.current = 'all';
        onChangeCategory('uploads');
        onChangeSubFilter('all');
        onResetNumNewPosts();
        if (lifeline.anchor) seedSavedScrollAnchor(lifeline.anchor);
        setGemFeedActive(false);
        onLoadFeeds(lifeline.page);
        return;
      }

      let willRetry = false;
      setLoadingFeeds(true);
      try {
        categoryRef.current = 'uploads';
        subFilterRef.current = 'all';
        onChangeCategory('uploads');
        onChangeSubFilter('all');
        onResetNumNewPosts();

        const { data } = await loadFeeds({
          filter: 'all',
          order: 'desc',
          orderBy: categoryObj.uploads.orderBy
        });
        if (
          !shouldIgnoreStoryRequest(requestUserId) &&
          feedRequestSeqRef.current === seq
        ) {
          applyCanonicalHomeFeedPage({
            data,
            category: 'uploads',
            displayOrder: 'desc',
            orderBy: categoryObj.uploads.orderBy,
            subFilter: 'all'
          });
        }
      } catch (error: any) {
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== seq
        ) {
          return;
        }
        console.error(error);
        if (attempts < maxRetries) {
          willRetry = true;
          setTimeout(() => handleLoadFeeds(attempts + 1, seq), retryDelay);
        }
      } finally {
        if (
          !willRetry &&
          !shouldIgnoreStoryRequest(requestUserId) &&
          feedRequestSeqRef.current === seq
        ) {
          setLoadingFeeds(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, userId]);

  const beTheFirstLabel = useMemo(() => {
    return `Hello ${username}, be the first to post something`;
  }, [username]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadMoreAbortRef.current?.abort();
      loadMoreAbortRef.current = null;
    };
  }, []);

  const containerStyle = useMemo<React.CSSProperties>(
    () => ({
      width: '100%',
      paddingBottom: '1rem',
      ...(panelVars as React.CSSProperties)
    }),
    [panelVars]
  );

  return (
    <ErrorBoundary componentPath="Home/Stories/index">
      <div
        key={`${category}-${subFilter}`}
        style={containerStyle}
        ref={ContainerRef}
        data-welcome-tour="rewards"
      >
        <TopMenu
          onInputModalButtonClick={(modalType) =>
            onSetInputModalShown({ shown: true, modalType })
          }
          onPlayGrammarGame={() => navigate('/grammarbles')}
          onDailyQuestionClick={() => navigate('/daily-reflection')}
        />
        <Featured />
        <HomeFilter
          category={category}
          changeCategory={handleChangeCategory}
          displayOrder={displayOrder}
          gemFeedActive={gemFeedActive}
          selectedFilter={subFilter}
          applyFilter={handleApplyFilter}
          setDisplayOrder={handleDisplayOrder}
        />
        <div style={{ width: '100%' }}>
          {loadingPosts ? <Loading text="Loading Posts..." /> : null}
          {loaded &&
          feeds?.length === 0 &&
          !loadingPosts &&
          gemFeedActive &&
          category === 'recommended' ? (
            loadMoreButton ? (
              // Every gem on this page was hidden for this viewer.
              <LoadMoreButton
                style={{ marginTop: '0.6rem' }}
                onClick={handleLoadMoreButtonClick}
                loading={loadingMore}
                filled
              />
            ) : (
              <GemFeedCaughtUp
                onSeeAllPosts={() => handleChangeCategory('uploads')}
              />
            )
          ) : loaded && feeds?.length === 0 && !loadingPosts ? (
            <div
              style={{
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                height: '15rem'
              }}
            >
              <h1 style={{ textAlign: 'center' }}>
                {username ? beTheFirstLabel : hiThereLabel}
              </h1>
            </div>
          ) : null}
          {loaded && !loadingPosts && feeds?.length > 0 ? (
            <>
              {/* the one-time class-code offer for teachers with no class
                  yet; renders nothing for everyone else */}
              <ClassOfferCard surface="home" />
              <HomeFeedRefreshBar
                updatedAt={feedUpdatedAt}
                refreshing={refreshingFeed}
                outcome={refreshOutcome}
                onRefresh={handleManualFeedRefresh}
              />
              {displayOrder === 'desc' &&
              category !== 'recommended' &&
              numNewPosts > 0 ? (
                <Banner
                  color={alertColorKey}
                  onClick={handleFetchNewFeeds}
                  style={{
                    marginBottom: '1rem',
                    opacity: loadingNewFeeds ? 0.5 : 1
                  }}
                >
                  Tap to See {numNewPosts} New Post
                  {numNewPosts > 1 ? 's' : ''}
                  {loadingNewFeeds && (
                    <Icon style={{ marginLeft: '1rem' }} icon="spinner" pulse />
                  )}
                </Banner>
              ) : (
                displayOrder === 'desc' &&
                feedsOutdated && (
                  <Banner
                    color={alertColorKey}
                    onClick={handleManualFeedRefresh}
                    style={{
                      marginBottom: '1rem',
                      opacity: loadingNewFeeds ? 0.5 : 1
                    }}
                  >
                    Feed updated. Tap to refresh.
                    {loadingNewFeeds && (
                      <Icon
                        style={{ marginLeft: '1rem' }}
                        icon="spinner"
                        pulse
                      />
                    )}
                  </Banner>
                )
              )}
              <div
                ref={FeedListRef}
                className={feedListClass}
                onClickCapture={(event) => {
                  if (!markFeedSeen || !(event.target instanceof Element)) return;
                  const control = event.target.closest(
                    'a[href], button, [role="button"], [role="link"]'
                  );
                  const card = control?.closest<HTMLElement>('[data-home-feed-id]');
                  if (card && card.parentElement === event.currentTarget) {
                    markFeedSeen(Number(card.dataset.homeFeedId));
                  }
                }}
              >
                {(() => {
                  let sawFreshItem = false;
                  let firstPreviouslySeenIndex = -1;
                  if (category === 'recommended') {
                    for (let i = 0; i < (feeds || []).length; i++) {
                      const item = feeds[i];
                      if (!item || !item.contentId) continue;
                      if (item.contentType === 'rewardDigest' && !item.previewContent) {
                        continue;
                      }
                      const hiddenUnder = hiddenBountyFeeds.get(i);
                      if (hiddenUnder && !expandedBountyStacks[hiddenUnder]) {
                        continue;
                      }
                      if (item.previouslySeen === true) {
                        if (sawFreshItem) {
                          firstPreviouslySeenIndex = i;
                        }
                        break;
                      }
                      sawFreshItem = true;
                    }
                  }
                  return (feeds || []).map(
                    (feed: { [key: string]: any } = {}, index: number) => {
                      const feedId = Number(feed.feedId);
                      const panelKey = `${category}-${subFilter}-${feed.contentId}-${feed.contentType}-${feedId}-${index}`;
                      const contentKey = `${feed.contentType}-${feed.contentId}`;
                      const feedAnchorId = getHomeFeedAnchorId(feed, index);
                      const stack = bountyStacks.get(index);
                      const hiddenUnder = hiddenBountyFeeds.get(index);
                      if (hiddenUnder && !expandedBountyStacks[hiddenUnder]) {
                        return null;
                      }
                      const stackExpanded = stack
                        ? !!expandedBountyStacks[stack.headKey]
                        : false;
                      const caughtUpDivider =
                        index === firstPreviouslySeenIndex ? (
                          <div
                            className={seenDividerClass}
                            role="separator"
                            aria-label="All caught up. Earlier posts below."
                            data-testid="home-feed-caught-up-divider"
                          >
                            <span className={seenDividerBadgeClass}>
                              <Icon icon="check-circle" />
                              <span>All caught up · Earlier posts below</span>
                            </span>
                          </div>
                        ) : null;
                      // an app's "earning today" card: news, not a post
                      if (feed.contentType === 'rewardDigest') {
                        return feed.contentId && feed.previewContent ? (
                          <React.Fragment key={panelKey}>
                            {caughtUpDivider}
                            <div
                              ref={observeCard}
                              data-home-feed-id={feedId > 0 ? feed.feedId : undefined}
                              className={`feed-item ${feedItemCustomClass}`}
                              data-feed-anchor-id={feedAnchorId}
                              data-feed-id={feed.feedId || undefined}
                              data-content-key={contentKey}
                              data-feed-index={index}
                              data-scroll-anchor-id={feedAnchorId}
                              data-scroll-anchor-secondary-id={
                                feed.feedId || undefined
                              }
                              data-scroll-anchor-content-key={contentKey}
                              data-scroll-anchor-group-key={homeFeedAnchorKey}
                            >
                              <RewardDigestCard
                                feedId={feedId}
                                markFeedSeen={markFeedSeen}
                                digest={feed.previewContent}
                                index={index}
                                homeFeedAnchorKey={homeFeedAnchorKey}
                              />
                            </div>
                          </React.Fragment>
                        ) : null;
                      }
                      // a new public chat group: opens its chat room
                      if (isPublicGroupFeed(feed)) {
                        return feed.contentId ? (
                          <React.Fragment key={panelKey}>
                            {caughtUpDivider}
                            <div
                              ref={observeCard}
                              data-home-feed-id={feedId > 0 ? feed.feedId : undefined}
                              className={`feed-item ${feedItemCustomClass}`}
                              data-feed-anchor-id={feedAnchorId}
                              data-feed-id={feed.feedId || undefined}
                              data-content-key={contentKey}
                              data-feed-index={index}
                              data-scroll-anchor-id={feedAnchorId}
                              data-scroll-anchor-secondary-id={
                                feed.feedId || undefined
                              }
                              data-scroll-anchor-content-key={contentKey}
                              data-scroll-anchor-group-key={homeFeedAnchorKey}
                            >
                              <PublicGroupCard
                                feed={feed}
                                index={index}
                                markFeedSeen={markFeedSeen}
                                homeFeedAnchorKey={homeFeedAnchorKey}
                              />
                            </div>
                          </React.Fragment>
                        ) : null;
                      }
                      const cardContextHeader =
                        feed.contentType === 'dailyReflection' &&
                        category !== 'dailyReflections' ? (
                        <div className={contextRowClass}>
                          <span className={contextMetaLabelClass}>
                            <Icon
                              icon="book-open"
                              style={{ color: 'var(--tw-accent-ink, #2563eb)' }}
                            />
                            <span>Daily Reflection</span>
                          </span>
                          <button
                            type="button"
                            className={contextLinkClass}
                            onClick={() => navigate('/reflections')}
                          >
                            See all Reflections
                          </button>
                        </div>
                      ) : null;
                      return feed.contentId ? (
                        <React.Fragment key={panelKey}>
                          {caughtUpDivider}
                          <div
                            ref={observeCard}
                            data-home-feed-id={feedId > 0 ? feed.feedId : undefined}
                            className={`feed-item ${feedItemCustomClass}`}
                            data-feed-anchor-id={feedAnchorId}
                            data-feed-id={feed.feedId || undefined}
                            data-content-key={contentKey}
                            data-feed-index={index}
                            data-scroll-anchor-id={feedAnchorId}
                            data-scroll-anchor-secondary-id={
                              feed.feedId || undefined
                            }
                            data-scroll-anchor-content-key={contentKey}
                            data-scroll-anchor-group-key={homeFeedAnchorKey}
                          >
                        {feed.contentType === 'picture' ? (
                          <ContentPanel
                            contentType="picture"
                            contentId={feed.contentId}
                            feedId={feed.feedId}
                            feedTimeStamp={feed.timeStamp}
                            zIndex={feeds.length - index}
                          />
                        ) : stack ? (
                          <div
                            className={`${bountyStackClass}${
                              stackExpanded ? '' : ' stacked'
                            }`}
                          >
                            <HomeFeedCard
                              markFeedSeen={markFeedSeen}
                              contextHeader={cardContextHeader}
                              homeFeedAnchorKey={homeFeedAnchorKey}
                              feedAnchorId={feedAnchorId}
                              feed={feed}
                              index={index}
                              totalCount={feeds?.length || 0}
                            />
                          </div>
                        ) : (
                          <HomeFeedCard
                            markFeedSeen={markFeedSeen}
                            contextHeader={cardContextHeader}
                            homeFeedAnchorKey={homeFeedAnchorKey}
                            feedAnchorId={feedAnchorId}
                            feed={feed}
                            index={index}
                            totalCount={feeds?.length || 0}
                          />
                        )}
                        {stack ? (
                          <button
                            type="button"
                            className={bountyStackToggleClass}
                            aria-expanded={stackExpanded}
                            onClick={() =>
                              setExpandedBountyStacks((prev) => ({
                                ...prev,
                                [stack.headKey]: !prev[stack.headKey]
                              }))
                            }
                          >
                            {stackExpanded
                              ? 'Show fewer'
                              : `+${stack.size - 1} more bount${
                                  stack.size - 1 === 1 ? 'y' : 'ies'
                                } earned`}
                          </button>
                        ) : null}
                        {feed.homeCardKind === 'auto' &&
                        Number(feed.autoDigestCount) > 1 ? (
                          <div className={autoDigestNoteClass}>
                            +{Number(feed.autoDigestCount) - 1} more like this today
                          </div>
                        ) : null}
                      </div>
                    </React.Fragment>
                  ) : null;
                });
                })()}
                {loadMoreButton ? (
                  <LoadMoreButton
                    color={
                      loadMoreFeedback?.tone === 'notice'
                        ? alertColorKey
                        : loadMoreFeedback
                        ? warningColorKey
                        : undefined
                    }
                    label={loadMoreFeedback?.message}
                    style={{ marginTop: '0.6rem' }}
                    onClick={handleLoadMoreButtonClick}
                    loading={
                      loadingMore ||
                      (loadMoreFeedback?.recovery === 'refresh' &&
                        loadingNewFeeds)
                    }
                    filled
                  />
                ) : null}
                {!loadMoreButton &&
                category === 'recommended' &&
                gemFeedActive ? (
                  <GemFeedCaughtUp
                    onSeeAllPosts={() => handleChangeCategory('uploads')}
                  />
                ) : null}
                <div
                  className={css`
                    display: ${loadMoreButton ? 'none' : 'block'};
                    height: 5rem;
                    @media (max-width: ${mobileMaxWidth}) {
                      height: 7rem;
                      display: block;
                    }
                  `}
                />
              </div>
            </>
          ) : null}
        </div>
      </div>
    </ErrorBoundary>
  );

  async function handleApplyFilter(filter: string) {
    const maxRetries = 3;
    const retryDelay = 1000;
    const requestUserId = userId;

    if (filter !== subFilterRef.current || categoryRef.current !== 'uploads') {
      const seq = ++feedRequestSeqRef.current;
      subFilterRef.current = filter || null;
      await attemptLoad(0, seq);
    }

    async function attemptLoad(attempts = 0, seq = feedRequestSeqRef.current) {
      let willRetry = false;
      try {
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== seq
        ) {
          return;
        }
        setLoadingFeeds(true);
        categoryRef.current = 'uploads';
        onChangeCategory('uploads');
        onChangeSubFilter(filter);
        onResetNumNewPosts();

        const { data, filter: newFilter } = await loadFeeds({
          filter,
          order: 'desc',
          orderBy: categoryObj.uploads.orderBy
        });
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== seq
        ) {
          return;
        }

        if (
          subFilterRef.current === newFilter &&
          categoryRef.current === 'uploads'
        ) {
          applyCanonicalHomeFeedPage({
            data,
            category: 'uploads',
            displayOrder: 'desc',
            orderBy: categoryObj.uploads.orderBy,
            subFilter: filter
          });
          onSetDisplayOrder('desc');
        }
      } catch (error: any) {
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== seq
        ) {
          return;
        }
        console.error(error);
        if (attempts < maxRetries) {
          willRetry = true;
          await new Promise((resolve) => setTimeout(resolve, retryDelay));
          return attemptLoad(attempts + 1, seq);
        }
      } finally {
        if (
          !willRetry &&
          !shouldIgnoreStoryRequest(requestUserId) &&
          feedRequestSeqRef.current === seq
        ) {
          setLoadingFeeds(false);
        }
      }
    }
  }

  async function handleLoadMoreFeeds(source: HomeFeedLoadMoreSource) {
    if (source === 'scroll' && loadMoreFeedback) return;
    const requestUserId = userId;
    const requestCategory = category;
    const requestSubFilter = subFilter;
    const requestDisplayOrder = displayOrder;
    const requestCategoryConfig = categoryObj[requestCategory];
    if (!requestCategoryConfig) {
      setLoadMoreFeedback({
        message: 'Reload Recommended Feed',
        recovery: 'reset',
        tone: 'error'
      });
      return;
    }
    const requestFilter =
      requestCategory === 'uploads'
        ? requestSubFilter || 'all'
        : requestCategoryConfig.filter;
    const requestOrderBy = requestCategoryConfig.orderBy;
    const requestIsRecommended = requestCategoryConfig.isRecommended;
    const feedsBeforeRequest = feeds || [];
    const requestScopeKey = getHomeFeedPaginationScopeKey({
      category: requestCategory,
      displayOrder: requestDisplayOrder,
      orderBy: requestOrderBy,
      subFilter: requestSubFilter
    });
    const requestCursor =
      feedPaginationCursor?.scopeKey === requestScopeKey
        ? feedPaginationCursor
        : getHomeFeedPaginationCursor({
            feeds: feedsBeforeRequest,
            filter: requestFilter,
            orderBy: requestOrderBy,
            scopeKey: requestScopeKey
          });
    if (
      requestCategory === 'recommended' &&
      feedPaginationCursor?.scopeKey === requestScopeKey &&
      feedPaginationCursor.gemFeed
    ) {
      await handleLoadMoreGems({
        gemCursor: feedPaginationCursor.gemFeed,
        scopeKey: requestScopeKey
      });
      return;
    }
    const shouldRecordPerformance = shouldSampleHomeFeedClientPerformance();
    const clientRequestId = shouldRecordPerformance
      ? createHomeFeedClientRequestId()
      : '';

    if (!loadMoreButton) {
      if (shouldRecordPerformance) {
        void recordHomeFeedPerformance({
          category: requestCategory,
          clientRequestId,
          displayOrder: requestDisplayOrder,
          event: 'home_feed_load_more_skipped',
          filter: requestFilter,
          isRecommended: Boolean(requestIsRecommended),
          loadMoreButtonAtStart: false,
          loadMoreRequestCount: loadMoreRequestCountRef.current,
          skippedNoLoadMoreButton: true,
          source,
          subFilter: requestSubFilter
        });
      }
      return;
    }
    if (loadingMoreRef.current) return;
    if (!requestCursor) {
      setLoadMoreFeedback({
        message: 'Refresh Feed to Continue',
        recovery: 'refresh',
        tone: 'error'
      });
      return;
    }
    const loadMoreRequestCount = loadMoreRequestCountRef.current + 1;
    loadMoreRequestCountRef.current = loadMoreRequestCount;
    const loadMoreGeneration = loadMoreGenerationRef.current;
    const triggerAt = getHomeFeedPerformanceNow();
    const startScrollSnapshot = getHomeFeedScrollSnapshot();
    loadingMoreRef.current = true;
    setLoadMoreFeedback(null);
    setLoadingMore(true);
    // This controller only cancels work when the owning page/account goes
    // away. Request deadlines and retries belong to the shared scheduler.
    const abortController = new AbortController();
    loadMoreAbortRef.current = abortController;
    try {
      const requestStartAt = getHomeFeedPerformanceNow();
      const { data } = await loadFeeds({
        filter: requestFilter,
        order: requestDisplayOrder,
        orderBy: requestOrderBy,
        isRecommended: requestIsRecommended,
        lastFeedId: requestCursor.feedId,
        clientRequestId,
        signal: abortController.signal,
        feedPerformanceSample: shouldRecordPerformance,
        lastRewardLevel: requestCursor.lastRewardLevel,
        lastTimeStamp: requestCursor.lastTimeStamp,
        lastViewDuration: requestCursor.lastViewDuration
      });
      const responseAt = getHomeFeedPerformanceNow();
      const responseScrollSnapshot = getHomeFeedScrollSnapshot();
      const returnedFeeds = Array.isArray(data?.feeds) ? data.feeds : [];
      const staleIgnored =
        shouldIgnoreStoryRequest(requestUserId) ||
        loadMoreGenerationRef.current !== loadMoreGeneration ||
        loadMoreRequestCountRef.current !== loadMoreRequestCount ||
        categoryRef.current !== requestCategory ||
        subFilterRef.current !== requestSubFilter ||
        displayOrderRef.current !== requestDisplayOrder;
      if (staleIgnored) {
        if (shouldRecordPerformance) {
          recordHomeFeedLoadMorePerformance({
            category: requestCategory,
            clientRequestId,
            displayOrder: requestDisplayOrder,
            duplicateExistingFeedCount: countReturnedExistingFeedIds({
              existingFeeds: feedsBeforeRequest,
              returnedFeeds
            }),
            duplicateReturnedFeedCount:
              countDuplicateHomeFeedIds(returnedFeeds),
            feedsBeforeCount: feedsBeforeRequest.length,
            feedsReturnedCount: returnedFeeds.length,
            filter: requestFilter,
            isRecommended: Boolean(requestIsRecommended),
            loadMoreButtonAtStart: loadMoreButton,
            loadMoreRequestCount,
            orderBy: requestOrderBy,
            requestDurationMs: responseAt - requestStartAt,
            responseRemainingPx: responseScrollSnapshot.remainingPx,
            responseToDispatchMs: 0,
            source,
            staleIgnored: true,
            startRemainingPx: startScrollSnapshot.remainingPx,
            subFilter: requestSubFilter,
            triggerAt,
            triggerToPaintMs: responseAt - triggerAt
          });
        }
        return;
      }
      const canonicalPage = getCanonicalHomeFeedPage(data);
      const nextCursor = getHomeFeedPaginationCursor({
        feeds: canonicalPage.feeds,
        filter: requestFilter,
        orderBy: requestOrderBy,
        page: canonicalPage,
        scopeKey: requestScopeKey
      });
      const cursorAdvanced = Boolean(
        nextCursor && nextCursor.feedId !== requestCursor.feedId
      );
      const existingFeedIds = new Set(getHomeFeedIds(feedsBeforeRequest));
      const visibleNewFeedCount = getHomeFeedIds(canonicalPage.feeds).filter(
        (feedId) => !existingFeedIds.has(feedId)
      ).length;
      const dispatchAt = getHomeFeedPerformanceNow();
      // Store the confirmed cursor atomically with the retained feed page.
      // It intentionally advances independently of render-list deduplication,
      // and survives a Stories route remount with the rest of Home state.
      onLoadMoreFeeds({ ...canonicalPage, feedPaginationCursor: nextCursor });
      if (canonicalPage.loadMoreButton && !cursorAdvanced) {
        setLoadMoreFeedback({
          message: 'The feed did not advance — Try Again',
          recovery: 'continue',
          tone: 'error'
        });
      } else if (
        canonicalPage.loadMoreButton &&
        visibleNewFeedCount === 0
      ) {
        setLoadMoreFeedback({
          message: canonicalPage.feeds.length
            ? 'Skipped posts already shown — Continue'
            : 'Skipped unavailable posts — Continue',
          recovery: 'continue',
          tone: 'notice'
        });
      }
      if (shouldRecordPerformance) {
        recordHomeFeedLoadMorePerformance({
          category: requestCategory,
          clientRequestId,
          dispatchAt,
          displayOrder: requestDisplayOrder,
          duplicateExistingFeedCount: countReturnedExistingFeedIds({
            existingFeeds: feedsBeforeRequest,
            returnedFeeds
          }),
          duplicateReturnedFeedCount: countDuplicateHomeFeedIds(returnedFeeds),
          feedsBeforeCount: feedsBeforeRequest.length,
          feedsReturnedCount: returnedFeeds.length,
          filter: requestFilter,
          isRecommended: Boolean(requestIsRecommended),
          loadMoreButtonAtStart: loadMoreButton,
          loadMoreRequestCount,
          orderBy: requestOrderBy,
          requestDurationMs: responseAt - requestStartAt,
          responseRemainingPx: responseScrollSnapshot.remainingPx,
          responseToDispatchMs: dispatchAt - responseAt,
          source,
          staleIgnored: false,
          startRemainingPx: startScrollSnapshot.remainingPx,
          subFilter: requestSubFilter,
          triggerAt
        });
      }
    } catch (error) {
      if (shouldIgnoreStoryRequest(requestUserId)) return;
      // Page/account teardown is expected cancellation. Scheduler timeouts do
      // not abort this controller and therefore remain visible retry failures.
      if (abortController.signal.aborted) return;
      console.error(error);
      setLoadMoreFeedback({
        message: 'Could not load more posts — Try Again',
        recovery: 'continue',
        tone: 'error'
      });
    } finally {
      if (loadMoreAbortRef.current === abortController) {
        loadMoreAbortRef.current = null;
      }
      // Only the latest request may release the click/scroll guard.
      if (
        !shouldIgnoreStoryRequest(requestUserId) &&
        loadMoreGenerationRef.current === loadMoreGeneration &&
        loadMoreRequestCountRef.current === loadMoreRequestCount
      ) {
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    }
  }

  async function handleLoadMoreButtonClick() {
    if (loadMoreFeedback?.recovery === 'reset') {
      await handleChangeCategory('uploads');
      return;
    }
    if (loadMoreFeedback?.recovery === 'refresh') {
      await handleRefreshOutdatedFeed();
      return;
    }
    await handleLoadMoreFeeds('button');
  }

  function recordHomeFeedLoadMorePerformance({
    category,
    clientRequestId,
    dispatchAt,
    displayOrder,
    duplicateExistingFeedCount,
    duplicateReturnedFeedCount,
    feedsBeforeCount,
    feedsReturnedCount,
    filter,
    isRecommended,
    loadMoreButtonAtStart,
    loadMoreRequestCount,
    orderBy,
    requestDurationMs,
    responseRemainingPx,
    responseToDispatchMs,
    source,
    staleIgnored,
    startRemainingPx,
    subFilter,
    triggerAt,
    triggerToPaintMs
  }: {
    category: string;
    clientRequestId: string;
    dispatchAt?: number;
    displayOrder: string;
    duplicateExistingFeedCount: number;
    duplicateReturnedFeedCount: number;
    feedsBeforeCount: number;
    feedsReturnedCount: number;
    filter: string;
    isRecommended: boolean;
    loadMoreButtonAtStart: boolean;
    loadMoreRequestCount: number;
    orderBy: string;
    requestDurationMs: number;
    responseRemainingPx: number;
    responseToDispatchMs: number;
    source: HomeFeedLoadMoreSource;
    staleIgnored: boolean;
    startRemainingPx: number;
    subFilter: string;
    triggerAt: number;
    triggerToPaintMs?: number;
  }) {
    const sendMetric = () => {
      const paintAt = getHomeFeedPerformanceNow();
      const paintScrollSnapshot = getHomeFeedScrollSnapshot();
      void recordHomeFeedPerformance({
        appendToPaintMs: dispatchAt ? paintAt - dispatchAt : 0,
        category,
        clientRequestId,
        displayOrder,
        duplicateExistingFeedCount,
        duplicateReturnedFeedCount,
        event: 'home_feed_load_more',
        feedsBeforeCount,
        feedsDomCountAfterPaint:
          FeedListRef.current?.querySelectorAll('[data-feed-id]').length || 0,
        feedsReturnedCount,
        filter,
        isRecommended,
        loadingMore: true,
        loadMoreButtonAtStart,
        loadMoreRequestCount,
        orderBy,
        paintRemainingPx: paintScrollSnapshot.remainingPx,
        requestDurationMs,
        responseRemainingPx,
        responseToDispatchMs,
        reachedLoadedEndDuringRequest: responseRemainingPx <= 0,
        source,
        staleIgnored,
        startRemainingPx,
        subFilter,
        triggerToPaintMs: triggerToPaintMs ?? paintAt - triggerAt
      });
    };

    if (
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function'
    ) {
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(sendMetric);
      });
      return;
    }

    setTimeout(sendMetric, 0);
  }

  async function handleChangeCategory(newCategory: string) {
    const appElement = document.getElementById('App');
    if (appElement) appElement.scrollTop = 0;
    const maxRetries = 3;
    const retryDelay = 1000;
    const requestUserId = userId;
    const seq = ++feedRequestSeqRef.current;

    await attemptLoadFeeds(0, seq);

    async function attemptLoadFeeds(attempts = 0, reqSeq = seq) {
      let willRetry = false;
      try {
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== reqSeq
        ) {
          return;
        }
        categoryRef.current = newCategory;
        subFilterRef.current = categoryObj[newCategory].filter || null;
        onResetNumNewPosts();
        setLoadingFeeds(true);
        onChangeCategory(newCategory);
        onChangeSubFilter(categoryObj[newCategory].filter);

        const loadCategoryPage = () =>
          loadFeeds({
            order: 'desc',
            filter: categoryObj[newCategory].filter,
            orderBy: categoryObj[newCategory].orderBy,
            isRecommended: categoryObj[newCategory].isRecommended
          });
        const { filter: loadedFilter, data } =
          newCategory === 'recommended'
            ? await loadRecommendedFirstPage(loadCategoryPage)
            : await loadCategoryPage();
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== reqSeq
        ) {
          return;
        }

        if (
          loadedFilter === categoryObj[categoryRef.current].filter &&
          categoryRef.current === newCategory
        ) {
          applyCanonicalHomeFeedPage({
            data,
            category: newCategory,
            displayOrder: 'desc',
            orderBy: categoryObj[newCategory].orderBy,
            subFilter: categoryObj[newCategory].filter
          });
          onSetDisplayOrder('desc');
        }
      } catch (error: any) {
        if (
          shouldIgnoreStoryRequest(requestUserId) ||
          feedRequestSeqRef.current !== reqSeq
        ) {
          return;
        }
        console.error(error);
        if (attempts < maxRetries) {
          willRetry = true;
          await new Promise((resolve) => setTimeout(resolve, retryDelay));
          return attemptLoadFeeds(attempts + 1, reqSeq);
        }
      } finally {
        if (
          !willRetry &&
          !shouldIgnoreStoryRequest(requestUserId) &&
          feedRequestSeqRef.current === reqSeq
        ) {
          setLoadingFeeds(false);
        }
      }
    }
  }

  async function handleFetchNewFeeds() {
    const initialNumNewPosts = numNewPostsRef.current;
    const requestUserId = userId;
    try {
      if (!loadingNewFeeds) {
        setLoadingNewFeeds(true);
        const data = await loadNewFeeds({
          lastInteraction: getNewestFeedLastInteraction(feeds)
        });
        if (shouldIgnoreStoryRequest(requestUserId)) return;

        if (data) {
          onChangeSubFilter('all');
          const currentCategory = categoryRef.current;
          if (
            currentCategory !== 'uploads' ||
            displayOrder === 'asc' ||
            (currentCategory === 'uploads' &&
              subFilterRef.current === 'subject')
          ) {
            categoryRef.current = 'uploads';
            onChangeCategory('uploads');

            const { data } = await loadFeeds({ refresh: true });
            if (shouldIgnoreStoryRequest(requestUserId)) return;
            if (categoryRef.current === 'uploads') {
              applyCanonicalHomeFeedPage({
                data,
                category: 'uploads',
                displayOrder: 'desc',
                orderBy: categoryObj.uploads.orderBy,
                subFilter: 'all'
              });
              scrollToNewestHomeFeed();
              reconcileNumNewPostsAfterRefresh(initialNumNewPosts);
            }
            return;
          }
          onLoadNewFeeds(data);
          scrollToNewestHomeFeed();
          reconcileNumNewPostsAfterRefresh(initialNumNewPosts);
        }
      }
    } catch (error) {
      if (shouldIgnoreStoryRequest(requestUserId)) return;
      console.error('Error fetching new feeds:', error);
    } finally {
      if (!shouldIgnoreStoryRequest(requestUserId)) {
        setLoadingNewFeeds(false);
      }
    }
  }

  // Resolves with the applied page's feeds, or null when nothing was applied.
  async function handleRefreshOutdatedFeed(): Promise<any[] | null> {
    if (loadingNewFeeds) return null;
    const requestUserId = userId;
    const initialNumNewPosts = numNewPostsRef.current;
    const currentCategory = categoryRef.current;
    const currentSubFilter = subFilterRef.current;
    const currentDisplayOrder = displayOrder;
    const currentFilter =
      currentCategory === 'uploads'
        ? currentSubFilter || 'all'
        : categoryObj[currentCategory]?.filter || 'all';
    const currentOrderBy =
      categoryObj[currentCategory]?.orderBy || 'lastInteraction';
    const isRecommended = categoryObj[currentCategory]?.isRecommended;
    const previousNewestLastInteraction =
      currentCategory === 'uploads' && currentDisplayOrder === 'desc'
        ? getNewestFeedLastInteraction(feeds)
        : 0;

    try {
      setLoadingNewFeeds(true);
      const loadRefreshedPage = () =>
        loadFeeds({
          filter: currentFilter,
          order: currentDisplayOrder,
          orderBy: currentOrderBy,
          isRecommended,
          refresh: true,
          ...(previousNewestLastInteraction > 0
            ? { sinceLastInteraction: previousNewestLastInteraction }
            : {})
        });
      const { data: refreshedFeeds } =
        currentCategory === 'recommended'
          ? await loadRecommendedFirstPage(loadRefreshedPage, { refresh: true })
          : await loadRefreshedPage();
      if (shouldIgnoreStoryRequest(requestUserId)) return null;
      if (categoryRef.current !== currentCategory) return null;
      if (
        currentCategory === 'uploads' &&
        subFilterRef.current !== currentSubFilter
      ) {
        return null;
      }
      if (displayOrderRef.current !== currentDisplayOrder) return null;
      const appliedFeeds = applyCanonicalHomeFeedPage({
        data: refreshedFeeds,
        category: currentCategory,
        displayOrder: currentDisplayOrder,
        orderBy: currentOrderBy,
        subFilter: currentSubFilter
      });
      onSetDisplayOrder(currentDisplayOrder);
      reconcileNumNewPostsAfterRefresh(initialNumNewPosts);
      return appliedFeeds;
    } catch (error) {
      if (shouldIgnoreStoryRequest(requestUserId)) return null;
      console.error('Error refreshing outdated feed:', error);
      return null;
    } finally {
      if (!shouldIgnoreStoryRequest(requestUserId)) {
        setLoadingNewFeeds(false);
      }
    }
  }

  function reconcileNumNewPostsAfterRefresh(initialNumNewPosts: number) {
    const nextCount = getReconciledNumNewPostsAfterRefresh({
      initialNumNewPosts,
      latestNumNewPosts: numNewPostsRef.current
    });
    if (nextCount === null) return;
    if (nextCount > 0) {
      onSetNumNewPosts(nextCount);
      return;
    }
    onResetNumNewPosts();
  }

  async function handleDisplayOrder(requestedOrder?: string) {
    const requestUserId = userId;
    const seq = ++feedRequestSeqRef.current;
    const requestCategory = categoryRef.current || category;
    const newDisplayOrder =
      requestedOrder === 'asc' || requestedOrder === 'desc'
        ? requestedOrder
        : displayOrder === 'desc'
          ? 'asc'
          : 'desc';
    const requestSubFilter =
      requestCategory === 'uploads'
        ? subFilterRef.current || subFilter
        : categoryObj[requestCategory].filter;
    if (newDisplayOrder === 'asc') {
      onResetNumNewPosts();
      onSetFeedsOutdated(false);
    }
    setLoadingFeeds(true);
    try {
      const { data, filter } = await loadFeeds({
        order: newDisplayOrder,
        orderBy: categoryObj[requestCategory].orderBy,
        filter: requestSubFilter,
        isRecommended: categoryObj[requestCategory].isRecommended
      });
      if (
        shouldIgnoreStoryRequest(requestUserId) ||
        feedRequestSeqRef.current !== seq
      ) {
        return;
      }
      if (
        filter === requestSubFilter &&
        categoryRef.current === requestCategory &&
        (requestCategory !== 'uploads' ||
          subFilterRef.current === requestSubFilter)
      ) {
        applyCanonicalHomeFeedPage({
          data,
          category: requestCategory,
          displayOrder: newDisplayOrder,
          orderBy: categoryObj[requestCategory].orderBy,
          subFilter: requestSubFilter
        });
        onSetDisplayOrder(newDisplayOrder);
      }
    } catch (error) {
      if (
        shouldIgnoreStoryRequest(requestUserId) ||
        feedRequestSeqRef.current !== seq
      ) {
        return;
      }
      console.error(error);
    } finally {
      if (
        !shouldIgnoreStoryRequest(requestUserId) &&
        feedRequestSeqRef.current === seq
      ) {
        setLoadingFeeds(false);
      }
    }
  }

  function applyCanonicalHomeFeedPage({
    data,
    category: nextCategory,
    displayOrder: nextDisplayOrder,
    orderBy,
    subFilter: nextSubFilter
  }: {
    data: unknown;
    category: string;
    displayOrder: string;
    orderBy: string;
    subFilter: string | null;
  }) {
    const canonicalPage = getCanonicalHomeFeedPage(data);
    const scopeKey = getHomeFeedPaginationScopeKey({
      category: nextCategory,
      displayOrder: nextDisplayOrder,
      orderBy,
      subFilter: nextSubFilter
    });

    // A full canonical page supersedes any pagination based on its old tail.
    // Cancel that scoped request and invalidate even a response that won the
    // transport race immediately before abort reached it.
    loadMoreGenerationRef.current += 1;
    loadMoreAbortRef.current?.abort();
    loadMoreAbortRef.current = null;
    loadingMoreRef.current = false;
    setLoadingMore(false);
    setLoadMoreFeedback(null);
    const gemFeedCursor =
      nextCategory === 'recommended'
        ? (data as Partial<GemFeedHomePage>)?.gemFeedCursor
        : undefined;
    const isGemPage =
      nextCategory === 'recommended' &&
      Object.prototype.hasOwnProperty.call(data as object, 'gemFeedCursor');
    setGemFeedActive(isGemPage);
    const nextCursor = isGemPage
      ? gemFeedCursor
        ? toGemPaginationCursor(scopeKey, gemFeedCursor)
        : null
      : getHomeFeedPaginationCursor({
          feeds: canonicalPage.feeds,
          filter:
            nextCategory === 'uploads'
              ? nextSubFilter || 'all'
              : categoryObj[nextCategory]?.filter || nextSubFilter || 'all',
          orderBy,
          page: canonicalPage,
          scopeKey
        });
    onLoadFeeds({ ...canonicalPage, feedPaginationCursor: nextCursor });
    setFeedUpdatedAt(Date.now());
    return canonicalPage.feeds;
  }

  // The Refresh bar: buffered views reach the server first (awaited, so the
  // new first page ranks them down), then page 1 is fetched with a fresh
  // anchor. The top ids, in server order, say what changed.
  async function handleManualFeedRefresh() {
    if (refreshingFeed || loadingNewFeeds) return;
    const requestUserId = userId;
    // the cards actually rendered (collapsed bounty rows excluded)
    const previousTopIds = getTopHomeFeedIds(feeds, expandedBountyStacks);
    const previousNewestLastInteraction =
      categoryRef.current === 'uploads' && displayOrder === 'desc'
        ? getNewestFeedLastInteraction(feeds)
        : 0;
    window.clearTimeout(refreshOutcomeTimerRef.current);
    setRefreshOutcome(null);
    setRefreshingFeed(true);
    try {
      await flushImpressions();
      if (shouldIgnoreStoryRequest(requestUserId)) return;
      const nextFeeds = await handleRefreshOutdatedFeed();
      if (!nextFeeds || shouldIgnoreStoryRequest(requestUserId)) return;
      const outcome = compareRefreshedHomeTop(
        previousTopIds,
        getTopHomeFeedIds(nextFeeds, expandedBountyStacks)
      );
      setRefreshOutcome(outcome);
      const hasNewTopPost =
        outcome.kind === 'fresh' ||
        (previousNewestLastInteraction > 0 &&
          Number(nextFeeds[0]?.lastInteraction || 0) >
            previousNewestLastInteraction);
      if (hasNewTopPost) {
        scrollToNewestHomeFeed();
      }
      refreshOutcomeTimerRef.current = window.setTimeout(
        () => setRefreshOutcome(null),
        2000
      );
    } finally {
      if (!shouldIgnoreStoryRequest(requestUserId)) setRefreshingFeed(false);
    }
  }

  // Recommended, picks redesign: the gem feed when the server has it on,
  // otherwise the legacy recommended page from `loadLegacy`.
  async function loadRecommendedFirstPage(
    loadLegacy: () => Promise<{ data: any; filter?: string }>,
    { refresh = false }: { refresh?: boolean } = {}
  ): Promise<{ data: any; filter?: string }> {
    const known = readGemFeedState();
    if (known === false) return loadLegacy();
    const gemRequest = (
      refresh
        ? loadGemFeed({ offset: 0, refresh: true })
        : loadGemFeed({ offset: 0 })
    ).then(
      (data: any) => toGemFeedHomePage(data),
      (error: unknown) => {
        console.error('Gem feed failed, using the recommended feed:', error);
        return undefined;
      }
    );
    if (known === true) {
      const gemPage = await gemRequest;
      if (gemPage) {
        writeGemFeedState(true);
        return { data: gemPage, filter: categoryObj.recommended.filter };
      }
      if (gemPage === null) writeGemFeedState(false);
      return loadLegacy();
    }
    const legacyRequest = loadLegacy();
    // Unhandled-rejection guard; the legacy result is awaited below if used.
    legacyRequest.catch(() => undefined);
    const gemPage = await gemRequest;
    if (gemPage) {
      writeGemFeedState(true);
      return { data: gemPage, filter: categoryObj.recommended.filter };
    }
    if (gemPage === null) writeGemFeedState(false);
    return legacyRequest;
  }

  function toGemPaginationCursor(
    scopeKey: string,
    gemCursor: { anchor: number; nextOffset: number }
  ): HomeFeedPaginationCursor {
    return {
      feedId: 0,
      lastRewardLevel: 0,
      lastTimeStamp: 0,
      lastViewDuration: 0,
      scopeKey,
      gemFeed: gemCursor
    };
  }

  async function handleLoadMoreGems({
    gemCursor,
    scopeKey
  }: {
    gemCursor: { anchor: number; nextOffset: number };
    scopeKey: string;
  }) {
    if (!loadMoreButton || loadingMoreRef.current) return;
    const requestUserId = userId;
    const loadMoreRequestCount = loadMoreRequestCountRef.current + 1;
    loadMoreRequestCountRef.current = loadMoreRequestCount;
    const loadMoreGeneration = loadMoreGenerationRef.current;
    loadingMoreRef.current = true;
    setLoadMoreFeedback(null);
    setLoadingMore(true);
    try {
      const data = await loadGemFeed({
        offset: gemCursor.nextOffset,
        anchor: gemCursor.anchor
      });
      if (
        shouldIgnoreStoryRequest(requestUserId) ||
        loadMoreGenerationRef.current !== loadMoreGeneration ||
        loadMoreRequestCountRef.current !== loadMoreRequestCount ||
        categoryRef.current !== 'recommended'
      ) {
        return;
      }
      const gemPage = toGemFeedHomePage(data);
      if (!gemPage) {
        setLoadMoreFeedback({
          message: 'Reload Recommended Feed',
          recovery: 'reset',
          tone: 'error'
        });
        return;
      }
      const page = {
        feeds: gemPage.feeds,
        loadMoreButton: gemPage.loadMoreButton,
        feedPaginationCursor: gemPage.gemFeedCursor
          ? toGemPaginationCursor(scopeKey, gemPage.gemFeedCursor)
          : null
      };
      if (gemPage.anchor !== null && gemPage.anchor !== gemCursor.anchor) {
        // The visit expired and the server started a new one: its first
        // page replaces the old visit's rows and cursor together (terminal
        // page included), so the two visits never mix.
        onLoadFeeds(page);
        setFeedUpdatedAt(Date.now());
        scrollToNewestHomeFeed();
        return;
      }
      onLoadMoreFeeds(page);
    } catch (error) {
      if (shouldIgnoreStoryRequest(requestUserId)) return;
      console.error(error);
      setLoadMoreFeedback({
        message: 'Could not load more posts — Try Again',
        recovery: 'continue',
        tone: 'error'
      });
    } finally {
      if (
        !shouldIgnoreStoryRequest(requestUserId) &&
        loadMoreGenerationRef.current === loadMoreGeneration &&
        loadMoreRequestCountRef.current === loadMoreRequestCount
      ) {
        setLoadingMore(false);
        loadingMoreRef.current = false;
      }
    }
  }

  function shouldIgnoreStoryRequest(requestUserId: number | null | undefined) {
    return !mountedRef.current || checkUserChange(requestUserId);
  }

  function scrollToNewestHomeFeed() {
    resetAppShellScroll({
      suppressAnchorRestoresMs: homeFeedNewPostsScrollResetSuppressionMs
    });
  }
}

const contextRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(10 * var(--px));
  width: 100%;
  box-sizing: border-box;
  padding: 0 0 calc(4 * var(--px));
  @media (max-width: 640px) {
    flex-direction: column;
    align-items: stretch;
    gap: calc(6 * var(--px));
  }
`;

const contextMetaLabelClass = css`
  display: inline-flex;
  align-items: center;
  gap: calc(6 * var(--px));
  font-family: var(--tw-font-ui);
  font-size: calc(13 * var(--px));
  font-weight: 600;
  color: var(--tw-muted, #64748b);
`;

const contextLinkClass = css`
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  padding: calc(2 * var(--px)) 0;
  font-family: var(--tw-font-ui);
  font-size: calc(12.5 * var(--px));
  font-weight: 600;
  color: var(--tw-accent-ink, #2563eb);
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid #334155;
    outline-offset: 2px;
    border-radius: 4px;
  }
  @media (max-width: 640px) {
    align-self: flex-end;
  }
`;

const autoDigestNoteClass = css`
  padding: 0.6rem 0.4rem 0;
  font-size: calc(13 * var(--px));
  color: var(--tw-muted, #64748b);
`;

const seenDividerClass = css`
  display: flex;
  align-items: center;
  gap: 1rem;
  margin: 0.4rem 0 1.4rem;
  width: 100%;
  &::before,
  &::after {
    content: '';
    flex: 1 1 auto;
    height: 1px;
    background: var(--tw-line, #e2e8f0);
  }
`;

const seenDividerBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.95rem;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  font-family: var(--tw-font-ui);
  font-size: 1.2rem;
  font-weight: 600;
  color: var(--tw-muted, #64748b);
  white-space: nowrap;
  > svg {
    color: #22c55e;
  }
`;

const caughtUpClass = css`
  margin-top: 1.2rem;
  padding: 2rem 1.6rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: var(--tw-radius-lg, 16px);
  background: var(--tw-surface, #ffffff);
  box-shadow: var(--tw-shadow-card);
  text-align: center;
  font-family: var(--tw-font-ui);
  font-size: calc(15 * var(--px));
  line-height: 1.6;
  color: var(--tw-body, #334155);
  button {
    margin-top: 0.4rem;
    border: 0;
    background: none;
    padding: 0.2rem 0;
    font: inherit;
    font-weight: 700;
    color: var(--tw-accent-ink, #2563eb);
    cursor: pointer;
  }
  button:hover {
    text-decoration: underline;
  }
`;

function GemFeedCaughtUp({ onSeeAllPosts }: { onSeeAllPosts: () => void }) {
  return (
    <div className={caughtUpClass} data-testid="gem-feed-caught-up">
      <div>You’re caught up on today’s recommendations.</div>
      <button type="button" onClick={onSeeAllPosts}>
        See everything →
      </button>
    </div>
  );
}
