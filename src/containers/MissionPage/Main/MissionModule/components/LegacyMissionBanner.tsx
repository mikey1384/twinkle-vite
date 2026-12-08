import React from 'react';
import Icon from '~/components/Icon';
import { borderRadius } from '~/constants/css';
import { css } from '@emotion/css';

export default function LegacyMissionBanner({
  style
}: {
  style?: React.CSSProperties;
}) {
  return (
    <div
      data-testid="legacy-mission-banner"
      className={css`
        display: flex;
        align-items: center;
        gap: 1.2rem;
        width: 100%;
        padding: 1.4rem 1.8rem;
        margin-bottom: 1.6rem;
        background: #f1f5f9;
        border: 1px solid #cbd5e1;
        border-radius: ${borderRadius};
        color: #334155;
      `}
      style={style}
    >
      <span
        className={css`
          width: 3.6rem;
          height: 3.6rem;
          border-radius: 10px;
          background: #e2e8f0;
          color: #475569;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          font-size: 1.6rem;
          flex: 0 0 auto;
        `}
      >
        <Icon icon="archive" />
      </span>
      <div>
        <div
          className={css`
            font-size: 1.6rem;
            font-weight: 700;
            color: #0f172a;
            line-height: 1.3;
          `}
        >
          Legacy Mission
        </div>
        <div
          className={css`
            font-size: 1.4rem;
            color: #475569;
            margin-top: 0.2rem;
            line-height: 1.45;
          `}
        >
          This mission is no longer available for completion.
        </div>
      </div>
    </div>
  );
}
