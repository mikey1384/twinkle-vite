import React from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import Icon from '~/components/Icon';
import ProfilePic from '~/components/ProfilePic';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { DARK_CITADEL_PRIVATE_ROOM_PATH } from '~/constants/meetupQuest';
import { SITE_NAME } from '~/constants/siteBrand';
import { timeSince } from '~/helpers/timeStampHelpers';
import {
  BROUGHT_FRIENDS_ANCHOR_ID,
  BROUGHT_FRIENDS_TIERS,
  broughtFriendsHeadline,
  getBroughtFriendsTier,
  getNextBroughtFriendsTier,
  readReferrals
} from '~/components/BroughtFriendsBadge/tiers';

// How a friend joined: a Minecraft vouch, Join Twinkle on a Bridge Builder
// check-in code, signing up from one of this member's apps on its own
// address, or (guest) a private Dark Citadel room.
function referralSourceLabel(source: string) {
  if (source === 'minecraft') return 'Minecraft';
  if (source === 'checkin') return 'Bridge Builder';
  if (source === 'app') return 'Their app';
  return 'The Dark Citadel';
}
function referralSourceIcon(source: string) {
  if (source === 'minecraft') return 'cubes';
  if (source === 'checkin') return 'qrcode';
  if (source === 'app') return 'rocket';
  return 'fire';
}

// "Brought N people to Twinkle": rendered inside Profile > Achievements as a
// calm, cohesive light card alongside every other achievement.
// Nothing at zero, on anyone's profile, your own included (Mikey, 2026-09-28).
export default function BroughtFriends({ profile }: { profile: any }) {
  const referrals = readReferrals(profile?.referrals);
  if (!referrals) return null;
  const { count, recent } = referrals;
  if (count <= 0) return null;
  const tier = getBroughtFriendsTier(count);
  if (!tier) return null;
  const next = getNextBroughtFriendsTier(count);
  const progress = next
    ? Math.min(1, Math.max(0, count / next.min))
    : 1;
  const tierIndex = BROUGHT_FRIENDS_TIERS.findIndex((t) => t.min === tier.min);

  return (
    <ErrorBoundary componentPath="Profile/Body/Achievements/BroughtFriends">
      <section
        id={BROUGHT_FRIENDS_ANCHOR_ID}
        aria-label={broughtFriendsHeadline(count)}
        className={css`
          background: var(--tw-surface, #ffffff);
          border: 1px solid var(--tw-line, #e2e8f0);
          border-radius: var(--tw-radius-lg, 16px);
          box-shadow: var(--tw-shadow-card);
          overflow: hidden;
          color: var(--tw-ink, #0f172a);
          @media (max-width: ${mobileMaxWidth}) {
            border-radius: 0;
            border-left: none;
            border-right: none;
          }
        `}
      >
        <div
          className={css`
            display: grid;
            grid-template-columns: auto minmax(0, 1fr);
            gap: 2rem;
            align-items: center;
            padding: 2rem 2.2rem;
            @media (max-width: ${mobileMaxWidth}) {
              grid-template-columns: minmax(0, 1fr);
              justify-items: center;
              text-align: center;
              gap: 1.4rem;
              padding: 1.8rem 1.4rem;
            }
          `}
        >
          <div
            className={css`
              width: 8.4rem;
              height: 8.4rem;
              border-radius: 50%;
              background: var(--tw-well, #f8fafc);
              border: 1px solid var(--tw-line, #e2e8f0);
              display: flex;
              align-items: center;
              justify-content: center;
              padding: 0.7rem;
              flex-shrink: 0;
              @media (max-width: ${mobileMaxWidth}) {
                width: 7.2rem;
                height: 7.2rem;
              }
            `}
          >
            <img
              src={tier.badgeSrc}
              alt={`${tier.name} badge`}
              className={css`
                display: block;
                width: 100%;
                height: 100%;
                object-fit: contain;
              `}
            />
          </div>

          <div
            className={css`
              min-width: 0;
              width: 100%;
            `}
          >
            <div
              className={css`
                display: flex;
                flex-wrap: wrap;
                align-items: center;
                gap: 0.8rem;
                @media (max-width: ${mobileMaxWidth}) {
                  justify-content: center;
                }
              `}
            >
              <h3
                className={css`
                  margin: 0;
                  font-size: 1.9rem;
                  font-weight: 700;
                  color: var(--tw-ink, #0f172a);
                  line-height: 1.25;
                `}
              >
                {broughtFriendsHeadline(count)}
              </h3>
              <span
                className={css`
                  display: inline-flex;
                  align-items: center;
                  gap: 0.5rem;
                  padding: 0.25rem 0.85rem;
                  border-radius: 9999px;
                  background: var(--tw-well, #f8fafc);
                  border: 1px solid var(--tw-line, #e2e8f0);
                  font-size: 1.25rem;
                  font-weight: 700;
                  color: var(--tw-ink-2, #1e293b);
                `}
              >
                <span
                  aria-hidden
                  style={{ background: tier.color }}
                  className={css`
                    width: 0.75rem;
                    height: 0.75rem;
                    border-radius: 50%;
                    flex-shrink: 0;
                  `}
                />
                {tier.name} · Tier {tierIndex + 1} of{' '}
                {BROUGHT_FRIENDS_TIERS.length}
              </span>
            </div>

            <div
              className={css`
                margin-top: 1.2rem;
                max-width: 54rem;
                @media (max-width: ${mobileMaxWidth}) {
                  margin-left: auto;
                  margin-right: auto;
                }
              `}
            >
              <div
                className={css`
                  display: flex;
                  justify-content: space-between;
                  align-items: baseline;
                  gap: 1rem;
                  font-size: 1.3rem;
                  color: var(--tw-muted, #64748b);
                  margin-bottom: 0.55rem;
                  @media (max-width: ${mobileMaxWidth}) {
                    flex-direction: column;
                    align-items: center;
                    gap: 0.2rem;
                  }
                `}
              >
                <span>
                  {next
                    ? `Next tier: ${next.name} (${next.min.toLocaleString()}+)`
                    : 'Highest community tier reached'}
                </span>
                <span
                  className={css`
                    font-weight: 700;
                    color: var(--tw-ink-2, #1e293b);
                    font-variant-numeric: tabular-nums;
                  `}
                >
                  {next
                    ? `${count.toLocaleString()} / ${next.min.toLocaleString()}`
                    : `${count.toLocaleString()} total`}
                </span>
              </div>
              <div
                className={css`
                  height: 0.8rem;
                  border-radius: 9999px;
                  background: var(--tw-well-hover, #f1f5f9);
                  overflow: hidden;
                `}
              >
                <div
                  style={{ width: `${Math.max(4, Math.round(progress * 100))}%` }}
                  className={css`
                    height: 100%;
                    border-radius: 9999px;
                    background: var(--tw-accent, #418ceb);
                    transition: width 0.25s var(--tw-ease);
                  `}
                />
              </div>
            </div>
          </div>
        </div>

        <div
          className={css`
            padding: 1.4rem 2.2rem;
            border-top: 1px solid var(--tw-line, #e2e8f0);
            background: var(--tw-well, #f8fafc);
            @media (max-width: ${mobileMaxWidth}) {
              padding: 1.2rem 1.4rem;
            }
          `}
        >
          <div
            className={css`
              font-size: 1.2rem;
              font-weight: 700;
              letter-spacing: 0.04em;
              text-transform: uppercase;
              color: var(--tw-muted, #64748b);
              margin-bottom: 1rem;
            `}
          >
            Community Tier Ladder
          </div>
          <TierLadder count={count} />
        </div>

        {recent.length > 0 && (
          <div
            className={css`
              padding: 1.4rem 2.2rem;
              border-top: 1px solid var(--tw-line, #e2e8f0);
              @media (max-width: ${mobileMaxWidth}) {
                padding: 1.2rem 1.4rem;
              }
            `}
          >
            <div
              className={css`
                font-size: 1.25rem;
                font-weight: 700;
                color: var(--tw-muted, #64748b);
                margin-bottom: 0.9rem;
              `}
            >
              {recent.length < count ? 'Most recent to join' : 'People who joined'}
            </div>
            <div
              className={css`
                display: flex;
                flex-wrap: wrap;
                gap: 0.8rem;
              `}
            >
              {recent.map((person) => (
                <Link
                  key={person.userId}
                  to={`/users/${person.username}`}
                  className={css`
                    display: inline-flex;
                    align-items: center;
                    gap: 0.8rem;
                    min-width: 0;
                    max-width: 100%;
                    padding: 0.45rem 1.15rem 0.45rem 0.45rem;
                    border-radius: 9999px;
                    background: var(--tw-well, #f8fafc);
                    border: 1px solid var(--tw-line, #e2e8f0);
                    color: var(--tw-ink, #0f172a);
                    text-decoration: none;
                    transition:
                      border-color 0.15s var(--tw-ease),
                      background-color 0.15s var(--tw-ease);
                    &:hover {
                      border-color: var(--tw-line-strong, #cbd5e1);
                      background: var(--tw-well-hover, #f1f5f9);
                      text-decoration: none;
                    }
                  `}
                >
                  <ProfilePic
                    userId={person.userId}
                    profilePicUrl={person.profilePicUrl || undefined}
                    style={{ width: '3rem', flexShrink: 0 }}
                  />
                  <span
                    className={css`
                      display: flex;
                      flex-direction: column;
                      min-width: 0;
                      line-height: 1.25;
                      text-align: left;
                    `}
                  >
                    <span
                      className={css`
                        font-size: 1.35rem;
                        font-weight: 700;
                        color: var(--tw-ink, #0f172a);
                        overflow: hidden;
                        text-overflow: ellipsis;
                        white-space: nowrap;
                      `}
                    >
                      <UsernameText user={{ id: person.userId, username: person.username }}>
                        {person.username}
                      </UsernameText>
                    </span>
                    <span
                      className={css`
                        font-size: 1.15rem;
                        color: var(--tw-muted, #64748b);
                        white-space: nowrap;
                      `}
                    >
                      <Icon
                        icon={referralSourceIcon(person.source)}
                        style={{ marginRight: '0.4rem' }}
                      />
                      {referralSourceLabel(person.source)}
                      {person.joinedAt ? ` · ${timeSince(person.joinedAt)}` : ''}
                    </span>
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}

        <div
          className={css`
            padding: 1.1rem 2.2rem;
            border-top: 1px solid var(--tw-line, #e2e8f0);
            background: var(--tw-well, #f8fafc);
            font-size: 1.25rem;
            line-height: 1.5;
            color: var(--tw-muted, #64748b);
            a {
              color: var(--tw-accent-ink, #2563eb);
              font-weight: 600;
            }
            @media (max-width: ${mobileMaxWidth}) {
              padding: 1.1rem 1.4rem;
            }
          `}
        >
          <Icon icon="user-plus" style={{ marginRight: '0.6rem' }} />
          Earned when friends join {SITE_NAME}: play{' '}
          <Link to={DARK_CITADEL_PRIVATE_ROOM_PATH}>The Dark Citadel</Link> with
          them in a private room, let them sign up from your Bridge Builder
          check-in code, or vouch for them on our Minecraft server (moderators).
        </div>
      </section>
    </ErrorBoundary>
  );
}

function TierLadder({ count }: { count: number }) {
  return (
    <ol
      aria-label="Community tiers"
      className={css`
        display: grid;
        grid-template-columns: repeat(6, minmax(0, 1fr));
        gap: 0.8rem;
        list-style: none;
        margin: 0;
        padding: 0;
        @media (max-width: ${mobileMaxWidth}) {
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 0.7rem;
        }
      `}
    >
      {BROUGHT_FRIENDS_TIERS.map((tier, index) => {
        const earned = count >= tier.min;
        const nextTier = BROUGHT_FRIENDS_TIERS[index + 1];
        const isCurrent = earned && (!nextTier || count < nextTier.min);
        return (
          <li
            key={tier.min}
            title={`${tier.name}: ${tier.min.toLocaleString()}+ ${
              tier.min === 1 ? 'person' : 'people'
            }${earned ? ' (earned)' : ''}`}
            className={css`
              display: flex;
              flex-direction: column;
              align-items: center;
              gap: 0.35rem;
              padding: 0.8rem 0.5rem;
              border-radius: var(--tw-radius-md, 12px);
              background: ${isCurrent
                ? 'var(--tw-surface, #ffffff)'
                : earned
                  ? 'rgba(255, 255, 255, 0.7)'
                  : 'transparent'};
              border: 1px solid
                ${isCurrent
                  ? 'var(--tw-accent-border, #bfdbfe)'
                  : earned
                    ? 'var(--tw-line, #e2e8f0)'
                    : 'transparent'};
              text-align: center;
              min-width: 0;
            `}
          >
            <img
              src={tier.badgeSrc}
              alt=""
              loading="lazy"
              className={css`
                width: 4rem;
                height: 4rem;
                object-fit: contain;
                filter: ${earned ? 'none' : 'grayscale(1) opacity(0.38)'};
                @media (max-width: ${mobileMaxWidth}) {
                  width: 3.4rem;
                  height: 3.4rem;
                }
              `}
            />
            <span
              className={css`
                font-size: 1.2rem;
                font-weight: ${isCurrent ? 700 : 600};
                color: ${earned
                  ? 'var(--tw-ink, #0f172a)'
                  : 'var(--tw-muted, #64748b)'};
                line-height: 1.2;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
                max-width: 100%;
              `}
            >
              {tier.name}
            </span>
            <span
              className={css`
                font-size: 1.1rem;
                font-weight: 600;
                font-variant-numeric: tabular-nums;
                color: ${isCurrent
                  ? 'var(--tw-accent-ink, #2563eb)'
                  : 'var(--tw-muted, #64748b)'};
              `}
            >
              {tier.min.toLocaleString()}+
            </span>
          </li>
        );
      })}
    </ol>
  );
}
