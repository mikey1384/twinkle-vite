import React, { useEffect, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import FavoriteButton from '~/components/Build/FavoriteButton';
import Link from '~/components/Link';
import { Color, borderRadius, mobileMaxWidth } from '~/constants/css';
import type { EarnHubApp } from './useEarnHub';
import { SITE_NAME } from '~/constants/siteBrand';
import {
  getAppStatus,
  getPlayersLine,
  newBadgeClass,
  appTitleRowClass,
  appTitleTextClass,
  appOpenTapClass
} from './appCardHelpers';
import {
  useBountySeen,
  useOpenBountyApp,
  type BountySlot
} from './bountyTracking';
import { AppAskButton, AppRewardsButton } from './AppRewardsModal';

// One approved app on the shelf: what it pays, who made it, and what this
// member still has left in it today. The button opens the published app page
// (/app/:id) for everyone — including the app's own creator, who would land in
// the workspace editor if this pointed at /build/:id. When the server ranks
// the App Store, the card also carries its rank and this week's players.
// Phones use it for "Recommended for you" only; the list is PhoneAppRow.
export default function AppCard({
  app,
  rank,
  slot = 'card',
  eyebrow,
  note
}: {
  app: EarnHubApp;
  rank?: number;
  slot?: BountySlot;
  // phones: the "Recommended for you" card is this row with a label and why
  eyebrow?: string;
  note?: string;
}) {
  const openApp = useOpenBountyApp();
  const seenRef = useBountySeen(app, slot);
  // Follows the server's answer: the shelf's own value until the member
  // presses the star, then whatever the favorite request returned.
  const [favorited, setFavorited] = useState(Boolean(app.isFavorited));
  useEffect(() => {
    setFavorited(Boolean(app.isFavorited));
  }, [app.isFavorited]);
  const status = getAppStatus(app);
  const playersLine = rank ? getPlayersLine(app) : '';
  const isNew = Boolean(rank && app.popularity?.isNew);
  return (
    <article
      className={cardClass}
      ref={seenRef as React.Ref<HTMLElement>}
    >
      <div
        className={cx(thumbClass, appOpenTapClass)}
        onClick={() => openApp(app, slot)}
        style={
          app.thumbnailUrl
            ? { backgroundImage: `url(${app.thumbnailUrl})` }
            : undefined
        }
        aria-hidden
      >
        {!app.thumbnailUrl && (
          <span className={monogram}>{app.title.slice(0, 1)}</span>
        )}
        {rank ? <span className={rankBadge}>#{rank}</span> : null}
      </div>
      <div className={bodyClass}>
        {eyebrow && <div className={eyebrowClass}>{eyebrow}</div>}
        <h3 className={cx(titleClass, appTitleRowClass)}>
          <span
            className={cx(appTitleTextClass, appOpenTapClass)}
            onClick={() => openApp(app, slot)}
          >
            {app.title}
          </span>
          {isNew && <span className={newBadgeClass}>New</span>}
        </h3>
        <div className={byClass}>
          by{' '}
          {app.ownerUsername ? (
            <UsernameText
              user={{ id: app.ownerId, username: app.ownerUsername }}
            >
              <Link
                to={`/users/${app.ownerUsername}`}
                style={{ fontWeight: 700 }}
              >
                {app.ownerUsername}
              </Link>
            </UsernameText>
          ) : (
            <b>a {SITE_NAME} member</b>
          )}
        </div>
        {note && <div className={noteClass}>{note}</div>}
        {playersLine && <div className={playersClass}>{playersLine}</div>}
        <div className={statusClass}>{status.line}</div>
        {status.ratio > 0 && (
          <div className={barClass} role="img" aria-label={status.line}>
            <i style={{ width: `${Math.round(status.ratio * 100)}%` }} />
          </div>
        )}
        <AppRewardsButton app={app} slot={slot} />
      </div>
      <div className={actionsClass}>
        <Button
          variant="solid"
          tone="flat"
          shape="rounded"
          style={{ borderRadius: 'var(--tw-radius-sm)' }}
          size="md"
          stretch
          onClick={() => openApp(app, slot)}
        >
          Play
        </Button>
        <AppAskButton app={app} />
        <FavoriteButton
          buildId={app.buildId}
          className={favoriteClass}
          favorited={favorited}
          title={app.title}
          onChange={(change) => setFavorited(change.isFavorited)}
        />
      </div>
    </article>
  );
}

const eyebrowClass = css`
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: ${Color.logoBlue()};
`;
const noteClass = css`
  font-size: 1.25rem;
  font-weight: 700;
  color: rgba(15, 23, 42, 0.78);
`;
const cardClass = css`
  display: flex;
  flex-direction: column;
  border-radius: ${borderRadius};
  border: 1px solid var(--home-panel-card-border, rgba(148, 163, 184, 0.35));
  background: rgba(255, 255, 255, 0.94);
  overflow: hidden;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: 9rem minmax(0, 1fr);
    align-items: start;
    padding: 1.2rem;
    gap: 0 1.2rem;
  }
`;
const thumbClass = css`
  position: relative;
  aspect-ratio: 16 / 9;
  background: #101828 center / cover no-repeat;
  display: grid;
  place-items: center;
  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: 1;
    border-radius: ${borderRadius};
  }
`;
const favoriteClass = css`
  width: 4rem;
  height: 4rem;
  border-radius: 999px;
  font-size: 1.5rem;
`;
const actionsClass = css`
  padding: 0 1.5rem 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  margin-top: auto;
  @media (max-width: ${mobileMaxWidth}) {
    grid-column: 1 / -1;
    padding: 1rem 0 0;
  }
`;
const monogram = css`
  font-size: 4rem;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 3rem;
  }
  font-weight: 800;
  color: rgba(255, 255, 255, 0.85);
`;
const bodyClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  padding: 1.3rem 1.5rem 0.6rem;
  flex: 1;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0;
    gap: 0.4rem;
  }
`;
const titleClass = css`
  margin: 0;
  font-size: 1.8rem;
  font-weight: 800;
  color: var(--home-panel-heading, ${Color.darkerGray()});
`;
const byClass = css`
  margin-top: -0.4rem;
  font-size: 1.25rem;
  color: rgba(15, 23, 42, 0.66);
`;
const rankBadge = css`
  position: absolute;
  top: 0.8rem;
  left: 0.8rem;
  min-width: 3rem;
  padding: 0.2rem 0.7rem;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  color: #fff;
  font-size: 1.3rem;
  font-weight: 800;
  line-height: 1.4;
  text-align: center;
  @media (max-width: ${mobileMaxWidth}) {
    top: 0.5rem;
    left: 0.5rem;
    min-width: 2.6rem;
    padding: 0.1rem 0.6rem;
    font-size: 1.2rem;
  }
`;
const playersClass = css`
  margin-top: -0.3rem;
  font-size: 1.25rem;
  font-weight: 700;
  color: ${Color.logoBlue()};
`;
// What this member can earn here today: the card's one reward line.
const statusClass = css`
  font-size: 1.35rem;
  font-weight: 800;
  color: #865910;
`;
const barClass = css`
  height: 0.6rem;
  border-radius: 0.3rem;
  background: rgba(15, 23, 42, 0.08);
  overflow: hidden;
  margin-bottom: 0.6rem;
  > i {
    display: block;
    height: 100%;
    background: ${Color.green()};
    border-radius: 0.3rem;
    transition: width 0.3s ease;
  }
  @media (max-width: ${mobileMaxWidth}) {
    margin-bottom: 0.4rem;
  }
`;
