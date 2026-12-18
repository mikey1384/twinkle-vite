import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { compile, driver } = require('./helpers/chatDialogHarness.cjs');

const settle = () => new Promise((r) => setTimeout(r, 0));

test('Fix 1 (Vite): loadFeeds and loadGemFeed forward refresh=1 and sinceLastInteraction, and Stories wires Refresh + scrollToNewestHomeFeed', async () => {
  const requests: string[] = [];
  const fakeRequest = {
    get: async (url: string) => {
      requests.push(url);
      return { data: { feeds: [], loadMoreButton: false } };
    }
  };
  const noop = () => {};
  const helpersModule = compile('src/contexts/requestHelpers/content.ts', {
    axios: fakeRequest,
    './axiosInstance': fakeRequest,
    '~/constants/URL': 'https://api.test',
    '~/helpers/aiImageModels': { imageEngineRequestFields: () => ({}) },
    '~/helpers/aiImageHistory': { normalizeAIImageCollection: (x: any) => x },
    '~/helpers/authTokenIdentity': {
      bindRequestToAccount: noop,
      bindRequestToRequiredAccount: noop,
      isAccountChangedError: () => false
    },
    '~/helpers/recommendationResponses': {
      adaptRecommendationNoteStatus: (x: any) => x,
      adaptRecommendResponse: (x: any) => x
    },
    '~/helpers/stringHelpers': {
      queryStringForArray: () => '',
      stringIsEmpty: () => false
    },
    '~/helpers': { attemptUpload: noop },
    '~/helpers/analytics': { trackCoinSpend: noop, trackEvent: noop },
    '~/helpers/liveComments': {
      getLiveObservedAt: () => 123,
      withFeedRowsObservedAt: (data: any) => data
    },
    '~/helpers/featuredSubjects': {
      invalidateFeaturedSubjectsRequests: noop
    },
    '~/helpers/homeFeedImpressions': {
      HOME_FEED_IMPRESSION_BATCH_SIZE: 40,
      isPositiveFeedId: (id: any) => Number.isSafeInteger(id) && id > 0
    },
    '~/helpers/contentBatch': {
      createContentBatcher: () => ({ load: noop })
    },
    '~/helpers/subjectSparkForum': {
      getSparkForumRequestSpec: noop
    }
  });
  const helpers = helpersModule.default({
    auth: () => ({}),
    handleError: (err: any) => {
      throw err;
    }
  });

  await helpers.loadFeeds({
    filter: 'all',
    order: 'desc',
    orderBy: 'lastInteraction',
    sinceLastInteraction: 1700000123.9,
    refresh: true
  });
  assert.match(requests[0], /\/content\/feeds\?/);
  assert.match(requests[0], /sinceLastInteraction=1700000123/);
  assert.match(requests[0], /refresh=1/);

  await helpers.loadFeeds({ filter: 'all', order: 'desc', orderBy: 'lastInteraction' });
  assert.doesNotMatch(requests[1], /sinceLastInteraction=/);
  assert.doesNotMatch(requests[1], /refresh=/);

  await helpers.loadGemFeed({ offset: 0, refresh: true });
  assert.match(requests[2], /\/content\/feeds\/gems\?offset=0&refresh=1$/);

  await helpers.loadGemFeed({ offset: 10, anchor: 1700000500 });
  assert.match(requests[3], /\/content\/feeds\/gems\?offset=10&anchor=1700000500$/);

  // Stories/index.tsx wiring: explicit refresh passes sinceLastInteraction + refresh: true
  // and scrolls to top when new posts land at index 0.
  const stories = readFileSync(
    new URL('../src/containers/Home/Stories/index.tsx', import.meta.url),
    'utf8'
  );
  const refreshFn = stories.slice(
    stories.indexOf('async function handleRefreshOutdatedFeed()'),
    stories.indexOf('function reconcileNumNewPostsAfterRefresh(')
  );
  assert.match(refreshFn, /refresh: true/);
  assert.match(refreshFn, /sinceLastInteraction: previousNewestLastInteraction/);
  assert.match(refreshFn, /loadRecommendedFirstPage\(loadRefreshedPage, \{ refresh: true \}\)/);

  const manualFn = stories.slice(
    stories.indexOf('async function handleManualFeedRefresh()'),
    stories.indexOf('async function loadRecommendedFirstPage(')
  );
  assert.match(manualFn, /scrollToNewestHomeFeed\(\)/);
});

test('Fix 4a (Vite): handleHomeOutdated routes uploads through jittered visible Home checkFeedsOutdated and cleans up timer', () => {
  const initSocket = readFileSync(
    new URL(
      '../src/containers/App/Header/hooks/useAPISocket/useInitSocket.ts',
      import.meta.url
    ),
    'utf8'
  );
  const handleHomeOutdated = initSocket.slice(
    initSocket.indexOf('function handleHomeOutdated('),
    initSocket.indexOf('async function refreshFeaturedSubjects(')
  );
  assert.match(
    handleHomeOutdated,
    /if \(\s*categoryRef\.current === 'recommended' \|\|\s*categoryRef\.current === 'uploads'\s*\) \{[\s\S]*?shouldRunHomeBroadcastFeedCheck\([\s\S]*?homeOutdatedCheckTimerRef\.current = window\.setTimeout\([\s\S]*?void checkFeedsOutdated\(\{ bypassThrottle: true, withFallback: false \}\);[\s\S]*?getHomeFeedBroadcastCheckDelayMs\(\)\);\s*return;\s*\}/
  );
  // Ensure uploads returns BEFORE unconditional onSetFeedsOutdated(true)
  const uploadsBranchIndex = handleHomeOutdated.indexOf(
    "categoryRef.current === 'uploads'"
  );
  const unconditionalFlagIndex = handleHomeOutdated.indexOf(
    'onSetFeedsOutdated(true)'
  );
  assert.ok(
    uploadsBranchIndex > 0 &&
      unconditionalFlagIndex > uploadsBranchIndex,
    'uploads must be verified via checkFeedsOutdated before unconditional onSetFeedsOutdated(true)'
  );
  // Cleanup clears homeOutdatedCheckTimerRef on unmount
  assert.match(
    initSocket,
    /return function cleanUp\(\) \{[\s\S]*?clearTimeout\(homeOutdatedCheckTimerRef\.current\)/
  );
});

test('Gate 2 P1/P2 helpers: jitter bounds, visibility/pathname gating, and reconcileNumNewPostsAfterRefresh when count drops mid-refresh', async () => {
  const {
    HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS,
    HOME_FEED_BROADCAST_CHECK_JITTER_MS,
    getHomeFeedBroadcastCheckDelayMs,
    shouldRunHomeBroadcastFeedCheck,
    getReconciledNumNewPostsAfterRefresh
  } = await import('../src/helpers/homeFeedFreshness.ts');

  // Jitter spreads cleanly across [250, 2249]ms
  assert.equal(getHomeFeedBroadcastCheckDelayMs(() => 0), HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS);
  assert.equal(
    getHomeFeedBroadcastCheckDelayMs(() => 0.5),
    HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS + Math.floor(0.5 * HOME_FEED_BROADCAST_CHECK_JITTER_MS)
  );
  const maxDelay = getHomeFeedBroadcastCheckDelayMs(() => 0.999999);
  assert.ok(
    maxDelay >= HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS &&
      maxDelay < HOME_FEED_BROADCAST_CHECK_MIN_DELAY_MS + HOME_FEED_BROADCAST_CHECK_JITTER_MS
  );

  // Off-Home or hidden tabs never schedule broadcast feed verification
  assert.equal(shouldRunHomeBroadcastFeedCheck({ pathname: '/', visibilityState: 'visible' }), true);
  assert.equal(shouldRunHomeBroadcastFeedCheck({ pathname: '/', visibilityState: 'hidden' }), false);
  assert.equal(shouldRunHomeBroadcastFeedCheck({ pathname: '/chat', visibilityState: 'visible' }), false);
  assert.equal(shouldRunHomeBroadcastFeedCheck({ pathname: '/explore', visibilityState: 'visible' }), false);

  // Reconciling numNewPosts after refresh clears even when canonical verification
  // lowered the count mid-refresh (latest < initial)
  assert.equal(
    getReconciledNumNewPostsAfterRefresh({ initialNumNewPosts: 3, latestNumNewPosts: 1 }),
    0
  );
  assert.equal(
    getReconciledNumNewPostsAfterRefresh({ initialNumNewPosts: 3, latestNumNewPosts: 3 }),
    0
  );
  assert.equal(
    getReconciledNumNewPostsAfterRefresh({ initialNumNewPosts: 3, latestNumNewPosts: 5 }),
    2
  );
  assert.equal(
    getReconciledNumNewPostsAfterRefresh({ initialNumNewPosts: 0, latestNumNewPosts: 0 }),
    null
  );
});

test('Fix 4b + Gate 2 P1 (Vite): useNotiSocket skips off-Home/hidden broadcasts, applies jitter, prevents stale-response regression via verifySeqRef, and preserves live comment updates', async () => {
  const listeners = new Map<string, (...args: any[]) => void>();
  const fakeSocket = {
    connected: false,
    on(event: string, fn: (...args: any[]) => void) {
      listeners.set(event, fn);
    },
    off(event: string) {
      listeners.delete(event);
    }
  };

  let homeState = {
    category: 'uploads',
    subFilter: 'all',
    displayOrder: 'desc',
    feeds: [{ feedId: 10, contentId: 10, lastInteraction: 5000 }]
  };
  let notiState = { numNewPosts: 0 };
  let currentPathname = '/';
  const fakeDocument = { visibilityState: 'visible' };
  const calls = {
    uploadComments: [] as any[],
    uploadReplies: [] as any[],
    setNumNewPosts: [] as number[],
    setFeedsOutdated: [] as boolean[],
    countNewFeeds: [] as number[],
    checkIfHomeOutdated: [] as any[],
    timerDelays: [] as number[]
  };
  let nextCountResult = 0;
  let customCountResolver: ((lastInteraction: number) => Promise<number>) | null = null;
  let nextOutdatedResult: any[] = [];

  const scheduledTimers = new Map<number, () => void>();
  let nextTimerId = 1;
  const fakeWindow = {
    location: { pathname: '/' },
    setTimeout(fn: () => void, delayMs = 0) {
      const id = nextTimerId++;
      calls.timerDelays.push(delayMs);
      scheduledTimers.set(id, fn);
      return id;
    },
    clearTimeout(id: number) {
      scheduledTimers.delete(id);
    }
  };
  const flushTimers = async () => {
    const fns = [...scheduledTimers.values()];
    scheduledTimers.clear();
    for (const fn of fns) fn();
    await settle();
    await settle();
  };

  const noop = () => {};
  const view = driver();
  const useNotiSocket = compile(
    'src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts',
    {
      react: view.hooks,
      '~/constants/sockets/api': { socket: fakeSocket },
      '~/contexts/Toast': { useToast: () => noop },
      '~/components/AchievementItem/achievementBadges': {
        getAchievementBadge: () => ''
      },
      '~/constants/defaultValues': { achievementTypeToId: {} },
      '~/helpers/homeFeedFreshness': {
        getHomeFeedBroadcastCheckDelayMs: () => 875,
        shouldRunHomeBroadcastFeedCheck: ({
          pathname,
          visibilityState
        }: {
          pathname?: string | null;
          visibilityState?: string | null;
        }) => (!visibilityState || visibilityState === 'visible') && pathname === '/',
        getNewestFeedLastInteraction: (feeds: any[]) =>
          feeds.reduce((max, f) => Math.max(max, Number(f?.lastInteraction || 0)), 0),
        getTopHomeFeedIds: (feeds: any[]) =>
          feeds.map((f) => Number(f?.feedId || 0)).filter((id) => id > 0)
      },
      '~/helpers/liveComments': { extractLiveCommentFields: (x: any) => x },
      '~/helpers/canonicalUserCoins': {
        applyCanonicalCoinsAndReconcile: async () => {}
      },
      '~/helpers/authTokenIdentity': { isAccountChangedError: () => false },
      '~/helpers/contentPermissions': { readMaxRecommenderLevel: () => undefined },
      '~/helpers/recommendationInvalidation': {
        createRecommendationRefresher: () => ({ invalidate: noop, clear: noop }),
        readRecommendationTarget: () => null,
        recommendationRootTypeMatches: () => true
      },
      './achievementProgressEventDedupe': {
        clearAchievementProgressEventMemory: noop,
        consumeAchievementProgressEvent: () => true
      },
      '~/contexts': {
        useHomeContext: (sel: any) =>
          sel({
            state: homeState,
            actions: {
              onSetFeedsOutdated: (flag: boolean) => {
                calls.setFeedsOutdated.push(flag);
              }
            }
          }),
        useKeyContext: (sel: any) =>
          sel({ myState: { userId: 42, unlockedAchievementIds: [] } }),
        useMissionContext: (sel: any) =>
          sel({ actions: { onUpdateMissionAttempt: noop } }),
        useNotiContext: (sel: any) =>
          sel({
            state: notiState,
            actions: {
              onIncreaseNumNewNotis: noop,
              onSetNumNewPosts: (n: number) => {
                notiState.numNewPosts = n;
                calls.setNumNewPosts.push(n);
              },
              onLoadNotifications: noop,
              onLoadRewards: noop,
              onSetRewardsTimeoutExecuted: noop
            }
          }),
        useAppContext: (sel: any) =>
          sel({
            user: {
              state: { achievementsObj: {} },
              actions: {
                onSetUserState: noop,
                onUpdateAchievementUnlockStatus: noop
              }
            },
            requestHelpers: {
              checkIfHomeOutdated: async (args: any) => {
                calls.checkIfHomeOutdated.push(args);
                return nextOutdatedResult;
              },
              countNewFeeds: async ({ lastInteraction }: { lastInteraction: number }) => {
                calls.countNewFeeds.push(lastInteraction);
                if (customCountResolver) {
                  return customCountResolver(lastInteraction);
                }
                return nextCountResult;
              },
              fetchNotifications: async () => ({}),
              loadContent: async () => ({}),
              loadCoins: async () => ({}),
              loadRewards: async () => ({})
            }
          }),
        useContentContext: (sel: any) =>
          sel({
            getContentStateSnapshot: () => ({}),
            actions: {
              onAttachReward: noop,
              onCloseContent: noop,
              onEditContent: noop,
              onLikeContent: noop,
              onOpenContent: noop,
              onRecommendContent: noop,
              onUploadComment: (payload: any) => calls.uploadComments.push(payload),
              onUploadReply: (payload: any) => calls.uploadReplies.push(payload)
            }
          }),
        useManagementContext: (sel: any) =>
          sel({ actions: { onAddAdminTelemetry: noop } })
      }
    },
    { window: fakeWindow, document: fakeDocument }
  ).default;

  const render = () =>
    view.render(() =>
      useNotiSocket({ onUpdateMyXp: noop, pathname: currentPathname })
    );
  render();

  const emitNewPost = listeners.get('new_post_uploaded');
  assert.ok(emitNewPost, 'new_post_uploaded listener registered');

  // 0a. Off-Home route (/chat): live comment updates still fire, ZERO Home check scheduled
  currentPathname = '/chat';
  render();
  emitNewPost!({
    comment: { id: 800, content: 'off-home live comment' },
    target: { contentId: 50, contentType: 'subject' },
    homeFeedVisible: true
  });
  assert.equal(calls.uploadComments.length, 1);
  assert.equal(scheduledTimers.size, 0, 'off-Home skips broadcast countNewFeeds');

  // 0b. Hidden tab on Home (/): ZERO Home check scheduled
  currentPathname = '/';
  fakeDocument.visibilityState = 'hidden';
  render();
  emitNewPost!({ homeFeedVisible: true });
  assert.equal(scheduledTimers.size, 0, 'hidden tab skips broadcast countNewFeeds');
  fakeDocument.visibilityState = 'visible';

  // 1. Non-Home comment (`homeFeedVisible: false`): keeps live thread update,
  //    does NOT schedule canonical count check or increment numNewPosts.
  emitNewPost!({
    comment: { id: 801, content: 'private build note' },
    target: { contentId: 77, contentType: 'build' },
    homeFeedVisible: false
  });
  assert.equal(calls.uploadComments.length, 2);
  assert.equal(scheduledTimers.size, 0);
  assert.deepEqual(calls.setNumNewPosts, []);

  // 2. Non-Home event without flag where server /newFeeds/count returns 0:
  //    uses jittered delay (875ms) and does NOT show false-positive "1 New Post" banner.
  nextCountResult = 0;
  emitNewPost!({
    comment: { id: 802, content: 'unlisted reply' },
    target: { commentId: 12, contentId: 12, contentType: 'comment' }
  });
  assert.equal(calls.uploadReplies.length, 1);
  assert.equal(scheduledTimers.size, 1);
  assert.equal(calls.timerDelays.at(-1), 875);
  await flushTimers();
  assert.deepEqual(calls.countNewFeeds, [5000]);
  assert.deepEqual(calls.setNumNewPosts, []);

  // 3. Burst of 3 real Home uploads coalesces into 1 canonical countNewFeeds call
  //    and sets numNewPosts to the canonical server count (2).
  nextCountResult = 2;
  emitNewPost!({ homeFeedVisible: true });
  emitNewPost!({ homeFeedVisible: true });
  emitNewPost!({ homeFeedVisible: true });
  assert.equal(scheduledTimers.size, 1, 'burst coalesced into a single timer');
  await flushTimers();
  assert.deepEqual(calls.countNewFeeds, [5000, 5000]);
  assert.deepEqual(calls.setNumNewPosts, [2]);

  // 4. Stale-response race guard (`verifySeqRef`): an older slow request
  //    returning 1 MUST NOT overwrite a newer request's result of 4!
  let resolveSlow!: (n: number) => void;
  let resolveFast!: (n: number) => void;
  let callIdx = 0;
  customCountResolver = () =>
    new Promise<number>((resolve) => {
      callIdx += 1;
      if (callIdx === 1) resolveSlow = resolve;
      else resolveFast = resolve;
    });
  emitNewPost!({ homeFeedVisible: true });
  await flushTimers(); // fires slow request (seq N)
  emitNewPost!({ homeFeedVisible: true });
  await flushTimers(); // fires fast request (seq N+1)
  resolveFast(4);
  await settle();
  await settle();
  assert.equal(notiState.numNewPosts, 4);
  resolveSlow(1);
  await settle();
  await settle();
  assert.equal(
    notiState.numNewPosts,
    4,
    'older slow response must never overwrite newer canonical count'
  );
  customCountResolver = null;

  // 5. On `recommended`, new_post_uploaded never touches numNewPosts;
  //    it verifies via checkIfHomeOutdated instead.
  homeState = { ...homeState, category: 'recommended' };
  render();
  nextOutdatedResult = [];
  emitNewPost!({ homeFeedVisible: true });
  await flushTimers();
  assert.equal(notiState.numNewPosts, 4);
  assert.deepEqual(calls.setFeedsOutdated, [false]);

  nextOutdatedResult = [{ id: 999 }];
  emitNewPost!({ homeFeedVisible: true });
  await flushTimers();
  assert.deepEqual(calls.setFeedsOutdated, [false, true]);

  view.dispose();
});
