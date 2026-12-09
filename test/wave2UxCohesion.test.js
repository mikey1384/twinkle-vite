import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, source } = harness;
// This suite also runs with the repository's native Node test runner.
const test = globalThis.test ?? harness.test;

const { createAttachWandFlow } = compile(
  'src/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/attachWandFlow.ts',
  {}
);

function wandHarness() {
  const shown = { attach: false, wand: false };
  const flow = createAttachWandFlow({
    setAttachShown: (value) => { shown.attach = value; },
    setWandShown: (value) => { shown.wand = value; }
  });
  return { shown, flow };
}

test('cancelling a wand card opened from Attach returns to the attach modal', () => {
  const { shown, flow } = wandHarness();
  shown.attach = true;
  flow.open({ fromAttach: true });
  assert.deepEqual(shown, { attach: false, wand: true });
  flow.hide();
  assert.deepEqual(shown, { attach: true, wand: false });
});

test('inserting a wand card opened from Attach closes both modals', () => {
  const { shown, flow } = wandHarness();
  shown.attach = true;
  flow.open({ fromAttach: true });
  // SponsoredHelpModal: onInserted first, then its own onHide
  flow.markInserted();
  flow.hide();
  assert.deepEqual(shown, { attach: false, wand: false });
  // the next cancel from the composer's own Wand button opens nothing else
  flow.open({ fromAttach: false });
  flow.hide();
  assert.deepEqual(shown, { attach: false, wand: false });
});

test('SponsoredHelpModal reports the insert before it hides (the flow relies on that order)', () => {
  const modal = source('src/containers/Chat/Modals/SponsoredHelpModal.tsx');
  const inserted = modal.indexOf('await onInsertedRef.current?.(');
  const hidden = modal.indexOf('onHideRef.current()', inserted);
  assert.ok(inserted > 0 && hidden > inserted);
});

test('the Post Something composer keeps Attach, Wand and Polish in one toolbar', () => {
  const subject = source('src/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/index.tsx');
  const toolbar = subject.slice(
    subject.indexOf('<div className={composerToolbarCls}>'),
    subject.indexOf('</div>', subject.indexOf('<span className={composerSpacerCls}>'))
  );
  for (const control of ['handleOpenAttachModal', '<CommentWandTrigger', '<WritingPolishButton']) {
    assert.ok(toolbar.includes(control), control);
  }
  assert.ok(subject.indexOf('<WritingPolishPreview') < subject.indexOf('<div className={composerToolbarCls}>'));
  const form = source('src/components/Subjects/SubjectInputForm.tsx');
  const footer = form.slice(form.indexOf('Polish sits on the footer'));
  assert.ok(footer.indexOf('<WritingPolishButton') < footer.indexOf('{cancelLabel}'));
});

const { readSpotlightCache, SPOTLIGHT_CACHE_TTL_MS } = compile(
  'src/containers/Home/Stories/Featured/spotlightCache.ts',
  {}
);

test('Spotlight paints only this viewer’s recent, non-empty carousel', () => {
  const now = 1_000_000_000;
  const cache = { viewerId: 5, items: [{ id: 1 }], nextOffset: 12, currentIndex: 0, fetchedAt: now - 1000 };
  assert.equal(readSpotlightCache(cache, 5, now), cache);
  assert.equal(readSpotlightCache(cache, 6, now), null, 'another viewer');
  assert.equal(readSpotlightCache({ ...cache, items: [] }, 5, now), null, 'empty');
  assert.equal(readSpotlightCache({ ...cache, fetchedAt: now - SPOTLIGHT_CACHE_TTL_MS }, 5, now), null, 'expired');
  assert.equal(readSpotlightCache(null, 5, now), null);
});

const snapshot = compile('src/contexts/Explore/discoverSnapshot.ts', {
  '~/helpers/aiCardDisplay': { isRevealedDiscoverCard: (card) => !!card?.id && !card.hidden }
});

test('Discover refreshes only this viewer’s snapshot once it is two minutes old', () => {
  const now = 10_000_000;
  const base = { ...snapshot.initialDiscoverState, viewerId: 3, fetchedAt: now - 60_000 };
  assert.equal(snapshot.discoverNeedsRefresh(base, 3, now), false);
  assert.equal(snapshot.discoverNeedsRefresh({ ...base, fetchedAt: now - snapshot.DISCOVER_STALE_MS }, 3, now), true);
  assert.equal(snapshot.discoverNeedsRefresh({ ...base, fetchedAt: now - 600_000 }, 4, now), false);
  assert.equal(snapshot.discoverNeedsRefresh({ ...base, fetchedAt: 0 }, 3, now), false, 'never loaded: a full load, not a refresh');
  assert.equal(snapshot.discoverNeedsRefresh({
    ...base, fetchedAt: now - 600_000, pendingUpdate: { shelves: base, fetchedAt: now - 10_000 }
  }, 3, now), false, 'a waiting update is fresh data already in hand');
  assert.equal(snapshot.discoverHasSnapshot(base, 3), true);
  assert.equal(snapshot.discoverHasSnapshot({ ...base, fetchedAt: 0 }, 3), false);
});

test('only new or removed items count as a Discover update (not reordering)', () => {
  const shelves = {
    ...snapshot.emptyDiscoverShelves,
    videos: [{ id: 1 }, { id: 2 }], subjects: [{ id: 9 }], reflections: [{ contentId: 4 }]
  };
  assert.equal(snapshot.discoverShelvesDiffer(shelves, { ...shelves, videos: [{ id: 2 }, { id: 1 }] }), false);
  assert.equal(snapshot.discoverShelvesDiffer(shelves, { ...shelves, videos: [{ id: 2 }, { id: 3 }] }), true);
  assert.equal(snapshot.discoverShelvesDiffer(shelves, { ...shelves, reflections: [{ contentId: 5 }] }), true);
  assert.equal(snapshot.discoverShelvesDiffer(shelves, { ...shelves, spotlightCard: { id: 1 } }), true);
});

test('Trending Videos come from the ranked endpoint, then recommended uploads, never playlists', async () => {
  const calls = [];
  const ranked = Array.from({ length: 10 }, (_, i) => ({ id: i + 1 }));
  const videos = await snapshot.loadTrendingVideos({
    loadDiscoverVideos: async (args) => { calls.push(['ranked', args]); return { videos: [...ranked, { id: 1 }] }; },
    loadRecommendedUploads: async () => { calls.push(['recommended']); return { results: [] }; }
  });
  assert.deepEqual(videos.map((v) => v.id), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(calls, [['ranked', { limit: 12 }]]);

  const fallback = await snapshot.loadTrendingVideos({
    loadDiscoverVideos: async () => { throw new Error('older API'); },
    loadRecommendedUploads: async (args) => { calls.push(['recommended', args]); return { results: [{ id: 40 }, { id: 41 }] }; }
  });
  assert.deepEqual(fallback.map((v) => v.id), [40, 41]);
  assert.deepEqual(calls.at(-1), ['recommended', { contentType: 'video', limit: 12 }]);
  const empty = await snapshot.loadTrendingVideos({
    loadDiscoverVideos: async () => ({ videos: [] }),
    loadRecommendedUploads: async () => ({ results: [{ id: 999 }] })
  });
  assert.deepEqual(empty, []);
});

test('the Explore reducer applies a waiting Discover update only on request, per viewer', () => {
  const reduce = compile('src/contexts/Explore/reducer.ts', {}).default;
  let state = { discover: snapshot.initialDiscoverState };
  state = reduce(state, { type: 'PATCH_DISCOVER', viewerId: 3, reset: true, patch: { ...snapshot.initialDiscoverState, videos: [{ id: 1 }], fetchedAt: 5 } });
  state = reduce(state, { type: 'PATCH_DISCOVER', viewerId: 4, patch: { videos: [{ id: 99 }] } });
  assert.deepEqual(state.discover.videos, [{ id: 1 }], 'a late patch for another viewer is dropped');
  const shelves = { ...snapshot.emptyDiscoverShelves, videos: [{ id: 2 }] };
  state = reduce(state, { type: 'SET_DISCOVER_PENDING_UPDATE', viewerId: 3, pendingUpdate: { shelves, fetchedAt: 9 } });
  assert.deepEqual(state.discover.videos, [{ id: 1 }], 'still showing the old shelves');
  state = reduce(state, { type: 'APPLY_DISCOVER_PENDING_UPDATE' });
  assert.deepEqual(state.discover.videos, [{ id: 2 }]);
  assert.equal(state.discover.fetchedAt, 9);
  assert.equal(state.discover.pendingUpdate, null);
  assert.equal(reduce(state, {type: 'RESET_SUBJECTS'}).discover, null);
});

test('Today Stats carries kpGainedToday (0 from an older API) and resets it', async () => {
  const responses = [
    { achievedDailyGoals: [], xpEarned: 10, coinsEarned: 2, kpGainedToday: 130 },
    { achievedDailyGoals: [], xpEarned: 10, coinsEarned: 2 },
    { achievedDailyGoals: [], kpGainedToday: '-4' }
  ];
  const urls = [];
  const helpers = compile('src/contexts/requestHelpers/notification.ts', {
    './axiosInstance': { get: async (url) => { urls.push(url); return { data: responses.shift() }; } },
    axios: {},
    '~/constants/URL': 'https://api.test',
    '~/helpers/analytics': { trackCoinSpend: () => {} },
    '~/constants/defaultValues': { clientVersion: 'test' },
    '~/helpers/clientUpdate': { buildClientVersionCheckUrl: () => '' },
    '~/helpers/authTokenIdentity': {},
    '~/helpers/rewardRoyalties': {}
  }).default({ auth: () => ({}), handleError: (error) => Promise.reject(error) });
  const canonical = await helpers.fetchTodayStats();
  const { buildTodayStatsFromResponse, buildTodayStatsForNextDay } = compile('src/helpers/index.ts', {
    '~/constants/state': {}, '~/constants/sockets/api': {}, '~/constants/css': {},
    '~/constants/socketEvents': {}, './uploadRetryPolicy': {}, '~/constants/defaultValues': {},
    '~/constants/URL': '', '~/helpers/scrollAnchorRestorationCoordinator': {}
  });
  assert.equal(buildTodayStatsForNextDay(Date.now(), canonical).kpGainedToday, 0);
  assert.equal((await helpers.fetchTodayStats()).kpGainedToday, 0);
  assert.equal((await helpers.fetchTodayStats()).kpGainedToday, 0);
  assert.equal(urls[0], 'https://api.test/notification/today');

  const reduce = compile('src/contexts/Notification/reducer.ts', {
    '~/helpers/battery': { setFullBatteryUnits: () => {} },
    '~/helpers/aiUsagePolicy': { mergeAiUsagePolicyWithCurrent: (_a, b) => b },
    '~/helpers/recommendationAuthorResponses': { mergeResponseIntoRewards: (rewards) => rewards }
  }).default;
  let state = { todayStats: { achievedDailyGoals: [], aiUsagePolicy: null, kpGainedToday: 0 } };
  state = reduce(state, { type: 'HYDRATE_TODAY_STATS', todayStats: buildTodayStatsFromResponse(canonical) });
  assert.equal(state.todayStats.kpGainedToday, 130);
  state = reduce(state, { type: 'RESET_TODAY_STATS' });
  assert.equal(state.todayStats.kpGainedToday, 0);
});

test('Today’s Progress shows today’s +KP (not lifetime) as a Karma Store link', () => {
  const card = source('src/components/Notification/TodayStats/index.tsx');
  assert.doesNotMatch(card, /KarmaStoreChip/);
  assert.match(card, /todayStats\?\.kpGainedToday/);
  assert.match(card, /to="\/settings"/);
  assert.match(card, /title="Earned today · Open Karma Store"/);
  assert.doesNotMatch(card, /useRoleColor\('xpNumber'|useRoleColor\('recommendation'/, 'XP and Coin colors are invariant');
});
