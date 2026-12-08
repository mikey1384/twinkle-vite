import React from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { getAchievementBadge } from '~/components/AchievementItem/achievementBadges';
import { getNotificationContentTypeLabel } from '~/components/Notification/notificationLabels';
import {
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
  .next {
    background: #f8fafc;
    color: #475569;
    border-style: dashed;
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
  const locked = items.filter((item) => !item.unlocked);
  const next =
    locked
      .filter((item) => item.currency === 'KP')
      .sort((a, b) => Number(a.required) - Number(b.required))[0] || locked[0];
  return (
    <section className={shelf}>
      <header>
        <h2>Achievements &amp; Unlocks</h2>
        <Link to={to}>All achievements →</Link>
      </header>
      <div className="tiles">
        {badges.map((badge) => (
          <Link className="tile" key={badge.id} to={to}>
            <img
              width={34}
              height={34}
              alt=""
              src={getAchievementBadge(badge.type)}
            />
            {badge.title}
          </Link>
        ))}
      </div>
      <div className="tiles">
        {items
          .filter((item) => item.unlocked)
          .map((item) => (
            <Link className="tile" key={item.key} to={to}>
              <UnlockEmblem item={item} />
              {item.title} ✓
            </Link>
          ))}
        {owner && next && (
          <Link to="/settings" className="tile next">
            Next unlock · {next.title} · {next.required?.toLocaleString()}{' '}
            {next.currency} →
          </Link>
        )}
      </div>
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
