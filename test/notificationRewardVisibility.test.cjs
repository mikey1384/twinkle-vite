const {
  assert,
  test,
  compile,
  driver,
  css,
  nodes,
  deferred
} = require('./helpers/chatDialogHarness.cjs');
const { UsernameText } = require('./helpers/usernameText.cjs');

const authTokenIdentity = compile('src/helpers/authTokenIdentity.ts', {});
const rewardRoyalties = compile('src/helpers/rewardRoyalties.ts', {});
const recommendationAuthorResponses = compile('src/helpers/recommendationAuthorResponses.ts', {});
const jwt = (payload) =>
  `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.sig`;

function fixture() {
  const parent = driver();
  const feeds = driver();
  const pendingNews = deferred();
  const acknowledgements = [];
  const userStateUpdates = [];
  const collectCalls = [];
  const collectDispatches = [];
  const rewardLoadCalls = [];
  const loadMoreCalls = [];
  const loadMoreDispatches = [];
  let rewardLoads = 0;
  let collectReceipt = null;
  let collectFailure = null;
  let visibilityCallback;
  class VisibilityObserver {
    constructor(callback) { visibilityCallback = callback; }
    observe() {}
    disconnect() { visibilityCallback = undefined; }
  }
  const leaf = () => null;
  const CollectButton = () => null;
  const RevealModal = () => null;
  const RewardItem = () => null;
  const MyRank = () => null;
  const key = { helpers: { checkUserChange: id => id !== key.myState.userId }, myState: { userId: 7, twinkleXP: 7269788, twinkleCoins: 100 } };
  const noti = {
    state: {
      notiObj: { 7: { notifications: [], rewards: [] } },
      notificationsLoaded: true,
      numNewNotis: 0,
      myAllTimeRank: 104,
      todayStats: { nextDayTimeStamp: 100 }
    },
    actions: {
      onLoadNotifications() {},
      onUpdateTodayStats() {},
      onHydrateTodayStats() {},
      onLoadRewards(data) { Object.assign(noti.state.notiObj[7], data); },
      onSetDailyRewardModalShown() {},
      onSetRewardsTimeoutExecuted() {},
      onSetDailyBonusModalShown() {},
      onCollectRewards(payload) { collectDispatches.push(payload); },
      onLoadMoreNotifications() {},
      onLoadMoreRewards(payload) { loadMoreDispatches.push(payload); }
    }
  };
  const app = {
    requestHelpers: {
      getCurrentNextDayTimeStamp: async () => 100,
      fetchNotifications: () => pendingNews.promise,
      fetchTodayStats: async () => ({}),
      loadRewards: async (options = {}) => {
        rewardLoads++;
        rewardLoadCalls.push(options);
        const { viewedThroughId } = options;
        if (!viewedThroughId) return noti.state.notiObj[7];
        acknowledgements.push(viewedThroughId);
        return { ...noti.state.notiObj[7], unreadRecommendationId: 0 };
      },
      loadMoreNotifications() {},
      loadMoreRewards: async (...args) => {
        loadMoreCalls.push(args);
        return { rewards: [], loadMore: false };
      },
      collectRewards: async (options) => {
        collectCalls.push(options);
        if (collectFailure) throw collectFailure;
        return collectReceipt;
      }
    },
    user: { actions: { onSetUserState(update) { userStateUpdates.push(update); } } }
  };
  const contexts = {
    useAppContext: (select) => select(app),
    useKeyContext: (select) => select(key),
    useNotiContext: (select) => select(noti),
    useViewContext: (select) => select({ state: { pageVisible: true } })
  };
  const MainFeeds = compile('src/components/Notification/MainFeeds/index.tsx', {
    react: feeds.hooks,
    '~/contexts': contexts,
    '@emotion/css': { css },
    '~/components/Banner': leaf,
    './RewardsVault/CollectCard': CollectButton,
    './RewardsVault/RevealModal': RevealModal,
    '~/components/Buttons/LoadMoreButton': leaf,
    './Rankings': leaf,
    './NotiItem': leaf,
    './SectionHeader': leaf,
    './RewardItem': RewardItem,
    '~/components/MyRank': MyRank,
    '~/components/ErrorBoundary': leaf,
    '~/theme/ScopedTheme': leaf,
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/theme/card': { themedCardBase: '' },
    '~/theme/hooks/useThemedCardVars': {
      useThemedCardVars: () => ({ cardVars: {}, themeName: 'default' })
    },
    '~/constants/defaultValues': { REWARD_VALUE: 200 },
    '~/helpers/stringHelpers': { addCommasToNumber: String },
    '~/theme/hooks/useRoleColor': {
      useRoleColor: () => ({ colorKey: 'green' })
    },
    '~/helpers/hooks/useEnsureRankingsLoaded': () => ({ loading: false }),
    '~/constants/siteBrand': { SITE_NAME: 'Twinkle' },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/recommendationAuthorResponses': compile('src/helpers/recommendationAuthorResponses.ts', {})
  }).default;
  const Notification = compile(
    'src/components/Notification/index.tsx',
    {
      react: parent.hooks,
      '~/contexts': contexts,
      './MainFeeds': MainFeeds,
      './TodayStats': leaf,
      '~/components/ErrorBoundary': leaf,
      '~/components/FilterBar': leaf,
      '~/components/Loading': leaf,
      './Styles': { container: '', notiFilterBar: '' },
      '~/constants/state': {
        scrollPositions: {},
        isRewardCollected: { current: false }
      },
      '~/helpers/authTokenIdentity': authTokenIdentity,
      '~/helpers/rewardRoyalties': rewardRoyalties,
      '~/helpers': {
        isMobile: () => true,
        toValidNextDayTimeStamp: Number,
        buildTodayStatsFromResponse: (value) => value,
        buildTodayStatsForNextDay: () => ({})
      }
    },
    { navigator: {}, IntersectionObserver: VisibilityObserver, setTimeout: () => 1, clearTimeout() {} }
  ).default;

  function render() {
    const panel = parent.render(() => Notification({ location: 'home' }));
    const container = nodes(panel, node => node.type === 'div' && node.props.ref)[0];
    if (container) container.props.ref.current = {};
    const feed = nodes(panel, (node) => node.type === MainFeeds)[0];
    return { panel, feed, contents: feeds.render(() => MainFeeds(feed.props)) };
  }

  return {
    render,
    renderFeeds(overrides) {
      const { feed } = render();
      return feeds.render(() => MainFeeds({ ...feed.props, ...overrides }));
    },
    acknowledgements,
    showPanel(visible) { visibilityCallback?.([{ isIntersecting: visible }]); },
    setXP(xp) {
      key.myState.twinkleXP = xp;
    },
    setReceipt(receipt) { collectReceipt = receipt; },
    setCollectFailure(error) { collectFailure = error; },
    get collectCalls() { return collectCalls.length; },
    collectCallArgs: collectCalls,
    collectDispatches,
    rewardLoadCalls,
    loadMoreCalls,
    loadMoreDispatches,
    setRewardsOrder(order, loadMoreRewards = true) {
      Object.assign(noti.state.notiObj[7], { rewardsRequestOrder: order, loadMoreRewards });
    },
    get rewardLoads() { return rewardLoads; },
    userStateUpdates,
    setVault(xp, count) {
      Object.assign(noti.state.notiObj[7], { unclaimedVaultXP: xp, unclaimedVaultCount: count });
    },
    setRewards(twinkles, coins = 0, unreadRecommendationId = 0) {
      // Another mounted panel/socket has finished loading canonical rewards
      // while this mobile panel's News request is still pending.
      noti.state.notiObj[7] = {
        ...noti.state.notiObj[7],
        unreadRecommendationId,
        totalRewardedTwinkles: twinkles,
        totalRewardedTwinkleCoins: coins,
        rewards: [{ id: 1, timeStamp: 1791450000, rewardAmount: 2 }]
      };
    },
    rewardsTab(panel) {
      return nodes(panel, (node) => node.type === 'nav' && [].concat(node.props.children).includes('Rewards'))[0];
    },
    collectButtons: (contents) => nodes(contents, (node) => node.type === CollectButton),
    reveals: (contents) => nodes(contents, (node) => node.type === RevealModal),
    rewardItems: (contents) => nodes(contents, (node) => node.type === RewardItem),
    ranks: (contents) => nodes(contents, (node) => node.type === MyRank),
    dispose() {
      parent.dispose();
      feeds.dispose();
    }
  };
}

for (const [label, twinkles, coins] of [['Twinkles', 5, 0], ['Coins', 0, 300]]) {
  test(`a glowing Rewards tab exposes collectible ${label} while News is still loading`, () => {
    const f = fixture();
    try {
      f.render();
      f.setRewards(twinkles, coins);
      const { panel, feed, contents } = f.render();
      assert.equal(feed.props.loadingNotifications, true);
      assert.equal(feed.props.activeTab, 'reward');
      assert.match(f.rewardsTab(panel).props.className, /super-alert/);
      assert.equal(f.rewardItems(contents).length, 1);
      assert.equal(f.ranks(contents).length, 1);
      assert.equal(f.collectButtons(contents).length, 1);
    } finally {
      f.dispose();
    }
  });
}

test('vault XP alone lights Rewards and shows the server totals on the Collect card', () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(0);
    f.setVault(100000, 2);
    f.setXP(undefined);
    const { panel, contents } = f.render();
    assert.match(f.rewardsTab(panel).props.className, /super-alert/);
    const [card] = f.collectButtons(contents);
    assert.equal(card.props.unclaimedVaultXP, 100000);
    assert.equal(card.props.unclaimedVaultCount, 2);
    assert.equal(card.props.twinkleXPValue, 200);
    // the server owns every balance, so collecting never waits on client XP
    assert.equal(card.props.collecting, false);
  } finally {
    f.dispose();
  }
});

test('collecting applies the canonical receipt, refetches totals and opens the reveal', async () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(1, 0);
    f.setVault(50000, 1);
    const receipt = {
      xp: 7319988, previousXP: 7269788, xpCollected: 50200, rank: 99,
      coins: 100, coinsCollected: 0, legacyTwinklesCollected: 1,
      totalCollectedCount: 1,
      collectedItems: [{ id: 3, sourceType: 'peer_recommendation', xpAmount: 50000 }]
    };
    f.setReceipt({ ...receipt, requestOrder: 12 });
    const loadsBefore = f.rewardLoads;
    await f.collectButtons(f.render().contents)[0].props.onCollect();
    await Promise.resolve();
    assert.equal(f.collectCalls, 1);
    // the claim is bound to the account this panel shows
    assert.deepEqual(f.collectCallArgs, [{ userId: 7 }]);
    assert.deepEqual(f.userStateUpdates.at(-1), {
      userId: 7,
      newState: { twinkleXP: 7319988, rank: 99, twinkleCoins: 100 }
    });
    // the receipt joins the ordered rewards snapshots instead of zeroing
    // totals unconditionally
    assert.deepEqual(f.collectDispatches, [{ userId: 7, requestOrder: 12 }]);
    assert.ok(f.rewardLoads > loadsBefore);
    assert.deepEqual(f.rewardLoadCalls.at(-1), { userId: 7 });
    const [reveal] = f.reveals(f.render().contents);
    assert.deepEqual(reveal.props.receipt, receipt);
    reveal.props.onHide();
    assert.equal(f.reveals(f.render().contents).length, 0);
  } finally {
    f.dispose();
  }
});

test('an empty repeated collect applies balances without an empty reveal', async () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(0);
    f.setVault(15000, 1);
    f.setReceipt({
      xp: 7269788, previousXP: 7269788, xpCollected: 0, rank: 104, coins: 100,
      coinsCollected: 0, legacyTwinklesCollected: 0, totalCollectedCount: 0, collectedItems: []
    });
    await f.collectButtons(f.render().contents)[0].props.onCollect();
    assert.equal(f.userStateUpdates.at(-1).newState.twinkleXP, 7269788);
    assert.equal(f.reveals(f.render().contents).length, 0);
  } finally {
    f.dispose();
  }
});

test('a claim stopped by an account switch shows no error, receipt or refresh', async () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(0);
    f.setVault(50000, 1);
    f.setCollectFailure(authTokenIdentity.createAccountChangedError());
    const loadsBefore = f.rewardLoads;
    await f.collectButtons(f.render().contents)[0].props.onCollect();
    await Promise.resolve();
    const { contents } = f.render();
    assert.equal(f.collectButtons(contents)[0].props.error, '');
    assert.equal(f.collectButtons(contents)[0].props.collecting, false);
    assert.equal(f.reveals(contents).length, 0);
    assert.deepEqual(f.userStateUpdates, []);
    assert.deepEqual(f.collectDispatches, []);
    assert.equal(f.rewardLoads, loadsBefore);

    // an ordinary failure still offers a retry and refreshes the totals
    f.setCollectFailure({ status: 500, message: 'boom' });
    await f.collectButtons(f.render().contents)[0].props.onCollect();
    await Promise.resolve();
    assert.match(f.collectButtons(f.render().contents)[0].props.error, /try again/);
    assert.ok(f.rewardLoads > loadsBefore);
  } finally {
    f.dispose();
  }
});

test('a second rewards page carries the first-page snapshot it extends', async () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(0);
    f.setRewardsOrder(9);
    const contents = f.renderFeeds({
      activeTab: 'reward',
      loadingNotifications: false,
      loadMoreRewardsButton: true
    });
    const [loadMore] = nodes(contents, (node) => typeof node.props?.onClick === 'function' && node.props.filled && node.props.stretch);
    await loadMore.props.onClick();
    assert.deepEqual(f.loadMoreCalls, [[1, 1791450000, { userId: 7 }]]);
    assert.deepEqual(f.loadMoreDispatches, [{
      data: { rewards: [], loadMore: false },
      userId: 7,
      afterId: 1,
      snapshotOrder: 9
    }]);
  } finally {
    f.dispose();
  }
});

function requestFixture({ token = jwt({ sub: 7 }), responses = {} } = {}) {
  const sent = [];
  const storage = { token };
  const pending = [];
  const respond = (method) => (url, ...rest) => {
    const config = method === 'post' ? rest[1] : rest[0];
    sent.push({ method, url, body: method === 'post' ? rest[0] : undefined, config });
    const key = `${method} ${url.replace('https://api.test', '')}`;
    const response = responses[key];
    if (typeof response === 'function') return response();
    if (response && response.then) return response;
    return Promise.resolve({ data: response });
  };
  const helpers = compile('src/contexts/requestHelpers/notification.ts', {
    './axiosInstance': { get: respond('get'), post: respond('post'), put: respond('put') },
    axios: { get: respond('get') },
    '~/constants/URL': 'https://api.test',
    '~/helpers/analytics': { trackCoinSpend() {} },
    '~/types': {},
    '~/constants/defaultValues': { clientVersion: '2.7.63' },
    '~/helpers/clientUpdate': { buildClientVersionCheckUrl: () => '' },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    '~/helpers/rewardRoyalties': rewardRoyalties,
    '~/helpers/recommendationAuthorResponses': recommendationAuthorResponses,
    '~/types/rewardsVault': {}
  }).default({
    auth: () => ({ headers: { authorization: storage.token } }),
    handleError: (error) => Promise.reject(error)
  });
  return { helpers, sent, storage, pending };
}

const fullReceipt = {
  xp: 1000, previousXP: 900, xpCollected: 100, rank: 4, coins: 50,
  coinsCollected: 0, legacyTwinklesCollected: 0, totalCollectedCount: 1,
  collectedItems: []
};

test("collect never sends another account's credential", async () => {
  const { helpers, sent } = requestFixture({
    token: jwt({ sub: 8 }),
    responses: { 'post /notification/rewards/collect': fullReceipt }
  });
  await assert.rejects(helpers.collectRewards({ userId: 7 }), (error) =>
    authTokenIdentity.isAccountChangedError(error)
  );
  await assert.rejects(helpers.loadRewards({ userId: 7 }), (error) =>
    authTokenIdentity.isAccountChangedError(error)
  );
  await assert.rejects(helpers.fetchNotifications({ userId: 7 }), (error) =>
    authTokenIdentity.isAccountChangedError(error)
  );
  assert.deepEqual(sent, []);
});

test('collect authenticates with the bound credential and drops a receipt if it changed', async () => {
  let release;
  const { helpers, sent, storage } = requestFixture({
    responses: {
      'post /notification/rewards/collect': () =>
        new Promise((resolve) => { release = () => resolve({ data: fullReceipt }); })
    }
  });
  const bound = storage.token;
  const claim = helpers.collectRewards({ userId: 7 });
  // another tab signs in as account 8 while the claim is in flight
  storage.token = jwt({ sub: 8 });
  release();
  await assert.rejects(claim, (error) => authTokenIdentity.isAccountChangedError(error));
  assert.equal(sent.length, 1);
  assert.equal(sent[0].config.headers.authorization, bound);
});

test('collect returns a complete receipt placed in the rewards snapshot order', async () => {
  const { helpers } = requestFixture({
    responses: {
      'get /notification/rewards?includeRoyalties=1': { rewards: [], unclaimedVaultXP: 0, unclaimedVaultCount: 0 },
      'post /notification/rewards/collect': { ...fullReceipt, xp: '1000' }
    }
  });
  const before = await helpers.loadRewards({ userId: 7 });
  const receipt = await helpers.collectRewards({ userId: 7 });
  const after = await helpers.loadRewards({ userId: 7 });
  assert.equal(receipt.xp, 1000);
  assert.ok(receipt.requestOrder > before.requestOrder);
  assert.ok(after.requestOrder > receipt.requestOrder);
});

for (const [label, body] of [
  ['only xp', { xp: 1000 }],
  ['a null xp', { ...fullReceipt, xp: null }],
  ['a missing rank', { ...fullReceipt, rank: undefined }],
  ['a blank coin balance', { ...fullReceipt, coins: '' }],
  ['no collected items', { ...fullReceipt, collectedItems: undefined }]
]) {
  test(`collect rejects a receipt with ${label}`, async () => {
    const { helpers } = requestFixture({
      responses: { 'post /notification/rewards/collect': body }
    });
    await assert.rejects(helpers.collectRewards({ userId: 7 }), /collect rewards response/i);
  });
}

test('every rewards snapshot is a fresh read, never a joined in-flight GET', async () => {
  const { helpers, sent } = requestFixture({
    responses: { 'get /notification/rewards?includeRoyalties=1': { rewards: [] } }
  });
  await helpers.loadRewards({ userId: 7, viewedThroughId: 3 });
  await helpers.loadRewards();
  const reads = sent.filter((call) => call.url.endsWith('/notification/rewards?includeRoyalties=1'));
  assert.equal(reads.length, 2);
  for (const read of reads) assert.equal(read.config.meta.collapseKey, null);
  assert.deepEqual(sent[0].body, { throughId: 3 });
});

test('a reveal link opened in a new tab keeps the one-time reveal open', () => {
  const { React } = require('./helpers/chatDialogHarness.cjs');
  const RouterLink = () => null;
  const hooks = { ...React, useMemo: (fn) => fn(), useState: (v) => [typeof v === 'function' ? v() : v, () => {}], useEffect() {} };
  const RevealModal = compile('src/components/Notification/MainFeeds/RewardsVault/RevealModal.tsx', {
    react: hooks,
    '@emotion/css': { css, keyframes: () => 'kf' },
    '~/components/Modal': ({ children }) => children,
    '~/components/Button': () => null,
    '~/components/Icon': () => null,
    'react-router-dom': { Link: RouterLink },
    '~/components/ProfilePic': () => null,
    '~/components/Texts/UsernameText': UsernameText,
    '~/components/ClampedText': () => null,
    '~/components/SubjectPrestigeBadge': () => null,
    '~/components/RecommendationResponse': () => null,
    '~/helpers/stringHelpers': { addCommasToNumber: String },
    '../../notificationLabels': { getNotificationContentTypeLabel: () => 'subject' },
    '~/types/rewardsVault': {}
  }, { window: { matchMedia: () => ({ matches: true }) } }).default;
  let hidden = 0;
  const tree = RevealModal({
    receipt: { ...fullReceipt, collectedItems: [{
      id: 3, sourceType: 'original_subject', xpAmount: 10000, contentType: 'subject',
      contentId: 5, contentTitle: 'Tides', contentPath: '/subjects/5',
      recommender: null, noteText: null, allRecommendationNotes: [], sparkLevel: null,
      reason: null, createdAt: 1
    }] },
    onHide: () => hidden++
  });
  const [item] = nodes(tree, (node) => node.type?.name === 'RevealItem');
  const [link] = nodes(item.type(item.props), (node) => node.type === RouterLink);
  assert.equal(link.props.to, '/subjects/5');
  const click = (extra) => link.props.onClick({
    button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false,
    defaultPrevented: false, ...extra
  });
  click({ metaKey: true });
  click({ ctrlKey: true });
  click({ shiftKey: true });
  click({ button: 1 });
  assert.equal(hidden, 0);
  click({});
  assert.equal(hidden, 1);
});

test('switching News and Rewards repeatedly does not hide uncollected rewards', () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(5);
    for (let i = 0; i < 3; i++) {
      const newsTab = nodes(f.render().panel, (node) => node.type === 'nav' && node.props.children === 'News')[0];
      newsTab.props.onClick();
      const news = f.render();
      assert.equal(f.collectButtons(news.contents).length, 0);
      f.rewardsTab(news.panel).props.onClick();
      const rewards = f.render();
      assert.equal(rewards.feed.props.loadingNotifications, true);
      assert.equal(f.collectButtons(rewards.contents).length, 1);
    }
  } finally {
    f.dispose();
  }
});

test('reward history with no uncollected rewards neither glows nor offers collection', () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(0);
    const first = f.render();
    f.rewardsTab(first.panel).props.onClick();
    const { panel, contents } = f.render();
    assert.doesNotMatch(f.rewardsTab(panel).props.className, /super-alert/);
    assert.equal(f.collectButtons(contents).length, 0);
    assert.equal(f.rewardItems(contents).length, 1);
  } finally {
    f.dispose();
  }
});


test('an unread peer pick lights Rewards independently of News and collection', async () => {
  const f = fixture();
  try {
    f.setRewards(0, 0, 17);
    const { panel } = f.render();
    assert.match(f.rewardsTab(panel).props.className, /super-alert/);
    const news = nodes(panel, node => node.type === 'nav' && node.props.children === 'News')[0];
    assert.doesNotMatch(news.props.className, /alert/);
    f.rewardsTab(panel).props.onClick();
    assert.equal(f.collectButtons(f.render().contents).length, 0);
    f.showPanel(false);
    assert.deepEqual(f.acknowledgements, []);
    f.showPanel(true);
    await Promise.resolve();
    assert.deepEqual(f.acknowledgements, [17]);
    assert.doesNotMatch(f.rewardsTab(f.render().panel).props.className, /super-alert/);
  } finally {
    f.dispose();
  }
});

test('peer Rewards render the recommender, linked target, note and unread label', () => {
  const { React } = require('./helpers/chatDialogHarness.cjs');
  const { renderToStaticMarkup } = require('react-dom/server');
  const ContentLink = compile('src/components/ContentLink.tsx', {
    react: React, 'react-router-dom': { Link: ({ to, children }) => React.createElement('a', { href: to }, children) },
    '~/constants/css': {}, '~/helpers/stringHelpers': { removeLineBreaks: s => s },
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ color: 'blue' }) },
    '~/helpers/buildRelationshipHelpers': {}
  }).default;
  const labels = compile('src/components/Notification/notificationLabels.ts', {});
  const RewardText = compile('src/components/Notification/MainFeeds/RewardItem/RewardText.tsx', {
    react: React, '~/components/ContentLink': ContentLink, '../../notificationLabels': labels,
    '~/components/Texts/UsernameText': UsernameText,
    '~/theme/resolveColor': { resolveColorValue: () => 'blue' },
    '~/constants/css': { Color: {} }, '~/constants/siteBrand': {SITE_NAME:'Twinkle'},
    '~/helpers/stringHelpers': { truncateText: ({text}) => text }
  }).default;
  const Item = compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: React, '@emotion/css': { css }, '~/components/ContentLink': ContentLink,
    '~/helpers/timeStampHelpers': { timeSince: () => 'today' }, '../../Styles': {},
    './RewardText': RewardText, '~/components/Icon': () => null,
    '~/components/Texts/UsernameText': UsernameText,
    './RewardRecommendationResponse': () => null,
    '~/components/SubjectPrestigeBadge': ({ level }) => React.createElement('span', null, `Spark Lv.${level}`),
    '~/helpers/profileGalleryPicture': compile('src/helpers/profileGalleryPicture.ts', {
      '~/constants/defaultValues': { cloudFrontURL: 'https://cdn.example' }
    }),
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { truncateText: ({ text }) => text },
    '../../notificationLabels': compile('src/components/Notification/notificationLabels.ts', {}),
    'react-router-dom': { Link: ({ to, children, ...rest }) => React.createElement('a', { href: to, ...rest }, children) },
    '~/helpers/rewardRoyalties': rewardRoyalties
  }).default;
  const reward = { id: 'recommendation:7', source: 'recommendation', rewarderUsername: 'Hina',
    contentType: 'comment', contentId: 42, targetTitle: 'A piano tip', unread: 1, reason: 'Try the slower tempo.' };
  const render = () => renderToStaticMarkup(React.createElement(Item, { reward }));
  assert.match(render(), /href="\/users\/Hina"/);
  assert.match(render(), /href="\/comments\/42"/);
  assert.match(render(), /A piano tip/);
  assert.match(render(), /Try the slower tempo/);
  assert.match(render(), /New · /);
  assert.doesNotMatch(render(), /Ready to collect/);
  reward.isPendingVault = true;
  assert.match(render(), /Ready to collect/);
  reward.isPendingVault = false;
  Object.assign(reward, {contentType: 'picture', pictureSrc: '/profile/garden.jpg', targetTitle: 'The school garden'});
  assert.match(render(), /href="\/pictures\/42"/);
  assert.match(render(), /picture “The school garden”/);
  assert.match(render(), /src="https:\/\/cdn\.example\/profile\/garden\.jpg"/);
  reward.unread = 0;
  reward.reason = null;
  assert.doesNotMatch(render(), /New · |<q/);
  Object.assign(reward, { contentType: 'xpChange', targetTitle: 'dailyBonus' });
  assert.doesNotMatch(render(), /dailyBonus/);
  assert.match(render(), /daily goal completion/);
  Object.assign(reward, {source: null, rewardType: 'Twinkle', rewardAmount: 1, rewarderId: 7, contentType: 'comment', targetObj: {content: 'A piano tip'}, rewardComment: ''});
  assert.match(render(), /href="\/users\/Hina"/);
  assert.match(render(), /“A piano tip”/);
  assert.match(render(), /<small>today<\/small>/);

});
