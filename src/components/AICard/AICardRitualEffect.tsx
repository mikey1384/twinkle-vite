import React, { useEffect, useMemo, useRef } from 'react';
import { css, keyframes } from '@emotion/css';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import {
  getAICardRitualConfig,
  prefersReducedMotion,
  type AICardRitualPayload
} from './collectorTheme';

interface EmberParticle {
  id: number;
  leftPct: number;
  startBottomPct: number;
  driftX: number;
  riseY: number;
  size: number;
  delayMs: number;
  durationMs: number;
  isAsh: boolean;
  rotateDeg: number;
}

interface CrystalShard {
  id: number;
  angleDeg: number;
  startRadiusPx: number;
  size: number;
  delayMs: number;
  durationMs: number;
  spinDeg: number;
}

// Deterministic pseudo-random particle sets so SSR/tests/re-renders stay stable.
const BURN_PARTICLES: EmberParticle[] = Array.from({ length: 26 }, (_, i) => {
  const seed = (i * 37 + 13) % 100;
  const seed2 = (i * 53 + 29) % 100;
  const isAsh = i % 5 === 0;
  const size = isAsh ? 5 + (i % 4) : 4.5 + (i % 5) * 1.5;
  return {
    id: i,
    leftPct: 6 + ((i * 19 + 7) % 88),
    startBottomPct: 4 + (seed % 46),
    driftX: ((seed2 - 50) / 50) * 62,
    riseY: 85 + (seed % 105),
    size,
    delayMs: (i % 9) * 85 + Math.floor(i / 9) * 110,
    durationMs: 820 + (seed % 480),
    isAsh,
    rotateDeg: (seed2 - 50) * 6
  };
});

const DISTILL_SHARDS: CrystalShard[] = Array.from({ length: 24 }, (_, i) => {
  const angleDeg = i * (360 / 24) + (i % 2 === 0 ? 4 : -4);
  const startRadiusPx = 94 + (i % 4) * 20;
  return {
    id: i,
    angleDeg,
    startRadiusPx,
    size: 6.5 + (i % 4) * 2.2,
    delayMs: (i % 8) * 65,
    durationMs: 860 + (i % 3) * 140,
    spinDeg: i % 2 === 0 ? 150 : -150
  };
});

let ritualAudioMuted = false;

export function isRitualAudioMuted(): boolean {
  return ritualAudioMuted;
}

export function setRitualAudioMuted(muted: boolean) {
  ritualAudioMuted = !!muted;
}

export function playAICardRitualSound(
  ritual: AICardRitualPayload
): () => void {
  if (ritualAudioMuted || typeof window === 'undefined') {
    return () => {};
  }
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return () => {};

  let ctx: AudioContext | null = null;
  let closed = false;
  const timers: Array<ReturnType<typeof setTimeout>> = [];

  try {
    ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.22, now);
    master.connect(ctx.destination);

    if (ritual.kind === 'burn') {
      // Warm filtered noise crackle + low ember whoosh + bright XP pop
      const sampleRate = ctx.sampleRate;
      const noiseDuration = 1.65;
      const buffer = ctx.createBuffer(
        1,
        Math.floor(sampleRate * noiseDuration),
        sampleRate
      );
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const crackleGate = Math.random() > 0.965 ? 1.8 : 0.42;
        data[i] = (Math.random() * 2 - 1) * crackleGate;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(420, now);
      bandpass.frequency.exponentialRampToValueAtTime(1450, now + 0.65);
      bandpass.frequency.exponentialRampToValueAtTime(280, now + 1.55);
      bandpass.Q.setValueAtTime(1.1, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.85, now + 0.14);
      noiseGain.gain.exponentialRampToValueAtTime(0.4, now + 1.0);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.62);

      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(master);
      noise.start(now);
      noise.stop(now + noiseDuration);

      // Warm sub-ember whoosh
      const whoosh = ctx.createOscillator();
      whoosh.type = 'sawtooth';
      whoosh.frequency.setValueAtTime(115, now);
      whoosh.frequency.exponentialRampToValueAtTime(52, now + 1.1);
      const whooshFilter = ctx.createBiquadFilter();
      whooshFilter.type = 'lowpass';
      whooshFilter.frequency.setValueAtTime(320, now);
      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.001, now);
      whooshGain.gain.linearRampToValueAtTime(0.32, now + 0.16);
      whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
      whoosh.connect(whooshFilter);
      whooshFilter.connect(whooshGain);
      whooshGain.connect(master);
      whoosh.start(now);
      whoosh.stop(now + 1.25);

      // Crisp warm XP burst two-note chime
      const xpNotes = [587.33, 880];
      xpNotes.forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        const start = now + 0.92 + idx * 0.09;
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.35, start + 0.025);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.6);
      });
    } else {
      // Crystalline harmonic shimmer + essence-tuned chime chord
      const chordByEssence: Record<string, number[]> = {
        rare_spark: [523.25, 659.25, 783.99, 1046.5, 1318.51],
        elite_prism: [440, 554.37, 659.25, 880, 1108.73],
        solar_relic: [392.0, 587.33, 783.99, 987.77, 1567.98]
      };
      const notes =
        chordByEssence[ritual.essenceSlug] || chordByEssence.elite_prism;

      // Ascending inward harmonic shimmer sweep
      notes.slice(0, 4).forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        const start = now + idx * 0.13;
        osc.frequency.setValueAtTime(freq * 0.72, start);
        osc.frequency.exponentialRampToValueAtTime(freq, start + 0.42);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.24, start + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.92);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.96);
      });

      // Peak crystallization chime chord at ~1.18s
      notes.forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        const start = now + 1.12 + idx * 0.035;
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.26, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.95);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 1.0);
      });
    }

    const closeTimer = setTimeout(() => {
      if (!closed && ctx) {
        closed = true;
        void ctx.close().catch(() => {});
      }
    }, 2600);
    timers.push(closeTimer);
  } catch {
    if (!closed && ctx) {
      closed = true;
      void ctx.close().catch(() => {});
    }
  }

  return () => {
    timers.forEach((t) => clearTimeout(t));
    if (!closed && ctx) {
      closed = true;
      void ctx.close().catch(() => {});
    }
  };
}

const burnCardDissolveAnim = keyframes`
  0% {
    transform: translate3d(0, 0, 0) scale(1);
    filter: brightness(1) saturate(1);
    clip-path: inset(0 0 0 0 round 5% / 3.5%);
    opacity: 1;
  }
  7% {
    transform: translate3d(-3px, 1px, 0) rotate(-0.8deg) scale(1.01);
    filter: brightness(1.15) saturate(1.3);
  }
  14% {
    transform: translate3d(3px, -1px, 0) rotate(0.8deg) scale(1.015);
    filter: brightness(1.25) saturate(1.45);
  }
  22% {
    transform: translate3d(-2px, 0, 0) rotate(-0.5deg) scale(1.01);
    filter: brightness(1.35) saturate(1.6) contrast(1.12);
    clip-path: inset(0 0 6% 0 round 5% / 3.5%);
    opacity: 1;
  }
  58% {
    transform: translate3d(0, -4px, 0) scale(0.985);
    filter: brightness(1.45) sepia(0.55) saturate(2.1) contrast(1.25);
    clip-path: inset(0 0 62% 0 round 5% / 3.5%);
    opacity: 0.92;
  }
  84% {
    transform: translate3d(0, -10px, 0) scale(0.94);
    filter: brightness(0.75) sepia(0.85) saturate(1.8);
    clip-path: inset(0 0 100% 0 round 5% / 3.5%);
    opacity: 0.15;
  }
  100% {
    transform: translate3d(0, -14px, 0) scale(0.92);
    clip-path: inset(0 0 100% 0 round 5% / 3.5%);
    opacity: 0;
  }
`;

const distillCardCrystallizeAnim = keyframes`
  0% {
    transform: translate3d(0, 0, 0) scale(1) rotate(0deg);
    filter: brightness(1) saturate(1);
    opacity: 1;
  }
  20% {
    transform: translate3d(0, -10px, 0) scale(1.04) rotate(-2deg);
    filter: brightness(1.22) saturate(1.25);
    opacity: 1;
  }
  44% {
    transform: translate3d(0, -12px, 0) scale(0.52) rotate(10deg);
    filter: brightness(1.9) saturate(1.55);
    opacity: 0.92;
  }
  54% {
    transform: translate3d(0, -12px, 0) scale(0.14) rotate(22deg);
    filter: brightness(2.8);
    opacity: 0;
  }
  100% {
    transform: translate3d(0, -12px, 0) scale(0.08) rotate(28deg);
    opacity: 0;
  }
`;

const reducedFadeAnim = keyframes`
  0% { opacity: 1; }
  70% { opacity: 0.35; }
  100% { opacity: 0; }
`;

export const burnCardBodyRitualCls = css`
  animation: ${burnCardDissolveAnim} 2s cubic-bezier(0.32, 0.08, 0.24, 1)
    forwards !important;
  box-shadow:
    0 0 26px rgba(255, 90, 31, 0.9),
    0 0 54px rgba(220, 38, 38, 0.65) !important;
  @media (prefers-reduced-motion: reduce) {
    animation: ${reducedFadeAnim} 1.4s ease forwards !important;
  }
`;

export const distillCardBodyRitualCls = css`
  animation: ${distillCardCrystallizeAnim} 2.4s cubic-bezier(0.22, 1, 0.36, 1)
    forwards !important;
  @media (prefers-reduced-motion: reduce) {
    animation: ${reducedFadeAnim} 1.4s ease forwards !important;
  }
`;

export default function AICardRitualEffect({
  cardId,
  ritual,
  muted,
  playSound = true
}: {
  cardId?: number;
  ritual: AICardRitualPayload;
  muted?: boolean;
  playSound?: boolean;
}) {
  const theme = useMemo(() => getAICardRitualConfig(ritual), [ritual]);
  const soundCleanupRef = useRef<(() => void) | null>(null);
  const reducedMotion = prefersReducedMotion();

  const ritualKey =
    ritual.kind === 'distill'
      ? `${cardId ?? ''}:distill:${ritual.essenceSlug}:${ritual.quantity}`
      : `${cardId ?? ''}:burn:${String(ritual.xpAwarded)}`;

  useEffect(() => {
    if (!playSound || muted || ritualAudioMuted) return;
    soundCleanupRef.current = playAICardRitualSound(ritual);
    return () => {
      soundCleanupRef.current?.();
      soundCleanupRef.current = null;
    };
    // Play once per distinct ritual identity
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playSound, muted, ritualKey]);

  if (theme.kind === 'burn') {
    return (
      <div
        className={burnOverlayCls}
        style={
          {
            '--ritual-primary': theme.primaryColor,
            '--ritual-secondary': theme.secondaryColor,
            '--ritual-highlight': theme.highlightColor,
            '--ritual-dark': theme.coreDarkColor
          } as React.CSSProperties
        }
        data-ritual="burn"
        role="status"
        aria-live="polite"
      >
        <div className="burn-aura" />
        {!reducedMotion && (
          <>
            <div className="burn-flame-wave" />
            <div className="burn-ember-field" aria-hidden="true">
              {BURN_PARTICLES.map((p) => (
                <span
                  key={p.id}
                  className={p.isAsh ? 'burn-ash' : 'burn-ember'}
                  style={
                    {
                      left: `${p.leftPct}%`,
                      bottom: `${p.startBottomPct}%`,
                      width: `${p.size}px`,
                      height: `${p.isAsh ? p.size * 0.65 : p.size}px`,
                      '--tx': `${p.driftX}px`,
                      '--ty': `${-p.riseY}px`,
                      '--rot': `${p.rotateDeg}deg`,
                      animationDelay: `${p.delayMs}ms`,
                      animationDuration: `${p.durationMs}ms`
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </>
        )}
        <div className="burn-xp-burst">
          <div className="burn-xp-sublabel">{theme.subLabel}</div>
          <div className="burn-xp-pill">{theme.badgeLabel}</div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={distillOverlayCls}
      style={
        {
          '--ritual-primary': theme.primaryColor,
          '--ritual-secondary': theme.secondaryColor,
          '--ritual-highlight': theme.highlightColor,
          '--ritual-dark': theme.coreDarkColor
        } as React.CSSProperties
      }
      data-ritual="distill"
      data-essence={theme.essenceSlug}
      role="status"
      aria-live="polite"
    >
      <div className="distill-halo" />
      {!reducedMotion && (
        <>
          <div className="distill-ring distill-ring--outer" aria-hidden="true">
            <svg viewBox="0 0 180 180" width="100%" height="100%" fill="none">
              <circle
                cx="90"
                cy="90"
                r="78"
                stroke={theme.secondaryColor}
                strokeWidth="2"
                strokeDasharray="10 6"
              />
              <polygon
                points="90,14 156,52 156,128 90,166 24,128 24,52"
                stroke={theme.highlightColor}
                strokeOpacity="0.88"
                strokeWidth="1.6"
              />
              <polygon
                points="90,26 144,90 90,154 36,90"
                stroke={theme.primaryColor}
                strokeWidth="2"
              />
            </svg>
          </div>
          <div className="distill-ring distill-ring--inner" aria-hidden="true">
            <svg viewBox="0 0 140 140" width="100%" height="100%" fill="none">
              <circle
                cx="70"
                cy="70"
                r="54"
                stroke={theme.highlightColor}
                strokeWidth="2.2"
                strokeDasharray="4 8"
              />
              <polygon
                points="70,12 85,55 128,70 85,85 70,128 55,85 12,70 55,55"
                fill={theme.primaryColor}
                fillOpacity="0.24"
                stroke={theme.secondaryColor}
                strokeWidth="1.5"
              />
            </svg>
          </div>
          <div className="distill-shards" aria-hidden="true">
            {DISTILL_SHARDS.map((s) => {
              const rad = (s.angleDeg * Math.PI) / 180;
              const sx = Math.cos(rad) * s.startRadiusPx;
              const sy = Math.sin(rad) * s.startRadiusPx;
              return (
                <span
                  key={s.id}
                  className="distill-shard"
                  style={
                    {
                      width: `${s.size}px`,
                      height: `${s.size * 1.45}px`,
                      '--sx': `${sx.toFixed(1)}px`,
                      '--sy': `${sy.toFixed(1)}px`,
                      '--spin': `${s.spinDeg}deg`,
                      animationDelay: `${s.delayMs}ms`,
                      animationDuration: `${s.durationMs}ms`
                    } as React.CSSProperties
                  }
                />
              );
            })}
          </div>
          <div className="distill-starburst" aria-hidden="true" />
        </>
      )}
      <div className="distill-result">
        <div className="distill-essence-orb">
          <img
            src={getSatchelIconUri(theme.iconKey)}
            alt=""
            className="distill-essence-icon"
          />
        </div>
        <div className="distill-pill">{theme.badgeLabel}</div>
        <div className="distill-sublabel">{theme.subLabel}</div>
      </div>
    </div>
  );
}

const burnOverlayCls = css`
  position: absolute;
  inset: -14%;
  pointer-events: none;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;

  .burn-aura {
    position: absolute;
    inset: 8%;
    border-radius: 18px;
    background: radial-gradient(
      circle at 50% 68%,
      rgba(255, 153, 0, 0.62) 0%,
      rgba(255, 90, 31, 0.45) 36%,
      rgba(220, 38, 38, 0.25) 64%,
      transparent 82%
    );
    animation: burnAuraPulse 2s ease-out forwards;
  }

  .burn-flame-wave {
    position: absolute;
    left: 11%;
    right: 11%;
    bottom: 10%;
    height: 44%;
    border-radius: 40% 40% 14px 14px;
    background: linear-gradient(
      0deg,
      rgba(41, 22, 18, 0.92) 0%,
      rgba(220, 38, 38, 0.94) 32%,
      rgba(255, 90, 31, 0.96) 62%,
      rgba(255, 198, 66, 0.9) 88%,
      transparent 100%
    );
    filter: blur(4px);
    animation: burnFlameRise 1.75s cubic-bezier(0.32, 0.08, 0.24, 1) forwards;
  }

  .burn-ember-field {
    position: absolute;
    inset: 0;
    overflow: visible;
  }

  .burn-ember,
  .burn-ash {
    position: absolute;
    border-radius: 999px;
    will-change: transform, opacity;
    opacity: 0;
    animation-name: burnParticleRise;
    animation-timing-function: cubic-bezier(0.18, 0.72, 0.34, 1);
    animation-fill-mode: forwards;
  }

  .burn-ember {
    background: radial-gradient(
      circle,
      #fff7d1 0%,
      var(--ritual-secondary) 45%,
      var(--ritual-primary) 100%
    );
    box-shadow:
      0 0 8px var(--ritual-secondary),
      0 0 14px var(--ritual-primary);
  }

  .burn-ash {
    border-radius: 2px;
    background: var(--ritual-dark);
    border: 1px solid rgba(255, 90, 31, 0.55);
  }

  .burn-xp-burst {
    position: relative;
    z-index: 4;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 4px;
    opacity: 0;
    animation: burnXpPop 2s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .burn-xp-sublabel {
    font-family: 'Montserrat', sans-serif;
    font-size: 10px;
    font-weight: 900;
    letter-spacing: 0.18em;
    color: #ffe299;
    text-shadow: 0 2px 8px rgba(41, 22, 18, 0.95);
  }

  .burn-xp-pill {
    font-family: 'Montserrat', 'Poppins', sans-serif;
    font-size: clamp(16px, 2.2vw, 24px);
    font-weight: 900;
    letter-spacing: 0.02em;
    padding: 8px 18px;
    border-radius: 999px;
    color: #fff6db;
    background: linear-gradient(135deg, #431308 0%, #9a240e 52%, #d94a12 100%);
    border: 2px solid #ffb326;
    box-shadow:
      0 0 22px rgba(255, 153, 0, 0.92),
      0 6px 20px rgba(41, 22, 18, 0.72),
      inset 0 1px 0 rgba(255, 245, 204, 0.65);
    white-space: nowrap;
  }

  @keyframes burnAuraPulse {
    0% {
      opacity: 0;
      transform: scale(0.92);
    }
    25% {
      opacity: 1;
      transform: scale(1.06);
    }
    78% {
      opacity: 0.85;
      transform: scale(1.1);
    }
    100% {
      opacity: 0;
      transform: scale(1.16);
    }
  }

  @keyframes burnFlameRise {
    0% {
      opacity: 0;
      transform: translate3d(0, 18%, 0) scaleY(0.5);
    }
    18% {
      opacity: 1;
      transform: translate3d(0, 0%, 0) scaleY(1.02);
    }
    68% {
      opacity: 0.95;
      transform: translate3d(0, -88%, 0) scaleY(1.18);
    }
    100% {
      opacity: 0;
      transform: translate3d(0, -116%, 0) scaleY(0.58);
    }
  }

  @keyframes burnParticleRise {
    0% {
      opacity: 0;
      transform: translate3d(0, 0, 0) scale(0.4) rotate(0deg);
    }
    16% {
      opacity: 1;
      transform: translate3d(calc(var(--tx) * 0.2), calc(var(--ty) * 0.16), 0)
        scale(1.1) rotate(calc(var(--rot) * 0.2));
    }
    82% {
      opacity: 0.85;
    }
    100% {
      opacity: 0;
      transform: translate3d(var(--tx), var(--ty), 0) scale(0.25)
        rotate(var(--rot));
    }
  }

  @keyframes burnXpPop {
    0%,
    38% {
      opacity: 0;
      transform: translate3d(0, 22px, 0) scale(0.68);
    }
    54% {
      opacity: 1;
      transform: translate3d(0, -6px, 0) scale(1.1);
    }
    70% {
      opacity: 1;
      transform: translate3d(0, -12px, 0) scale(1);
    }
    90% {
      opacity: 1;
      transform: translate3d(0, -24px, 0) scale(1);
    }
    100% {
      opacity: 0;
      transform: translate3d(0, -34px, 0) scale(0.95);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .burn-aura {
      animation: none;
      opacity: 0.85;
    }
    .burn-xp-burst {
      animation: none;
      opacity: 1;
    }
  }
`;

const distillOverlayCls = css`
  position: absolute;
  inset: -16%;
  pointer-events: none;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: visible;

  .distill-halo {
    position: absolute;
    width: 78%;
    aspect-ratio: 1 / 1;
    border-radius: 999px;
    background: radial-gradient(
      circle,
      var(--ritual-highlight) 0%,
      var(--ritual-secondary) 26%,
      var(--ritual-primary) 54%,
      transparent 76%
    );
    opacity: 0;
    animation: distillHaloBreath 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .distill-ring {
    position: absolute;
    display: flex;
    align-items: center;
    justify-content: center;
    will-change: transform, opacity;
  }

  .distill-ring--outer {
    width: 82%;
    max-width: 240px;
    aspect-ratio: 1 / 1;
    filter: drop-shadow(0 0 12px var(--ritual-primary));
    animation: distillRingOuter 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .distill-ring--inner {
    width: 58%;
    max-width: 170px;
    aspect-ratio: 1 / 1;
    filter: drop-shadow(0 0 14px var(--ritual-secondary));
    animation: distillRingInner 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .distill-shards {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .distill-shard {
    position: absolute;
    clip-path: polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%);
    background: linear-gradient(
      180deg,
      #ffffff 0%,
      var(--ritual-highlight) 35%,
      var(--ritual-primary) 100%
    );
    box-shadow:
      0 0 10px var(--ritual-secondary),
      0 0 18px var(--ritual-primary);
    will-change: transform, opacity;
    opacity: 0;
    animation-name: distillShardImplode;
    animation-timing-function: cubic-bezier(0.55, 0.08, 0.3, 1);
    animation-fill-mode: forwards;
  }

  .distill-starburst {
    position: absolute;
    width: 120px;
    height: 120px;
    border-radius: 999px;
    background: radial-gradient(
      circle,
      #ffffff 0%,
      var(--ritual-highlight) 35%,
      var(--ritual-primary) 68%,
      transparent 100%
    );
    opacity: 0;
    animation: distillStarburstFlash 2.4s cubic-bezier(0.22, 1, 0.36, 1)
      forwards;
  }

  .distill-result {
    position: relative;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    opacity: 0;
    animation: distillEssenceReveal 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
  }

  .distill-essence-orb {
    width: 68px;
    height: 68px;
    border-radius: 18px;
    transform: rotate(45deg);
    background: radial-gradient(
      circle,
      rgba(255, 255, 255, 0.25) 0%,
      var(--ritual-dark) 75%
    );
    border: 2.5px solid var(--ritual-secondary);
    box-shadow:
      0 0 24px var(--ritual-primary),
      0 0 42px var(--ritual-secondary),
      inset 0 0 16px rgba(255, 255, 255, 0.3);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .distill-essence-icon {
    width: 42px;
    height: 42px;
    transform: rotate(-45deg);
    image-rendering: pixelated;
    filter: drop-shadow(0 0 8px var(--ritual-highlight));
  }

  .distill-pill {
    margin-top: 6px;
    font-family: 'Montserrat', 'Poppins', sans-serif;
    font-size: clamp(14px, 1.9vw, 20px);
    font-weight: 900;
    padding: 7px 16px;
    border-radius: 999px;
    color: var(--ritual-highlight);
    background: linear-gradient(
      135deg,
      var(--ritual-dark) 0%,
      var(--ritual-primary) 100%
    );
    border: 2px solid var(--ritual-secondary);
    box-shadow:
      0 0 22px var(--ritual-primary),
      0 6px 20px rgba(8, 12, 30, 0.65);
    white-space: nowrap;
  }

  .distill-sublabel {
    font-family: 'Montserrat', sans-serif;
    font-size: 9.5px;
    font-weight: 900;
    letter-spacing: 0.2em;
    color: var(--ritual-highlight);
    text-shadow: 0 2px 10px var(--ritual-dark);
  }

  @keyframes distillHaloBreath {
    0% {
      opacity: 0;
      transform: scale(0.45);
    }
    36% {
      opacity: 0.55;
      transform: scale(1.05);
    }
    54% {
      opacity: 0.92;
      transform: scale(0.85);
    }
    76% {
      opacity: 0.62;
      transform: scale(1.12);
    }
    100% {
      opacity: 0;
      transform: scale(0.7);
    }
  }

  @keyframes distillRingOuter {
    0% {
      opacity: 0;
      transform: scale(1.38) rotate(0deg);
    }
    24% {
      opacity: 0.92;
      transform: scale(1.04) rotate(55deg);
    }
    52% {
      opacity: 1;
      transform: scale(0.46) rotate(175deg);
    }
    66% {
      opacity: 0.5;
      transform: scale(1.24) rotate(220deg);
    }
    100% {
      opacity: 0;
      transform: scale(1.42) rotate(270deg);
    }
  }

  @keyframes distillRingInner {
    0% {
      opacity: 0;
      transform: scale(1.45) rotate(0deg);
    }
    24% {
      opacity: 0.95;
      transform: scale(0.95) rotate(-75deg);
    }
    52% {
      opacity: 1;
      transform: scale(0.32) rotate(-210deg);
    }
    68% {
      opacity: 0.45;
      transform: scale(1.15) rotate(-260deg);
    }
    100% {
      opacity: 0;
      transform: scale(1.3) rotate(-320deg);
    }
  }

  @keyframes distillShardImplode {
    0% {
      opacity: 0;
      transform: translate3d(var(--sx), var(--sy), 0) scale(0.45) rotate(0deg);
    }
    22% {
      opacity: 1;
      transform: translate3d(
          calc(var(--sx) * 0.82),
          calc(var(--sy) * 0.82),
          0
        )
        scale(1.15) rotate(calc(var(--spin) * 0.35));
    }
    88% {
      opacity: 0.95;
      transform: translate3d(
          calc(var(--sx) * 0.08),
          calc(var(--sy) * 0.08),
          0
        )
        scale(0.85) rotate(var(--spin));
    }
    100% {
      opacity: 0;
      transform: translate3d(0, 0, 0) scale(0.15) rotate(var(--spin));
    }
  }

  @keyframes distillStarburstFlash {
    0%,
    44% {
      opacity: 0;
      transform: scale(0.15);
    }
    52% {
      opacity: 1;
      transform: scale(1.75);
    }
    66% {
      opacity: 0.25;
      transform: scale(2.15);
    }
    100% {
      opacity: 0;
      transform: scale(2.4);
    }
  }

  @keyframes distillEssenceReveal {
    0%,
    48% {
      opacity: 0;
      transform: translate3d(0, 10px, 0) scale(0.35);
    }
    60% {
      opacity: 1;
      transform: translate3d(0, -4px, 0) scale(1.12);
    }
    76% {
      opacity: 1;
      transform: translate3d(0, -8px, 0) scale(1);
    }
    90% {
      opacity: 0.95;
      transform: translate3d(0, -18px, 0) scale(0.96);
    }
    100% {
      opacity: 0;
      transform: translate3d(0, -56px, 0) scale(0.62);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .distill-halo {
      animation: none;
      opacity: 0.72;
    }
    .distill-result {
      animation: none;
      opacity: 1;
    }
  }
`;
