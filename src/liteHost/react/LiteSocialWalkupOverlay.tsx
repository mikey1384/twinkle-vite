// Lightweight, zero-router walk-up & 1v1 challenge overlay for LiteHost
// (custom domains and *.lumine.app). Lets a signed-in Twinkle member playing
// on an app's own domain accept/decline incoming Live Now 1v1 Challenges,
// admit queued walk-ups, and see drop-in arrival toasts without pulling in
// website router/ProfilePic/UserPopup dependencies.
import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import useSocialWalkupSocket from '~/containers/App/Header/hooks/useAPISocket/useSocialWalkupSocket';
import {
  useOwnJoinable,
  useSocialBuildState
} from '~/helpers/hooks/useSocialWalkups';
import {
  arrivalText,
  CHALLENGE_ACCEPTED_BANNER_TTL_MS,
  CHALLENGE_MODE,
  queueChipText,
  socialWalkupStore,
  visitorBannerText,
  type WaitingVisitor
} from '~/helpers/socialWalkups';

const SOCIAL_BANNER_MS = 12_000;
const SOCIAL_ARRIVAL_MS = 4_000;
const HOST_NOTE_MS = 4_200;

const overlayClass = css`
  position: fixed;
  z-index: 2147483000;
  top: calc(env(safe-area-inset-top, 0px) + 12px);
  left: 12px;
  right: 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
`;

const cardClass = css`
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(440px, 100%);
  padding: 9px 12px;
  border-radius: 14px;
  background: rgba(18, 22, 34, 0.94);
  color: #f8fafc;
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.34);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: 13px;
  line-height: 1.3;
`;

const actionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
`;

const acceptBtnClass = css`
  border: 0;
  border-radius: 9px;
  padding: 6px 11px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  background: #38bdf8;
  color: #082f49;
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const secondaryBtnClass = css`
  border: 1px solid rgba(255, 255, 255, 0.2);
  border-radius: 9px;
  padding: 6px 10px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  background: transparent;
  color: #e2e8f0;
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

const chipBtnClass = css`
  pointer-events: auto;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  background: rgba(18, 22, 34, 0.92);
  color: #f8fafc;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
`;

export default function LiteSocialWalkupOverlay({
  buildId,
  active
}: {
  buildId: number;
  active: boolean;
}) {
  useSocialWalkupSocket();
  const userId = useKeyContext((v) => v.myState.userId);
  const walkupsAllowed = useKeyContext(
    (v) => v.myState.settings?.social?.walkups !== false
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
  const leaveSocialHost = useAppContext(
    (v) => v.requestHelpers.leaveSocialHost
  );

  const state = useSocialBuildState(buildId);
  const ownJoinable = useOwnJoinable(buildId);
  const [answeringId, setAnsweringId] = useState<string | null>(null);
  const [cancellingMatchKey, setCancellingMatchKey] = useState<string | null>(
    null
  );
  const [listShown, setListShown] = useState(false);

  const isOpenChallengeMode =
    ownJoinable?.mode === CHALLENGE_MODE && ownJoinable?.state === 'open';
  const banner = walkupsAllowed ? state.banner : null;
  const waiting = walkupsAllowed ? state.waiting : [];
  const bannerIsChallenge = Boolean(
    banner && (banner.directChallenge || isOpenChallengeMode)
  );
  const bannerId = banner?.id || '';
  const bannerShownAt = banner?.shownAt || 0;
  const bannerLocalExpiresAt = banner?.localExpiresAt || 0;
  const bannerDirectChallenge = banner?.directChallenge === true;
  const bannerUsername = banner?.user.username || '';

  useEffect(() => {
    if (!bannerId || !bannerShownAt) return;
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
        if (bannerId && current.waiting.some((entry) => entry.id === bannerId)) {
          socialWalkupStore.setWaiting(
            buildId,
            current.waiting.filter((entry) => entry.id !== bannerId)
          );
        }
      }
      if (current.banner?.id === bannerId) {
        socialWalkupStore.dismissBanner(buildId);
      }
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

  const arrivalShownAt = state.arrival?.shownAt || 0;
  useEffect(() => {
    if (!arrivalShownAt) return;
    const timer = setTimeout(
      () => socialWalkupStore.dismissArrival(buildId),
      Math.max(0, arrivalShownAt + SOCIAL_ARRIVAL_MS - Date.now())
    );
    return () => clearTimeout(timer);
  }, [arrivalShownAt, buildId]);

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

  useEffect(() => {
    if (waiting.length === 0) setListShown(false);
  }, [waiting.length]);

  const leaveRef = useRef<() => void>(() => {});
  leaveRef.current = () => {
    const current = socialWalkupStore.get(buildId);
    if (current.waiting.length > 0) void leaveSocialHost({ buildId });
    if (
      current.match?.role === 'host' &&
      !current.match.joined &&
      !current.match.dropIn
    ) {
      void cancelSocialMatch({ buildId, matchKey: current.match.matchKey });
    }
    socialWalkupStore.clear(buildId);
  };
  useEffect(() => {
    if (!userId || !buildId || !active) return;
    const onPageHide = () => leaveRef.current();
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      leaveRef.current();
    };
  }, [active, buildId, userId]);

  if (!userId || !buildId || !active) return null;
  if (
    !banner &&
    waiting.length === 0 &&
    !state.arrival &&
    !hostBusyMatch &&
    !state.hostNote
  ) {
    return null;
  }

  return (
    <div className={overlayClass} data-lite-social-overlay>
      {state.arrival ? (
        <div className={cardClass} role="status">
          <span>{arrivalText(state.arrival.user.username)}</span>
        </div>
      ) : null}
      {state.hostNote && !hostBusyMatch ? (
        <div className={cardClass} role="status">
          <span>{state.hostNote.text}</span>
        </div>
      ) : null}
      {hostBusyMatch && !banner ? (
        <div className={cardClass} role="status">
          <span>
            {(hostBusyMatch.opponent || hostBusyMatch.visitor)?.username ||
              'Opponent'}{' '}
            is finishing a game…
          </span>
          <span className={actionsClass}>
            <button
              type="button"
              className={secondaryBtnClass}
              disabled={cancellingMatchKey === hostBusyMatch.matchKey}
              onClick={() => void handleCancelHostWaiting(hostBusyMatch.matchKey)}
            >
              Cancel
            </button>
          </span>
        </div>
      ) : null}
      {banner ? (
        <div className={cardClass} role="status">
          <span>
            {bannerIsChallenge
              ? `${banner.user.username} challenged you`
              : visitorBannerText({
                  username: banner.user.username,
                  joinable: ownJoinable
                })}
          </span>
          <span className={actionsClass}>
            {bannerIsChallenge ? (
              <>
                <button
                  type="button"
                  className={acceptBtnClass}
                  disabled={answeringId !== null}
                  onClick={() => void handleAcceptChallenge(banner)}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className={secondaryBtnClass}
                  disabled={answeringId !== null}
                  onClick={() =>
                    void handleDeclineChallenge(banner.id, banner.user.username)
                  }
                >
                  Decline
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className={acceptBtnClass}
                  onClick={() => {
                    socialWalkupStore.playNow(buildId, banner.id, banner);
                    socialWalkupStore.dismissBanner(buildId);
                  }}
                >
                  Play now
                </button>
                <button
                  type="button"
                  className={secondaryBtnClass}
                  onClick={() => socialWalkupStore.dismissBanner(buildId)}
                >
                  Later
                </button>
              </>
            )}
          </span>
        </div>
      ) : null}
      {!banner && waiting.length > 0 ? (
        <>
          <button
            type="button"
            className={chipBtnClass}
            onClick={() => setListShown((prev) => !prev)}
          >
            {queueChipText(waiting.length)}
          </button>
          {listShown
            ? waiting.map((visitor) => (
                <div key={visitor.id} className={cardClass}>
                  <span>{visitor.user.username}</span>
                  <span className={actionsClass}>
                    {visitor.directChallenge || isOpenChallengeMode ? (
                      <>
                        <button
                          type="button"
                          className={acceptBtnClass}
                          disabled={answeringId !== null}
                          onClick={() => void handleAcceptChallenge(visitor)}
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          className={secondaryBtnClass}
                          disabled={answeringId !== null}
                          onClick={() =>
                            void handleDeclineChallenge(
                              visitor.id,
                              visitor.user.username
                            )
                          }
                        >
                          Decline
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={acceptBtnClass}
                        onClick={() => {
                          socialWalkupStore.playNow(buildId, visitor.id, visitor);
                          setListShown(false);
                        }}
                      >
                        Play now
                      </button>
                    )}
                  </span>
                </div>
              ))
            : null}
        </>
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
          `${visitor.user.username} is still connecting — try Accept again in a second.`
        );
        return;
      }
      if (result?.ok && !ownJoinable?.matchRoom) {
        socialWalkupStore.playNow(buildId, visitor.id, visitor);
      }
      if (Array.isArray(result?.waiting)) {
        socialWalkupStore.setWaiting(buildId, result.waiting);
      }
      socialWalkupStore.dismissBanner(buildId);
      setListShown(false);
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
      setListShown(false);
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
    if (cancellingMatchKey === matchKey) return;
    setCancellingMatchKey(matchKey);
    try {
      await cancelSocialMatch({ buildId, matchKey });
      socialWalkupStore.clearMatch(buildId, matchKey);
    } finally {
      setCancellingMatchKey((prev) => (prev === matchKey ? null : prev));
    }
  }
}
