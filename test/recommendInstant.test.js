import harness from './helpers/chatDialogHarness.cjs';
import statusHarness from './helpers/recommendationStatus.cjs';

const { assert, compile, deferred, driver, settle, test } = harness;
const noop = () => {};
const RESET = Math.floor(Date.now() / 1000) + 3600;
const other = { userId: 7, username: 'Other', id: 70 };
const mine = { userId: 19, username: 'Me', id: 71, reason: null };

// The real hook over a content store that keeps the server's rows.
function setup(t, { picksLeft = 2, rows = [other], uploaderId = 22, account = { userId: 19, username: 'Me' }, storage = new Map(), eligibility, rewards } = {}) {
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  t.mock.method(console, 'error', noop);
  const view = driver();
  const hooks = { ...view.hooks, useCallback: fn => fn, useSyncExternalStore: (_, read) => read() };
  const listeners = new Set();
  const sent = [];
  const store = { rows };
  const balances = [];
  const deps = {
    react: hooks,
    '~/contexts': statusHarness.context(account, {
      loadPicksStatus: async () => ({ picksV2: true, picks: { picksLeft, weight: 2, dailyPicks: 2, resetAt: RESET } }),
      recommendContent: req => {
        const call = { ...req, ...deferred() };
        sent.push(call);
        return call.promise;
      }
    }, {
      onRecommendContent: ({ recommendations }) => { store.rows = recommendations; },
      onSetUserState: update => balances.push(update),
      onOpenSigninModal: noop, onUploadComment: noop, onUploadReply: noop, onEditComment: noop, onDeleteContent: noop
    }),
    '~/helpers/recommendationNotes': statusHarness.recommendationNotes,
    '~/helpers/legacyRewardRecommendations': statusHarness.bundle('helpers/legacyRewardRecommendations.ts')
  };
  const picks = compile('src/helpers/picksStore.ts', deps);
  const { useRecommendAction } = compile('src/components/ContentActions/useRecommendAction.ts', {
    ...deps,
    '~/constants/sockets/api': { socket: {
      on: (_, fn) => listeners.add(fn), off: (_, fn) => listeners.delete(fn)
    } },
    '~/helpers/analyticsEvents': { recommendationResult: () => undefined },
    '~/helpers/analytics': { trackEvent: noop },
    '~/helpers/picksStore': picks
  }, { window: { localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) } } });
  const render = () => view.render(() => useRecommendAction({
    contentId: 41, contentType: 'subject', uploaderId, recommendations: store.rows, rewards, noteEligibility: eligibility
  }));
  render();
  return {
    view, render, sent, store, balances, listeners, storage,
    later: (ms = 1000) => { now += ms; },
    tap: () => render().toggleRecommend(),
    answer: (call, recommendations, extra = {}) => call.resolve({
      picksV2: true, picks: { picksLeft: Math.max(0, picksLeft - 1), weight: 2, dailyPicks: 2, resetAt: RESET },
      recommendations, coins: 500, karmaPoints: 900, ...extra
    })
  };
}

const look = props => ({ on: props.isRecommendedByUser, count: props.recommendationsCount, note: props.justRecommended, busy: props.loading });

test('a free pick shows its state, count and note box before the server answers', async t => {
  const page = setup(t);
  await settle();
  const done = page.tap();
  assert.deepEqual(look(page.render()), { on: true, count: 2, note: true, busy: false });
  assert.equal(page.render().burstNonce, 1);
  const own = page.render().recommendations.find(r => r.userId === 19);
  assert.equal(own.username, 'Me');
  assert.equal(own.weight, 2, 'the weight is the one the server gave this member');
  assert.deepEqual(page.store.rows, [other], 'the shared store holds only server rows');
  assert.equal(page.sent.length, 1);
  assert.equal(page.sent[0].confirmPaid, undefined);
  page.answer(page.sent[0], [mine, other]);
  await done;
  assert.deepEqual(look(page.render()), { on: true, count: 2, note: true, busy: false });
  assert.equal(page.render().recommendations, page.store.rows, 'server rows replace the display');
  assert.equal(page.render().burstNonce, 1, 'the burst plays once');
  page.view.dispose();
});

test('a failed pick rolls back with the message, and a failed undo restores the pick', async t => {
  const page = setup(t);
  await settle();
  let done = page.tap();
  page.render();
  page.sent[0].reject(new Error('You are recommending too fast.'));
  await done;
  assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
  assert.equal(page.render().notice, 'You are recommending too fast.');
  page.store.rows = [mine, other];
  page.later();
  done = page.tap();
  assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
  page.sent[1].reject(new Error('x'.repeat(200)));
  await done;
  assert.deepEqual(look(page.render()), { on: true, count: 2, note: false, busy: false });
  assert.equal(page.render().notice, 'Could not update recommendation. Please try again.');
  page.view.dispose();
});

test('a double tap sends once and stays recommended', async t => {
  const page = setup(t);
  await settle();
  const done = page.tap();
  page.later(200);
  await page.tap();
  page.answer(page.sent[0], [mine, other]);
  await done;
  page.later(200);
  await page.tap();
  assert.equal(page.sent.length, 1);
  assert.equal(page.render().isRecommendedByUser, true);
  page.view.dispose();
});

test('undo during a pending save ends undone, even after the card is gone', async t => {
  for (const unmounted of [false, true]) {
    const page = setup(t);
    await settle();
    const done = page.tap();
    page.later();
    await page.tap();
    assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
    assert.equal(page.sent.length, 1, 'one request at a time');
    if (unmounted) page.view.dispose();
    page.answer(page.sent[0], [mine, other]);
    await settle();
    assert.deepEqual(page.sent.map(s => s.shouldRecommend), [true, false]);
    if (!unmounted) assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
    page.answer(page.sent[1], [other]);
    await done;
    assert.equal(page.sent.length, 2);
    if (!unmounted) {
      assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
      page.view.dispose();
    }
    t.mock.restoreAll();
  }
});

test('changing back before the answer needs no second request', async t => {
  const page = setup(t);
  await settle();
  const done = page.tap();
  page.later();
  await page.tap();
  page.later();
  await page.tap();
  page.answer(page.sent[0], [mine, other]);
  await done;
  assert.equal(page.sent.length, 1);
  assert.deepEqual(look(page.render()), { on: true, count: 2, note: true, busy: false });
  page.view.dispose();
});

test('nothing is shown early when the server may charge or must confirm', async t => {
  const ack = new Map([['twinkle:paidRecommendAck:19', String(RESET)]]);
  for (const options of [
    { picksLeft: 0, uploaderId: 19 },
    { picksLeft: 0, storage: ack },
    { picksLeft: 1, storage: ack }
  ]) {
    const page = setup(t, options);
    await settle();
    const done = page.tap();
    await settle();
    assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: true });
    assert.equal(page.balances.length, 0);
    page.sent[0].reject(new Error('Not enough Coins'));
    await done;
    assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
    page.view.dispose();
    t.mock.restoreAll();
  }
});

test('a pick that turns out to need a price rolls back to the confirmation', async t => {
  const page = setup(t);
  await settle();
  const done = page.tap();
  const picks = { picksLeft: 0, dailyPicks: 2, resetAt: RESET };
  page.sent[0].reject(Object.assign(new Error('confirm'), { quote: { coinCost: 1000, newTwinkleCoins: 5000, picks } }));
  await done;
  assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: false });
  assert.match(page.render().notice, /not refundable/);
  assert.equal(typeof page.render().confirmPaid, 'function');
  page.view.dispose();
});

test('recommending again after the last free pick asks for the price instead of charging', async t => {
  const page = setup(t, { picksLeft: 1, rows: [mine, other] });
  await settle();
  const done = page.tap();
  page.later();
  await page.tap();
  assert.equal(page.render().isRecommendedByUser, true);
  page.answer(page.sent[0], [other]);
  await settle();
  assert.equal(page.sent.length, 2);
  assert.equal(page.sent[1].confirmPaid, undefined);
  assert.deepEqual(look(page.render()), { on: false, count: 1, note: false, busy: true });
  page.sent[1].reject(Object.assign(new Error('confirm'), {
    quote: { coinCost: 1000, newTwinkleCoins: 5000, picks: { picksLeft: 0, dailyPicks: 2, resetAt: RESET } }
  }));
  await done;
  assert.equal(typeof page.render().confirmPaid, 'function');
  page.view.dispose();
});

test('own posts and bot posts show at once like any free pick', async t => {
  for (const options of [{ uploaderId: 19 }, { eligibility: { isBotAuthor: true, noteRewardEligible: false } }]) {
    const page = setup(t, options);
    await settle();
    const done = page.tap();
    assert.deepEqual(look(page.render()), { on: true, count: 2, note: true, busy: false });
    page.answer(page.sent[0], [mine, other]);
    await done;
    assert.equal(page.render().welcomeKarma, 0);
    page.view.dispose();
    t.mock.restoreAll();
  }
});

test('the welcome bonus shows from the live event, or from an API that still answers with it', async t => {
  let page = setup(t);
  await settle();
  let done = page.tap();
  page.render();
  const emit = update => [...page.listeners].forEach(fn => fn(update));
  emit({ userId: 7, delta: 50, source: 'welcome_scout', karmaPoints: 50 });
  emit({ userId: 19, delta: 100, source: 'recommend_note', karmaPoints: 100 });
  assert.equal(page.render().welcomeKarma, 0);
  emit({ userId: 19, delta: 50, source: 'welcome_scout', karmaPoints: 950 });
  // the answer says "not granted" because the grant comes after it
  page.answer(page.sent[0], [mine, other], { welcomeScout: { granted: false, amount: 0 } });
  await done;
  assert.equal(page.render().welcomeKarma, 50);
  assert.ok(page.balances.some(b => b.newState.karmaPoints === 950));
  page.view.dispose();
  assert.equal(page.listeners.size, 0);
  t.mock.restoreAll();

  page = setup(t);
  await settle();
  done = page.tap();
  page.answer(page.sent[0], [mine, other], { welcomeScout: { granted: true, amount: 50 } });
  await done;
  assert.equal(page.render().welcomeKarma, 50);
  page.view.dispose();
});

test('a note saved early waits for its recommendation, and is not sent when that fails', async () => {
  for (const saved of [true, false]) {
    const view = driver();
    const gate = deferred();
    const notes = [];
    const Status = statusHarness.loadStatus(view, async req => { notes.push(req); return { noteReward: { status: 'skipped' } }; });
    const render = () => view.render(() => Status({
      contentId: 5, contentType: 'subject', uploaderId: 2, justRecommended: true, allowNoteEdit: true,
      recommendations: [{ userId: 1, username: 'Me' }], waitForRecommendation: () => gate.promise
    }));
    const byType = type => harness.find(render(), n => n.type === type);
    byType('textarea').props.onChange({ target: { value: 'The diagram explains the ending.' } });
    const submit = byType('form').props.onSubmit({ preventDefault: noop });
    await settle();
    assert.equal(notes.length, 0);
    assert.equal(byType('textarea').props.disabled, true);
    gate.resolve(saved);
    await submit;
    assert.equal(notes.length, saved ? 1 : 0);
    if (!saved) {
      assert.equal(byType('textarea').props.disabled, false);
      assert.equal(byType('textarea').props.value, 'The diagram explains the ending.');
    }
    view.dispose();
  }
});

test('old rewards count as recommendations without filling the heart or surviving as my own bare pick', async t => {
  const reward = (rewarderId, rewardComment = '') => ({ rewarderId, rewarderUsername: `u${rewarderId}`, rewardComment, timeStamp: 5 });
  const h = setup(t, { rewards: [reward(7), reward(8), reward(19)] });
  let action = h.render();
  // Other (7) already recommended, u8 is new, and my own bare reward stays out.
  // The rows handed on for editing and saving are the real ones only.
  assert.deepEqual(action.recommendations, [other]);
  assert.equal(action.recommendationsCount, 2);
  assert.equal(action.isRecommendedByUser, false);
  await settle();
  h.tap();
  action = h.render();
  assert.equal(action.isRecommendedByUser, true);
  assert.equal(action.recommendationsCount, 3);
  assert.equal(h.sent.length, 1);
  h.answer(h.sent[0], [other, mine]);
  await settle();
  assert.deepEqual(h.store.rows, [other, mine]);
});
