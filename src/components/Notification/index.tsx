import React, { useEffect, useRef, useState } from 'react';
import MainFeeds from './MainFeeds';
import TodayStats from './TodayStats';
import ErrorBoundary from '~/components/ErrorBoundary';
import FilterBar from '~/components/FilterBar';
import Loading from '~/components/Loading';
import { container, notiFilterBar } from './Styles';
import {
  useAppContext,
  useNotiContext,
  useViewContext,
  useKeyContext
} from '~/contexts';
import { scrollPositions, isRewardCollected } from '~/constants/state';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { hasUnreadRewardReceipts } from '~/helpers/rewardRoyalties';
import {
  buildTodayStatsFromResponse,
  buildTodayStatsForNextDay,
  isMobile,
  toValidNextDayTimeStamp
} from '~/helpers';
const deviceIsMobile = isMobile(navigator);
const newsLabel = 'News';
const rankingsLabel = 'Rankings';

export default function Notification({
  className,
  location,
  style,
  trackScrollPosition
}: {
  className?: string;
  location?: string;
  style?: React.CSSProperties;
  trackScrollPosition?: boolean;
}) {
  const ContainerRef: React.RefObject<any> = useRef(null);
  const getCurrentNextDayTimeStamp = useAppContext(
    (v) => v.requestHelpers.getCurrentNextDayTimeStamp
  );
  const fetchNotifications = useAppContext(
    (v) => v.requestHelpers.fetchNotifications
  );
  const fetchTodayStats = useAppContext(
    (v) => v.requestHelpers.fetchTodayStats
  );
  const loadRewards = useAppContext((v) => v.requestHelpers.loadRewards);
  const userId = useKeyContext((v) => v.myState.userId);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const myNotiState = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId] : null
  );
  const numNewNotis = useNotiContext((v) => v.state.numNewNotis);
  const notificationsLoaded = useNotiContext(
    (v) => v.state.notificationsLoaded
  );
  const onLoadNotifications = useNotiContext(
    (v) => v.actions.onLoadNotifications
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const onHydrateTodayStats = useNotiContext(
    (v) => v.actions.onHydrateTodayStats
  );
  const dailyRewardModalShown = useNotiContext(
    (v) => v.state.dailyRewardModalShown
  );
  const onLoadRewards = useNotiContext((v) => v.actions.onLoadRewards);
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const loadingNotificationRef = useRef(false);
  const rewardsTimeoutExecuted = useNotiContext(
    (v) => v.state.rewardsTimeoutExecuted
  );
  const rewardsTimeoutExecutedRef = useRef(rewardsTimeoutExecuted);
  const onSetDailyRewardModalShown = useNotiContext(
    (v) => v.actions.onSetDailyRewardModalShown
  );
  const onSetRewardsTimeoutExecuted = useNotiContext(
    (v) => v.actions.onSetRewardsTimeoutExecuted
  );
  const onSetDailyBonusModalShown = useNotiContext(
    (v) => v.actions.onSetDailyBonusModalShown
  );
  const [collectingReward, setCollectingReward] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const userChangedTab = useRef(false);
  const totalRewardedTwinkles = myNotiState?.totalRewardedTwinkles || 0;
  const totalRewardedTwinkleCoins = myNotiState?.totalRewardedTwinkleCoins || 0;
  const unclaimedVaultCount = myNotiState?.unclaimedVaultCount || 0;
  const hasCollectibleRewards =
    unclaimedVaultCount > 0 ||
    totalRewardedTwinkles > 0 ||
    totalRewardedTwinkleCoins > 0;
  const rewards = myNotiState?.rewards || [];
  const unreadRecommendationId = myNotiState?.unreadRecommendationId || 0;
  const unreadRoyaltyId = myNotiState?.unreadRoyaltyId || 0;
  const hasUnreadReceipts = hasUnreadRewardReceipts({
    unreadRecommendationId,
    unreadRoyaltyId
  });
  const loadMoreRewards = myNotiState?.loadMoreRewards || false;
  const notifications = myNotiState?.notifications || [];
  const [activeTab, setActiveTab] = useState(
    notifications?.length > 0 ? 'notification' : 'rankings'
  );
  const activeFeedTab = userId ? activeTab : 'rankings';
  const activeTabRef = useRef(activeTab);
  const loadMoreNotifications = myNotiState?.loadMore || false;
  const todayStats = useNotiContext((v) => v.state.todayStats);
  const [isDailyBonusButtonShown, setIsDailyBonusButtonShown] = useState(
    !AI_FEATURES_DISABLED &&
      !!todayStats.dailyHasBonus &&
      !todayStats.dailyBonusAttempted &&
      todayStats.dailyRewardResultViewed
  );

  useEffect(() => {
    init();
    async function init() {
      const currentNextDayTimeStamp = toValidNextDayTimeStamp(
        await getCurrentNextDayTimeStamp()
      );
      if (currentNextDayTimeStamp === null) return;
      if (
        todayStats?.nextDayTimeStamp &&
        todayStats?.nextDayTimeStamp !== currentNextDayTimeStamp
      ) {
        handleCountdownComplete(currentNextDayTimeStamp);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageVisible, todayStats?.nextDayTimeStamp]);

  useEffect(() => {
    setIsDailyBonusButtonShown(
      !AI_FEATURES_DISABLED &&
        !!todayStats?.dailyHasBonus &&
        !dailyRewardModalShown &&
        !todayStats?.dailyBonusAttempted &&
        !!todayStats?.dailyRewardResultViewed
    );
  }, [
    AI_FEATURES_DISABLED,
    dailyRewardModalShown,
    todayStats?.dailyBonusAttempted,
    todayStats?.dailyRewardResultViewed,
    todayStats?.dailyHasBonus
  ]);

  useEffect(() => {
    rewardsTimeoutExecutedRef.current = rewardsTimeoutExecuted;
  }, [rewardsTimeoutExecuted]);

  useEffect(() => {
    const hasRewards = hasCollectibleRewards;
    const isRewardTabActive = activeTab === 'reward';
    const hasNotifications = notifications.length > 0;
    const isNotificationTabActive = activeTab === 'notification';
    const isHomeWithNotifications = location === 'home' && hasNotifications;
    const hasNewNotifications = numNewNotis > 0;
    if (
      !userChangedTab.current &&
      !(isRewardTabActive && isRewardCollected.current) &&
      userId
    ) {
      let tab = 'rankings';

      if (
        (isRewardTabActive || hasRewards) &&
        (userChangedTab.current || !rewardsTimeoutExecutedRef.current)
      ) {
        tab = 'reward';
      } else if (
        (isNotificationTabActive && hasNotifications) ||
        isHomeWithNotifications ||
        hasNewNotifications
      ) {
        tab = 'notification';
      }

      setActiveTab(tab);
    }
  }, [
    userId,
    hasCollectibleRewards,
    notifications?.length,
    activeTab,
    location,
    numNewNotis
  ]);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    if (!userId || activeFeedTab !== 'reward' || !pageVisible || !hasUnreadReceipts) return;
    const element = ContainerRef.current;
    if (!element) return;
    // The sidebar also mounts on layouts where CSS hides it.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      // Acknowledge exactly the watermarks on screen; zero ones are omitted.
      loadRewards({
        viewedThroughId: unreadRecommendationId,
        viewedThroughRoyaltyId: unreadRoyaltyId,
        userId
      })
        .then((data: any) => {
          if (!checkUserChange(userId)) onLoadRewards({ ...data, userId });
        })
        .catch((error: unknown) => {
          if (isAccountChangedError(error)) return;
          console.error('Could not mark Rewards viewed', error);
        });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [activeFeedTab, checkUserChange, hasUnreadReceipts, loadRewards, onLoadRewards, pageVisible, unreadRecommendationId, unreadRoyaltyId, userId]);

  const timerRef = useRef<any>(null);

  useEffect(() => {
    timerRef.current = setTimeout(() => {
      if (
        activeTabRef.current === 'reward' &&
        !userChangedTab.current &&
        !isRewardCollected.current
      ) {
        setActiveTab('notification');
      }
      onSetRewardsTimeoutExecuted(true);
    }, 5000);

    return () => clearTimeout(timerRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  useEffect(() => {
    onSetDailyRewardModalShown(false);
    onSetDailyBonusModalShown(false);
    userChangedTab.current = false;
    if (activeTab === 'reward') {
      setActiveTab('notification');
    }
    if (!userId) {
      setActiveTab('rankings');
    }
    handleFetchNotifications(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  useEffect(() => {
    if (
      trackScrollPosition &&
      !deviceIsMobile &&
      scrollPositions[`notification-${location}`] &&
      activeFeedTab === 'notification'
    ) {
      setTimeout(() => {
        ContainerRef.current.scrollTop =
          scrollPositions[`notification-${location}`];
      }, 10);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFeedTab]);

  return (
    <ErrorBoundary componentPath="Notification/index">
      <div
        ref={ContainerRef}
        onScroll={handleScroll}
        style={{
          ...(style || {})
        }}
        className={`${container} ${className}`}
      >
        <section
          style={{
            width: '100%',
            marginBottom: '1rem',
            position: 'relative',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {userId && todayStats?.loaded && (
            <TodayStats
              isDailyRewardChecked={!!todayStats?.dailyRewardResultViewed}
              isDailyBonusButtonShown={isDailyBonusButtonShown}
              myAchievementsObj={todayStats?.myAchievementsObj || {}}
              onSetMyAchievementsObj={(myAchievementsObj) => {
                onUpdateTodayStats({
                  newStats: {
                    myAchievementsObj
                  }
                });
              }}
            />
          )}
          <div style={{ position: 'relative' }}>
            {userId && (notificationsLoaded || numNewNotis > 0) && (
              <FilterBar
                bordered
                className={notiFilterBar}
                style={{
                  fontSize: '1.5rem',
                  height: '4.4rem',
                  ...(loadingNotifications && activeTab === 'reward'
                    ? { marginBottom: 0 }
                    : {})
                }}
              >
                <nav
                  className={`${activeFeedTab === 'notification' && 'active'} ${
                    numNewNotis > 0 && 'alert'
                  }`}
                  onClick={() => {
                    userChangedTab.current = true;
                    setActiveTab('notification');
                  }}
                >
                  {newsLabel}
                </nav>
                <nav
                  className={activeFeedTab === 'rankings' ? 'active' : ''}
                  onClick={() => {
                    userChangedTab.current = true;
                    setActiveTab('rankings');
                  }}
                >
                  {rankingsLabel}
                </nav>
                <nav
                  className={`${activeFeedTab === 'reward' ? 'active' : ''} ${
                    hasUnreadReceipts || hasCollectibleRewards
                      ? 'super-alert'
                      : ''
                  }`}
                  onClick={() => {
                    userChangedTab.current = true;
                    setActiveTab('reward');
                  }}
                >
                  Rewards
                  {hasUnreadReceipts && (
                    <span
                      role="img"
                      aria-label="Unread rewards"
                      style={{
                        display: 'inline-block',
                        width: '0.65rem',
                        height: '0.65rem',
                        borderRadius: '50%',
                        backgroundColor: 'var(--tw-karma-star, #f59e0b)'
                      }}
                    />
                  )}
                </nav>
              </FilterBar>
            )}
            <div style={{ position: 'relative' }}>
              <MainFeeds
                collectingReward={collectingReward}
                loadingNotifications={loadingNotifications}
                loadMoreRewardsButton={loadMoreRewards}
                loadMoreNotificationsButton={loadMoreNotifications}
                activeTab={activeFeedTab}
                notifications={notifications}
                onSetCollectingReward={(isCollecting) => {
                  if (isCollecting) {
                    isRewardCollected.current = true;
                    clearTimeout(timerRef.current);
                  }
                  setCollectingReward(isCollecting);
                }}
                rewards={rewards}
                selectNotiTab={() => {
                  userChangedTab.current = true;
                  setActiveTab('notification');
                }}
              />
            </div>
            {loadingNotifications && userId && (
              <Loading
                style={{
                  position: 'absolute',
                  height: 0,
                  top: '8.5rem',
                  zIndex: 1000
                }}
              />
            )}
          </div>
        </section>
      </div>
    </ErrorBoundary>
  );

  async function handleCountdownComplete(newNextDayTimeStamp?: number) {
    onSetDailyRewardModalShown(false);
    const resolvedNextDayTimeStamp = toValidNextDayTimeStamp(
      newNextDayTimeStamp ?? (await getCurrentNextDayTimeStamp())
    );
    if (checkUserChange(userId)) return;
    if (resolvedNextDayTimeStamp === null) {
      console.error('Failed to resolve next day timestamp for Today Stats rollover');
      return;
    }
    onHydrateTodayStats({
      todayStats: buildTodayStatsForNextDay(
        resolvedNextDayTimeStamp,
        todayStats
      )
    });
    if (!userId) return;
    try {
      const todayStatsFromServer = await fetchTodayStats();
      if (checkUserChange(userId)) return;
      onHydrateTodayStats({
        todayStats: buildTodayStatsFromResponse(todayStatsFromServer)
      });
    } catch (error) {
      console.error('Failed to refresh today stats after rollover:', error);
    }
  }

  async function handleFetchNotifications(userId: number | null) {
    if (notifications.length === 0 && userId) {
      try {
        await handleFetchNews(userId);
      } catch (error) {
        console.error(
          'Failed to fetch notifications after multiple attempts:',
          error
        );
      } finally {
        setLoadingNotifications(false);
        loadingNotificationRef.current = false;
      }
    }
  }

  async function handleFetchNews(userId: number) {
    if (!loadingNotificationRef.current) {
      setLoadingNotifications(true);
      loadingNotificationRef.current = true;

      const maxRetries = 3;
      const cooldownMs = 1000;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          // Both reads are bound to this account's credential, so a sign-in
          // from another tab can never fill this panel with its rewards.
          const {
            currentChatSubject,
            loadMoreNotifications,
            notifications,
            unclaimedVaultXP,
            unclaimedVaultCount
          } = await fetchNotifications({ userId });
          const rewardsData = await loadRewards({ userId });
          if (checkUserChange(userId)) break;
          onLoadRewards({ ...rewardsData, userId });
          onLoadNotifications({
            currentChatSubject,
            loadMoreNotifications,
            notifications,
            unclaimedVaultXP,
            unclaimedVaultCount,
            userId
          });

          break;
        } catch (error) {
          if (isAccountChangedError(error)) break;
          console.error(`Attempt ${attempt} failed:`, error);
          if (attempt === maxRetries) {
            throw error;
          }
          // Wait for the cooldown period before the next attempt
          await new Promise((resolve) => setTimeout(resolve, cooldownMs));
        }
      }
    }
  }

  function handleScroll(event: any) {
    if (!trackScrollPosition || activeFeedTab !== 'notification') return;
    scrollPositions[`notification-${location}`] = event.target.scrollTop;
  }
}
