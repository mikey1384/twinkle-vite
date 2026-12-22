import React, { useEffect, useMemo, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import { APP_SHELL_TOP_OFFSET_VAR } from '~/constants/appShell';
import { cloudFrontURL } from '~/constants/defaultValues';
import { Z_INDEX } from '~/constants/zIndex';
import { useAppContext } from '~/contexts';
import { toTrustedHostAvatarUrl } from '~/helpers/buildProfilePicUrl';
import {
  acceptIncomingPeerVoiceCall,
  cancelOutgoingPeerVoiceCall,
  clearPeerVoiceError,
  declineIncomingPeerVoiceCall,
  getPeerVoiceSnapshot,
  hangupPeerVoiceCall,
  resumePeerVoiceMedia,
  setPeerVoiceIceServersFetcher,
  subscribePeerVoice,
  togglePeerVoiceMute,
  type PeerVoicePeer,
  type PeerVoiceSnapshot
} from '~/helpers/peerVoiceCall';

const INVITE_DURATION_MS = 20_000;
const OVERLAY_Z_INDEX = Z_INDEX.socialChallengeBar + 50;

const enterDown = keyframes`
  from {
    opacity: 0;
    transform: translateY(-10px) scale(0.97);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

const pulseDot = keyframes`
  0% {
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0.7);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(34, 197, 94, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(34, 197, 94, 0);
  }
`;

const pulseAmber = keyframes`
  0% {
    box-shadow: 0 0 0 0 rgba(245, 158, 11, 0.7);
  }
  70% {
    box-shadow: 0 0 0 8px rgba(245, 158, 11, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(245, 158, 11, 0);
  }
`;

const overlayLayerClass = css`
  position: fixed;
  top: calc(env(safe-area-inset-top, 0px) + var(${APP_SHELL_TOP_OFFSET_VAR}, 0px) + 10px);
  left: 0;
  right: 0;
  z-index: ${OVERLAY_Z_INDEX};
  display: flex;
  justify-content: center;
  padding: 0 12px;
  pointer-events: none;

  > * {
    pointer-events: auto;
  }
`;

const inviteCardClass = css`
  position: relative;
  width: min(372px, 100%);
  overflow: hidden;
  border-radius: 16px;
  background: rgba(11, 17, 30, 0.95);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(148, 163, 184, 0.26);
  box-shadow:
    0 20px 44px rgba(2, 6, 23, 0.65),
    0 4px 12px rgba(2, 6, 23, 0.4);
  color: #f8fafc;
  padding: 14px 14px 16px;
  animation: ${enterDown} 180ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  .pv-invite-top {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 12px;
  }

  .pv-invite-copy {
    flex: 1;
    min-width: 0;
  }

  .pv-invite-title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    line-height: 1.3;
    color: #f8fafc;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .pv-invite-sub {
    margin: 3px 0 0;
    font-size: 12px;
    font-weight: 500;
    color: #94a3b8;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .pv-invite-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }

  .pv-progress-track {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 3px;
    background: rgba(148, 163, 184, 0.16);
  }

  .pv-progress-fill {
    height: 100%;
    background: linear-gradient(90deg, #38bdf8, #22c55e);
    transform-origin: left center;
    transition: transform 200ms linear;
  }
`;

const pillClass = css`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  max-width: min(460px, 100%);
  padding: 6px 8px 6px 10px;
  border-radius: 999px;
  background: rgba(11, 17, 30, 0.94);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(148, 163, 184, 0.28);
  box-shadow:
    0 16px 36px rgba(2, 6, 23, 0.58),
    0 3px 10px rgba(2, 6, 23, 0.36);
  color: #f8fafc;
  font-size: 14px;
  line-height: 1.25;
  animation: ${enterDown} 160ms ease-out;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }

  @media (max-width: 520px) {
    border-radius: 20px;
    padding: 8px 10px;
    width: 100%;
    justify-content: space-between;
  }

  .pv-pill-peer {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1 1 auto;
  }

  .pv-pill-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .pv-pill-name {
    font-size: 13.5px;
    font-weight: 700;
    color: #f8fafc;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 165px;
  }

  .pv-pill-meta {
    font-size: 11px;
    font-weight: 500;
    color: #94a3b8;
    white-space: nowrap;
  }

  .pv-pill-controls {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    flex-shrink: 0;
  }
`;

const statusDotClass = css`
  width: 9px;
  height: 9px;
  border-radius: 50%;
  flex-shrink: 0;
  background: #22c55e;
  animation: ${pulseDot} 1.8s infinite;

  &[data-state='connecting'],
  &[data-state='inviting'] {
    background: #f59e0b;
    animation: ${pulseAmber} 1.6s infinite;
  }

  &[data-muted='true'] {
    background: #94a3b8;
    animation: none;
  }

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const avatarClass = css`
  border-radius: 50%;
  overflow: hidden;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, #1e3a5f, #0f172a);
  border: 1.5px solid rgba(148, 163, 184, 0.35);
  color: #e2e8f0;
  font-weight: 700;
  user-select: none;

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
`;

const actionButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 11px;
  border: 1px solid transparent;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 120ms ease,
    border-color 120ms ease,
    transform 80ms ease;

  &:active {
    transform: scale(0.98);
  }

  &:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }

  &:focus-visible {
    outline: 2px solid #38bdf8;
    outline-offset: 2px;
  }

  &[data-compact='true'] {
    min-height: 36px;
    padding: 0 12px;
    border-radius: 999px;
    font-size: 12.5px;

    @media (max-width: 520px) {
      min-height: 44px;
      padding: 0 13px;
    }
  }

  &[data-variant='accept'] {
    background: linear-gradient(180deg, #22c55e, #16a34a);
    color: #ffffff;
    box-shadow: 0 4px 14px rgba(22, 163, 74, 0.35);

    &:hover {
      background: linear-gradient(180deg, #16a34a, #15803d);
    }
  }

  &[data-variant='decline'] {
    background: rgba(239, 68, 68, 0.16);
    border-color: rgba(248, 113, 113, 0.35);
    color: #fecaca;

    &:hover {
      background: rgba(239, 68, 68, 0.26);
    }
  }

  &[data-variant='mute'] {
    background: rgba(148, 163, 184, 0.16);
    border-color: rgba(148, 163, 184, 0.28);
    color: #f1f5f9;

    &:hover {
      background: rgba(148, 163, 184, 0.25);
    }
  }

  &[data-variant='muted'] {
    background: rgba(245, 158, 11, 0.2);
    border-color: rgba(251, 191, 36, 0.45);
    color: #fde68a;

    &:hover {
      background: rgba(245, 158, 11, 0.3);
    }
  }

  &[data-variant='gesture'] {
    background: rgba(56, 189, 248, 0.2);
    border-color: rgba(56, 189, 248, 0.5);
    color: #bae6fd;

    &:hover {
      background: rgba(56, 189, 248, 0.3);
    }
  }

  &[data-variant='end'] {
    background: #dc2626;
    color: #ffffff;

    &:hover {
      background: #b91c1c;
    }
  }
`;

const errorPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: min(380px, 100%);
  padding: 9px 12px 9px 14px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.94);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(248, 113, 113, 0.36);
  box-shadow: 0 12px 28px rgba(2, 6, 23, 0.5);
  color: #fecaca;
  font-size: 13px;
  font-weight: 600;
  animation: ${enterDown} 160ms ease-out;

  button {
    background: transparent;
    border: 0;
    color: #94a3b8;
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    padding: 4px 6px;
    min-width: 28px;
    min-height: 28px;
    border-radius: 999px;

    &:hover {
      color: #f8fafc;
      background: rgba(148, 163, 184, 0.16);
    }
  }
`;

export function resolvePeerVoiceAvatarUrl(
  profilePicUrl: string | null | undefined,
  cloudFrontBaseUrl: string = cloudFrontURL
): string {
  return toTrustedHostAvatarUrl({
    src: profilePicUrl,
    cloudFrontBaseUrl
  });
}

function PeerAvatar({
  peer,
  size
}: {
  peer: PeerVoicePeer | null;
  size: number;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolvePeerVoiceAvatarUrl(peer?.profilePicUrl);
  const initial = (peer?.username || 'P').trim().charAt(0).toUpperCase() || 'P';

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  return (
    <div
      className={avatarClass}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        fontSize: `${Math.round(size * 0.42)}px`
      }}
      aria-hidden="true"
    >
      {src && !imgFailed ? (
        <img
          src={src}
          alt=""
          onError={() => setImgFailed(true)}
        />
      ) : (
        initial
      )}
    </div>
  );
}

function MicIcon({ muted }: { muted?: boolean }) {
  if (muted) {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <line x1="2" y1="2" x2="22" y2="22" />
        <path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2" />
        <path d="M5 10v2a7 7 0 0 0 12 5" />
        <path d="M15 9.34V5a3 3 0 0 0-5.68-1.33" />
        <path d="M9 9v3a3 3 0 0 0 5.12 2.12" />
        <line x1="12" y1="19" x2="12" y2="22" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="2" width="6" height="11" rx="3" />
      <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

function PhoneIcon({ slash }: { slash?: boolean }) {
  if (slash) {
    return (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07" />
        <path d="M6.05 6.05A19.79 19.79 0 0 0 2.11 14.5 2 2 0 0 0 4.1 16.7h3a2 2 0 0 0 2-1.72 12.84 12.84 0 0 1 .7-2.81 2 2 0 0 0-.45-2.11" />
        <line x1="2" y1="2" x2="22" y2="22" />
      </svg>
    );
  }
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  );
}

export interface PeerVoiceHudProps {
  snapshot: PeerVoiceSnapshot;
  nowMs: number;
  responding?: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onCancel: () => void;
  onToggleMute: () => void;
  onHangup: () => void;
  onResumeMedia: () => void;
  onDismissError: () => void;
}

export function PeerVoiceHud({
  snapshot,
  nowMs,
  responding = false,
  onAccept,
  onDecline,
  onCancel,
  onToggleMute,
  onHangup,
  onResumeMedia,
  onDismissError
}: PeerVoiceHudProps) {
  if (snapshot.status === 'idle') {
    if (!snapshot.error) return null;
    return (
      <div
        className={overlayLayerClass}
        data-peer-voice-overlay="error"
        role="status"
        aria-live="polite"
      >
        <div className={errorPillClass}>
          <span>{snapshot.error}</span>
          <button
            type="button"
            onClick={onDismissError}
            aria-label="Dismiss voice notice"
          >
            ×
          </button>
        </div>
      </div>
    );
  }

  if (snapshot.status === 'incoming') {
    const peer = snapshot.incoming?.from || snapshot.peer;
    const peerName = peer?.username || 'A player';
    const remainingMs = Math.max(
      0,
      (snapshot.expiresAt || nowMs + INVITE_DURATION_MS) - nowMs
    );
    const remainingSec = Math.max(1, Math.ceil(remainingMs / 1000));
    const progressRatio = Math.max(
      0,
      Math.min(1, remainingMs / INVITE_DURATION_MS)
    );

    return (
      <div
        className={overlayLayerClass}
        data-peer-voice-overlay="incoming"
        role="dialog"
        aria-label={`${peerName} wants to voice chat`}
      >
        <div className={inviteCardClass}>
          <div className="pv-invite-top">
            <PeerAvatar peer={peer} size={44} />
            <div className="pv-invite-copy">
              <p className="pv-invite-title">
                {peerName} wants to voice chat
              </p>
              <p className="pv-invite-sub">
                <span className={statusDotClass} data-state="inviting" />
                <span>1:1 Voice · {remainingSec}s left</span>
              </p>
            </div>
          </div>
          <div className="pv-invite-actions">
            <button
              type="button"
              className={actionButtonClass}
              data-variant="accept"
              disabled={responding}
              onClick={onAccept}
            >
              <PhoneIcon />
              <span>{responding ? 'Joining…' : 'Accept'}</span>
            </button>
            <button
              type="button"
              className={actionButtonClass}
              data-variant="decline"
              disabled={responding}
              onClick={onDecline}
            >
              <PhoneIcon slash />
              <span>Decline</span>
            </button>
          </div>
          <div className="pv-progress-track" aria-hidden="true">
            <div
              className="pv-progress-fill"
              style={{ transform: `scaleX(${progressRatio})` }}
            />
          </div>
        </div>
      </div>
    );
  }

  if (snapshot.status === 'inviting') {
    const peerName = snapshot.peer?.username || 'player';
    return (
      <div
        className={overlayLayerClass}
        data-peer-voice-overlay="inviting"
        role="status"
        aria-live="polite"
      >
        <div className={pillClass}>
          <div className="pv-pill-peer">
            <span className={statusDotClass} data-state="inviting" />
            <PeerAvatar peer={snapshot.peer} size={28} />
            <div className="pv-pill-text">
              <span className="pv-pill-name">Calling {peerName}…</span>
              <span className="pv-pill-meta">Waiting for answer</span>
            </div>
          </div>
          <div className="pv-pill-controls">
            {snapshot.needsMicGesture && (
              <button
                type="button"
                className={actionButtonClass}
                data-compact="true"
                data-variant="gesture"
                onClick={onResumeMedia}
              >
                <MicIcon />
                <span>Tap to start mic</span>
              </button>
            )}
            <button
              type="button"
              className={actionButtonClass}
              data-compact="true"
              data-variant="decline"
              onClick={onCancel}
            >
              <span>Cancel</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 'connecting' | 'active'
  const peerName = snapshot.peer?.username || 'Player';
  const isConnecting = snapshot.status === 'connecting';
  const needsMediaGesture =
    snapshot.needsMicGesture || snapshot.needsAudioGesture;
  const gestureLabel = snapshot.needsMicGesture
    ? 'Tap to start mic'
    : 'Tap to hear audio';

  return (
    <div
      className={overlayLayerClass}
      data-peer-voice-overlay={snapshot.status}
      role="region"
      aria-label={`Voice call with ${peerName}`}
    >
      <div className={pillClass}>
        <div className="pv-pill-peer">
          <span
            className={statusDotClass}
            data-state={snapshot.status}
            data-muted={snapshot.muted ? 'true' : 'false'}
          />
          <PeerAvatar peer={snapshot.peer} size={28} />
          <div className="pv-pill-text">
            <span className="pv-pill-name">{peerName}</span>
            <span className="pv-pill-meta">
              {isConnecting
                ? 'Connecting…'
                : snapshot.muted
                  ? 'Muted'
                  : 'Voice live'}
            </span>
          </div>
        </div>
        <div className="pv-pill-controls">
          {needsMediaGesture && (
            <button
              type="button"
              className={actionButtonClass}
              data-compact="true"
              data-variant="gesture"
              onClick={onResumeMedia}
            >
              <MicIcon />
              <span>{gestureLabel}</span>
            </button>
          )}
          <button
            type="button"
            className={actionButtonClass}
            data-compact="true"
            data-variant={snapshot.muted ? 'muted' : 'mute'}
            aria-pressed={snapshot.muted}
            onClick={onToggleMute}
          >
            <MicIcon muted={snapshot.muted} />
            <span>{snapshot.muted ? 'Unmute' : 'Mute'}</span>
          </button>
          <button
            type="button"
            className={actionButtonClass}
            data-compact="true"
            data-variant="end"
            onClick={onHangup}
          >
            <PhoneIcon slash />
            <span>End</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PeerVoiceOverlay() {
  const requestBuildRuntimeVoiceIceServers = useAppContext(
    (v) => v.requestHelpers.requestBuildRuntimeVoiceIceServers
  );
  const userObj = useAppContext((v) => v.user.state.userObj);
  const [snapshot, setSnapshot] = useState<PeerVoiceSnapshot>(() =>
    getPeerVoiceSnapshot()
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [responding, setResponding] = useState(false);

  useEffect(() => {
    if (typeof requestBuildRuntimeVoiceIceServers === 'function') {
      setPeerVoiceIceServersFetcher(requestBuildRuntimeVoiceIceServers);
    }
    return () => {
      setPeerVoiceIceServersFetcher(null);
    };
  }, [requestBuildRuntimeVoiceIceServers]);

  useEffect(() => {
    setSnapshot(getPeerVoiceSnapshot());
    return subscribePeerVoice((next) => {
      setSnapshot(next);
      setNowMs(Date.now());
    });
  }, []);

  useEffect(() => {
    setResponding(false);
  }, [snapshot.status, snapshot.callId]);

  useEffect(() => {
    if (snapshot.status !== 'incoming' || !snapshot.expiresAt) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 200);
    return () => {
      window.clearInterval(timer);
    };
  }, [snapshot.status, snapshot.expiresAt]);

  // Enrich peer display from canonical Twinkle `userObj` cache (never from
  // untrusted iframe payloads) so ringing pills show real username/avatar.
  const enrichedSnapshot = useMemo(() => {
    if (!snapshot.peer?.userId) return snapshot;
    const cached = userObj?.[snapshot.peer.userId];
    if (!cached) return snapshot;
    const hasFallbackName =
      !snapshot.peer.username ||
      snapshot.peer.username === `Player #${snapshot.peer.userId}`;
    const canonicalUsername =
      hasFallbackName && typeof cached.username === 'string' && cached.username.trim()
        ? cached.username.trim()
        : snapshot.peer.username;
    const canonicalPic =
      snapshot.peer.profilePicUrl ||
      (typeof cached.profilePicUrl === 'string' && cached.profilePicUrl.trim()
        ? cached.profilePicUrl.trim()
        : null);
    if (
      canonicalUsername === snapshot.peer.username &&
      canonicalPic === snapshot.peer.profilePicUrl
    ) {
      return snapshot;
    }
    return {
      ...snapshot,
      peer: {
        ...snapshot.peer,
        username: canonicalUsername,
        profilePicUrl: canonicalPic
      }
    };
  }, [snapshot, userObj]);

  return (
    <PeerVoiceHud
      snapshot={enrichedSnapshot}
      nowMs={nowMs}
      responding={responding}
      onAccept={() => {
        if (responding) return;
        setResponding(true);
        void acceptIncomingPeerVoiceCall().finally(() => {
          setResponding(false);
        });
      }}
      onDecline={() => {
        if (responding) return;
        setResponding(true);
        declineIncomingPeerVoiceCall();
      }}
      onCancel={cancelOutgoingPeerVoiceCall}
      onToggleMute={togglePeerVoiceMute}
      onHangup={() => hangupPeerVoiceCall('user_hangup')}
      onResumeMedia={() => {
        void resumePeerVoiceMedia();
      }}
      onDismissError={clearPeerVoiceError}
    />
  );
}
