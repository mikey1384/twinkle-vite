import React from 'react';
import { css } from '@emotion/css';

const noticeClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: calc(8 * var(--px));
  margin-top: calc(8 * var(--px));
  padding: calc(7 * var(--px)) calc(11 * var(--px));
  border-radius: calc(10 * var(--px));
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-well, #f8fafc);
  color: var(--tw-body, #334155);
  font-family: var(--tw-font-ui, 'Inter', sans-serif);
  font-size: calc(12.5 * var(--px));
  line-height: 1.4;
`;

const dismissBtnClass = css`
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--tw-muted, #64748b);
  font-family: inherit;
  font-size: calc(12 * var(--px));
  font-weight: 600;
  cursor: pointer;
  padding: calc(2 * var(--px)) calc(6 * var(--px));
  border-radius: calc(6 * var(--px));
  flex-shrink: 0;
  &:hover {
    background: var(--tw-well-hover, #f1f5f9);
    color: var(--tw-ink, #0f172a);
  }
`;

export default function RecommendNotice({
  message,
  onDismiss,
  style
}: {
  message: string;
  onDismiss: () => void;
  style?: React.CSSProperties;
}) {
  if (!message) return null;
  return (
    <div
      className={noticeClass}
      style={style}
      role="status"
      data-feed-card-interactive="true"
      onClick={(e) => e.stopPropagation()}
    >
      <span>{message}</span>
      <button type="button" className={dismissBtnClass} onClick={onDismiss}>
        Dismiss
      </button>
    </div>
  );
}
