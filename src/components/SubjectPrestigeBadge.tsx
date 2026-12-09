import React from 'react';
import { css, cx } from '@emotion/css';

// Earned Subject prestige (12-09): a subject reaches Lv.1–5 as distinct
// community members write replies that others recommend. One badge for every
// surface that shows a subject (Home cards, the subject page, Explore,
// Spotlight). Solid tactile finishes only; no hand-written gradients.

export const SUBJECT_PRESTIGE_MAX_LEVEL = 5;

interface PrestigeTier {
  background: string;
  border: string;
  ink: string;
  gem: string;
  gemEdge: string;
  glow: string;
}

const PRESTIGE_TIERS: Record<number, PrestigeTier> = {
  // warm bronze-amber
  1: {
    background: '#fff4e6',
    border: '#e0a45e',
    ink: '#8a4a12',
    gem: '#d98a3d',
    gemEdge: '#a8601f',
    glow: 'rgba(217, 138, 61, 0.22)'
  },
  // crisp sapphire-silver
  2: {
    background: '#f1f5fb',
    border: '#93a9cc',
    ink: '#1f3b6f',
    gem: '#3d6fd1',
    gemEdge: '#24489a',
    glow: 'rgba(61, 111, 209, 0.2)'
  },
  // gleaming gold
  3: {
    background: '#fffae0',
    border: '#e2b31c',
    ink: '#7a5600',
    gem: '#f4bf1a',
    gemEdge: '#c48f00',
    glow: 'rgba(244, 191, 26, 0.32)'
  },
  // royal amethyst with a gold gem
  4: {
    background: '#f6f0ff',
    border: '#a983de',
    ink: '#4b1f8f',
    gem: '#f2bb1d',
    gemEdge: '#7c4dc4',
    glow: 'rgba(124, 77, 196, 0.24)'
  },
  // luminous platinum starlight
  5: {
    background: '#f8fafc',
    border: '#aab6cc',
    ink: '#2b3a55',
    gem: '#8fd3ff',
    gemEdge: '#6b7fa8',
    glow: 'rgba(143, 211, 255, 0.4)'
  }
};

export function normalizePrestigeLevel(level?: number | null) {
  const value = Math.floor(Number(level) || 0);
  if (value < 1) return 0;
  return Math.min(SUBJECT_PRESTIGE_MAX_LEVEL, value);
}

export function getSubjectPrestigeTooltip({
  level,
  qualifiedCommenters
}: {
  level?: number | null;
  qualifiedCommenters?: number | null;
}) {
  const prestigeLevel = normalizePrestigeLevel(level);
  if (!prestigeLevel) return '';
  const count = Math.max(0, Math.floor(Number(qualifiedCommenters) || 0));
  if (!count) return `Prestige Lv.${prestigeLevel}`;
  return `Prestige Lv.${prestigeLevel} — Earned from ${count.toLocaleString(
    'en-US'
  )} recommended community ${count === 1 ? 'reply' : 'replies'}`;
}

const badgeCss = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.32em;
  height: 1.75em;
  padding: 0 0.6em 0 0.45em;
  border: 1px solid var(--prestige-border);
  border-radius: 7px;
  background: var(--prestige-bg);
  color: var(--prestige-ink);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    0 1px 0 var(--prestige-border),
    0 0 0 2px var(--prestige-glow);
  font-family: var(--tw-font-ui, inherit);
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.01em;
  line-height: 1;
  white-space: nowrap;
  vertical-align: middle;
  overflow: hidden;
  isolation: isolate;
  flex-shrink: 0;
  &[data-compact='true'] {
    font-size: 1.05rem;
    height: 1.7em;
    padding: 0 0.5em 0 0.38em;
  }
  &[data-level='5']::after {
    content: '';
    position: absolute;
    top: -40%;
    bottom: -40%;
    left: -30%;
    width: 22%;
    background: rgba(255, 255, 255, 0.85);
    transform: skewX(-20deg) translateX(0);
    pointer-events: none;
    z-index: 1;
    animation: subject-prestige-glint 1.2s 0.35s ease-out 1 both;
  }
  @keyframes subject-prestige-glint {
    from {
      transform: skewX(-20deg) translateX(0);
      opacity: 1;
    }
    to {
      transform: skewX(-20deg) translateX(780%);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &[data-level='5']::after {
      animation: none;
      opacity: 0;
    }
  }
`;

const gemCss = css`
  display: block;
  width: 1.05em;
  height: 1.05em;
  flex-shrink: 0;
`;

export default function SubjectPrestigeBadge({
  level,
  qualifiedCommenters,
  compact = false,
  className,
  style
}: {
  level?: number | null;
  qualifiedCommenters?: number | null;
  // tight surfaces (Spotlight) show "Lv.3" instead of "Prestige Lv.3"
  compact?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const prestigeLevel = normalizePrestigeLevel(level);
  if (!prestigeLevel) return null;
  const tier = PRESTIGE_TIERS[prestigeLevel];
  const tooltip = getSubjectPrestigeTooltip({
    level: prestigeLevel,
    qualifiedCommenters
  });
  return (
    <span
      className={cx(badgeCss, className)}
      data-level={prestigeLevel}
      data-compact={compact ? 'true' : undefined}
      title={tooltip}
      aria-label={tooltip}
      role="img"
      style={
        {
          '--prestige-bg': tier.background,
          '--prestige-border': tier.border,
          '--prestige-ink': tier.ink,
          '--prestige-glow': tier.glow,
          ...style
        } as React.CSSProperties
      }
    >
      <svg className={gemCss} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M4.2 2.5h7.6L15 6.2 8 14 1 6.2z"
          fill={tier.gem}
          stroke={tier.gemEdge}
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <path
          d="M1 6.2h14M5.6 2.5 4.6 6.2 8 14l3.4-7.8-1-3.7"
          fill="none"
          stroke={tier.gemEdge}
          strokeWidth="0.8"
          strokeLinejoin="round"
          opacity="0.75"
        />
        <path d="M4.9 3.4 3.4 5.5h2.2z" fill="#ffffff" opacity="0.7" />
      </svg>
      <span aria-hidden="true">
        {compact ? `Lv.${prestigeLevel}` : `Prestige Lv.${prestigeLevel}`}
      </span>
    </span>
  );
}
