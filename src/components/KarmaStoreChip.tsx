import React from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { useKeyContext } from '~/contexts';

const chip = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  align-self: flex-start;
  padding: 0.2rem 0.65rem;
  border: 1px solid #e2e8f0;
  border-radius: 999px;
  background: #f8fafc;
  color: #334155;
  font-size: 1.2rem;
  font-weight: 700;
  line-height: 1.45;
  white-space: nowrap;
  text-decoration: none;
  font-variant-numeric: tabular-nums;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
  &:hover,
  &:focus-visible {
    background: #fff;
    border-color: #94a3b8;
    color: #0f172a;
    text-decoration: none;
  }
`;

const rowChip = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  width: 100%;
  padding: 0.7rem 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  background: #f8fafc;
  color: #0f172a;
  font-size: 1.3rem;
  font-weight: 700;
  line-height: 1.3;
  text-decoration: none;
  font-variant-numeric: tabular-nums;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.12s ease;
  .kp-left {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    min-width: 0;
  }
  .kp-star {
    color: #f59e0b;
    font-size: 1.35rem;
    line-height: 1;
  }
  .kp-action {
    font-size: 1.15rem;
    font-weight: 600;
    color: #64748b;
    white-space: nowrap;
    transition: color 0.15s ease;
  }
  &:hover,
  &:focus-visible {
    background: #ffffff;
    border-color: var(--profile-widget-accent-border, #cbd5e1);
    color: #0f172a;
    text-decoration: none;
    .kp-action {
      color: var(--profile-widget-accent, #2563eb);
    }
  }
`;

export default function KarmaStoreChip({
  variant = 'pill'
}: {
  variant?: 'pill' | 'row';
}) {
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  if (typeof karmaPoints !== 'number') return null;
  const formatted = karmaPoints.toLocaleString('en-US');
  if (variant === 'row') {
    return (
      <Link
        className={rowChip}
        to="/settings"
        title="Karma Store"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="kp-left">
          <span className="kp-star" aria-hidden="true">
            ★
          </span>
          <span>{formatted} KP</span>
        </span>
        <span className="kp-action">Store →</span>
      </Link>
    );
  }
  return (
    <Link
      className={chip}
      to="/settings"
      title="Karma Store"
      onClick={(e) => e.stopPropagation()}
    >
      <span style={{ color: '#f59e0b' }} aria-hidden="true">
        ★
      </span>
      <span>{formatted} KP</span>
    </Link>
  );
}
