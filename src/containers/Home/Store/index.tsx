import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import KarmaStatus, { type KarmaV2Breakdown } from './KarmaStatus';
import RecommendationBoostItem from './RecommendationBoostItem';
import { setPicksState } from '~/helpers/picksStore';
import ItemPanel from './ItemPanel';
import ChangePassword from './ChangePassword';
import ChangeUsername from './ChangeUsername';
import ChatNotificationsItem from './ChatNotificationsItem';
import TwinkleWorldItem from './TwinkleWorldItem';
import BlockedUsersItem from './BlockedUsersItem';
import WalkupsItem from './WalkupsItem';
import ConnectedAppsItem from './ConnectedAppsItem';
import ConnectedAiAppsItem from './ConnectedAiAppsItem';
import FileSizeItem from './FileSizeItem';
import ProfilePictureItem from './ProfilePictureItem';
import AICardItem from './AICardItem';
import DonorLicenseItem from './DonorLicenseItem';
import Loading from '~/components/Loading';
import SignInBanner from '~/components/SignInBanner';
import KarmaUnlocksShowcase from './KarmaUnlocksShowcase';
import { useAppContext, useViewContext, useKeyContext } from '~/contexts';
import { priceTable } from '~/constants/defaultValues';
import RewardBoostItem from './RewardBoostItem';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';
import { SITE_NAME } from '~/constants/siteBrand';
import {
  parsePromoterAnalyticsFocus,
  stripPromoterAnalyticsParams
} from '~/helpers/promoterAnalyticsLink';

const changePasswordLabel = 'Change your password';
const changePasswordDescriptionLabel =
  'Change your password anytime you want.';
const changeUsernameLabel = 'Change your username';
const changeUsernameDescriptionLabel = `Unlock this item to change your username anytime you want for ${priceTable.username} ${SITE_NAME} Coins`;
const settingsLabel = 'Settings';

const contentWrapperClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  padding: 0.4rem 0;
`;

const settingsPageHeaderClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  padding: 0.4rem 0.2rem 1.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.8rem 1.2rem 1rem;
  }
  h1 {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 2.4rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    color: var(--tw-ink, #0f172a);
  }
  p {
    margin: 0;
    font-family: var(--tw-font-ui);
    font-size: 1.4rem;
    font-weight: 400;
    color: #64748b;
  }
`;

export default function Store() {
  const loadMyData = useAppContext((v) => v.requestHelpers.loadMyData);
  const loadKarmaPoints = useAppContext(
    (v) => v.requestHelpers.loadKarmaPoints
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const level = useKeyContext((v) => v.myState.level);
  const title = useKeyContext((v) => v.myState.title);
  const userType = useKeyContext((v) => v.myState.userType);
  const canChangeUsername = useKeyContext((v) => v.myState.canChangeUsername);
  const canGenerateAICard = useKeyContext((v) => v.myState.canGenerateAICard);
  const canDonate = useKeyContext((v) => v.myState.canDonate);
  const donatedCoins = useKeyContext((v) => v.myState.donatedCoins);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const userId = useKeyContext((v) => v.myState.userId);
  const navigate = useNavigate();
  const location = useLocation();
  const hasPromoterLink = !!parsePromoterAnalyticsFocus(location.search);
  const signedInUserRef = useRef(userId);

  const unlockUsernameChange = useAppContext(
    (v) => v.requestHelpers.unlockUsernameChange
  );
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  // The session data and its readiness belong to the same account. Read them
  // on the first render of a return visit, while both requests revalidate.
  const myDataHydrated = useAppContext(
    (v) => v.user.state.userObj[userId]?.settingsDataLoaded
  );
  const karma = useAppContext(
    (v) => v.user.state.userObj[userId]?.settingsKarma
  );
  const [myDataFailedFor, setMyDataFailedFor] = useState<number | null>(null);
  const [karmaFailedFor, setKarmaFailedFor] = useState<number | null>(null);
  const myDataLoaded = Boolean(myDataHydrated || myDataFailedFor === userId);
  const karmaLoaded = Boolean(karma || karmaFailedFor === userId);
  const [unlockingUsernameChange, setUnlockingUsernameChange] = useState(false);
  const settingsListRef = useRef<HTMLDivElement | null>(null);
  const showRecommendationBoost = location.hash === '#recommendation-boost';
  const settingsKey = userId ? 'home:settings' : 'home:settings:guest';
  // Signing out unmounts KarmaStatus, so the next account would read the
  // previous account's ?panel=promoters target fresh. Drop it here.
  useEffect(() => {
    const prev = signedInUserRef.current;
    signedInUserRef.current = userId;
    if (!prev || userId || !hasPromoterLink) return;
    navigate(
      {
        pathname: location.pathname,
        search: stripPromoterAnalyticsParams(location.search)
      },
      { replace: true, state: null }
    );
  }, [hasPromoterLink, location.pathname, location.search, navigate, userId]);

  useScrollAnchorRestoration({
    anchorKey: showRecommendationBoost ? `${settingsKey}:recommendation-boost` : settingsKey,
    containerRef: settingsListRef,
    initialScroll: showRecommendationBoost
      ? { type: 'anchor', primaryId: 'home-settings:recommendation-boost', topOffset: 16 }
      : { type: 'top' },
    itemsReady: !userId || (myDataLoaded && karmaLoaded)
  });

  useEffect(() => {
    if (!userId) return;
    let active = true;
    initMyData();
    initKarma();
    return () => {
      active = false;
    };

    async function initMyData() {
      try {
        // karmaPoints is owned by the karma request; the recomputed canonical
        // value must not be overwritten by the stored session copy when the
        // two responses race.
        const { karmaPoints: _staleKarmaPoints, ...data } = await loadMyData();
        if (!active || Number(data.userId) !== Number(userId)) return;
        onSetUserState({
          userId,
          newState: { ...data, settingsDataLoaded: true }
        });
      } catch {
        if (!active) return;
        console.error('error loading my data');
        setMyDataFailedFor(userId);
      }
    }

    async function initKarma() {
      try {
        const karma = await loadKarmaPoints();
        if (!active || (karma.userId && Number(karma.userId) !== Number(userId))) {
          return;
        }
        const karmaV2: KarmaV2Breakdown | null = karma.picksV2
          ? {
              legacyKarma: Number(karma.legacyKarma || 0),
              scoutKarma: Number(karma.scoutKarma || 0),
              creatorKarma: Number(karma.creatorKarma || 0),
              sponsorKarma: Number(karma.sponsorKarma || 0),
              welcomeScoutKarma: Number(karma.welcomeScoutKarma || 0),
              recommendNoteKarma: Number(karma.recommendNoteKarma || 0),
              peerHelperKarma: Number(karma.peerHelperKarma || 0),
              creatorRippleKarma: Number(karma.creatorRippleKarma || 0),
              appReferralKarma: Number(karma.appReferralKarma || 0),
              thoughtfulNoteCount: Number(karma.thoughtfulNoteCount || 0),
              peerHelperCount: Number(karma.peerHelperCount || 0),
              creatorRippleCount: Number(karma.creatorRippleCount || 0),
              appReferralCount: Number(karma.appReferralCount || 0),
              adjustmentKarma: Number(karma.adjustmentKarma || 0),
              picks: karma.picks || null,
              pendingPicks: Number(karma.pendingPicks || 0),
              launchpad: karma.launchpad || null
            }
          : null;
        onSetUserState({
          userId,
          newState: {
            karmaPoints: karma.karmaPoints,
            ...(typeof karma.recommendationBoostLvl === 'number'
              ? { recommendationBoostLvl: karma.recommendationBoostLvl }
              : {}),
            settingsKarma: {
              numTwinklesRewarded: Number(karma.numTwinklesRewarded || 0),
              numApprovedRecommendations: Number(karma.numApprovedRecommendations || 0),
              numPostsRewarded: Number(karma.numPostsRewarded || 0),
              numRecommended: Number(karma.numRecommended || 0),
              numSponsoredBuildHandoffs: Number(karma.numSponsoredBuildHandoffs || 0),
              karmaV2
            }
          }
        });
        if (karmaV2?.picks) {
          setPicksState({
            ownerId: Number(userId),
            picksV2: true,
            picks: karmaV2.picks,
            pendingPicks: karmaV2.pendingPicks
          });
        }
      } catch {
        if (!active) return;
        console.error('error loading karma points');
        setKarmaFailedFor(userId);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageVisible, userId]);

  return (
    <div style={{ paddingBottom: '15rem' }}>
      <header className={settingsPageHeaderClass}>
        <h1>{settingsLabel}</h1>
        <p>Manage your Karma unlocks, notifications, and account preferences.</p>
      </header>
      {!userId ? (
        <div ref={settingsListRef} className={contentWrapperClass}>
          <SignInBanner
            title="Log in to unlock Karma perks & manage your account"
            body="Karma Points grow as you help others, and they're never spent when you unlock a perk."
          />
          <KarmaUnlocksShowcase />
        </div>
      ) : (
        <div ref={settingsListRef} className={contentWrapperClass}>
          <div data-scroll-anchor-id="home-settings:karma" data-twinkle-guide="settings-karma">
            <KarmaStatus
              karmaPoints={karmaPoints}
              level={level}
              loading={!karmaLoaded}
              numApprovedRecommendations={karma?.numApprovedRecommendations ?? 0}
              numPostsRewarded={karma?.numPostsRewarded ?? 0}
              numRecommended={karma?.numRecommended ?? 0}
              numTwinklesRewarded={karma?.numTwinklesRewarded ?? 0}
              numSponsoredBuildHandoffs={karma?.numSponsoredBuildHandoffs ?? 0}
              karmaV2={karma?.karmaV2}
              title={title}
              userId={userId}
              userType={userType}
            />
          </div>
          <ChatNotificationsItem loading={!myDataLoaded} />
          <TwinkleWorldItem key={userId} />
          <BlockedUsersItem />
          <WalkupsItem loading={!myDataLoaded} />
          <ConnectedAppsItem loading={!myDataLoaded} />
          <ConnectedAiAppsItem />
          <div data-scroll-anchor-id="home-settings:change-password">
            <ItemPanel
              itemKey="changePassword"
              itemName={changePasswordLabel}
              itemDescription={changePasswordDescriptionLabel}
              showDescriptionWhenUnlocked
              loading={!myDataLoaded}
            >
              <ChangePassword />
            </ItemPanel>
          </div>
          {!myDataLoaded ? (
            <Loading />
          ) : (
            <>
              <div data-scroll-anchor-id="home-settings:username" data-twinkle-guide="settings-username">
                <ItemPanel
                  karmaPoints={karmaPoints}
                  locked={!canChangeUsername}
                  showDescriptionWhenUnlocked
                  unlockedStatusLabel="Unlocked"
                  itemKey="username"
                  itemName={changeUsernameLabel}
                  itemDescription={
                    canChangeUsername
                      ? `Change your username anytime for ${priceTable.username} ${SITE_NAME} Coins.`
                      : changeUsernameDescriptionLabel
                  }
                  onUnlock={handleUnlockUsernameChange}
                  unlocking={unlockingUsernameChange}
                  loading={!myDataLoaded}
                >
                  <ChangeUsername />
                </ItemPanel>
              </div>
              <div data-scroll-anchor-id="home-settings:reward-boost" data-twinkle-guide="settings-reward-boost" data-welcome-tour="reward-boost">
                <RewardBoostItem loading={!myDataLoaded} />
              </div>
              <div data-scroll-anchor-id="home-settings:file-size">
                <FileSizeItem loading={!myDataLoaded} />
              </div>
              <div data-scroll-anchor-id="home-settings:profile-picture" data-twinkle-guide="settings-profile-pictures">
                <ProfilePictureItem loading={!myDataLoaded} />
              </div>
              <div data-scroll-anchor-id="home-settings:ai-card">
                <AICardItem
                  userId={userId}
                  canGenerateAICard={!!canGenerateAICard}
                  karmaPoints={karmaPoints}
                  loading={!myDataLoaded}
                />
              </div>
              <div data-scroll-anchor-id="home-settings:donor-license" data-twinkle-guide="settings-donor-license">
                <DonorLicenseItem
                  karmaPoints={karmaPoints}
                  loading={!myDataLoaded}
                  canDonate={canDonate}
                  donatedCoins={donatedCoins || 0}
                />
              </div>
              <div
                id="recommendation-boost"
                data-scroll-anchor-id="home-settings:recommendation-boost"
              >
                <RecommendationBoostItem loading={!myDataLoaded} />
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );

  async function handleUnlockUsernameChange() {
    setUnlockingUsernameChange(true);
    const success = await unlockUsernameChange();
    if (success) {
      onSetUserState({ userId, newState: { canChangeUsername: true } });
    }
    setUnlockingUsernameChange(false);
  }
}
