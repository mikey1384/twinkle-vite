import React, { memo, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import { Color, mobileMaxWidth } from '~/constants/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import { timeSince } from '~/helpers/timeStampHelpers';
import { trackEvent } from '~/helpers/analytics';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import {
  formatPublicGroupMembers,
  getPublicGroupInitial,
  getPublicGroupPath,
  getPublicGroupThumbUrl,
  type PublicGroupFeed
} from '~/helpers/publicGroupFeed';
import {
  popupDismissNavigationFeedCardTargetProps,
  shouldSuppressPopupDismissNavigation
} from '~/helpers/popupDismissNavigation';
import {
  shouldSkipFeedCardNavigation,
  shouldUseExplicitFeedCardNavigation
} from './FeedCard/helpers/navigation';

interface PublicGroupCardProps {
  feed: PublicGroupFeed;
  index: number;
  markFeedSeen?: (feedId: number) => void;
  homeFeedAnchorKey?: string;
}

// A new public chat group on Home (API 2.7.65): who opened it, the group's
// thumbnail, name, description and size, and one Open Group button. Opens
// like every Home card: the whole card on desktop, only the button,
// thumbnail and name on touch.
function PublicGroupCard({
  feed,
  index,
  markFeedSeen,
  homeFeedAnchorKey
}: PublicGroupCardProps) {
  const navigate = useNavigate();
  const [thumbBroken, setThumbBroken] = useState(false);
  const path = getPublicGroupPath(feed);
  const channelName = String(feed.channelName || '').trim() || 'New public group';
  const description = String(feed.description || '').trim();
  const thumbUrl = thumbBroken
    ? null
    : getPublicGroupThumbUrl(feed.thumbPath, cloudFrontURL);
  const timeStamp = Number(feed.timeStamp) || 0;

  return (
    <article
      {...popupDismissNavigationFeedCardTargetProps}
      className={`${cardClass}${path ? ' public-group-card--open' : ''}`}
      aria-label={`New public group: ${channelName}`}
      data-testid="home-public-group-card"
      tabIndex={path ? 0 : undefined}
      onClick={path ? handleCardClick : undefined}
      onKeyDown={path ? handleCardKeyDown : undefined}
    >
      <header className="public-group-card__head">
        <ProfilePic
          className="public-group-card__avatar"
          style={{ width: '3.4rem' }}
          userId={feed.uploaderId}
          profilePicUrl={feed.uploaderProfilePicUrl || undefined}
        />
        <div className="public-group-card__byline">
          <b className="public-group-card__creator">
            <UsernameText
              plain
              user={{
                id: feed.uploaderId,
                username: feed.uploaderName,
                profilePicUrl: feed.uploaderProfilePicUrl || undefined
              }}
            />
          </b>
          <span className="public-group-card__when">
            opened a public group
            {timeStamp ? ` · ${timeSince(timeStamp)}` : ''}
          </span>
        </div>
        <span className="public-group-card__badge">
          <Icon icon="users" />
          New Public Group
        </span>
      </header>

      <div className="public-group-card__body">
        <div
          className="public-group-card__thumb"
          role={path ? 'link' : undefined}
          aria-label={path ? `Open ${channelName}` : undefined}
          data-fallback={thumbUrl ? undefined : 'true'}
          onClick={path ? handleOpenClick : undefined}
        >
          {thumbUrl ? (
            <img
              src={thumbUrl}
              alt=""
              loading="lazy"
              decoding="async"
              onError={() => setThumbBroken(true)}
            />
          ) : (
            <span aria-hidden="true">{getPublicGroupInitial(channelName)}</span>
          )}
        </div>
        <div className="public-group-card__text">
          <h3
            className="public-group-card__name"
            onClick={path ? handleOpenClick : undefined}
          >
            {channelName}
          </h3>
          {description ? (
            <p className="public-group-card__description">{description}</p>
          ) : null}
          <span className="public-group-card__members">
            <Icon icon="user-group" />
            {formatPublicGroupMembers(feed.memberCount)}
          </span>
        </div>
      </div>

      {path ? (
        <Button
          className="public-group-card__open"
          color="logoBlue"
          variant="solid"
          tone="raised"
          size="sm"
          uppercase={false}
          onClick={handleOpenClick}
        >
          <span>Open Group</span>
          <Icon icon="arrow-right" style={{ flexShrink: 0, marginLeft: '0.6rem' }} />
        </Button>
      ) : null}
    </article>
  );

  function handleCardClick(event: React.MouseEvent<HTMLElement>) {
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    if (
      shouldSkipFeedCardNavigation({
        currentTarget: event.currentTarget,
        defaultPrevented: event.defaultPrevented,
        target: event.target
      })
    ) {
      return;
    }
    if (shouldUseExplicitFeedCardNavigation()) return;
    openGroup(event.currentTarget, 'open');
  }

  function handleCardKeyDown(event: React.KeyboardEvent<HTMLElement>) {
    if (event.key !== 'Enter' || event.target !== event.currentTarget) return;
    openGroup(event.currentTarget, 'open');
  }

  // the button, the thumbnail and the name: open the group on any device
  function handleOpenClick(event: React.MouseEvent<HTMLElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (shouldSuppressPopupDismissNavigation(event.nativeEvent)) return;
    openGroup(event.currentTarget, 'open-button');
  }

  function openGroup(sourceElement: HTMLElement | null, action: string) {
    if (!path) return;
    const feedId = Number(feed.feedId);
    if (feedId > 0) markFeedSeen?.(feedId);
    saveScrollAnchorForElement(sourceElement, homeFeedAnchorKey);
    trackEvent('feed_item_open', {
      content_type: 'publicGroup',
      position: index + 1,
      action,
      surface: 'home'
    });
    navigate(path);
  }
}

export default memo(PublicGroupCard);

const cardClass = css`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  width: 100%;
  min-width: 0;
  padding: calc(16 * var(--px)) calc(18 * var(--px)) calc(14 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  background: var(--tw-surface, #ffffff);
  box-shadow: var(
    --tw-shadow-card,
    0 1px 2px rgba(15, 23, 42, 0.04),
    0 2px 8px rgba(15, 23, 42, 0.04)
  );
  color: ${Color.darkerGray()};
  overflow: hidden;
  transition: border-color 0.18s ease;
  &.public-group-card--open {
    cursor: pointer;
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        border-color: var(--ui-border-strong);
      }
    }
    @media (hover: none), (pointer: coarse), (max-width: ${mobileMaxWidth}) {
      cursor: default;
    }
    .public-group-card__thumb,
    .public-group-card__name {
      cursor: pointer;
    }
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue(0.45)};
    outline-offset: 2px;
  }

  .public-group-card__head {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    min-width: 0;
  }

  .public-group-card__avatar {
    flex-shrink: 0;
  }

  .public-group-card__byline {
    display: flex;
    flex-direction: column;
    min-width: 0;
    flex: 1;
    line-height: 1.35;
  }

  .public-group-card__creator {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    color: ${Color.black()};
    font-size: max(1.4rem, 14px);
    font-weight: 700;
  }

  .public-group-card__when {
    color: ${Color.gray()};
    font-size: max(1.2rem, 12px);
  }

  .public-group-card__badge {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    flex-shrink: 0;
    height: 2.4rem;
    padding: 0 0.8rem;
    border: 1px solid rgba(37, 99, 235, 0.22);
    border-radius: 6px;
    background: #eff6ff;
    color: #1d4ed8;
    font-size: max(1.15rem, 11.5px);
    font-weight: 700;
    white-space: nowrap;
  }

  .public-group-card__body {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    min-width: 0;
  }

  .public-group-card__thumb {
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    width: 7.2rem;
    height: 7.2rem;
    overflow: hidden;
    border: 1px solid rgba(15, 23, 42, 0.1);
    border-radius: 10px;
    background: ${Color.whiteGray()};
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    &[data-fallback='true'] {
      background: #eff6ff;
      border-color: rgba(37, 99, 235, 0.16);
      color: #2563eb;
      font-size: 2.8rem;
      font-weight: 800;
    }
  }

  .public-group-card__text {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.4rem;
    min-width: 0;
    flex: 1;
  }

  .public-group-card__name {
    margin: 0;
    max-width: 100%;
    color: ${Color.black()};
    font-size: max(1.7rem, 17px) !important;
    font-weight: 700;
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .public-group-card__description {
    margin: 0;
    max-width: 100%;
    color: ${Color.darkerGray()};
    font-size: max(1.35rem, 13.5px);
    line-height: 1.45;
    overflow-wrap: anywhere;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .public-group-card__members {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    color: ${Color.darkGray()};
    font-size: max(1.2rem, 12px);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .public-group-card__open {
    align-self: flex-end;
    min-height: 36px;
    border-radius: 8px;
    font-size: max(1.3rem, 13px);
  }

  @media (max-width: ${mobileMaxWidth}) {
    gap: 1rem;
    padding: 1rem;
    border-left: 0;
    border-right: 0;
    border-radius: 0;
    box-shadow: none;
    .public-group-card__badge {
      height: 2.2rem;
      padding: 0 0.6rem;
    }
    .public-group-card__thumb {
      width: 6rem;
      height: 6rem;
      border-radius: 8px;
    }
    .public-group-card__open {
      align-self: stretch;
      min-height: 40px;
    }
  }
`;
