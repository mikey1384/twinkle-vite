import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import { Color } from '~/constants/css';

const srOnlyClass = css`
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

export default function DraftSaveIndicator({
  savingState,
  compact = false,
  className,
  style
}: {
  savingState: 'idle' | 'saved';
  compact?: boolean;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [visible, setVisible] = useState(savingState !== 'idle');

  useEffect(() => {
    if (savingState !== 'idle') {
      setVisible(true);
    } else {
      const timer = setTimeout(() => setVisible(false), 1000);
      return () => clearTimeout(timer);
    }
  }, [savingState]);

  if (compact) {
    return (
      <span
        aria-live="polite"
        data-draft-status
        data-visible={visible ? 'true' : 'false'}
        style={style}
        className={cx(
          css`
            display: inline-block;
            min-width: 0;
            max-width: 100%;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
            font-size: calc(12 * var(--px));
            font-weight: 600;
            color: #94a3b8;
            transition: opacity 0.28s ease;
            opacity: ${visible ? 1 : 0};
            pointer-events: none;
          `,
          className
        )}
      >
        <span aria-hidden="true">✓ Saved</span>
        <span className={srOnlyClass}>{visible ? 'Draft saved' : ''}</span>
      </span>
    );
  }

  return (
    <div
      aria-live="polite"
      data-draft-status
      data-visible={visible ? 'true' : 'false'}
      style={style}
      className={cx(
        css`
          display: flex;
          align-items: center;
          min-width: 0;
          font-size: 1.3rem;
          color: ${Color.lightGray()};
          transition: opacity 0.3s ease-in-out;
          opacity: ${visible ? 1 : 0};
          pointer-events: none;
        `,
        className
      )}
    >
      <span aria-hidden="true">Draft saved</span>
      <span className={srOnlyClass}>{visible ? 'Draft saved' : ''}</span>
    </div>
  );
}
