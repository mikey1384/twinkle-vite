import { renderToStaticMarkup } from 'react-dom/server';
import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, driver, React, settle, source, test } = harness;
const noop = () => {};
const context = (myState, requestHelpers = {}, actions = {}) => ({
  useKeyContext: select => select({ myState, helpers: { checkUserChange: () => false } }),
  useAppContext: select => select({ requestHelpers, user: { actions } }),
  useContentContext: select => select({ actions })
});

test('one mounted recommend action asks the server after UTC reset or an immediate refund', async t => {
  const beforeReset = Date.parse('2026-12-07T23:59:58Z');
  t.mock.timers.enable({ apis: ['Date'], now: beforeReset });
  const view = driver();
  const hooks = { ...view.hooks, useCallback: fn => fn, useSyncExternalStore: (_, read) => read() };
  const midnight = beforeReset + 2000;
  let available = 0;
  let writes = 0;
  let reads = 0;
  const status = () => ({
    picksV2: true,
    picks: { picksLeft: available, resetAt: midnight / 1000 + (Date.now() >= midnight ? 86400 : 0) }
  });
  const helpers = {
    loadPicksStatus: async () => { reads++; return status(); },
    recommendContent: async () => {
      writes++;
      if (!available) return { ...status(), noPicksLeft: true };
      available--;
      return { ...status(), recommendations: [{ userId: 19 }] };
    }
  };
  const contexts = context({ userId: 19 }, helpers, { onRecommendContent: noop });
  const deps = { react: hooks, '~/contexts': contexts };
  const store = compile('src/helpers/picksStore.ts', deps);
  const { useRecommendAction } = compile('src/components/ContentActions/useRecommendAction.ts', {
    ...deps, '~/helpers/analytics': { trackEvent: noop }, '~/helpers/picksStore': store
  });
  const render = () => view.render(() => useRecommendAction({
    contentId: 41, contentType: 'subject', uploaderId: 22, recommendations: []
  }));
  render();
  await settle();
  await render().toggleRecommend();
  assert.match(render().notice, /No recommendations left/);
  t.mock.timers.tick(2000);
  available = 1;
  await render().toggleRecommend();
  assert.equal(render().justRecommended, true);
  assert.equal(render().notice, '');
  available = 1; // A refund in another tab, within the cache TTL.
  await render().toggleRecommend();
  assert.equal(writes, 3);
  assert.equal(available, 0);
  assert.equal(reads, 1);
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
  const deps = { react: view.hooks, '@emotion/css': { css }, '~/contexts': context({ userId: 1 }),
    '~/components/Texts/UsernameText': ({ user }) => user.username, '~/components/Icon': noop,
    '~/components/Modals/UserListModal': noop, '~/components/ContentActions': { TactileActionButton: 'button' },
    '~/constants/css': { mobileMaxWidth: '767px' } };
  const Status = compile('src/components/RecommendationStatus.tsx', deps).default;
  const friend = { userId: 2, username: 'Hina', reason: 'Read the ending' };
  const stranger = { userId: 3, username: 'Pat', reason: 'New note', timeStamp: 100 };
  const render = recommendations => renderToStaticMarkup(view.render(() => Status({
    contentId: 5, contentType: 'subject', friendPick: friend, recommendations
  })));
  for (const recommendations of [[], [stranger, { ...friend, timeStamp: 5 }]]) {
    const markup = render(recommendations);
    assert.match(markup, /Recommended by Hina/);
    assert.match(markup, /Read the ending/);
    assert.doesNotMatch(markup, /New note|Add note|Edit note|<input/);
  }
  assert.match(render([stranger, { userId: 1, username: 'Me' }]), /Add note/);
  view.dispose();
});
