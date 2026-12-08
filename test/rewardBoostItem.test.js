import harness from './helpers/chatDialogHarness.cjs';
const { assert, test, compile, driver, css } = harness;

test('the store requests the displayed next tier and applies the canonical account balances', async () => {
  const ui = driver();
  const requests = [];
  const updates = [];
  const item = compile('src/containers/Home/Store/RewardBoostItem.tsx', {
    react: ui.hooks,
    './ItemPanel': 'section',
    './MaxLevelItemInfo': 'div',
    '~/components/Icon': 'i',
    '@emotion/css': { css },
    '~/constants/css': {
      Theme: () => ({}),
      Color: new Proxy({}, { get: () => () => '#000' })
    },
    '~/constants/siteBrand': { SITE_NAME: 'Twinkle' },
    '~/constants/defaultValues': { videoRewardHash: {} },
    '~/contexts': {
      useKeyContext: (select) =>
        select({
          myState: { userId: 11, rewardBoostLvl: 1, karmaPoints: 200 }
        }),
      useAppContext: (select) =>
        select({
          requestHelpers: {
            upgradeRewardBoost: async (tier) => {
              requests.push(tier);
              return { success: true, rewardBoostLvl: 3, karmaPoints: 525 };
            }
          },
          user: {
            actions: { onSetUserState: (payload) => updates.push(payload) }
          }
        })
    }
  }).default;
  await ui.render(() => item({})).props.onUnlock();
  assert.deepEqual(requests, [2]);
  assert.deepEqual(updates, [
    { userId: 11, newState: { rewardBoostLvl: 3, karmaPoints: 525 } }
  ]);
});
