import React, { useEffect, useMemo } from 'react';
import { css, keyframes } from '@emotion/css';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import type { AICardTransitionRitual } from '~/helpers/aiCardBurnTransition';
import {
  distillMaterialLabel,
  type DistillMaterialSlug
} from '~/helpers/aiCardDistillation';

export type AICardRitualPayload = AICardTransitionRitual;

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

let ritualAudioMuted = false;
const activeAudioCardIds = new Set<number>();

export function isRitualAudioMuted(): boolean {
  return ritualAudioMuted;
}

export function setRitualAudioMuted(muted: boolean) {
  ritualAudioMuted = !!muted;
}

const DISTILL_PALETTE: Record<
  DistillMaterialSlug,
  { secondary: string; glow: string; text: string }
> = {
  ink_dust: {
    secondary: '#94a3b8',
    glow: 'rgba(148, 163, 184, 0.42)',
    text: '#e2e8f0'
  },
  parchment_essence: {
    secondary: '#d6b37a',
    glow: 'rgba(214, 179, 122, 0.42)',
    text: '#fdf2d8'
  },
  rare_spark: {
    secondary: '#60a5fa',
    glow: 'rgba(139, 92, 246, 0.52)',
    text: '#e9d5ff'
  },
  elite_prism: {
    secondary: '#f472b6',
    glow: 'rgba(217, 70, 239, 0.52)',
    text: '#fae8ff'
  },
  solar_relic: {
    secondary: '#fde047',
    glow: 'rgba(125, 211, 252, 0.44)',
    text: '#fef08a'
  }
};

// Every material the ritual credited; an older single-item ritual stands in.
export function getRitualDistillItems(ritual: AICardRitualPayload) {
  if (ritual.kind !== 'distill') return [];
  if (Array.isArray(ritual.items) && ritual.items.length) {
    return ritual.items;
  }
  return [
    {
      itemSlug: ritual.essenceSlug,
      itemName: ritual.essenceName,
      iconKey: ritual.iconKey,
      quantity: ritual.quantity
    }
  ];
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
    master.gain.setValueAtTime(0.18, now);
    master.connect(ctx.destination);

    if (ritual.kind === 'burn') {
      // Warm ember crackle + soft hearth swell + clean ascending XP chime
      const sampleRate = ctx.sampleRate;
      const noiseDuration = 1.45;
      const buffer = ctx.createBuffer(
        1,
        Math.floor(sampleRate * noiseDuration),
        sampleRate
      );
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const crackleGate = Math.random() > 0.97 ? 1.6 : 0.36;
        data[i] = (Math.random() * 2 - 1) * crackleGate;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const bandpass = ctx.createBiquadFilter();
      bandpass.type = 'bandpass';
      bandpass.frequency.setValueAtTime(380, now);
      bandpass.frequency.exponentialRampToValueAtTime(1250, now + 0.58);
      bandpass.frequency.exponentialRampToValueAtTime(260, now + 1.4);
      bandpass.Q.setValueAtTime(1.2, now);

      const noiseGain = ctx.createGain();
      noiseGain.gain.setValueAtTime(0.001, now);
      noiseGain.gain.linearRampToValueAtTime(0.7, now + 0.14);
      noiseGain.gain.exponentialRampToValueAtTime(0.32, now + 0.92);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 1.42);

      noise.connect(bandpass);
      bandpass.connect(noiseGain);
      noiseGain.connect(master);
      noise.start(now);
      noise.stop(now + noiseDuration);

      const whoosh = ctx.createOscillator();
      whoosh.type = 'triangle';
      whoosh.frequency.setValueAtTime(125, now);
      whoosh.frequency.exponentialRampToValueAtTime(58, now + 1.1);
      const whooshGain = ctx.createGain();
      whooshGain.gain.setValueAtTime(0.001, now);
      whooshGain.gain.linearRampToValueAtTime(0.32, now + 0.16);
      whooshGain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
      whoosh.connect(whooshGain);
      whooshGain.connect(master);
      whoosh.start(now);
      whoosh.stop(now + 1.2);

      const notes = [523.25, 659.25];
      notes.forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const start = now + 0.72 + idx * 0.11;
        osc.frequency.setValueAtTime(freq, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.26, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.48);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.5);
      });
    } else {
      // Calm crystalline essence extraction: pure harmonic shimmer + crystal bell
      const harmonic = [587.33, 880, 1174.66, 1760];
      harmonic.forEach((freq, idx) => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const start = now + idx * 0.14;
        osc.frequency.setValueAtTime(freq, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.22 / (1 + idx * 0.18), start + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 1.05);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 1.1);
      });
    }

    const closeTimer = setTimeout(() => {
      if (ctx && !closed) {
        closed = true;
        void ctx.close().catch(() => {});
      }
    }, 2300);
    timers.push(closeTimer);
  } catch {
    // Ignore autoplay/WebAudio restrictions cleanly.
  }

  return () => {
    timers.forEach((t) => clearTimeout(t));
    if (ctx && !closed) {
      closed = true;
      void ctx.close().catch(() => {});
    }
  };
}

const rewardFloatIn = keyframes`
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.92);
  }
  26% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
  85% {
    opacity: 1;
    transform: translateY(-2px) scale(1);
  }
  100% {
    opacity: 1;
    transform: translateY(-4px) scale(1);
  }
`;

export default function AICardRitualEffect({
  cardId,
  ritual,
  compact = false,
  playSound = true
}: {
  cardId?: number;
  ritual: AICardRitualPayload;
  compact?: boolean;
  playSound?: boolean;
}) {
  const reducedMotion = useMemo(() => prefersReducedMotion(), []);

  const ritualKind = ritual.kind;
  const ritualRef = React.useRef(ritual);
  ritualRef.current = ritual;

  useEffect(() => {
    if (!playSound) return;
    const dedupeId = Number(cardId);
    if (dedupeId > 0) {
      if (activeAudioCardIds.has(dedupeId)) return;
      activeAudioCardIds.add(dedupeId);
    }
    const stop = playAICardRitualSound(ritualRef.current);
    return () => {
      stop();
      if (dedupeId > 0) {
        activeAudioCardIds.delete(dedupeId);
      }
    };
  }, [playSound, ritualKind, cardId]);

  // Edition 2+ Burn uses the Classic card burn animation + Burn SFX only (no extra overlay).
  if (ritual.kind === 'burn') {
    return null;
  }

  // Edition 2+ Distill pairs the Classic purple dissolve animation with the crisp centered
  // catalyst badge (pixel sprite + DISTILLED + +N Catalyst) and Distill SFX (ZERO Burn XP).
  const palette =
    DISTILL_PALETTE[ritual.essenceSlug] || DISTILL_PALETTE.elite_prism;
  const distillItems = getRitualDistillItems(ritual);

  return (
    <div
      className={css`
        position: absolute;
        inset: 0;
        z-index: 20;
        pointer-events: none;
        display: flex;
        align-items: center;
        justify-content: center;
      `}
      data-ritual="distill"
      aria-live="polite"
    >
      <div
        className={css`
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: ${compact ? '0.25rem' : '0.45rem'};
          padding: ${compact ? '0.5rem 0.75rem' : '0.9rem 1.35rem'};
          border-radius: 10px;
          background: rgba(15, 16, 32, 0.88);
          border: 1px solid ${palette.secondary};
          box-shadow: 0 10px 28px rgba(0, 0, 0, 0.48), 0 0 22px ${palette.glow};
          text-align: center;
          animation: ${reducedMotion
            ? 'none'
            : `${rewardFloatIn} 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.18s both`};
        `}
      >
        <div
          style={{
            fontSize: compact ? '0.78rem' : '0.95rem',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: 'rgba(226, 232, 240, 0.82)',
            fontWeight: 700
          }}
        >
          Distilled
        </div>
        <div
          className={css`
            display: flex;
            flex-direction: column;
            align-items: stretch;
            gap: ${compact ? '0.2rem' : '0.35rem'};
          `}
        >
          {distillItems.map((item, index) => {
            const itemPalette =
              DISTILL_PALETTE[item.itemSlug] || DISTILL_PALETTE.elite_prism;
            return (
              <div
                key={item.itemSlug}
                data-distill-item={item.itemSlug}
                className={css`
                  display: flex;
                  align-items: center;
                  gap: ${compact ? '0.3rem' : '0.5rem'};
                `}
              >
                <img
                  src={getSatchelIconUri(item.iconKey || item.itemSlug)}
                  alt=""
                  style={{
                    width: compact ? (index ? '1.4rem' : '1.8rem') : index ? '2rem' : '2.8rem',
                    height: compact ? (index ? '1.4rem' : '1.8rem') : index ? '2rem' : '2.8rem',
                    imageRendering: 'pixelated',
                    flexShrink: 0
                  }}
                />
                <span
                  style={{
                    fontSize: compact
                      ? index ? '0.85rem' : '1rem'
                      : index ? '1.15rem' : '1.4rem',
                    fontWeight: 800,
                    color: itemPalette.text,
                    lineHeight: 1.2,
                    whiteSpace: 'nowrap'
                  }}
                >
                  +{distillMaterialLabel(item)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
