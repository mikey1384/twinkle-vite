import { renderToStaticMarkup } from 'react-dom/server';
import harness from './helpers/chatDialogHarness.cjs';
import statusHarness from './helpers/recommendationStatus.cjs';

const { bundle, context, loadStatus, Modal } = statusHarness;
const aiImageModels = bundle('helpers/aiImageModels.ts');
const recommendationResponses = bundle('helpers/recommendationResponses.ts');

const { assert, compile, css, deferred, driver, find, nodes, React, settle, source, test } = harness;
const noop = () => {};

test('paid confirmation requires a debit and expires at the canonical website-day reset', async t => {
  const beforeReset = Date.parse('2026-12-07T23:59:58Z');
  t.mock.timers.enable({ apis: ['Date'], now: beforeReset });
  const view = driver();
  const hooks = { ...view.hooks, useCallback: fn => fn, useSyncExternalStore: (_, read) => read() };
  const midnight = beforeReset + 2000;
  let available = 0;
  const writes = [];
  const resets = [];
  const ackKey = 'twinkle:paidRecommendAck:19';
  const storage = new Map([[ackKey, '1']]); // Old permanent acknowledgment.
  const account = { userId: 19 };
  let coins = 1200;
  let reads = 0;
  const status = () => ({
    picksV2: true,
    picks: { picksLeft: available, resetAt: midnight / 1000 + (Date.now() >= midnight ? 86400 : 0) }
  });
  const helpers = {
    loadPicksStatus: async () => {
      reads++;
      const current = status();
      if (!available) current.picks.paidQuote = { coinCost: 1000, newTwinkleCoins: coins };
      return current;
    },
    recommendContent: async (req) => {
      writes.push(req.confirmPaid);
      resets.push(req.confirmPaidResetAt);
      if (!available && (!req.confirmPaid || coins < 1000)) throw Object.assign(new Error(), {
        quote: { code: 'paid_recommend_confirmation_required', coinCost: 1000, picks: status().picks, newTwinkleCoins: coins }
      });
      if (!available) { coins -= 1000; return { ...status(), chargedCoins: 1000, coins, recommendations: [{ userId: 19 }] }; }
      available--;
      return { ...status(), recommendations: [{ userId: 19 }] };
    }
  };
  const serverRecommend = helpers.recommendContent;
  helpers.recommendContent = contentRequests(async (_, payload) => ({
    data: await serverRecommend(payload)
  })).recommendContent;
  const balances = [];
  const contexts = context(account, helpers, {
    onRecommendContent: noop, onSetUserState: update => balances.push(update)
  });
  const deps = { react: hooks, '~/contexts': contexts, '~/helpers/recommendationNotes': statusHarness.recommendationNotes, '~/helpers/legacyRewardRecommendations': statusHarness.bundle('helpers/legacyRewardRecommendations.ts') };
  const store = compile('src/helpers/picksStore.ts', deps);
  const { useRecommendAction } = compile('src/components/ContentActions/useRecommendAction.ts', {
    ...deps, '~/constants/sockets/api': { socket: { on: noop, off: noop } }, '~/helpers/analyticsEvents': { recommendationResult: () => undefined }, '~/helpers/analytics': { trackEvent: noop }, '~/helpers/picksStore': store
  }, { window: {localStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v)}} });
  const render = () => view.render(() => useRecommendAction({
    contentId: 41, contentType: 'subject', uploaderId: 22, recommendations: []
  }));
  render();
  await settle();
  await render().toggleRecommend();
  const confirmModal = () => {
    const props = render();
    const Notice = compile('src/components/ContentActions/RecommendNotice.tsx', {
      react: React, '~/components/Modal': Modal, '~/components/Button': 'button', '~/components/Modals/ConfirmModal': Modal
    }).default;
    return Notice({ message: props.notice, onConfirm: props.confirmPaid, onDismiss: props.dismissNotice });
  };
  assert.equal(confirmModal().props.title, 'Recommend for 1,000 Coins?');
  assert.equal(confirmModal().props.description, "Today's 2 free picks are used. Add a thoughtful note for +100 KP (not refundable).");
  confirmModal().props.onHide();
  assert.deepEqual(writes, []);
  await render().toggleRecommend();
  // A refresh in another surface can change the store while this quote is open.
  store.applyPickResponse({picksV2: true, picks: {...status().picks, resetAt: midnight / 1000 + 86400}});
  await confirmModal().props.onConfirm();
  assert.deepEqual(writes, [true]);
  assert.deepEqual(resets, [midnight / 1000]);
  assert.equal(balances.at(-1).newState.twinkleCoins, 200);
  assert.equal(storage.get(ackKey), String(midnight / 1000));
  coins = 1200;
  await render().toggleRecommend();
  assert.deepEqual(writes, [true,true]);
  assert.deepEqual(resets, [midnight / 1000, midnight / 1000]);
  assert.equal(render().notice, '');
  assert.equal(render().confirmPaid, undefined);
  await render().toggleRecommend();
  assert.match(render().notice, /you have 200/);
  assert.equal(confirmModal().props.title, 'Recommendation');
  assert.equal(render().confirmPaid, undefined);
  t.mock.timers.tick(2000);
  available = 1;
  await render().toggleRecommend();
  assert.equal(render().justRecommended, true);
  assert.equal(render().notice, '');
  assert.equal(writes.length, 4);
  assert.equal(available, 0);
  assert.ok(reads > 0);
  t.mock.timers.tick(700); // past the double-tap guard of the free pick
  coins = 1200;
  await render().toggleRecommend();
  assert.equal(confirmModal().props.title, 'Recommend for 1,000 Coins?');
  assert.equal(coins, 1200);
  // A free pick becoming available between quote and confirmation incurs no debit.
  available = 1;
  await confirmModal().props.onConfirm();
  assert.equal(storage.get(ackKey), String(midnight / 1000));
  await render().toggleRecommend();
  await confirmModal().props.onConfirm();
  assert.equal(storage.get(ackKey), String(status().picks.resetAt));
  assert.equal(coins, 200);

  // Even an unexpired acknowledgment for a different reset must not authorize a charge.
  storage.set(ackKey, String(status().picks.resetAt + 86400));
  coins = 1200;
  await render().toggleRecommend();
  assert.equal(confirmModal().props.title, 'Recommend for 1,000 Coins?');
  assert.equal(coins, 1200);
  render().handleNoteSaved({ karmaPoints: 110, noteReward: { status: 'awarded', points: 100 } });
  assert.deepEqual(balances.at(-1), { userId: 19, newState: { karmaPoints: 110 } });
  account.userId = 20;
  coins = 1200;
  render();
  await settle();
  await render().toggleRecommend();
  assert.equal(confirmModal().props.title, 'Recommend for 1,000 Coins?');
  assert.equal(storage.has('twinkle:paidRecommendAck:20'), false);
  view.dispose();
});

test('every canonical surface delegates to the same accessible reply button', () => {
  for (const file of [
    'containers/Home/Stories/FeedCard/Actions.tsx', 'components/ContentPanel/Body/BottomInterface.tsx',
    'components/Comments/Container/Comment.tsx', 'components/Comments/Container/Replies/Reply.tsx'
  ]) {
    assert.match(source('src/' + file), /<ReplyActionButton\b/);
    assert.doesNotMatch(source('src/' + file), /icon="comment-alt"/);
  }
  const deps = { react: React, '@emotion/css': { css, cx: (...tokens) => tokens.filter(Boolean).join(' ') },
    '~/components/Icon': ({ icon }) => React.createElement('i', { 'data-icon': icon }),
    '~/constants/css': { mobileMaxWidth: '767px', tabletMaxWidth: '820px' } };
  const tactile = compile('src/components/ContentActions/TactileActionButton.tsx', deps);
  const Button = compile('src/components/ContentActions/ReplyActionButton.tsx', {
    ...deps, './TactileActionButton': tactile
  }).default;
  const markup = props => renderToStaticMarkup(React.createElement(Button, { onClick: noop, ...props }));
  assert.match(markup({}), /aria-label="Reply"/);
  assert.doesNotMatch(markup({}), /<span class="tw-action-count">/);
  assert.match(markup({ count: 2 }), /aria-label="Replies, 2"/);
  assert.match(markup({ count: 2 }), /<span class="tw-action-count">2<\/span>/);
  const busy = markup({ label: 'Respond', loading: true });
  assert.match(busy, /aria-label="Respond"/);
  assert.match(busy, /aria-busy="true"/);
  assert.match(busy, /disabled=""/);
  assert.match(busy, /data-icon="spinner"/);
  assert.doesNotMatch(busy, /data-icon="comment-alt"/);
});

test('Home friend attribution leads a newer stranger and enables editing only for a real viewer pick', () => {
  const view = driver();
  const Status = loadStatus(view);
  const friend = { userId: 2, username: 'Hina', reason: 'Read the ending' };
  const stranger = { userId: 3, username: 'Pat', reason: 'New note', timeStamp: 100 };
  const render = recommendations => renderToStaticMarkup(view.render(() => Status({
    contentId: 5, contentType: 'subject', friendPick: friend, recommendations
  })));
  for (const recommendations of [[], [stranger, { ...friend, timeStamp: 5 }]]) {
    const markup = render(recommendations);
    assert.match(markup, recommendations.length ? /Recommended by <b>Hina<\/b>/ : /Friend pick from <b>Hina<\/b>/);
    assert.match(markup, /Read the ending/);
    // the friend's note leads a newer stranger's note
    if (markup.includes('New note')) {
      assert.ok(markup.indexOf('Read the ending') < markup.indexOf('New note'));
    }
    assert.doesNotMatch(markup, /Add note|Edit note|<textarea/);
  }
  assert.match(render([stranger, { userId: 1, username: 'Me' }]), /Add note/);
  view.dispose();
});


function byType(tree, type) {
  return find(tree, node => node.type === type);
}

test('footer threshold, modal total, individual weights, quotes and Settings link agree', () => {
  const view = driver();
  const Status = loadStatus(view);
  const recommendations = [
    { userId: 2, username: 'Standard', recommendationBoostLvl: -1 },
    { userId: 3, username: 'Double', recommendationBoostLvl: 1 },
    { userId: 4, username: 'Triple', weight: 3, recommendationBoostLvl: 3 },
    { userId: 5, username: 'Max', recommendationBoostLvl: 99 },
    { userId: 6, username: 'Author', recommendationBoostLvl: 3 }
  ];
  recommendations[1].reason = 'Canonical note';
  const friendPick = { userId: 3, username: 'Double', note: 'Read the ending' };
  const render = (props = {}) => view.render(() => Status({
    contentId: 5, contentType: 'comment', uploaderId: 6, recommendations, friendPick, ...props
  }));
  const badges = tree => nodes(tree, n => n.props.title?.startsWith('Total recommendation weight'));
  const opener = tree => find(tree, n => n.props['aria-haspopup'] === 'dialog');
  assert.equal(badges(render()).length, 1);
  assert.match(badges(render())[0].props.title, /11× across 5 recommendations/);
  opener(render()).props.onClick();
  const modal = byType(render(), Modal).props;
  const summary = renderToStaticMarkup(modal.summary);
  assert.match(summary, /Total weight: 11×/);
  assert.match(summary, /from 5 recommendations/);
  assert.match(summary, /Friend boost/);
  for (const [i, label] of ['1×', '2×', '3×', '5×', '0× · own comment'].entries()) {
    const row = modal.users.find(user => user.id === recommendations[i].userId);
    assert.ok(renderToStaticMarkup(row.usernameDetail).includes(label));
  }
  assert.match(renderToStaticMarkup(modal.users[0].usernameDetail), /<q[^>]*>Canonical note<\/q>/);
  assert.equal(modal.footerLink.props.to, '/settings#recommendation-boost');
  modal.footerLink.props.onClick();
  assert.equal(nodes(render(), n => n.type === Modal).length, 0);

  // A 2× pick and a 0× self-pick total exactly the headcount.
  const equal = { recommendations: [recommendations[1], recommendations[4]], friendPick: undefined };
  assert.equal(badges(render(equal)).length, 0);
  const single = { recommendations: [{ userId: 6, username: 'Author', weight: 0 }],
    uploaderId: undefined, friendPick: undefined, contentType: 'subject' };
  opener(render(single)).props.onClick();
  const own = byType(render(single), Modal).props;
  assert.match(renderToStaticMarkup(own.users[0].usernameDetail), /0× · own post/);
  assert.doesNotMatch(renderToStaticMarkup(own.summary), /Friend boost/);
  view.dispose();
});

function contentRequests(post, get, put = post) {
  return compile('src/contexts/requestHelpers/content.ts', {
    './axiosInstance': { post, get, put }, '~/constants/URL': '/api', axios: {},
    '~/helpers/authTokenIdentity': statusHarness.authTokenIdentity,
    '~/helpers/stringHelpers': {}, '~/helpers': {}, '~/helpers/analytics': {},
    '~/helpers/liveComments': {}, '~/helpers/featuredSubjects': {}, '~/helpers/aiImageHistory': {},
    '~/helpers/subjectSparkForum': {},
    '~/helpers/contentBatch': { createContentBatcher: noop },
    '~/helpers/homeFeedImpressions': { HOME_FEED_IMPRESSION_BATCH_SIZE: 50, isPositiveFeedId: id => Number(id) > 0 },
    '~/helpers/aiImageModels': aiImageModels,
    '~/helpers/recommendationResponses': recommendationResponses
  }).default({
    // account 1's session token: the editor binds note requests to its viewer
    auth: () => ({ headers: { authorization: VIEWER_1_TOKEN } }),
    handleError: error => { throw error; }
  });
}
const VIEWER_1_TOKEN = `h.${Buffer.from(JSON.stringify({ sub: 1 })).toString('base64url')}.s`;

test('inline note submission renders the server decision and supports specific edits', async t => {
  for (const [reward, message] of [
    [{ status: 'awarded', points: 100 }, '✓ +100 KP earned!'],
    [{ status: 'rejected', rejectCode: 'post_not_worthy' }, 'Recommended! +100 KP applies when recommending thoughtful posts or creations.'],
    [{ status: 'rejected', rejectCode: 'note_too_generic', canRetry: true }, 'Recommended! Mention something specific about this post to earn +100 KP.'],
    [{ status: 'rejected', rejectCode: 'too_short' }, 'Recommended! Mention something specific about this post to earn +100 KP.'],
    [{ status: 'rejected', rejectCode: 'note_too_generic', canRetry: false, reason: 'Review limit reached.' }, 'Review limit reached.'],
    [{ status: 'pending' }, 'Checking for KP…'],
    [undefined, 'Note saved.']
  ]) {
    await t.test(reward?.canRetry === false ? 'retry cap' : reward?.rejectCode || reward?.status || 'legacy', async () => {
      const view = driver();
      const request = deferred();
      const body = [];
      // the editor saves notes with the edit-only PUT (2.7.65)
      const requests = contentRequests((url, payload) => {
        assert.equal(url, '/api/content/recommend/note');
        body.push(payload);
        return request.promise;
      });
      let statusReads = 0;
      const Status = loadStatus(view, requests.editRecommendationNote, async () => {
        statusReads++;
        return reward;
      });
      const mine = { userId: 1, username: 'Me', reason: '' };
      let justRecommended = true;
      const render = () => view.render(() => Status({
        contentId: 5, contentType: 'subject', uploaderId: 2, recommendations: [mine],
        justRecommended, onNoteSaved: response => { mine.reason = response.recommendations[0].reason; },
        onDismissNote: () => { justRecommended = false; }
      }));
      const prompt = find(render(), n => n.props.role === 'status');
      assert.equal(prompt.props.children, 'Say why you recommend this to earn +100 KP');
      assert.equal(find(render(), n => n.props.type === 'submit').props.children, 'Save (+100 KP)');
      const note = 'The final scene makes the ending work.';
      byType(render(), 'textarea').props.onChange({ target: { value: note } });
      const saving = byType(render(), 'form').props.onSubmit({ preventDefault: noop });
      assert.equal(find(render(), n => n.props.role === 'status').props.children, 'Checking note…');
      assert.equal(body[0].reason, note);
      request.resolve({ data: { recommendations: [{ ...mine, reason: note }], noteReward: reward } });
      await saving;
      assert.equal(find(render(), n => n.props.role === 'status').props.children, message);
      assert.equal(nodes(render(), n => n.type === 'form').length, 0);
      const edit = find(render(), n => n.props.children === 'Edit');
      if (reward?.status === 'pending') {
        assert.equal(edit.props.disabled, true);
        view.dispose();
        return;
      }
      edit.props.onClick();
      assert.equal(byType(render(), 'textarea').props.value, note);
      assert.equal(find(render(), n => n.props.type === 'submit').props.children, 'Save');
      await settle();
      const expected = reward?.canRetry === true ? 'Save (+100 KP)' : 'Save';
      assert.equal(find(render(), n => n.props.type === 'submit').props.children, expected);
      const terminal = reward?.status === 'awarded' || reward?.rejectCode === 'post_not_worthy' || reward?.canRetry === false;
      assert.equal(statusReads, terminal ? 0 : 1);
      view.dispose();
    });
  }
});

test('note save and status poll render the canonical daily count and update the shared balance', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const account = { userId: 1, karmaPoints: 400 };
  const update = ({ userId, newState }) => {
    assert.equal(userId, account.userId);
    Object.assign(account, newState);
  };
  for (const [reward, karmaPoints, label, balance] of [
    [{ status: 'awarded', points: 100, dailyUsed: 1, dailyCap: 5 }, 1350,
      '✓ +100 KP earned · 1/5 today', 'Now 1,350 KP'],
    [{ status: 'skipped', rejectCode: 'cap_reached', dailyUsed: 5, dailyCap: 5 }, 1750,
      'Note saved · 5/5 daily note KP earned today', '1,750 KP']
  ]) {
    const view = driver();
    const requests = contentRequests(
      async () => ({ data: { noteReward: { status: 'pending' }, karmaPoints: 900 } }),
      async (url, { params }) => {
        assert.equal(url, '/api/content/recommendation-note-status');
        assert.equal(params.contentId, 5);
        return { data: { noteReward: reward, karmaPoints } };
      }
    );
    const Status = loadStatus(view, requests.editRecommendationNote, requests.loadRecommendationNoteStatus, account, update);
    const render = () => view.render(() => Status({
      contentId: 5, contentType: 'subject', uploaderId: 2, justRecommended: true,
      recommendations: [{ userId: 1, username: 'Me' }]
    }));
    byType(render(), 'textarea').props.onChange({ target: { value: 'The diagram explains the ending.' } });
    await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
    assert.equal(account.karmaPoints, 900);
    render();
    t.mock.timers.tick(1200);
    await settle();
    assert.equal(account.karmaPoints, karmaPoints);
    const feedback = find(render(), n => n.props.role === 'status');
    assert.ok(renderToStaticMarkup(feedback).includes(label + ' · '));
    const link = byType(feedback, 'a');
    assert.equal(link.props.to, '/settings');
    assert.equal(renderToStaticMarkup(link).replace(/<[^>]*>/g, ''), balance);
    view.dispose();
  }
});

test('an own recommendation offers an optional note with no reward promise', () => {
  const view = driver();
  const Status = loadStatus(view);
  for (const contentType of ['comment', 'subject']) {
    const tree = view.render(() => Status({ contentId: 5, contentType, uploaderId: 1,
      recommendations: [{ userId: 1, username: 'Me' }], justRecommended: true }));
    const copy = nodes(tree, n => n.type === 'span' || n.type === 'button')
      .flatMap(n => n.props.children).filter(value => typeof value === 'string').join('');
    assert.ok(copy.includes(`0 KP · own ${contentType === 'subject' ? 'post' : 'comment'}`));
    assert.doesNotMatch(copy, /\+100 KP/);
    assert.equal(find(tree, n => n.props.type === 'submit').props.children, 'Save');
  }
  view.dispose();
});

test('the recommend adapter keeps a zero protection level and the server eligibility ruling', async () => {
  const requests = contentRequests(async (url) => {
    assert.equal(url, '/api/content/recommend');
    // the API's response after the only headmaster pick is withdrawn
    return { data: {
      coins: 10, recommendations: [], maxRecommenderLevel: 0,
      noteRewardEligible: false, noteRewardSkipReason: 'unavailable', karmaPoints: 4
    } };
  }, async (url, config) => {
    assert.equal(url, '/api/content/recommendation-note-status');
    assert.equal(config.params.contentId, 5);
    return { data: {
      noteRewardEligible: false, noteRewardSkipReason: 'bot_account',
      noteReward: { status: 'skipped', reason: 'No note reward.' }, karmaPoints: 7
    } };
  });
  const recommended = await requests.recommendContent({
    contentId: 5, contentType: 'subject', uploaderId: 2, shouldRecommend: false
  });
  assert.equal(recommended.maxRecommenderLevel, 0, 'zero survives the adapter');
  assert.deepEqual(recommended.recommendations, []);
  assert.equal(recommended.noteRewardEligible, false);
  assert.equal(recommended.noteRewardSkipReason, 'unavailable');
  const status = await requests.loadRecommendationNoteStatus(
    { contentId: 5, contentType: 'subject' }, new AbortController().signal
  );
  assert.deepEqual(status, {
    status: 'skipped', reason: 'No note reward.',
    noteRewardEligible: false, noteRewardSkipReason: 'bot_account', karmaPoints: 7
  });
  // a legacy response without the field leaves the level unknown, not 0
  const legacy = contentRequests(async () => ({ data: { recommendations: [] } }));
  const legacyResponse = await legacy.recommendContent({
    contentId: 5, contentType: 'subject', uploaderId: 2, shouldRecommend: false
  });
  assert.equal(legacyResponse.maxRecommenderLevel, undefined);
});

test('image generation and status bodies send model and quality only for OpenAI', async () => {
  const bodies = [];
  const requests = contentRequests(async (url, body) => {
    bodies.push({ url, body });
    return { data: { requestId: 'r1' } };
  });
  await requests.generateAIImage({ prompt: 'a fox', engine: 'gemini', requestId: 'r1' });
  await requests.generateAIImage({ prompt: 'a fox', engine: 'openai', model: 'gpt-image-2.6-flare', quality: 'max', requestId: 'r2' });
  await requests.generateAIImage({ prompt: 'a fox', engine: 'openai', requestId: 'r3' });
  await requests.loadAIImageGenerationStatus({ prompt: 'a fox', engine: 'gemini', requestId: 'r1', requestFingerprint: 'fp' });
  await requests.loadAIImageGenerationStatus({ prompt: 'a fox', engine: 'gemini', requestId: 'r1' });
  await requests.loadAIImageGenerationStatus({ prompt: 'a fox', engine: 'openai', model: 'gpt-image-2.6-sunburst', requestId: 'r4', requestFingerprint: 'fp' });
  const posted = bodies.map(({ body }) => JSON.parse(JSON.stringify(body)));
  for (const index of [0, 3, 4]) {
    assert.equal(posted[index].engine, 'gemini');
    assert.equal('quality' in posted[index], false, `Gemini body ${index} has no quality`);
    assert.equal('model' in posted[index], false, `Gemini body ${index} has no model`);
  }
  assert.equal(posted[1].model, 'gpt-image-2.6-flare');
  assert.equal(posted[1].quality, 'max', 'explicit OpenAI quality is kept');
  assert.equal(posted[2].quality, 'high', 'OpenAI defaults to high');
  assert.equal('model' in posted[2], false);
  assert.deepEqual(posted[5], {
    requestId: 'r4', requestFingerprint: 'fp', engine: 'openai', model: 'gpt-image-2.6-sunburst', quality: 'high'
  });
  assert.deepEqual(bodies.map(({ url }) => url.replace('/api', '')), [
    '/content/image/ai', '/content/image/ai', '/content/image/ai',
    '/content/image/ai/status', '/content/image/ai/status', '/content/image/ai/status'
  ]);
});
