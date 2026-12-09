import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import {
  formatFeedUpdatedAgo,
  formatHomeRefreshOutcome,
  type HomeRefreshOutcome
} from '~/helpers/homeFeedFreshness';

const UPDATED_TICK_MS = 30_000;

// One quiet line above the first Home card: when the feed was last loaded
// and a Refresh button. Refresh sends the posts already seen first, so the
// next page rotates them down; the outcome replaces the time for ~2s.
export default function HomeFeedRefreshBar({
  updatedAt,
  refreshing,
  outcome,
  onRefresh
}: {
  updatedAt: number;
  refreshing: boolean;
  outcome: HomeRefreshOutcome | null;
  onRefresh: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), UPDATED_TICK_MS);
    return () => window.clearInterval(timer);
  }, [updatedAt]);

  return (
    <div className={barClass} data-testid="home-feed-refresh-bar">
      <span className={statusClass} role="status" aria-live="polite">
        {outcome ? (
          <span className={outcomeClass} data-kind={outcome.kind}>
            <Icon icon={outcome.kind === 'fresh' ? 'arrow-up' : 'check'} />
            {formatHomeRefreshOutcome(outcome)}
          </span>
        ) : refreshing ? (
          'Refreshing…'
        ) : (
          `Updated ${formatFeedUpdatedAgo(updatedAt, now)}`
        )}
      </span>
      <button
        type="button"
        className={refreshButtonClass}
        disabled={refreshing}
        aria-busy={refreshing || undefined}
        onClick={onRefresh}
      >
        <Icon icon="arrow-rotate-right" spin={refreshing} />
        <span>Refresh</span>
      </button>
    </div>
  );
}

const barClass = css`
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  width: 100%;
  min-height: 3.2rem;
  margin: 0 0 0.8rem;
  padding: 0 0.2rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1rem;
    margin-bottom: 0.6rem;
  }
`;

const statusClass = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--tw-muted, #64748b);
  font-size: max(1.25rem, 12.5px);
  font-variant-numeric: tabular-nums;
`;

const outcomeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  font-weight: 700;
  color: #15803d;
  animation: homeRefreshOutcomeIn 0.18s ease-out;
  &[data-kind='fresh'] {
    color: #1d4ed8;
  }
  @keyframes homeRefreshOutcomeIn {
    from {
      opacity: 0;
      transform: translateY(2px);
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

const refreshButtonClass = css`
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  height: 3rem;
  padding: 0 1rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 8px;
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink, #0f172a);
  font-family: var(--tw-font-ui, inherit);
  font-size: max(1.25rem, 12.5px);
  font-weight: 700;
  cursor: pointer;
  touch-action: manipulation;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
  svg {
    font-size: 0.95em;
    color: var(--tw-muted, #64748b);
  }
  @media (hover: hover) and (pointer: fine) {
    &:not(:disabled):hover {
      border-color: var(--ui-border-strong, #cbd5e1);
      background: #f8fafc;
    }
  }
  &:active:not(:disabled) {
    background: #f1f5f9;
  }
  &:focus-visible {
    outline: 2px solid rgba(37, 99, 235, 0.45);
    outline-offset: 2px;
  }
  &:disabled {
    cursor: default;
    color: var(--tw-muted, #64748b);
  }
`;
