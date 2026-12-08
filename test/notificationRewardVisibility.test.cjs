const {
  assert,
  test,
  compile,
  driver,
  css,
  nodes,
  deferred
} = require('./helpers/chatDialogHarness.cjs');

function fixture() {
  const parent = driver();
  const feeds = driver();
  const pendingNews = deferred();
  const acknowledgements = [];
  let visibilityCallback;
  class VisibilityObserver {
    constructor(callback) { visibilityCallback = callback; }
    observe() {}
    disconnect() { visibilityCallback = undefined; }
  }
  const leaf = () => null;
  const CollectButton = () => null;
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
      onCollectRewards() {},
      onLoadMoreNotifications() {},
      onLoadMoreRewards() {}
    }
  };
  const app = {
    requestHelpers: {
      getCurrentNextDayTimeStamp: async () => 100,
      fetchNotifications: () => pendingNews.promise,
      fetchTodayStats: async () => ({}),
      loadRewards: async throughId => {
        if (!throughId) return noti.state.notiObj[7];
        acknowledgements.push(throughId);
        return { ...noti.state.notiObj[7], unreadRecommendationId: 0 };
      },
      loadMoreNotifications() {},
      loadMoreRewards() {},
      updateUserXP() {},
      collectRewardedCoins() {}
    },
    user: { actions: { onSetUserState() {} } }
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
    '~/components/Button': CollectButton,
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
    '~/constants/siteBrand': { SITE_NAME: 'Twinkle' }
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
    acknowledgements,
    showPanel(visible) { visibilityCallback?.([{ isIntersecting: visible }]); },
    setXP(xp) {
      key.myState.twinkleXP = xp;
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

test('pending rewards remain visible but wait for a canonical XP balance', () => {
  const f = fixture();
  try {
    f.render();
    f.setRewards(5);
    f.setXP(undefined);
    const loading = f.render();
    assert.match(f.rewardsTab(loading.panel).props.className, /super-alert/);
    assert.equal(f.collectButtons(loading.contents).length, 1);
    assert.equal(f.collectButtons(loading.contents)[0].props.loading, true);
    f.setXP(7269788);
    assert.equal(f.collectButtons(f.render().contents)[0].props.loading, false);
  } finally {
    f.dispose();
  }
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
    '~/theme/resolveColor': { resolveColorValue: () => 'blue' },
    '~/constants/css': { Color: {} }, '~/constants/siteBrand': {SITE_NAME:'Twinkle'},
    '~/helpers/stringHelpers': { truncateText: ({text}) => text }
  }).default;
  const Item = compile('src/components/Notification/MainFeeds/RewardItem/index.tsx', {
    react: React, '@emotion/css': { css }, '~/components/ContentLink': ContentLink,
    '~/helpers/timeStampHelpers': { timeSince: () => 'today' }, '../../Styles': {},
    './RewardText': RewardText, '~/components/Icon': () => null,
    '~/helpers/profileGalleryPicture': compile('src/helpers/profileGalleryPicture.ts', {
      '~/constants/defaultValues': { cloudFrontURL: 'https://cdn.example' }
    }),
    '~/constants/css': { Color: { darkerGray: () => '#333' } },
    '~/helpers/stringHelpers': { truncateText: ({ text }) => text },
    '../../notificationLabels': compile('src/components/Notification/notificationLabels.ts', {})
  }).default;
  const reward = { id: 'recommendation:7', source: 'recommendation', rewarderUsername: 'Hina',
    contentType: 'comment', contentId: 42, targetTitle: 'A piano tip', unread: 1, reason: 'Try the slower tempo.' };
  const render = () => renderToStaticMarkup(React.createElement(Item, { reward }));
  assert.match(render(), /href="\/users\/Hina"/);
  assert.match(render(), /href="\/comments\/42"/);
  assert.match(render(), /A piano tip/);
  assert.match(render(), /Try the slower tempo/);
  assert.match(render(), /New · /);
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
