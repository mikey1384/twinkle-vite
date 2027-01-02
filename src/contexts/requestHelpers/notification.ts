import request from './axiosInstance';
import axios from 'axios';
import URL from '~/constants/URL';
import { trackCoinSpend } from '~/helpers/analytics';
import { RequestHelpers } from '~/types';
import { clientVersion } from '~/constants/defaultValues';
import { buildClientVersionCheckUrl } from '~/helpers/clientUpdate';
import {
  bindRequestToAccount,
  isAccountChangedError
} from '~/helpers/authTokenIdentity';
import { tickRecommendationResponseClock } from '~/helpers/recommendationAuthorResponses';
import type { CollectionReceipt } from '~/types/rewardsVault';
import {
  buildRewardsViewedBody,
  rewardsFirstPagePath,
  rewardsMorePagePath
} from '~/helpers/rewardRoyalties';

let rewardsRequestOrder = 0;

const REQUIRED_RECEIPT_NUMBERS = [
  'xp',
  'previousXP',
  'xpCollected',
  'rank',
  'coins',
  'coinsCollected',
  'legacyTwinklesCollected',
  'totalCollectedCount'
] as const;

function toReceiptNumber(value: unknown) {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string' && value.trim() !== '') {
    const numberValue = Number(value);
    return Number.isFinite(numberValue) ? numberValue : null;
  }
  return null;
}

// Every balance in the receipt is written straight into wallet state, so a
// partial body (e.g. only `xp`) must be rejected rather than applied.
function parseCollectionReceipt(data: unknown): CollectionReceipt {
  if (!data || typeof data !== 'object') {
    throw new Error('Unexpected collect rewards response');
  }
  const body = data as Record<string, unknown>;
  const numbers = {} as Record<(typeof REQUIRED_RECEIPT_NUMBERS)[number], number>;
  for (const field of REQUIRED_RECEIPT_NUMBERS) {
    const value = toReceiptNumber(body[field]);
    if (value === null) {
      throw new Error(`Collect rewards response is missing ${field}`);
    }
    numbers[field] = value;
  }
  if (!Array.isArray(body.collectedItems)) {
    throw new Error('Collect rewards response is missing collectedItems');
  }
  return {
    ...(body as unknown as CollectionReceipt),
    ...numbers,
    collectedItems: body.collectedItems
  };
}

function toOptionalCount(value: unknown) {
  if (value === null || typeof value === 'undefined' || value === '') {
    return undefined;
  }
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? Math.max(0, numberValue) : undefined;
}

export default function notificationRequestHelpers({
  auth,
  handleError
}: RequestHelpers) {
  // Binds a request to the account the UI is showing (see
  // bindRequestToAccount in helpers/authTokenIdentity).
  function bindAccount(userId?: number | null) {
    return bindRequestToAccount(auth, userId);
  }

  return {
    // The answer decides whether to blockade the screen, so it must come from
    // the network every time. The server's no-store policy cannot retroactively
    // alter a `false` cached before that policy existed, and a resumed iOS tab
    // can consult that cache before its network path is usable. A unique URL
    // bypasses every poisoned entry. If the request fails, the caller ignores
    // the non-boolean result and leaves the client alone, which is the safe way
    // to be wrong.
    async checkVersion() {
      try {
        const { data } = await request.get(
          buildClientVersionCheckUrl({ apiUrl: URL, version: clientVersion })
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchNotifications(options?: {
      fromWriter?: boolean;
      userId?: number | null;
    }) {
      const binding = bindAccount(options?.userId);
      try {
        const query = options?.fromWriter ? '&fromWriter=1' : '';
        const {
          data: {
            currentChatSubject,
            loadMoreNotifications,
            notifications,
            unclaimedVaultXP,
            unclaimedVaultCount
          }
        } = await request.get(`${URL}/notification?karmaReversals=1&showings=1${query}`, binding.config);
        binding.assertStillBound();
        return {
          currentChatSubject,
          loadMoreNotifications,
          notifications,
          // an older API omits the vault totals; read them as "unknown"
          // (undefined) rather than zero so they never clear a newer snapshot
          unclaimedVaultXP: toOptionalCount(unclaimedVaultXP),
          unclaimedVaultCount: toOptionalCount(unclaimedVaultCount)
        };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async getBuildAppNotificationPreferences({
      buildId,
      eventKey
    }: {
      buildId: number;
      eventKey?: string;
    }) {
      try {
        const query = new URLSearchParams();
        query.set('buildId', String(buildId));
        if (eventKey) {
          query.set('eventKey', eventKey);
        }
        const { data } = await request.get(
          `${URL}/notification/build-app/preferences?${query.toString()}`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateBuildAppNotificationPreferences({
      buildId,
      eventKey,
      mutedBuild,
      mutedEvent
    }: {
      buildId: number;
      eventKey?: string;
      mutedBuild?: boolean;
      mutedEvent?: boolean;
    }) {
      try {
        const { data } = await request.put(
          `${URL}/notification/build-app/preferences`,
          { buildId, eventKey, mutedBuild, mutedEvent },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadBuildAppNotificationLaunchTarget(notificationId: number) {
      try {
        const { data } = await request.get(
          `${URL}/notification/build-app/${notificationId}/launch-target`,
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async fetchTodayStats() {
      try {
        const { data } = await request.get(`${URL}/notification/today`, auth());
        // a 2xx whose body is not the stats (an HTML page from a proxy or
        // captive portal) must not overwrite Today Stats with undefined
        if (
          !data ||
          typeof data !== 'object' ||
          !Array.isArray(data.achievedDailyGoals)
        ) {
          throw new Error('Unexpected Today Stats response');
        }
        const {
          achievedDailyGoals,
          dailyTaskStreak,
          dailyTaskBestStreak,
          dailyTaskStatus,
          aiCallDuration,
          aiUsagePolicy,
          dailyHasBonus,
          dailyBonusAttempted,
          dailyRewardResultViewed,
          dailyQuestionCompleted,
          xpEarned,
          coinsEarned,
          kpGainedToday,
          nextDayTimeStamp,
          nextMission,
          standardTimeStamp
        } = data;
        return {
          achievedDailyGoals,
          dailyTaskStreak,
          dailyTaskBestStreak,
          dailyTaskStatus,
          aiCallDuration,
          aiUsagePolicy,
          dailyHasBonus,
          dailyBonusAttempted,
          dailyRewardResultViewed,
          dailyQuestionCompleted,
          xpEarned,
          coinsEarned,
          // KP gained today (positive ledger entries, same day as XP/Coins);
          // an older API without it reads as 0
          kpGainedToday: Math.max(0, Number(kpGainedToday) || 0),
          nextDayTimeStamp,
          nextMission,
          standardTimeStamp
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkUnansweredChess() {
      try {
        const {
          data: { unansweredChessMsgChannelId }
        } = await request.get(`${URL}/notification/chess`, auth());
        return { unansweredChessMsgChannelId };
      } catch (error) {
        return handleError(error);
      }
    },
    async checkUnansweredOmok() {
      try {
        const {
          data: { unansweredOmokMsgChannelId }
        } = await request.get(`${URL}/notification/omok`, auth());
        return { unansweredOmokMsgChannelId };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreNotifications(lastId: number, lastTimeStamp?: number) {
      try {
        const cursorTimeStamp = Number(lastTimeStamp || 0);
        const {
          data: { loadMoreNotifications, notifications }
        } = await request.get(
          `${URL}/notification?karmaReversals=1&showings=1&lastId=${lastId}${
            cursorTimeStamp ? `&lastTimeStamp=${cursorTimeStamp}` : ''
          }`,
          auth()
        );
        return { loadMoreNotifications, notifications };
      } catch (error) {
        return handleError(error);
      }
    },
    async loadMoreRewards(
      lastId: number | string,
      lastTimeStamp?: number,
      options?: { userId?: number | null }
    ) {
      const binding = bindAccount(options?.userId);
      const responseReadClock = tickRecommendationResponseClock();
      try {
        // Opt in to creator royalty receipts on every page (API 2.7.67).
        const { data } = await request.get(
          `${URL}${rewardsMorePagePath(lastId, lastTimeStamp)}`,
          binding.config
        );
        binding.assertStillBound();
        return { ...data, responseReadClock };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    // Every rewards snapshot is ordered, and the newest order owns the feed and
    // pending totals. It must never join an identical GET already in flight:
    // after a claim or socket event that older read can hold pre-collect rows
    // under a newer order, so the scheduler's GET collapsing is disabled here.
    async loadRewards({
      viewedThroughId,
      viewedThroughRoyaltyId,
      userId
    }: {
      viewedThroughId?: number;
      viewedThroughRoyaltyId?: number;
      userId?: number | null;
    } = {}) {
      const requestOrder = ++rewardsRequestOrder;
      // Orders this read against confirmed Thanks / reply writes.
      const responseReadClock = tickRecommendationResponseClock();
      const binding = bindAccount(userId);
      const { config } = binding;
      if (config.headers.authorization === null) {
        return {
          rewards: [],
          loadMoreRewards: false,
          unreadRecommendationId: 0,
          unreadRoyaltyId: 0,
          totalRewardedTwinkles: 0,
          totalRewardedTwinkleCoins: 0,
          unclaimedVaultXP: 0,
          unclaimedVaultCount: 0,
          requestOrder,
          responseReadClock
        };
      }
      try {
        const viewedBody = buildRewardsViewedBody({
          throughId: viewedThroughId,
          throughRoyaltyId: viewedThroughRoyaltyId
        });
        if (viewedBody) {
          await request.post(
            `${URL}/notification/rewards/viewed`,
            viewedBody,
            config
          );
        }
        const { data } = await request.get(`${URL}${rewardsFirstPagePath()}`, {
          ...config,
          meta: { collapseKey: null }
        });
        binding.assertStillBound();
        return {
          ...data,
          unreadRoyaltyId: toOptionalCount(data?.unreadRoyaltyId) ?? 0,
          unclaimedVaultXP: toOptionalCount(data?.unclaimedVaultXP) ?? 0,
          unclaimedVaultCount: toOptionalCount(data?.unclaimedVaultCount) ?? 0,
          requestOrder,
          responseReadClock
        };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    // One server transaction claims every pending vault reward plus legacy
    // Twinkles and Coins. The server picks the user and all amounts; the
    // receipt is the only source for the new balances and the reveal.
    // Viewing (`/rewards/viewed`) is a separate acknowledgement.
    // The claim is bound to `userId` before it is sent (see bindAccount), and
    // `requestOrder` places the receipt in the rewards snapshot order: a
    // snapshot requested after this claim began is newer than the receipt.
    async collectRewards({
      userId
    }: {
      userId: number;
    }): Promise<CollectionReceipt & { requestOrder: number }> {
      const binding = bindAccount(userId);
      const requestOrder = ++rewardsRequestOrder;
      try {
        const { data } = await request.post(
          `${URL}/notification/rewards/collect`,
          {},
          { ...binding.config, timeout: 30000 }
        );
        binding.assertStillBound();
        return { ...parseCollectionReceipt(data), requestOrder };
      } catch (error) {
        if (isAccountChangedError(error)) throw error;
        return handleError(error);
      }
    },
    async unlockDailyReward() {
      try {
        const {
          data: {
            cards,
            chosenCardId,
            coinEarned,
            dailyTaskReward,
            hasBonus,
            bonusAttempted,
            bonusAchieved,
            nextDayTimeStamp,
            xpEarned,
            isAlreadyChecked,
            isCardOwned
          }
        } = await request.post(
          `${URL}/notification/today/dailyReward`,
          {},
          // Non-GET requests get no scheduler timeout; without one a stalled
          // connection or slow server-side bonus assessment holds the daily
          // reward modal on its spinner forever. The server's worst inline
          // path is ~53s (30s bonus-guard wait + ~23s timeboxed assessment),
          // so this must stay above that or the client aborts right before
          // the fallback reward arrives.
          { ...auth(), timeout: 60000 }
        );
        return {
          cards,
          chosenCardId,
          coinEarned,
          dailyTaskReward,
          hasBonus,
          bonusAttempted,
          bonusAchieved,
          nextDayTimeStamp,
          xpEarned,
          isAlreadyChecked,
          isCardOwned
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async purchaseDailyTaskRepair() {
      try {
        const { data } = await request.post(
          `${URL}/notification/today/dailyTask/repair`,
          {},
          auth()
        );
        trackCoinSpend('daily_task_repair');
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async clearUnavailableAIStoryDailyTask() {
      try {
        const { data } = await request.post(
          `${URL}/notification/today/dailyTask/aiStory/unavailable-clear`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async clearUnavailableDailyQuestion() {
      try {
        const { data } = await request.post(
          `${URL}/notification/today/dailyQuestion/unavailable-clear`,
          {},
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setDailyTaskRepairNoticeHidden(hidden: boolean) {
      try {
        const { data } = await request.put(
          `${URL}/notification/today/dailyTask/repair-notice`,
          { hidden },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async setDailyTaskBoostStripCompact(compact: boolean) {
      try {
        const { data } = await request.put(
          `${URL}/notification/today/dailyTask/boost-strip`,
          { compact },
          auth()
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async updateDailyRewardViewStatus() {
      try {
        const { data } = await request.put(
          `${URL}/notification/today/dailyReward`,
          {},
          { ...auth(), timeout: 30000 }
        );
        return data;
      } catch (error) {
        return handleError(error);
      }
    },
    async loadDailyBonus() {
      try {
        const {
          data: {
            questions,
            chosenCard,
            isCardOwned,
            isUnavailable,
            dailyTaskReward
          }
        } = await axios.get(`${URL}/notification/today/dailyReward/bonus`, {
          // Raw axios (not the scheduler), so no timeout applies by default;
          // the server generates the bonus question inline so allow a while.
          ...auth(),
          timeout: 60000
        });
        return {
          questions,
          chosenCard,
          isCardOwned,
          isUnavailable,
          dailyTaskReward
        };
      } catch (error) {
        return handleError(error);
      }
    },
    async postDailyBonus(selectedIndex: number) {
      try {
        const {
          data: { isCorrect, isAlreadyAttempted, rewardAmount, dailyTaskReward }
        } = await request.post(
          `${URL}/notification/today/dailyReward/bonus`,
          { selectedIndex },
          { ...auth(), timeout: 30000 }
        );
        return { isCorrect, isAlreadyAttempted, rewardAmount, dailyTaskReward };
      } catch (error) {
        return handleError(error);
      }
    },
    async purchaseDailyTaskStreakRepair() {
      try {
        const { data } = await request.post(
          `${URL}/notification/today/dailyTask/repair`,
          {},
          auth()
        );
        trackCoinSpend('daily_task_streak_repair');
        return data;
      } catch (error) {
        return handleError(error);
      }
    }
  };
}
