import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, driver, find } = harness;
const test = globalThis.test ?? harness.test;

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
