import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';

// "Since YYYY" tenure recognition, derived only from the canonical joinDate
// (Unix seconds; 0 means unknown). Newer accounts stay quiet: 1–2 years shows
// only on the profile page itself, under a year shows nothing anywhere.

export type MemberTenureVariant = 'cover' | 'panel' | 'popup';
export type MemberTenureTier = 'heirloom' | 'veteran' | 'established' | 'newer';

const YEAR_SECONDS = 365.25 * 86400;

export interface MemberTenure {
  year: number;
  years: number;
  tier: MemberTenureTier;
  label: string;
  dateLabel: string;
  tooltip: string;
}

export function getMemberTenure(
  joinDate: unknown,
  nowMs = Date.now()
): MemberTenure | null {
  const seconds = Number(joinDate);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const years = Math.floor((nowMs / 1000 - seconds) / YEAR_SECONDS);
  if (years < 1) return null;
  const joined = new Date(seconds * 1000);
  const year = joined.getFullYear();
  const dateLabel = `Joined ${joined.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })}`;
  const tier: MemberTenureTier =
    years >= 8
      ? 'heirloom'
      : years >= 5
        ? 'veteran'
        : years >= 3
          ? 'established'
          : 'newer';
  const title =
    tier === 'heirloom'
      ? year <= 2016
        ? `${years}-Year Founder`
        : `${years}-Year OG`
      : tier === 'newer'
        ? `${years} year${years === 1 ? '' : 's'} on Twinkle`
        : `${years}-Year Veteran`;
  return {
    year,
    years,
    tier,
    label: `Since ${year}`,
    dateLabel,
    tooltip: `${dateLabel} · ${title}`
  };
}

export default function MemberTenureBadge({
  joinDate,
  variant,
  className,
  style
}: {
  joinDate?: number | null;
  variant: MemberTenureVariant;
  className?: string;
  style?: React.CSSProperties;
}) {
  const tenure = getMemberTenure(joinDate);
  if (!tenure) return null;
  if (tenure.tier === 'newer' && variant !== 'cover') return null;
  const icon =
    tenure.tier === 'heirloom'
      ? 'award'
      : tenure.tier === 'veteran'
        ? 'star'
        : null;
  return (
    <span
      className={cx(
        baseCls,
        sizeCls[variant],
        tierCls[tenure.tier],
        variant === 'cover' && coverCls,
        className
      )}
      style={style}
      title={tenure.tooltip}
      data-tier={tenure.tier}
    >
      {icon && <Icon icon={icon} className="tenure-icon" aria-hidden="true" />}
      <span>{tenure.label}</span>
      <span className={srOnlyCls}>{`, ${tenure.tooltip}`}</span>
    </span>
  );
}

const baseCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  width: fit-content;
  max-width: 100%;
  border: 1px solid transparent;
  border-radius: 999px;
  font-family: var(--tw-font-ui, inherit);
  font-weight: 700;
  line-height: 1.2;
  letter-spacing: 0.01em;
  white-space: nowrap;
  text-shadow: none;
  vertical-align: middle;
  font-variant-numeric: tabular-nums;
  .tenure-icon {
    font-size: 0.85em;
  }
`;

const sizeCls: Record<MemberTenureVariant, string> = {
  cover: css`
    padding: 0.35rem 0.95rem;
    font-size: 1.3rem;
  `,
  panel: css`
    padding: 0.2rem 0.75rem;
    font-size: 1.2rem;
  `,
  popup: css`
    padding: 0.15rem 0.6rem;
    font-size: 1.1rem;
  `
};

const tierCls: Record<MemberTenureTier, string> = {
  heirloom: css`
    background: linear-gradient(135deg, #fffbeb 0%, #fef3c7 100%);
    border-color: #d97706;
    color: #92400e;
    .tenure-icon {
      color: #d97706;
    }
  `,
  veteran: css`
    background: #eef2ff;
    border-color: #a5b4fc;
    color: #3730a3;
    .tenure-icon {
      color: #6366f1;
    }
  `,
  established: css`
    background: #f0fdfa;
    border-color: #99f6e4;
    color: #115e59;
  `,
  newer: css`
    background: rgba(255, 255, 255, 0.92);
    border-color: rgba(148, 163, 184, 0.7);
    color: #334155;
    font-weight: 600;
  `
};

// Solid pills read on light, dark and Platinum covers alike; a hairline
// shadow separates them from busy cover photos.
const coverCls = css`
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.18);
`;

const srOnlyCls = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;
