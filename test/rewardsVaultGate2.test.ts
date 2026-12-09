import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import NotiReducer from '../src/contexts/Notification/reducer';
import {
  authTokenBelongsToUser,
  createAccountChangedError,
  isAccountChangedError,
  readAuthTokenUserId
} from '../src/helpers/authTokenIdentity';

const jwt = (payload: object) =>
  `header.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.sig`;

function stateWith(user: Record<string, unknown>) {
  return { notiObj: { 7: user } } as any;
}

const pendingRow = (id: string) => ({
  id,
  timeStamp: 100,
  isPendingVault: true,
  claimed: 0
});

test('a session token is bound to the account in its sub claim', () => {
  assert.equal(readAuthTokenUserId(jwt({ sub: 7 })), 7);
  assert.equal(readAuthTokenUserId(jwt({ sub: '7' })), 7);
  assert.equal(readAuthTokenUserId(jwt({})), null);
  assert.equal(readAuthTokenUserId('not-a-jwt'), null);
  assert.equal(readAuthTokenUserId(''), null);
  assert.equal(authTokenBelongsToUser(jwt({ sub: 7 }), 7), true);
  assert.equal(authTokenBelongsToUser(jwt({ sub: 8 }), 7), false);
  assert.equal(authTokenBelongsToUser(jwt({ sub: 7 }), 0), false);
  assert.equal(authTokenBelongsToUser(null, 7), false);
  assert.equal(isAccountChangedError(createAccountChangedError()), true);
  assert.equal(isAccountChangedError(new Error('network')), false);
  assert.equal(isAccountChangedError({ status: 500 }), false);
});

test('a receipt never hides an award reported by a newer rewards snapshot', () => {
  // Snapshot 6 was requested after the claim (order 5) began and already
  // reports a reward earned after the claim.
  const state = stateWith({
    rewardsRequestOrder: 6,
    rewards: [pendingRow('vault:9')],
    unclaimedVaultXP: 15000,
    unclaimedVaultCount: 1,
    totalRewardedTwinkles: 0,
    totalRewardedTwinkleCoins: 0
  });
  const next = NotiReducer(state, {
    type: 'COLLECT_REWARDS',
    requestOrder: 5,
    userId: 7
  });
  assert.equal(next, state);
  assert.equal(next.notiObj[7].unclaimedVaultCount, 1);
  assert.equal(next.notiObj[7].rewards[0].isPendingVault, true);
});

test('a receipt newer than the shown snapshot clears it and retires older reads', () => {
  const state = stateWith({
    rewardsRequestOrder: 3,
    rewards: [pendingRow('vault:4'), { id: 'recommendation:2', timeStamp: 90 }],
    unclaimedVaultXP: 50000,
    unclaimedVaultCount: 1,
    totalRewardedTwinkles: 2,
    totalRewardedTwinkleCoins: 100
  });
  const collected = NotiReducer(state, {
    type: 'COLLECT_REWARDS',
    requestOrder: 5,
    userId: 7
  });
  const user = collected.notiObj[7];
  assert.equal(user.rewardsRequestOrder, 5);
  assert.deepEqual(
    [
      user.unclaimedVaultXP,
      user.unclaimedVaultCount,
      user.totalRewardedTwinkles,
      user.totalRewardedTwinkleCoins
    ],
    [0, 0, 0, 0]
  );
  assert.deepEqual(user.rewards[0], {
    id: 'vault:4',
    timeStamp: 100,
    isPendingVault: false,
    claimed: 1
  });
  assert.equal(user.rewards[1], state.notiObj[7].rewards[1]);

  // A pre-claim read (order 4) that lands after the receipt cannot restore
  // the Collect button or the pending rows.
  const stale = NotiReducer(collected, {
    type: 'LOAD_REWARDS',
    requestOrder: 4,
    userId: 7,
    rewards: [pendingRow('vault:4')],
    unclaimedVaultXP: 50000,
    unclaimedVaultCount: 1,
    totalRewardedTwinkles: 2,
    totalRewardedTwinkleCoins: 100
  });
  assert.equal(stale, collected);

  // The post-collect refresh (order 6) owns the totals again.
  const refreshed = NotiReducer(collected, {
    type: 'LOAD_REWARDS',
    requestOrder: 6,
    userId: 7,
    rewards: [pendingRow('vault:10')],
    unclaimedVaultXP: 15000,
    unclaimedVaultCount: 1,
    totalRewardedTwinkles: 0,
    totalRewardedTwinkleCoins: 0
  });
  assert.equal(refreshed.notiObj[7].unclaimedVaultCount, 1);
  assert.equal(refreshed.notiObj[7].rewardsRequestOrder, 6);
});

test('a receipt without a request order changes nothing', () => {
  const state = stateWith({ rewardsRequestOrder: 0, unclaimedVaultCount: 1 });
  assert.equal(
    NotiReducer(state, { type: 'COLLECT_REWARDS', userId: 7 }),
    state
  );
});

test('a second page is discarded when the first-page snapshot changed', () => {
  const page = {
    rewards: [pendingRow('vault:1')],
    loadMore: false
  };
  const state = stateWith({
    rewardsRequestOrder: 8,
    rewards: [{ id: 'vault:2', timeStamp: 200, isPendingVault: false }],
    loadMoreRewards: true
  });
  // Requested from snapshot 7; the first page has since been refreshed to 8
  // with the same last ID, because vault IDs survive collection.
  assert.equal(
    NotiReducer(state, {
      type: 'LOAD_MORE_REWARDS',
      afterId: 'vault:2',
      snapshotOrder: 7,
      data: page,
      userId: 7
    }),
    state
  );
  const appended = NotiReducer(state, {
    type: 'LOAD_MORE_REWARDS',
    afterId: 'vault:2',
    snapshotOrder: 8,
    data: page,
    userId: 7
  });
  assert.deepEqual(
    appended.notiObj[7].rewards.map((row: any) => row.id),
    ['vault:2', 'vault:1']
  );
  assert.equal(appended.notiObj[7].loadMoreRewards, false);
  // The cursor check still applies within one snapshot.
  assert.equal(
    NotiReducer(state, {
      type: 'LOAD_MORE_REWARDS',
      afterId: 'vault:3',
      snapshotOrder: 8,
      data: page,
      userId: 7
    }),
    state
  );
});

test('another tab collecting reconciles Coins as well as XP and the feed', () => {
  const socket = readFileSync(
    path.join(
      process.cwd(),
      'src/containers/App/Header/hooks/useAPISocket/useNotiSocket.ts'
    ),
    'utf8'
  );
  const handler = socket.match(
    /function handleRecommendationRewardsChanged\([\s\S]*?\n {4}\}\n/
  )?.[0];
  assert.ok(handler, 'a dedicated recommendation_rewards_changed handler');
  assert.match(handler, /if \(event\?\.xpChanged\) onUpdateMyXpRef\.current\(\);/);
  // unconditional: a coins-only claim reports xpChanged: false
  assert.match(handler, /\n {6}handleUpdateMyCoins\(\);/);
  assert.match(handler, /void refreshRecommendationRewards\(\);/);
  assert.match(
    socket,
    /socket\.on\(\s*'recommendation_rewards_changed',\s*handleRecommendationRewardsChanged\s*\)/
  );
  assert.match(
    socket,
    /socket\.off\(\s*'recommendation_rewards_changed',\s*handleRecommendationRewardsChanged\s*\)/
  );
  // reconnect refreshes the feed only
  assert.match(socket, /socket\.on\('connect', refreshRecommendationRewards\)/);
});

test('the AI Card modal keeps three columns only when Details keeps its width', () => {
  const modal = readFileSync(
    path.join(process.cwd(), 'src/components/Modals/AICardModal/index.tsx'),
    'utf8'
  );
  const minWidth = Number(
    modal.match(/const THREE_COLUMN_MIN_WIDTH = '([\d.]+)rem'/)?.[1]
  );
  // card (30rem + 2.4rem padding) + two 2rem gaps + 24rem menu + 28rem Details
  assert.ok(minWidth >= 30 + 2.4 + 4 + 24 + 28, `got ${minWidth}rem`);
  // the 800px (lg) dialog has ~74rem of content: menu goes below the card
  assert.ok(minWidth > 74);
  assert.equal(
    modal.match(/@container ai-card-modal \(max-width: \$\{THREE_COLUMN_MIN_WIDTH\}\)/g)
      ?.length,
    2
  );
  assert.doesNotMatch(modal, /@container ai-card-modal \(max-width: 68rem\)/);
});
