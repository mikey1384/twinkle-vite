import React, { useEffect, useMemo, useState } from 'react';
import Banner from '~/components/Banner';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Rankings from './Rankings';
import NotiItem from './NotiItem';
import SectionHeader from './SectionHeader';
import RewardItem from './RewardItem';
import MyRank from '~/components/MyRank';
import ErrorBoundary from '~/components/ErrorBoundary';
import ScopedTheme from '~/theme/ScopedTheme';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { themedCardBase } from '~/theme/card';
import { useThemedCardVars } from '~/theme/hooks/useThemedCardVars';
import { REWARD_VALUE } from '~/constants/defaultValues';
import { useAppContext, useKeyContext, useNotiContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import useEnsureRankingsLoaded from '~/helpers/hooks/useEnsureRankingsLoaded';
import CollectCard from './RewardsVault/CollectCard';
import RevealModal from './RewardsVault/RevealModal';
import {
  mergeResponseIntoReceipt,
  type RecommendationResponse
} from '~/helpers/recommendationAuthorResponses';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import type { CollectionReceipt } from '~/types/rewardsVault';

export default function MainFeeds({
  activeTab,
  collectingReward,
  loadingNotifications,
  loadMoreNotificationsButton,
  loadMoreRewardsButton,
  notifications,
  onSetCollectingReward,
  rewards,
  selectNotiTab,
  style
}: {
  activeTab: string;
  collectingReward: boolean;
  loadingNotifications: boolean;
  loadMoreNotificationsButton: boolean;
  loadMoreRewardsButton: boolean;
  notifications: any[];
  onSetCollectingReward: (v: boolean) => void;
  rewards: any[];
  selectNotiTab: () => void;
  style?: object;
}) {
  const actionRole = useRoleColor('action', { fallback: 'green' });
  const infoRole = useRoleColor('info', { fallback: 'logoBlue' });
  const linkRole = useRoleColor('link', { fallback: 'logoBlue' });
  const mentionRole = useRoleColor('mention', { fallback: 'passionFruit' });
  const missionRole = useRoleColor('mission', { fallback: 'orange' });
  const recommendationRole = useRoleColor('recommendation', {
    fallback: 'logoBlue'
  });
  const rewardRole = useRoleColor('reward', { fallback: 'pinkOrange' });
  const actionColor = actionRole.colorKey;
  const infoColor = infoRole.colorKey;
  const linkColor = linkRole.colorKey;
  const mentionColor = mentionRole.colorKey;
  const missionColor = missionRole.colorKey;
  const recommendationColor = recommendationRole.colorKey;
  const rewardColor = rewardRole.colorKey;

  const fetchNotifications = useAppContext(
    (v) => v.requestHelpers.fetchNotifications
  );
  const loadMoreNotifications = useAppContext(
    (v) => v.requestHelpers.loadMoreNotifications
  );
  const loadMoreRewards = useAppContext(
    (v) => v.requestHelpers.loadMoreRewards
  );
  const collectRewards = useAppContext((v) => v.requestHelpers.collectRewards);
  const loadRewards = useAppContext((v) => v.requestHelpers.loadRewards);
  const onLoadRewards = useNotiContext((v) => v.actions.onLoadRewards);
  const checkUserChange = useKeyContext((v) => v.helpers.checkUserChange);
  const myAllTimeRank = useNotiContext((v) => v.state.myAllTimeRank);
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleXP = useKeyContext((v) => v.myState.twinkleXP);
  const alertRole = useRoleColor('alert', { fallback: 'gold' });
  const alertColor = alertRole.colorKey;
  const totalRewardedTwinkles = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId]?.totalRewardedTwinkles || 0 : 0
  );
  const totalRewardedTwinkleCoins = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId]?.totalRewardedTwinkleCoins || 0 : 0
  );
  const unclaimedVaultXP = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId]?.unclaimedVaultXP || 0 : 0
  );
  const unclaimedVaultCount = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId]?.unclaimedVaultCount || 0 : 0
  );
  const rewardsRequestOrder = useNotiContext((v) =>
    userId ? v.state?.notiObj?.[userId]?.rewardsRequestOrder || 0 : 0
  );
  const numNewNotis = useNotiContext((v) => v.state.numNewNotis);
  const onCollectRewards = useNotiContext((v) => v.actions.onCollectRewards);
  const onLoadNotifications = useNotiContext(
    (v) => v.actions.onLoadNotifications
  );
  const onLoadMoreNotifications = useNotiContext(
    (v) => v.actions.onLoadMoreNotifications
  );
  const onLoadMoreRewards = useNotiContext((v) => v.actions.onLoadMoreRewards);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [loading, setLoading] = useState(false);
  const [loadingNewFeeds, setLoadingNewFeeds] = useState(false);
  const [collectError, setCollectError] = useState('');
  const [receipt, setReceipt] = useState<CollectionReceipt | null>(null);
  const { loading: rankingsLoading } = useEnsureRankingsLoaded({
    enabled: activeTab === 'rankings' || activeTab === 'reward'
  });

  const { accentColor, cardVars, themeName } = useThemedCardVars({
    role: 'sectionPanel'
  });
  const emptyStateVars = useMemo(
    () =>
      ({
        ...cardVars,
        ['--empty-state-accent' as const]: accentColor
      }) as React.CSSProperties,
    [accentColor, cardVars]
  );
  const emptyStateClass = useMemo(
    () =>
      css`
        ${themedCardBase};
        padding: 1.6rem 2rem;
        background: #fff;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        color: ${Color.darkerGray()};
        font-size: 1.5rem;
        line-height: 1.6;
        text-align: center;
        gap: 0.8rem;
      `,
    []
  );

  const hasCollectibleRewards =
    unclaimedVaultCount > 0 ||
    totalRewardedTwinkles > 0 ||
    totalRewardedTwinkleCoins > 0;

  useEffect(() => {
    setReceipt(null);
    setCollectError('');
  }, [userId]);

  const NotificationsItems = useMemo(() => {
    const sections: { label: string; items: any[] }[] = [];
    const now = new Date();
    const todayKey = now.toDateString();
    const yesterdayKey = new Date(
      now.getTime() - 24 * 60 * 60 * 1000
    ).toDateString();

    const bySection: Record<string, { label: string; items: any[] }> = {};

    for (const n of notifications) {
      const d = new Date(Number(n.timeStamp) * 1000);
      const key = d.toDateString();
      let label = d.toLocaleDateString();
      if (key === todayKey) label = 'Today';
      else if (key === yesterdayKey) label = 'Yesterday';
      if (!bySection[label]) bySection[label] = { label, items: [] };
      bySection[label].items.push(n);
    }

    // Preserve original order of notifications; build sections in insertion order
    for (const label of Object.keys(bySection)) {
      sections.push(bySection[label]);
    }

    return sections.map((section) => (
      <div key={`sec-${section.label}`}>
        <SectionHeader label={section.label} />
        {section.items.map((notification) => (
          <NotiItem
            actionColor={actionColor}
            infoColor={infoColor}
            linkColor={linkColor}
            mentionColor={mentionColor}
            missionColor={missionColor}
            recommendationColor={recommendationColor}
            rewardColor={rewardColor}
            userId={userId}
            key={notification.id}
            notification={notification}
          />
        ))}
      </div>
    ));
  }, [
    actionColor,
    infoColor,
    linkColor,
    mentionColor,
    missionColor,
    notifications,
    recommendationColor,
    rewardColor,
    userId
  ]);

  const RewardSections = useMemo(() => {
    const sections: { label: string; items: any[] }[] = [];
    const now = new Date();
    const todayKey = now.toDateString();
    const yesterdayKey = new Date(
      now.getTime() - 24 * 60 * 60 * 1000
    ).toDateString();

    const bySection: Record<string, { label: string; items: any[] }> = {};

    for (const r of rewards) {
      const d = new Date(Number(r.timeStamp) * 1000);
      const key = d.toDateString();
      let label = d.toLocaleDateString();
      if (key === todayKey) label = 'Today';
      else if (key === yesterdayKey) label = 'Yesterday';
      if (!bySection[label]) bySection[label] = { label, items: [] };
      bySection[label].items.push(r);
    }

    for (const label of Object.keys(bySection)) {
      sections.push(bySection[label]);
    }

    return sections.map((section) => (
      <div key={`reward-sec-${section.label}`}>
        <SectionHeader label={section.label} />
        {section.items.map((reward) => (
          <RewardItem
            key={reward.id}
            actionColor={actionColor}
            infoColor={infoColor}
            linkColor={linkColor}
            missionColor={missionColor}
            rewardColor={rewardColor}
            reward={reward}
          />
        ))}
      </div>
    ));
  }, [actionColor, infoColor, linkColor, missionColor, rewardColor, rewards]);

  return (
    <ErrorBoundary componentPath="Notification/MainFeeds/index" style={style}>
      {!!userId &&
        numNewNotis > 0 &&
        !(activeTab === 'reward' && hasCollectibleRewards) && (
          <Banner
            loading={loadingNewFeeds}
            color={alertColor}
            style={{ marginBottom: '1rem' }}
            onClick={handleNewNotiAlertClick}
            spinnerDelay={100}
          >
            Tap to See {numNewNotis} New Notification
            {numNewNotis > 1 ? 's' : ''}
          </Banner>
        )}
      {/* Pending rewards also drive the tab glow. Keep their collection
          control visible independently of News/profile loading. */}
      {activeTab === 'reward' && !!userId && hasCollectibleRewards && (
        <ErrorBoundary componentPath="Notification/MainFeeds/RewardsVault/CollectCard">
          <CollectCard
            collecting={collectingReward}
            error={collectError}
            onCollect={handleCollectReward}
            totalRewardedTwinkles={totalRewardedTwinkles}
            totalRewardedTwinkleCoins={totalRewardedTwinkleCoins}
            unclaimedVaultCount={unclaimedVaultCount}
            unclaimedVaultXP={unclaimedVaultXP}
            twinkleXPValue={REWARD_VALUE}
          />
        </ErrorBoundary>
      )}
      {receipt && (
        <RevealModal
          receipt={receipt}
          onHide={() => setReceipt(null)}
          onRecommendationResponse={handleRecommendationResponse}
        />
      )}
      {activeTab === 'reward' && !!userId && typeof twinkleXP === 'number' && (
        <MyRank
          myId={userId}
          rank={myAllTimeRank}
          twinkleXP={twinkleXP}
          isNotification
        />
      )}
      {userId && activeTab === 'notification' && notifications.length > 0 && (
        <div style={{ marginTop: 0 }}>{NotificationsItems}</div>
      )}
      {userId &&
        activeTab === 'notification' &&
        notifications.length === 0 &&
        !loadingNotifications && (
          <ScopedTheme
            theme={themeName}
            roles={['sectionPanel', 'sectionPanelText']}
            style={emptyStateVars}
          >
            <div className={emptyStateClass}>
              No notifications yet. Interact with others by leaving comments,
              liking posts, or completing missions to receive notifications.
            </div>
          </ScopedTheme>
        )}
      {activeTab === 'rankings' && <Rankings loadingFeeds={rankingsLoading} />}
      {activeTab === 'reward' && rewards.length > 0 && (
        <div style={{ marginTop: 0 }}>{RewardSections}</div>
      )}
      {activeTab === 'reward' &&
        rewards.length === 0 &&
        !loadingNotifications && (
          <ScopedTheme
            theme={themeName}
            roles={['sectionPanel', 'sectionPanelText']}
            style={emptyStateVars}
          >
            <div className={emptyStateClass}>
              Peer recommendations and XP for your thoughtful posts and comments appear here.
            </div>
          </ScopedTheme>
        )}
      {!loadingNotifications &&
        ((activeTab === 'notification' && loadMoreNotificationsButton) ||
          (activeTab === 'reward' && loadMoreRewardsButton)) &&
        !!userId && (
          <div
            className={css`
              width: 100%;
              margin-top: 1rem;
              @media (max-width: ${mobileMaxWidth}) {
                padding: 0 1rem;
              }
            `}
          >
            <LoadMoreButton
              loading={loading}
              filled
              stretch
              onClick={onLoadMore}
            />
          </div>
        )}
    </ErrorBoundary>
  );

  // A thank or reply inside the reveal updates the open receipt; the
  // control itself syncs Rewards and every cached copy of the note.
  function handleRecommendationResponse(response: RecommendationResponse) {
    setReceipt((current) => mergeResponseIntoReceipt(current, response));
  }

  async function handleCollectReward() {
    if (collectingReward || !userId) return;
    const collectorId = userId;
    setCollectError('');
    onSetCollectingReward(true);
    try {
      // The claim is bound to this account's credential before it is sent;
      // another tab's sign-in can never claim (or reveal) its own vault here.
      const { requestOrder, ...result } = await collectRewards({
        userId: collectorId
      });
      if (checkUserChange(collectorId)) return;
      // The receipt is canonical: balances, rank and amounts all come from
      // the collect transaction itself.
      onSetUserState({
        userId: collectorId,
        newState: {
          twinkleXP: result.xp,
          rank: result.rank,
          twinkleCoins: result.coins
        }
      });
      // Ordered with the rewards snapshots: it clears pending totals only
      // when no snapshot newer than this claim has reported a fresh award.
      onCollectRewards({ userId: collectorId, requestOrder });
      if (
        result.xpCollected > 0 ||
        result.coinsCollected > 0 ||
        result.collectedItems.length > 0
      ) {
        setReceipt(result);
      }
      void refreshRewards(collectorId);
    } catch (error) {
      if (isAccountChangedError(error) || checkUserChange(collectorId)) return;
      console.error('Error collecting rewards:', error);
      setCollectError("Couldn't open your rewards. Please try again.");
      void refreshRewards(collectorId);
    } finally {
      onSetCollectingReward(false);
    }
  }

  // Pull the server's post-collect totals so feed rows flip from "Ready to
  // collect" to claimed and anything that arrived meanwhile reappears.
  async function refreshRewards(collectorId: number) {
    try {
      const data = await loadRewards({ userId: collectorId });
      if (!checkUserChange(collectorId)) {
        onLoadRewards({ ...data, userId: collectorId });
      }
    } catch (error) {
      if (isAccountChangedError(error)) return;
      console.error('Could not refresh rewards after collecting', error);
    }
  }

  async function handleNewNotiAlertClick() {
    try {
      setLoadingNewFeeds(true);
      const {
        currentChatSubject,
        loadMoreNotifications,
        notifications,
        unclaimedVaultXP,
        unclaimedVaultCount
      } = await fetchNotifications({ userId });
      if (checkUserChange(userId)) return;
      onLoadNotifications({
        currentChatSubject,
        loadMoreNotifications,
        notifications,
        unclaimedVaultXP,
        unclaimedVaultCount,
        userId
      });
      selectNotiTab();
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoadingNewFeeds(false);
    }
  }

  async function onLoadMore() {
    setLoading(true);
    try {
      if (activeTab === 'notification') {
        const cursorNotification = notifications[notifications.length - 1];
        const { loadMoreNotifications: loadMore, notifications: notis } =
          await loadMoreNotifications(
            cursorNotification.id,
            cursorNotification.timeStamp
          );
        onLoadMoreNotifications({
          loadMoreNotifications: loadMore,
          notifications: notis,
          userId
        });
      } else {
        const lastReward = rewards[rewards.length - 1];
        // the page is only valid against the first-page snapshot it extends
        const snapshotOrder = rewardsRequestOrder;
        const data = await loadMoreRewards(
          lastReward.id,
          lastReward.timeStamp,
          { userId }
        );
        onLoadMoreRewards({
          data,
          userId,
          afterId: lastReward.id,
          snapshotOrder
        });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  }
}
