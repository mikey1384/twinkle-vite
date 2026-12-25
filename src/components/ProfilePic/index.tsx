import React, { useEffect, useMemo, useState } from 'react';
import ChangePicture from './ChangePicture';
import { cloudFrontURL } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { isActivityShown, isPresenceHidden } from '~/helpers/hiddenPresence';
import StatusTag from './StatusTag';
import ActivityBadge from './ActivityBadge';
import AvatarFrame from '~/components/Avatar/AvatarFrame';
import { useLook } from '~/components/Avatar/looks';
import { css, cx } from '@emotion/css';

const deviceIsMobile = isMobile(navigator);
const DEFAULT_AVATAR_URL = '/img/default-avatar-4.png';

function toCssSize(value?: number | string) {
  if (typeof value === 'number') {
    return `${value}px`;
  }
  return value;
}

const containerBaseClass = css`
  position: relative;
  display: inline-block;
  flex-shrink: 0;
  width: var(--profile-pic-size, 7rem);
  max-width: 100%;
  aspect-ratio: 1 / 1;
  user-select: none;
`;

// The circle and its badges live in a 1:1 frame sized only by the container's
// width. If a flex parent (align-items: stretch) makes the outer box taller,
// the frame stays square at the top, so the avatar can never become an oval.
const squareFrameClass = css`
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  /* The XP frame picks its drawing or its thin ring from this width. */
  container-type: inline-size;

  @supports not (aspect-ratio: 1 / 1) {
    /* Safari ≤14 / legacy fallback */
    height: 0;
    padding-bottom: 100%;
  }
`;

const circleClass = css`
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  left: 0;
  border-radius: 50%;
  overflow: hidden;
  /* Change Picture stays inside the photo, under the frame and buttons. */
  isolation: isolate;
`;

// The member's avatar behind their photo: it fades in over the picture on
// hover, or on the button shown on profile cards and pages.
const alterEgoClass = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0;
  transform: scale(0.94);
  transition:
    opacity 0.18s ease,
    transform 0.18s ease;
  &[data-shown='true'] {
    opacity: 1;
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    transform: none;
    transition: none;
  }
`;

const swapButtonClass = css`
  position: absolute;
  /* Bottom center: clear of the status tag, the activity badge and the
     frames' wings and dragons. */
  left: 50%;
  top: 100%;
  transform: translate(-50%, -50%);
  /* Under the activity badge, which keeps its own taps. */
  z-index: 1;
  width: clamp(2.6rem, 26%, 4.4rem);
  aspect-ratio: 1;
  padding: 0;
  border: 2px solid #fff;
  border-radius: 50%;
  background: #dff0fd;
  box-shadow: 0 1px 4px #17243d40;
  cursor: pointer;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 50%;
  }
  &::after {
    content: '';
    position: absolute;
    inset: -7px;
    border-radius: 50%;
  }
  /* On a small picture it hangs lower, clear of the status dot and badge. */
  @container (max-width: 6.39rem) {
    left: 60%;
    top: calc(100% + 1rem);
    z-index: 3;
    &::after {
      inset: -2px -10px -10px -2px;
    }
  }
  &:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
`;

export default function ProfilePic({
  activityBadgeShown = true,
  avatarSwapShown,
  className,
  isAway,
  isBusy,
  isProfilePage,
  large,
  onClick,
  userId,
  online,
  profilePicUrl,
  preferProvidedProfilePicUrl,
  statusShown,
  style,
  statusSize = 'auto',
  size
}: {
  // Off where the surrounding UI already names the activity (Live now row).
  activityBadgeShown?: boolean;
  // A button to see the member's avatar without a mouse: profile cards and
  // profile pages.
  avatarSwapShown?: boolean;
  className?: string;
  isAway?: boolean;
  isBusy?: boolean;
  isProfilePage?: boolean;
  large?: boolean;
  onClick?: () => void;
  userId: number;
  online?: boolean;
  profilePicUrl?: string;
  preferProvidedProfilePicUrl?: boolean;
  statusShown?: boolean;
  style?: React.CSSProperties;
  statusSize?: 'auto' | 'medium' | 'large' | 'dot';
  size?: number | string;
}) {
  const cachedProfilePicUrl = useAppContext(
    (v) => v.user?.state?.userObj?.[userId]?.profilePicUrl
  );
  const myId = useKeyContext((v) => v.myState.userId);
  const activity = useChatContext((v) => v.state.chatStatus[userId]?.activity);
  const activityOnline = useChatContext(
    (v) => v.state.chatStatus[userId]?.isOnline
  );
  const activityAway = useChatContext(
    (v) => v.state.chatStatus[userId]?.isAway
  );
  const [hasError, setHasError] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [changePictureShown, setChangePictureShown] = useState(false);
  const [hovered, setHovered] = useState(false);
  // The avatar is only downloaded once someone looks for it.
  const [avatarWanted, setAvatarWanted] = useState(false);
  const [swapped, setSwapped] = useState(false);
  const look = useLook(userId);
  const displayedProfilePicUrl = useMemo(() => {
    if (preferProvidedProfilePicUrl && profilePicUrl) {
      return profilePicUrl;
    }
    if (cachedProfilePicUrl) {
      return cachedProfilePicUrl;
    }
    return profilePicUrl;
  }, [cachedProfilePicUrl, preferProvidedProfilePicUrl, profilePicUrl]);

  // Zero and Ciel never show a status, even to themselves (hiddenPresence.ts)
  const statusTagShown = useMemo(
    () =>
      Boolean(
        statusShown &&
          (myId === userId || online) &&
          !isPresenceHidden(userId)
      ),
    [myId, online, statusShown, userId]
  );
  const activityShown = isActivityShown(userId, activity, {
    isOnline: activityOnline,
    isAway: activityAway
  });

  // Keep the self-view online. For others, away takes precedence over busy:
  // leaving Chat sets busy independently of tab visibility or inactivity.
  const resolvedStatus = useMemo(() => {
    if (myId === userId) return 'online';
    return isAway ? 'away' : isBusy ? 'busy' : 'online';
  }, [isAway, isBusy, myId, userId]);

  const avatarUrl = look?.picture && !avatarFailed
    ? `${cloudFrontURL}${look.picture}`
    : DEFAULT_AVATAR_URL;
  const photoUrl =
    displayedProfilePicUrl && !hasError
      ? `${cloudFrontURL}${displayedProfilePicUrl}`
      : null;
  // Hovering a swapped picture shows the photo again.
  const avatarOnTop = swapped !== hovered;

  useEffect(() => {
    setHasError(false);
  }, [displayedProfilePicUrl, userId]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [look?.picture]);

  // Another member in the same place starts from their photo again.
  useEffect(() => {
    setHovered(false);
    setAvatarWanted(false);
    setSwapped(false);
  }, [userId]);

  const {
    width: styleWidth,
    height: styleHeight,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    cursor: styleCursor,
    position: stylePosition,
    ...restStyle
  } = style || {};

  const explicitSize = toCssSize(styleWidth ?? styleHeight ?? size);

  const containerStyle: React.CSSProperties = {
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    position: stylePosition ?? 'relative',
    cursor:
      (myId === userId && isProfilePage) || onClick
        ? 'pointer'
        : styleCursor || 'default',
    ...(explicitSize ? { ['--profile-pic-size' as const]: explicitSize } : {})
  };

  return (
    <div
      className={cx(containerBaseClass, className)}
      style={{
        ...containerStyle,
        ...restStyle
      }}
      onClick={handleClick}
      onMouseEnter={() => setChangePictureShown(true)}
      onMouseLeave={() => setChangePictureShown(false)}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return;
        setAvatarWanted(true);
        setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <div className={squareFrameClass}>
        <div className={circleClass}>
          <img
            alt="Thumbnail"
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              objectFit: 'cover'
            }}
            loading="lazy"
            src={photoUrl || avatarUrl}
            onError={() =>
              photoUrl ? setHasError(true) : setAvatarFailed(true)
            }
          />
          {look && photoUrl && avatarWanted && (
            <img
              alt=""
              className={alterEgoClass}
              data-shown={avatarOnTop}
              src={avatarUrl}
              onError={() => setAvatarFailed(true)}
            />
          )}
          {!deviceIsMobile && (
            <ChangePicture
              shown={
                myId === userId && isProfilePage && changePictureShown
                  ? true
                  : false
              }
            />
          )}
        </div>
        {look?.frame && <AvatarFrame frame={look.frame} />}
        {statusTagShown && (
          <StatusTag
            status={resolvedStatus}
            large={large}
            isProfilePage={isProfilePage}
            size={statusSize}
          />
        )}
        {activity && activityShown && activityBadgeShown ? (
          <ActivityBadge activity={activity} />
        ) : null}
        {look && avatarSwapShown && photoUrl && (
          <button
            type="button"
            className={swapButtonClass}
            aria-pressed={swapped}
            aria-label={swapped ? 'Show photo' : 'Show avatar'}
            title={swapped ? 'Show photo' : 'Show avatar'}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setAvatarWanted(true);
              // The tap decides what shows now, even with the mouse on it.
              setHovered(false);
              setSwapped(!swapped);
            }}
            onKeyDown={(event) => event.stopPropagation()}
          >
            <img
              alt=""
              src={swapped ? photoUrl : avatarUrl}
              onError={() => !swapped && setAvatarFailed(true)}
            />
          </button>
        )}
      </div>
    </div>
  );

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!onClick) return;
    event.stopPropagation();
    onClick();
  }
}
