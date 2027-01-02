import React, { useEffect, useMemo, useState } from 'react';
import FriendButton from '~/components/FriendButton';
import FriendshipCard from '~/components/FriendshipCard';
import FriendshipCardButton from '~/components/FriendshipCard/OpenButton';
import IdentityMarks from '~/components/IdentityMarks';
import KnownAs from '~/components/KnownAs';
import Popup from './Popup';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import RichText from '~/components/Texts/RichText';
import AchievementBadges from '~/components/AchievementBadges';
import ChessLevelBadge from '~/components/ChessLevelBadge';
import UserTitle from '~/components/Texts/UserTitle';
import MemberTenureBadge from '~/components/MemberTenureBadge';
import Loading from '~/components/Loading';
import UsernameHistoryModal from '~/components/Modals/UsernameHistoryModal';
import { Link } from 'react-router-dom';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { User } from '~/types';
import useOpenDirectMessage from '~/helpers/hooks/useOpenDirectMessage';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { borderRadius, Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { cardGlowStyle } from '~/components/Avatar/frameArt';
import { useLook } from '~/components/Avatar/looks';
import RankBadge from '~/components/RankBadge';
import PlatinumSurface from '~/components/PlatinumSurface';
import SocialJoinActions from '~/components/SocialJoinActions';
import { platinumCoverOf } from '~/constants/profileThemes';
import { resolveProfileAppearance } from '~/helpers/profileAppearance';

const chatLabel = 'Chat';
const profileLabel = 'Profile';
const xpRankBadgeWrapperClass = css`
  display: inline-flex;
  align-items: center;
  margin-left: 0.5rem;
  gap: 0.25rem;
  font-weight: 600;
`;
const xpRankBadgeClass = css`
  font-size: 1.1rem;
  min-width: 2.1rem;
  height: 1.6rem;
`;

// Profile / Cards / Chat / Add friend. The popup is at most half the screen
// wide, so on a phone four side-by-side buttons spill out of it: there they sit
// two by two, icon over label.
const actionRowClass = css`
  padding: 1rem;
  border-top: 1px solid #eee;
  border-bottom: 1px solid #eee;
  margin-bottom: 1rem;
  display: flex;
  justify-content: space-between;
  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.4rem 0.2rem;
    padding: 0.6rem 0.3rem;
    > * {
      min-width: 0;
      flex-direction: column;
      text-align: center;
      padding: 0.4rem 0.2rem !important;
      gap: 0.3rem;
    }
    > * span {
      margin-left: 0 !important;
      font-size: 1.1rem !important;
      max-width: 100%;
      white-space: normal;
      overflow-wrap: anywhere;
    }
  }
`;

export default function UserPopup({
  isLoading,
  myId,
  onHide,
  onMouseEnter,
  onMouseLeave,
  onHold,
  onSetPopupContext,
  popupContext,
  triggerRef,
  user,
  wordMasterContext,
  wordMasterPoints,
  wordMasterLabel,
  activityContext,
  activityPoints,
  focusOnOpen
}: {
  isLoading?: boolean;
  bio?: string;
  isOnline?: boolean;
  myId: number;
  triggerRef?: React.RefObject<HTMLElement | null>;
  onHide: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  // told while a window opened from this card is up, and when it closes
  onHold?: (held: boolean) => void;
  onSetPopupContext: (context: any) => void;
  popupContext: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  user: User;
  wordMasterContext?: boolean;
  wordMasterPoints?: number;
  wordMasterLabel?: string;
  activityContext?: string;
  activityPoints?: number;
  // opened with a key: Tab continues inside the card
  focusOnOpen?: boolean;
}) {
  const openDirectMessage = useOpenDirectMessage('components/UserPopup/index');
  const authLevel = useAppContext(
    (v) => v.user.state.userObj[user.id]?.authLevel
  );
  const hasUsernameChanged = useAppContext(
    (v) => v.user.state.userObj[user.id]?.hasUsernameChanged
  );
  const level = useAppContext((v) => v.user.state.userObj[user.id]?.level);
  const rank = useAppContext((v) => v.user.state.userObj[user.id]?.rank);
  const twinkleXP = useAppContext(
    (v) => v.user.state.userObj[user.id]?.twinkleXP
  );
  const profileTheme = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileTheme
  );
  const profileCoverUrl = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileCoverUrl
  );
  const profileCoverPosition = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileCoverPosition
  );
  const profileCoverShine = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileCoverShine
  );
  const knownAs = useAppContext(
    (v) => v.user.state.userObj[user.id]?.knownAs
  );
  const identityMarks = useAppContext(
    (v) => v.user.state.userObj[user.id]?.identityMarks
  );
  const canOpenFriendshipCard = useAppContext(
    (v) => v.user.state.userObj[user.id]?.canOpenFriendshipCard
  );
  const [friendshipCardShown, setFriendshipCardShown] = useState(false);
  const realName = useAppContext(
    (v) => v.user.state.userObj[user.id]?.realName
  );
  const title = useAppContext((v) => v.user.state.userObj[user.id]?.title);
  const joinDate = useAppContext(
    (v) => v.user.state.userObj[user.id]?.joinDate
  );
  const unlockedAchievementIds = useAppContext(
    (v) => v.user.state.userObj[user.id]?.unlockedAchievementIds
  );
  const userType = useAppContext(
    (v) => v.user.state.userObj[user.id]?.userType
  );
  const profileFirstRow = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileFirstRow
  );
  const chessMaxLevelUnlocked = useAppContext(
    (v) => v.user.state.userObj[user.id]?.chessMaxLevelUnlocked
  );
  const xpThisMonth = useAppContext(
    (v) => v.user.state.userObj[user.id]?.xpThisMonth
  );

  const userId = useKeyContext((v) => v.myState.userId);
  const [usernameHistoryShown, setUsernameHistoryShown] = useState(false);
  const [titleModalShown, setTitleModalShown] = useState(false);
  const modalShown =
    usernameHistoryShown || titleModalShown || friendshipCardShown;
  useEffect(() => {
    onHold?.(modalShown);
    return () => onHold?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalShown]);
  // signed out, or somebody else signed in: their card goes with them
  useEffect(() => {
    if (!canOpenFriendshipCard) setFriendshipCardShown(false);
  }, [canOpenFriendshipCard, myId]);

  const chatStatus = useChatContext((v) => v.state.chatStatus);
  const {
    isOnline: onlineFromStatus,
    isAway,
    isBusy
  } = chatStatus[user.id] || {};
  const online =
    typeof onlineFromStatus === 'boolean'
      ? onlineFromStatus
      : typeof user.isOnline === 'boolean'
      ? user.isOnline
      : false;
  const userRank = useMemo(() => {
    if (user.rank) {
      return Number(user.rank);
    }
    return rank;
  }, [rank, user.rank]);

  const appearance = resolveProfileAppearance(user, {
    profileTheme,
    profileCoverUrl,
    profileCoverPosition,
    profileCoverShine
  });
  const appliedProfileTheme = appearance.profileTheme;
  const platinum = platinumCoverOf(appearance);
  const appliedRealName = useMemo(() => {
    return user.realName || realName;
  }, [realName, user.realName]);
  const appliedUnlockedAchievementIds = useMemo(() => {
    return user.unlockedAchievementIds || unlockedAchievementIds;
  }, [unlockedAchievementIds, user.unlockedAchievementIds]);
  const bio = useMemo(() => {
    return user.profileFirstRow || profileFirstRow;
  }, [user.profileFirstRow, profileFirstRow]);
  const userXP = useMemo(() => {
    if (!twinkleXP && !user.twinkleXP) {
      return null;
    }
    return addCommasToNumber(twinkleXP || user.twinkleXP);
  }, [twinkleXP, user.twinkleXP]);

  const userXPThisMonth = useMemo(() => {
    if (!user.xpThisMonth && !xpThisMonth) {
      return null;
    }
    return addCommasToNumber(xpThisMonth);
  }, [xpThisMonth, user.xpThisMonth]);
  const appliedChessMaxLevelUnlocked = useMemo(() => {
    return user.chessMaxLevelUnlocked ?? chessMaxLevelUnlocked;
  }, [chessMaxLevelUnlocked, user.chessMaxLevelUnlocked]);

  const xpContent = useMemo(() => {
    const renderBadge = (rank: number | undefined) => {
      if (!rank || rank >= 4) return null;

      return (
        <span className={xpRankBadgeWrapperClass}>
          <RankBadge rank={rank} className={xpRankBadgeClass} />
        </span>
      );
    };

    if (
      (wordMasterContext && typeof wordMasterPoints === 'number') ||
      (activityContext === 'wordMaster' && typeof activityPoints === 'number')
    ) {
      const points = wordMasterPoints || activityPoints || 0;
      const label = wordMasterLabel || (points === 1 ? 'pt' : 'pts');

      return (
        <>
          {addCommasToNumber(points)} {label}
          {renderBadge(userRank)}
        </>
      );
    }

    if (activityContext === 'monthlyXP') {
      return (
        <>
          {addCommasToNumber(user.twinkleXP || 0)} XP
          {renderBadge(userRank)}
        </>
      );
    }

    if (activityContext === 'wordleXP') {
      return (
        <>
          {addCommasToNumber(user.xpEarned || 0)} XP from Wordle
          {renderBadge(userRank)}
        </>
      );
    }

    if (activityContext && typeof activityPoints === 'number') {
      let contextLabel = '';
      if (activityContext === 'aiStories') contextLabel = 'from AI Stories';
      else if (activityContext === 'grammar') contextLabel = 'from Grammarbles';

      return (
        <>
          {addCommasToNumber(activityPoints)} XP {contextLabel}
          {renderBadge(userRank)}
        </>
      );
    }

    return (
      <>
        {userXP} XP
        {renderBadge(userRank)}
      </>
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    wordMasterContext,
    wordMasterPoints,
    activityContext,
    activityPoints,
    userXP,
    userRank,
    wordMasterLabel,
    user.rank,
    user.twinkleXP
  ]);

  const look = useLook(user.id);
  const shouldShowMonthlyXP = useMemo(() => {
    return (
      !wordMasterContext &&
      activityContext !== 'monthlyXP' &&
      activityContext !== 'wordMaster' &&
      activityContext !== 'wordleXP' &&
      activityContext !== 'aiStories' &&
      activityContext !== 'grammar' &&
      userXPThisMonth
    );
  }, [wordMasterContext, activityContext, userXPThisMonth]);

  return (
    <Popup
      popupContext={popupContext}
      triggerRef={triggerRef}
      onHideMenu={handleHide}
      focusLabel={focusOnOpen ? `${user.username}’s profile card` : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        width: '33rem',
        maxWidth: '50vw',
        borderRadius: '10px',
        overflow: 'hidden',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
        // The platinum frame's own reward: a lit platinum rim around the card.
        ...cardGlowStyle(look?.frame),
        opacity: modalShown ? 0 : 1,
        pointerEvents: modalShown ? 'none' : undefined
      }}
    >
      {isLoading ? (
        <Loading />
      ) : (
        <div
          style={{
            width: '100%',
            padding: '0',
            background: '#fff'
          }}
        >
          <div
            style={{
              position: 'relative',
              overflow: 'hidden',
              isolation: 'isolate',
              background: `radial-gradient(120% 140% at 20% 0%, rgba(255,255,255,0.18), rgba(255,255,255,0) 60%), ${(Color as any)[appliedProfileTheme || 'logoBlue']?.() || Color.logoBlue()}`,
              minHeight: platinum.photoUrl ? '5.5rem' : '4.2rem',
              padding: '0.7rem 1rem',
              display: 'flex',
              alignItems: platinum.photoUrl ? 'flex-end' : 'center'
            }}
          >
            {platinum.isPlatinum && (
              <PlatinumSurface
                size="strip"
                photoUrl={platinum.photoUrl}
                photoPosition={platinum.position}
                shine={platinum.shine}
                style={{ position: 'absolute', inset: 0, zIndex: 0 }}
              />
            )}
            <div style={{ position: 'relative', zIndex: 1, width: '100%' }}>
              <AchievementBadges
                framed
                thumbSize="2rem"
                unlockedAchievementIds={appliedUnlockedAchievementIds}
              />
            </div>
          </div>
          <div style={{ padding: '0.7rem 1rem 1rem 1rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                marginBottom: '1rem'
              }}
            >
              <div
                className={css`
                  /* Big enough for the drawn XP frame, with room around it. */
                  width: ${look?.frame ? '7rem' : '6.4rem'};
                  margin: ${look?.frame ? '2rem 1.8rem 1.2rem 1.2rem' : '0.3rem'};
                  flex-shrink: 0;
                  @media (max-width: ${mobileMaxWidth}) {
                    /* Half a phone wide: the thin ring, and room for the name. */
                    width: 5rem;
                    margin: 0.7rem 0.8rem 0.6rem 0.3rem;
                  }
                `}
              >
                <ProfilePic
                  style={{ width: '100%' }}
                  profilePicUrl={user.profilePicUrl || ''}
                  userId={user.id}
                  online={online}
                  isAway={isAway}
                  isBusy={isBusy}
                  statusShown
                />
              </div>
              <div
                style={{
                  marginLeft: '1rem',
                  minWidth: 0,
                  overflowWrap: 'anywhere'
                }}
              >
                <div
                  style={{
                    fontSize: '1.5rem',
                    fontWeight: 'bold',
                    color: '#333'
                  }}
                >
                  <span
                    className={`unselectable ${css`
                      cursor: ${hasUsernameChanged ? 'pointer' : 'default'};
                      &:hover {
                        text-decoration: ${hasUsernameChanged
                          ? 'underline'
                          : 'none'};
                      }
                    `}`}
                    onClick={() =>
                      hasUsernameChanged && setUsernameHistoryShown(true)
                    }
                  >
                    {user.username}
                  </span>
                </div>
                {appliedRealName ? (
                  <div
                    data-popup-row="real-name"
                    className={css`
                      margin-top: 0.15rem;
                      font-size: 1.2rem;
                      font-weight: 500;
                      line-height: 1.3;
                      color: ${Color.darkGray()};
                    `}
                  >
                    {appliedRealName}
                  </div>
                ) : null}
                <IdentityMarks
                  marks={identityMarks}
                  className={css`
                    margin-top: 0.15rem;
                    font-size: 1.2rem;
                    color: ${Color.darkGray()};
                  `}
                />
                <KnownAs
                  names={knownAs}
                  className={css`
                    margin-top: 0.15rem;
                    font-size: 1.2rem;
                    color: ${Color.darkGray()};
                  `}
                />
                <div
                  data-popup-row="metadata"
                  className={css`
                    display: flex;
                    align-items: center;
                    flex-wrap: wrap;
                    gap: 0.45rem;
                    margin-top: 0.35rem;
                    font-size: 1.1rem;
                    line-height: 1.3;
                  `}
                >
                  <UserTitle
                    user={{
                      ...user,
                      level: user.level || level,
                      title: user.title || title,
                      userType: user.userType || userType,
                      authLevel: user.authLevel || authLevel
                    }}
                    style={{ fontSize: '1.1rem' }}
                    className={`unselectable ${css`
                      font-weight: bold;
                      color: ${Color.darkGray()};
                    `}`}
                    onTitleModalShown={setTitleModalShown}
                  />
                  <MemberTenureBadge
                    joinDate={joinDate ?? user.joinDate}
                    variant="popup"
                  />
                </div>
                <ChessLevelBadge
                  level={appliedChessMaxLevelUnlocked}
                  size="sm"
                  user={user}
                  onOpenOptions={() => onSetPopupContext(null)}
                  style={{ marginTop: '0.45rem' }}
                />
                {myId && user.id !== myId && canOpenFriendshipCard && (
                  <div style={{ marginTop: '0.5rem' }}>
                    <FriendshipCardButton
                      size="popup"
                      onClick={() => setFriendshipCardShown(true)}
                    />
                  </div>
                )}
              </div>
            </div>
            {bio && (
              <RichText
                isProfileComponent
                theme={profileTheme}
                style={{
                  marginBottom: '1rem',
                  color: '#333',
                  fontSize: '1.1rem'
                }}
              >
                {bio}
              </RichText>
            )}
            {user.id !== myId && (
              <SocialJoinActions
                member={user}
                activity={chatStatus[user.id]?.activity}
                presence={chatStatus[user.id]}
                source="profile"
                onDone={onHide}
              />
            )}
            <div className={actionRowClass}>
              <Link
                style={{
                  color: Color.darkerGray(),
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.5rem',
                  borderRadius,
                  transition: 'background 0.3s',
                  flexGrow: 1,
                  justifyContent: 'center'
                }}
                className={css`
                  &:hover {
                    text-decoration: none;
                  }
                `}
                to={`/users/${user.username}`}
                onClick={handleSaveScrollAnchor}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = Color.highlightGray())
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = 'transparent')
                }
              >
                <Icon icon="user" />
                <span style={{ marginLeft: '1rem', fontSize: '1.2rem' }}>
                  {profileLabel}
                </span>
              </Link>
              <Link
                style={{
                  color: Color.darkerGray(),
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  padding: '0.5rem',
                  borderRadius,
                  transition: 'background 0.3s',
                  flexGrow: 1,
                  justifyContent: 'center'
                }}
                className={css`
                  &:hover {
                    text-decoration: none;
                  }
                `}
                to={`/ai-cards/?search[owner]=${user.username}`}
                onClick={handleSaveScrollAnchor}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = Color.highlightGray())
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = 'transparent')
                }
              >
                <Icon icon="cards-blank" />
                <span style={{ marginLeft: '1rem', fontSize: '1.2rem' }}>
                  Cards
                </span>
              </Link>
              {user.id !== myId && (
                <div
                  style={{
                    color: Color.darkerGray(),
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0.5rem',
                    borderRadius,
                    transition: 'background 0.3s',
                    flexGrow: 1,
                    justifyContent: 'center'
                  }}
                  onClick={handleLinkClick}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = Color.highlightGray())
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = 'transparent')
                  }
                >
                  <Icon icon="comment" />
                  <span style={{ marginLeft: '1rem', fontSize: '1.2rem' }}>
                    {chatLabel}
                  </span>
                </div>
              )}
              {user.id !== myId && <FriendButton userId={user.id} variant="popup" />}
            </div>
            {userXP && (
              <div
                style={{
                  padding: '0.5rem 1rem',
                  background:
                    !!userRank && userRank < 4
                      ? Color.darkerGray()
                      : Color.highlightGray(),
                  color:
                    !!userRank && userRank < 4 ? '#fff' : Color.darkerGray(),
                  borderRadius,
                  textAlign: 'center',
                  fontWeight: 'bold',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '1.1rem',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                  flexDirection: 'column'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '100%'
                  }}
                >
                  {xpContent}
                </div>

                {shouldShowMonthlyXP && (
                  <div
                    style={{
                      fontSize: '1.1rem',
                      fontWeight: 'normal'
                    }}
                  >
                    (↑ {userXPThisMonth} this month)
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {friendshipCardShown && myId && canOpenFriendshipCard && (
        <FriendshipCard
          key={`${myId}-${user.id}`}
          friend={{
            id: user.id,
            username: user.username,
            profilePicUrl: user.profilePicUrl || ''
          }}
          onHide={() => setFriendshipCardShown(false)}
        />
      )}
      {usernameHistoryShown ? (
        <UsernameHistoryModal
          userId={user.id}
          onHide={() => setUsernameHistoryShown(false)}
        />
      ) : null}
    </Popup>
  );

  function handleHide() {
    if (!modalShown) {
      onHide();
    }
  }

  function handleSaveScrollAnchor() {
    saveScrollAnchorForElement(triggerRef?.current || null);
  }

  async function handleLinkClick() {
    handleSaveScrollAnchor();
    onSetPopupContext(null);

    if (user.id === userId) {
      return;
    }

    await openDirectMessage(user);
  }
}
