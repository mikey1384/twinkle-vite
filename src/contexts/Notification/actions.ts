import { Dispatch } from '~/types';
import { tickRecommendationResponseClock } from '~/helpers/recommendationAuthorResponses';

export default function NotiActions(dispatch: Dispatch) {
  return {
    // A confirmed Thanks ♥ / reply. Its clock tick orders it against
    // Rewards reads still in flight (see overlayConfirmedResponses).
    onApplyRecommendationResponse({
      userId,
      response
    }: {
      userId: number;
      response: object;
    }) {
      return dispatch({
        type: 'APPLY_RECOMMENDATION_RESPONSE',
        userId,
        response,
        confirmedAt: tickRecommendationResponseClock()
      });
    },
    // The API refused a response write (403): this viewer can no longer
    // respond to that recommendation, so its controls stay hidden.
    onMarkRecommendationResponseIneligible({
      userId,
      recommendationId
    }: {
      userId: number;
      recommendationId: number;
    }) {
      return dispatch({
        type: 'MARK_RECOMMENDATION_RESPONSE_INELIGIBLE',
        userId,
        recommendationId: Number(recommendationId)
      });
    },
    // A build changed hands: its cached response state is stale and its
    // author controls are withheld until the owner is known again.
    onInvalidateBuildRecommendationResponses(buildId: number) {
      return dispatch({
        type: 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES',
        buildId: Number(buildId)
      });
    },
    onChangeSocketStatus(connected: boolean) {
      return dispatch({
        type: 'CHANGE_SOCKET_STATUS',
        connected
      });
    },
    onCheckVersion(data: object) {
      return dispatch({
        type: 'CHECK_VERSION',
        data
      });
    },
    onCollectRewards({
      requestOrder,
      userId
    }: {
      requestOrder: number;
      userId: number;
    }) {
      return dispatch({
        type: 'COLLECT_REWARDS',
        requestOrder,
        userId
      });
    },
    onLoadNotifications({
      currentChatSubject,
      loadMoreNotifications,
      notifications,
      preserveUnreadCount,
      unclaimedVaultXP,
      unclaimedVaultCount,
      userId
    }: {
      currentChatSubject: string;
      loadMoreNotifications: boolean;
      notifications: object[];
      preserveUnreadCount?: boolean;
      unclaimedVaultXP?: number;
      unclaimedVaultCount?: number;
      userId: number;
    }) {
      return dispatch({
        type: 'LOAD_NOTIFICATIONS',
        currentChatSubject,
        loadMoreNotifications,
        notifications,
        preserveUnreadCount,
        unclaimedVaultXP,
        unclaimedVaultCount,
        userId
      });
    },
    onLoadRewards(payload: {
      rewards: object[];
      loadMoreRewards: boolean;
      totalRewardedTwinkles: number;
      totalRewardedTwinkleCoins: number;
      unclaimedVaultXP?: number;
      unclaimedVaultCount?: number;
      unreadRecommendationId: number;
      unreadRoyaltyId?: number;
      requestOrder: number;
      // when the read started, against confirmed response writes
      responseReadClock?: number;
      userId: number;
    }) {
      return dispatch({ type: 'LOAD_REWARDS', ...payload });
    },
    onGetRanks({
      all,
      top30s,
      allMonthly,
      top30sMonthly,
      myMonthlyRank,
      myAllTimeRank,
      myAllTimeXP,
      myMonthlyXP,
      rankingsTwinkleXP,
      userId
    }: {
      all: object[];
      top30s: object[];
      allMonthly: object[];
      top30sMonthly: object[];
      myMonthlyRank: number;
      myAllTimeRank: number;
      myAllTimeXP: number;
      myMonthlyXP: number;
      rankingsTwinkleXP?: number | null;
      userId?: number | null;
    }) {
      return dispatch({
        type: 'LOAD_RANKS',
        all,
        top30s,
        allMonthly,
        top30sMonthly,
        myMonthlyRank,
        myAllTimeRank,
        myAllTimeXP,
        myMonthlyXP,
        rankingsTwinkleXP,
        userId
      });
    },
    onIncreaseNumNewNotis() {
      return dispatch({
        type: 'INCREASE_NUM_NEW_NOTIS'
      });
    },
    onIncreaseNumNewPosts() {
      return dispatch({
        type: 'INCREASE_NUM_NEW_POSTS'
      });
    },
    onSetNumNewPosts(numNewPosts: number) {
      return dispatch({
        type: 'SET_NUM_NEW_POSTS',
        numNewPosts
      });
    },
    onLoadMoreNotifications({
      loadMoreNotifications,
      notifications,
      userId
    }: {
      loadMoreNotifications: boolean;
      notifications: object[];
      userId: number;
    }) {
      return dispatch({
        type: 'LOAD_MORE_NOTIFICATIONS',
        loadMoreNotifications,
        notifications,
        userId
      });
    },
    onUpdateBuildContributionInviteNotification({
      invite,
      inviteId,
      status,
      eventTimeMs
    }: {
      invite?: Record<string, any> | null;
      inviteId: number;
      status?: 'pending' | 'accepted' | 'declined' | 'revoked' | 'left';
      eventTimeMs?: number;
    }) {
      return dispatch({
        type: 'UPDATE_BUILD_CONTRIBUTION_INVITE_NOTIFICATION',
        invite,
        inviteId,
        status,
        eventTimeMs
      });
    },
    onLoadMoreRewards({
      userId,
      data,
      afterId,
      snapshotOrder
    }: {
      userId: number;
      data: object;
      afterId: string | number;
      snapshotOrder: number;
    }) {
      return dispatch({
        type: 'LOAD_MORE_REWARDS',
        afterId,
        data,
        snapshotOrder,
        userId
      });
    },
    onNotifyChatSubjectChange(subject: object) {
      return dispatch({
        type: 'CHAT_SUBJECT_CHANGE',
        subject
      });
    },
    onResetNumNewPosts() {
      return dispatch({
        type: 'RESET_NUM_NEW_POSTS'
      });
    },
    onResetNumNewNotis() {
      return dispatch({
        type: 'RESET_NUM_NEW_NOTIS'
      });
    },
    onResetTodayStats() {
      return dispatch({
        type: 'RESET_TODAY_STATS'
      });
    },
    onSetDailyRewardModalShown(shown: boolean) {
      return dispatch({
        type: 'SET_DAILY_REWARD_MODAL_SHOWN',
        shown
      });
    },
    onSetDailyBonusModalShown(shown: boolean) {
      return dispatch({
        type: 'SET_DAILY_BONUS_MODAL_SHOWN',
        shown
      });
    },
    onSetRewardsTimeoutExecuted(executed: boolean) {
      return dispatch({
        type: 'SET_REWARDS_TIMEOUT_EXECUTED',
        executed
      });
    },
    onShowUpdateNotice(shown: boolean) {
      return dispatch({
        type: 'SHOW_UPDATE_NOTICE',
        shown
      });
    },
    onUpdateTodayStats({ newStats }: { newStats: object }) {
      return dispatch({
        type: 'UPDATE_TODAY_STATS',
        newStats
      });
    },
    onApplyTodayStatsProgress({ newStats }: { newStats: object }) {
      return dispatch({
        type: 'APPLY_TODAY_STATS_PROGRESS',
        newStats
      });
    },
    onHydrateTodayStats({ todayStats }: { todayStats: object }) {
      return dispatch({
        type: 'HYDRATE_TODAY_STATS',
        todayStats
      });
    },
    onSetTodayStatsLoading(loading: boolean) {
      return dispatch({
        type: 'SET_TODAY_STATS_LOADING',
        loading
      });
    }
  };
}
