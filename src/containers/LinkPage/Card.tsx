import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export default function Card({
  children,
  style,
  edgeToEdgeOnMobile = true,
  noShadow = false
}: {
  children: React.ReactNode;
  style?: React.CSSProperties;
  edgeToEdgeOnMobile?: boolean;
  noShadow?: boolean;
}) {
  return (
    <div
      className={css`
        background-color: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 14px;
        ${noShadow
          ? ''
          : 'box-shadow: 0 1px 3px rgba(15, 23, 42, 0.04);'}
        @media (max-width: ${mobileMaxWidth}) {
          ${edgeToEdgeOnMobile
            ? 'border-left: 0; border-right: 0; border-radius: 0; box-shadow: none;'
            : ''}
        }
      `}
      style={style}
    >
      {children}
    </div>
  );
}
