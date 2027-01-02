import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import { useAppContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { formatResendCountdown } from '~/components/Build/AppAddress/checkout/resendStore';

// "Waiting on" (Mikey 11-29): things a member is waiting on come to them
// instead of hiding in a menu — a domain waiting for a parent, a review, a
// build running. One shared server list (GET /user/trackers) feeds it; the
// card only shows while something is pending, so it never adds noise. The
// server sends codes and facts; the words live here.

export interface Tracker {
  key: string;
  kind: string;
  stage: string;
  title: string;
  steps?: Array<{ key: string; state: 'done' | 'current' | 'todo' | 'problem' }>;
  action?: { type: 'resendParentEmail' | 'resendDomainVerification' | 'open'; availableAt?: number | null };
  link: string;
  updatedAt: number;
  facts?: Record<string, string | number | boolean | null>;
}

const APPROVAL_TITLES: Record<string, string> = {
  dob: 'Birthdate check',
  mentor: 'Teacher application',
  meetup: 'Meetup check',
  bridgeTour: 'Bridge Builder unlock',
  bridgeAmbassador: 'Bridge Builder unlock'
};

function ago(seconds?: number | null) {
  if (!seconds) return '';
  const diff = Math.max(0, Math.floor(Date.now() / 1000) - Number(seconds));
  if (diff < 90) return 'just now';
  if (diff < 3600) return `${Math.round(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.round(diff / 3600)}h ago`;
  return `${Math.round(diff / 86400)}d ago`;
}

export function trackerTitle(tracker: Tracker) {
  if (tracker.kind === 'approval') return APPROVAL_TITLES[tracker.title] || 'Request';
  if (tracker.kind === 'memberShowing') return 'Show your work';
  return tracker.title;
}

// One plain line: where it stands, and what (if anything) they should do.
export function trackerStatus(tracker: Tracker) {
  const f = tracker.facts || {};
  switch (tracker.kind) {
    case 'domainOrder':
      switch (tracker.stage) {
        case 'guardian_check':
          return 'Checking your parent’s email first';
        case 'parent_emailed':
          return `Waiting for your parent${f.parentEmailedAt ? ` · emailed ${ago(Number(f.parentEmailedAt))}` : ''}`;
        case 'paying':
          return 'Your parent is paying';
        case 'setting_up':
          return 'Setting up your address';
        case 'one_step_left':
          if (f.registrar === 'porkbun') {
            return `1 step left: ${f.verifyParty === 'parent' ? 'your parent clicks' : 'click'} the email from Porkbun${f.daysLeft ? ` · ${f.daysLeft} days left` : ''}`;
          }
          return `1 step left: confirm your email${f.daysLeft ? ` · ${f.daysLeft} days left` : ''}`;
        case 'paused_verification':
          return 'Paused: confirm the email from Porkbun';
        case 'support':
          return 'We’re on it, nothing for you to do';
        case 'live':
          return 'It’s live!';
        case 'refunded':
          return 'Refunded in full';
        case 'parent_declined':
          return 'Your parent said no this time';
        case 'expired':
          return 'The parent link expired';
        case 'cancelled':
          return 'Cancelled, nothing was charged';
        default:
          return 'In progress';
      }
    case 'approval':
      return tracker.stage === 'approved'
        ? 'Approved'
        : tracker.stage === 'rejected' || tracker.stage === 'declined'
          ? 'Not approved'
          : 'Waiting for review';
    case 'rewardReview':
      return tracker.stage === 'approved'
        ? 'Rewards approved'
        : tracker.stage === 'changes_requested'
          ? 'Changes requested'
          : tracker.stage === 'declined' || tracker.stage === 'rejected'
            ? 'Rewards not approved'
            : 'Rewards waiting for review';
    case 'lumineRun':
      return tracker.stage === 'finished' ? 'Lumine finished. Take a look!' : 'Lumine is building';
    case 'memberShowing':
      return 'Your work was picked. Choose if people see it';
    default:
      return 'In progress';
  }
}

function trackerIcon(tracker: Tracker) {
  if (tracker.kind === 'domainOrder') return 'globe';
  if (tracker.kind === 'approval') return 'certificate';
  if (tracker.kind === 'rewardReview') return 'coins';
  if (tracker.kind === 'lumineRun') return 'wand-magic-sparkles';
  if (tracker.kind === 'memberShowing') return 'star';
  return 'hourglass-half';
}

// done / waiting / attention, for the row's small marker
function trackerTone(tracker: Tracker): 'done' | 'wait' | 'act' | 'stop' {
  if (['live', 'approved', 'finished'].includes(tracker.stage)) return 'done';
  if (['one_step_left', 'changes_requested', 'paused_verification', 'choose'].includes(tracker.stage)) return 'act';
  if (['refunded', 'parent_declined', 'expired', 'rejected', 'declined', 'cancelled'].includes(tracker.stage)) return 'stop';
  return 'wait';
}

export function isOpenTracker(tracker: Tracker) {
  const tone = trackerTone(tracker);
  return tone === 'wait' || tone === 'act';
}

export default function WaitingOn({ accentColor }: { accentColor?: string }) {
  const loadTrackers = useAppContext((v) => v.requestHelpers.loadTrackers);
  const userId = useKeyContext((v) => v.myState.userId);
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const mounted = useRef(true);

  const refresh = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await loadTrackers();
      // 12-01 (Mikey): only what is still open. Finished, declined, expired
      // or refunded items leave the card (notifications already told them)
      const list: Tracker[] = Array.isArray(data?.trackers) ? data.trackers : [];
      if (mounted.current) setTrackers(list.filter(isOpenTracker));
    } catch {
      // a failed refresh keeps what is shown
    }
  }, [loadTrackers, userId]);

  useEffect(() => {
    mounted.current = true;
    void refresh();
    const onChange = () => void refresh();
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    socket.on('trackers_changed', onChange);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      mounted.current = false;
      socket.off('trackers_changed', onChange);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [refresh]);

  // while something is pending, check again every minute
  useEffect(() => {
    if (!trackers.length) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [trackers.length, refresh]);

  if (!userId || !trackers.length) return null;
  return <WaitingOnView trackers={trackers} accentColor={accentColor} onChanged={refresh} />;
}

export function WaitingOnView({
  trackers,
  accentColor = '#5b4bd8',
  onChanged
}: {
  trackers: Tracker[];
  accentColor?: string;
  onChanged?: () => void;
}) {
  return (
    <section className={panelCls} aria-label="Waiting on" style={{ ['--waiting-accent' as any]: accentColor }}>
      <h3 className={headingCls}>
        <span className="waiting-dot" aria-hidden="true" />
        Waiting on
      </h3>
      <ul className={listCls}>
        {trackers.map((tracker) => (
          <TrackerRow key={tracker.key} tracker={tracker} onChanged={onChanged} />
        ))}
      </ul>
    </section>
  );
}

function TrackerRow({ tracker, onChanged }: { tracker: Tracker; onChanged?: () => void }) {
  const navigate = useNavigate();
  const tone = trackerTone(tracker);
  const status = trackerStatus(tracker);
  return (
    <li className={rowCls} data-tone={tone} onClick={() => navigate(tracker.link)}>
      <span className="tracker-thumb" aria-hidden="true">
        <Icon icon={trackerIcon(tracker)} />
      </span>
      <span className="tracker-main">
        <span className="tracker-title">{trackerTitle(tracker)}</span>
        <span className="tracker-status">
          <span className="tracker-marker" aria-hidden="true" />
          {status}
        </span>
        {tracker.steps && tracker.steps.length > 1 ? (
          <span className="tracker-steps" aria-hidden="true">
            {tracker.steps.map((step) => (
              <span key={step.key} data-state={step.state} />
            ))}
          </span>
        ) : null}
      </span>
      <TrackerAction tracker={tracker} onChanged={onChanged} />
    </li>
  );
}

function TrackerAction({ tracker, onChanged }: { tracker: Tracker; onChanged?: () => void }) {
  const resendParentEmail = useAppContext((v) => v.requestHelpers.resendParentEmail);
  const resendDomainVerification = useAppContext((v) => v.requestHelpers.resendDomainVerification);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [availableAt, setAvailableAt] = useState(Number(tracker.action?.availableAt || 0) * 1000);
  const [, setTick] = useState(0);
  useEffect(() => {
    setAvailableAt(Number(tracker.action?.availableAt || 0) * 1000);
  }, [tracker.action?.availableAt]);
  useEffect(() => {
    if (!availableAt || availableAt <= Date.now()) return;
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
      if (Date.now() >= availableAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [availableAt]);
  const action = tracker.action;
  if (!action || action.type === 'open') return null;
  const remaining = availableAt - Date.now();
  const countdown = remaining > 0 ? formatResendCountdown(remaining) : '';
  const label =
    state === 'sending' ? 'Sending…' : state === 'sent' && !countdown ? 'Sent' : countdown ? `Send again (${countdown})` : 'Send again';
  const buildId = Number(tracker.facts?.buildId || 0);
  const orderId = Number(tracker.facts?.orderId || 0);
  return (
    <button
      type="button"
      className={actionCls}
      disabled={state === 'sending' || Boolean(countdown) || !buildId || !orderId}
      title={action.type === 'resendParentEmail' ? 'Send the email to your parent again' : 'Send the confirmation email again'}
      onClick={async (event) => {
        event.stopPropagation();
        setState('sending');
        try {
          const data =
            action.type === 'resendParentEmail'
              ? await resendParentEmail({ buildId, orderId })
              : await resendDomainVerification({ buildId, orderId });
          if (data?.resendAvailableAt) setAvailableAt(Number(data.resendAvailableAt) * 1000);
          setState('sent');
          onChanged?.();
        } catch (error: any) {
          if (error?.resendAvailableAt) setAvailableAt(Number(error.resendAvailableAt) * 1000);
          setState('failed');
        }
      }}
    >
      {label}
    </button>
  );
}

const panelCls = css`
  margin: 0.8rem auto 0;
  max-width: 40rem;
  padding: 0.6rem 0.8rem 0.6rem;
  border: 1px solid var(--ui-border);
  border-radius: 1.25rem;
  background: rgba(255, 255, 255, 0.98);
  animation: waitingOnIn 0.28s ease-out;
  @keyframes waitingOnIn {
    from {
      opacity: 0;
      transform: translateY(-0.4rem);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const headingCls = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin: 0 0 0.2rem 0.4rem;
  font-size: 1.15rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--waiting-accent);
  .waiting-dot {
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #e8a33d;
  }
`;

const listCls = css`
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const rowCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-height: 4.2rem;
  padding: 0.4rem 0.4rem;
  border-radius: 0.9rem;
  cursor: pointer;
  transition: background-color 0.15s ease;
  &:hover {
    background: rgba(91, 75, 216, 0.06);
  }
  .tracker-thumb {
    flex: 0 0 auto;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 0.8rem;
    display: grid;
    place-items: center;
    background: #eef0fb;
    color: #4b3cf0;
    font-size: 1.4rem;
  }
  .tracker-main {
    flex: 1 1 auto;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }
  .tracker-title {
    font-size: 1.4rem;
    line-height: 1.3;
    font-weight: 700;
    color: #1f2937;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .tracker-status {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 1.2rem;
    line-height: 1.35;
    color: #5b6170;
  }
  .tracker-marker {
    flex: 0 0 auto;
    width: 0.7rem;
    height: 0.7rem;
    border-radius: 50%;
    background: #e8a33d;
  }
  &[data-tone='done'] .tracker-marker {
    background: #2fbf71;
  }
  &[data-tone='act'] .tracker-marker {
    background: #4b3cf0;
  }
  &[data-tone='act'] .tracker-status {
    color: #3b2fc4;
    font-weight: 700;
  }
  &[data-tone='stop'] .tracker-marker {
    background: #9aa0ad;
  }
  .tracker-steps {
    display: flex;
    gap: 0.3rem;
    margin-top: 0.2rem;
  }
  .tracker-steps span {
    width: 1.6rem;
    height: 0.35rem;
    border-radius: 999px;
    background: #e3e5ee;
  }
  .tracker-steps span[data-state='done'] {
    background: #2fbf71;
  }
  .tracker-steps span[data-state='current'] {
    background: #4b3cf0;
  }
  .tracker-steps span[data-state='problem'] {
    background: #e8a33d;
  }
`;

const actionCls = css`
  flex: 0 0 auto;
  min-height: 3.2rem;
  padding: 0 1.1rem;
  border: 1.5px solid #c9c3f7;
  border-radius: 999px;
  background: #fff;
  color: #4b3cf0;
  font: inherit;
  font-size: 1.2rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
`;
