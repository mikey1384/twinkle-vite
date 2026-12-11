import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import { useAppContext, useKeyContext } from '~/contexts';
import { PRESENCE_HIDDEN_USER_IDS } from '~/helpers/hiddenPresence';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import {
  matchedLaunchTarget,
  useActiveDirectChallenge,
  useWalkUp
} from '~/helpers/hooks/useSocialWalkups';
import { isActivityShown } from '~/helpers/presenceVisibility';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import {
  joinActions,
  primaryJoinAction,
  joinableBadge,
  readJoinable,
  socialWalkupStore,
  type JoinIntent
} from '~/helpers/socialWalkups';

// "Play Baduk with KenGo" / "Watch": what a member can do about someone who
// is in an app that said they can be joined (Twinkle.social.setJoinable).
// Shown in the profile popup, which is also what a Live now face opens.
// Renders nothing for anyone else, so apps that have not adopted this change
// nothing here.
const panelCls = css`
  margin: 0 0 1rem;
  padding: 0.9rem 1rem 1rem;
  border-radius: 1.1rem;
  background: rgba(47, 191, 113, 0.09);
  border: 1px solid rgba(47, 191, 113, 0.28);
  .social-where {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    font-size: 1.2rem;
    line-height: 1.35;
    color: #2a3b33;
  }
  .social-dot {
    flex: 0 0 auto;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #2fbf71;
  }
  .social-dot[data-state='busy-watchable'],
  .social-dot[data-state='busy'] {
    background: #e8a33d;
  }
  .social-where b {
    font-weight: 700;
  }
  .social-text {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .social-buttons {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    margin-top: 0.8rem;
  }
  .social-buttons > button {
    flex: 1 1 9rem;
    min-width: 0;
    min-height: 3.6rem;
  }
  /* Watch beside Challenge / Play: only as wide as its word. */
  .social-buttons > button.social-watch-secondary {
    flex: 0 0 auto;
    min-width: 7.2rem;
  }
  .social-buttons > button span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .social-sent-btn {
    position: relative;
    overflow: hidden;
    flex: 1 1 9rem;
    min-width: 0;
    min-height: 3.6rem;
    padding: 0.6rem 1.1rem 0.7rem;
    border: 1px solid #b9d4fa;
    border-radius: 0.85rem;
    background: #eef5ff;
    color: #1d5bb8;
    font: inherit;
    font-size: 1.3rem;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    cursor: pointer;
  }
  .social-sent-btn:hover {
    background: #e1eeff;
  }
  .social-sent-drain {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: #418ceb;
    transform-origin: left center;
    animation: socialSentDrain var(--drain-total-ms, 45000ms) linear
      var(--drain-delay-ms, 0ms) forwards;
  }
  @keyframes socialSentDrain {
    from {
      transform: scaleX(1);
    }
    to {
      transform: scaleX(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .social-sent-drain {
      animation: none;
    }
  }
`;

export default function SocialJoinActions({
  member,
  activity,
  presence,
  source,
  onDone
}: {
  member: { id: number; username: string; profilePicUrl?: string | null };
  activity: any;
  presence: { isOnline?: boolean; isAway?: boolean } | null | undefined;
  source: 'live_now' | 'profile';
  onDone?: () => void;
}) {
  const myId = useKeyContext((v) => v.myState.userId);
  const walkAwayFromMember = useAppContext(
    (v) => v.requestHelpers.walkAwayFromMember
  );
  const buttonColor = useRoleColor('button', { fallback: 'logoBlue' }).colorKey;
  const blockedIds = useBlockedUsers().blockedIds;
  const navigate = useNavigate();
  const walkUp = useWalkUp();
  const activeChallenge = useActiveDirectChallenge();
  const [pending, setPending] = useState<JoinIntent | null>(null);

  const buildId = Number(activity?.id || 0);
  const challengeMatchesHost =
    buildId > 0 &&
    activeChallenge?.buildId === buildId &&
    activeChallenge.visit.host.id === member.id;
  const challengeSent =
    challengeMatchesHost && activeChallenge?.visit.status === 'waiting';
  const sentWalkupId = challengeSent ? activeChallenge?.visit.walkupId : null;
  const sentDrainStyle = useMemo(() => {
    if (!challengeSent || !activeChallenge) return undefined;
    const totalMs = Math.max(1000, activeChallenge.visit.ttlMs || 45_000);
    const deadline =
      activeChallenge.visit.localExpiresAt || activeChallenge.visit.expiresAt;
    const remainingMs = deadline
      ? Math.max(0, Math.min(totalMs, deadline - Date.now()))
      : totalMs;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return {
      '--drain-total-ms': `${totalMs}ms`,
      '--drain-delay-ms': `-${elapsedMs}ms`
    } as React.CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challengeSent, sentWalkupId]);

  const joinable = readJoinable(activity);
  if (
    !myId ||
    !joinable ||
    member.id === myId ||
    blockedIds.has(member.id) ||
    PRESENCE_HIDDEN_USER_IDS.includes(member.id) ||
    !isActivityShown({
      userId: member.id,
      activity,
      presence,
      hiddenUserIds: PRESENCE_HIDDEN_USER_IDS
    })
  )
    return null;

  const appTitle = String(activity.title || 'this app');
  const challengeAccepted =
    challengeMatchesHost &&
    activeChallenge?.visit.status === 'matched' &&
    Boolean(activeChallenge.match?.matchKey);
  // While a challenge to them is out (or accepted), the secondary Watch
  // steps aside, as on Live now: watching would replace the challenge.
  const actions = joinActions({
    joinable,
    appTitle,
    username: member.username
  }).filter(
    (action, index) =>
      !(index > 0 && action.intent === 'watch' && (challengeSent || challengeAccepted))
  );

  return (
    <div className={panelCls} data-social-join>
      <div className="social-where">
        <span className="social-dot" data-state={joinable.state} aria-hidden />
        <span className="social-text">
          In <b>{appTitle}</b> · {joinableBadge(joinable)}
        </span>
      </div>
      {actions.length > 0 ? (
        <div className="social-buttons">
          {actions.map((action, index) => {
            const isPlayAction = action.intent === 'play';
            const isSent = isPlayAction && challengeSent;
            const isAccepted = isPlayAction && challengeAccepted;
            if (isSent && activeChallenge) {
              return (
                <button
                  key={action.intent}
                  type="button"
                  className="social-sent-btn"
                  title="Tap to cancel"
                  onClick={handleCancelSent}
                >
                  <span aria-hidden>✓</span>
                  <span>Challenge sent</span>
                  <span aria-hidden>×</span>
                  <span
                    key={sentWalkupId || 'sent'}
                    className="social-sent-drain"
                    style={sentDrainStyle}
                    aria-hidden
                  />
                </button>
              );
            }
            const label = isAccepted ? 'Join match' : action.label;
            return (
              <Button
                key={action.intent}
                className={
                  action.intent === 'watch' && index > 0
                    ? 'social-watch-secondary'
                    : undefined
                }
                color={isAccepted ? 'green' : buttonColor}
                variant={action.intent === 'watch' ? 'soft' : 'solid'}
                tone="raised"
                size="sm"
                uppercase={false}
                loading={pending === action.intent}
                disabled={!!pending}
                onClick={() =>
                  isAccepted ? handleOpenAcceptedMatch() : handleJoin(action.intent)
                }
              >
                {label}
              </Button>
            );
          })}
        </div>
      ) : null}
    </div>
  );

  function handleCancelSent() {
    if (!activeChallenge) return;
    if (activeChallenge.visit.host?.id) {
      socialWalkupStore.noteChallengeCancelled(
        activeChallenge.buildId,
        activeChallenge.visit.host.id
      );
    }
    if (activeChallenge.visit.walkupId) {
      void walkAwayFromMember({
        buildId: activeChallenge.buildId,
        walkupId: activeChallenge.visit.walkupId
      });
    }
    socialWalkupStore.setVisit(activeChallenge.buildId, null);
  }

  function handleOpenAcceptedMatch() {
    if (!activeChallenge?.match?.matchKey) return;
    navigate(`/app/${buildId}`, {
      state: {
        buildLaunchTarget: matchedLaunchTarget(buildId, activeChallenge.match)
      }
    });
    onDone?.();
  }

  async function handleJoin(intent: JoinIntent) {
    if (pending || !joinable) return;
    setPending(intent);
    try {
      await walkUp({
        buildId,
        host: {
          id: member.id,
          username: member.username,
          profilePicUrl: member.profilePicUrl || null
        },
        intent,
        verb:
          intent === 'watch'
            ? 'watch'
            : intent === 'play'
              ? primaryJoinAction(joinable)?.verb
              : undefined,
        source,
        appTitle
      });
      onDone?.();
    } finally {
      setPending(null);
    }
  }
}
