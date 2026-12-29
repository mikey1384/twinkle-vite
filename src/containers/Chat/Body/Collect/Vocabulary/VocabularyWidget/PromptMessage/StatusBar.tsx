import { css, keyframes } from '@emotion/css';
import React from 'react';
import { mobileMaxWidth } from '~/constants/css';
import Starman, { starmanText } from '../../Starman';

const pop = keyframes`
  0% { transform: scale(0.6); }
  60% { transform: scale(1.1); }
  100% { transform: scale(1); }
`;

interface StatusBarProps {
  message: string;
  background: string | { [key: string]: string | undefined };
  // nobody has found this word yet
  discovery?: boolean;
}

export default function StatusBar({ message, background, discovery }: StatusBarProps) {
  return (
    <div
      className={css`
        position: relative;
        flex-shrink: 0;
        width: 100%;
        font-size: 2rem;
        font-weight: bold;
        color: #fff;
        padding: 2rem;
        display: flex;
        justify-content: center;
        align-items: center;
        min-height: 9rem;
        text-align: center;
        line-height: 1.6;
        transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);

        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.5rem;
          min-height: 8rem;
          padding: 1.5rem;
          line-height: 1.5;
        }
      `}
      style={{
        ...(typeof background === 'string' ? { background } : background)
      }}
    >
      {discovery ? (
        <>
          <Starman stars />
          <span
            className={`${starmanText} ${css`
              padding: 0 2rem;
              font-size: 1.2em;
              overflow-wrap: anywhere;
              animation: ${pop} 0.45s ease-out;
              @media (prefers-reduced-motion: reduce) {
                animation: none;
              }
            `}`}
          >
            {message}
          </span>
        </>
      ) : (
        message
      )}
    </div>
  );
}
