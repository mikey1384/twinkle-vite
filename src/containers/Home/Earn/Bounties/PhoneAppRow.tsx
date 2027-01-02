import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import FavoriteButton from '~/components/Build/FavoriteButton';
import Link from '~/components/Link';
import UsernameText from '~/components/Texts/UsernameText';
import { Color, borderRadius } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';
import AppRewardsModal from './AppRewardsModal';
import {
  appOpenTapClass,
  getAppStatus,
  getPlayersLine,
  newBadgeClass
} from './appCardHelpers';
import { useBountySeen, useOpenBountyApp } from './bountyTracking';
import type { EarnHubApp } from './useEarnHub';

// One app on a phone: picture, name, maker, today's reward line and Play. The
// same small shape as "Jump back in", so a long list stays easy to scan.
// Tapping the reward line opens the rewards window, which also holds the star
// and Ask: a full card per app repeated six controls about thirty times.
export default function PhoneAppRow({
  app,
  rank
}: {
  app: EarnHubApp;
  rank?: number;
}) {
  const openApp = useOpenBountyApp();
  const seenRef = useBountySeen(app, 'card');
  const [rewardsShown, setRewardsShown] = useState(false);
  // Follows the server's answer until the member presses the star.
  const [favorited, setFavorited] = useState(Boolean(app.isFavorited));
  useEffect(() => {
    setFavorited(Boolean(app.isFavorited));
  }, [app.isFavorited]);
  const status = getAppStatus(app);
  const playersLine = rank ? getPlayersLine(app) : '';
  return (
    <article className={rowClass} ref={seenRef as React.Ref<HTMLElement>}>
      <div
        className={cx(thumbClass, appOpenTapClass)}
        onClick={() => openApp(app, 'card')}
        style={
          app.thumbnailUrl
            ? { backgroundImage: `url(${app.thumbnailUrl})` }
            : undefined
        }
        aria-hidden
      >
        {!app.thumbnailUrl && app.title.slice(0, 1)}
        {rank ? <span className={rankClass}>#{rank}</span> : null}
      </div>
      <div className={mainClass}>
        <h3 className={titleClass}>
          <span
            className={appOpenTapClass}
            onClick={() => openApp(app, 'card')}
          >
            {app.title}
          </span>
          {rank && app.popularity?.isNew ? (
            <span className={newBadgeClass}>New</span>
          ) : null}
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
        {playersLine && <div className={playersClass}>{playersLine}</div>}
        <button
          type="button"
          className={statusClass}
          aria-haspopup="dialog"
          onClick={() => setRewardsShown(true)}
        >
          {status.line}
          <Icon icon="chevron-right" style={{ marginLeft: '0.5rem' }} />
        </button>
      </div>
      <Button
        variant="solid"
        tone="flat"
        shape="rounded"
        size="sm"
        onClick={() => openApp(app, 'card')}
      >
        Play
      </Button>
      {rewardsShown && (
        <AppRewardsModal
          app={app}
          slot="card"
          favorite={
            <FavoriteButton
              buildId={app.buildId}
              className={favoriteClass}
              favorited={favorited}
              title={app.title}
              onChange={(change) => setFavorited(change.isFavorited)}
            />
          }
          onHide={() => setRewardsShown(false)}
        />
      )}
    </article>
  );
}

const rowClass = css`
  display: grid;
  grid-template-columns: 6.4rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 1.1rem;
  padding: 0.9rem 1rem;
  border-radius: ${borderRadius};
  border: 1px solid var(--home-panel-card-border, rgba(148, 163, 184, 0.35));
  background: rgba(255, 255, 255, 0.94);
  min-width: 0;
`;
const thumbClass = css`
  position: relative;
  width: 6.4rem;
  aspect-ratio: 1;
  border-radius: ${borderRadius};
  background: #101828 center / cover no-repeat;
  display: grid;
  place-items: center;
  font-size: 2.4rem;
  font-weight: 800;
  color: rgba(255, 255, 255, 0.85);
`;
const rankClass = css`
  position: absolute;
  top: 0.3rem;
  left: 0.3rem;
  padding: 0 0.5rem;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.82);
  color: #fff;
  font-size: 1.1rem;
  line-height: 1.5;
`;
const mainClass = css`
  min-width: 0;
`;
const titleClass = css`
  margin: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.6rem;
  font-size: 1.6rem;
  font-weight: 800;
  line-height: 1.3;
  color: var(--home-panel-heading, ${Color.darkerGray()});
  overflow-wrap: anywhere;
`;
const byClass = css`
  font-size: 1.2rem;
  color: rgba(15, 23, 42, 0.66);
`;
const playersClass = css`
  font-size: 1.2rem;
  font-weight: 700;
  color: ${Color.logoBlue()};
`;
const statusClass = css`
  display: block;
  padding: 0.4rem 0;
  border: 0;
  background: none;
  text-align: left;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 800;
  line-height: 1.35;
  color: #865910;
  cursor: pointer;
`;
const favoriteClass = css`
  width: 4rem;
  height: 4rem;
  border-radius: 999px;
  font-size: 1.5rem;
`;
