import PagePin from '~/components/PagePin';
import FriendshipCard from '~/components/FriendshipCard';
import FriendshipCardButton from '~/components/FriendshipCard/OpenButton';
import IdentityMarks from '~/components/IdentityMarks';
import TeacherNameModal from '~/components/IdentityMarks/TeacherNameModal';
import KnownAs from '~/components/KnownAs';
import React, { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useMatch, useNavigate } from 'react-router-dom';
import ProfilePic from '~/components/ProfilePic';
import { useLook } from '~/components/Avatar/looks';
import ColorSelector from '~/components/ColorSelector';
import { TactileActionButton } from '~/components/ContentActions';
import Icon from '~/components/Icon';
import AlertModal from '~/components/Modals/AlertModal';
import ReportMessageModal from '~/components/ChatSafety/ReportMessageModal';
import ImageModal from '~/components/Modals/ImageModal';
import ImageEditModal from '~/components/Modals/ImageEditModal';
import ProfilePicModal from '~/components/Modals/ProfilePicModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import ShareButton from '~/components/Buttons/ShareButton';
import UserTitle from '~/components/Texts/UserTitle';
import AchievementBadges from '~/components/AchievementBadges';
import ChessLevelBadge from '~/components/ChessLevelBadge';
import BroughtFriendsBadge from '~/components/BroughtFriendsBadge';
import MemberTenureBadge from '~/components/MemberTenureBadge';
import { readReferrals } from '~/components/BroughtFriendsBadge/tiers';
import Modal from '~/components/Modal';
import BroughtFriends from './Body/Home/BroughtFriends';
import UsernameHistoryModal from '~/components/Modals/UsernameHistoryModal';
import { css, cx } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL, MAX_PROFILE_PIC_SIZE } from '~/constants/defaultValues';
import { SITE_NAME } from '~/constants/siteBrand';
import { isMobile } from '~/helpers';
import { useAppContext, useKeyContext, useChatContext } from '~/contexts';
import ScopedTheme from '~/theme/ScopedTheme';
import { useThemeTokens } from '~/theme/hooks/useThemeTokens';
import { getCanonicalProfilePictureUrl } from '~/helpers/profileCanonicalState';
import { importWithRecovery } from '~/helpers/lazyImportHelpers';
import { getStoredItem, setStoredItem } from '~/helpers/userDataHelpers';
import ThemeCoverBackdrop from '~/components/ThemeCoverBackdrop';
import { platinumCoverInk } from '~/components/PlatinumSurface/styles';
import {
  PLATINUM_THEME,
  PROFILE_THEME_LADDER,
  PROFILE_THEME_XP,
  platinumCoverOf
} from '~/constants/profileThemes';
import CoverControls from './CoverControls';
import usePlatinumCover from './usePlatinumCover';

// The avatar art loads only when its owner opens the editor.
const MyAvatarModal = lazy(() =>
  importWithRecovery(() => import('~/components/Avatar/MyAvatarModal'))
);
const deviceIsMobile = isMobile(navigator);
const underNameClass = css`
  margin-top: 0.5rem;
  font-size: 1.5rem;
  line-height: 1.3;
  @media (max-width: ${mobileMaxWidth}) {
    margin-top: 0.35rem;
    font-size: 1.2rem;
  }
`;
const teacherNameButtonClass = css`
  padding: 0.3rem 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
`;
const coverButtonsSpaceClass = css`
  display: none;
  @media (max-width: ${mobileMaxWidth}) {
    display: block;
    height: 5.2rem;
  }
`;
const THEME_LADDER_COLORS = PROFILE_THEME_LADDER.map((t) => t.theme);
const platinumSeenKey = (userId: number) => `platinum-unlock-seen:${userId}`;

export default function Cover({
  onSelectTheme,
  onSetTheme,
  profile,
  selectedTheme
}: {
  onSelectTheme: (theme: string) => void;
  onSetTheme: () => Promise<void>;
  profile: any;
  selectedTheme: string;
}) {
  const navigate = useNavigate();
  const profileId = profile.id;
  const profileChatStatus = useChatContext(
    (v) => v.state.chatStatus[profileId]
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadUserReferrals = useAppContext(
    (v) => v.requestHelpers.loadUserReferrals
  );
  const userId = useKeyContext((v) => v.myState.userId);
  const {
    profilePicUrl,
    profileTheme,
    realName,
    twinkleXP,
    unlockedAchievementIds,
    username
  } = profile;
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [broughtFriendsModalShown, setBroughtFriendsModalShown] =
    useState(false);
  const [usernameHistoryShown, setUsernameHistoryShown] = useState(false);
  const [friendshipCardShown, setFriendshipCardShown] = useState(false);
  const [teacherNameShown, setTeacherNameShown] = useState(false);
  const [colorSelectorShown, setColorSelectorShown] = useState(false);
  // platinum stays marked New inside the panel that announced it
  const [platinumNewInPanel, setPlatinumNewInPanel] = useState(false);
  const look = useLook(profile.id);
  const framed = !!look?.frame;
  const [avatarModalShown, setAvatarModalShown] = useState(false);
  const [imageModalShown, setImageModalShown] = useState(false);
  const [imageEditModalShown, setImageEditModalShown] = useState(false);
  const [profilePicModalShown, setProfilePicModalShown] = useState(false);
  const [themeSubmitting, setThemeSubmitting] = useState(false);
  const [imageUri, setImageUri] = useState<string | null>(null);
  // dragging the platinum cover photo into place: the focal point in percent
  const [reposition, setReposition] = useState<{ x: number; y: number } | null>(
    null
  );
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(
    null
  );
  // the cover key on screen when the report form opened
  const [coverReportKey, setCoverReportKey] = useState<string | null>(null);
  const [platinumSeen, setPlatinumSeen] = useState(
    () => !!getStoredItem(platinumSeenKey(userId))
  );
  const platinumCover = usePlatinumCover(profile);
  // keyboard repositioning: arrow keys nudge the photo, Enter saves, Escape cancels
  useEffect(() => {
    if (!reposition) return;
    function handleKey(event: KeyboardEvent) {
      const step = event.shiftKey ? 10 : 2;
      const moves: Record<string, [number, number]> = {
        ArrowLeft: [step, 0],
        ArrowRight: [-step, 0],
        ArrowUp: [0, step],
        ArrowDown: [0, -step]
      };
      if (event.key === 'Escape') return setReposition(null);
      if (event.key === 'Enter') return void handleSavePosition();
      const move = moves[event.key];
      if (!move) return;
      event.preventDefault();
      setReposition((current) =>
        current
          ? {
              x: Math.min(100, Math.max(0, current.x + move[0])),
              y: Math.min(100, Math.max(0, current.y + move[1]))
            }
          : current
      );
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // handleSavePosition reads the latest reposition through state each render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reposition]);
  const FileInputRef: React.RefObject<any> = useRef(null);
  const referrals = readReferrals(profile.referrals);
  const referralsLoaded = !!referrals;
  const referralCount = referrals?.count || 0;
  // a phone cover fits about ten badges at full size beside the picture
  const coverBadgeCount =
    (unlockedAchievementIds?.length || 0) + (referralCount > 0 ? 1 : 0);
  const coverBadgeSize = deviceIsMobile
    ? coverBadgeCount > 10
      ? '2rem'
      : '2.4rem'
    : '3rem';

  useEffect(() => {
    onSelectTheme(profileTheme || 'logoBlue');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    setBroughtFriendsModalShown(false);
  }, [profileId]);

  useEffect(() => {
    setAvatarModalShown(false);
    setFriendshipCardShown(false);
    setTeacherNameShown(false);
  }, [profileId, userId]);

  useEffect(() => {
    // the profile payload carries referrals; a profile first loaded elsewhere
    // (a username hover, a popup) doesn't, so ask for them once
    if (!profileId || referralsLoaded) return;
    let cancelled = false;
    loadReferrals();
    async function loadReferrals() {
      try {
        const data = await loadUserReferrals(profileId);
        if (cancelled || !readReferrals(data)) return;
        onSetUserState({ userId: profileId, newState: { referrals: data } });
      } catch (error) {
        console.error(error);
      }
    }
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId, referralsLoaded]);

  const coverStatusSize = 'medium';

  const { themeName, themeRoles } = useThemeTokens({
    themeName: selectedTheme || profileTheme
  });

  const resolveColor = (name?: string, fallback?: string) => {
    const target = name ?? fallback;
    if (!target) return undefined;
    const fn = Color[target as keyof typeof Color];
    return fn ? fn() : target;
  };

  const coverBackground =
    resolveColor(themeRoles.cover?.color, themeName) || Color.logoBlue();
  const coverTextColor =
    resolveColor(themeRoles.coverText?.color, 'white') || '#fff';
  const coverTextShadowColor = resolveColor(themeRoles.coverText?.shadow, '');

  const isOwner = profile.id === userId;
  const canOpenFriendshipCard =
    !isOwner && !!userId && !!profile.canOpenFriendshipCard;
  const canEditCover = !useMatch('/users/:username/highlights') && isOwner;
  const cover = platinumCoverOf(profile, themeName);
  const coverPhoto = cover.photoUrl;
  const coverPosition = reposition
    ? `${reposition.x},${reposition.y}`
    : cover.position;
  const platinumUnlocked =
    Number(twinkleXP || 0) >= PROFILE_THEME_XP[PLATINUM_THEME];
  const platinumToolsShown =
    isOwner &&
    platinumUnlocked &&
    profileTheme === PLATINUM_THEME &&
    themeName === PLATINUM_THEME;
  // Anyone viewing another member's cover can report it. Takedowns live in
  // Management, away from the member's profile.
  const othersCoverPhotoShown =
    !isOwner && !!userId && cover.isPlatinum && !!profile.profileCoverUrl;
  const platinumIsNew =
    isOwner &&
    platinumUnlocked &&
    profileTheme !== PLATINUM_THEME &&
    !platinumSeen;

  const coverBackgroundVar = `var(--role-cover-color, ${coverBackground})`;
  const platinumInk = platinumCoverInk(!!coverPhoto);
  const coverTextColorVar = cover.isPlatinum
    ? platinumInk.color
    : `var(--role-coverText-color, ${coverTextColor})`;
  const coverTextShadowVar = coverTextShadowColor
    ? `var(--role-coverText-shadow, ${coverTextShadowColor})`
    : 'var(--role-coverText-shadow, transparent)';
  const platinumShadow = platinumInk.shadow;
  const coverShadowLarge = cover.isPlatinum
    ? platinumShadow
    : coverTextShadowColor
      ? `2px 2px ${coverTextShadowVar}`
      : 'none';
  const coverShadowSmall = cover.isPlatinum
    ? platinumShadow
    : coverTextShadowColor
      ? `1px 1px ${coverTextShadowVar}`
      : 'none';

  return (
    <ErrorBoundary componentPath="Profile/Cover">
      <ScopedTheme
        theme={themeName as any}
        roles={['cover', 'coverText', 'done']}
      >
        <div
          style={{
            color: coverTextColorVar,
            backgroundRepeat: 'no-repeat',
            backgroundSize: '100% 100%',
            backgroundColor: coverBackgroundVar
          }}
          className={css`
            height: 26rem;
            margin-top: -1rem;
            display: flex;
            justify-content: space-between;
            width: 100%;
            position: relative;
            overflow: ${colorSelectorShown ? 'visible' : 'hidden'};
            cursor: ${reposition ? 'grab' : 'auto'};
            touch-action: ${reposition ? 'none' : 'auto'};
            /* dragging the photo must never select the name or badges */
            user-select: ${reposition ? 'none' : 'auto'};
            -webkit-user-select: ${reposition ? 'none' : 'auto'};
            &:active {
              cursor: ${reposition ? 'grabbing' : 'auto'};
            }
            @media (max-width: ${mobileMaxWidth}) {
              /* as tall as the name, badges and buttons need */
              display: block;
              height: auto;
              margin-top: 0;
              overflow: visible;
            }
          `}
          onPointerDown={reposition ? handleDragStart : undefined}
          onPointerMove={reposition ? handleDragMove : undefined}
          onPointerUp={reposition ? handleDragEnd : undefined}
          onPointerCancel={reposition ? handleDragEnd : undefined}
        >
          <ThemeCoverBackdrop
            cover={cover}
            photoPosition={coverPosition}
            shine={cover.shine && !reposition}
          />
          {reposition && (
            <div
              className={css`
                position: absolute;
                top: 1rem;
                left: 50%;
                transform: translateX(-50%);
                z-index: 20;
                display: flex;
                align-items: center;
                gap: 0.8rem;
                padding: 0.6rem 0.6rem 0.6rem 1.4rem;
                border-radius: 999px;
                background: rgba(38, 42, 49, 0.82);
                color: #fff;
                font-size: 1.3rem;
                font-weight: 700;
                white-space: nowrap;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.2);
              `}
              onPointerDown={(event) => event.stopPropagation()}
            >
              Drag the photo (or use the arrow keys) to reposition
              <button
                type="button"
                className={repositionButtonClass}
                onClick={() => setReposition(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className={`${repositionButtonClass} ${repositionSaveClass}`}
                disabled={platinumCover.saving}
                onClick={handleSavePosition}
              >
                {platinumCover.saving ? 'Saving…' : 'Save'}
              </button>
            </div>
          )}
          <div
            style={{ position: 'relative', zIndex: 5 }}
            className={css`
              box-sizing: border-box;
              display: flex;
              flex-direction: column;
              justify-content: flex-end;
              margin-left: 29rem;
              font-weight: bold;
              overflow: hidden;
              padding-bottom: 1.2rem;
              white-space: nowrap;
              text-overflow: ellipsis;
              text-shadow: ${coverShadowLarge};
              @media (max-width: ${mobileMaxWidth}) {
                justify-content: flex-start;
                min-height: 12rem;
                margin-left: 11.4rem;
                overflow: visible;
                padding: 1.2rem 1rem 0.8rem 0;
                white-space: normal;
                overflow-wrap: anywhere;
                text-shadow: ${coverShadowSmall};
              }
            `}
          >
            <div
              className={css`
                display: flex;
                justify-content: flex-start;
                margin-bottom: 1rem;
                min-height: 3rem;

                @media (max-width: ${mobileMaxWidth}) {
                  /* the name comes first on a phone */
                  order: 1;
                  margin: 0.8rem 0 0;
                  min-height: 0;
                  overflow: visible;
                }
              `}
            >
              {referralCount > 0 && (
                <BroughtFriendsBadge
                  count={referralCount}
                  thumbSize={coverBadgeSize}
                  style={{ marginRight: deviceIsMobile ? '0.8rem' : '1rem' }}
                  onClick={handleBroughtFriendsClick}
                />
              )}
              <AchievementBadges
                thumbSize={coverBadgeSize}
                wrap
                style={{ flex: '1 1 0', minWidth: 0, justifyContent: 'flex-start' }}
                unlockedAchievementIds={unlockedAchievementIds}
                onClick={handleAchievementsClick}
              />
            </div>
            <div
              className={css`
                font-size: 5rem;
                line-height: 1;
                @media (max-width: ${mobileMaxWidth}) {
                  font-size: ${username?.length < 13 ? '2.5rem' : '2rem'};
                  line-height: 1.15;
                }
              `}
            >
              <span
                className={css`
                  cursor: ${profile.hasUsernameChanged ? 'pointer' : 'default'};
                  &:hover {
                    text-decoration: ${profile.hasUsernameChanged
                      ? 'underline'
                      : 'none'};
                  }
                `}
                onClick={() =>
                  profile.hasUsernameChanged && setUsernameHistoryShown(true)
                }
              >
                {username}
              </span>
              <PagePin compact />{' '}
              <UserTitle
                user={profile}
                className={`unselectable ${css`
                  display: inline;
                  font-size: 2rem;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: 1.2rem;
                  }
                `}`}
              />
            </div>
            <IdentityMarks marks={profile.identityMarks} className={underNameClass}>
              {isOwner && profile.identityMarks?.canSetTeacherName && (
                <button
                  type="button"
                  className={teacherNameButtonClass}
                  onClick={() => setTeacherNameShown(true)}
                >
                  {profile.identityMarks.teacherName
                    ? 'Change teacher name'
                    : 'Add your teacher name'}
                </button>
              )}
            </IdentityMarks>
            {!isOwner && (
              <KnownAs names={profile.knownAs} className={underNameClass} />
            )}
            {/* only the member, their parent, teachers and staff are sent it */}
            {realName?.trim() ? (
              <div className={underNameClass}>
                {realName}{' '}
                <span>
                  <Icon icon="lock" />{' '}
                  {isOwner
                    ? 'Only you, your parent, teachers and staff see this'
                    : 'Private'}
                </span>
              </div>
            ) : null}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginTop: '1.2rem'
              }}
            >
              <ChessLevelBadge
                user={profile}
                size="lg"
                style={{
                  width: 'fit-content'
                }}
              />
              <MemberTenureBadge joinDate={profile.joinDate} variant="cover" />
              {canOpenFriendshipCard && (
                <FriendshipCardButton
                  size="cover"
                  onClick={() => setFriendshipCardShown(true)}
                />
              )}
            </div>
          </div>
          {/* On a phone the buttons have a row of their own under the name. */}
          <div className={coverButtonsSpaceClass} />
          {!colorSelectorShown && !reposition && (
            <div
              className={css`
                position: absolute;
                z-index: 15;
                right: 1rem;
                bottom: ${canEditCover ? '5.5rem' : '1rem'};
                @media (max-width: ${mobileMaxWidth}) {
                  bottom: 0.6rem;
                  ${canEditCover ? 'right: auto; left: 1rem;' : ''}
                }
              `}
            >
            <ShareButton
              variant="full"
              buttonVariant="outline"
              buttonTone="raised"
              color="neutral"
              size="sm"
              shape="rounded"
              linkPath={`/users/${username}`}
              buttonStyle={{
                background: 'rgba(255, 255, 255, 0.94)',
                borderColor: 'rgba(203, 213, 225, 0.95)',
                color: '#1e293b'
              }}
            />
            </div>
          )}
          {othersCoverPhotoShown && !reposition && (
            // top-right: Share holds the bottom-right corner
            <div
              className={css`
                position: absolute;
                top: 1rem;
                right: 1rem;
                z-index: 15;
                display: flex;
                flex-direction: column;
                align-items: flex-end;
                gap: 0.5rem;
                @media (max-width: ${mobileMaxWidth}) {
                  top: 0.6rem;
                  right: 0.6rem;
                }
              `}
            >
              <button
                type="button"
                className={reportChipClass}
                aria-label="Report cover photo"
                onClick={() => setCoverReportKey(profile.profileCoverUrl)}
              >
                <Icon icon="flag" />
              </button>
            </div>
          )}
          {canEditCover && !reposition && (
            <div
              className={cx(
                css`
                  position: absolute;
                  bottom: 1rem;
                  right: 1rem;
                  z-index: 15;
                  max-width: calc(100% - 2rem);
                  @media (max-width: ${mobileMaxWidth}) {
                    bottom: 0.6rem;
                    right: 0.6rem;
                    max-width: calc(100% - 1.2rem);
                  }
                `,
                // the theme panel drops down over the page, so it never runs
                // off the top of a short phone cover
                colorSelectorShown &&
                  css`
                    top: 1rem;
                    bottom: auto;
                    z-index: 30;
                    @media (max-width: ${mobileMaxWidth}) {
                      top: 0.6rem;
                      bottom: auto;
                    }
                  `
              )}
            >
              {!colorSelectorShown && (
                <CoverControls
                  isPlatinum={platinumToolsShown}
                  hasPhoto={!!profile.profileCoverUrl}
                  shine={cover.shine}
                  themeIsNew={platinumIsNew}
                  busy={platinumCover.saving}
                  uploading={platinumCover.uploading}
                  uploadProgress={platinumCover.uploadProgress}
                  onOpenAvatar={
                    look ? () => setAvatarModalShown(true) : undefined
                  }
                  onArrange={() =>
                    navigate(`/users/${username}`, {
                      state: { arrangeProfile: true }
                    })
                  }
                  onOpenThemes={handleOpenThemes}
                  onPickPhoto={handlePickCoverPhoto}
                  onReposition={handleStartReposition}
                  onRemovePhoto={() => platinumCover.removeCover()}
                  onToggleShine={() =>
                    platinumCover.saveSettings({ shine: !cover.shine })
                  }
                />
              )}
              {platinumCover.error && !colorSelectorShown && (
                <div
                  role="alert"
                  className={css`
                    margin-top: 0.6rem;
                    padding: 0.6rem 1rem;
                    border-radius: 10px;
                    background: rgba(255, 255, 255, 0.92);
                    color: #a3262a;
                    font-size: 1.2rem;
                    font-weight: 600;
                    text-align: right;
                  `}
                >
                  {platinumCover.error}
                </div>
              )}
              {colorSelectorShown && (
                <div
                  className={css`
                    width: 56rem;
                    max-width: 100%;
                    padding: 1.4rem;
                    border-radius: 16px;
                    background: #fff;
                    box-shadow: 0 10px 34px rgba(20, 24, 30, 0.22);
                  `}
                >
                  <ColorSelector
                    variant="ladder"
                    colors={THEME_LADDER_COLORS}
                    twinkleXP={twinkleXP || 0}
                    setColor={onSelectTheme}
                    selectedColor={themeName}
                    newThemes={platinumNewInPanel ? [PLATINUM_THEME] : []}
                  />
                  <div
                    style={{
                      display: 'flex',
                      marginTop: '1.2rem',
                      gap: '1rem',
                      justifyContent: 'flex-end'
                    }}
                  >
                    <TactileActionButton
                      disabled={themeSubmitting}
                      onClick={handleColorSelectCancel}
                    >
                      Cancel
                    </TactileActionButton>
                    <TactileActionButton
                      variant="accent"
                      loading={themeSubmitting}
                      onClick={handleSetTheme}
                    >
                      Apply theme
                    </TactileActionButton>
                  </div>
                </div>
              )}
            </div>
          )}
          <input
            ref={FileInputRef}
            style={{ display: 'none' }}
            type="file"
            onChange={handlePicture}
            accept="image/*"
          />
        </div>
        <div
          data-twinkle-guide="profile-picture"
          className={css`
            position: absolute;
            /* A framed picture is a little smaller, so the frame keeps clear
               of the name and the edge of the screen. */
            top: ${framed ? '9.5rem' : '7rem'};
            left: ${framed ? '5rem' : '3rem'};
            @media (max-width: ${mobileMaxWidth}) {
              left: ${framed ? '1.8rem' : '1rem'};
              top: ${framed ? '2rem' : '1.2rem'};
              /* under the picture, clear of the badges beside it */
              [data-status-pill] {
                top: auto;
                bottom: -1.2rem;
                left: 50%;
                transform: translateX(-50%);
              }
            }
          `}
        >
          <ProfilePic
            isProfilePage
            className={css`
              --profile-pic-size: ${framed ? '18rem' : '22rem'};
              font-size: 2rem;
              z-index: 10;
              @media (max-width: ${mobileMaxWidth}) {
                --profile-pic-size: ${framed ? '7.6rem' : '9.2rem'};
              }
            `}
            userId={profile.id}
            onClick={
              canEditCover
                ? () => setProfilePicModalShown(true)
                : profilePicUrl && look?.shows !== 'avatar'
                ? () => setImageModalShown(true)
                : undefined
            }
            profilePicUrl={profilePicUrl}
            online={profileChatStatus?.isOnline}
            isBusy={profileChatStatus?.isBusy}
            isAway={profileChatStatus?.isAway}
            large
            statusShown
            statusSize={coverStatusSize}
          />
        </div>
        {coverReportKey && (
          <ReportMessageModal
            subject="cover"
            coverKey={coverReportKey}
            reportedUser={{ id: profile.id, username }}
            onHide={() => setCoverReportKey(null)}
          />
        )}
        {imageModalShown && (
          <ImageModal
            downloadable={false}
            src={`${cloudFrontURL}${profilePicUrl}`}
            onHide={() => setImageModalShown(false)}
          />
        )}
        {avatarModalShown && userId === profile.id && (
          <Suspense fallback={null}>
            <MyAvatarModal
              userId={profile.id}
              profilePicUrl={profilePicUrl}
              onHide={() => setAvatarModalShown(false)}
            />
          </Suspense>
        )}
        {imageEditModalShown && (
          <ImageEditModal
            isProfilePic
            imageUri={imageUri}
            onEditDone={handleImageEditDone}
            onHide={() => {
              setImageUri(null);
              setImageEditModalShown(false);
            }}
          />
        )}
        {profilePicModalShown && (
          <ProfilePicModal
            currentPicUrl={
              profilePicUrl ? `${cloudFrontURL}${profilePicUrl}` : undefined
            }
            onHide={() => setProfilePicModalShown(false)}
            onSelectImage={(selectedImageUri) => {
              setProfilePicModalShown(false);
              setImageUri(selectedImageUri);
              setImageEditModalShown(true);
            }}
          />
        )}
        {alertModalShown && (
          <AlertModal
            title="Image is too large (limit: 10mb)"
            content="Please select a smaller image"
            onHide={() => setAlertModalShown(false)}
          />
        )}
        {teacherNameShown && isOwner && (
          <TeacherNameModal
            teacherName={profile.identityMarks?.teacherName || ''}
            onHide={() => setTeacherNameShown(false)}
          />
        )}
        {friendshipCardShown && canOpenFriendshipCard && (
          <FriendshipCard
            key={`${userId}-${profile.id}`}
            friend={{ id: profile.id, username, profilePicUrl }}
            onHide={() => setFriendshipCardShown(false)}
          />
        )}
        {usernameHistoryShown && (
          <UsernameHistoryModal
            userId={profile.id}
            onHide={() => setUsernameHistoryShown(false)}
          />
        )}
        {broughtFriendsModalShown && referralCount > 0 && (
          <Modal
            modalKey="BroughtFriendsModal"
            isOpen
            size="lg"
            title={`Brought to ${SITE_NAME}`}
            bodyPadding={0}
            onClose={() => setBroughtFriendsModalShown(false)}
          >
            <BroughtFriends
              profile={profile}
              inModal
              onNavigate={() => setBroughtFriendsModalShown(false)}
            />
          </Modal>
        )}
      </ScopedTheme>
    </ErrorBoundary>
  );

  function handleBroughtFriendsClick() {
    if (referralCount > 0) {
      setBroughtFriendsModalShown(true);
    }
  }

  function handleAchievementsClick() {
    if (!username) return;
    navigate(`/users/${username}/achievements`);
  }

  function handleOpenThemes() {
    setColorSelectorShown(true);
    setPlatinumNewInPanel(platinumIsNew);
    if (platinumIsNew) {
      setStoredItem(platinumSeenKey(userId), '1');
      setPlatinumSeen(true);
    }
  }

  async function handlePickCoverPhoto(file: File) {
    const saved = await platinumCover.uploadCover(file);
    // a new photo opens straight into positioning
    if (saved) setReposition({ x: 50, y: 50 });
  }

  function handleStartReposition() {
    const [x, y] = String(cover.position || '50,50').split(',').map(Number);
    setReposition({ x: Number.isFinite(x) ? x : 50, y: Number.isFinite(y) ? y : 50 });
  }

  function handleDragStart(event: React.PointerEvent<HTMLDivElement>) {
    if (!reposition) return;
    // no text selection or native image drag while moving the photo
    event.preventDefault();
    window.getSelection?.()?.removeAllRanges();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = { x: reposition.x, y: reposition.y, px: event.clientX, py: event.clientY };
  }

  function handleDragMove(event: React.PointerEvent<HTMLDivElement>) {
    const start = dragRef.current;
    if (!start) return;
    const rect = event.currentTarget.getBoundingClientRect();
    // dragging the picture right shows more of its left side: the focal
    // point moves the other way, scaled to the cover's size
    const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n * 10) / 10));
    setReposition({
      x: clamp(start.x - ((event.clientX - start.px) / rect.width) * 120),
      y: clamp(start.y - ((event.clientY - start.py) / rect.height) * 120)
    });
  }

  function handleDragEnd() {
    dragRef.current = null;
  }

  async function handleSavePosition() {
    if (!reposition) return;
    const saved = await platinumCover.saveSettings({
      position: `${reposition.x},${reposition.y}`
    });
    if (saved) setReposition(null);
  }

  function handleColorSelectCancel() {
    onSelectTheme(profileTheme || 'logoBlue');
    setColorSelectorShown(false);
  }

  function handleImageEditDone(data: unknown) {
    const canonicalPicture = getCanonicalProfilePictureUrl(data);
    onSetUserState({
      userId: canonicalPicture.userId,
      newState: { profilePicUrl: canonicalPicture.profilePicUrl }
    });
    setImageEditModalShown(false);
  }

  async function handleSetTheme() {
    if (themeSubmitting) return;
    setThemeSubmitting(true);
    try {
      await onSetTheme();
      setColorSelectorShown(false);
    } catch (error) {
      console.error(error);
    } finally {
      setThemeSubmitting(false);
    }
  }

  function handlePicture(event: any) {
    const reader = new FileReader();
    const file = event.target.files[0];
    if (file.size / 1000 > MAX_PROFILE_PIC_SIZE) {
      return setAlertModalShown(true);
    }
    reader.onload = (upload: any) => {
      setImageEditModalShown(true);
      setImageUri(upload.target.result);
    };

    reader.readAsDataURL(file);
    event.target.value = null;
  }
}

const repositionButtonClass = css`
  min-height: 3rem;
  padding: 0 1.3rem;
  border: 1px solid rgba(255, 255, 255, 0.6);
  border-radius: 999px;
  background: transparent;
  color: #fff;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: rgba(255, 255, 255, 0.12);
  }
  &:focus-visible {
    outline: 3px solid rgba(65, 140, 235, 0.7);
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;
const repositionSaveClass = css`
  border-color: #fff;
  background: #fff;
  color: #262a31;
  &:hover {
    background: #eef0f3;
  }
`;

// quiet: a small glass flag, not a call to action
const reportChipClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3rem;
  height: 3rem;
  border: 1px solid rgba(255, 255, 255, 0.45);
  border-radius: 50%;
  background: rgba(20, 23, 28, 0.32);
  color: rgba(255, 255, 255, 0.88);
  font-size: 1.2rem;
  cursor: pointer;
  backdrop-filter: blur(6px);
  transition: background-color 160ms ease;
  &:hover {
    background: rgba(20, 23, 28, 0.55);
  }
  &:focus-visible {
    outline: 3px solid rgba(65, 140, 235, 0.7);
    outline-offset: 2px;
  }
`;
