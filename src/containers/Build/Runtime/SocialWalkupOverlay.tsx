import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import { ringFrameOnly } from '~/components/Avatar/AvatarFrame';
import ProfilePic from '~/components/ProfilePic';
import useUserPopupTrigger from '~/components/UserPopup/useUserPopupTrigger';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import type { User } from '~/types';
import {
  useOwnJoinable,
  useSocialBuildState,
  useWalkUp
} from '~/helpers/hooks/useSocialWalkups';
import {
  arrivalText,
  CHALLENGE_ACCEPTED_BANNER_TTL_MS,
  CHALLENGE_MODE,
  queueChipText,
  returnToWatchVisit,
  socialWalkupStore,
  visitLine,
  visitNoteShown,
  visitorBannerText,
  watchedHostJoinable,
  watchOverlayChallengeAction,
  type SocialPerson,
  type SocialVisit,
  type WaitingVisitor
} from '~/helpers/socialWalkups';

// Drawn by Twinkle over the app, so every app gets the same walk-up manners
// (projects/arcade-walkup/SPEC.md "Experience"):
// - for the member being joined: a small edge banner ("mikey walked up ·
//   next game?") that never blocks the app and fades by itself, and a queue
//   chip while people wait. Ignoring is a soft no; nothing is ever "declined".
// - for the member who walked up: one line saying where things stand
//   ("You're next", "KenGo's still in a game...", "KenGo isn't here right now").
// - for the member whose open room someone dropped into from Live now: a
//   tiny passing toast ("mikey joined from Live now") that takes no taps.
//   They are already in; the app's own "joined" is the real news.
// The app decides when anything starts (Twinkle.social.accept).
export const SOCIAL_BANNER_MS = 12_000;
export const SOCIAL_ARRIVAL_MS = 4_000;
const VISIT_NOTE_MS = 9_000;
const HOST_NOTE_MS = 4_200;
// A challenge sent while watching that ended without a match: its note shows
// for a moment, then the "Watching {host}" bar (with Challenge) comes back.
const WATCH_RESTORE_MS = 4_500;
const WATCH_RESTORE_STATUSES = new Set<SocialVisit['status']>([
  'later',
  'unavailable',
  'released',
  'missed',
  'declined',
  'timed_out',
  'cancelled'
]);
// A member who turned walk-ups off sees a quiet reminder for a moment when
// an app could have made them joinable, never a permanent fixture.
const OFF_CHIP_MS = 8_000;
const HOST_RING_RADIUS = 19;
const HOST_RING_CIRCUMFERENCE = 2 * Math.PI * HOST_RING_RADIUS;

const hostRingDrain = keyframes`
  from {
    stroke-dashoffset: 0;
  }
  to {
    stroke-dashoffset: ${HOST_RING_CIRCUMFERENCE};
  }
`;

const layerClass = css`
  position: absolute;
  z-index: 150;
  top: calc(env(safe-area-inset-top, 0px) + 10px);
  left: 10px;
  right: 10px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  /* Only the banner, chip and note take taps; the app keeps the rest. */
  pointer-events: none;
  font-size: 15px;
  line-height: 1.3;
  color: #14233d;
  > * {
    pointer-events: auto;
  }
  button {
    font: inherit;
    cursor: pointer;
    user-select: none;
    -webkit-user-select: none;
    -webkit-tap-highlight-color: transparent;
  }
  button:focus-visible {
    outline: 3px solid #f2b73a;
    outline-offset: 2px;
  }
  .social-card {
    box-sizing: border-box;
    max-width: min(360px, 100%);
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 8px 8px 10px;
    border: 1px solid #cfd9ea;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 6px 18px rgba(20, 35, 61, 0.18);
    animation: socialIn 0.24s ease-out;
  }
  @keyframes socialIn {
    from {
      opacity: 0;
      transform: translateY(-8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .social-card {
      animation: none;
    }
  }
  .social-face {
    flex: 0 0 auto;
    width: 34px;
    height: 34px;
  }
  .social-ring-wrap {
    ${ringFrameOnly}
    position: relative;
    flex: 0 0 auto;
    width: 42px;
    height: 42px;
    display: grid;
    place-items: center;
  }
  .social-ring-svg {
    position: absolute;
    inset: 0;
    width: 42px;
    height: 42px;
    transform: rotate(-90deg);
  }
  .social-ring-track {
    fill: none;
    stroke: #e4ecf8;
    stroke-width: 3;
  }
  .social-ring-bar {
    fill: none;
    stroke: #418ceb;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: ${HOST_RING_CIRCUMFERENCE};
    animation: ${hostRingDrain} var(--ring-total-ms, 45000ms) linear
      var(--ring-delay-ms, 0ms) forwards;
  }
  @media (prefers-reduced-motion: reduce) {
    .social-ring-bar {
      animation: none;
    }
  }
  .social-copy {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .social-line {
    flex: 1 1 auto;
    min-width: 0;
    font-weight: 700;
    overflow-wrap: anywhere;
  }
  .social-sub {
    font-size: 12px;
    font-weight: 600;
    color: #5a6a84;
  }
  .social-actions {
    display: flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
  }
  .social-card[data-challenge='true'] {
    max-width: min(400px, 100%);
    flex-wrap: wrap;
    padding: 10px 10px 10px 12px;
  }
  @media (max-width: 480px) {
    .social-card[data-challenge='true'] {
      width: 100%;
    }
    .social-card[data-challenge='true'] .social-actions {
      width: 100%;
    }
    .social-card[data-challenge='true'] .social-actions > button {
      flex: 1 1 0;
      min-height: 44px;
    }
  }
  .social-primary {
    flex: 0 0 auto;
    min-height: 40px;
    padding: 6px 14px;
    border: 0;
    border-radius: 12px;
    background: #2f8f5b;
    color: #fff;
    font-weight: 700;
    white-space: nowrap;
  }
  .social-primary:disabled,
  .social-decline:disabled {
    opacity: 0.6;
    cursor: default;
  }
  .social-decline {
    flex: 0 0 auto;
    min-height: 40px;
    padding: 6px 12px;
    border: 1px solid #cfd9ea;
    border-radius: 12px;
    background: #f5f7fb;
    color: #33435d;
    font-weight: 700;
    white-space: nowrap;
  }
  .social-decline:hover:not(:disabled) {
    background: #e9eef7;
  }
  .social-quiet {
    flex: 0 0 auto;
    width: 36px;
    height: 40px;
    border: 0;
    border-radius: 10px;
    background: none;
    color: #5a6a84;
    font-size: 20px;
    line-height: 1;
  }
  .social-quiet:hover {
    background: rgba(20, 35, 61, 0.07);
  }
  .social-chip {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 4px 14px 4px 6px;
    border: 1px solid #cfd9ea;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.97);
    box-shadow: 0 3px 10px rgba(20, 35, 61, 0.14);
    color: #14233d;
    font-weight: 700;
  }
  .social-chip-faces {
    ${ringFrameOnly}
    display: flex;
  }
  .social-chip-faces > * {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px #fff;
    background: #fff;
  }
  .social-chip-faces > * + * {
    margin-left: -9px;
  }
  .social-chip[data-quiet='true'] {
    padding: 4px 14px;
    color: #5a6a84;
    font-weight: 600;
    box-shadow: none;
  }
  .social-list {
    box-sizing: border-box;
    width: min(340px, 100%);
    padding: 10px;
    border: 1px solid #cfd9ea;
    border-radius: 16px;
    background: #fff;
    box-shadow: 0 8px 22px rgba(20, 35, 61, 0.2);
  }
  .social-list-row {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 4px 2px;
  }
  .social-setting {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 44px;
    margin-top: 6px;
    padding: 8px 6px 2px;
    border: 0;
    border-top: 1px solid #e3e9f3;
    background: none;
    color: #33435d;
    font-size: 15px;
    text-align: left;
  }
  .social-check {
    flex: 0 0 auto;
    width: 22px;
    height: 22px;
    border: 2px solid #8a98b0;
    border-radius: 6px;
    display: grid;
    place-items: center;
    color: #fff;
    font-size: 15px;
    font-weight: 800;
  }
  .social-check[data-on='true'] {
    background: #2f8f5b;
    border-color: #2f8f5b;
  }
  .social-note {
    align-self: center;
  }
  /* A live spectator app can reserve the upper-right corner for the
     Watch bar. Long names must not spill into the controls underneath. */
  .social-note[data-watch-seat] {
    align-self: flex-end;
  }
  .social-note[data-watch-seat] .social-line {
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    overflow: hidden;
  }
  .social-note[data-watch-seat] button {
    min-width: 44px;
    min-height: 44px;
  }
  @media (max-width: 600px) {
    .social-note[data-watch-seat] {
      align-self: center;
    }
  }
  .social-arrival {
    align-self: center;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    max-width: min(320px, 100%);
    min-height: 34px;
    padding: 4px 14px 4px 5px;
    border: 1px solid #cfd9ea;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.96);
    box-shadow: 0 3px 10px rgba(20, 35, 61, 0.16);
    color: #14233d;
    font-size: 14px;
    font-weight: 600;
    pointer-events: none;
    animation: socialArrival ${SOCIAL_ARRIVAL_MS}ms ease-in-out forwards;
  }
  .social-arrival .social-face {
    ${ringFrameOnly}
    width: 26px;
    height: 26px;
  }
  .social-arrival span:last-child {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  @keyframes socialArrival {
    0% {
      opacity: 0;
      transform: translateY(-6px);
    }
    8%,
    80% {
      opacity: 1;
      transform: none;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .social-arrival {
      animation: none;
    }
  }
  .social-note .social-line {
    font-weight: 600;
  }
  .social-note .social-primary,
  .social-note .social-decline {
    min-height: 36px;
    padding: 5px 12px;
  }
  .social-note .social-primary:hover:not(:disabled) {
    background: #287d4f;
  }
`;


export default function SocialWalkupOverlay({
  buildId,
  active
}: {
  buildId: number;
  // false while this app is kept alive in the background (another page is
  // showing): the member is not in the app as far as anyone else can tell.
  active: boolean;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const walkupsAllowed = useKeyContext(
    (v) => v.myState.settings?.social?.walkups !== false
  );
  const updateSocialSettings = useAppContext(
    (v) => v.requestHelpers.updateSocialSettings
  );
  const walkAwayFromMember = useAppContext(
    (v) => v.requestHelpers.walkAwayFromMember
  );
  const acceptSocialChallenge = useAppContext(
    (v) => v.requestHelpers.acceptSocialChallenge
  );
  const declineSocialChallenge = useAppContext(
    (v) => v.requestHelpers.declineSocialChallenge
  );
  const cancelSocialMatch = useAppContext(
    (v) => v.requestHelpers.cancelSocialMatch
  );
  const leaveSocialHost = useAppContext((v) => v.requestHelpers.leaveSocialHost);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const state = useSocialBuildState(buildId);
  const ownJoinable = useOwnJoinable(buildId);
  const [listShown, setListShown] = useState(false);
  const [saving, setSaving] = useState(false);
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  // The visit key whose note faded by itself, and the one closed with ×:
  // kept apart so a faded watch bar can come back (visitNoteShown).
  const [noteExpiredFor, setNoteExpiredFor] = useState('');
  const [noteDismissedFor, setNoteDismissedFor] = useState<string | SocialVisit>('');
  const showToast = useToast();
  const [challenging, setChallenging] = useState(false);
  const joinRequest = useRef<AbortController | null>(null);
  const walkUp = useWalkUp();
  const visit = state.visit;
  const visitKey = visit ? `${visit.host.id}:${visit.status}` : '';
  // Watching: the host's live presence decides whether Challenge / Play next
  // is offered on the "Watching {host}" bar.
  const watchedHostId = active && visit?.status === 'watch' ? visit.host.id : 0;
  const watchedHostPresence = useChatContext((v) =>
    watchedHostId ? v.state.chatStatus?.[watchedHostId] : null
  );
  const offeredAction =
    visit?.status === 'watch'
      ? watchOverlayChallengeAction(
          watchedHostJoinable({
            presence: watchedHostPresence,
            buildId,
            fallback: visit.joinable
          })
        )
      : null;
  const watchAction = offeredAction?.verb === 'join' &&
    (!active || state.watchSeat?.phase !== 'watching' ||
      state.watchSeat.visit !== visit || !state.watchSeat.isCurrent(userId))
    ? null
    : offeredAction;
  useEffect(() => {
    const seat = state.watchSeat;
    if (!active || !seat?.pendingUntil || seat.phase !== 'watching') return;
    const timer = setTimeout(() => socialWalkupStore.expireWatchJoin(buildId, seat),
      Math.max(0, seat.pendingUntil - Date.now() + 1));
    return () => clearTimeout(timer);
  }, [active, buildId, state.watchSeat]);
  // A dismissed bar, another viewer/session, or a hidden app cannot use
  // the response to an earlier tap. Abort synchronously on visibility loss.
  useLayoutEffect(() => {
    if (!active || watchAction?.verb !== 'join') return;
    function cancelJoin() {
      if (!joinRequest.current) return;
      joinRequest.current.abort();
      joinRequest.current = null;
      setChallenging(false);
    }
    function handleVisibility() {
      if (document.hidden) cancelJoin();
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      cancelJoin();
    };
  }, [active, buildId, userId, visit, state.watchSeat, watchAction?.verb]);
  const watchPinned = !!watchAction;
  const isOpenChallengeMode =
    ownJoinable?.mode === CHALLENGE_MODE && ownJoinable?.state === 'open';
  const bannerIsChallenge = Boolean(
    state.banner && (state.banner.directChallenge || isOpenChallengeMode)
  );
  // Queue banners fade after 12 s; live 1v1 challenges stay up for the
  // challenge window (expiresAt) so the host can actually Accept or Decline.
  const bannerShownAt = state.banner?.shownAt || 0;
  const bannerId = state.banner?.id || '';
  const bannerDirectChallenge = state.banner?.directChallenge === true;
  const bannerLocalExpiresAt = state.banner?.localExpiresAt || 0;
  const bannerUsername = state.banner?.user.username || '';
  useEffect(() => {
    if (!bannerShownAt) return;
    // Pin for the full bounded challenge window ONLY for direct 1v1 challenges
    // (legacy 15-minute walkups keep the 12s auto-fade).
    const isChallengeWindow =
      bannerDirectChallenge && bannerLocalExpiresAt > bannerShownAt;
    const hideAt = isChallengeWindow
      ? bannerLocalExpiresAt
      : bannerShownAt + SOCIAL_BANNER_MS;
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId);
      if (
        isChallengeWindow &&
        current.banner?.shownAt === bannerShownAt &&
        bannerUsername
      ) {
        socialWalkupStore.setHostNote(
          buildId,
          `${bannerUsername} stopped by to play. Catch them next time!`
        );
        // Prune the expired direct challenge from waiting so "1 person wants next"
        // never pops up if the server expiry event was delayed or lost on restart.
        if (bannerId && current.waiting.some((entry) => entry.id === bannerId)) {
          socialWalkupStore.setWaiting(
            buildId,
            current.waiting.filter((entry) => entry.id !== bannerId)
          );
        }
      }
      socialWalkupStore.dismissBanner(buildId);
    }, Math.max(0, hideAt - Date.now()));
    return () => clearTimeout(timer);
  }, [
    bannerDirectChallenge,
    bannerId,
    bannerLocalExpiresAt,
    bannerShownAt,
    bannerUsername,
    buildId
  ]);
  const hostNoteAt = state.hostNote?.at || 0;
  useEffect(() => {
    if (!hostNoteAt) return;
    const timer = setTimeout(() => {
      if (socialWalkupStore.get(buildId).hostNote?.at === hostNoteAt) {
        socialWalkupStore.setHostNote(buildId, null);
      }
    }, Math.max(0, hostNoteAt + HOST_NOTE_MS - Date.now()));
    return () => clearTimeout(timer);
  }, [buildId, hostNoteAt]);
  const hostBusyMatch =
    state.match?.role === 'host' &&
    state.match.challengerBusy &&
    !state.match.joined
      ? state.match
      : null;
  useEffect(() => {
    if (!hostBusyMatch) return;
    const matchKey = hostBusyMatch.matchKey;
    const remainingMs = Math.max(
      0,
      hostBusyMatch.at + CHALLENGE_ACCEPTED_BANNER_TTL_MS - Date.now()
    );
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId).match;
      if (current?.matchKey === matchKey && !current.joined) {
        socialWalkupStore.clearMatch(buildId, matchKey);
      }
    }, remainingMs);
    return () => clearTimeout(timer);
  }, [buildId, hostBusyMatch]);
  const arrivalShownAt = state.arrival?.shownAt || 0;
  useEffect(() => {
    if (!arrivalShownAt) return;
    const timer = setTimeout(
      () => socialWalkupStore.dismissArrival(buildId),
      Math.max(0, arrivalShownAt + SOCIAL_ARRIVAL_MS - Date.now())
    );
    return () => clearTimeout(timer);
  }, [arrivalShownAt, buildId]);
  // "You're next" stays while it is true; every other note is a passing word.
  const visitStatus = visit?.status;
  // Watching with Challenge on offer: the bar stays (× hides it).
  useEffect(() => {
    if (!visitKey || visitStatus === 'waiting' || watchPinned) return;
    const timer = setTimeout(() => setNoteExpiredFor(visitKey), VISIT_NOTE_MS);
    return () => clearTimeout(timer);
  }, [visitKey, visitStatus, watchPinned]);

  // A challenge (or Play next) sent while watching ended without a match:
  // after its note, back to watching. The stream never stopped.
  useEffect(() => {
    if (!visit?.watchingWhileWaiting || !WATCH_RESTORE_STATUSES.has(visit.status))
      return;
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId).visit;
      if (current !== visit) return;
      setNoteExpiredFor('');
      setNoteDismissedFor('');
      socialWalkupStore.setVisit(buildId, returnToWatchVisit(current));
    }, WATCH_RESTORE_MS);
    return () => clearTimeout(timer);
  }, [buildId, visit]);

  useEffect(() => {
    const deadline = visit?.localExpiresAt || visit?.expiresAt;
    if (visit?.status !== 'waiting' || !deadline) return;
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId).visit;
      if (current?.status === 'waiting' && current.walkupId === visit.walkupId) {
        const isChallenge =
          current.directChallenge ||
          (current.joinable?.mode === CHALLENGE_MODE &&
            current.joinable?.state === 'open');
        socialWalkupStore.setVisit(buildId, {
          ...current,
          status: isChallenge ? 'timed_out' : 'later'
        });
      }
    }, Math.max(0, deadline - Date.now()));
    return () => clearTimeout(timer);
  }, [buildId, visit]);

  // Leaving the app page ends this member's part: a visitor walks away, and
  // a host's waiting visitors (or unjoined busy match) are released cleanly.
  const coveredWatch = useRef<SocialVisit | null>(null);
  const leaveRef = useRef<(id: number, viewerId: number) => void>(() => {});
  leaveRef.current = (buildId, viewerId) => {
    const current = socialWalkupStore.get(buildId);
    if (current.visit?.status === 'waiting' && current.visit.walkupId) {
      if (current.visit.directChallenge) {
        socialWalkupStore.noteChallengeCancelled(buildId, current.visit.host.id);
      }
      void walkAwayFromMember({ buildId, walkupId: current.visit.walkupId });
    }
    if (current.waiting.length > 0) void leaveSocialHost({ buildId });
    if (
      current.match?.role === 'host' &&
      !current.match.joined &&
      !current.match.dropIn
    ) {
      void cancelSocialMatch({ buildId, matchKey: current.match.matchKey });
    }
    coveredWatch.current = socialWalkupStore.suspendWatch(buildId, viewerId);
    if (!coveredWatch.current) socialWalkupStore.clear(buildId);
  };
  useLayoutEffect(() => {
    if (!userId || !buildId || !active) return;
    coveredWatch.current = null;
    const generation = socialWalkupStore.getGeneration();
    return () => {
      if (socialWalkupStore.getGeneration() === generation)
        leaveRef.current(buildId, userId);
    };
  }, [active, buildId, userId]);

  // A cover keeps the same mounted owner. A real teardown (including
  // switching accounts or builds under a cover) must also end that Watch.
  useLayoutEffect(() => {
    if (!userId || !buildId) return;
    return () => {
      const current = socialWalkupStore.get(buildId);
      if (coveredWatch.current &&
          (current.watchSeat?.sourceVisit ?? current.visit) === coveredWatch.current)
        socialWalkupStore.clear(buildId);
      coveredWatch.current = null;
    };
  }, [buildId, userId]);

  useEffect(() => {
    if (state.waiting.length === 0) setListShown(false);
  }, [state.waiting.length]);

  const offChipWanted = !walkupsAllowed && !!ownJoinable && active;
  const [offChipExpired, setOffChipExpired] = useState(false);
  useEffect(() => {
    if (!offChipWanted) {
      setOffChipExpired(false);
      return;
    }
    // stays while its menu is open
    if (listShown) return;
    const timer = setTimeout(() => setOffChipExpired(true), OFF_CHIP_MS);
    return () => clearTimeout(timer);
  }, [listShown, offChipWanted]);

  if (!userId || !buildId || !active) return null;

  const banner = walkupsAllowed ? state.banner : null;
  const waiting = walkupsAllowed ? state.waiting : [];
  const note =
    visit &&
    visitNoteShown({
      visitKey,
      expiredFor: noteExpiredFor,
      dismissedFor: typeof noteDismissedFor === 'string'
        ? noteDismissedFor
        : noteDismissedFor === visit ? visitKey : '',
      pinned: watchPinned
    })
      ? visit
      : null;
  // The app wants to be joinable but the viewer turned walk-ups off: one
  // quiet chip for a few seconds, so the choice can be found and undone.
  const offChip = offChipWanted && !offChipExpired;
  const arrival = state.arrival;
  if (
    !banner &&
    waiting.length === 0 &&
    !note &&
    !offChip &&
    !arrival &&
    !hostBusyMatch &&
    !state.hostNote
  )
    return null;

  return (
    <div className={layerClass} data-social-overlay>
      {arrival ? (
        <div
          key={arrival.matchKey}
          className="social-arrival"
          role="status"
          data-social-arrival
        >
          <span className="social-face">
            <ProfilePic
              userId={arrival.user.id}
              profilePicUrl={arrival.user.profilePicUrl || ''}
              activityBadgeShown={false}
              style={{ width: '100%', height: '100%' }}
            />
          </span>
          <span>{arrivalText(arrival.user.username)}</span>
        </div>
      ) : null}
      {note ? (
        <VisitNote
          visit={note}
          watchSeat={state.watchSeat?.phase === 'watching'}
          watchAction={note.status === 'watch' ? watchAction : null}
          challenging={challenging || !!state.watchSeat?.pendingUntil}
          onChallenge={handleChallengeWhileWatching}
          onCancel={
            note.status === 'waiting' && note.directChallenge
              ? () => void handleCancelChallenge()
              : undefined
          }
          onHide={handleHideNote}
        />
      ) : null}
      {state.hostNote && !hostBusyMatch ? (
        <div className="social-card social-note" role="status" data-social-host-note>
          <span className="social-line">{state.hostNote.text}</span>
        </div>
      ) : null}
      {hostBusyMatch && !banner ? (
        <div className="social-card" data-challenge="true" role="status" data-social-host-waiting>
          <WalkupFace
            person={hostBusyMatch.opponent || hostBusyMatch.visitor || hostBusyMatch.host}
          />
          <span className="social-copy">
            <span className="social-line">
              {(hostBusyMatch.opponent || hostBusyMatch.visitor)?.username || 'Opponent'} is finishing a game…
            </span>
            <span className="social-sub">They&apos;ll hop in any second</span>
          </span>
          <span className="social-actions">
            <button
              type="button"
              className="social-decline"
              onClick={() => void handleCancelHostWaiting(hostBusyMatch.matchKey)}
            >
              Cancel
            </button>
          </span>
        </div>
      ) : null}
      {banner ? (
        <div
          className="social-card"
          data-challenge={bannerIsChallenge ? 'true' : undefined}
          role="status"
          data-social-banner
        >
          {bannerIsChallenge ? (
            <DrainingWalkupFace
              key={banner.id}
              person={banner.user}
              ttlMs={
                banner.directChallenge ? banner.ttlMs : SOCIAL_BANNER_MS
              }
              localExpiresAt={
                banner.directChallenge
                  ? banner.localExpiresAt
                  : banner.shownAt + SOCIAL_BANNER_MS
              }
            />
          ) : (
            <WalkupFace person={banner.user} />
          )}
          <span className="social-copy">
            <span className="social-line">
              {visitorBannerText({
                username: banner.user.username,
                joinable: ownJoinable
              })}
            </span>
            {bannerIsChallenge && ownJoinable?.label ? (
              <span className="social-sub">{ownJoinable.label}</span>
            ) : null}
          </span>
          {bannerIsChallenge ? (
            <span className="social-actions">
              <button
                type="button"
                className="social-primary"
                disabled={answeringId === banner.id}
                onClick={() => void handleAcceptChallenge(banner)}
              >
                Play
              </button>
              <button
                type="button"
                className="social-decline"
                disabled={answeringId === banner.id}
                onClick={() =>
                  void handleDeclineChallenge(banner.id, banner.user.username)
                }
              >
                Not now
              </button>
            </span>
          ) : (
            <>
              <button
                type="button"
                className="social-primary"
                onClick={() => socialWalkupStore.playNow(buildId, banner.id)}
              >
                Play now
              </button>
              <button
                type="button"
                className="social-quiet"
                aria-label="Not now"
                title="Not now"
                onClick={() => socialWalkupStore.dismissBanner(buildId)}
              >
                ×
              </button>
            </>
          )}
        </div>
      ) : waiting.length > 0 ? (
        <button
          type="button"
          className="social-chip"
          aria-expanded={listShown}
          data-social-chip
          onClick={() => setListShown((shown) => !shown)}
        >
          <span className="social-chip-faces" aria-hidden>
            {waiting.slice(0, 3).map((entry) => (
              <ProfilePic
                key={entry.id}
                userId={entry.user.id}
                profilePicUrl={entry.user.profilePicUrl || ''}
                activityBadgeShown={false}
                style={{ width: 28, height: 28 }}
              />
            ))}
          </span>
          {queueChipText(waiting.length)}
        </button>
      ) : offChip ? (
        <button
          type="button"
          className="social-chip"
          data-quiet="true"
          aria-expanded={listShown}
          onClick={() => setListShown((shown) => !shown)}
        >
          Walk-ups are off
        </button>
      ) : null}
      {listShown && !banner ? (
        <div className="social-list" data-social-list>
          {waiting.map((entry) => {
            const entryIsChallenge = Boolean(
              entry.directChallenge || isOpenChallengeMode
            );
            return (
              <WaitingRow
                key={entry.id}
                entry={entry}
                isChallenge={entryIsChallenge}
                busy={answeringId === entry.id}
                onPlayNow={() => {
                  if (entryIsChallenge) {
                    void handleAcceptChallenge(entry);
                  } else {
                    socialWalkupStore.playNow(buildId, entry.id);
                  }
                  setListShown(false);
                }}
                onDecline={
                  entryIsChallenge
                    ? () => {
                        void handleDeclineChallenge(
                          entry.id,
                          entry.user.username
                        );
                        setListShown(false);
                      }
                    : undefined
                }
              />
            );
          })}
          <button
            type="button"
            className="social-setting"
            role="switch"
            aria-checked={!walkupsAllowed}
            disabled={saving}
            onClick={handleToggleWalkups}
          >
            <span className="social-check" data-on={!walkupsAllowed} aria-hidden>
              {!walkupsAllowed ? '✓' : ''}
            </span>
            Don&apos;t let people walk up while I play
          </button>
        </div>
      ) : null}
    </div>
  );

  async function handleAcceptChallenge(visitor: WaitingVisitor) {
    if (answeringId) return;
    setAnsweringId(visitor.id);
    try {
      const result = await acceptSocialChallenge({
        buildId,
        walkupId: visitor.id
      });
      if (!result?.ok && result?.code === 'social_visitor_arriving') {
        if (Array.isArray(result.waiting)) {
          socialWalkupStore.setWaiting(buildId, result.waiting);
        }
        socialWalkupStore.setHostNote(
          buildId,
          `${visitor.user.username} is still connecting — try Play again in a second.`
        );
        return;
      }
      // Legacy apps without matchRoom: true rely on onVisitor(wantsNow: true)
      // to wake up and call accept() (which hits the server's 2-minute replay).
      // Pass `visitor` as fallback in case the Socket.IO queue event already
      // removed it from waiting before the HTTP response resolved.
      if (result?.ok && !ownJoinable?.matchRoom) {
        socialWalkupStore.playNow(buildId, visitor.id, visitor);
      }
      if (Array.isArray(result?.waiting)) {
        socialWalkupStore.setWaiting(buildId, result.waiting);
      }
      socialWalkupStore.dismissBanner(buildId);
    } finally {
      setAnsweringId(null);
    }
  }

  async function handleDeclineChallenge(walkupId: string, username?: string) {
    if (answeringId) return;
    setAnsweringId(walkupId);
    try {
      const result = await declineSocialChallenge({ buildId, walkupId });
      if (Array.isArray(result?.waiting)) {
        socialWalkupStore.setWaiting(buildId, result.waiting);
      }
      socialWalkupStore.dismissBanner(buildId);
      if (result?.declined && username) {
        socialWalkupStore.setHostNote(
          buildId,
          `No worries — we'll let ${username} know.`
        );
      }
    } finally {
      setAnsweringId(null);
    }
  }

  async function handleCancelHostWaiting(matchKey: string) {
    await cancelSocialMatch({ buildId, matchKey });
    socialWalkupStore.clearMatch(buildId, matchKey);
  }

  function handleHideNote() {
    // "You're next" has a way out: hiding it walks away (back to watching
    // when it was sent while watching).
    if (visit?.status === 'waiting' && visit.walkupId) {
      void walkAwayFromMember({ buildId, walkupId: visit.walkupId });
      socialWalkupStore.setVisit(buildId, returnToWatchVisit(visit));
      return;
    }
    joinRequest.current?.abort();
    setNoteDismissedFor(state.watchSeat && visit ? visit : visitKey);
  }

  // Challenge / Play next from the "Watching {host}" bar: the app frame is
  // never reloaded, so the watch stream keeps running while it is sent.
  async function handleChallengeWhileWatching() {
    if (challenging || joinRequest.current || state.watchSeat?.pendingUntil ||
        visit?.status !== 'watch' || !watchAction) return;
    const join = watchAction.verb === 'join' && state.watchSeat
      ? { seat: state.watchSeat, controller: new AbortController() }
      : null;
    if (watchAction.verb === 'join' && !join) return;
    if (join) joinRequest.current = join.controller;
    setChallenging(true);
    try {
      await walkUp({
        buildId,
        host: visit.host,
        intent: watchAction.intent,
        verb: watchAction.verb,
        ...(join ? { watchJoin: { seat: join.seat, signal: join.controller.signal } } : {}),
        source: 'card',
        appTitle: visit.appTitle,
        stayInPlace: true
      });
    } finally {
      if (!join || joinRequest.current === join.controller) {
        joinRequest.current = null;
        setChallenging(false);
      }
    }
  }

  // Withdraw a direct challenge without leaving the app. Until the server
  // confirms, the visit is 'cancelling': a matchReady meanwhile is dropped by
  // the shared guard (socket hook and app bridge alike) and the match
  // cancelled. If the withdrawal fails the challenge stays, with a word, so
  // the member can try again instead of being pulled into a match later.
  async function handleCancelChallenge() {
    const current = socialWalkupStore.get(buildId).visit;
    if (current?.status !== 'waiting' || current.cancelling) return;
    const cancelling: SocialVisit = { ...current, cancelling: true };
    socialWalkupStore.setVisit(buildId, cancelling);
    if (current.directChallenge) {
      socialWalkupStore.noteChallengeCancelled(buildId, current.host.id);
    }
    const withdrawn = current.walkupId
      ? await walkAwayFromMember({ buildId, walkupId: current.walkupId })
      : true;
    const latest = socialWalkupStore.get(buildId).visit;
    // Left the app meanwhile, or a new walk-up replaced this one.
    if (!latest || latest.walkupId !== current.walkupId) return;
    const ended =
      withdrawn ||
      // the guard already dropped (and cancelled) a match for it
      (current.directChallenge === true &&
        !socialWalkupStore.forgetChallengeCancelled(buildId, current.host.id));
    if (ended) {
      socialWalkupStore.setVisit(buildId, returnToWatchVisit(latest));
      return;
    }
    if (latest.status === 'waiting') {
      const waiting: SocialVisit = { ...latest };
      delete waiting.cancelling;
      socialWalkupStore.setVisit(buildId, waiting);
    }
    showToast({
      message: `Couldn't cancel your challenge to ${current.host.username}. Try again.`,
      duration: 6000
    });
  }

  async function handleToggleWalkups() {
    if (saving) return;
    setSaving(true);
    try {
      // The server's answer is what gets shown: no optimistic toggle.
      const result = await updateSocialSettings({ walkups: !walkupsAllowed });
      if (result?.settings) {
        onSetUserState({ userId, newState: { settings: result.settings } });
        if (result.settings?.social?.walkups === false) {
          void leaveSocialHost({ buildId });
          socialWalkupStore.setWaiting(buildId, []);
        }
      }
    } catch {
      // the setting stays as it was
    } finally {
      setSaving(false);
      setListShown(false);
    }
  }
}

function WaitingRow({
  entry,
  isChallenge = false,
  busy = false,
  onPlayNow,
  onDecline
}: {
  entry: WaitingVisitor;
  isChallenge?: boolean;
  busy?: boolean;
  onPlayNow: () => void;
  onDecline?: () => void;
}) {
  return (
    <div className="social-list-row">
      <WalkupFace person={entry.user} />
      <span className="social-line">{entry.user.username}</span>
      <button
        type="button"
        className="social-primary"
        disabled={busy}
        onClick={onPlayNow}
      >
        {isChallenge ? 'Play' : 'Play now'}
      </button>
      {onDecline ? (
        <button
          type="button"
          className="social-decline"
          disabled={busy}
          onClick={onDecline}
        >
          Not now
        </button>
      ) : null}
    </div>
  );
}

function DrainingWalkupFace({
  person,
  ttlMs,
  localExpiresAt
}: {
  person: SocialPerson;
  ttlMs?: number;
  localExpiresAt?: number;
}) {
  // Memoize once on mount (keyed by banner.id) so parent re-renders never
  // shrink animation-duration mid-flight and snap the ring to empty.
  const ringStyle = useMemo(() => {
    const totalMs = Math.max(1000, ttlMs || 45_000);
    const remainingMs = localExpiresAt
      ? Math.max(0, Math.min(totalMs, localExpiresAt - Date.now()))
      : totalMs;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return {
      '--ring-total-ms': `${totalMs}ms`,
      '--ring-delay-ms': `-${elapsedMs}ms`
    } as React.CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <span className="social-ring-wrap">
      <svg className="social-ring-svg" viewBox="0 0 42 42" aria-hidden>
        <circle className="social-ring-track" cx="21" cy="21" r={HOST_RING_RADIUS} />
        <circle
          className="social-ring-bar"
          cx="21"
          cy="21"
          r={HOST_RING_RADIUS}
          style={ringStyle}
        />
      </svg>
      <WalkupFace person={person} />
    </span>
  );
}

function VisitNote({
  visit,
  watchSeat,
  watchAction = null,
  challenging = false,
  onChallenge,
  onCancel,
  onHide
}: {
  visit: SocialVisit;
  watchSeat?: boolean;
  // watching: Challenge / Play / Play next, asked without leaving the app
  watchAction?: { intent: 'play' | 'next'; label: string } | null;
  challenging?: boolean;
  onChallenge?: () => void;
  // a direct challenge in flight: withdraw it
  onCancel?: () => void;
  onHide: () => void;
}) {
  const draining =
    visit.status === 'waiting' && visit.directChallenge && !!visit.ttlMs;
  return (
    <div className="social-card social-note" role="status" data-social-note data-watch-seat={watchSeat || undefined}>
      {draining ? (
        <DrainingWalkupFace
          key={visit.walkupId || 'challenge'}
          person={visit.host}
          ttlMs={visit.ttlMs}
          localExpiresAt={visit.localExpiresAt}
        />
      ) : (
        <WalkupFace person={visit.host} />
      )}
      <span className="social-line">{visitLine(visit)}</span>
      {watchAction && onChallenge ? (
        <button
          type="button"
          className="social-primary"
          data-social-watch-challenge={watchAction.intent}
          aria-label={`${watchAction.label}: ${visit.host.username}`}
          aria-busy={challenging || undefined}
          disabled={challenging}
          onClick={onChallenge}
        >
          {watchAction.label}
        </button>
      ) : null}
      {onCancel ? (
        <button
          type="button"
          className="social-decline"
          data-social-cancel-challenge
          aria-label={`Cancel challenge to ${visit.host.username}`}
          aria-busy={visit.cancelling || undefined}
          disabled={visit.cancelling}
          onClick={onCancel}
        >
          {visit.cancelling ? 'Cancelling…' : 'Cancel'}
        </button>
      ) : (
        <button
          type="button"
          className="social-quiet"
          aria-label={visit.status === 'waiting' ? 'Stop waiting' : 'Hide'}
          title={visit.status === 'waiting' ? 'Stop waiting' : 'Hide'}
          onClick={onHide}
        >
          ×
        </button>
      )}
    </div>
  );
}

// A face here opens the site's profile card like a name anywhere else: hover
// on desktop, tap on phones. Play now and the chip keep their own taps.
function WalkupFace({ person }: { person: SocialPerson }) {
  const { triggerRef, popup, onMouseEnter, onMouseLeave, onClick } =
    useUserPopupTrigger<HTMLSpanElement>({
      user: person as unknown as User
    });
  return (
    <span
      ref={triggerRef}
      className="social-face"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={onClick}
    >
      <ProfilePic
        userId={person.id}
        profilePicUrl={person.profilePicUrl || ''}
        activityBadgeShown={false}
        style={{ width: '100%', height: '100%', cursor: 'pointer' }}
      />
      {popup}
    </span>
  );
}
