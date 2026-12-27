import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { css, keyframes } from '@emotion/css';
import { useLocation, useNavigate } from 'react-router-dom';
import { noRingAroundFrame, ringFrameOnly } from '~/components/Avatar/AvatarFrame';
import ProfilePic from '~/components/ProfilePic';
import {
  useAppContext,
  useChatContext,
  useHomeContext,
  useKeyContext
} from '~/contexts';
import { welcomeFocusSurfaces } from '~/containers/App/WelcomeTour/store';
import {
  matchedLaunchTarget,
  useActiveDirectChallenge
} from '~/helpers/hooks/useSocialWalkups';
import { userActivityRegistry } from '~/helpers/hooks/useUserActivity';
import {
  CHALLENGE_ACCEPTED_BANNER_TTL_MS,
  shouldDeferChallengeAutoJoin,
  socialWalkupStore,
  visitLine
} from '~/helpers/socialWalkups';

const HANDOFF_BEAT_MS = 950;
const ENDED_NOTE_MS = 4800;
const RING_RADIUS = 18;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

const chipIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(8px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

const cardIn = keyframes`
  from {
    opacity: 0;
    transform: translateY(-8px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: none;
  }
`;

const ringDrain = keyframes`
  from {
    stroke-dashoffset: 0;
  }
  to {
    stroke-dashoffset: ${RING_CIRCUMFERENCE};
  }
`;

const fillBar = keyframes`
  from {
    transform: scaleX(0);
  }
  to {
    transform: scaleX(1);
  }
`;

const cornerLayerClass = css`
  position: fixed;
  /* Above game modals (10M) and LiveNowPicker (100M), just below Toast. */
  z-index: 2147482000;
  right: 16px;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 18px);
  max-width: calc(100vw - 24px);
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
  &[data-chat-route='true'] {
    bottom: calc(env(safe-area-inset-bottom, 0px) + 88px);
  }
  @media (max-width: 767px) {
    right: 12px;
    bottom: calc(var(--mobile-nav-footprint, 64px) + 12px);
    &[data-chat-route='true'] {
      bottom: calc(max(var(--mobile-nav-footprint, 64px), env(safe-area-inset-bottom, 0px)) + 88px);
    }
  }
`;

const cornerChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(360px, calc(100vw - 24px));
  padding: 7px 10px 7px 8px;
  border: 1px solid #cfe0f7;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 10px 28px rgba(20, 35, 61, 0.18);
  color: #14233d;
  font-size: 14px;
  line-height: 1.3;
  animation: ${chipIn} 0.22s ease-out;
  &[data-state='ready'] {
    border-radius: 18px;
    border-color: #9be0b9;
    background: rgba(246, 254, 249, 0.98);
    padding: 10px 12px 10px 10px;
  }
  &[data-state='ended'] {
    border-color: #dce5f2;
    background: rgba(255, 255, 255, 0.98);
    padding: 9px 14px;
    font-weight: 600;
    color: #3a4c68;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  .chip-ring-wrap {
    position: relative;
    flex: 0 0 auto;
    width: 40px;
    height: 40px;
    display: grid;
    place-items: center;
  }
  .chip-ring-svg {
    position: absolute;
    inset: 0;
    width: 40px;
    height: 40px;
    transform: rotate(-90deg);
  }
  .chip-ring-track {
    fill: none;
    stroke: #e4ecf8;
    stroke-width: 3;
  }
  .chip-ring-bar {
    fill: none;
    stroke: #418ceb;
    stroke-width: 3;
    stroke-linecap: round;
    stroke-dasharray: ${RING_CIRCUMFERENCE};
    animation: ${ringDrain} var(--ring-total-ms, 45000ms) linear
      var(--ring-delay-ms, 0ms) forwards;
  }
  @media (prefers-reduced-motion: reduce) {
    .chip-ring-bar {
      animation: none;
    }
  }
  &[data-state='ready'] .chip-ring-track {
    stroke: #d5f2e1;
  }
  &[data-state='ready'] .chip-ring-bar {
    stroke: #229859;
  }
  .chip-face {
    ${ringFrameOnly}
    width: 30px;
    height: 30px;
    border-radius: 50%;
  }
  .chip-copy {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }
  .chip-title {
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chip-sub {
    font-size: 12px;
    color: #546680;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  /* Keep waiting status copy visible and compact on phones so the chip never
     reads as an unexplained stuck avatar spinner. */
  &[data-state='waiting'] {
    @media (max-width: 520px) {
      gap: 8px;
      padding: 6px 8px 6px 6px;
      max-width: min(296px, calc(100vw - 24px));
      .chip-title {
        font-size: 13px;
      }
      .chip-sub {
        font-size: 11px;
      }
    }
  }
  .chip-actions {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex: 0 0 auto;
  }
  .chip-play {
    min-height: 40px;
    padding: 6px 15px;
    border: 0;
    border-radius: 999px;
    background: #1f8a52;
    color: #fff;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }
  .chip-play:hover {
    background: #197444;
  }
  .chip-later {
    min-height: 40px;
    padding: 6px 13px;
    border: 1px solid #cfd9ea;
    border-radius: 999px;
    background: #fff;
    color: #3a4c68;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }
  .chip-later:hover {
    background: #f0f4fa;
  }
  .chip-close {
    flex: 0 0 auto;
    width: 36px;
    height: 36px;
    padding: 0;
    border: 0;
    border-radius: 50%;
    background: #f3f6fb;
    color: #51637e;
    font: inherit;
    font-size: 18px;
    line-height: 1;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }
  .chip-close:hover {
    background: #e4ecf8;
    color: #14233d;
  }
  @media (max-width: 420px) {
    &[data-state='ready'] {
      flex-wrap: wrap;
      width: calc(100vw - 24px);
    }
    &[data-state='ready'] .chip-actions {
      width: 100%;
    }
    &[data-state='ready'] .chip-actions > button {
      flex: 1 1 0;
      min-height: 44px;
    }
  }
`;

const handoffBackdropClass = css`
  position: fixed;
  z-index: 2147482000;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: calc(env(safe-area-inset-top, 0px) + 64px) 16px 16px;
  pointer-events: none;
  > * {
    pointer-events: auto;
  }
`;

const handoffCardClass = css`
  width: min(360px, 100%);
  padding: 16px 18px 14px;
  border: 1px solid #b5e4ca;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.99);
  box-shadow: 0 18px 44px rgba(20, 35, 61, 0.22);
  text-align: center;
  color: #14233d;
  animation: ${cardIn} 0.22s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  .handoff-vs {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    margin-bottom: 10px;
  }
  .handoff-face {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    box-shadow: 0 0 0 2px #e6f6ee;
    ${noRingAroundFrame}
  }
  .handoff-badge {
    padding: 3px 9px;
    border-radius: 999px;
    background: #eaf7f0;
    color: #1d7a47;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.04em;
  }
  .handoff-title {
    font-size: 16px;
    font-weight: 800;
    margin-bottom: 2px;
  }
  .handoff-sub {
    font-size: 13px;
    color: #546680;
    margin-bottom: 12px;
  }
  .handoff-bar {
    height: 4px;
    border-radius: 999px;
    background: #e4f3ea;
    overflow: hidden;
    margin-bottom: 10px;
  }
  .handoff-bar-fill {
    height: 100%;
    background: #229859;
    transform-origin: left center;
    animation: ${fillBar} ${HANDOFF_BEAT_MS}ms linear forwards;
  }
  @media (prefers-reduced-motion: reduce) {
    .handoff-bar-fill {
      animation: none;
    }
  }
  .handoff-stay {
    border: 0;
    background: none;
    color: #5a6c87;
    font-size: 13px;
    font-weight: 700;
    padding: 6px 12px;
    min-height: 36px;
    border-radius: 8px;
    cursor: pointer;
  }
  .handoff-stay:hover {
    background: #f1f5fb;
    color: #14233d;
  }
`;

export default function GlobalSocialChallengeBar() {
  const userId = useKeyContext((v) => v.myState.userId);
  const myProfilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const walkAwayFromMember = useAppContext(
    (v) => v.requestHelpers.walkAwayFromMember
  );
  const cancelSocialMatch = useAppContext(
    (v) => v.requestHelpers.cancelSocialMatch
  );
  const homeChessPuzzleModalShown = useHomeContext(
    (v) => v.state.chessPuzzleModalShown
  );
  const onSetHomeChessPuzzleModalShown = useHomeContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const chatChessPuzzleModalShown = useChatContext(
    (v) => v.state.chessPuzzleModalShown
  );
  const onSetChatChessPuzzleModalShown = useChatContext(
    (v) => v.actions.onSetChessPuzzleModalShown
  );
  const wordleModalShown = useChatContext((v) => v.state.wordleModalShown);
  const onSetWordleModalShown = useChatContext(
    (v) => v.actions.onSetWordleModalShown
  );
  const chessModalShown = useChatContext((v) => v.state.chessModalShown);
  const onSetChessModalShown = useChatContext(
    (v) => v.actions.onSetChessModalShown
  );
  const omokModalShown = useChatContext((v) => v.state.omokModalShown);
  const onSetOmokModalShown = useChatContext(
    (v) => v.actions.onSetOmokModalShown
  );

  const activeActivity = useSyncExternalStore(
    userActivityRegistry.subscribe,
    () => (userId ? userActivityRegistry.get(userId) : null)
  );
  const focusSurfaceCount = useSyncExternalStore(
    welcomeFocusSurfaces.subscribe,
    welcomeFocusSurfaces.get
  );

  const activeChallenge = useActiveDirectChallenge();
  const location = useLocation();
  const navigate = useNavigate();
  const [deferredMatchKey, setDeferredMatchKey] = useState<string | null>(null);
  const [handoffMatchKey, setHandoffMatchKey] = useState<string | null>(null);
  const handledMatchKeyRef = useRef<string | null>(null);

  const buildId = activeChallenge?.buildId || 0;
  const visit = activeChallenge?.visit || null;
  const match = activeChallenge?.match || null;
  const inlineHostMounted = useSyncExternalStore(
    socialWalkupStore.subscribe,
    () => (buildId > 0 ? socialWalkupStore.hasInlineChallengeHost(buildId) : false)
  );
  const onTargetAppRoute =
    buildId > 0 &&
    (location.pathname === `/app/${buildId}` ||
      location.pathname.startsWith(`/app/${buildId}/`));
  const onChatRoute =
    location.pathname === '/chat' || location.pathname.startsWith('/chat/');
  const gameModalOpen = Boolean(
    homeChessPuzzleModalShown ||
      chatChessPuzzleModalShown ||
      wordleModalShown ||
      chessModalShown ||
      omokModalShown
  );
  const shouldDeferNow = shouldDeferChallengeAutoJoin({
    pathname: location.pathname,
    activeActivity,
    focusSurfaceCount,
    gameModalOpen
  });
  const shouldDeferNowRef = useRef(shouldDeferNow);
  shouldDeferNowRef.current = shouldDeferNow;

  const isEndedStatus =
    visit?.status === 'declined' ||
    visit?.status === 'timed_out' ||
    visit?.status === 'cancelled' ||
    visit?.status === 'released' ||
    visit?.status === 'missed';

  // Reset local UI keys on logout/account switch.
  useEffect(() => {
    handledMatchKeyRef.current = null;
    setDeferredMatchKey(null);
    setHandoffMatchKey(null);
  }, [userId]);

  // When the host accepts: on passive pages play a brisk 0.95s handoff beat
  // before opening the match; mid-game (Grammarbles, Arena, game modal, or
  // another Build app) stay put and expand the corner chip to [Play] [Later].
  useEffect(() => {
    if (!userId || !buildId || !visit) return;
    if (onTargetAppRoute) {
      setDeferredMatchKey(null);
      setHandoffMatchKey(null);
      return;
    }
    if (visit.status === 'matched' && match?.matchKey) {
      if (handledMatchKeyRef.current === match.matchKey) {
        // If the challenger opened Grammarbles/Arena/a game modal mid-handoff,
        // abort auto-navigation and smoothly switch to the [Play] [Later] chip.
        if (handoffMatchKey === match.matchKey && shouldDeferNow) {
          setHandoffMatchKey(null);
          setDeferredMatchKey(match.matchKey);
        }
        return;
      }
      handledMatchKeyRef.current = match.matchKey;
      if (shouldDeferNow) {
        setDeferredMatchKey(match.matchKey);
        setHandoffMatchKey(null);
      } else {
        setDeferredMatchKey(null);
        setHandoffMatchKey(match.matchKey);
      }
      return;
    }
    if (isEndedStatus) {
      setDeferredMatchKey(null);
      setHandoffMatchKey(null);
    }
  }, [
    buildId,
    handoffMatchKey,
    isEndedStatus,
    match,
    onTargetAppRoute,
    shouldDeferNow,
    userId,
    visit
  ]);

  // Complete the 0.95s passive-page handoff into /app/:buildId unless the user
  // tapped "Not now, stay here", started a game/modal, or the match was cancelled.
  useEffect(() => {
    if (
      !buildId ||
      !match?.matchKey ||
      visit?.status !== 'matched' ||
      handoffMatchKey !== match.matchKey ||
      onTargetAppRoute
    ) {
      return;
    }
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId);
      if (
        current.visit?.status !== 'matched' ||
        current.match?.matchKey !== match.matchKey
      ) {
        return;
      }
      if (shouldDeferNowRef.current) {
        setHandoffMatchKey(null);
        setDeferredMatchKey(match.matchKey);
        return;
      }
      setHandoffMatchKey(null);
      navigate(`/app/${buildId}`, {
        state: { buildLaunchTarget: matchedLaunchTarget(buildId, match) }
      });
    }, HANDOFF_BEAT_MS);
    return () => clearTimeout(timer);
  }, [
    buildId,
    handoffMatchKey,
    match,
    navigate,
    onTargetAppRoute,
    visit?.status
  ]);

  // Auto-clear soft ending notes after a brief read window (Home shows them
  // inline inside LiveNow; other pages show them in the corner chip).
  useEffect(() => {
    if (!buildId || !visit || !isEndedStatus) return;
    const endedVisit = visit;
    const timer = setTimeout(() => {
      if (socialWalkupStore.get(buildId).visit === endedVisit) {
        socialWalkupStore.setVisit(buildId, null);
      }
    }, ENDED_NOTE_MS);
    return () => clearTimeout(timer);
  }, [buildId, isEndedStatus, visit]);

  // Local fallback expiry using client-relative deadline (immune to clock skew).
  const visitDeadline = visit?.localExpiresAt || visit?.expiresAt;
  useEffect(() => {
    if (!buildId || visit?.status !== 'waiting' || !visitDeadline) return;
    const walkupId = visit.walkupId;
    const expiryTimer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId).visit;
      if (current?.status === 'waiting' && current.walkupId === walkupId) {
        socialWalkupStore.setVisit(buildId, { ...current, status: 'timed_out' });
      }
    }, Math.max(0, visitDeadline - Date.now()));
    return () => clearTimeout(expiryTimer);
  }, [buildId, visit?.status, visit?.walkupId, visitDeadline]);

  // Expire a deferred accepted chip after the 45s join window.
  useEffect(() => {
    if (
      !buildId ||
      visit?.status !== 'matched' ||
      !match?.matchKey ||
      deferredMatchKey !== match.matchKey
    ) {
      return;
    }
    const remainingMs = Math.max(
      0,
      match.at + CHALLENGE_ACCEPTED_BANNER_TTL_MS - Date.now()
    );
    const timer = setTimeout(() => {
      const current = socialWalkupStore.get(buildId);
      if (
        current.visit?.status === 'matched' &&
        current.match?.matchKey === match.matchKey
      ) {
        void cancelSocialMatch({ buildId, matchKey: match.matchKey });
        socialWalkupStore.setVisit(buildId, null);
      }
      setDeferredMatchKey(null);
    }, remainingMs);
    return () => clearTimeout(timer);
  }, [
    buildId,
    cancelSocialMatch,
    deferredMatchKey,
    match?.at,
    match?.matchKey,
    visit?.status
  ]);

  // Memoize fixed animation-duration + negative delay per matchKey / walkupId
  // so parent re-renders never shrink animation-duration mid-flight.
  const readyRingStyle = useMemo(() => {
    if (!match?.matchKey) return undefined;
    const totalMs = CHALLENGE_ACCEPTED_BANNER_TTL_MS;
    const remainingMs = Math.max(
      0,
      Math.min(totalMs, match.at + totalMs - Date.now())
    );
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return {
      '--ring-total-ms': `${totalMs}ms`,
      '--ring-delay-ms': `-${elapsedMs}ms`
    } as React.CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match?.matchKey]);

  const waitingRingStyle = useMemo(() => {
    if (!visit?.walkupId || visit.status !== 'waiting') return undefined;
    const totalMs = Math.max(1000, visit.ttlMs || 45_000);
    const deadline = visit.localExpiresAt || visit.expiresAt;
    const remainingMs = deadline
      ? Math.max(0, Math.min(totalMs, deadline - Date.now()))
      : totalMs;
    const elapsedMs = Math.max(0, totalMs - remainingMs);
    return {
      '--ring-total-ms': `${totalMs}ms`,
      '--ring-delay-ms': `-${elapsedMs}ms`
    } as React.CSSProperties;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inlineHostMounted, visit?.walkupId, visit?.status]);

  if (!userId || !buildId || !visit || onTargetAppRoute) {
    return null;
  }

  // 1. Passive-page 0.95s accepted handoff card
  if (
    visit.status === 'matched' &&
    match?.matchKey &&
    handoffMatchKey === match.matchKey
  ) {
    return (
      <div className={handoffBackdropClass} data-global-social-challenge="handoff">
        <div className={handoffCardClass} role="status">
          <div className="handoff-vs">
            <span className="handoff-face">
              <ProfilePic
                userId={userId}
                profilePicUrl={myProfilePicUrl || ''}
                activityBadgeShown={false}
                style={{ width: '100%', height: '100%' }}
              />
            </span>
            <span className="handoff-badge">VS</span>
            <span className="handoff-face">
              <ProfilePic
                userId={visit.host.id}
                profilePicUrl={visit.host.profilePicUrl || ''}
                activityBadgeShown={false}
                style={{ width: '100%', height: '100%' }}
              />
            </span>
          </div>
          <div className="handoff-title">{visit.host.username} accepted!</div>
          <div className="handoff-sub">
            {visit.appTitle ? `Opening ${visit.appTitle}…` : 'Opening match…'}
          </div>
          <div className="handoff-bar" aria-hidden>
            <div className="handoff-bar-fill" />
          </div>
          <button
            type="button"
            className="handoff-stay"
            onClick={handleStayHere}
          >
            Not now, stay here
          </button>
        </div>
      </div>
    );
  }

  // 2. Mid-game deferred accepted chip ("Jack0514 is ready! [Play] [Later]")
  if (
    visit.status === 'matched' &&
    match?.matchKey &&
    deferredMatchKey === match.matchKey
  ) {
    return (
      <div
        className={cornerLayerClass}
        data-global-social-challenge="ready"
        data-chat-route={onChatRoute ? 'true' : undefined}
      >
        <div className={cornerChipClass} data-state="ready" role="status">
          <span className="chip-ring-wrap">
            <svg className="chip-ring-svg" viewBox="0 0 40 40" aria-hidden>
              <circle className="chip-ring-track" cx="20" cy="20" r={RING_RADIUS} />
              <circle
                key={match.matchKey}
                className="chip-ring-bar"
                cx="20"
                cy="20"
                r={RING_RADIUS}
                style={readyRingStyle}
              />
            </svg>
            <span className="chip-face">
              <ProfilePic
                userId={visit.host.id}
                profilePicUrl={visit.host.profilePicUrl || ''}
                activityBadgeShown={false}
                style={{ width: '100%', height: '100%' }}
              />
            </span>
          </span>
          <span className="chip-copy">
            <span className="chip-title">{visit.host.username} is ready!</span>
            {visit.appTitle ? (
              <span className="chip-sub">{visit.appTitle}</span>
            ) : null}
          </span>
          <span className="chip-actions">
            <button
              type="button"
              className="chip-play"
              onClick={handleJoinMatch}
            >
              Play
            </button>
            <button
              type="button"
              className="chip-later"
              onClick={handleLater}
            >
              Later
            </button>
          </span>
        </div>
      </div>
    );
  }

  // 3. Soft inline ending note when off Home (Home renders it inside LiveNow)
  if (isEndedStatus && !inlineHostMounted) {
    return (
      <div
        className={cornerLayerClass}
        data-global-social-challenge="ended"
        data-chat-route={onChatRoute ? 'true' : undefined}
      >
        <div className={cornerChipClass} data-state="ended" role="status">
          <span>{visitLine(visit)}</span>
        </div>
      </div>
    );
  }

  // 4. Waiting corner chip ONLY when no inline LiveNow button is visible on screen
  if (visit.status === 'waiting' && !inlineHostMounted) {
    return (
      <div
        className={cornerLayerClass}
        data-global-social-challenge="waiting"
        data-chat-route={onChatRoute ? 'true' : undefined}
      >
        <div className={cornerChipClass} data-state="waiting" role="status">
          <span className="chip-ring-wrap">
            <svg className="chip-ring-svg" viewBox="0 0 40 40" aria-hidden>
              <circle className="chip-ring-track" cx="20" cy="20" r={RING_RADIUS} />
              <circle
                key={visit.walkupId || 'waiting'}
                className="chip-ring-bar"
                cx="20"
                cy="20"
                r={RING_RADIUS}
                style={waitingRingStyle}
              />
            </svg>
            <span className="chip-face">
              <ProfilePic
                userId={visit.host.id}
                profilePicUrl={visit.host.profilePicUrl || ''}
                activityBadgeShown={false}
                style={{ width: '100%', height: '100%' }}
              />
            </span>
          </span>
          <span className="chip-copy">
            <span className="chip-title">Waiting for {visit.host.username}…</span>
            {visit.appTitle ? (
              <span className="chip-sub">{visit.appTitle}</span>
            ) : null}
          </span>
          <button
            type="button"
            className="chip-close"
            aria-label="Cancel challenge"
            title="Cancel challenge"
            onClick={handleCancel}
          >
            ×
          </button>
        </div>
      </div>
    );
  }

  return null;

  function handleJoinMatch() {
    if (!match?.matchKey) return;
    if (homeChessPuzzleModalShown) onSetHomeChessPuzzleModalShown(false);
    if (chatChessPuzzleModalShown) onSetChatChessPuzzleModalShown(false);
    if (wordleModalShown) onSetWordleModalShown(false);
    if (chessModalShown) onSetChessModalShown(false);
    if (omokModalShown) onSetOmokModalShown(false);
    setDeferredMatchKey(null);
    setHandoffMatchKey(null);
    navigate(`/app/${buildId}`, {
      state: { buildLaunchTarget: matchedLaunchTarget(buildId, match) }
    });
  }

  function handleLater() {
    if (match?.matchKey) {
      void cancelSocialMatch({ buildId, matchKey: match.matchKey });
    }
    setDeferredMatchKey(null);
    socialWalkupStore.setVisit(buildId, null);
  }

  function handleStayHere() {
    if (match?.matchKey) {
      void cancelSocialMatch({ buildId, matchKey: match.matchKey });
    }
    setHandoffMatchKey(null);
    socialWalkupStore.setVisit(buildId, null);
  }

  function handleCancel() {
    if (visit?.host?.id) {
      socialWalkupStore.noteChallengeCancelled(buildId, visit.host.id);
    }
    if (visit?.walkupId) {
      void walkAwayFromMember({ buildId, walkupId: visit.walkupId });
    }
    socialWalkupStore.setVisit(buildId, null);
  }
}
