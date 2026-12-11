import React, { useEffect, useMemo, useState } from 'react';
import ChangePicture from './ChangePicture';
import { cloudFrontURL } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { isActivityShown, isPresenceHidden } from '~/helpers/hiddenPresence';
import StatusTag from './StatusTag';
import ActivityBadge from './ActivityBadge';
import { css, cx } from '@emotion/css';

const deviceIsMobile = isMobile(navigator);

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
`;

export default function ProfilePic({
  activityBadgeShown = true,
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
  const [changePictureShown, setChangePictureShown] = useState(false);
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

  useEffect(() => {
    setHasError(false);
  }, [displayedProfilePicUrl, userId]);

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
            src={
              displayedProfilePicUrl && !hasError
                ? `${cloudFrontURL}${displayedProfilePicUrl}`
                : '/img/default-avatar-4.png'
            }
            onError={() => setHasError(true)}
          />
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
      </div>
    </div>
  );

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!onClick) return;
    event.stopPropagation();
    onClick();
  }
}
