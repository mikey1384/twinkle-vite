import React from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import Link from '~/components/Link';
import { Color, borderRadius } from '~/constants/css';
import { SITE_NAME } from '~/constants/siteBrand';
import type { EarnHubApp } from './useEarnHub';
import {
  getAppStatus,
  getPlayersLine,
  newBadgeClass,
  appTitleRowClass,
  appTitleTextClass,
  appOpenTapClass
} from './appCardHelpers';
import { useBountySeen, useOpenBountyApp } from './bountyTracking';
import { AppAskButton, AppRewardsButton } from './AppRewardsModal';

// One line of the desktop "See all apps" list: rank, picture, who made it,
// what it pays and how many played this week. Phones use AppCard rows instead.
export default function AppRow({ app }: { app: EarnHubApp }) {
  const openApp = useOpenBountyApp();
  const seenRef = useBountySeen(app, 'row');
  const playersLine = getPlayersLine(app);
  return (
    <li className={rowClass} ref={seenRef as React.Ref<HTMLLIElement>}>
      <span className={rankClass}>{app.popularity?.rank ?? ''}</span>
      <div
        className={cx(thumbClass, appOpenTapClass)}
        onClick={() => openApp(app, 'row')}
        style={
          app.thumbnailUrl
            ? { backgroundImage: `url(${app.thumbnailUrl})` }
            : undefined
        }
        aria-hidden
      >
        {!app.thumbnailUrl && app.title.slice(0, 1)}
      </div>
      <div className={mainClass}>
        <div className={cx(titleClass, appTitleRowClass)}>
          <span
            className={cx(appTitleTextClass, appOpenTapClass)}
            onClick={() => openApp(app, 'row')}
          >
            {app.title}
          </span>
          {app.popularity?.isNew && <span className={newBadgeClass}>New</span>}
        </div>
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
        <div className={payClass}>{getAppStatus(app).line}</div>
      </div>
      <div className={factsClass}>
        {playersLine && <span className={playersClass}>{playersLine}</span>}
        <AppRewardsButton app={app} slot="row" className={rewardsLinkClass} />
      </div>
      <div className={actionsClass}>
        <AppAskButton app={app} />
        <Button
          color="logoBlue"
          variant="solid"
          tone="flat"
          shape="rounded"
          size="sm"
          style={{ minWidth: '8rem' }}
          onClick={() => openApp(app, 'row')}
        >
          Play
        </Button>
      </div>
    </li>
  );
}

const rowClass = css`
  display: grid;
  grid-template-columns: 3rem 6.4rem minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 1.4rem;
  padding: 1rem 1.4rem;
  border-radius: ${borderRadius};
  border: 1px solid var(--home-panel-card-border, rgba(148, 163, 184, 0.35));
  background: rgba(255, 255, 255, 0.94);
`;
const actionsClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
`;
const rankClass = css`
  font-size: 1.8rem;
  font-weight: 800;
  color: rgba(15, 23, 42, 0.5);
  text-align: center;
`;
const thumbClass = css`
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
const mainClass = css`
  min-width: 0;
`;
const titleClass = css`
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--home-panel-heading, ${Color.darkerGray()});
  overflow-wrap: anywhere;
`;
const byClass = css`
  font-size: 1.25rem;
  color: rgba(15, 23, 42, 0.66);
`;
const factsClass = css`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
  text-align: right;
`;
const rewardsLinkClass = css`
  align-self: flex-end;
  font-size: 1.2rem;
`;
// Today's reward line, under the name as on the cards.
const payClass = css`
  font-size: 1.3rem;
  font-weight: 800;
  color: #865910;
`;
const playersClass = css`
  font-size: 1.2rem;
  font-weight: 700;
  color: ${Color.logoBlue()};
`;
