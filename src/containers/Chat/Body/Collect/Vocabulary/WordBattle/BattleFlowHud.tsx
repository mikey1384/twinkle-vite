import React from 'react';
import { css, cx } from '@emotion/css';
import {
  BattleFlowMeter,
  HuntStreakTier,
  HuntStreakView,
  EXAM_LABELS,
  huntStreakMeta,
  momentumBadgeText,
  WEAKNESS_SHORT_LABELS
} from './battleFlow';

const PIXEL_FONT = "'Press Start 2P', monospace";

export type FlowStamp =
  | { kind: 'guard_break'; title: string; sub: string }
  | { kind: 'counter_break'; title: string; sub: string }
  | { kind: 'overdrive'; title: string; sub: string }
  | { kind: 'parry'; title: string; sub: string }
  | { kind: 'desperation'; title: string; sub: string };

// Compact 3-pip Momentum flame row inside the existing YOU panel (0 extra
// height outside the battle scene).
export function MomentumMeter({
  flow,
  paused = false
}: {
  flow?: BattleFlowMeter | null;
  paused?: boolean;
}) {
  if (!flow) return null;
  const max = Math.max(1, flow.momentumMax || 3);
  return (
    <div
      className={cx(momentumRowCls, flow.fever && momentumFeverCls, paused && pausedAnimCls)}
      aria-label={`Momentum ${flow.momentum} of ${max}${flow.fever ? ', Overdrive ready' : ''}`}
      data-testid="battle-momentum"
    >
      <span className={momentumIconCls} aria-hidden="true">
        {flow.fever ? '🔥' : flow.momentum >= 2 ? '⚡' : '✦'}
      </span>
      <div className={momentumPipsCls}>
        {Array.from({ length: max }, (_, i) => (
          <span
            key={i}
            className={cx(
              momentumPipCls,
              i < flow.momentum && (flow.fever ? momentumPipFeverCls : momentumPipOnCls)
            )}
          />
        ))}
      </div>
      <span className={cx(momentumTagCls, flow.fever && momentumTagFeverCls)}>
        <span className={desktopOnlyTextCls}>{momentumBadgeText(flow)}</span>
        <span className={mobileOnlyTextCls}>×{flow.momentumMultiplier}</span>
      </span>
    </div>
  );
}

// Compact Guard shield pips & Weakness indicator inside the existing Monster
// plate (Lv4-5 monsters only).
export function BossGuardMeter({
  flow,
  paused = false
}: {
  flow?: BattleFlowMeter | null;
  paused?: boolean;
}) {
  if (!flow || flow.guardMax <= 0) return null;
  if (flow.staggered) {
    return (
      <div
        className={cx(staggerPillCls, paused && pausedAnimCls)}
        data-testid="battle-guard-staggered"
      >
        ⚡ BREAK! 1.5× DMG
      </div>
    );
  }
  if (flow.guard <= 0) {
    return (
      <div className={guardBrokenTagCls} data-testid="battle-guard-broken">
        GUARD BROKEN
      </div>
    );
  }
  const weakLabel = flow.weakType ? WEAKNESS_SHORT_LABELS[flow.weakType] : null;
  return (
    <div
      className={guardRowCls}
      aria-label={`Boss guard ${flow.guard} of ${flow.guardMax}${weakLabel ? `, weak to ${weakLabel}` : ''}`}
      data-testid="battle-guard"
    >
      <div className={guardPipsCls}>
        {Array.from({ length: flow.guardMax }, (_, i) => (
          <span
            key={i}
            className={cx(guardPipCls, i >= flow.guard && guardPipCrackedCls)}
            aria-hidden="true"
          />
        ))}
      </div>
      {weakLabel && <span className={weakTagCls}>WEAK: {weakLabel}</span>}
    </div>
  );
}

// Compact Boss Telegraph alert inside the scene's top-center flag slot (replaces
// the plain turn flag during telegraphed Boss strikes -> zero layout shift!).
export function TelegraphBanner({
  moveName,
  exam,
  paused = false
}: {
  moveName: string;
  exam?: 'toefl' | 'sat';
  paused?: boolean;
}) {
  return (
    <div
      className={cx(telegraphBannerCls, paused && pausedAnimCls)}
      role="status"
      data-testid="battle-telegraph"
    >
      <span className={telegraphHeadCls}>⚠ {exam ? `${EXAM_LABELS[exam]}!` : `CHARGING ${moveName.toUpperCase()}!`}</span>
      <span className={telegraphSubCls}>{exam ? 'RIGHT ANSWER > BIG COUNTER' : 'CLEAN ANSWER > COUNTER BREAK'}</span>
    </div>
  );
}

// The same warning while a last word is on screen: what a miss will do.
export function DesperationBanner({ paused = false }: { paused?: boolean }) {
  return (
    <div className={cx(telegraphBannerCls, desperationBannerCls, paused && pausedAnimCls)} data-testid="battle-desperation-charge">
      <span className={telegraphHeadCls}>⚠ DESPERATION ATTACK CHARGING!</span>
      <span className={telegraphSubCls}>RIGHT ANSWER STOPS IT</span>
    </div>
  );
}

// Compact Hunt Streak aura badge tucked cleanly at bottom-left of the scene.
export function HuntStreakBadge({
  streak,
  escalated = false,
  dimmed = false,
  paused = false
}: {
  streak?: HuntStreakView | null;
  escalated?: boolean;
  dimmed?: boolean;
  paused?: boolean;
}) {
  const meta = huntStreakMeta(streak);
  if (!meta) return null;
  return (
    <div
      className={cx(
        streakBadgeCls,
        streakTierCls[meta.tier],
        escalated && streakPulseCls,
        dimmed && streakDimmedCls,
        paused && pausedAnimCls
      )}
      data-testid="battle-hunt-streak"
      aria-label={meta.label}
    >
      <span aria-hidden="true">{meta.icon}</span>
      <span className={cx(streakTruncateCls, desktopOnlyTextCls)}>{meta.label}</span>
      <span className={cx(streakTruncateCls, mobileOnlyTextCls)}>{meta.shortLabel}</span>
    </div>
  );
}

// Dramatic arcade impact stamp for Weakness Break / Counter Break / Overdrive.
export function FlowImpactStamp({ stamp }: { stamp: FlowStamp }) {
  return (
    <div
      className={cx(
        impactStampCls,
        stamp.kind === 'guard_break' && impactBreakCls,
        (stamp.kind === 'counter_break' || stamp.kind === 'parry') && impactCounterCls,
        stamp.kind === 'overdrive' && impactOverdriveCls,
        stamp.kind === 'desperation' && impactDesperationCls
      )}
      data-testid={`battle-stamp-${stamp.kind}`}
    >
      {stamp.title}
      <span className={impactSubCls}>{stamp.sub}</span>
    </div>
  );
}

// Subtle scene-frame atmospheric escalation for active Hunt Streaks.
export function streakSceneClass(tier?: HuntStreakTier | null): string {
  switch (tier) {
    case 'mythic':
      return sceneMythicCls;
    case 'fortune':
      return sceneFortuneCls;
    case 'warm':
      return sceneWarmCls;
    default:
      return '';
  }
}

export const panelFeverCls = css`
  border-color: #ffd34d !important;
  box-shadow: 0 0 12px rgba(255, 173, 46, 0.55);
`;

export const commandTelegraphCls = css`
  border-color: #ff5478 !important;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 0 3px #4a1626, 0 0 16px rgba(255, 84, 120, 0.35);
`;

export const commandWeaknessCls = css`
  border-color: #4da6ff !important;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 0 3px #183457;
`;

export const weaknessTagChipCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  padding: 2px 5px;
  color: #bfe4ff;
  background: #173a66;
  border: 1px solid #4da6ff;
  white-space: nowrap;
`;

export const counterTagChipCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  padding: 2px 5px;
  color: #ffd7e0;
  background: #59162b;
  border: 1px solid #ff5478;
  white-space: nowrap;
`;

export const hitStopFlashCls = css`
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    background: rgba(255, 244, 194, 0.32);
    pointer-events: none;
    z-index: 5;
    animation: battle-hit-flash 0.16s steps(2) 1 forwards;
  }
  @keyframes battle-hit-flash {
    0% {
      opacity: 1;
    }
    100% {
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &::after {
      display: none;
    }
  }
`;

const pausedAnimCls = css`
  &,
  * {
    animation-play-state: paused !important;
  }
`;

const momentumRowCls = css`
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  line-height: 1;
  color: #ffb85c;
`;

const momentumFeverCls = css`
  color: #ffe46b;
  animation: fever-glow 0.8s steps(2) infinite;
  @keyframes fever-glow {
    0%,
    100% {
      color: #ffe46b;
    }
    50% {
      color: #ffffff;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const momentumIconCls = css`
  font-size: 9px;
  line-height: 1;
`;

const momentumPipsCls = css`
  display: flex;
  gap: 2px;
`;

const momentumPipCls = css`
  width: 9px;
  height: 6px;
  background: #2b2142;
  border: 1px solid #6b589c;
  transition: background-color 0.15s ease, border-color 0.15s ease;
`;

const momentumPipOnCls = css`
  background: #ff9a2e;
  border-color: #ffd37d;
`;

const momentumPipFeverCls = css`
  background: linear-gradient(180deg, #fff199 0%, #ff7a29 100%);
  border-color: #ffffff;
  box-shadow: 0 0 6px #ff9a2e;
`;

const momentumTagCls = css`
  letter-spacing: 0.5px;
  white-space: nowrap;
`;

const momentumTagFeverCls = css`
  color: #fff3b0;
`;

const guardRowCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 5px;
  margin-top: 1px;
  line-height: 1;
`;

const guardPipsCls = css`
  display: inline-flex;
  gap: 3px;
  align-items: center;
`;

const guardPipCls = css`
  width: 10px;
  height: 8px;
  background: #4da6ff;
  border: 1px solid #d6eeff;
  box-shadow: inset 0 -2px 0 #1f5ea8;
  @media (max-width: 480px) {
    width: 8px;
    height: 7px;
  }
`;

const guardPipCrackedCls = css`
  background: #2a1b34;
  border-color: #6b496e;
  box-shadow: none;
  opacity: 0.6;
`;

const weakTagCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  color: #9dd4ff;
  letter-spacing: 0.5px;
  white-space: nowrap;
`;

const staggerPillCls = css`
  margin-top: 1px;
  padding: 2px 6px;
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  line-height: 1;
  color: #0f0b1a;
  background: #67e8ff;
  border: 1px solid #ffffff;
  letter-spacing: 0.5px;
  white-space: nowrap;
  animation: stagger-pulse 0.7s steps(2) infinite;
  @keyframes stagger-pulse {
    0%,
    100% {
      background: #67e8ff;
    }
    50% {
      background: #ffffff;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const guardBrokenTagCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 6.5px;
  line-height: 1;
  color: #8f84b3;
  letter-spacing: 0.5px;
`;

const telegraphBannerCls = css`
  position: absolute;
  left: 50%;
  top: 100px;
  transform: translateX(-50%);
  z-index: 3;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 5px 10px;
  max-width: 92%;
  text-align: center;
  background: rgba(54, 11, 28, 0.94);
  border: 2px solid #ff5478;
  box-shadow: 0 0 0 2px #0f0b1a, 0 0 14px rgba(255, 84, 120, 0.55);
  animation: tele-banner-pulse 0.75s steps(2) infinite;
  @keyframes tele-banner-pulse {
    0%,
    100% {
      border-color: #ff5478;
    }
    50% {
      border-color: #ffd34d;
    }
  }
  @media (max-width: 480px) {
    top: 102px;
    padding: 4px 8px;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// Low in the scene, clear of the hearts and HP bar above it.
const desperationBannerCls = css`
  top: auto;
  bottom: 8px;
  width: max-content;
  @media (max-width: 480px) {
    top: auto;
    bottom: 5px;
  }
`;

const telegraphHeadCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8.5px;
  color: #ffd4de;
  letter-spacing: 0.5px;
  @media (max-width: 480px) {
    font-size: 7.5px;
  }
`;

const telegraphSubCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  color: #ffd34d;
  letter-spacing: 0.5px;
  @media (max-width: 480px) {
    font-size: 6.5px;
  }
`;

const streakBadgeCls = css`
  position: absolute;
  left: 8px;
  bottom: 8px;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 7px;
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  line-height: 1;
  letter-spacing: 0.5px;
  background: rgba(15, 11, 26, 0.88);
  border: 2px solid #7d6fa8;
  color: #e9e2ff;
  pointer-events: none;
  max-width: calc(50% - 14px);
  transition: opacity 0.15s ease;
  @media (max-width: 480px) {
    padding: 3px 6px;
    font-size: 6.5px;
  }
`;

const streakDimmedCls = css`
  opacity: 0.12;
`;

const streakTruncateCls = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const desktopOnlyTextCls = css`
  @media (max-width: 480px) {
    display: none;
  }
`;

const mobileOnlyTextCls = css`
  display: none;
  @media (max-width: 480px) {
    display: inline;
  }
`;

const streakTierCls: Record<Exclude<HuntStreakTier, 'none'>, string> = {
  spark: css`
    border-color: #a99fc4;
    color: #f3efff;
  `,
  warm: css`
    border-color: #ff9a2e;
    color: #ffd799;
    box-shadow: 0 0 10px rgba(255, 154, 46, 0.35);
  `,
  fortune: css`
    border-color: #46e0b8;
    color: #baffed;
    box-shadow: 0 0 12px rgba(70, 224, 184, 0.4);
  `,
  mythic: css`
    border-color: #ffd34d;
    color: #fff2a6;
    background: rgba(42, 26, 8, 0.92);
    box-shadow: 0 0 14px rgba(255, 211, 77, 0.6);
  `
};

const streakPulseCls = css`
  animation: streak-pop 0.55s steps(3) 2;
  @keyframes streak-pop {
    0%,
    100% {
      transform: scale(1);
    }
    50% {
      transform: scale(1.1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const sceneWarmCls = css`
  border-color: #ffb85c !important;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 24px rgba(255, 154, 46, 0.22) !important;
`;

const sceneFortuneCls = css`
  border-color: #46e0b8 !important;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 28px rgba(70, 224, 184, 0.25) !important;
`;

const sceneMythicCls = css`
  border-color: #ffd34d !important;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 34px rgba(255, 211, 77, 0.3) !important;
`;

const impactStampCls = css`
  position: absolute;
  left: 50%;
  bottom: 18%;
  z-index: 4;
  font-family: ${PIXEL_FONT};
  font-size: 18px;
  line-height: 1.1;
  text-align: center;
  padding: 8px 12px 7px;
  background: #0f0b1a;
  border: 3px solid #ffffff;
  box-shadow: 0 0 0 3px #0f0b1a, 5px 5px 0 3px rgba(15, 11, 26, 0.65);
  white-space: nowrap;
  pointer-events: none;
  animation: flow-stamp-in 0.34s steps(3) 1 both;
  @keyframes flow-stamp-in {
    0% {
      transform: translateX(-50%) scale(2.2) rotate(-6deg);
      opacity: 0;
    }
    60% {
      transform: translateX(-50%) scale(0.94) rotate(-2deg);
      opacity: 1;
    }
    100% {
      transform: translateX(-50%) scale(1) rotate(-3deg);
      opacity: 1;
    }
  }
  @media (max-width: 480px) {
    bottom: 12%;
    font-size: 12px;
    padding: 6px 9px 5px;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transform: translateX(-50%) rotate(-3deg);
  }
`;

const impactDesperationCls = css`
  color: #ffffff;
  background: #a3122f;
  border-color: #ffd34d;
`;

const impactBreakCls = css`
  color: #67e8ff;
  border-color: #67e8ff;
`;

const impactCounterCls = css`
  color: #ff9ab2;
  border-color: #ff5478;
`;

const impactOverdriveCls = css`
  color: #ffd34d;
  border-color: #ff9a2e;
`;

const impactSubCls = css`
  display: block;
  margin-top: 6px;
  font-size: 7px;
  letter-spacing: 1px;
  color: #ffffff;
`;
