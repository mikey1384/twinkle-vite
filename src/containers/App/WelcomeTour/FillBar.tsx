import React from 'react';
import { css } from '@emotion/css';

export default function FillBar({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(value, max)}
      style={{ flex: 1, minWidth: '8rem', height: '1.2rem', borderRadius: 999, overflow: 'hidden', background: '#dfe4ec' }}
    >
      <div
        className={css`
          width: 100%;
          height: 100%;
          border-radius: 999px;
          transition: transform 0.3s ease-out;
          @media (prefers-reduced-motion: reduce) {
            transition: none;
          }
        `}
        style={{ background: color, transform: `translateX(${(Math.min(1, value / max) - 1) * 100}%)` }}
      />
    </div>
  );
}
