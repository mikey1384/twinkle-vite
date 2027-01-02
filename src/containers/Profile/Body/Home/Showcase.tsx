import React from 'react';
import { Link } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { getAchievementBadge } from '~/components/AchievementItem/achievementBadges';
import { getNotificationContentTypeLabel } from '~/components/Notification/notificationLabels';
import {
  UnlockAction,
  UnlockEmblem,
  type ProfileUnlock
} from '../Achievements/SettingsUnlocks';

export const shelfGrid = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 16px;
  align-items: start;
  > div {
    min-width: 0;
  }
  > .full {
    grid-column: 1/-1;
  }
  [data-section-panel] {
    border: 1px solid #e2e8f0;
    border-radius: 14px;
    box-shadow: 0 2px 0 #e2e8f0;
    margin: 0;
    background: #fff;
  }
  [data-section-panel] > header {
    background: #fff;
    font: 750 1.7rem/1.35 var(--tw-font-ui, Inter, sans-serif);
    color: #0f172a;
    text-shadow: none;
  }
  [data-section-panel] > main {
    min-height: 0;
    background: #fff;
    padding-top: 0.6rem;
  }
  > div:empty {
    display: none;
  }
  @media (max-width: 640px) {
    grid-template-columns: minmax(0, 1fr);
    /* a short title keeps its buttons on the same line */
    [data-section-panel] > header {
      gap: 0.8rem;
    }
    [data-section-panel] > header > div:first-child {
      min-width: 7rem;
      flex: 1 1 7rem;
    }
  }
`;
// The header link every Profile Showcase shelf uses ("See all →"), shared so
// SectionPanel-based shelves (Mission Progress) match the plain shelves.
export const shelfHeaderLink = css`
  color: var(--tw-tab-ink, #1d4ed8);
  font-family: var(--tw-font-ui, Inter, sans-serif);
  font-weight: 600;
  font-size: 1.3rem;
  line-height: 1.35;
  white-space: nowrap;
  text-decoration: none;
  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`;
const shelf = css`
  padding: 16px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #fff;
  color: #0f172a;
  box-shadow: 0 2px 0 #e2e8f0;
  font-family: var(--tw-font-ui, Inter, sans-serif);
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  h2 {
    font-size: 1.7rem;
    margin: 0;
  }
  a,
  button {
    color: var(--tw-tab-ink, #1d4ed8);
    font-weight: 600;
    font-size: 1.3rem;
  }
  header strong {
    font-size: 1.3rem;
    font-weight: 600;
  }
  button {
    border: 0;
    background: transparent;
    cursor: pointer;
  }
  .tiles {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }
  .tile {
    display: flex;
    align-items: center;
    gap: 7px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 1.3rem;
    text-decoration: none;
  }
`;

export function CompactShelf({
  label,
  to,
  onOpen
}: {
  label: string;
  to?: string;
  onOpen?: () => void;
}) {
  return (
    <div className={shelf} style={{ padding: '12px 16px' }}>
      <header>
        <strong>{label}</strong>
        {to ? (
          <Link to={to}>See all →</Link>
        ) : (
          <button onClick={onOpen}>Show →</button>
        )}
      </header>
    </div>
  );
}

const achievementShelf = css`
  container-type: inline-size;
  header a {
    font-size: max(12px, 1.3rem);
    white-space: nowrap;
  }
  h2 {
    font-size: max(15px, 1.7rem);
  }
  .collections:not(:empty) {
    display: flex;
    flex-direction: column;
    gap: 9px;
    margin-top: 8px;
  }
  .collection {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .collection + .collection {
    border-top: 1px solid var(--tw-line);
    padding-top: 9px;
  }
  h3 {
    display: flex;
    align-items: center;
    gap: 7px;
    font-size: max(13px, 1.35rem);
    color: var(--tw-body);
  }
  h3 span {
    color: var(--tw-muted);
    font-weight: 600;
  }
  h3 svg {
    color: var(--tw-karma-star);
  }
  .perks h3 svg {
    color: var(--tw-partner);
  }
  .awards {
    display: flex;
    flex-wrap: wrap;
    flex: 1;
    gap: 8px;
  }
  /* Equal widths within each row. The link's own width determines whether
     its emblem sits above or beside the title. */
  .awards a {
    container-type: inline-size;
    flex: 1 1 max(108px, 10.8rem);
    min-width: 0;
    background: var(--tw-well);
    color: var(--tw-ink-2);
    border: 1px solid var(--tw-line);
    border-radius: 10px;
    text-decoration: none;
    transition: transform 150ms var(--tw-ease), box-shadow 150ms;
  }
  .awards a:is(:hover, :focus-visible) {
    background: var(--tw-surface);
    border-color: var(--tw-line-strong);
    box-shadow: var(--tw-shadow-pop);
    transform: translateY(-2px);
  }
  @media (prefers-reduced-motion: reduce) {
    .awards a:is(:hover, :focus-visible) {
      transform: none;
      transition: none;
    }
  }
  .award {
    display: flex;
    height: 100%;
    align-items: center;
    gap: 8px;
    padding: 7px 6px;
    line-height: 1.22;
    font-size: max(12px, 1.25rem);
    overflow-wrap: anywhere;
    text-wrap: balance;
  }
  .emblem {
    display: grid;
    place-items: center;
    flex: none;
    position: relative;
    width: max(42px, 4.8rem);
    aspect-ratio: 1;
    border-radius: 8px;
    font-size: 2.4rem;
    color: var(--tw-karma-star);
  }
  .emblem:has(svg) {
    background: var(--tw-karma-bg);
  }
  .emblem img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    border-radius: 8px;
  }
  .perks .emblem::after {
    content: '✓';
    position: absolute;
    bottom: -3px;
    right: -4px;
    background: var(--tw-success-ink);
    border: 2px solid white;
    border-radius: 6px;
    color: white;
    font: 700 12px/15px var(--tw-font-ui);
    width: 15px;
    text-align: center;
  }
  .next {
    display: block;
    margin-top: 12px;
    padding: 9px 12px;
    background: var(--tw-well);
    color: var(--tw-body);
    border: 1px dashed var(--tw-line-strong);
    border-radius: 10px;
    font-size: max(12px, 1.3rem);
  }
  @container (min-width: 720px) {
    .collections.small {
      flex-direction: row;
    }
    .small .collection {
      flex-basis: 0;
    }
    .small .collection + .collection {
      border-top: none;
      padding-top: 0;
      border-left: 1px solid var(--tw-line);
      padding-left: 12px;
    }
  }
  @container (width < max(163px, 16.3rem)) {
    .award {
      flex-direction: column;
      padding: 7px 4px;
      gap: 6px;
      text-align: center;
    }
  }
  @container (width < max(123px, 12.3rem)) or
    (max(163px, 16.3rem) <= width < max(185px, 18.5rem)) {
    .award {
      font-size: max(11.5px, 1.15rem);
      letter-spacing: -0.015em;
    }
  }
  @container (max-width: 390px) {
    header {
      gap: 4px;
    }
    .awards {
      gap: 6px;
    }
  }
`;

function AwardGroup({
  label,
  perks = false,
  to,
  awards
}: {
  label: string;
  perks?: boolean;
  to: string;
  awards: { key: string | number; title: string; emblem: React.ReactNode }[];
}) {
  if (!awards.length) return null;
  return (
    <div
      className={cx('collection', { perks })}
      style={{ flexGrow: awards.length }}
    >
      <h3>
        <Icon icon={perks ? 'unlock' : 'trophy'} />
        {label} <span>{awards.length}</span>
      </h3>
      <div className="awards">
        {awards.map(({ key, title, emblem }) => (
          <Link key={key} to={to}>
            <span className="award">
              <span className="emblem" aria-hidden="true">
                {emblem}
              </span>
              {title}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function AchievementShelf({
  items,
  badges,
  owner,
  to
}: {
  items: ProfileUnlock[];
  badges: { id: number; title: string; type: string }[];
  owner: boolean;
  to: string;
}) {
  const unlocked = items.filter((item) => item.unlocked);
  const locked = items.filter((item) => !item.unlocked);
  const next =
    locked
      .filter((item) => item.currency === 'KP')
      .sort((a, b) => Number(a.required) - Number(b.required))[0] || locked[0];
  return (
    <section className={cx(shelf, achievementShelf)}>
      <header>
        <h2>Achievements &amp; Unlocks</h2>
        <Link to={to}>All achievements →</Link>
      </header>
      <div
        className={cx('collections', {
          small: badges.length + unlocked.length <= 4
        })}
      >
        <AwardGroup
          label="Achievements"
          to={to}
          awards={badges.map((badge) => ({
            key: badge.id,
            title: badge.title,
            emblem: <img alt="" src={getAchievementBadge(badge.type)} />
          }))}
        />
        <AwardGroup
          label="Unlocked perks"
          to={to}
          perks
          awards={unlocked.map((item) => ({
            key: item.key,
            title: item.title,
            emblem: <UnlockEmblem item={item} />
          }))}
        />
      </div>
      {owner && next && <UnlockAction item={next} next />}
    </section>
  );
}

const likePaths: Record<string, string> = {
  video: 'videos',
  url: 'links',
  build: 'app',
  subject: 'subjects',
  comment: 'comments',
  picture: 'pictures',
  dailyReflection: 'daily-reflections',
  aiStory: 'ai-stories',
  bounty: 'bounties',
  arenaChallenge: 'arena-challenges',
  missionPass: 'mission-passes',
  achievementPass: 'achievement-unlocks'
};
export function ActivityShelf({
  kind,
  data,
  to,
  compact
}: {
  kind: 'watched' | 'likes';
  data: { count: number; items: any[] };
  to: string;
  compact: boolean;
}) {
  const label =
    kind === 'likes'
      ? `${data.count.toLocaleString()} likes`
      : `${data.count.toLocaleString()} videos watched`;
  const discover = kind === 'watched' ? '/videos' : '/explore';
  const emptyLabel =
    kind === 'watched' ? 'Find a video to watch' : 'Discover posts to like';
  if (compact)
    return (
      <CompactShelf
        label={data.count ? label : emptyLabel}
        to={data.count ? to : discover}
      />
    );
  return (
    <section className={shelf}>
      <header>
        <h2>{label}</h2>
        <Link to={to}>See all →</Link>
      </header>
      <div className="tiles">
        {data.items.map((item) => (
          <Link
            className="tile"
            key={item.id}
            to={
              kind === 'watched'
                ? `/videos/${item.id}`
                : likePaths[item.type]
                  ? `/${likePaths[item.type]}/${item.targetId}`
                  : to
            }
          >
            {item.title ||
              `Liked a ${getNotificationContentTypeLabel({ contentType: item.type })} · ${new Date(item.timeStamp * 1000).toLocaleDateString()}`}
          </Link>
        ))}
        {!data.count && (
          <Link className="tile" to={discover}>
            {emptyLabel} →
          </Link>
        )}
      </div>
    </section>
  );
}
