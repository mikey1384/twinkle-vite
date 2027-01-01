import { faArrowDownToBracket } from '@fortawesome/pro-solid-svg-icons/faArrowDownToBracket';
import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';

export type State =
  | 'checking'
  | 'behind'
  | 'busy'
  | 'updating'
  | 'current'
  | 'overlap'
  | 'mainBlocked'
  | 'failed'
  | 'unknown';

const messages = {
  checking: ['Checking Main…', ''],
  behind: [
    'Main has updates',
    'Bring the latest changes into your branch. Main stays unchanged.'
  ],
  busy: ['Your helper is working', 'You can update when your helper finishes.'],
  mainBlocked: [
    'Main needs a fix first',
    'Check again once the project owner has resolved the overlap.'
  ],
  updating: ['Updating your branch…', ''],
  current: ['Up to date with Main', ''],
  overlap: [
    'Changes overlap',
    'Review the changes in your branch before continuing.'
  ],
  failed: ['Couldn’t confirm the update', 'Check again before updating.'],
  unknown: ['Couldn’t check Main', '']
};

export default function BranchMainStatus({
  status,
  onUpdate,
  onCheck,
  onOpen
}: {
  status: State;
  onUpdate: () => void;
  onCheck: () => void;
  onOpen: () => void;
}) {
  const [title, description] = messages[status];
  const busy = status === 'checking' || status === 'updating';
  const current = status === 'current';
  const review = status === 'overlap';
  const retry =
    status === 'unknown' || status === 'failed' || status === 'mainBlocked';
  const icon = current
    ? 'check-circle'
    : review || retry
      ? 'exclamation-circle'
      : busy
        ? 'spinner'
        : status === 'busy'
          ? 'clock'
          : faArrowDownToBracket;

  return (
    <div className={statusRowClass} data-state={status}>
      <div
        className="branch-copy"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        <span className="branch-glyph" aria-hidden="true">
          <Icon icon={icon} spin={busy} />
        </span>
        <div>
          <strong>{title}</strong>
          {description && (
            <span className="branch-description">{description}</span>
          )}
        </div>
      </div>
      {current || retry ? (
        <button
          className="recheck"
          type="button"
          onClick={onCheck}
          aria-label={current ? 'Check for updates from Main' : undefined}
          title="Check for updates from Main"
        >
          <Icon icon="redo" />{' '}
          {status === 'unknown' ? 'Try again' : 'Check again'}
        </button>
      ) : status === 'behind' || review ? (
        <button type="button" onClick={review ? onOpen : onUpdate}>
          {review ? 'Review in branch' : 'Update from Main'}
        </button>
      ) : null}
    </div>
  );
}

// Also the look of the bar that publishes Main (ProjectUpdateBar).
export const statusRowClass = css`
  --ink: #193976;
  --tone: #2254c5;
  --tint: #f1f6ff;
  --edge: #dbe8fe;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 1.25rem;
  background: var(--tint);
  color: var(--ink);
  border-top: 1px solid var(--edge);
  font-size: 1.3rem;
  line-height: 1.33;
  .branch-copy {
    display: flex;
    align-items: center;
    gap: 0.9rem;
    min-width: 0;
  }
  strong {
    display: block;
    font-size: 1.4rem;
    font-weight: 750;
  }
  .branch-glyph {
    display: grid;
    flex: none;
    place-items: center;
    width: 3.2rem;
    height: 3.2rem;
    border-radius: 50%;
    color: var(--tone);
    background: #deebff;
    font-size: 1.56rem;
  }
  .branch-description {
    display: block;
    font-size: 1.25rem;
    margin-top: 0.15rem;
    color: #415875;
  }
  button {
    appearance: none;
    cursor: pointer;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.55rem;
    padding: 0.7rem 1.25rem;
    min-height: 3.5rem;
    border-radius: 12px;
    border: 1px solid #1949b3;
    background: #2259d4;
    color: white;
    box-shadow: 0 2px 0 #193c91;
    font: inherit;
    font-size: 1.3rem;
    font-weight: 700;
    white-space: nowrap;
    &:hover {
      background: #1549bd;
    }
    &:disabled {
      pointer-events: none;
      opacity: 0.65;
    }
    &:focus-visible {
      outline: 3px solid #7e40d2;
      outline-offset: 2px;
    }
    &:active {
      transform: translateY(1px);
      box-shadow: none;
    }
  }
  &[data-state='current'],
  &[data-state='checking'],
  &[data-state='updating'],
  &[data-state='unknown'] {
    padding-block: 0.1rem;
    min-height: 3.75rem;
    .branch-glyph {
      width: auto;
      height: auto;
      background: transparent;
      font-size: 1.4rem;
    }
    strong {
      font-size: 1.25rem;
      font-weight: 650;
    }
    .branch-copy {
      gap: 0.6rem;
    }
  }
  &[data-state='current'] {
    --ink: #16623f;
    --tone: #17824e;
    --edge: #e2eee9;
    --tint: #f6fbf8;
  }
  &[data-state='overlap'],
  &[data-state='mainBlocked'],
  &[data-state='unknown'],
  &[data-state='failed'] {
    --ink: #79440a;
    --tone: #995511;
    --edge: #f5e3b7;
    --tint: #fffaed;
    .branch-glyph {
      background: #ffefc9;
    }
  }
  button.recheck {
    color: #435a78;
    background: transparent;
    border: 0;
    box-shadow: none;
    padding: 0.5rem 0.55rem;
    font-size: 1.19rem;
    font-weight: 650;
    &:hover {
      background: #e4edf6;
    }
  }
  @container (max-width: 610px) {
    padding: 0.8rem 0.95rem;
    gap: 0.7rem;
    .branch-copy {
      gap: 0.65rem;
    }
    .branch-description {
      display: none;
    }
    .branch-glyph {
      width: auto;
      height: auto;
      background: transparent !important;
      font-size: 1.35rem;
    }
    strong {
      font-size: 1.28rem;
    }
    button {
      min-height: 44px;
      font-size: 1.22rem;
      padding: 0.55rem 0.95rem;
    }
    &[data-state='busy'] .branch-description {
      display: block;
    }
  }
  @container (max-width: 314px) {
    flex-wrap: wrap;
    &:is([data-state='behind'], [data-state='overlap']) button {
      width: 100%;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    svg {
      animation: none;
    }
  }
`;
