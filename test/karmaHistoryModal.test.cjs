const {
  assert,
  test,
  compile,
  driver,
  css,
  nodes,
  find,
  deferred,
  settle
} = require('./helpers/chatDialogHarness.cjs');

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node === 'object') return textOf(node.props?.children);
  return '';
}

function addCommas(num) {
  return Number(num).toLocaleString('en-US');
}

function createHooksWithCallback(drv) {
  return {
    ...drv.hooks,
    useCallback: (fn) => fn
  };
}

function createMockEvent() {
  let stopped = false;
  return {
    stopPropagation() {
      stopped = true;
    },
    get stopped() {
      return stopped;
    }
  };
}

test('TodayStats +KP pill opens KarmaHistoryModal instead of linking directly to /settings', async () => {
  const drv = driver();
  const leaf = () => null;
  const KarmaHistoryModalStub = () => null;
  const ErrorBoundary = () => null;

  const todayStats = {
    loaded: true,
    xpEarned: 350,
    coinsEarned: 12,
    kpGainedToday: 125,
    achievedDailyGoals: ['W'],
    aiUsagePolicy: null,
    showXPRankings: false
  };

  const TodayStats = compile(
    'src/components/Notification/TodayStats/index.tsx',
    {
      react: createHooksWithCallback(drv),
      '~/components/ErrorBoundary': ErrorBoundary,
      '@emotion/css': {
        css,
        cx: (...args) => args.filter(Boolean).join(' ')
      },
      '~/constants/css': {
        Color: {
          logoGreen: () => '#22c55e',
          gold: () => '#f59e0b',
          orange: () => '#f97316'
        }
      },
      '~/contexts': {
        useNotiContext: (sel) =>
          sel({
            state: { todayStats },
            actions: { onUpdateTodayStats: () => {} }
          }),
        useAppContext: (sel) =>
          sel({
            requestHelpers: {
              loadTodayRankings: async () => ({ myTodayRank: null })
            }
          }),
        useKeyContext: (sel) =>
          sel({
            myState: {
              userId: 42,
              communityFunds: 0,
              communityFundsLoaded: true
            }
          })
      },
      '~/helpers/aiEnergy': {
        isCommunityFundRechargeAvailable: () => false
      },
      './todayAmounts': {
        formatTodayAmount: (v) => ({ text: `+${addCommas(v)}`, exact: null })
      },
      '~/helpers/websiteAgentScreenState': {
        useAgentScreenState: () => {}
      },
      './DailyGoals': leaf,
      './AchievementProgress': leaf,
      './TodayXPRankings': leaf,
      './LiveNow': Object.assign(leaf, {
        useHeldWhileInteracting: (apps) => ({
          displayed: apps,
          handlers: {}
        }),
        useLiveNowApps: () => []
      }),
      './WaitingOn': leaf,
      './MyClassesRow': leaf,
      '~/components/Button': leaf,
      '~/components/Icon': leaf,
      '~/components/Loading': leaf,
      '~/components/AiEnergyCard': leaf,
      '~/theme/card': { themedCardBase: '' },
      '~/theme/hooks/useThemedCardVars': {
        useThemedCardVars: () => ({ cardVars: {} })
      },
      '~/theme/hooks/useRoleColor': {
        useRoleColor: () => ({
          getColor: () => '#3b82f6',
          colorKey: 'logoBlue',
          themeName: 'logoBlue'
        })
      },
      '~/components/AiEnergyDashboardModal': leaf,
      '~/components/AiEnergyDashboardModal/helpers': {
        FULL_RECHARGE_COST: 1000
      },
      './KarmaHistoryModal': KarmaHistoryModalStub
    }
  ).default;

  const renderCard = () =>
    drv.render(() =>
      TodayStats({
        isDailyRewardChecked: false,
        isDailyBonusButtonShown: false,
        myAchievementsObj: {},
        onSetMyAchievementsObj: () => {}
      })
    );

  let tree = renderCard();
  assert.equal(
    nodes(tree, (n) => n.type === KarmaHistoryModalStub).length,
    0
  );

  const kpBtn = find(
    tree,
    (n) =>
      n.type === 'button' && n.props?.title === 'View Karma award history'
  );
  assert.match(textOf(kpBtn), /\+125\s*KP/);

  const ev = createMockEvent();
  kpBtn.props.onClick(ev);
  assert.equal(ev.stopped, true);

  tree = renderCard();
  const modal = find(tree, (n) => n.type === KarmaHistoryModalStub);
  assert.equal(modal.props.initialKpGainedToday, 125);

  modal.props.onHide();
  tree = renderCard();
  assert.equal(
    nodes(tree, (n) => n.type === KarmaHistoryModalStub).length,
    0
  );
  drv.dispose();
});

function createModalFixture({
  responses = [],
  failFirst = false,
  initialUserId = 42
} = {}) {
  const drv = driver();
  const loadCalls = [];
  const navigations = [];
  const userStateUpdates = [];
  const todayStatsUpdates = [];
  let hideCalls = 0;
  let attempts = 0;
  let currentUserId = initialUserId;
  const queue = [...responses];

  const Modal = () => null;
  const LegacyModalLayout = () => null;
  const Button = () => null;
  const Loading = () => null;
  const Link = () => null;

  const mod = compile(
    'src/components/Notification/TodayStats/KarmaHistoryModal.tsx',
    {
      react: createHooksWithCallback(drv),
      'react-router-dom': {
        Link,
        useNavigate: () => (to) => navigations.push(to)
      },
      moment: {
        unix: (ts) => ({
          format: () => `ts:${ts}`
        })
      },
      '@emotion/css': { css },
      '~/components/Modal': Modal,
      '~/components/Modal/LegacyModalLayout': LegacyModalLayout,
      '~/components/Button': Button,
      '~/components/Loading': Loading,
      '~/constants/css': {
        Color: { logoBlue: () => '#3b82f6' },
        mobileMaxWidth: '767px'
      },
      '~/helpers/stringHelpers': {
        addCommasToNumber: addCommas
      },
      '~/contexts': {
        useAppContext: (sel) =>
          sel({
            requestHelpers: {
              loadKarmaHistory: async (params) => {
                loadCalls.push(params || {});
                attempts += 1;
                if (failFirst && attempts === 1) {
                  throw new Error('network down');
                }
                const next = queue.shift();
                return typeof next === 'function' ? next(params) : next;
              }
            },
            user: {
              actions: {
                onSetUserState: (update) => userStateUpdates.push(update)
              }
            }
          }),
        useKeyContext: (sel) =>
          sel({
            myState: { userId: currentUserId, karmaPoints: 900 }
          }),
        useNotiContext: (sel) =>
          sel({
            actions: {
              onUpdateTodayStats: (update) => todayStatsUpdates.push(update)
            }
          })
      },
      '~/theme/hooks/useRoleColor': {
        useRoleColor: () => ({ colorKey: 'logoBlue' })
      }
    }
  );

  const KarmaHistoryModal = mod.default;
  const render = () =>
    drv.render(() =>
      KarmaHistoryModal({
        initialKpGainedToday: 110,
        onHide: () => {
          hideCalls += 1;
        }
      })
    );

  return {
    drv,
    mod,
    Modal,
    Button,
    Loading,
    Link,
    render,
    setUserId(nextId) {
      currentUserId = nextId;
    },
    loadCalls,
    navigations,
    userStateUpdates,
    todayStatsUpdates,
    get hideCalls() {
      return hideCalls;
    }
  };
}

test('KarmaHistoryModal groups Today vs Earlier, paginates with Show more, and navigates to target or Karma Store', async () => {
  const todayStartTs = 1797552000;
  const page1Deferred = deferred();
  const page2Deferred = deferred();

  const f = createModalFixture({
    responses: [() => page1Deferred.promise, () => page2Deferred.promise]
  });

  // Initial loading state + accessible dialog label
  let tree = f.render();
  const modalNode = find(tree, (n) => n.type === f.Modal);
  assert.equal(modalNode.props['aria-label'], 'Karma Award History');
  assert.equal(nodes(tree, (n) => n.type === f.Loading).length, 1);

  // Resolve page 1 with 1 Today row + 1 Earlier row + loadMoreShown: true
  page1Deferred.resolve({
    totalKarmaPoints: 1450,
    kpGainedToday: 110,
    todayStartTs,
    todayEndTs: todayStartTs + 86400,
    entries: [
      {
        id: 20,
        source: 'recommend_note',
        label: 'Praised a post',
        amount: 100,
        note: 'Detailed, encouraging feedback',
        targetTitle: 'My Algebra Proof',
        targetPath: '/subjects/55',
        createdAt: todayStartTs + 300
      },
      {
        id: 19,
        source: 'app_share_visit',
        label: 'Shared app visit',
        contextLabel: 'Outside visit',
        amount: 10,
        note: '',
        targetTitle: 'Galaxy Runner',
        targetPath: '/app/90',
        createdAt: todayStartTs - 120
      }
    ],
    loadMoreShown: true,
    nextCursor: { lastCreatedAt: todayStartTs - 120, lastId: 19 }
  });
  await settle();
  tree = f.render();

  const fullText = textOf(tree);
  assert.match(fullText, /\+110 KP today/);
  assert.match(fullText, /1,450 KP total/);
  assert.equal(f.userStateUpdates.length, 1);
  assert.equal(f.userStateUpdates[0].newState.karmaPoints, 1450);

  // Today vs Earlier sections
  const todaySection = find(
    tree,
    (n) => n.type === 'section' && n.props?.['aria-label'] === 'Today'
  );
  const earlierSection = find(
    tree,
    (n) => n.type === 'section' && n.props?.['aria-label'] === 'Earlier'
  );
  assert.match(textOf(todaySection), /Praised a post/);
  assert.match(textOf(todaySection), /My Algebra Proof/);
  assert.match(textOf(todaySection), /Detailed, encouraging feedback/);
  assert.match(textOf(todaySection), /\+100 KP/);
  assert.match(textOf(earlierSection), /Shared app visit/);
  assert.match(textOf(earlierSection), /Outside visit/);
  assert.match(textOf(earlierSection), /Galaxy Runner/);

  // Click target link -> stops propagation, closes modal, uses block truncation
  const targetLink = find(
    tree,
    (n) => n.type === f.Link && n.props?.to === '/subjects/55'
  );
  assert.match(targetLink.props.className, /display:\s*block;/);
  assert.match(targetLink.props.className, /text-overflow:\s*ellipsis;/);
  const linkEv = createMockEvent();
  targetLink.props.onClick(linkEv);
  assert.equal(linkEv.stopped, true);
  assert.equal(f.hideCalls, 1);

  // Click "Show more" -> requests cursor page and appends without duplicates
  const showMoreBtn = find(
    tree,
    (n) => n.type === f.Button && textOf(n).trim() === 'Show more'
  );
  const moreEv = createMockEvent();
  showMoreBtn.props.onClick(moreEv);
  assert.equal(moreEv.stopped, true);

  assert.equal(f.loadCalls.length, 2);
  assert.deepEqual(f.loadCalls[1], {
    lastCreatedAt: todayStartTs - 120,
    lastId: 19
  });

  page2Deferred.resolve({
    totalKarmaPoints: 1450,
    kpGainedToday: 110,
    todayStartTs,
    todayEndTs: todayStartTs + 86400,
    entries: [
      {
        id: 19, // duplicate id must be ignored
        source: 'app_share_visit',
        label: 'Shared app visit',
        amount: 10,
        createdAt: todayStartTs - 120
      },
      {
        id: 18,
        source: 'welcome_scout',
        label: 'Welcome bonus',
        amount: 50,
        note: '',
        targetTitle: null,
        targetPath: null,
        createdAt: todayStartTs - 86400
      }
    ],
    loadMoreShown: false,
    nextCursor: null
  });
  await settle();
  tree = f.render();

  const updatedEarlier = find(
    tree,
    (n) => n.type === 'section' && n.props?.['aria-label'] === 'Earlier'
  );
  assert.match(textOf(updatedEarlier), /Welcome bonus/);
  assert.match(textOf(updatedEarlier), /\+50 KP/);
  // Show more button is gone now
  assert.equal(
    nodes(tree, (n) => n.type === f.Button && textOf(n).trim() === 'Show more')
      .length,
    0
  );

  // Click "Open Karma Store →" -> closes modal & navigates to /settings
  const storeBtn = find(
    tree,
    (n) => n.type === f.Button && /Open Karma Store/.test(textOf(n))
  );
  const storeEv = createMockEvent();
  storeBtn.props.onClick(storeEv);
  assert.equal(storeEv.stopped, true);
  assert.equal(f.hideCalls, 2);
  assert.deepEqual(f.navigations, ['/settings']);

  f.drv.dispose();
});

test('KarmaHistoryModal handles error retry and empty state cleanly', async () => {
  const f = createModalFixture({
    failFirst: true,
    responses: [
      {
        totalKarmaPoints: 0,
        kpGainedToday: 0,
        todayStartTs: 1797552000,
        todayEndTs: 1797638400,
        entries: [],
        loadMoreShown: false,
        nextCursor: null
      }
    ]
  });

  let tree = f.render();
  await settle();
  tree = f.render();

  // Error alert with Try again button
  const alertNode = find(tree, (n) => n.props?.role === 'alert');
  assert.match(textOf(alertNode), /Could not load Karma history/i);
  const retryBtn = find(
    tree,
    (n) => n.type === f.Button && textOf(n).trim() === 'Try again'
  );
  retryBtn.props.onClick(createMockEvent());
  tree = f.render();
  await settle();
  tree = f.render();

  // Empty state with Open Karma Store CTA
  assert.match(textOf(tree), /No Karma awards yet/);
  const storeButtons = nodes(
    tree,
    (n) => n.type === f.Button && /Open Karma Store/.test(textOf(n))
  );
  assert.equal(storeButtons.length, 2); // header + empty state CTA
  storeButtons[1].props.onClick(createMockEvent());
  assert.deepEqual(f.navigations, ['/settings']);

  f.drv.dispose();
});

test('KarmaHistoryModal keeps active loadMore lock when a superseded loadMore settles', async () => {
  const todayStartTs = 1797552000;
  const userAMore = deferred();
  const userBMore = deferred();

  const f = createModalFixture({
    initialUserId: 42,
    responses: [
      // 1. User A page 1
      {
        totalKarmaPoints: 500,
        kpGainedToday: 100,
        todayStartTs,
        todayEndTs: todayStartTs + 86400,
        entries: [
          {
            id: 10,
            source: 'recommend_note',
            label: 'Praised a post',
            amount: 100,
            createdAt: todayStartTs + 10
          }
        ],
        loadMoreShown: true,
        nextCursor: { lastCreatedAt: todayStartTs + 10, lastId: 10 }
      },
      // 2. User A loadMore (will stay pending across user switch!)
      () => userAMore.promise,
      // 3. User B page 1
      {
        totalKarmaPoints: 800,
        kpGainedToday: 50,
        todayStartTs,
        todayEndTs: todayStartTs + 86400,
        entries: [
          {
            id: 20,
            source: 'welcome_scout',
            label: 'Welcome bonus',
            amount: 50,
            createdAt: todayStartTs + 20
          }
        ],
        loadMoreShown: true,
        nextCursor: { lastCreatedAt: todayStartTs + 20, lastId: 20 }
      },
      // 4. User B loadMore (active while User A's stale loadMore finishes)
      () => userBMore.promise
    ]
  });

  // Mount User A and resolve page 1
  let tree = f.render();
  await settle();
  tree = f.render();

  // Trigger User A loadMore (pending)
  const showMoreA = find(
    tree,
    (n) => n.type === f.Button && textOf(n).trim() === 'Show more'
  );
  showMoreA.props.onClick(createMockEvent());
  assert.equal(f.loadCalls.length, 2);

  // Switch to User B before User A's loadMore finishes
  f.setUserId(99);
  tree = f.render();
  await settle();
  tree = f.render();
  assert.equal(f.loadCalls.length, 3);

  // Trigger User B loadMore (now active)
  const showMoreB = find(
    tree,
    (n) => n.type === f.Button && textOf(n).trim() === 'Show more'
  );
  showMoreB.props.onClick(createMockEvent());
  tree = f.render();
  assert.equal(f.loadCalls.length, 4);

  // Now settle stale User A loadMore -> MUST NOT clear User B's active loadingMoreRef lock!
  userAMore.resolve({
    totalKarmaPoints: 500,
    kpGainedToday: 100,
    todayStartTs,
    todayEndTs: todayStartTs + 86400,
    entries: [{ id: 9, source: 'scout', amount: 10, createdAt: todayStartTs - 1 }],
    loadMoreShown: false,
    nextCursor: null
  });
  await settle();
  tree = f.render();

  // Clicking Show more again while User B's loadMore is still in-flight must be ignored!
  const showMoreBStillLoading = find(
    tree,
    (n) => n.type === f.Button && textOf(n).trim() === 'Show more'
  );
  assert.equal(showMoreBStillLoading.props.loading, true);
  showMoreBStillLoading.props.onClick(createMockEvent());
  assert.equal(f.loadCalls.length, 4);

  // Resolve User B loadMore cleanly
  userBMore.resolve({
    totalKarmaPoints: 800,
    kpGainedToday: 50,
    todayStartTs,
    todayEndTs: todayStartTs + 86400,
    entries: [
      {
        id: 19,
        source: 'peer_helper',
        label: 'Helped a peer',
        amount: 15,
        createdAt: todayStartTs - 50
      }
    ],
    loadMoreShown: false,
    nextCursor: null
  });
  await settle();
  tree = f.render();
  assert.match(textOf(tree), /Helped a peer/);
  assert.doesNotMatch(textOf(tree), /Praised a post/);

  f.drv.dispose();
});
