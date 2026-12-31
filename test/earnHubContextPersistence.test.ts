// /earn keeps its Earn Hub, standings tab, Bounties "See all" and "Worth
// recommending?" list in HomeContext, scoped to one viewer: coming back paints
// the cached shelf on the first frame, a background read refreshes it in place,
// a failed read keeps it, and an account switch or logout never shows it to
// anyone else.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { buildSync } from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function bundle(file: string, external: string[] = []) {
  const entryPoint = path.join(root, file);
  return {
    entryPoint,
    code: buildSync({
      bundle: true,
      define: { 'import.meta.env': JSON.stringify({}) },
      entryPoints: [entryPoint],
      external,
      format: 'cjs',
      platform: 'node',
      write: false,
      logLevel: 'silent'
    }).outputFiles[0].text
  };
}

function instantiate(
  { entryPoint, code }: { entryPoint: string; code: string },
  overrides: Record<string, any> = {}
) {
  const realRequire = createRequire(entryPoint);
  const mod: { exports: any } = { exports: {} };
  new Function('require', 'module', 'exports', code)(
    (name: string) => (name in overrides ? overrides[name] : realRequire(name)),
    mod,
    mod.exports
  );
  return mod.exports;
}

const HomeReducer = instantiate(bundle('src/contexts/Home/reducer.ts')).default;
const earnCache = instantiate(bundle('src/contexts/Home/earnCache.ts'));
const useEarnHubBundle = bundle('src/containers/Home/Earn/Bounties/useEarnHub.ts', [
  'react',
  '~/contexts'
]);
const useEarnStandingsBundle = bundle(
  'src/containers/Home/Earn/Leaderboards/useEarnStandings.ts',
  ['react', '~/contexts']
);

// A session token shaped like the API's (only `sub` is read client-side).
function jwt(userId: number) {
  return `h.${Buffer.from(JSON.stringify({ sub: userId })).toString('base64url')}.s`;
}

function hub(xp: number, period = 'week', extra: Record<string, any> = {}) {
  return {
    dayKey: '2026-12-10',
    period,
    apps: [{ buildId: 17, title: 'Test app', today: { xp } }],
    standings: { period, entries: [], me: null },
    creators: { period, entries: [] },
    ...extra
  };
}

test('HomeReducer keeps Earn Hubs per viewer:period and clears every earn field on reset', () => {
  let state = HomeReducer({ ...earnCache.initialEarnHomeState }, { type: 'NOOP' });
  const week = hub(100);
  const day = hub(5, 'day');
  state = HomeReducer(state, { type: 'SET_EARN_HUB', key: '1:week', hub: week });
  state = HomeReducer(state, { type: 'SET_EARN_HUB', key: '1:day', hub: day });
  assert.equal(earnCache.readEarnHub(state, 1, 'week'), week);
  assert.equal(earnCache.readEarnHub(state, 1, 'day'), day);
  assert.equal(earnCache.readEarnHub(state, 2, 'week'), null);
  assert.equal(earnCache.readEarnHub(state, 0, 'week'), null);

  // A failed / malformed read never replaces the cached hub.
  for (const bad of [null, undefined, { apps: null }]) {
    assert.equal(
      HomeReducer(state, { type: 'SET_EARN_HUB', key: '1:week', hub: bad }),
      state
    );
  }
  assert.equal(
    HomeReducer(state, { type: 'SET_EARN_HUB', key: '1:week', hub: week }),
    state,
    'same hub is a no-op'
  );

  state = HomeReducer(state, { type: 'SET_EARN_BOARD_TAB', viewerId: 1, tab: 'apps' });
  state = HomeReducer(state, {
    type: 'SET_EARN_BOUNTIES_SHOW_ALL',
    viewerId: 1,
    showAll: true
  });
  assert.equal(earnCache.readEarnBoardTab(state, 1), 'apps');
  assert.equal(earnCache.readEarnBountiesShowAll(state, 1), true);
  // Unrelated Home actions leave them alone.
  state = HomeReducer(state, { type: 'CHANGE_CATEGORY', category: 'videos' });
  assert.equal(earnCache.readEarnBoardTab(state, 1), 'apps');
  assert.equal(earnCache.readEarnBountiesShowAll(state, 1), true);
  // Another viewer sees defaults, and setting theirs drops the first viewer's.
  assert.equal(earnCache.readEarnBoardTab(state, 2), 'members');
  assert.equal(earnCache.readEarnBountiesShowAll(state, 2), false);
  const other = HomeReducer(state, {
    type: 'SET_EARN_BOARD_TAB',
    viewerId: 2,
    tab: 'creators'
  });
  assert.equal(earnCache.readEarnBoardTab(other, 2), 'creators');
  assert.equal(earnCache.readEarnBountiesShowAll(other, 2), false);
  assert.equal(earnCache.readEarnBoardTab(other, 1), 'members');

  // Writing viewer 2's hub drops every viewer-1 entry.
  const switched = HomeReducer(state, {
    type: 'SET_EARN_HUB',
    key: '2:week',
    hub: hub(9)
  });
  assert.deepEqual(Object.keys(switched.earnHubByKey), ['2:week']);
  assert.equal(earnCache.readEarnHub(switched, 1, 'week'), null);

  state = HomeReducer(state, {
    type: 'SET_SECOND_LOOK_CACHE',
    cache: { viewerId: 1, posts: [{ id: 3 }], scoutSummary: null, fetchedAt: 1 }
  });
  assert.equal(earnCache.readSecondLookCache(state, 1).posts[0].id, 3);
  assert.equal(earnCache.readSecondLookCache(state, 2), null);

  // Account switch / logout (App runs RESET_FEEDS on every userId change).
  const reset = HomeReducer(state, { type: 'RESET_FEEDS' });
  assert.deepEqual(reset.earnHubByKey, {});
  assert.equal(reset.earnBoardTab, 'members');
  assert.equal(reset.earnBountiesShowAll, false);
  assert.equal(reset.earnUiViewerId, 0);
  assert.equal(reset.secondLookCache, null);
  assert.equal(earnCache.readEarnBoardTab(reset, 1), 'members');
  assert.equal(earnCache.readEarnHub(reset, 1, 'week'), null);
});

// A one-component hook host: enough of React (useState/useRef/useEffect) to
// run the real useEarnHub against the real HomeReducer, frame by frame.
function createHost() {
  const pending: Array<() => void> = [];
  let slots: any[] = [];
  let index = 0;
  let scheduled = false;
  let mounted = false;
  let renderFn: (() => any) | null = null;
  const frames: any[] = [];
  const react = {
    useState(init: any) {
      const i = index++;
      if (!(i in slots)) {
        slots[i] = { value: typeof init === 'function' ? init() : init };
      }
      const slot = slots[i];
      return [
        slot.value,
        (next: any) => {
          const value = typeof next === 'function' ? next(slot.value) : next;
          if (Object.is(value, slot.value)) return;
          slot.value = value;
          schedule();
        }
      ];
    },
    useRef(init: any) {
      const i = index++;
      if (!(i in slots)) slots[i] = { current: init };
      return slots[i];
    },
    useEffect(effect: () => any, deps?: any[]) {
      const i = index++;
      const previous = slots[i];
      if (
        previous?.deps &&
        deps &&
        deps.length === previous.deps.length &&
        deps.every((dep, k) => Object.is(dep, previous.deps[k]))
      ) {
        return;
      }
      if (!previous) slots[i] = { deps: null };
      pending.push(() => {
        previous?.cleanup?.();
        slots[i] = { deps, cleanup: effect() };
      });
    }
  };
  function schedule() {
    if (scheduled || !mounted) return;
    scheduled = true;
    queueMicrotask(() => {
      scheduled = false;
      if (mounted) render();
    });
  }
  function render() {
    index = 0;
    const frame = renderFn!();
    frames.push(frame);
    pending.splice(0).forEach((run) => run());
    return frame;
  }
  return {
    react,
    frames,
    schedule,
    mount(fn: () => any) {
      renderFn = fn;
      mounted = true;
      return render();
    },
    rerender: () => render(),
    unmount() {
      mounted = false;
      slots.forEach((slot) => slot?.cleanup?.());
      slots = [];
    }
  };
}

const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((resolve) => setImmediate(resolve));
};

function createEarnWorld() {
  const target = new EventTarget();
  (globalThis as any).window = target;
  (globalThis as any).document = Object.assign(new EventTarget(), {
    visibilityState: 'visible'
  });
  const hosts = new Set<ReturnType<typeof createHost>>();
  const store = {
    state: HomeReducer({ ...earnCache.initialEarnHomeState }, { type: 'NOOP' }),
    dispatch(action: any) {
      const next = HomeReducer(store.state, action);
      if (next === store.state) return;
      store.state = next;
      hosts.forEach((host) => host.schedule());
    }
  };
  const actions = {
    onSetEarnHub: ({ key, hub }: any) =>
      store.dispatch({ type: 'SET_EARN_HUB', key, hub })
  };
  // `tokenUserId` simulates another tab writing a different account's token
  // before this tab's session userId catches up (null = follows the viewer).
  const viewer = { userId: 1, tokenUserId: null as number | null };
  const auth = () => {
    const id = viewer.tokenUserId ?? viewer.userId;
    return { headers: { authorization: id ? jwt(id) : '' } };
  };
  const requests: Array<{
    userId: number;
    period: string;
    resolve: (value: any) => void;
    reject: (error: Error) => void;
  }> = [];
  const loadRewardEarnHub = ({ period }: { period: string }) =>
    new Promise((resolve, reject) =>
      requests.push({ userId: viewer.userId, period, resolve, reject })
    );
  let currentHost: ReturnType<typeof createHost> | null = null;
  const reactProxy = {
    useState: (...args: any[]) => (currentHost!.react.useState as any)(...args),
    useRef: (...args: any[]) => (currentHost!.react.useRef as any)(...args),
    useEffect: (...args: any[]) => (currentHost!.react.useEffect as any)(...args)
  };
  const contexts = {
    useKeyContext: (select: any) => select({ myState: { userId: viewer.userId } }),
    useAppContext: (select: any) =>
      select({ requestHelpers: { auth, loadRewardEarnHub } }),
    useHomeContext: (select: any) => select({ state: store.state, actions })
  };
  const { useEarnHub } = instantiate(useEarnHubBundle, {
    react: reactProxy,
    '~/contexts': contexts
  });
  function mountConsumer(period = 'week') {
    const host = createHost();
    hosts.add(host);
    const view = (frame: any) => ({
      hub: frame.hub ? { xp: frame.hub.apps[0].today.xp, period: frame.hub.period } : null,
      loading: frame.loading
    });
    const first = host.mount(() => {
      currentHost = host;
      return useEarnHub(period);
    });
    return {
      host,
      first: view(first),
      latest: () => view(host.frames[host.frames.length - 1]),
      views: () => host.frames.map(view),
      rerender: () => {
        currentHost = host;
        return view(host.rerender());
      },
      unmount: () => {
        host.unmount();
        hosts.delete(host);
      }
    };
  }
  return { store, viewer, requests, mountConsumer };
}

test('returning to /earn paints the cached hub at once and refreshes it in place', async () => {
  const world = createEarnWorld();
  const firstVisit = world.mountConsumer();
  assert.deepEqual(firstVisit.first, { hub: null, loading: true }, 'cold load spins');
  await flush();
  assert.equal(world.requests.length, 1);
  world.requests[0].resolve(hub(100));
  await flush();
  assert.deepEqual(firstVisit.latest(), {
    hub: { xp: 100, period: 'week' },
    loading: false
  });
  firstVisit.unmount();

  // Come back: frame 1 already has the shelf (no spinner, no collapse).
  const secondVisit = world.mountConsumer();
  assert.deepEqual(secondVisit.first, {
    hub: { xp: 100, period: 'week' },
    loading: true
  });
  await flush();
  assert.equal(world.requests.length, 2, 'still refreshes in the background');
  world.requests[1].resolve(
    hub(700, 'week', { recentBuildIds: [17], recommendations: [] })
  );
  await flush();
  assert.deepEqual(secondVisit.latest(), {
    hub: { xp: 700, period: 'week' },
    loading: false
  });
  assert.ok(
    secondVisit.views().every((frame) => frame.hub !== null),
    'the shelf never blanks while refreshing'
  );
  assert.deepEqual(
    world.store.state.earnHubByKey['1:week'].recentBuildIds,
    [17],
    'fresh data is written back to HomeContext'
  );

  // A failed background refresh (rejected or unusable) keeps the cached hub.
  window.dispatchEvent(new Event('focus'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await flush();
  assert.equal(world.requests.length, 3);
  world.requests[2].reject(new Error('temporary network failure'));
  await flush();
  assert.deepEqual(secondVisit.latest(), {
    hub: { xp: 700, period: 'week' },
    loading: false
  });
  window.dispatchEvent(new Event('online'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await flush();
  assert.equal(world.requests.length, 4);
  world.requests[3].resolve(null);
  await flush();
  assert.deepEqual(secondVisit.latest(), {
    hub: { xp: 700, period: 'week' },
    loading: false
  });
  assert.ok(secondVisit.views().every((frame) => frame.hub !== null));
  secondVisit.unmount();
});

test('concurrent consumers share one request and both update in place', async () => {
  const world = createEarnWorld();
  const bounties = world.mountConsumer();
  const standings = world.mountConsumer();
  await flush();
  assert.equal(world.requests.length, 1, 'deduplicated');
  world.requests[0].resolve(hub(40));
  await flush();
  assert.equal(bounties.latest().hub?.xp, 40);
  assert.equal(standings.latest().hub?.xp, 40);
  bounties.unmount();
  standings.unmount();
});

test('a viewer switch or logout never exposes the previous viewer’s hub', async () => {
  const world = createEarnWorld();
  const consumer = world.mountConsumer();
  await flush();
  world.requests[0].resolve(hub(100));
  await flush();
  assert.equal(consumer.latest().hub?.xp, 100);

  // Account switch: App dispatches RESET_FEEDS in a layout effect; even before
  // it lands the hook reads by `${userId}:${period}` and sees nothing.
  world.viewer.userId = 2;
  assert.deepEqual(consumer.rerender(), { hub: null, loading: true });
  world.store.dispatch({ type: 'RESET_FEEDS' });
  assert.deepEqual(world.store.state.earnHubByKey, {});
  await flush();
  const userTwoRequest = world.requests.find((request) => request.userId === 2);
  assert.ok(userTwoRequest);
  // A request still pending for viewer 1 cannot land in viewer 2's view.
  userTwoRequest!.resolve(hub(400));
  await flush();
  assert.deepEqual(consumer.latest(), {
    hub: { xp: 400, period: 'week' },
    loading: false
  });
  assert.deepEqual(Object.keys(world.store.state.earnHubByKey), ['2:week']);

  // Logout: nothing is shown and nothing is requested.
  const before = world.requests.length;
  world.viewer.userId = 0;
  world.store.dispatch({ type: 'RESET_FEEDS' });
  await flush();
  assert.deepEqual(consumer.latest(), { hub: null, loading: false });
  assert.equal(world.requests.length, before);

  // Viewer 1 signs back in: cold load, not viewer 2's (or their own stale) copy.
  world.viewer.userId = 1;
  assert.deepEqual(consumer.rerender(), { hub: null, loading: true });
  consumer.unmount();
});

// Gate 2 fixes ---------------------------------------------------------------------

test('a cross-tab account switch never stores the other account’s hub under this viewer', async () => {
  const world = createEarnWorld();
  const consumer = world.mountConsumer();
  await flush();
  world.requests[0].resolve(hub(100));
  await flush();
  assert.equal(consumer.latest().hub?.xp, 100);

  // A refresh is in flight for viewer 1; another tab signs in as viewer 2 and
  // replaces the token before this tab's userId updates. The response (which
  // the server now answers for whoever the credential names) must be dropped.
  window.dispatchEvent(new Event('focus'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await flush();
  assert.equal(world.requests.length, 2);
  world.viewer.tokenUserId = 2;
  world.requests[1].resolve(hub(999));
  await flush();
  assert.equal(world.store.state.earnHubByKey['1:week'].apps[0].today.xp, 100);
  assert.deepEqual(Object.keys(world.store.state.earnHubByKey), ['1:week']);
  assert.deepEqual(consumer.latest(), { hub: { xp: 100, period: 'week' }, loading: false });

  // With the other account's token already active, the read is never sent.
  window.dispatchEvent(new Event('online'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await flush();
  assert.equal(world.requests.length, 2, 'no request goes out under another account');
  assert.equal(world.store.state.earnHubByKey['1:week'].apps[0].today.xp, 100);

  // A token replaced and restored mid-flight (A -> B -> A) is still A's.
  world.viewer.tokenUserId = null;
  window.dispatchEvent(new Event('focus'));
  await new Promise((resolve) => setTimeout(resolve, 80));
  await flush();
  assert.equal(world.requests.length, 3);
  world.requests[2].resolve(hub(300));
  await flush();
  assert.equal(world.store.state.earnHubByKey['1:week'].apps[0].today.xp, 300);
  consumer.unmount();

  // The pure guard: bound only while the captured credential is unchanged
  // and was issued to the expected viewer.
  let token: string | null = jwt(1);
  const read = () => token;
  const stillBound = earnCache.captureViewerCredential(read, 1);
  assert.equal(stillBound(), true);
  token = jwt(2);
  assert.equal(stillBound(), false, 'replaced credential');
  token = jwt(1);
  assert.equal(stillBound(), true);
  assert.equal(earnCache.captureViewerCredential(() => jwt(2), 1)(), false, 'other account');
  assert.equal(earnCache.captureViewerCredential(() => null, 1)(), false, 'no credential');
  assert.equal(earnCache.captureViewerCredential(() => jwt(1), 0)(), false, 'no viewer');
  assert.equal(
    earnCache.captureViewerCredential(() => {
      throw new Error('storage blocked');
    }, 1)(),
    false
  );
  assert.equal(earnCache.readAuthCredential(() => ({ headers: { authorization: 'x' } })), 'x');
  assert.equal(earnCache.readAuthCredential(() => ({ headers: { authorization: '' } })), null);
  assert.equal(earnCache.readAuthCredential(undefined), null);
});

test('a SecondLook refresh that started before a recommendation keeps the confirmed recommendation', () => {
  const before = [{ userId: 9 }];
  const confirmed = [{ userId: 9 }, { userId: 1 }];
  const overrides = new Map<string, { recommendations: any[]; version: number }>();
  // The refresh starts at mutation version 0 and returns the older snapshot.
  const sinceVersion = 0;
  overrides.set(earnCache.secondLookPostKey({ contentType: 'subject', id: '5' }), {
    recommendations: confirmed,
    version: 1
  });
  const snapshot = [
    { id: 5, contentType: 'subject', title: 'fresh title', recommendations: before },
    { id: 6, contentType: 'subject', recommendations: [] },
    { id: 5, contentType: 'comment', recommendations: before }
  ];
  const merged = earnCache.mergeSecondLookRefresh(snapshot, overrides, sinceVersion);
  assert.deepEqual(merged[0].recommendations, confirmed, 'mid-flight recommendation kept');
  assert.equal(merged[0].title, 'fresh title', 'other refreshed fields still land');
  assert.equal(merged[1], snapshot[1], 'untouched posts are the refreshed copy');
  assert.equal(merged[2], snapshot[2], 'same id, different type is untouched');
  // A recommendation made before this refresh started is already in its
  // snapshot, so the server copy wins.
  const later = earnCache.mergeSecondLookRefresh(snapshot, overrides, 1);
  assert.equal(later[0], snapshot[0]);
  assert.equal(snapshot[0].recommendations, before, 'input is not mutated');
});

function createStandingsWorld() {
  const pages: Array<{ cursor: string; resolve: (v: any) => void; reject: (e: Error) => void }> = [];
  const loadRewardEarnStandings = ({ cursor }: { cursor: string }) =>
    new Promise((resolve, reject) => pages.push({ cursor, resolve, reject }));
  let currentHost: ReturnType<typeof createHost> | null = null;
  const reactProxy = {
    useState: (...args: any[]) => (currentHost!.react.useState as any)(...args),
    useRef: (...args: any[]) => (currentHost!.react.useRef as any)(...args),
    useEffect: (...args: any[]) => (currentHost!.react.useEffect as any)(...args)
  };
  const { useEarnStandings } = instantiate(useEarnStandingsBundle, {
    react: reactProxy,
    '~/contexts': {
      useAppContext: (select: any) => select({ requestHelpers: { loadRewardEarnStandings } })
    }
  });
  const props: { source: any; refreshing: boolean } = { source: undefined, refreshing: false };
  const host = createHost();
  host.mount(() => {
    currentHost = host;
    return useEarnStandings(props.source, props.refreshing, true);
  });
  const latest = () => host.frames[host.frames.length - 1];
  return {
    pages,
    latest,
    ranks: () => latest().entries.map((row: any) => row.rank),
    set(next: Partial<typeof props>) {
      Object.assign(props, next);
      currentHost = host;
      return host.rerender();
    },
    unmount: () => host.unmount()
  };
}

function earner(rank: number) {
  return { rank, userId: rank, username: `m${rank}`, profilePicUrl: null, xp: 1, coins: 0, claims: 1, apps: 1 };
}

test('a failed background refresh keeps the standings pages already loaded', async () => {
  const world = createStandingsWorld();
  const first = { period: 'week', entries: [earner(1), earner(2)], me: null, nextCursor: 'c2' };
  world.set({ source: first });
  await flush();
  void world.latest().loadMore();
  await flush();
  assert.equal(world.pages.length, 1);
  world.pages[0].resolve({ period: 'week', entries: [earner(3), earner(4)], nextCursor: 'c4' });
  await flush();
  assert.deepEqual(world.ranks(), [1, 2, 3, 4]);

  // A background refresh starts over the cached hub: pages stay, Load more pauses.
  world.set({ refreshing: true });
  await flush();
  assert.deepEqual(world.ranks(), [1, 2, 3, 4]);
  assert.equal(world.latest().nextCursor, 'c4');
  void world.latest().loadMore();
  await flush();
  assert.equal(world.pages.length, 1, 'no page loads during a refresh');

  // It fails: the canonical source is unchanged, so the pages are intact.
  world.set({ refreshing: false });
  await flush();
  assert.deepEqual(world.ranks(), [1, 2, 3, 4]);
  assert.equal(world.latest().nextCursor, 'c4');

  // A page already in flight when a refresh starts still lands.
  void world.latest().loadMore();
  await flush();
  assert.equal(world.pages.length, 2);
  world.set({ refreshing: true });
  world.pages[1].resolve({ period: 'week', entries: [earner(5)], nextCursor: null });
  await flush();
  assert.deepEqual(world.ranks(), [1, 2, 3, 4, 5]);
  assert.equal(world.latest().loadingMore, false);

  // New canonical standings arrive: only now do the extra pages reset.
  const fresh = { period: 'week', entries: [earner(1), earner(7)], me: null, nextCursor: 'n2' };
  world.set({ source: fresh, refreshing: false });
  await flush();
  assert.deepEqual(world.ranks(), [1, 7]);
  assert.equal(world.latest().nextCursor, 'n2');
  world.unmount();
});

test('the reward-board period is kept per viewer and reset on logout / account switch', () => {
  let state = HomeReducer({ ...earnCache.initialEarnHomeState }, { type: 'NOOP' });
  assert.equal(earnCache.readEarnRewardBoardPeriod(state, 1), 'week', 'default');
  state = HomeReducer(state, { type: 'SET_EARN_BOARD_TAB', viewerId: 1, tab: 'apps' });
  state = HomeReducer(state, {
    type: 'SET_EARN_REWARD_BOARD_PERIOD',
    viewerId: 1,
    period: 'all'
  });
  // Leaving /earn and coming back: both the tab and the period come back.
  assert.equal(earnCache.readEarnBoardTab(state, 1), 'apps');
  assert.equal(earnCache.readEarnRewardBoardPeriod(state, 1), 'all');
  state = HomeReducer(state, { type: 'SET_EARN_BOUNTIES_SHOW_ALL', viewerId: 1, showAll: true });
  assert.equal(earnCache.readEarnRewardBoardPeriod(state, 1), 'all', 'other UI writes keep it');
  assert.equal(
    HomeReducer(state, { type: 'SET_EARN_REWARD_BOARD_PERIOD', viewerId: 1, period: 'all' }),
    state,
    'same period is a no-op'
  );
  for (const bad of [{ viewerId: 1, period: 'month' }, { viewerId: 0, period: 'day' }]) {
    assert.equal(HomeReducer(state, { type: 'SET_EARN_REWARD_BOARD_PERIOD', ...bad }), state);
  }
  // Another viewer never sees it; their write drops viewer 1's UI.
  assert.equal(earnCache.readEarnRewardBoardPeriod(state, 2), 'week');
  const other = HomeReducer(state, { type: 'SET_EARN_BOARD_TAB', viewerId: 2, tab: 'creators' });
  assert.equal(earnCache.readEarnRewardBoardPeriod(other, 2), 'week');
  assert.equal(earnCache.readEarnRewardBoardPeriod(other, 1), 'week');
  const otherPeriod = HomeReducer(state, {
    type: 'SET_EARN_REWARD_BOARD_PERIOD',
    viewerId: 2,
    period: 'day'
  });
  assert.equal(earnCache.readEarnRewardBoardPeriod(otherPeriod, 2), 'day');
  assert.equal(earnCache.readEarnBoardTab(otherPeriod, 2), 'members');
  assert.equal(earnCache.readEarnBountiesShowAll(otherPeriod, 2), false);
  // Logout / account switch.
  const reset = HomeReducer(state, { type: 'RESET_FEEDS' });
  assert.equal(reset.earnRewardBoardPeriod, 'week');
  assert.equal(earnCache.readEarnRewardBoardPeriod(reset, 1), 'week');
  assert.equal(earnCache.readEarnRewardBoardPeriod(state, 0), 'week', 'logged out');
});

test('a cached empty Bounties shelf stays hidden while it refreshes', () => {
  const { isBountiesShelfHidden } = instantiate(useEarnHubBundle, {
    react: {},
    '~/contexts': {}
  });
  const empty = { apps: [] };
  const full = { apps: [{ buildId: 1 }] };
  assert.equal(isBountiesShelfHidden(empty, true), true, 'cached empty + refreshing');
  assert.equal(isBountiesShelfHidden(empty, false), true);
  assert.equal(isBountiesShelfHidden(full, true), false, 'cached shelf stays up');
  assert.equal(isBountiesShelfHidden(full, false), false);
  assert.equal(isBountiesShelfHidden(null, true), false, 'cold load shows the spinner');
  assert.equal(isBountiesShelfHidden(null, false), true, 'failed cold load');
});

test('Community keeps open member subjects in newest-first groups, prioritizing first replies', () => {
  const subject = { contentType: 'subject', uploader: { id: 8 }, numComments: 0 };
  const subjects = [
    { ...subject, id: 9, isClosedBy: { id: 8 } },
    { ...subject, id: 8, numComments: 2 },
    { ...subject, id: 7, uploader: { id: 1 } },
    { ...subject, id: 6, isDeleted: true },
    { ...subject, id: 5 },
    { ...subject, id: 4, numComments: 1 },
    { ...subject, id: 3 },
    { ...subject, id: 2, uploader: null }
  ];
  const state = HomeReducer(earnCache.initialEarnHomeState, {
    type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, subjects
  });
  assert.deepEqual(
    state.communityCache.subjects.map((post: { id: number }) => post.id),
    [5, 3, 8, 4]
  );
  assert.equal(earnCache.readCommunityCache(state, 2), null);
  assert.equal(earnCache.readCommunityCache(state, 0), null);
});

test('Community progress is independent even when both queues include the same subject', () => {
  let state = earnCache.initialEarnHomeState;
  function update(fields: object) {
    state = HomeReducer(state, {
      type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, ...fields
    });
  }
  const post = { id: 5, contentType: 'subject', uploader: { id: 8 } };
  update({ subjects: [post] });
  state = HomeReducer(state, {
    type: 'SET_SECOND_LOOK_CACHE', cache: { viewerId: 1, posts: [post] }
  });
  update({ pendingReply: 5 });
  update({ finishReply: { subjectId: 5, outcome: 'posted' } });
  update({ skip: { section: 'subject', key: 'subject:5' } });
  update({ subjects: [] });
  assert.deepEqual(state.communityCache.skipped.secondLook, []);
  assert.equal(state.communityCache.active.secondLook.key, 'subject:5');
  update({ skip: { section: 'secondLook', key: 'subject:5' } });
  assert.equal(state.communityCache.active.secondLook, undefined);
  assert.deepEqual(state.communityCache.skipped.subject, ['subject:5']);
  assert.deepEqual(state.communityCache.replied, [5]);
  update({ viewerId: 2, subjects: [] });
  assert.equal(earnCache.readCommunityCache(state, 1), null);
  assert.deepEqual(state.communityCache.replied, []);
  assert.deepEqual(state.communityCache.skipped.secondLook, []);
  assert.equal(HomeReducer(state, { type: 'RESET_FEEDS' }).communityCache, null);
});

test('Community pins both snapshots across missing or changed results until Next', () => {
  const post = { id: 10, contentType: 'subject', uploader: { id: 8 }, title: 'Original' };
  const other = { ...post, id: 11 };
  let state = earnCache.initialEarnHomeState;
  function refresh(subjects: object[], posts: object[]) {
    state = HomeReducer(state, { type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, subjects });
    state = HomeReducer(state, { type: 'SET_SECOND_LOOK_CACHE', cache: { viewerId: 1, posts } });
  }
  refresh([post], [post]);
  refresh([other], [other, { ...post, title: 'Changed' }]);
  assert.equal(state.communityCache.active.subject.post, post);
  assert.equal(state.communityCache.active.secondLook.post, post);
  for (const section of ['subject', 'secondLook']) {
    state = HomeReducer(state, {
      type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, skip: { section, key: 'subject:10' }
    });
    assert.equal(state.communityCache.active[section].post, other);
  }
});

test('Reply errors and pending writes are scoped to the viewer and item, reset clears the list view', () => {
  const post = { id: 10, contentType: 'subject', uploader: { id: 8 } };
  let state = earnCache.initialEarnHomeState;
  function update(fields: object) {
    state = HomeReducer(state, { type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, ...fields });
  }
  const failure = { finishReply: { subjectId: 10, outcome: 'failed' } };
  update({ subjects: [post] });
  update({ pendingReply: 10 });
  update({ finishReply: { subjectId: 12, outcome: 'posted' } });
  assert.equal(state.communityCache.pendingReply, 10);
  update(failure);
  assert.equal(state.communityCache.replyError, 10);
  update({ editReply: 12 });
  assert.equal(state.communityCache.replyError, 10);
  update({ pendingReply: 10 });
  assert.equal(state.communityCache.replyError, null);
  update(failure);
  update({ skip: { section: 'subject', key: 'subject:10' } });
  assert.equal(state.communityCache.replyError, null);
  state = HomeReducer({ ...state, topMenuSection: 'subject' }, { type: 'RESET_FEEDS' });
  update(failure);
  assert.equal(state.communityCache, null);
  assert.equal(state.topMenuSection, 'start');
});

test('See all lists cannot repopulate either Community preview after a reload', () => {
  const post = { id: 5, contentType: 'subject', uploader: { id: 8 } };
  let state = HomeReducer(earnCache.initialEarnHomeState, {
    type: 'UPDATE_EARN_COMMUNITY', viewerId: 1, fullList: true, subjects: [post]
  });
  state = HomeReducer(state, {
    type: 'SET_SECOND_LOOK_CACHE', cache: { viewerId: 1, fullList: true, posts: [post] }
  });
  assert.equal(state.communityCache.fullSubjects[0], post);
  assert.equal(earnCache.readSecondLookCache(state, 1, true)?.posts[0], post);
  assert.equal(earnCache.readSecondLookCache(state, 1), null);
  assert.equal(earnCache.readSecondLookCache(state, 2, true), null);
  assert.equal(state.communityCache.active.subject, undefined);
  assert.equal(state.communityCache.active.secondLook, undefined);
  assert.equal(HomeReducer(state, { type: 'RESET_FEEDS' }).fullSecondLookCache, null);
});
