const {
  test,
  assert,
  React,
  driver,
  compile,
  deferred,
  settle
} = require('./helpers/chatDialogHarness.cjs');
const { EventEmitter } = require('node:events');
const { renderToStaticMarkup } = require('react-dom/server');
function memory(clock) {
  const values = new Map();
  const window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    }
  };
  return () => compile(
      'src/helpers/karmaGains.ts',
      {},
      clock
        ? {
            window,
            Date: { now: () => clock.wall },
            performance: { now: () => clock.steady }
          }
        : { window }
    );
}
const NOW = 1798000000;
const gain = (id, posterXp, posterUsername, createdAt = NOW - 5) => ({
  id,
  amount: 10,
  label: 'Praised a post',
  createdAt,
  posterXp,
  posterUsername
});
const page = {
  userId: 4,
  cursor: 12,
  hasMore: false,
  karmaPoints: 2145,
  serverTime: NOW,
  gains: [gain(11), gain(12, 500)],
  unlocks: []
};

test('one award per ledger receipt, omitting unknown XP and already shown IDs across reloads', () => {
  const reload = memory();
  const h = reload();
  h.advanceGainCursor(4, 10);
  const repeated = {
    ...page,
    gains: [...page.gains, gain(12, 500), gain(10, 300), gain(13, 800)]
  };
  const shown = h.describeGains(repeated, 10);
  assert.equal(shown.title, 'You earned 20 KP');
  assert.match(shown.impact, /The author also earned 500 XP/);
  assert.equal(
    h.describeGains({ ...page, gains: [gain(11), gain(12, 0, 'Alex')] }, 10)
      .impact,
    ''
  );
  h.advanceGainCursor(4, 11);
  assert.equal(
    h.describeGains(page, reload().gainCursor(4)).title,
    'You earned 10 KP'
  );
  h.advanceGainCursor(4, 12);
  h.advanceGainCursor(4, 11);
  assert.equal(h.describeGains(page, reload().gainCursor(4)), null);
  assert.equal(reload().gainCursor(5), undefined);
});

test('grouped XP counts only unseen awards and never gives one person another author’s XP', () => {
  const h = memory()();
  const describe = (firstName, afterId = 10) =>
    h.describeGains(
      {
        ...page,
        gains: [gain(11, 400, firstName), gain(12, 500, 'Alex')]
      },
      afterId
    ).impact;
  assert.equal(
    describe('Alex'),
    'Alex also earned 900 XP in total thanks to your recommendations.'
  );
  assert.equal(
    describe('Mina'),
    '2 authors also earned 900 XP in total thanks to your recommendations.'
  );
  assert.equal(
    describe(' '),
    'Author rewards from your recommendations totaled 900 XP.'
  );
  assert.equal(
    describe('Mina', 11),
    'Alex also earned 500 XP thanks to your recommendation.'
  );
});

test('the KP popup separates the author’s XP and keeps the same celebrating Lumine as a saved run', () => {
  const d = driver();
  const emotion = require('@emotion/css');
  const toast = compile('src/components/LumineFinishedToast.tsx', {
    react: React,
    '@emotion/css': emotion,
    './Icon': () => null,
    '~/constants/css': { mobileMaxWidth: '600px' },
    '~/containers/Build/PreviewPanel/LumineAtWork': ({ startPose }) =>
      React.createElement('i', { 'data-pose': startPose })
  });
  const Karma = compile(
    'src/components/KarmaGainToast.tsx',
    {
      react: d.hooks,
      '@emotion/css': emotion,
      '~/containers/Home/Store/karmaItemEmblems': { KARMA_ITEM_EMBLEMS: {} },
      '~/helpers/karmaGains': memory()(),
      './LumineFinishedToast': toast
    },
    { document: new EventTarget() }
  ).default;
  const props = { onClose() {}, onClick() {} };
  const receipt = {
    ...page,
    gains: [{ ...gain(12, 50000, 'ALEX36'), amount: 100 }],
    unlocks: [
      {
        key: 'file',
        title: 'Upload',
        nextLevel: 1,
        required: 3000,
        thresholds: [3000]
      }
    ]
  };
  const html = renderToStaticMarkup(
    d.render(() => Karma({ ...props, page: receipt }))
  );
  d.dispose();
  assert.match(html, /<strong>You earned 100 KP<\/strong>/);
  assert.ok(
    html.includes(
      `ALEX36 also earned ${(50000).toLocaleString()} XP thanks to your recommendation.`
    )
  );
  assert.match(html, /Karma Store/);
  assert.match(html, /855 KP left/);
  assert.match(html, /data-pose="celebrate"/);
  for (const success of [true, false]) {
    const run = renderToStaticMarkup(
      React.createElement(toast.default, {
        ...props,
        title: 'Workspace',
        message: 'Done',
        success,
        actionLabel: 'Open project'
      })
    );
    assert.match(run, success ? /data-pose="celebrate"/ : /data-pose="rest"/);
  }
});

// The app-side hook with a scripted API and a clock the test moves.
function setup(pages, { hidden = false } = {}) {
  const d = driver();
  const socket = new EventEmitter();
  const clock = { wall: NOW * 1000, steady: 0 };
  const h = memory(clock)();
  const document = Object.assign(new EventTarget(), { hidden });
  const state = { userId: 4, karmaGainCursor: 10, karmaPoints: 10 };
  const calls = [];
  const queue = [];
  const loadKarmaGains = async (id) => {
    calls.push(id);
    return pages.shift() ?? { ...page, cursor: id, gains: [] };
  };
  const notify = (item) => queue.push(item);
  const Hook = compile(
    'src/containers/App/KarmaGainNotifications.tsx',
    {
      react: d.hooks,
      '~/constants/sockets/api': { socket },
      '~/contexts': {
        useAppContext: (f) =>
          f({
            user: { state: { myState: state } },
            requestHelpers: { loadKarmaGains }
          }),
        useKeyContext: (f) => f({ myState: state })
      },
      '~/contexts/Toast': { useToast: () => notify },
      '~/helpers/karmaGains': h
    },
    { document }
  ).default;
  const open = async () => {
    d.render(Hook);
    await settle();
  };
  const wake = async () => {
    document.hidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    await settle();
  };
  return { d, socket, clock, h, document, calls, queue, open, wake };
}
const HOUR = 3600;
const old = (id, ago = HOUR) => gain(id, undefined, undefined, NOW - ago);

test('opening, waking and reconnecting catch up on old gains without a banner', async () => {
  const t = setup([
    { ...page, cursor: 12, hasMore: true, gains: [old(11), old(12)] },
    { ...page, cursor: 14, gains: [old(13), old(14, 121)] },
    { ...page, cursor: 15, gains: [old(15)] },
    { ...page, cursor: 16, gains: [old(16)] }
  ]);
  await t.open();
  assert.deepEqual(t.calls, [10, 12], 'every page is read');
  assert.equal(t.h.gainCursor(4), 14);
  await t.wake();
  assert.equal(t.h.gainCursor(4), 15);
  t.socket.emit('connect');
  await settle();
  assert.equal(t.h.gainCursor(4), 16);
  assert.equal(t.queue.length, 0);
  t.d.dispose();
});

test('a gain happening now still shows, alone or beside old rows, and totals only itself', async () => {
  const t = setup([
    { ...page, cursor: 12, hasMore: true, gains: [old(11), old(12)] },
    { ...page, cursor: 14, gains: [old(13), gain(14, 500, 'Alex')] },
    { ...page, cursor: 15, gains: [gain(15)] }
  ]);
  const opening = t.open();
  // the live event lands while the opening catch-up is still running
  t.socket.emit('karma_points_updated');
  await opening;
  await settle();
  assert.equal(t.queue.length, 1);
  const shown = t.h.describeGains(t.queue[0].page, t.h.gainCursor(4));
  assert.equal(shown.title, 'You earned 10 KP');
  assert.match(shown.impact, /Alex also earned 500 XP/);
  t.h.advanceGainCursor(4, 14);
  t.socket.emit('karma_points_updated');
  await settle();
  assert.equal(t.queue.length, 2);
  t.d.dispose();
});

test('a gain under two minutes old may show on waking; older, undated or future ones may not', () => {
  const h = memory({ wall: NOW * 1000, steady: 0 })();
  const shows = (createdAt, extra) =>
    !!h.describeGains(
      { ...page, gains: [{ ...gain(11), createdAt }], ...extra },
      10
    );
  assert.equal(shows(NOW - 119), true);
  assert.equal(shows(NOW - 121), false);
  assert.equal(shows(NOW + 5), true, 'servers a few seconds apart');
  assert.equal(shows(NOW + HOUR), false);
  for (const odd of [undefined, null, 0, NaN, '']) {
    assert.equal(shows(odd), false, String(odd));
  }
  // an API without serverTime: this device's clock has to do
  assert.equal(shows(NOW - 60, { serverTime: undefined }), true);
  assert.equal(shows(NOW - HOUR, { serverTime: undefined }), false);
});

test('a wrong device clock neither hides a live gain nor revives an old one', async () => {
  for (const drift of [-5 * HOUR, 5 * HOUR]) {
    const t = setup([
      { ...page, cursor: 11, gains: [old(11, 5 * HOUR)] },
      { ...page, cursor: 12, gains: [gain(12)] }
    ]);
    t.clock.wall += drift * 1000;
    await t.open();
    assert.equal(t.queue.length, 0);
    t.socket.emit('karma_points_updated');
    await settle();
    assert.equal(t.queue.length, 1);
    t.d.dispose();
  }
});

test('a banner that waited too long, in a queue or a sleeping tab, is dropped', () => {
  for (const [hidden, moves, visible] of [
    [false, { wall: 30, steady: 30 }, true],
    [false, { wall: 180, steady: 180 }, false],
    // asleep: the steady clock stops, the wall clock does not
    [true, { wall: HOUR, steady: 1 }, false],
    // the device clock was set back meanwhile
    [true, { wall: -HOUR, steady: 180 }, false],
    [true, { wall: 20, steady: 20 }, true]
  ]) {
    const clock = { wall: NOW * 1000, steady: 0 };
    const h = memory(clock)();
    const document = Object.assign(new EventTarget(), { hidden });
    const d = driver();
    const Karma = compile(
      'src/components/KarmaGainToast.tsx',
      {
        react: d.hooks,
        '@emotion/css': require('@emotion/css'),
        '~/containers/Home/Store/karmaItemEmblems': { KARMA_ITEM_EMBLEMS: {} },
        '~/helpers/karmaGains': h,
        './LumineFinishedToast': 'toast'
      },
      { document }
    ).default;
    const received = { ...page, askedAt: h.readGainClocks() };
    let closed = 0;
    const wait = () => {
      clock.wall += moves.wall * 1000;
      clock.steady += moves.steady * 1000;
    };
    const render = () =>
      d.render(() =>
        Karma({ page: received, onClose: () => closed++, onClick() {} })
      );
    if (hidden) {
      render();
      assert.equal(h.gainCursor(4), undefined, 'a hidden page claims nothing');
      wait();
      document.hidden = false;
      document.dispatchEvent(new Event('visibilitychange'));
    } else {
      wait();
      render();
    }
    assert.equal(!!render(), visible);
    assert.equal(closed, visible ? 0 : 1);
    assert.equal(h.gainCursor(4), 12);
    d.dispose();
  }
});

test('server cursor survives bursts, visibility, queue delays and session changes', async () => {
  const d = driver(),
    socket = new EventEmitter(),
    h = memory()();
  const document = Object.assign(new EventTarget(), { hidden: true });
  const state = { userId: 4, karmaGainCursor: 10, karmaPoints: 10 };
  const first = deferred(),
    last = deferred(),
    calls = [],
    queue = [];
  const loadKarmaGains = async (id) => {
    calls.push(id);
    if (calls.length === 1) return first.promise;
    if (calls.length === 2) return { ...page, cursor: 13, gains: [] };
    return last.promise;
  };
  const notify = (item) => queue.push(item);
  const Hook = compile(
    'src/containers/App/KarmaGainNotifications.tsx',
    {
      react: d.hooks,
      '~/constants/sockets/api': { socket },
      '~/contexts': {
        useAppContext: (f) =>
          f({
            user: { state: { myState: state } },
            requestHelpers: { loadKarmaGains }
          }),
        useKeyContext: (f) => f({ myState: state })
      },
      '~/contexts/Toast': { useToast: () => notify },
      '~/helpers/karmaGains': h
    },
    { document }
  ).default;
  d.render(Hook);
  socket.emit('karma_points_updated', { delta: 1000 });
  assert.deepEqual(calls, []);
  document.hidden = false;
  document.dispatchEvent(new Event('visibilitychange'));
  socket.emit('connect');
  state.karmaPoints += 10;
  d.render(Hook);
  assert.deepEqual(calls, [10]);
  first.resolve({ ...page, hasMore: true });
  await settle();
  assert.deepEqual(calls, [10, 12]);
  assert.equal(queue.length, 1);
  assert.equal(queue[0].ownerUserId, 4);
  assert.equal(h.gainCursor(4), 10);
  socket.emit('karma_points_updated');
  assert.deepEqual(calls, [10, 12, 13]);
  state.userId = 0;
  d.render(Hook);
  last.resolve({ ...page, cursor: 14, gains: [gain(14)] });
  await settle();
  assert.equal(queue.length, 1);
  assert.equal(socket.listenerCount('karma_points_updated'), 0);
  d.dispose();
});
