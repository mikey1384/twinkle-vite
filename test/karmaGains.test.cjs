const {
  test,
  assert,
  driver,
  compile,
  deferred,
  settle
} = require('./helpers/chatDialogHarness.cjs');
const { EventEmitter } = require('node:events');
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
const gain = (id, posterXp) => ({
  id,
  amount: 10,
  label: 'Praised a post',
  posterXp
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
  assert.equal(shown.title, '+20 KP');
  assert.match(shown.message, /The poster earned 500 XP/);
  assert.doesNotMatch(
    h.describeGains({ ...page, gains: [gain(11), gain(12, 0)] }, 10).message,
    /XP/
  );
  h.advanceGainCursor(4, 11);
  assert.equal(h.describeGains(page, reload().gainCursor(4)).title, '+10 KP');
  h.advanceGainCursor(4, 12);
  h.advanceGainCursor(4, 11);
  assert.equal(h.describeGains(page, reload().gainCursor(4)), null);
  assert.equal(reload().gainCursor(5), undefined);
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
