import React from 'react';
import { css, cx, keyframes } from '@emotion/css';
import { PAPER } from './paperTheme';

const barSheen = keyframes`
  0% {
    transform: translateX(-120%);
  }
  100% {
    transform: translateX(220%);
  }
`;

const barBreathe = keyframes`
  0%, 100% {
    opacity: 0.88;
  }
  50% {
    opacity: 1;
  }
`;

const trackPulse = keyframes`
  0%, 100% {
    opacity: 0.22;
  }
  50% {
    opacity: 0.52;
  }
`;

const rootCls = css`
  width: 100%;
`;

const labelCls = css`
  margin-bottom: 0.5rem;
  font-size: 1.2rem;
  font-weight: 600;
  color: ${PAPER.inkSoft};
`;

const labelCompleteCls = css`
  color: ${PAPER.done};
`;

const trackCls = css`
  position: relative;
  height: 6px;
  border-radius: 999px;
  background: ${PAPER.paperDeep};
  overflow: hidden;
`;

const trackWaitingCls = css`
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: 999px;
    background: ${PAPER.accentSoft};
    animation: ${trackPulse} 1.8s ease-in-out infinite;
  }
  @media (prefers-reduced-motion: reduce) {
    &::before {
      animation: none;
      opacity: 0.35;
    }
  }
`;

const fillCls = css`
  position: relative;
  height: 100%;
  border-radius: 999px;
  background: ${PAPER.accent};
  overflow: hidden;
  transition:
    width 0.65s cubic-bezier(0.22, 1, 0.36, 1),
    background-color 0.25s ease;
  @media (prefers-reduced-motion: reduce) {
    transition:
      width 0.15s linear,
      background-color 0.15s ease;
  }
`;

const fillCompleteCls = css`
  background: ${PAPER.done};
`;

const fillActiveCls = css`
  animation: ${barBreathe} 2.4s ease-in-out infinite;
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    width: 48%;
    border-radius: 999px;
    background: linear-gradient(
      90deg,
      rgba(255, 253, 248, 0) 0%,
      rgba(255, 253, 248, 0.38) 50%,
      rgba(255, 253, 248, 0) 100%
    );
    animation: ${barSheen} 2.4s ease-in-out infinite;
    pointer-events: none;
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    &::after {
      display: none;
    }
  }
`;

// A slim progress line in Daily Reflection's paper style (replaces the
// site-wide coloured ProgressBar inside the page).
export default function PaperProgress({
  progress,
  label,
  complete = false,
  active = false
}: {
  progress: number;
  label?: React.ReactNode;
  complete?: boolean;
  active?: boolean;
}) {
  const clamped = Math.max(0, Math.min(100, Number(progress) || 0));
  const isAnimating = active && !complete && clamped < 100;

  return (
    <div className={rootCls}>
      {label && (
        <div className={cx(labelCls, complete && labelCompleteCls)}>
          {label}
        </div>
      )}
      <div
        className={cx(trackCls, isAnimating && clamped === 0 && trackWaitingCls)}
        role="progressbar"
        aria-valuenow={Math.round(clamped)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className={cx(
            fillCls,
            complete && fillCompleteCls,
            isAnimating && clamped > 0 && fillActiveCls
          )}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
