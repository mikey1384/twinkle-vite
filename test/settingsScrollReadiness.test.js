import harness from './helpers/chatDialogHarness.cjs';

const { assert, compile, css, deferred, driver, find, nodes, settle, test } = harness;
const stub = () => null;

test('Settings restores after both sections settle and reuses the same account on return', async () => {
  const users = {};
  const sessionReads = [];
  const karmaReads = [];
  const account = { userId: 4 };
  const request = queue => () => {
    const read = deferred();
    queue.push(read);
    return read.promise;
  };
  const app = {
    requestHelpers: { loadMyData: request(sessionReads), loadKarmaPoints: request(karmaReads) },
    user: {
      state: { userObj: users },
      actions: { onSetUserState({ userId, newState }) {
        users[userId] = { ...users[userId], ...newState };
      } }
    }
  };
  function mount(hash = '') {
    const view = driver();
    const readiness = [];
    let scroll;
    const panels = ['KarmaStatus', 'RecommendationBoostItem', 'ItemPanel', 'ChangePassword',
      'ChangeUsername', 'ChatNotificationsItem', 'TwinkleWorldItem', 'BlockedUsersItem', 'WalkupsItem',
      'ConnectedAppsItem', 'ConnectedAiAppsItem', 'FileSizeItem', 'ProfilePictureItem',
      'AICardItem', 'DonorLicenseItem', 'RewardBoostItem'];
    const Store = compile('src/containers/Home/Store/index.tsx', {
      ...Object.fromEntries(panels.map(name => ['./' + name, stub])),
      react: view.hooks,
      'react-router-dom': {
        useLocation: () => ({ pathname: '/settings', hash, search: '', state: null, key: 'k' }),
        useNavigate: () => () => {}
      },
      '~/helpers/promoterAnalyticsLink': {
        parsePromoterAnalyticsFocus: () => null,
        stripPromoterAnalyticsParams: () => ''
      },
      '@emotion/css': { css },
      '~/helpers/picksStore': { setPicksState: stub },
      '~/components/Loading': stub,
      '~/components/LoggedOutPrompt': stub,
      '~/components/SignInBanner': stub,
      './KarmaUnlocksShowcase': stub,
      '~/contexts': {
        useAppContext: select => select(app),
        useKeyContext: select => select({ myState: account }),
        useViewContext: select => select({ state: { pageVisible: true } })
      },
      '~/constants/css': {},
      '~/constants/defaultValues': { priceTable: {} },
      '~/constants/siteBrand': { SITE_NAME: 'Twinkle' },
      '~/helpers/hooks/useScrollAnchorRestoration': { useScrollAnchorRestoration(options) {
        const base = account.userId ? 'home:settings' : 'home:settings:guest';
        assert.equal(options.anchorKey, hash ? base + ':recommendation-boost' : base);
        scroll = options;
        readiness.push(options.itemsReady);
      } }
    }).default;
    function check(ready, lowerCardsMounted) {
      readiness.length = 0;
      const tree = view.render(Store);
      assert.ok(readiness.length);
      assert.ok(readiness.every(value => value === ready));
      if (hash && ready) {
        const target = find(tree, node => node.props.id === hash.slice(1));
        assert.equal(scroll.initialScroll.type, 'anchor');
        assert.equal(scroll.initialScroll.primaryId, target.props['data-scroll-anchor-id']);
      } else if (!hash) {
        assert.equal(scroll.initialScroll.type, 'top');
        assert.ok(!scroll.ignoreSavedAnchor);
      }
      for (const id of ['username', 'reward-boost', 'file-size', 'profile-picture',
        'ai-card', 'donor-license', 'recommendation-boost']) {
        assert.equal(nodes(tree, node => node.props['data-scroll-anchor-id'] === 'home-settings:' + id).length,
          Number(lowerCardsMounted), id);
      }
      return tree;
    }
    return { check, dispose: view.dispose };
  }

  const first = mount('#recommendation-boost');
  first.check(false, false);
  sessionReads[0].resolve({ userId: 4, karmaPoints: 1 });
  await settle();
  first.check(false, true);
  karmaReads[0].resolve({ userId: 4, karmaPoints: 50, numSponsoredBuildHandoffs: 7 });
  await settle();
  first.check(true, true);
  first.dispose();

  const second = mount();
  const tree = second.check(true, true);
  assert.equal(find(tree, node => node.props.numSponsoredBuildHandoffs === 7).props.loading, false);
  assert.equal(sessionReads.length, 2);
  assert.equal(karmaReads.length, 2);

  account.userId = 8;
  second.check(false, false);
  // Stale refreshes from the previous account arrive after the switch.
  sessionReads[1].resolve({ userId: 4 });
  karmaReads[1].resolve({ userId: 4, karmaPoints: 500 });
  karmaReads[2].resolve({ userId: 8, karmaPoints: 90 });
  await settle();
  second.check(false, false);
  assert.equal(users[4].karmaPoints, 50);
  sessionReads[2].resolve({ userId: 8, karmaPoints: 2 });
  await settle();
  second.check(true, true);
  assert.equal(users[8].karmaPoints, 90);
  account.userId = null;
  second.check(true, false);
  second.dispose();
});
