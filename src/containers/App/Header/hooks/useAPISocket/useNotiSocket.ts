import { useEffect, useRef } from 'react';
import { socket } from '~/constants/sockets/api';
import { User } from '~/types';
import { useToast } from '~/contexts/Toast';
import { getAchievementBadge } from '~/components/AchievementItem/achievementBadges';
import { achievementTypeToId } from '~/constants/defaultValues';
import {
  useHomeContext,
  useKeyContext,
  useMissionContext,
  useNotiContext,
  useAppContext,
  useContentContext,
  useManagementContext
} from '~/contexts';
import {
  getHomeFeedBroadcastCheckDelayMs,
  getNewestFeedLastInteraction,
  getTopHomeFeedIds,
  shouldRunHomeBroadcastFeedCheck
} from '~/helpers/homeFeedFreshness';
import {
  clearAchievementProgressEventMemory,
  consumeAchievementProgressEvent
} from './achievementProgressEventDedupe';
import { extractLiveCommentFields } from '~/helpers/liveComments';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { readMaxRecommenderLevel } from '~/helpers/contentPermissions';
import {
  createRecommendationRefresher,
  readRecommendationTarget,
  recommendationRootTypeMatches,
  type RecommendationTarget
} from '~/helpers/recommendationInvalidation';
interface AdminTelemetryEvent {
  message?: string;
  notifyAdmin?: boolean;
  timestamp?: number;
}

export default function useNotiSocket({
  onUpdateMyXp,
  pathname
}: {
  onUpdateMyXp: () => void;
  pathname?: string;
}) {
  const onUpdateMyXpRef = useRef(onUpdateMyXp);
  onUpdateMyXpRef.current = onUpdateMyXp;

  const userId = useKeyContext((v) => v.myState.userId);
  const onAddAdminTelemetry = useManagementContext(
    (v) => v.actions.onAddAdminTelemetry
  );
  const onAttachReward = useContentContext((v) => v.actions.onAttachReward);
  const onCloseContent = useContentContext((v) => v.actions.onCloseContent);
  const onEditContent = useContentContext((v) => v.actions.onEditContent);
  const onIncreaseNumNewNotis = useNotiContext(
    (v) => v.actions.onIncreaseNumNewNotis
  );
  const category = useHomeContext((v) => v.state.category);
  const subFilter = useHomeContext((v) => v.state.subFilter);
  const displayOrder = useHomeContext((v) => v.state.displayOrder);
  const feeds = useHomeContext((v) => v.state.feeds);
  const onSetFeedsOutdated = useHomeContext(
    (v) => v.actions.onSetFeedsOutdated
  );
  const numNewPosts = useNotiContext((v) => v.state.numNewPosts);
  const onSetNumNewPosts = useNotiContext((v) => v.actions.onSetNumNewPosts);
  const onLikeContent = useContentContext((v) => v.actions.onLikeContent);
  const onLoadNotifications = useNotiContext(
    (v) => v.actions.onLoadNotifications
  );
  const onLoadRewards = useNotiContext((v) => v.actions.onLoadRewards);
  const onOpenContent = useContentContext((v) => v.actions.onOpenContent);
  const onRecommendContent = useContentContext(
    (v) => v.actions.onRecommendContent
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onUpdateAchievementUnlockStatus = useAppContext(
    (v) => v.user.actions.onUpdateAchievementUnlockStatus
  );
  const onSetRewardsTimeoutExecuted = useNotiContext(
    (v) => v.actions.onSetRewardsTimeoutExecuted
  );
  const onUpdateMissionAttempt = useMissionContext(
    (v) => v.actions.onUpdateMissionAttempt
  );
  const onUploadComment = useContentContext((v) => v.actions.onUploadComment);
  const onUploadReply = useContentContext((v) => v.actions.onUploadReply);
  const getContentStateSnapshot = useContentContext(
    (v) => v.getContentStateSnapshot
  );

  const checkIfHomeOutdated = useAppContext(
    (v) => v.requestHelpers.checkIfHomeOutdated
  );
  const countNewFeeds = useAppContext((v) => v.requestHelpers.countNewFeeds);
  const fetchNotifications = useAppContext(
    (v) => v.requestHelpers.fetchNotifications
  );
  const loadContent = useAppContext((v) => v.requestHelpers.loadContent);
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  const loadRewards = useAppContext((v) => v.requestHelpers.loadRewards);
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  const categoryRef = useRef(category);
  categoryRef.current = category;
  const subFilterRef = useRef(subFilter);
  subFilterRef.current = subFilter;
  const displayOrderRef = useRef(displayOrder);
  displayOrderRef.current = displayOrder;
  const feedsRef = useRef(feeds);
  feedsRef.current = feeds;
  const numNewPostsRef = useRef(numNewPosts);
  numNewPostsRef.current = numNewPosts;
  const pathnameRef = useRef(pathname);
  pathnameRef.current = pathname;
  const newPostVerifyTimerRef = useRef<number | null>(null);
  const verifySeqRef = useRef(0);

  const showToast = useToast();
  const achievementsObj = useAppContext((v) => v.user.state.achievementsObj);
  const achievementsObjRef = useRef(achievementsObj);
  achievementsObjRef.current = achievementsObj;
  const unlockedAchievementIds = useKeyContext(
    (v) => v.myState.unlockedAchievementIds
  );
  const unlockedAchievementIdsRef = useRef(unlockedAchievementIds);
  unlockedAchievementIdsRef.current = unlockedAchievementIds;
  // Last progress value seen per achievement type. Doubles as a dedup guard and
  // the baseline for the "+delta" the user just gained.
  const progressByTypeRef = useRef<Record<string, number>>({});

  // Clear the per-type progress cache on account switch in the same tab, so user
  // B never inherits user A's dedup/baseline values (which would wrongly
  // suppress a toast or animate from A's old value).
  useEffect(() => {
    progressByTypeRef.current = {};
    clearAchievementProgressEventMemory();
  }, [userId]);

  useEffect(() => {
    let active = true;
    const pendingEdits = new Map<string, object>();
    socket.on('build_deleted', handleBuildDeleted);
    socket.on('content_closed', handleContentClose);
    socket.on('content_edited', handleEditContent);
    socket.on('content_opened', handleContentOpen);
    socket.on('achievement_progress', handleAchievementProgress);
    socket.on('mission_rewards_received', handleMissionRewards);
    socket.on('new_notification_received', handleNewNotification);
    socket.on('admin_telemetry_received', handleAdminTelemetry);
    socket.on('new_post_uploaded', handleNewPost);
    socket.on('new_reward_posted', handleNewReward);
    async function refreshRecommendationRewards() {
      if (!userId) return;
      try {
        // loadRewards never joins an in-flight GET, so a read that started
        // before another tab's claim cannot stand in for this refresh.
        const data = await loadRewards({ userId });
        if (userId === userIdRef.current) onLoadRewards({ ...data, userId });
      } catch (error) {
        if (isAccountChangedError(error)) return;
        console.error('Could not refresh recommendation rewards', error);
      }
    }
    // Another tab collected (or a reward was earned). The rewards GET carries
    // only pending totals, so spendable balances are reconciled separately:
    // a coins-only claim reports `xpChanged: false` yet still moves Coins.
    function handleRecommendationRewardsChanged(event?: {
      xpChanged?: boolean;
    }) {
      if (!userId) return;
      if (event?.xpChanged) onUpdateMyXpRef.current();
      handleUpdateMyCoins();
      void refreshRecommendationRewards();
    }
    if (socket.connected) void refreshRecommendationRewards();
    socket.on('connect', refreshRecommendationRewards);
    socket.on(
      'recommendation_rewards_changed',
      handleRecommendationRewardsChanged
    );
    // Recommendation changes are invalidations: refetch the viewer-aware
    // detail (never trust broadcast rows, which lack the viewer's own
    // private-note fields and may predate a privacy change).
    const recommendationRefresher = createRecommendationRefresher<any>({
      // its own transport request: never a detail read that predates the
      // event (an identical GET already in flight would otherwise be joined)
      load: (target: RecommendationTarget) =>
        loadContent({ ...target, uncoalesced: true }),
      apply: applyRefreshedRecommendations,
      isViewerCurrent: (viewerId: number) =>
        active && Number(userIdRef.current || 0) === viewerId
    });
    socket.on('recommendations_invalidated_v1', handleRecommendationsInvalidated);
    // legacy event during rollout: same invalidation, attached rows ignored
    socket.on('new_recommendation_posted', handleRecommendationsInvalidated);

    return function cleanUp() {
      active = false;
      verifySeqRef.current += 1;
      if (newPostVerifyTimerRef.current !== null) {
        window.clearTimeout(newPostVerifyTimerRef.current);
        newPostVerifyTimerRef.current = null;
      }
      recommendationRefresher.clear();
      socket.off('achievement_progress', handleAchievementProgress);
      socket.off('build_deleted', handleBuildDeleted);
      socket.off('content_closed', handleContentClose);
      socket.off('content_edited', handleEditContent);
      socket.off('content_opened', handleContentOpen);
      socket.off('mission_rewards_received', handleMissionRewards);
      socket.off('admin_telemetry_received', handleAdminTelemetry);
      socket.off('new_notification_received', handleNewNotification);
      socket.off('new_post_uploaded', handleNewPost);
      socket.off('new_reward_posted', handleNewReward);
      socket.off('connect', refreshRecommendationRewards);
      socket.off(
        'recommendation_rewards_changed',
        handleRecommendationRewardsChanged
      );
      socket.off(
        'recommendations_invalidated_v1',
        handleRecommendationsInvalidated
      );
      socket.off('new_recommendation_posted', handleRecommendationsInvalidated);
    };

    function handleAdminTelemetry(event: AdminTelemetryEvent | string) {
      const message = typeof event === 'string' ? event : event?.message;
      if (!message) return;
      const timestamp =
        typeof event === 'object' && Number(event.timestamp) > 0
          ? Number(event.timestamp)
          : Date.now();
      onAddAdminTelemetry({
        message,
        notifyAdmin:
          typeof event === 'object' ? Boolean(event.notifyAdmin) : false,
        timestamp
      });
    }

    async function handleBuildDeleted({ buildIds }: { buildIds?: number[] }) {
      if (!userId || !Array.isArray(buildIds) || buildIds.length === 0) {
        return;
      }
      const {
        currentChatSubject,
        loadMoreNotifications,
        notifications,
        unclaimedVaultXP,
        unclaimedVaultCount
      } = await fetchNotifications({ fromWriter: true });
      onLoadNotifications({
        currentChatSubject,
        loadMoreNotifications,
        notifications,
        unclaimedVaultXP,
        unclaimedVaultCount,
        preserveUnreadCount: true,
        userId
      });
    }

    function handleContentClose({
      contentId,
      contentType,
      closedBy
    }: {
      contentId: number;
      contentType: string;
      closedBy: User;
    }) {
      onCloseContent({ contentId, contentType, userId: closedBy });
    }

    function handleContentOpen({
      contentId,
      contentType
    }: {
      contentId: number;
      contentType: string;
    }) {
      onOpenContent({ contentId, contentType });
    }

    async function handleEditContent({
      contentType,
      contentId,
      newState,
      refresh
    }: {
      contentType: string;
      contentId: number;
      newState: any;
      refresh?: boolean;
    }) {
      const key = contentType + contentId;
      if (!refresh) {
        pendingEdits.delete(key);
        onEditContent({ contentType, contentId, data: newState });
        return;
      }
      if (!userId || !hasContentInState({ contentType, contentId })) return;
      const request = loadContent({ contentType, contentId });
      pendingEdits.set(key, request);
      try {
        const data = await request;
        if (
          !active || pendingEdits.get(key) !== request || !data ||
          data.notFound || data.error || userIdRef.current !== userId
        ) return;
        const cached = getContentStateSnapshot()[key];
        if (cached?.liveObservedAt > data.requestStartedAt) return;
        const patch: Record<string, any> = contentType === 'url'
          ? { description: data.description }
          : contentType === 'subject'
            ? { ...extractLiveCommentFields(data), filePath: data.filePath, fileName: data.fileName,
                fileSize: data.fileSize, thumbUrl: data.thumbUrl ?? null }
            : extractLiveCommentFields(data);
        // A rich edit can clear a cached draft, but only the detail hydration
        // with its request timestamp may populate one.
        if (patch.originalContent != null) delete patch.originalContent;
        onEditContent({ contentType, contentId, data: patch });
      } catch (error) {
        console.error('Could not refresh edited content', error);
      } finally {
        if (pendingEdits.get(key) === request) pendingEdits.delete(key);
      }
    }

    function handleMissionRewards({
      includesCoinReward,
      includesXpReward,
      missionId
    }: {
      includesCoinReward: boolean;
      includesXpReward: boolean;
      missionId: number;
    }) {
      if (includesCoinReward) {
        handleUpdateMyCoins();
      }
      if (includesXpReward) {
        onUpdateMyXpRef.current();
      }
      onUpdateMissionAttempt({
        missionId,
        newState: { status: 'pass', tryingAgain: false }
      });
    }

    function handleNewNotification({
      type,
      achievementType,
      isAchievementUnlocked,
      likes,
      target
    }: {
      type: string;
      achievementType: string;
      isAchievementUnlocked: boolean;
      likes: any[];
      target: any;
    }) {
      if (type === 'achievement') {
        onUpdateAchievementUnlockStatus({
          userId,
          achievementType,
          isUnlocked: isAchievementUnlocked
        });
        if (isAchievementUnlocked) {
          const achievement = achievementsObjRef.current?.[achievementType];
          if (achievement) {
            showToast({
              kind: 'achievement',
              mode: 'unlock',
              title: achievement.title,
              badgeSrc: getAchievementBadge(achievementType),
              ap: achievement.ap,
              linkTo: `/achievements/${achievementType}`,
              duration: 6500
            });
          }
        }
      }
      if (likes) {
        onLikeContent({
          likes,
          contentId: target.contentId,
          contentType: target.contentType
        });
      }
      if (type !== 'achievement' || isAchievementUnlocked) {
        onIncreaseNumNewNotis();
      }
    }

    function handleAchievementProgress({
      type,
      currentValue,
      targetValue,
      eventId
    }: {
      type: string;
      currentValue: number;
      targetValue: number;
      eventId?: string;
    }) {
      if (!type || !targetValue) return;
      // Never show progress for an achievement the user already owns (e.g. Gold
      // can re-enter the server's milestone branch if XP is revoked below 10M
      // then re-earned).
      const achievementId = achievementTypeToId[type];
      if (
        achievementId &&
        unlockedAchievementIdsRef.current?.includes(achievementId)
      ) {
        return;
      }
      const prev = progressByTypeRef.current[type];
      if (prev === currentValue) return;
      if (
        !consumeAchievementProgressEvent({
          userId,
          eventId
        })
      ) {
        return;
      }
      const delta =
        typeof prev === 'number' && currentValue > prev
          ? currentValue - prev
          : undefined;
      progressByTypeRef.current[type] = currentValue;
      const achievement = achievementsObjRef.current?.[type];
      showToast({
        kind: 'achievement',
        mode: 'progress',
        title: achievement?.title || 'Achievement',
        badgeSrc: getAchievementBadge(type),
        currentValue,
        targetValue,
        prevValue: prev,
        delta,
        linkTo: `/achievements/${type}`,
        duration: 5200
      });
    }

    function canRunBroadcastFeedCheck() {
      const currentPathname =
        pathnameRef.current ??
        (typeof window !== 'undefined' ? window.location?.pathname : '');
      const currentVisibility =
        typeof document === 'undefined' ? 'visible' : document.visibilityState;
      return shouldRunHomeBroadcastFeedCheck({
        pathname: currentPathname,
        visibilityState: currentVisibility
      });
    }

    function scheduleCanonicalNewPostCheck() {
      if (displayOrderRef.current !== 'desc') return;
      if (!canRunBroadcastFeedCheck()) return;
      if (newPostVerifyTimerRef.current !== null) return;
      newPostVerifyTimerRef.current = window.setTimeout(() => {
        newPostVerifyTimerRef.current = null;
        void verifyCanonicalNewPosts();
      }, getHomeFeedBroadcastCheckDelayMs());
    }

    async function verifyCanonicalNewPosts() {
      if (!active || displayOrderRef.current !== 'desc') return;
      if (!canRunBroadcastFeedCheck()) return;
      const seq = ++verifySeqRef.current;
      const checkedUserId = userIdRef.current;
      const checkedCategory = categoryRef.current;
      const checkedSubFilter = subFilterRef.current;
      const checkedFeeds = feedsRef.current;
      const newestLastInteraction = getNewestFeedLastInteraction(checkedFeeds);
      const topFeedIds = getTopHomeFeedIds(checkedFeeds);
      const checkedTopIds = topFeedIds.join(',');
      const isCurrent = () =>
        active &&
        verifySeqRef.current === seq &&
        canRunBroadcastFeedCheck() &&
        userIdRef.current === checkedUserId &&
        categoryRef.current === checkedCategory &&
        subFilterRef.current === checkedSubFilter &&
        displayOrderRef.current === 'desc' &&
        getTopHomeFeedIds(feedsRef.current).join(',') === checkedTopIds;

      if (checkedCategory === 'recommended') {
        if (newestLastInteraction <= 0 && topFeedIds.length === 0) return;
        try {
          const outdated = await checkIfHomeOutdated({
            lastInteraction: newestLastInteraction,
            category: checkedCategory,
            subFilter: checkedSubFilter,
            topFeedIds
          });
          if (!isCurrent()) return;
          const flag = Array.isArray(outdated)
            ? outdated.length > 0
            : Boolean(outdated);
          onSetFeedsOutdated(flag);
        } catch {
          // ignore transient errors
        }
        return;
      }

      if (newestLastInteraction <= 0) return;
      try {
        const count = await countNewFeeds({
          lastInteraction: newestLastInteraction
        });
        if (!isCurrent()) return;
        const parsedCount = Number(count);
        if (!Number.isFinite(parsedCount)) return;
        const nextCount = Math.max(0, Math.floor(parsedCount));
        if (nextCount !== numNewPostsRef.current) {
          onSetNumNewPosts(nextCount);
        }
      } catch {
        // ignore transient errors
      }
    }

    function handleNewPost({
      comment,
      target,
      homeFeedVisible
    }: {
      comment?: any;
      target?: any;
      homeFeedVisible?: boolean;
    } = {}) {
      if (comment) {
        if (target?.commentId || target?.replyId) {
          onUploadReply({
            ...target,
            ...comment
          });
        } else {
          onUploadComment({
            contentId: target?.contentId,
            contentType: target?.contentType,
            ...comment
          });
        }
      }
      if (homeFeedVisible === false) return;
      scheduleCanonicalNewPostCheck();
    }

    function handleRecommendationsInvalidated(event?: {
      target?: { contentId?: number; contentType?: string; rootType?: string };
    }) {
      const target = readRecommendationTarget(event?.target);
      // only targets this tab displays; others load fresh when opened
      if (!target || !hasContentInState(target)) return;
      void recommendationRefresher.invalidate(Number(userId || 0), target);
    }

    function applyRefreshedRecommendations(
      target: RecommendationTarget,
      data: any
    ) {
      if (!data || data.notFound || !Array.isArray(data.recommendations)) {
        return;
      }
      const maxRecommenderLevel = readMaxRecommenderLevel(data);
      // onRecommendContent derives the protection level from the complete
      // list (0 when the last pick is withdrawn) unless the detail names one
      // the pass discriminator travels with the rows (a mission pass never
      // patches the achievement pass with the same id), and the read's issue
      // time lets the store discard detail completions older than it
      onRecommendContent({
        recommendations: data.recommendations,
        ...(maxRecommenderLevel !== undefined ? { maxRecommenderLevel } : {}),
        contentId: target.contentId,
        contentType: target.contentType,
        ...(target.rootType ? { rootType: target.rootType } : {}),
        ...(typeof data.requestStartedAt === 'number'
          ? { observedAt: data.requestStartedAt }
          : {})
      });
    }

    function hasContentInState(target: {
      contentId: number;
      contentType: string;
      rootType?: string;
    }) {
      const { contentId, contentType } = target;
      const targetKey = `${contentType}${contentId}`;
      const currentContentState = getContentStateSnapshot();
      if (
        currentContentState[targetKey] &&
        recommendationRootTypeMatches(
          target,
          currentContentState[targetKey].rootType
        )
      ) {
        return true;
      }
      if (contentType === 'comment') {
        return commentExistsInState(Number(contentId));
      }
      return Object.values(currentContentState).some((value: any) => {
        if (!value || typeof value !== 'object') return false;
        if (
          value.contentType === contentType &&
          Number(value.contentId) === Number(contentId) &&
          recommendationRootTypeMatches(target, value.rootType)
        ) {
          return true;
        }
        if (
          contentType === 'subject' &&
          Array.isArray(value.subjects) &&
          value.subjects.some(
            (subject: any) => Number(subject?.id) === Number(contentId)
          )
        ) {
          return true;
        }
        return false;
      });
    }

    function commentExistsInState(commentId: number) {
      const id = Number(commentId);
      const currentContentState = getContentStateSnapshot();
      return Object.values(currentContentState).some((value: any) =>
        commentIsNested(value, id, new Set<any>())
      );
    }

    function commentIsNested(
      container: any,
      commentId: number,
      visited: Set<any>
    ): boolean {
      if (!container || typeof container !== 'object' || visited.has(container))
        return false;
      visited.add(container);

      if (
        (!container.contentType || container.contentType === 'comment') &&
        Number(container.id) === commentId
      ) {
        return true;
      }

      if (
        Array.isArray(container.comments) &&
        container.comments.some((comment: any) =>
          commentIsNested(comment, commentId, visited)
        )
      ) {
        return true;
      }

      if (
        Array.isArray(container.replies) &&
        container.replies.some((reply: any) =>
          commentIsNested(reply, commentId, visited)
        )
      ) {
        return true;
      }

      if (
        Array.isArray(container.subjects) &&
        container.subjects.some((subject: any) =>
          commentIsNested(subject, commentId, visited)
        )
      ) {
        return true;
      }

      if (container.targetObj && typeof container.targetObj === 'object') {
        if (
          Object.values(container.targetObj).some((value: any) =>
            commentIsNested(value, commentId, visited)
          )
        ) {
          return true;
        }
      }

      if (container.rootObj && typeof container.rootObj === 'object') {
        if (commentIsNested(container.rootObj, commentId, visited)) {
          return true;
        }
      }

      return false;
    }

    async function handleNewReward({
      target,
      reward,
      receiverId
    }: {
      target: any;
      reward: any;
      receiverId: number;
    }) {
      if (reward.rewarderId !== userId) {
        onAttachReward({
          reward,
          contentId: target.contentId,
          contentType: target.contentType
        });
      }
      if (receiverId === userId) {
        onSetRewardsTimeoutExecuted(false);

        const {
          currentChatSubject,
          loadMoreNotifications,
          notifications,
          unclaimedVaultXP,
          unclaimedVaultCount
        } = await fetchNotifications({ userId });
        const rewardsData = await loadRewards({ userId });
        if (userId !== userIdRef.current) return;

        onLoadRewards({ ...rewardsData, userId });
        onLoadNotifications({
          currentChatSubject,
          loadMoreNotifications,
          notifications,
          unclaimedVaultXP,
          unclaimedVaultCount,
          userId
        });
      }
    }

    function handleUpdateMyCoins() {
      void applyCanonicalCoinsAndReconcile({
        loadCoins,
        onSetUserState,
        userId
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
}
