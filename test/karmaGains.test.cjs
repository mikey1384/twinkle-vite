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
function memory() {
  const values = new Map();
  const window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value)
    }
  };
  return () => compile('src/helpers/karmaGains.ts', {}, { window });
}
const gain = (id, posterXp, posterUsername) => ({
  id,
  amount: 10,
  label: 'Praised a post',
  posterXp,
  posterUsername
});
const page = {
  userId: 4,
  cursor: 12,
  hasMore: false,
  karmaPoints: 2145,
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
