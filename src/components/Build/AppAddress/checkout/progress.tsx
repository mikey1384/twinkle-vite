import React, { useEffect, useState } from 'react';
import { css, keyframes } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY,
  BUILD_WORKSPACE_COMPACT_MEDIA_QUERY
} from '~/containers/Build/Editor/constants';
import type { AddressText } from '../text';
import { refreshDomainProgress } from '../useDomainProgress';
import { progressFraction, type DomainProgressView, type ProgressStepKey } from './model';
import { formatResendCountdown, resendStore } from './resendStore';
import { T, CheckIcon, StarMark } from './ui';
import type { HeaderMenuItem } from '~/components/Build/HeaderChip';

// The purchase progress tracker's pieces outside the checkout's dark stage:
// the chip's label with its bar, the step track, the Name.com confirmation
// nudge with Resend, and the Build header's notice. All read the shared
// progress record (../useDomainProgress).

export function stepLabel(t: AddressText, key: ProgressStepKey, state: string, included = false) {
  if (key === 'paid') return included ? t.stepIncluded : t.stepPaid;
  if (key === 'registered') return t.stepRegistered;
  if (key === 'secure') return state === 'current' ? t.stepSecuring : t.stepSecure;
  if (key === 'live') return t.stepLive;
  return t.stepEmail;
}

// a purchase still needs the member's eye (or ours)
export function progressShowing(progress: DomainProgressView | null): progress is DomainProgressView {
  return Boolean(
    progress && ['guardian_check', 'parent_emailed', 'setting_up', 'one_step_left', 'paused_verification', 'support'].includes(progress.stage)
  );
}

function parentStage(progress: DomainProgressView | null) {
  return progress?.stage === 'guardian_check' || progress?.stage === 'parent_emailed';
}

// The address chip while a purchase is under way: "Setting up…" with a bar,
// then "1 step left" once only the email confirmation is left.
export function ChipProgressLabel({ t, progress }: { t: AddressText; progress: DomainProgressView }) {
  const label =
    progress.stage === 'guardian_check'
      ? t.chipGuardianCheck
      : progress.stage === 'parent_emailed'
        ? t.chipParentEmailed
        : progress.stage === 'paused_verification'
          ? t.chipPaused
          : progress.stage === 'one_step_left'
          ? t.chipOneStep
          : progress.stage === 'support'
            ? t.chipOnIt
            : t.chipSettingUp;
  const percent = Math.round(progressFraction(progress) * 100);
  return (
    <span className={chipLabelClass}>
      <span>{label}</span>
      {progress.stage === 'setting_up' ? (
        <span className={chipBarClass} role="progressbar" aria-label={t.progressLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <span style={{ width: `${Math.max(8, percent)}%` }} />
        </span>
      ) : progress.stage === 'one_step_left' || progress.stage === 'parent_emailed' ? (
        <span className={chipDotClass} aria-hidden="true" />
      ) : null}
    </span>
  );
}

// Paid → Registered → Secure connection → Live → Email confirmed, small.
export function ProgressTrack({ t, progress }: { t: AddressText; progress: DomainProgressView }) {
  return (
    <ol className={trackClass} aria-label={t.progressLabel}>
      {progress.steps.map((step) => (
        <li key={step.key} data-state={step.state} aria-current={step.state === 'current' ? 'step' : undefined}>
          <span className={trackDotClass} aria-hidden="true">
            {step.state === 'done' ? <CheckIcon size={11} color="#fff" /> : step.state === 'current' ? <StarMark size={10} /> : step.state === 'problem' ? '!' : null}
          </span>
          <span>{stepLabel(t, step.key, step.state, progress.included)}</span>
        </li>
      ))}
    </ol>
  );
}

// Resend Name.com's confirmation email (one per 15 minutes per record).
// Shared across the chip menu, Build header notice, and Live order screen.
// "Send the email again" to the parent (Mikey 11-29), while a kid's request
// waits for them. The server sets the pace (resendAvailableAt: 2 minutes
// apart, 5 a day); this counts down to it.
function useParentResend(t: AddressText, buildId: number, progress: DomainProgressView | null) {
  const resendParentEmail = useAppContext((v) => v.requestHelpers.resendParentEmail);
  const orderId = progress?.stage === 'parent_emailed' ? progress.orderId : 0;
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'wait' | 'failed'>('idle');
  const [availableAt, setAvailableAt] = useState(0);
  const [, setTick] = useState(0);
  const serverAvailableAt = Number(progress?.resendAvailableAt || 0) * 1000;
  const until = Math.max(availableAt, serverAvailableAt);
  useEffect(() => {
    setStatus('idle');
    setAvailableAt(0);
  }, [orderId]);
  useEffect(() => {
    if (!until || until <= Date.now()) return;
    const timer = window.setInterval(() => {
      setTick((value) => value + 1);
      if (Date.now() >= until) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [until]);
  const remaining = until - Date.now();
  const countdown = remaining > 0 ? formatResendCountdown(remaining) : '';
  return {
    pending: null,
    state: status,
    canResend: Boolean(orderId) && status !== 'sending' && !countdown,
    countdown,
    label: status === 'sending' ? t.resending : countdown ? `${t.parentSendAgain} (${countdown})` : t.parentSendAgain,
    message: status === 'sent' ? t.parentResent : status === 'wait' ? t.resendWait : status === 'failed' ? t.resendFailed : '',
    nudge: '',
    resend: async () => {
      if (!orderId || status === 'sending') return;
      setStatus('sending');
      try {
        const data = await resendParentEmail({ buildId, orderId });
        if (data?.resendAvailableAt) setAvailableAt(Number(data.resendAvailableAt) * 1000);
        setStatus('sent');
        refreshDomainProgress(buildId);
      } catch (error: any) {
        if (error?.resendAvailableAt) setAvailableAt(Number(error.resendAvailableAt) * 1000);
        setStatus(error?.status === 429 ? 'wait' : 'failed');
      }
    }
  };
}

export function useResendVerification(t: AddressText, buildId: number, progress: DomainProgressView | null) {
  const parentResend = useParentResend(t, buildId, progress);
  const resendDomainVerification = useAppContext((v) => v.requestHelpers.resendDomainVerification);
  const rawUserId = useKeyContext((v) => v.myState.userId);
  const userId = Number(rawUserId || 0);
  const orderId = progress?.orderId || 0;
  const [, setTick] = useState(0);

  useEffect(() => {
    resendStore.syncUser(userId || null);
  }, [userId]);

  useEffect(() => {
    if (!userId || !buildId || !orderId) return;
    return resendStore.subscribe(userId, buildId, orderId, () => setTick((value) => value + 1));
  }, [userId, buildId, orderId]);

  const snapshot = resendStore.getSnapshot(userId, buildId, progress);
  const cooldownUntil = snapshot.cooldownUntil;

  useEffect(() => {
    if (!cooldownUntil || cooldownUntil <= Date.now()) return;
    const timer = window.setInterval(() => {
      if (Date.now() >= cooldownUntil) {
        resendStore.clearExpired(userId, buildId, orderId);
        window.clearInterval(timer);
      }
      setTick((value) => value + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownUntil, userId, buildId, orderId]);

  const countdown =
    snapshot.cooldownRemainingMs > 0 ? formatResendCountdown(snapshot.cooldownRemainingMs) : '';
  const porkbun = Boolean(
    progress?.facts?.registrar === 'porkbun' ||
    (snapshot.pending && 'registrar' in snapshot.pending && snapshot.pending.registrar === 'porkbun')
  );
  const parentClicks = Boolean(
    progress?.facts?.verifyParty === 'parent' ||
    (snapshot.pending && 'verifyParty' in snapshot.pending && snapshot.pending.verifyParty === 'parent')
  );
  const resendWord = porkbun ? t.resendPorkbun : t.resend;
  const label =
    snapshot.status === 'sending'
      ? t.resending
      : countdown
        ? `${resendWord} (${countdown})`
        : resendWord;

  if (progress?.stage === 'parent_emailed') return parentResend;
  const daysLeft = snapshot.pending && typeof snapshot.pending.daysLeft === 'number' ? snapshot.pending.daysLeft : 0;
  return {
    pending: snapshot.pending,
    state: snapshot.status,
    canResend: snapshot.canResend,
    countdown,
    label,
    message:
      snapshot.status === 'sent'
        ? porkbun
          ? t.resentPorkbun
          : t.resent
        : snapshot.status === 'wait'
          ? t.resendWait
          : snapshot.status === 'failed'
            ? t.resendFailed
            : '',
    nudge: snapshot.pending
      ? porkbun
        ? daysLeft > 0
          ? t.verifyNudgePorkbun(daysLeft, parentClicks)
          : t.verifyNudgePorkbunToday(parentClicks)
        : daysLeft > 0
          ? t.verifyNudge(daysLeft)
          : t.verifyNudgeToday
      : '',
    resend: () =>
      resendStore.trigger(userId, buildId, progress, resendDomainVerification, refreshDomainProgress)
  };
}

// The address menu's first rows while a purchase is under way: where it is,
// then Resend (1 step left) or See progress.
export function progressMenuItems(
  t: AddressText,
  progress: DomainProgressView,
  resend: ReturnType<typeof useResendVerification>,
  onSeeProgress: () => void
): HeaderMenuItem[] {
  const current = progress.steps.find((one) => one.state === 'current' || one.state === 'problem');
  const oneStep = progress.stage === 'one_step_left';
  const support = progress.stage === 'support';
  if (progress.stage === 'paused_verification') {
    const parentClicks = Boolean(
      progress.facts?.verifyParty === 'parent' ||
      (progress.verification && 'verifyParty' in progress.verification && progress.verification.verifyParty === 'parent')
    );
    return [
      {
        label: (
          <span className={menuStatusClass}>
            <strong>{t.pausedTitle}</strong>
            <small>{t.pausedBody(parentClicks)}</small>
          </span>
        )
      },
      {
        label: <span>{t.showMe} ›</span>,
        style: { color: '#4b3cf0', fontWeight: 800 },
        onClick: onSeeProgress
      }
    ];
  }
  if (parentStage(progress)) {
    const emailed = progress.stage === 'parent_emailed';
    return [
      {
        label: (
          <span className={menuStatusClass}>
            <strong>{emailed ? t.parentEmailedTitle : t.guardianCheckTitle}</strong>
            <small>{emailed ? t.parentEmailedBody(progress.parentEmail || '') : t.guardianCheckBody}</small>
            {resend.message ? <small role="status">{resend.message}</small> : null}
          </span>
        )
      },
      ...(emailed
        ? [
            {
              label: <span>{resend.label}</span>,
              disabled: !resend.canResend,
              keepOpen: true,
              style: { color: '#4b3cf0', fontWeight: 800 },
              onClick: () => void resend.resend()
            }
          ]
        : [])
    ];
  }
  return [
    {
      label: (
        <span className={menuStatusClass}>
          <strong>{oneStep ? t.oneStepTitle : support ? t.chipOnIt : t.settingUpTitle(progress.domain)}</strong>
          <small>{oneStep ? resend.nudge : support ? (progress.included ? t.includedSupportBody : t.onItBody) : current ? stepLabel(t, current.key, current.state, progress.included) : ''}</small>
          {resend.message ? <small role="status">{resend.message}</small> : null}
        </span>
      )
    },
    {
      label: <span>{oneStep ? `${t.showMe} ›` : t.seeProgress}</span>,
      style: { color: '#4b3cf0', fontWeight: 800 },
      onClick: onSeeProgress
    }
  ];
}

// "Check your email from Name.com and click Verify. N days left…" + Resend.
export function VerifyNudge({ t, buildId, progress, compact = false }: { t: AddressText; buildId: number; progress: DomainProgressView; compact?: boolean }) {
  const resend = useResendVerification(t, buildId, progress);
  if (!resend.pending) return null;
  return (
    <div className={nudgeClass} data-compact={compact || undefined}>
      <p>{resend.nudge}</p>
      <div className={nudgeRowClass}>
        <button type="button" className={resendClass} disabled={!resend.canResend} onClick={() => void resend.resend()}>
          {resend.label}
        </button>
        <span role="status" className={nudgeStatusClass}>
          {resend.message}
        </span>
      </div>
    </div>
  );
}

const DISMISS_KEY_PREFIX = 'twinkle:domain-notice-dismissed:';

function readDismissed(orderId: number): boolean {
  if (!orderId) return false;
  try {
    return window.sessionStorage.getItem(`${DISMISS_KEY_PREFIX}${orderId}`) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(orderId: number) {
  if (!orderId) return;
  try {
    window.sessionStorage.setItem(`${DISMISS_KEY_PREFIX}${orderId}`, '1');
  } catch {
    // ignore storage failures
  }
}

// The Build editor header's sleek single-row notice (<= 40px) while THIS app's
// domain purchase is under way. Never shows 5-step pills or bleeds across apps;
// "Show me ›" opens the full reassuring status page.
export function ProgressNotice({
  t,
  buildId,
  progress,
  onOpen
}: {
  t: AddressText;
  buildId: number;
  progress: DomainProgressView;
  onOpen: () => void;
}) {
  const [dismissed, setDismissed] = useState(() => readDismissed(progress.orderId));
  useEffect(() => {
    setDismissed(readDismissed(progress.orderId));
  }, [buildId, progress.orderId]);

  const oneStep = progress.stage === 'one_step_left';
  const paused = progress.stage === 'paused_verification';
  const support = progress.stage === 'support';
  const emailed = progress.stage === 'parent_emailed';
  const checking = progress.stage === 'guardian_check';
  const isPorkbun = Boolean(
    progress.facts?.registrar === 'porkbun' ||
    (progress.verification && 'registrar' in progress.verification && progress.verification.registrar === 'porkbun')
  );
  const parentClicks = Boolean(
    progress.facts?.verifyParty === 'parent' ||
    (progress.verification && 'verifyParty' in progress.verification && progress.verification.verifyParty === 'parent')
  );
  const daysLeft =
    progress.verification && 'daysLeft' in progress.verification && typeof progress.verification.daysLeft === 'number'
      ? progress.verification.daysLeft
      : typeof progress.facts?.daysLeft === 'number'
        ? progress.facts.daysLeft
        : 0;
  // Dismissible while > 3 days remain; urgent (<= 3d) or paused stays visible.
  const canDismiss = oneStep && daysLeft > 3;
  if (canDismiss && dismissed) return null;

  const fullText = paused
    ? t.barPausedPorkbun(progress.domain, parentClicks)
    : oneStep
      ? isPorkbun
        ? t.barOneStepPorkbun(progress.domain, daysLeft, parentClicks)
        : t.barOneStepNamecom(progress.domain, daysLeft, parentClicks)
      : emailed
        ? `${progress.domain} · ${t.parentEmailedTitle}`
        : checking
          ? `${progress.domain} · ${t.guardianCheckTitle}`
          : support
            ? t.supportTitle(progress.domain)
            : t.settingUpNotice(progress.domain);

  const compactText = paused
    ? `${progress.domain} · ${t.chipPaused}`
    : oneStep
      ? `${progress.domain} · ${t.chipOneStep}`
      : emailed
        ? `${progress.domain} · ${t.chipParentEmailed}`
        : checking
          ? `${progress.domain} · ${t.chipGuardianCheck}`
          : support
            ? `${progress.domain} · ${t.chipOnIt}`
            : `${progress.domain} · ${t.chipSettingUp}`;

  return (
    <section className={noticeClass} data-stage={progress.stage} aria-label={t.progressLabel}>
      <span className={noticeDotClass} data-stage={progress.stage} aria-hidden="true" />
      <span className={noticeFullTextClass}>{fullText}</span>
      <span className={noticeCompactTextClass}>{compactText}</span>
      <div className={noticeActionsClass}>
        <button type="button" className={linkButtonClass} onClick={onOpen}>
          {t.showMe} ›
        </button>
        {canDismiss ? (
          <button
            type="button"
            className={dismissButtonClass}
            aria-label={t.dismissNotice}
            title={t.dismissNotice}
            onClick={() => {
              writeDismissed(progress.orderId);
              setDismissed(true);
            }}
          >
            ×
          </button>
        ) : null}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- styles

const pulse = keyframes`
  0%, 100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(91, 75, 255, 0.35); }
  50% { transform: scale(1.08); box-shadow: 0 0 0 5px rgba(91, 75, 255, 0); }
`;
const shimmer = keyframes`
  from { background-position: 0 0; }
  to { background-position: 24px 0; }
`;

const menuStatusClass = css`
  display: grid;
  gap: 0.3rem;
  min-width: 0;
  max-width: 26rem;
  white-space: normal;
  overflow-wrap: anywhere;
  line-height: 1.4;
  strong {
    overflow-wrap: anywhere;
  }
  small {
    color: #5d5d6e;
    font-size: 1.15rem;
    overflow-wrap: anywhere;
  }
`;
const chipLabelClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
`;
const chipBarClass = css`
  position: relative;
  display: inline-block;
  width: 3.6rem;
  height: 0.5rem;
  border-radius: 999px;
  background: rgba(29, 78, 216, 0.18);
  overflow: hidden;
  > span {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: repeating-linear-gradient(90deg, #2f7be0 0 12px, #5b9bf0 12px 24px);
    animation: ${shimmer} 0.9s linear infinite;
    transition: width 0.6s ${T.ease};
  }
  @media (prefers-reduced-motion: reduce) {
    > span {
      animation: none;
    }
  }
`;
const chipDotClass = css`
  width: 0.7rem;
  height: 0.7rem;
  border-radius: 50%;
  background: #f59e0b;
  animation: ${pulse} 1.8s ease-in-out infinite;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const trackClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.1rem;
  li {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.25rem;
    font-weight: 700;
    color: ${T.muted};
  }
  li[data-state='done'] {
    color: ${T.green};
  }
  li[data-state='current'] {
    color: ${T.violet};
  }
  li[data-state='problem'] {
    color: #b45309;
  }
`;
const trackDotClass = css`
  flex: none;
  width: 1.8rem;
  height: 1.8rem;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 1.1rem;
  font-weight: 800;
  border: 2px solid ${T.field};
  background: #fff;
  color: #fff;
  [data-state='done'] > & {
    border-color: ${T.green};
    background: ${T.green};
  }
  [data-state='current'] > & {
    border-color: ${T.violet};
    background: ${T.violet};
    color: #fff3c4;
    animation: ${pulse} 1.6s ease-in-out infinite;
  }
  [data-state='problem'] > & {
    border-color: #f59e0b;
    background: #f59e0b;
  }
  @media (prefers-reduced-motion: reduce) {
    [data-state='current'] > & {
      animation: none;
    }
  }
`;

const nudgeClass = css`
  display: grid;
  gap: 0.6rem;
  padding: 1rem 1.2rem;
  border-radius: 12px;
  background: ${T.warmTint};
  border: 1px solid #f3d9a4;
  color: ${T.ink};
  p {
    margin: 0;
    font-size: 1.35rem;
    line-height: 1.5;
  }
  &[data-compact] {
    padding: 0.8rem 1rem;
    p {
      font-size: 1.25rem;
    }
  }
`;
const nudgeRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 1rem;
`;
const resendClass = css`
  min-height: 3.2rem;
  padding: 0 1.4rem;
  border-radius: 999px;
  border: 2px solid ${T.blue};
  background: #fff;
  color: ${T.blueDeep};
  font: inherit;
  font-size: 1.25rem;
  font-weight: 800;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
  &:not(:disabled):hover {
    background: ${T.blueTint};
  }
`;
const nudgeStatusClass = css`
  font-size: 1.2rem;
  color: ${T.muted};
  &:empty {
    display: none;
  }
`;

const noticeClass = css`
  grid-column: 1 / -1;
  flex: 0 0 100%;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 0.7rem;
  min-height: 3.4rem;
  max-height: 4rem;
  padding: 0.45rem 1rem;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  border-radius: 10px;
  color: #1e3a8a;
  font-size: 1.25rem;
  line-height: 1.3;
  &[data-stage='one_step_left'],
  &[data-stage='paused_verification'] {
    border-color: #f3d9a4;
    background: #fffaf0;
    color: ${T.ink};
  }
  &[data-stage='support'] {
    border-color: #fde68a;
    background: #fffbeb;
    color: ${T.ink};
  }
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    gap: 0.55rem;
    min-height: 3rem;
    padding: 0.35rem 0.75rem;
    font-size: 1.15rem;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    min-height: 2.6rem;
    padding: 0.25rem 0.65rem;
    font-size: 1.1rem;
  }
`;
const noticeDotClass = css`
  flex: none;
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 50%;
  background: #2f7be0;
  &[data-stage='one_step_left'],
  &[data-stage='paused_verification'],
  &[data-stage='support'] {
    background: #f59e0b;
  }
`;
const noticeFullTextClass = css`
  flex: 1 1 auto;
  min-width: 0;
  font-weight: 650;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: none;
  }
`;
const noticeCompactTextClass = css`
  display: none;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: block;
    flex: 1 1 auto;
    min-width: 0;
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;
const noticeActionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  flex: none;
`;
const linkButtonClass = css`
  border: 0;
  background: none;
  padding: 0.2rem 0.2rem;
  color: ${T.blueDeep};
  font: inherit;
  font-size: 1.2rem;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  [data-stage='one_step_left'] &,
  [data-stage='paused_verification'] &,
  [data-stage='support'] & {
    color: #92400e;
  }
  &:hover {
    text-decoration: underline;
    text-underline-offset: 2px;
  }
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    font-size: 1.15rem;
  }
`;
const dismissButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2.2rem;
  height: 2.2rem;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: ${T.muted};
  font-size: 1.6rem;
  line-height: 1;
  cursor: pointer;
  &:hover {
    background: rgba(20, 21, 28, 0.08);
    color: ${T.ink};
  }
`;
