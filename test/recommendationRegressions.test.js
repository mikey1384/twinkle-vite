import { renderToStaticMarkup } from 'react-dom/server';
import statusHarness from './helpers/recommendationStatus.cjs';
import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, deferred, driver, find, nodes, settle } = harness;
// This suite also runs with the repository's native Node test runner.
const test = globalThis.test ?? harness.test;
const { loadStatus, Modal } = statusHarness;
const noop = () => {};
const byType = (tree, type) => find(tree, node => node.type === type);

test('expanded Recommended Subjects uses the feed cursor after loading and merging pages', async () => {
  const view = driver();
  const reduce = compile('src/contexts/Explore/reducer.ts', {}).default;
  let state = { subjects: {} };
  const actions = compile('src/contexts/Explore/actions.ts', {}).default(action => {
    state = reduce(state, action);
  });
  actions.onLoadRecommendedSubjects({ subjects: [{ id: 51, feedId: 21000002, lastInteraction: 100 }] });
  const requests = [];
  const pages = [
    [{ id: 50, feedId: 21000001, lastInteraction: 100 }],
    [{ id: 49, lastInteraction: 90 }],
    []
  ];
  const Recommended = compile('src/containers/Explore/Subjects/Recommended.tsx', {
    react: view.hooks, '@emotion/css': { css },
    '~/components/ErrorBoundary': 'div', './SubjectCardGrid': 'section',
    '~/components/Loading': 'span', '~/components/Buttons/LoadMoreButton': 'button',
    '~/contexts': {
      useAppContext: select => select({ requestHelpers: { loadRecommendedUploads: async cursor => {
        requests.push(cursor);
        return { results: pages.shift(), loadMoreButton: pages.length > 0 };
      } } }),
      useExploreContext: select => select({ actions })
    }
  }).default;
  const render = () => view.render(() => Recommended({
    expanded: true, subjects: state.subjects.recommendeds, loaded: true, loadMoreButton: true
  }));
  for (let i = 0; i < 3; i++) await find(render(), n => n.type === 'button').props.onClick();
  assert.deepEqual(requests.map(r => [r.lastRecommendationId, r.lastInteraction]),
    [[21000002, 100], [21000001, 100], [49, 90]]);
  view.dispose();
});

test('Home counts and lists only hydrated picks while retaining friend attribution', () => {
  const view = driver();
  const Status = loadStatus(view);
  const friendPick = { userId: 2, username: 'Hina', reason: 'Read the ending' };
  for (const live of [friendPick, { userId: 3, username: 'Pat' }]) {
    const render = () => view.render(() => Status({
      contentType: 'subject', recommendations: [{ ...live, weight: 3 }], friendPick
    }));
    assert.match(renderToStaticMarkup(render()), /Hina/);
    const badge = find(render(), n => n.props.title?.startsWith('Total recommendation weight'));
    assert.match(badge.props.title, /3× across 1 recommendation$/);
    find(render(), n => n.props['aria-haspopup'] === 'dialog').props.onClick();
    const modal = byType(render(), Modal).props;
    assert.match(renderToStaticMarkup(modal.summary), /from 1 recommendation/);
    assert.deepEqual(modal.users.map(u => u.id), [live.userId]);
    assert.match(renderToStaticMarkup(modal.users[0].usernameDetail), />3×</);
    modal.onHide();
  }
  view.dispose();
});

function useTestClock(t) {
  const timers = globalThis.vi;
  if (timers) {
    timers.useFakeTimers();
    t.onTestFinished(() => timers.useRealTimers());
  } else {
    t.mock.timers.enable({ apis: ['setTimeout'] });
  }
  return ms => timers ? timers.advanceTimersByTime(ms) : t.mock.timers.tick(ms);
}

test('pending saves release the form and poll through the judge timeout', async t => {
  const tick = useTestClock(t);
  for (const settles of [true, false]) {
    const view = driver();
    const saving = deferred();
    const reading = deferred();
    let writes = 0;
    let reads = 0;
    const Status = loadStatus(view, () => { writes++; return saving.promise; }, target => {
      assert.equal(target.contentId, 5);
      reads++;
      if (settles && reads < 12) return Promise.resolve({ status: 'pending' });
      return reading.promise;
    });
    const render = () => view.render(() => Status({
      contentType: 'subject', contentId: 5, uploaderId: 2, justRecommended: true,
      recommendations: [{ userId: 1, username: 'Me', reason: '' }]
    }));
    byType(render(), 'textarea').props.onChange({ target: { value: 'The ending ties the story together.' } });
    const submit = byType(render(), 'form').props.onSubmit;
    const event = { preventDefault: noop };
    const first = submit(event);
    await submit(event);
    assert.equal(writes, 1);
    assert.equal(find(render(), n => n.props.type === 'submit').props.disabled, true);
    saving.resolve({ noteReward: { status: 'pending' } });
    await first;
    const feedback = () => find(render(), n => n.props.role === 'status').props.children;
    assert.equal(feedback(), 'Checking for KP…');
    assert.equal(nodes(render(), node => node.type === 'form' || node.props.loading).length, 0);
    tick(1000);
    assert.equal(reads, 1);
    if (settles) {
      for (let i = 1; i < 12; i++) {
        await settle();
        tick(1000);
      }
      assert.equal(reads, 12);
      reading.resolve({ status: 'awarded', points: 100 });
      await settle();
      assert.equal(feedback(), '✓ +100 KP earned!');
    } else {
      tick(11_999);
      assert.equal(feedback(), 'Checking for KP…');
      tick(1);
      assert.equal(feedback(), 'Your recommendation was saved. Review status is unavailable.');
      reading.resolve({ status: 'pending' });
      await settle();
      assert.doesNotMatch(feedback(), /Checking/);
    }
    view.dispose();
  }
});

test('an automatic audience decision updates the pending message, posted link and retry together', async t => {
  const tick = useTestClock(t);
  const view = driver();
  const text = 'That would help with the spring rain at our campsite.';
  const posted = { reason: text, isNotePrivate: false, promotedCommentId: 93, noteAudience: 'author_reply' };
  let recommendations = [{ id: 8, userId: 1, username: 'Me' }];
  let checks = 0;
  const Status = loadStatus(view, async payload => {
    assert.equal(payload.audienceSource, 'auto');
    return { recommendations: [{ ...recommendations[0], reason: text }], noteReward: { status: 'pending' } };
  }, async () => ({
    recommendationNote: posted,
    ...(++checks === 1 ? { status: 'pending' } : {
      status: 'rejected', rejectCode: 'note_too_generic', canRetry: true
    })
  }));
  const render = () => view.render(() => Status({
    contentType: 'comment', contentId: 51, uploaderId: 2, justRecommended: true, recommendations,
    onNoteSaved: response => { recommendations = response.recommendations; }
  }));
  const message = () => find(render(), n => n.props.role === 'status').props.children;
  byType(render(), 'textarea').props.onChange({ target: { value: text } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  assert.equal(message(), 'Checking for KP…');
  assert.equal(nodes(render(), n => n.props['data-promoted-comment-link']).length, 0);
  tick(1000);
  await settle();
  assert.equal(message(), 'Checking reply…');
  tick(1000);
  await settle();
  assert.equal(message(), 'No KP this time. You can edit your reply to explain the connection.');
  assert.equal(find(render(), n => n.props['data-promoted-comment-link'] === 93).props.to, '/comments/93');
  view.dispose();

  for (const [contentType, mine, expected] of [
    ['comment', { id: 8, userId: 1, username: 'Me', reason: text, noteAudience: 'karma_justification' }, 'Checking for KP…'],
    ['subject', { id: 8, userId: 1, username: 'Me', reason: text, noteAudience: 'author_reply' }, 'Checking for KP…'],
    ['comment', { id: 8, userId: 1, username: 'Me', reason: text, promotedCommentId: 93, promotedCommentDeleted: true, noteAudience: 'author_reply' }, 'Checking for KP…'],
    ['comment', { id: 8, userId: 1, username: 'Me', reason: '', isNotePrivate: true, privateReason: text, noteAudience: 'karma_justification' }, 'Checking note…'],
    ['comment', { id: 8, userId: 1, username: 'Me', reason: text, promotedCommentId: 93, noteAudience: 'author_reply' }, 'Checking reply…'],
    ['subject', { id: 8, userId: 1, username: 'Me', reason: text, promotedCommentId: 93, noteAudience: 'author_reply' }, 'Checking comment…']
  ]) {
    const pendingView = driver();
    const PendingStatus = loadStatus(pendingView);
    const tree = pendingView.render(() => PendingStatus({
      contentType, contentId: 51, uploaderId: 2,
      recommendations: [mine],
      initialSession: { key: JSON.stringify([1, contentType, 51, '']), editing: false, reward: { status: 'pending' } }
    }));
    assert.equal(find(tree, n => n.props.role === 'status').props.children, expected);
    assert.equal(nodes(tree, n => n.props['data-promoted-comment-link']).length, 0);
    pendingView.dispose();
  }
});

test('a reloaded public reply edits the linked destination and a private or detached note stays a note', async () => {
  for (const [type, noun] of [['comment', 'reply'], ['subject', 'comment']]) {
    const view = driver();
    const save = deferred();
    const text = 'That would help with the spring rain at our campsite.';
    const mine = { id: 8, userId: 1, username: 'Me', reason: text, promotedCommentId: 93, noteAudience: 'author_reply' };
    const Status = loadStatus(view, payload => {
      assert.equal(payload.audienceSource, 'manual');
      assert.equal(payload.requestedAudience, 'author_reply');
      return save.promise;
    }, async () => ({ status: 'rejected', rejectCode: 'note_too_generic', canRetry: true }));
    let recommendations = [mine];
    const render = () => view.render(() => Status({
      contentType: type, contentId: 51, uploaderId: 2, recommendations,
      onNoteSaved: response => { recommendations = response.recommendations; }
    }));
    const message = () => find(render(), n => n.props.role === 'status').props.children;
    find(render(), n => n.props.children === 'Edit').props.onClick();
    render();
    await settle();
    assert.equal(byType(render(), 'textarea').props.value, text);
    assert.equal(byType(render(), 'textarea').props['aria-label'], 'Your ' + noun);
    assert.match(message(), new RegExp('in a ' + noun));
    const radio = find(render(), n => n.props.role === 'radio' && n.props['aria-checked']);
    assert.equal(radio.props.children.toLowerCase(), noun);
    radio.props.onClick();
    byType(render(), 'textarea').props.onChange({ target: { value: text + ' It gets so muddy.' } });
    const submission = byType(render(), 'form').props.onSubmit({ preventDefault: noop });
    assert.equal(message(), 'Checking ' + noun + '…');
    save.resolve({ recommendations, noteReward: { status: 'rejected', rejectCode: 'too_short' } });
    await submission;
    assert.match(message(), new RegExp('edit your ' + noun));
    recommendations = [{ ...mine, promotedCommentId: null, promotedCommentDeleted: true }];
    assert.match(message(), /Mention something specific/);
    assert.equal(nodes(render(), n => n.props['data-promoted-comment-link']).length, 0);
    recommendations = [{ ...mine, isNotePrivate: true, privateReason: 'Only me' }];
    assert.match(message(), /Mention something specific/);
    assert.equal(nodes(render(), n => n.props['data-promoted-comment-link']).length, 0);
    view.dispose();
  }
});

test('restored reply feedback preserves review limits, eligibility and confirmed KP', () => {
  for (const [reward, expected] of [
    [{status:'rejected', rejectCode:'note_too_generic', canRetry:false, reason:'Note saved.'}, 'This recommendation has reached its review limit.'],
    [{status:'skipped', rejectCode:'cap_reached'}, 'Reply saved. KP review limit reached for now.'],
    [{status:'skipped', rejectCode:'cap_reached', dailyUsed:0, dailyCap:30}, 'Reply saved. KP review limit reached for now.'],
    [{status:'skipped', rejectCode:'cap_reached', dailyUsed:6, dailyCap:30}, 'Reply saved. KP review limit reached for now.'],
    [{status:'skipped', rejectCode:'cap_reached', dailyUsed:30, dailyCap:30}, 'Reply saved · 30/30 today'],
    [{status:'skipped', canRetry:true, reason:'Your note could not be reviewed.'}, 'Reply saved. Review status is unavailable.'],
    [{status:'rejected', rejectCode:'post_not_worthy'}, 'This recommendation didn’t qualify for KP.'],
    [{status:'awarded', points:100, dailyUsed:1, dailyCap:30}, '✓ +100 KP earned · 1/30 today']
  ]) {
    const view = driver();
    const Status = loadStatus(view);
    const tree = view.render(() => Status({
      contentType: 'comment', contentId: 51, uploaderId: 2,
      recommendations: [{ id: 8, userId: 1, username: 'Me', reason: 'That would help on our campsite.', promotedCommentId: 93 }],
      initialSession: { key: JSON.stringify([1, 'comment', 51, '']), editing: false, reward }
    }));
    assert.equal(find(tree, n => n.props.role === 'status').props.children, expected);
    assert.equal(find(tree, n => n.props['data-promoted-comment-link'] === 93).props.to, '/comments/93');
    view.dispose();
  }
});

test('a capped promoted comment keeps the confirmed balance separate from a review limit', () => {
  const view = driver();
  const Status = loadStatus(view, noop, noop, { userId: 1, karmaPoints: 1350 });
  const tree = view.render(() => Status({
    contentType: 'subject', contentId: 51, uploaderId: 2,
    recommendations: [{ id: 8, userId: 1, username: 'Me', reason: 'That would help on our campsite.', promotedCommentId: 93 }],
    initialSession: {
      key: JSON.stringify([1, 'subject', 51, '']),
      editing: false,
      reward: { status: 'skipped', rejectCode: 'cap_reached', dailyUsed: 0, dailyCap: 30 }
    }
  }));
  const feedback = find(tree, n => n.props.role === 'status');
  assert.equal(renderToStaticMarkup(feedback).replace(/<[^>]*>/g, ''),
    'Comment saved. KP review limit reached for now. · 1,350 KP');
  assert.equal(byType(feedback, 'a').props.to, '/settings');
  view.dispose();
});

test('a late pending save cannot overwrite the award shown for the next target', async () => {
  const view = driver();
  const slow = deferred();
  const Status = loadStatus(view, async ({ contentId }) =>
    contentId === 5 ? slow.promise : { noteReward: { status: 'awarded' } });
  let contentId = 5;
  const render = () => view.render(() => Status({
    contentType: 'subject', contentId, justRecommended: true, uploaderId: 2,
    recommendations: [{ userId: 1, username: 'Me' }]
  }));
  const save = () => {
    byType(render(), 'textarea').props.onChange({ target: { value: 'The scene explains the character’s choice.' } });
    return byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  };
  const first = save();
  contentId = 6;
  await save();
  slow.resolve({ noteReward: { status: 'pending' } });
  await first;
  assert.equal(find(render(), n => n.props.role === 'status').props.children, '✓ +100 KP earned!');
  view.dispose();
});

test('reopening a saved note shows the reward only after confirming a remaining attempt', async () => {
  for (const [reward, expected] of [
    [{ status: 'awarded' }, 'Save'],
    [{ status: 'rejected', rejectCode: 'post_not_worthy' }, 'Save'],
    [{ status: 'rejected', rejectCode: 'note_too_generic', canRetry: false }, 'Save'],
    [{ status: 'rejected', rejectCode: 'note_too_generic', canRetry: true }, 'Save (+100 KP)'],
    [{ status: 'skipped', rejectCode: 'superseded', canRetry: true }, 'Save (+100 KP)'],
    [{ status: 'skipped', canRetry: true }, 'Save (+100 KP)'],
    [{ status: 'skipped', rejectCode: null, canRetry: true }, 'Save (+100 KP)'],
    [{ status: 'skipped', canRetry: false }, 'Save'],
    [{ status: 'skipped' }, 'Save'],
    [{ status: 'skipped', rejectCode: 'cap_reached', canRetry: true }, 'Save'],
    [{ status: 'rejected', canRetry: true }, 'Save']
  ]) {
    const mine = { userId: 1, reason: '' };
    const props = { contentId: 5, contentType: 'pass', rootType: 'mission', uploaderId: 2, recommendations: [mine] };
    const first = driver();
    const Fresh = loadStatus(first, async ({ reason }) => {
      mine.reason = reason;
      return { noteReward: reward };
    });
    const fresh = () => first.render(() => Fresh({ ...props, justRecommended: true }));
    byType(fresh(), 'textarea').props.onChange({ target: { value: 'The diagram explains the final step.' } });
    await byType(fresh(), 'form').props.onSubmit({ preventDefault: noop });
    first.dispose();

    const view = driver();
    const reading = deferred();
    const reads = [];
    const Reopened = loadStatus(view, noop, target => {
      reads.push(target);
      return reading.promise;
    });
    const render = () => view.render(() => Reopened(props));
    find(render(), n => n.props.children === 'Edit note').props.onClick();
    const label = () => find(render(), n => n.props.type === 'submit').props.children;
    assert.equal(label(), 'Save');
    assert.deepEqual(reads, [{ contentId: 5, contentType: 'pass', rootType: 'mission' }]);
    reading.resolve(reward);
    await settle();
    assert.equal(label(), expected);
    view.dispose();
  }
});

test('a status read started on reopen cannot overwrite a newer save', async () => {
  const view = driver();
  const reading = deferred();
  const Status = loadStatus(view, async () => ({ noteReward: { status: 'awarded' } }), () => reading.promise);
  const render = () => view.render(() => Status({
    contentId: 5, contentType: 'subject', uploaderId: 2,
    recommendations: [{ userId: 1, reason: 'The diagram explains the initial step.' }]
  }));
  find(render(), n => n.props.children === 'Edit note').props.onClick();
  byType(render(), 'textarea').props.onChange({ target: { value: 'The diagram also explains the final step.' } });
  await byType(render(), 'form').props.onSubmit({ preventDefault: noop });
  reading.resolve({ status: 'rejected', rejectCode: 'note_too_generic', canRetry: true });
  await settle();
  assert.equal(find(render(), n => n.props.role === 'status').props.children, '✓ +100 KP earned!');
  find(render(), n => n.props.children === 'Edit').props.onClick();
  assert.equal(find(render(), n => n.props.type === 'submit').props.children, 'Save');
  view.dispose();
});

test('reopening the same saved note rechecks eligibility after another tab edits it', async () => {
  const view = driver();
  const secondRead = deferred();
  let reads = 0;
  const Status = loadStatus(view, noop, async () => {
    reads++;
    if (reads === 1) return { status: 'rejected', rejectCode: 'note_too_generic', canRetry: true };
    return secondRead.promise;
  });
  let reason = 'Nice diagram.';
  const render = () => view.render(() => Status({
    contentId: 5, contentType: 'subject', uploaderId: 2, recommendations: [{ userId: 1, reason }]
  }));
  const click = label => find(render(), n => n.props.children === label).props.onClick();
  const saveLabel = () => find(render(), n => n.props.type === 'submit').props.children;
  click('Edit note');
  assert.equal(saveLabel(), 'Save');
  await settle();
  assert.equal(saveLabel(), 'Save (+100 KP)');
  click('Dismiss');
  reason = 'The diagram explains the final step.';
  click('Edit');
  assert.equal(byType(render(), 'textarea').props.value, reason);
  assert.equal(saveLabel(), 'Save');
  assert.equal(reads, 2);
  secondRead.resolve({ status: 'awarded' });
  await settle();
  assert.equal(saveLabel(), 'Save');
  click('Dismiss');
  assert.equal(find(render(), n => n.props.role === 'status').props.children, '✓ +100 KP earned!');
  click('Edit');
  assert.equal(saveLabel(), 'Save');
  assert.equal(reads, 2);
  view.dispose();
});

test('a failed edit of a pending note resumes polling with a fresh deadline', async t => {
  const tick = useTestClock(t);
  for (const settles of [true, false]) {
    const view = driver();
    const save = deferred();
    const poll = deferred();
    let reads = 0;
    const Status = loadStatus(view, () => save.promise, async () => {
      reads++;
      return reads === 1 ? { status: 'pending' } : poll.promise;
    });
    const render = () => view.render(() => Status({
      contentId: 5, contentType: 'subject', uploaderId: 2,
      recommendations: [{ userId: 1, reason: 'The diagram explains the first step.' }]
    }));
    const button = label => find(render(), n => n.props.children === label);
    button('Edit note').props.onClick();
    byType(render(), 'textarea').props.onChange({ target: { value: 'It also explains the final step.' } });
    await settle();
    const saving = byType(render(), 'form').props.onSubmit({ preventDefault: noop });
    render();
    tick(13_000);
    assert.equal(reads, 1);
    save.reject(new Error('Save failed'));
    await saving;
    button('Dismiss').props.onClick();
    assert.equal(button('Edit').props.disabled, true);
    tick(1000);
    assert.equal(reads, 2);
    if (settles) {
      poll.resolve({ status: 'awarded' });
      await settle();
      assert.equal(find(render(), n => n.props.role === 'status').props.children, '✓ +100 KP earned!');
    } else {
      tick(11_999);
      assert.equal(button('Edit').props.disabled, true);
      tick(1);
      assert.match(find(render(), n => n.props.role === 'status').props.children, /status is unavailable/);
    }
    assert.equal(button('Edit').props.disabled, false);
    view.dispose();
  }
});
