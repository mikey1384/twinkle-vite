const {
  test,
  assert,
  compile,
  driver,
  css,
  find,
  settle
} = require('./helpers/chatDialogHarness.cjs');

function mount(granted) {
  const d = driver();
  const claims = [];
  const pageCalls = [];
  let intersection;
  let visibility;
  const page = {
    visibilityState: 'hidden',
    addEventListener(_, cb) {
      visibility = cb;
    },
    removeEventListener() {
      visibility = null;
    }
  };
  const row = (id) => ({ feedId: id, contentId: id });
  const requestHelpers = {
    async claimDailyFeedStack(...params) {
      claims.push(params);
      return { granted };
    },
    async loadDailyFeedStack(kind, dayIndex, offset) {
      pageCalls.push(offset);
      return offset === 0
        ? { items: [row(1), row(2)], nextOffset: 43 }
        : { items: [row(2), row(3)], nextOffset: null };
    }
  };
  let hasNode = false;
  const Panel = compile(
    'src/containers/Home/Stories/DailyFeedStack.tsx',
    {
      react: {
        ...d.hooks,
        useRef: (initial) =>
          d.hooks.useRef(
            initial === null && !hasNode ? ((hasNode = true), {}) : initial
          )
      },
      '@emotion/css': { css },
      '~/contexts': { useAppContext: (select) => select({ requestHelpers }) },
      '~/helpers/homeDailyStacks': compile('src/helpers/homeDailyStacks.ts', {
        './siteDay': compile('src/helpers/siteDay.ts', {})
      })
    },
    {
      document: page,
      IntersectionObserver: class {
        constructor(cb) {
          intersection = cb;
        }
        observe() {}
        disconnect() {}
      }
    }
  ).default;
  const draw = () => {
    const items = [];
    const tree = d.render(() =>
      Panel({
        viewerId: 5,
        stack: { kind: 'reading', dayIndex: 800, count: 5 },
        head: row(5),
        renderItem: (feed) => {
          items.push(feed.feedId);
          return null;
        }
      })
    );
    return { items, tree };
  };
  return {
    draw,
    claims,
    pageCalls,
    intersect() {
      intersection([{ isIntersecting: true, intersectionRatio: 1 }]);
    },
    reveal() {
      page.visibilityState = 'visible';
      visibility();
    },
    dispose: d.dispose
  };
}
test('prefetch and background tabs never consume the display, expansion uses separate opaque page cursors', async () => {
  const s = mount(true);
  s.draw();
  s.intersect();
  assert.equal(s.claims.length, 0);
  s.reveal();
  s.intersect();
  await settle();
  assert.equal(s.claims.length, 1);
  assert.deepEqual(s.claims[0].slice(0, 2), ['reading', 800]);
  const { items, tree } = s.draw();
  assert.deepEqual(items, [5]);
  find(tree, (n) => n.props?.children === 'See all').props.onClick();
  await settle();
  const expanded = s.draw();
  assert.deepEqual(expanded.items, [1, 2]);
  await find(
    expanded.tree,
    (n) => n.props?.children === 'Show more posts'
  ).props.onClick();
  assert.deepEqual(s.draw().items, [1, 2, 3]);
  assert.deepEqual(s.pageCalls, [0, 43]);
  s.dispose();
});
test('an already claimed stack never displays a post or requests its details', async () => {
  const s = mount(false);
  s.draw();
  s.reveal();
  assert.equal(s.claims.length, 0);
  s.intersect();
  await settle();
  assert.equal(s.draw().tree, null);
  assert.deepEqual(s.pageCalls, []);
  s.dispose();
});
