import React, { useId } from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';

// One closed line per advanced topic: the title says what's inside and the
// summary gives the short answer, so opening it is a choice.
export default function TradeFold({
  title,
  summary,
  highlight,
  open,
  onToggle,
  children
}: {
  title: string;
  summary?: React.ReactNode;
  highlight?: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  const bodyId = useId();
  return (
    <div className={foldCls}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={onToggle}
      >
        <span className="fold-title">{title}</span>
        {summary && (
          <span className={cx('fold-summary', highlight && 'is-good')}>
            {summary}
          </span>
        )}
        <Icon icon={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      <div id={bodyId} className="fold-body" hidden={!open}>
        {open && children}
      </div>
    </div>
  );
}

const foldCls = css`
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 10px;
  min-width: 0;
  > button {
    display: flex;
    align-items: center;
    gap: 10px;
    width: 100%;
    min-height: 48px;
    padding: 8px 12px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    color: #0f172a;
    font: inherit;
    font-size: 14px;
    text-align: left;
    cursor: pointer;
    &:focus-visible {
      outline: 2px solid var(--tw-accent, var(--ah-accent, #418ceb));
      outline-offset: -2px;
    }
    svg {
      flex-shrink: 0;
      color: #64748b;
      font-size: 12px;
    }
  }
  .fold-title {
    flex: 1 1 auto;
    font-weight: 700;
  }
  .fold-summary {
    font-size: 13px;
    color: #64748b;
    text-align: right;
    &.is-good {
      font-weight: 700;
      color: #15803d;
    }
  }
  .fold-body:not([hidden]) {
    padding: 4px 12px 12px;
  }
`;
