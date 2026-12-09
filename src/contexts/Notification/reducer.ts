import { setFullBatteryUnits } from '~/helpers/battery';
import { mergeAiUsagePolicyWithCurrent } from '~/helpers/aiUsagePolicy';
import {
  clearBuildResponsesInRewards,
  mergeResponseIntoRewards,
  overlayConfirmedResponses,
  pruneConfirmedResponses
} from '~/helpers/recommendationAuthorResponses';

function mergeTodayStats(
  state: any,
  newStats: Record<string, any>,
  {
    loaded,
    loading
  }: {
    loaded?: boolean;
    loading?: boolean;
  } = {}
) {
  const nextAiUsagePolicy =
    'aiUsagePolicy' in newStats
      ? mergeAiUsagePolicyWithCurrent(
          state.todayStats.aiUsagePolicy,
          newStats.aiUsagePolicy
        )
      : state.todayStats.aiUsagePolicy;
  // The daily battery size is the API's setting; battery amounts are shown
  // against whatever the latest snapshot says.
  setFullBatteryUnits(nextAiUsagePolicy?.baseEnergyUnitsPerDay);
  const nextTodayStats = {
    ...state.todayStats,
    ...newStats,
    // the header and Home menu read .length on this list: a partial update
    // that carries it as undefined/null keeps the list it already had
    ...('achievedDailyGoals' in newStats &&
    !Array.isArray(newStats.achievedDailyGoals)
      ? {
          achievedDailyGoals: Array.isArray(state.todayStats.achievedDailyGoals)
            ? state.todayStats.achievedDailyGoals
            : []
        }
      : {}),
    ...('aiUsagePolicy' in newStats
      ? { aiUsagePolicy: nextAiUsagePolicy }
      : {}),
    ...(typeof loaded === 'boolean' ? { loaded } : {}),
    ...(typeof loading === 'boolean' ? { loading } : {})
  };
  if (shallowEqualObject(state.todayStats, nextTodayStats)) {
    return state;
  }
  return {
    ...state,
    todayStats: nextTodayStats
  };
}

function shallowEqualObject(
  prev: Record<string, any> | null | undefined,
  next: Record<string, any> | null | undefined
) {
  if (Object.is(prev, next)) return true;
  if (!prev || !next) return false;
  const prevKeys = Object.keys(prev);
  const nextKeys = Object.keys(next);
  if (prevKeys.length !== nextKeys.length) return false;
  return prevKeys.every((key) => Object.is(prev[key], next[key]));
}

function getBuildContributionInviteMembershipKey(invite: any) {
  const buildId = Number(invite?.buildId || 0);
  const userId = Number(invite?.userId || 0);
  return buildId > 0 && userId > 0 ? `${buildId}:${userId}` : '';
}

function nullableNumber(value: any) {
  if (value === null || typeof value === 'undefined' || value === '') {
    return null;
  }
  const numberValue = Number(value);
  return Number.isFinite(numberValue) ? numberValue : null;
}

function asArray(value: any) {
  return Array.isArray(value) ? value : [];
}

function buildContributionInviteMatches({
  actionObj,
  invite,
  inviteId,
  status
}: {
  actionObj: Record<string, any>;
  invite?: Record<string, any> | null;
  inviteId: number;
  status?: 'pending' | 'accepted' | 'declined' | 'revoked' | 'left';
}) {
  if (Number(actionObj.id || 0) === inviteId) return true;
  const acceptedMembership =
    status === 'accepted' || Number(invite?.acceptedAt || 0) > 0;
  if (!acceptedMembership) return false;
  const currentMembershipKey =
    getBuildContributionInviteMembershipKey(actionObj);
  const updatedMembershipKey = getBuildContributionInviteMembershipKey(invite);
  return Boolean(
    currentMembershipKey && currentMembershipKey === updatedMembershipKey
  );
}

function normalizeInviteEventTimeMs(value?: number) {
  const normalized = Number(value || 0);
  if (!normalized) return 0;
  return normalized > 1000000000000 ? normalized : normalized * 1000;
}

function updateBuildContributionInviteNotification(
  state: any,
  {
    invite,
    inviteId,
    status,
    eventTimeMs
  }: {
    invite?: Record<string, any> | null;
    inviteId: number;
    status?: 'pending' | 'accepted' | 'declined' | 'revoked' | 'left';
    eventTimeMs?: number;
  }
) {
  const resolvedInviteId = Number(invite?.id || inviteId || 0);
  if (!resolvedInviteId || !state?.notiObj) return state;

  const incomingEventTimeMs = Math.max(
    normalizeInviteEventTimeMs(eventTimeMs),
    normalizeInviteEventTimeMs(Number(invite?.acceptedAt || 0)),
    normalizeInviteEventTimeMs(Number(invite?.declinedAt || 0)),
    normalizeInviteEventTimeMs(Number(invite?.revokedAt || 0)),
    normalizeInviteEventTimeMs(Number(invite?.leftAt || 0)),
    normalizeInviteEventTimeMs(Number(invite?.createdAt || 0))
  );

  const hasAcceptedAt = Object.prototype.hasOwnProperty.call(
    invite || {},
    'acceptedAt'
  );
  const hasDeclinedAt = Object.prototype.hasOwnProperty.call(
    invite || {},
    'declinedAt'
  );
  const hasRevokedAt = Object.prototype.hasOwnProperty.call(
    invite || {},
    'revokedAt'
  );
  const hasLeftAt = Object.prototype.hasOwnProperty.call(
    invite || {},
    'leftAt'
  );
  const invitePatch = {
    ...(invite?.buildId ? { buildId: Number(invite.buildId) } : {}),
    ...(invite?.userId ? { userId: Number(invite.userId) } : {}),
    acceptedAt: hasAcceptedAt
      ? Number(invite?.acceptedAt || 0)
      : status === 'accepted'
        ? 1
        : 0,
    declinedAt: hasDeclinedAt
      ? Number(invite?.declinedAt || 0)
      : status === 'declined'
        ? 1
        : 0,
    revokedAt: hasRevokedAt
      ? Number(invite?.revokedAt || 0)
      : status === 'revoked'
        ? 1
        : 0,
    leftAt: hasLeftAt
      ? Number(invite?.leftAt || 0)
      : status === 'left'
        ? 1
        : 0
  };
  let changed = false;
  const nextNotiObj: Record<string, any> = { ...state.notiObj };

  for (const [userId, notiState] of Object.entries<any>(state.notiObj)) {
    const notifications = Array.isArray(notiState?.notifications)
      ? notiState.notifications
      : null;
    if (!notifications) continue;

    let notificationsChanged = false;
    const nextNotifications = notifications.map((notification: any) => {
      const actionObj = notification?.actionObj || {};
      if (
        actionObj.contentType !== 'buildContributionInvite' ||
        !buildContributionInviteMatches({
          actionObj,
          invite,
          inviteId: resolvedInviteId,
          status
        })
      ) {
        return notification;
      }
      const appliedEventTimeMs = actionObj.__inviteEventTimeMs
        ? Number(actionObj.__inviteEventTimeMs)
        : Math.max(
            normalizeInviteEventTimeMs(Number(actionObj.acceptedAt || 0)),
            normalizeInviteEventTimeMs(Number(actionObj.declinedAt || 0)),
            normalizeInviteEventTimeMs(Number(actionObj.revokedAt || 0)),
            normalizeInviteEventTimeMs(Number(actionObj.leftAt || 0)),
            normalizeInviteEventTimeMs(Number(actionObj.createdAt || 0))
          );
      if (appliedEventTimeMs > incomingEventTimeMs) {
        return notification;
      }
      const actionInviteId = Number(actionObj.id || 0);
      const nextActionObj = {
        ...actionObj,
        ...invitePatch,
        id: actionInviteId || resolvedInviteId,
        __inviteEventTimeMs: incomingEventTimeMs
      };
      if (shallowEqualObject(actionObj, nextActionObj)) {
        return notification;
      }
      notificationsChanged = true;
      return {
        ...notification,
        actionObj: nextActionObj
      };
    });

    if (notificationsChanged) {
      changed = true;
      nextNotiObj[userId] = {
        ...notiState,
        notifications: nextNotifications
      };
    }
  }

  if (!changed) return state;
  return {
    ...state,
    notiObj: nextNotiObj
  };
}

export default function NotiReducer(
  state: any,
  action: {
    type: string;
    [key: string]: any;
  }
) {
  switch (action.type) {
    case 'CHANGE_SOCKET_STATUS':
      return {
        ...state,
        socketConnected: action.connected
      };
    case 'CHAT_SUBJECT_CHANGE':
      return {
        ...state,
        currentChatSubject: {
          ...state.currentChatSubject,
          ...action.subject
        }
      };
    case 'CHECK_VERSION':
      return {
        ...state,
        versionMatch: action.data.match,
        updateDetail: action.data.updateDetail
      };
    case 'COLLECT_REWARDS': {
      // The receipt takes its place in the rewards snapshot order. A snapshot
      // requested after the claim began may already report a newer award, so
      // it keeps ownership of the pending totals and rows. Otherwise everything
      // the current (older) snapshot shows as pending was claimed by this
      // transaction, and older reads still in flight are retired.
      const prevUserState = state.notiObj[action.userId];
      if (
        !(Number(action.requestOrder) > 0) ||
        action.requestOrder < (prevUserState?.rewardsRequestOrder || 0)
      ) {
        return state;
      }
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...prevUserState,
            rewardsRequestOrder: action.requestOrder,
            rewards: Array.isArray(prevUserState?.rewards)
              ? prevUserState.rewards.map((reward: any) =>
                  reward?.isPendingVault
                    ? { ...reward, isPendingVault: false, claimed: 1 }
                    : reward
                )
              : prevUserState?.rewards,
            totalRewardedTwinkles: 0,
            totalRewardedTwinkleCoins: 0,
            unclaimedVaultXP: 0,
            unclaimedVaultCount: 0
          }
        }
      };
    }
    case 'APPLY_RECOMMENDATION_RESPONSE': {
      // The canonical Thanks ♥ / reply state merges into matching rows by
      // recommendationId; row ids (feed cursors like `vault:1`), order and
      // pagination are untouched. The confirmed response is also kept, so a
      // Rewards read that started before it (a background Collect refresh,
      // or a page not loaded yet) can never revert it.
      const response = action.response;
      const recommendationId = Number(response?.recommendationId);
      if (!(recommendationId > 0)) return state;
      const prevUserState = state.notiObj[action.userId] || {};
      const rewards = mergeResponseIntoRewards(
        prevUserState.rewards,
        response
      );
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...prevUserState,
            rewards,
            confirmedRecommendationResponses: {
              ...prevUserState.confirmedRecommendationResponses,
              [recommendationId]: {
                response,
                confirmedAt: Number(action.confirmedAt) || 0
              }
            }
          }
        }
      };
    }
    case 'MARK_RECOMMENDATION_RESPONSE_INELIGIBLE': {
      const recommendationId = Number(action.recommendationId);
      const prevUserState = state.notiObj[action.userId] || {};
      if (
        !(recommendationId > 0) ||
        prevUserState.ineligibleRecommendationIds?.[recommendationId]
      ) {
        return state;
      }
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...prevUserState,
            ineligibleRecommendationIds: {
              ...prevUserState.ineligibleRecommendationIds,
              [recommendationId]: true
            }
          }
        }
      };
    }
    case 'INVALIDATE_BUILD_RECOMMENDATION_RESPONSES': {
      const buildId = Number(action.buildId);
      if (!(buildId > 0)) return state;
      const notiObj = { ...state.notiObj };
      for (const key of Object.keys(notiObj)) {
        const prevUserState = notiObj[key] || {};
        notiObj[key] = {
          ...prevUserState,
          rewards: clearBuildResponsesInRewards(prevUserState.rewards, buildId),
          responseOwnershipChangedBuildIds: {
            ...prevUserState.responseOwnershipChangedBuildIds,
            [buildId]: true
          }
        };
      }
      return { ...state, notiObj };
    }
    case 'INCREASE_NUM_NEW_NOTIS':
      return {
        ...state,
        numNewNotis: state.numNewNotis + 1
      };
    case 'INCREASE_NUM_NEW_POSTS':
      return {
        ...state,
        numNewPosts: state.numNewPosts + 1
      };
    case 'SET_NUM_NEW_POSTS':
      return {
        ...state,
        numNewPosts: Math.max(0, Number(action.numNewPosts || 0))
      };
    case 'LOAD_MORE_NOTIFICATIONS':
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...state.notiObj[action.userId],
            notifications: (
              state.notiObj[action.userId]?.notifications || []
            ).concat(action.notifications),
            loadMore: action.loadMoreNotifications
          }
        }
      };
    case 'LOAD_NOTIFICATIONS': {
      const prevUserState = state.notiObj[action.userId];
      // GET /notification also reports vault totals so the bell can glow
      // before Rewards loads. Once a /notification/rewards snapshot (with its
      // request ordering) exists, it alone owns those totals.
      const hydrateVault =
        !prevUserState?.rewardsRequestOrder &&
        typeof action.unclaimedVaultXP === 'number' &&
        typeof action.unclaimedVaultCount === 'number';
      return {
        ...state,
        currentChatSubject: action.currentChatSubject,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...prevUserState,
            notifications: action.notifications,
            loadMore: action.loadMoreNotifications,
            ...(hydrateVault
              ? {
                  unclaimedVaultXP: action.unclaimedVaultXP,
                  unclaimedVaultCount: action.unclaimedVaultCount
                }
              : {})
          }
        },
        numNewNotis: action.preserveUnreadCount ? state.numNewNotis : 0,
        notificationsLoaded: true
      };
    }
    case 'UPDATE_BUILD_CONTRIBUTION_INVITE_NOTIFICATION':
      return updateBuildContributionInviteNotification(state, {
        invite: action.invite,
        inviteId: action.inviteId,
        status: action.status,
        eventTimeMs: action.eventTimeMs
      });
    case 'LOAD_REWARDS': {
      if (action.requestOrder < (state.notiObj[action.userId]?.rewardsRequestOrder || 0)) return state;
      const confirmedResponses =
        state.notiObj[action.userId]?.confirmedRecommendationResponses;
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...state.notiObj[action.userId],
            // writes confirmed after this read started win over its rows
            rewards: overlayConfirmedResponses(
              action.rewards,
              confirmedResponses,
              action.responseReadClock
            ),
            confirmedRecommendationResponses: pruneConfirmedResponses(
              confirmedResponses,
              action.responseReadClock
            ),
            rewardsRequestOrder: action.requestOrder,
            unreadRecommendationId: action.unreadRecommendationId,
            unreadRoyaltyId: Number(action.unreadRoyaltyId) || 0,
            totalRewardedTwinkles: action.totalRewardedTwinkles,
            totalRewardedTwinkleCoins: action.totalRewardedTwinkleCoins,
            unclaimedVaultXP: Number(action.unclaimedVaultXP) || 0,
            unclaimedVaultCount: Number(action.unclaimedVaultCount) || 0,
            loadMoreRewards: action.loadMoreRewards
          }
        }
      };
    }
    case 'LOAD_MORE_REWARDS':
      // Vault rows keep their IDs and timestamps through collection, so a
      // matching cursor alone cannot tell a stale page from a current one.
      // The page belongs only to the first-page snapshot it was requested from.
      if (
        state.notiObj[action.userId]?.rewardsRequestOrder !==
          action.snapshotOrder ||
        state.notiObj[action.userId]?.rewards?.at(-1)?.id !== action.afterId
      ) {
        return state;
      }
      return {
        ...state,
        notiObj: {
          ...state.notiObj,
          [action.userId]: {
            ...state.notiObj[action.userId],
            rewards: state.notiObj[action.userId].rewards.concat(
              overlayConfirmedResponses(
                action.data.rewards || [],
                state.notiObj[action.userId]
                  .confirmedRecommendationResponses,
                action.data.responseReadClock
              ) || []
            ),
            loadMoreRewards: action.data.loadMore
          }
        }
      };
    case 'LOAD_RANKS':
      // Guard the four rankings arrays: a malformed-but-2xx /user/leaderBoard
      // response (e.g. an HTML/empty body from a proxy/crawler middlebox) gets
      // destructured into `undefined` fields upstream, and Rankings reads
      // `.length` on each unconditionally. Coerce to [] so bad payloads can
      // never seat `undefined` into shared state and crash the tab.
      return {
        ...state,
        allRanks: asArray(action.all),
        top30s: asArray(action.top30s),
        allMonthly: asArray(action.allMonthly),
        top30sMonthly: asArray(action.top30sMonthly),
        myMonthlyRank: action.myMonthlyRank,
        myAllTimeRank: action.myAllTimeRank,
        myAllTimeXP: action.myAllTimeXP,
        myMonthlyXP: action.myMonthlyXP,
        rankingsLoaded: true,
        rankingsTwinkleXP:
          nullableNumber(action.rankingsTwinkleXP) ??
          nullableNumber(action.myAllTimeXP),
        rankingsUserId: Number(action.userId || 0) || null
      };
    case 'RESET_NUM_NEW_POSTS':
      return {
        ...state,
        numNewPosts: 0
      };
    case 'RESET_NUM_NEW_NOTIS':
      if (state.numNewNotis === 0) return state;
      return {
        ...state,
        numNewNotis: 0
      };
    case 'SET_DAILY_REWARD_MODAL_SHOWN':
      return {
        ...state,
        dailyRewardModalShown: action.shown
      };
    case 'SET_DAILY_BONUS_MODAL_SHOWN':
      return {
        ...state,
        dailyBonusModalShown: action.shown
      };
    case 'SET_REWARDS_TIMEOUT_EXECUTED':
      return {
        ...state,
        rewardsTimeoutExecuted: action.executed
      };
    case 'SHOW_UPDATE_NOTICE':
      return {
        ...state,
        updateNoticeShown: action.shown
      };
    case 'UPDATE_TODAY_STATS':
      return mergeTodayStats(state, action.newStats);
    case 'APPLY_TODAY_STATS_PROGRESS':
      // Canonical progress patches can unlock Today Stats rendering before
      // the full /notification/today hydrate finishes.
      return mergeTodayStats(state, action.newStats, { loaded: true });
    case 'HYDRATE_TODAY_STATS':
      return mergeTodayStats(state, action.todayStats, {
        loaded: true,
        loading: false
      });
    case 'SET_TODAY_STATS_LOADING':
      return mergeTodayStats(state, {}, { loading: action.loading });
    case 'RESET_TODAY_STATS':
      return {
        ...state,
        todayStats: {
          aiCallDuration: 0,
          aiUsagePolicy: null,
          myAchievementsObj: {},
          achievedDailyGoals: [],
          dailyTaskStatus: null,
          dailyTaskStreak: 0,
          dailyTaskBestStreak: 0,
          dailyQuestionCompleted: false,
          loaded: false,
          loading: true,
          xpEarned: 0,
          coinsEarned: 0,
          kpGainedToday: 0,
          showXPRankings: false,
          todayXPRankingLoaded: false,
          todayXPRanking: [],
          todayXPRankingHasMore: false
        }
      };
    default:
      return state;
  }
}
