import harness from './helpers/chatDialogHarness.cjs';
const { assert, compile, css, driver, test } = harness;
const noop = () => {};

function userHelpers(request) {
  return compile('src/contexts/requestHelpers/user.ts', {
    './axiosInstance': request, axios: {}, '~/constants/URL': '/api',
    '~/helpers/analytics': { trackEvent: noop }, '~/constants/defaultValues': {},
    '~/helpers/stringHelpers': {}, '~/constants/siteBrand': {}, '~/helpers/profileAppearance': {},
    '~/helpers/userDataHelpers': { getTwinkleDeviceId: noop, persistAuthToken: () => true },
    '~/helpers/signupPasses': { getEmailTicket: noop, rememberEmailTicket: noop },
    '~/helpers/twinkleWorldEmail': {}, '~/helpers/aiImageModels': {},
    '~/helpers/featureHealthBeacon': {}, '~/contexts/User/directoryPagination': {},
    '~/helpers/authTokenIdentity': {}, '~/helpers/promoArrival': { readPromoArrival: noop }
  }).default({ auth: () => ({}), handleError: error => { throw error; } });
}

test('a copied referral survives navigation and reload and reaches signup and guardian consent', async () => {
  const storage = new Map();
  const browser = {
    location: new URL('https://example.test/app/42?refBuild=42'),
    sessionStorage: {
      setItem: (key, value) => storage.set(key, value),
      getItem: key => storage.get(key),
      removeItem: key => storage.delete(key)
    }
  };
  const load = () => compile('src/helpers/appReferral.ts', {}, { window: browser });
  let referral = load();
  referral.captureAppReferral(browser.location);
  browser.location = new URL('https://example.test/signup');
  referral = load();
  const bodies = [];
  const helpers = userHelpers({ post: async (url, body) => {
    bodies.push([url, body.referralBuildId]);
    return { data: { token: 'test' } };
  } });
  await helpers.requestGuardianConsent({ referralBuildId: referral.getReferralBuildId() });
  await helpers.signup({ referralBuildId: referral.getReferralBuildId() });
  assert.deepEqual(bodies, [['/api/user/signup/guardian-consent', 42], ['/api/user/signup', 42]]);
  referral.clearAppReferral();
  assert.equal(referral.getReferralBuildId(), undefined);
  for (const query of ['refBuild=-2', 'refBuild=9e2', 'refBuild=9007199254740993', 'app=42', 'ref=11&app=9']) {
    assert.equal(referral.captureAppReferral(new URL('https://example.test/app/42?' + query)), undefined);
  }
  Object.defineProperty(browser, 'sessionStorage', { get() { throw Error('blocked'); } });
  referral.captureAppReferral(new URL('https://example.test/app/42?ref=11&app=42'));
  assert.equal(referral.getReferralBuildId(), 42);
});

test('boost retries PUT the same displayed next tier and the maximum sends no request', async () => {
  const targets = [];
  const helpers = userHelpers({ put: async (url, body) => {
    assert.equal(url, '/api/user/upgrade/recommendationBoost');
    targets.push(body);
    return { data: { recommendationBoostLvl: body.targetLevel } };
  } });
  const view = driver();
  const myState = { userId: 4, recommendationBoostLvl: 0 };
  const Boost = compile('src/containers/Home/Store/RecommendationBoostItem.tsx', {
    react: view.hooks, '@emotion/css': { css }, './ItemPanel': noop, './MaxLevelItemInfo': noop,
    '~/helpers/analytics': { trackEvent: noop },
    '~/components/Icon': noop, '~/helpers/stringHelpers': { addCommasToNumber: String },
    '~/constants/css': {}, '~/constants/defaultValues': {
      karmaPointTable: { recommendationBoost: [30000, 50000, 100000] },
      RECOMMENDATION_BOOST_MULTIPLIERS: [1, 2, 3, 5]
    },
    '~/contexts': {
      useKeyContext: select => select({ myState }),
      useAppContext: select => select({ requestHelpers: helpers, user: { actions: { onSetUserState: noop } } })
    }
  }).default;
  for (let level = 0; level <= 3; level++) {
    myState.recommendationBoostLvl = level;
    const { onUnlock } = view.render(() => Boost({})).props;
    await onUnlock();
    await onUnlock();
  }
  assert.deepEqual(targets, [1, 1, 2, 2, 3, 3].map(targetLevel => ({ targetLevel })));
  view.dispose();
});
