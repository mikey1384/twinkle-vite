import React from 'react';
import { css, cx } from '@emotion/css';

// Subject Spark (12-10): a subject climbs Lv.1–100 from sustained, recommended
// human community activity. Eight WoW-rarity tiers share one badge for every
// surface that shows a subject (Home cards, the subject page, Explore,
// Spotlight, Rewards). Solid tactile finishes only; no hand-written gradients.

export const SUBJECT_PRESTIGE_MAX_LEVEL = 100;
export const SUBJECT_SPARK_FORUM_UNLOCK_LEVEL = 10;

export interface PrestigeTierPalette {
  background: string;
  border: string;
  ink: string;
  gem: string;
  gemEdge: string;
  glow: string;
  // the inset top highlight; dark plaques need a softer one
  highlight: string;
  // progress-bar fill; >= 3:1 against the white track for every tier
  fill: string;
}

interface PrestigeTier {
  minLevel: number;
  name: string;
  glint: boolean;
  crown: boolean;
  palette: PrestigeTierPalette;
}

export const SUBJECT_SPARK_TIERS: PrestigeTier[] = [
  {
    minLevel: 1,
    name: 'Warm Bronze',
    glint: false,
    crown: false,
    palette: {
      background: '#fff4e6',
      border: '#e0a45e',
      ink: '#8a4a12',
      gem: '#d98a3d',
      gemEdge: '#a8601f',
      glow: 'rgba(217, 138, 61, 0.22)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#b0631c'
    }
  },
  {
    minLevel: 10,
    name: 'Emerald',
    glint: false,
    crown: false,
    palette: {
      background: '#ecfdf3',
      border: '#47b881',
      ink: '#135d3a',
      gem: '#1fae6b',
      gemEdge: '#0f6b40',
      glow: 'rgba(31, 174, 107, 0.22)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#16804f'
    }
  },
  {
    minLevel: 20,
    name: 'Sapphire',
    glint: false,
    crown: false,
    palette: {
      background: '#f0f5ff',
      border: '#7ea4e0',
      ink: '#1d3c78',
      gem: '#3d6fd1',
      gemEdge: '#24489a',
      glow: 'rgba(61, 111, 209, 0.22)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#3563c4'
    }
  },
  {
    minLevel: 35,
    name: 'Royal Amethyst',
    glint: false,
    crown: false,
    palette: {
      background: '#f6f0ff',
      border: '#a983de',
      ink: '#4b1f8f',
      gem: '#f2bb1d',
      gemEdge: '#7c4dc4',
      glow: 'rgba(124, 77, 196, 0.24)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#7c4dc4'
    }
  },
  {
    minLevel: 50,
    name: 'Legendary Gold',
    glint: false,
    crown: false,
    palette: {
      background: '#fffae0',
      border: '#e2b31c',
      ink: '#7a5600',
      gem: '#ffc81f',
      gemEdge: '#c48f00',
      glow: 'rgba(244, 191, 26, 0.34)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#9a6b00'
    }
  },
  {
    minLevel: 70,
    name: 'Astral Ruby',
    glint: false,
    crown: false,
    palette: {
      background: '#fff1f2',
      border: '#e06c82',
      ink: '#881337',
      gem: '#e11d48',
      gemEdge: '#c48f00',
      glow: 'rgba(225, 29, 72, 0.22)',
      highlight: 'rgba(255, 255, 255, 0.85)',
      fill: '#d11a44'
    }
  },
  {
    minLevel: 90,
    name: 'Platinum Starlight',
    glint: true,
    crown: false,
    palette: {
      background: '#f8fafc',
      border: '#9eb0cc',
      ink: '#273652',
      gem: '#9edcff',
      gemEdge: '#6b7fa8',
      glow: 'rgba(143, 211, 255, 0.42)',
      highlight: 'rgba(255, 255, 255, 0.9)',
      fill: '#5b6c8f'
    }
  },
  {
    minLevel: 100,
    name: 'Sovereign',
    glint: true,
    crown: true,
    palette: {
      background: '#1e2438',
      border: '#eab308',
      ink: '#fef9c3',
      gem: '#bae6fd',
      gemEdge: '#eab308',
      glow: 'rgba(234, 179, 8, 0.36)',
      highlight: 'rgba(254, 249, 195, 0.28)',
      fill: '#a16207'
    }
  }
];

export function normalizePrestigeLevel(level?: number | null) {
  const value = Math.floor(Number(level) || 0);
  if (value < 1) return 0;
  return Math.min(SUBJECT_PRESTIGE_MAX_LEVEL, value);
}

function getTierIndex(level: number) {
  let index = 0;
  for (let i = 0; i < SUBJECT_SPARK_TIERS.length; i++) {
    if (level >= SUBJECT_SPARK_TIERS[i].minLevel) index = i;
  }
  return index;
}

// tierIndex is 1-based (Tier 1 = Warm Bronze … Tier 8 = Sovereign); 0 = none
export function getSubjectSparkTier(level?: number | null) {
  const sparkLevel = normalizePrestigeLevel(level);
  if (!sparkLevel) {
    return { tierIndex: 0, tierName: '', palette: null };
  }
  const tier = SUBJECT_SPARK_TIERS[getTierIndex(sparkLevel)];
  return {
    tierIndex: getTierIndex(sparkLevel) + 1,
    tierName: tier.name,
    palette: tier.palette
  };
}

export function getNextSubjectSparkTier(level?: number | null) {
  const sparkLevel = normalizePrestigeLevel(level);
  const next = SUBJECT_SPARK_TIERS.find((tier) => tier.minLevel > sparkLevel);
  return next ? { tierName: next.name, minLevel: next.minLevel } : null;
}

function formatCount(value: number) {
  return value.toLocaleString('en-US');
}

function toSparkNumber(value?: number | null) {
  if (value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? Math.floor(number) : null;
}

// Below Lv.100 the bar and tooltip only trust a complete, consistent set of
// cached bounds: points, this level's floor and the next level's threshold,
// with next > floor. Anything else (missing, NaN, negative, inverted) means
// no progress is shown at all — never a guessed 0 / 36 or a fake percentage.
export function getSubjectSparkBounds({
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt
}: {
  sparkPoints?: number | null;
  sparkLevelMin?: number | null;
  sparkNextLevelAt?: number | null;
}) {
  const points = toSparkNumber(sparkPoints);
  const min = toSparkNumber(sparkLevelMin);
  const next = toSparkNumber(sparkNextLevelAt);
  if (points === null || min === null || next === null) return null;
  if (next <= min) return null;
  return { points, min, next };
}

// 0..1 share of the way from this level's floor to the next level
export function getSubjectSparkProgressFill({
  level,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt
}: {
  level?: number | null;
  sparkPoints?: number | null;
  sparkLevelMin?: number | null;
  sparkNextLevelAt?: number | null;
}) {
  const sparkLevel = normalizePrestigeLevel(level);
  if (sparkLevel >= SUBJECT_PRESTIGE_MAX_LEVEL) return 1;
  const bounds = getSubjectSparkBounds({
    sparkPoints,
    sparkLevelMin,
    sparkNextLevelAt
  });
  if (!bounds) return 0;
  const { points, min, next } = bounds;
  return Math.max(0, Math.min(1, (points - min) / (next - min)));
}

export function getSubjectPrestigeTooltip({
  level,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt
}: {
  level?: number | null;
  sparkPoints?: number | null;
  sparkLevelMin?: number | null;
  sparkNextLevelAt?: number | null;
  // legacy commenter count; different units from Spark points, never shown
  qualifiedCommenters?: number | null;
}) {
  const sparkLevel = normalizePrestigeLevel(level);
  if (!sparkLevel) return '';
  const { tierName } = getSubjectSparkTier(sparkLevel);
  const head = `Spark Lv.${sparkLevel} (${tierName})`;
  if (sparkLevel >= SUBJECT_PRESTIGE_MAX_LEVEL) return `${head} · Max Level`;
  const parts = [head];
  const bounds = getSubjectSparkBounds({
    sparkPoints,
    sparkLevelMin,
    sparkNextLevelAt
  });
  const points = toSparkNumber(sparkPoints);
  if (bounds) {
    parts.push(
      `${formatCount(bounds.points)} / ${formatCount(bounds.next)} Spark to Lv.${
        sparkLevel + 1
      }`
    );
  } else if (points) {
    parts.push(`${formatCount(points)} Spark`);
  }
  if (sparkLevel < SUBJECT_SPARK_FORUM_UNLOCK_LEVEL) {
    parts.push(
      `Mini-forum perks unlock at Lv.${SUBJECT_SPARK_FORUM_UNLOCK_LEVEL}`
    );
  }
  return parts.join(' · ');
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
    inset 0 1px 0 var(--prestige-highlight),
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
  font-variant-numeric: tabular-nums;
  &[data-compact='true'] {
    font-size: 1.05rem;
    height: 1.7em;
    padding: 0 0.5em 0 0.38em;
  }
  &[data-glint='true']::after {
    content: '';
    position: absolute;
    top: -40%;
    bottom: -40%;
    left: -30%;
    width: 22%;
    background: rgba(255, 255, 255, 0.85);
    transform: skewX(-20deg) translateX(0);
    opacity: 0;
    pointer-events: none;
    z-index: 1;
    animation: subject-spark-glint 7s 0.35s ease-out infinite both;
  }
  &[data-tier='8']::after {
    background: rgba(254, 249, 195, 0.55);
  }
  @keyframes subject-spark-glint {
    0% {
      transform: skewX(-20deg) translateX(0);
      opacity: 1;
    }
    17% {
      transform: skewX(-20deg) translateX(780%);
      opacity: 0;
    }
    100% {
      transform: skewX(-20deg) translateX(780%);
      opacity: 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    &[data-glint='true']::after {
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

const crownCss = css`
  display: block;
  width: 1.1em;
  height: 1.1em;
  margin-right: -0.1em;
  flex-shrink: 0;
`;

function sparkCssVars(palette: PrestigeTierPalette) {
  return {
    '--prestige-bg': palette.background,
    '--prestige-border': palette.border,
    '--prestige-ink': palette.ink,
    '--prestige-glow': palette.glow,
    '--prestige-highlight': palette.highlight
  } as React.CSSProperties;
}

export default function SubjectPrestigeBadge({
  level,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  qualifiedCommenters,
  compact = false,
  className,
  style
}: {
  level?: number | null;
  sparkPoints?: number | null;
  sparkLevelMin?: number | null;
  sparkNextLevelAt?: number | null;
  qualifiedCommenters?: number | null;
  // tight surfaces (Spotlight) show "Lv.3" instead of "Spark Lv.3"
  compact?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const prestigeLevel = normalizePrestigeLevel(level);
  if (!prestigeLevel) return null;
  const tier = SUBJECT_SPARK_TIERS[getTierIndex(prestigeLevel)];
  const { palette } = tier;
  const tooltip = getSubjectPrestigeTooltip({
    level: prestigeLevel,
    sparkPoints,
    sparkLevelMin,
    sparkNextLevelAt,
    qualifiedCommenters
  });
  return (
    <span
      className={cx(badgeCss, className)}
      data-level={prestigeLevel}
      data-tier={getTierIndex(prestigeLevel) + 1}
      data-glint={tier.glint ? 'true' : undefined}
      data-compact={compact ? 'true' : undefined}
      title={tooltip}
      aria-label={tooltip}
      role="img"
      style={{ ...sparkCssVars(palette), ...style }}
    >
      {tier.crown ? (
        <svg className={crownCss} viewBox="0 0 16 16" aria-hidden="true">
          <path
            d="M2.2 12.4 1.5 5.2l3.6 2.7L8 3.2l2.9 4.7 3.6-2.7-.7 7.2z"
            fill={palette.border}
            stroke="#a16207"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <rect x="2.4" y="12.6" width="11.2" height="1.6" rx="0.5" fill={palette.border} />
          <circle cx="8" cy="9.4" r="1.25" fill={palette.gem} />
        </svg>
      ) : null}
      <svg className={gemCss} viewBox="0 0 16 16" aria-hidden="true">
        <path
          d="M8 1.2 9.85 6.15 14.8 8 9.85 9.85 8 14.8 6.15 9.85 1.2 8 6.15 6.15z"
          fill={palette.gem}
          stroke={palette.gemEdge}
          strokeWidth="1.05"
          strokeLinejoin="round"
        />
        <path
          d="M8 3.6 8.9 7.1 12.4 8 8.9 8.9 8 12.4 7.1 8.9 3.6 8 7.1 7.1z"
          fill="#ffffff"
          opacity="0.45"
        />
      </svg>
      <span aria-hidden="true">
        {compact ? `Lv.${prestigeLevel}` : `Spark Lv.${prestigeLevel}`}
      </span>
    </span>
  );
}

const progressCss = css`
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.7rem;
  min-width: 0;
  max-width: 100%;
  vertical-align: middle;
  .subject-spark-progress__track {
    position: relative;
    width: 9rem;
    height: 0.7rem;
    flex-shrink: 1;
    min-width: 4.5rem;
    border: 1px solid var(--prestige-border);
    border-radius: 999px;
    background: #ffffff;
    box-shadow: inset 0 1px 1px rgba(15, 23, 42, 0.08);
    overflow: hidden;
  }
  .subject-spark-progress__fill {
    position: absolute;
    inset: 0 auto 0 0;
    border-radius: 999px;
    background: var(--prestige-fill);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.45);
    transition: width 0.45s ease-out;
  }
  .subject-spark-progress__text {
    color: var(--tw-ink, #1f2937);
    font-size: 1.15rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  @media (prefers-reduced-motion: reduce) {
    .subject-spark-progress__fill {
      transition: none;
    }
  }
`;

// The subject page's compact RPG bar: badge + slim fill + "32 / 38 Spark".
// Detail headers only — never on Home feed cards or Lv.0 subjects.
export function SubjectSparkProgressBar({
  level,
  sparkPoints,
  sparkLevelMin,
  sparkNextLevelAt,
  qualifiedCommenters,
  className,
  style
}: {
  level?: number | null;
  sparkPoints?: number | null;
  sparkLevelMin?: number | null;
  sparkNextLevelAt?: number | null;
  qualifiedCommenters?: number | null;
  className?: string;
  style?: React.CSSProperties;
}) {
  const prestigeLevel = normalizePrestigeLevel(level);
  if (!prestigeLevel) return null;
  const { palette } = SUBJECT_SPARK_TIERS[getTierIndex(prestigeLevel)];
  const isMax = prestigeLevel >= SUBJECT_PRESTIGE_MAX_LEVEL;
  const bounds = isMax
    ? null
    : getSubjectSparkBounds({ sparkPoints, sparkLevelMin, sparkNextLevelAt });
  const hasProgress = isMax || bounds !== null;
  const badge = (
    <SubjectPrestigeBadge
      level={prestigeLevel}
      sparkPoints={sparkPoints}
      sparkLevelMin={sparkLevelMin}
      sparkNextLevelAt={sparkNextLevelAt}
      qualifiedCommenters={qualifiedCommenters}
    />
  );
  if (!hasProgress) return badge;
  const fill = getSubjectSparkProgressFill({
    level: prestigeLevel,
    sparkPoints,
    sparkLevelMin,
    sparkNextLevelAt
  });
  const nextTier = getNextSubjectSparkTier(prestigeLevel);
  const hint = isMax
    ? 'Sovereign Lv.100 · Max Level'
    : [
        nextTier ? `Next tier: ${nextTier.tierName} at Lv.${nextTier.minLevel}` : '',
        prestigeLevel < SUBJECT_SPARK_FORUM_UNLOCK_LEVEL
          ? `Mini-forum perks unlock at Lv.${SUBJECT_SPARK_FORUM_UNLOCK_LEVEL}`
          : ''
      ]
        .filter(Boolean)
        .join(' · ');
  const label = bounds
    ? `${formatCount(bounds.points)} / ${formatCount(bounds.next)} Spark`
    : 'Max Level';
  const isComplete = isMax || (bounds !== null && bounds.points >= bounds.next);
  // never announce 100% while the level-up is still short of the threshold
  const valueNow = isComplete ? 100 : Math.min(99, Math.floor(fill * 100));
  const valueText = bounds
    ? `${formatCount(bounds.points)} of ${formatCount(bounds.next)} Spark points to Lv.${
        prestigeLevel + 1
      }`
    : `Lv.${SUBJECT_PRESTIGE_MAX_LEVEL} Max Level`;
  return (
    <span
      className={cx(progressCss, className)}
      data-testid="subject-spark-progress"
      title={hint}
      style={
        {
          '--prestige-border': palette.border,
          '--prestige-fill': palette.fill,
          ...style
        } as React.CSSProperties
      }
    >
      {badge}
      <span
        className="subject-spark-progress__track"
        role="progressbar"
        aria-label={`Spark progress to Lv.${Math.min(
          prestigeLevel + 1,
          SUBJECT_PRESTIGE_MAX_LEVEL
        )}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valueNow}
        aria-valuetext={valueText}
      >
        <span
          className="subject-spark-progress__fill"
          style={{ width: `${(fill * 100).toFixed(1)}%` }}
        />
      </span>
      <span className="subject-spark-progress__text">{label}</span>
    </span>
  );
}
