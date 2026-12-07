import React, { useEffect, useState } from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import PaperProgress from '../PaperProgress';
import {
  PAPER,
  paperSecondaryButtonCls,
  paperWorkingDotsCls
} from '../paperTheme';
import { DAILY_QUESTION_STAGE_REASSURANCE_DELAY_MS } from './constants';

const containerCls = css`
  min-height: 360px;
  padding: 3rem 2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.6rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 2.6rem 1.4rem;
    gap: 1.4rem;
  }
`;

const titleCls = css`
  margin: 0;
  max-width: calc(440 * var(--px));
  font-family: ${PAPER.serif};
  font-size: 2.2rem;
  line-height: 1.35;
  color: ${PAPER.ink};
  text-align: center;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.9rem;
  }
`;

const progressWrapCls = css`
  width: 100%;
  max-width: calc(420 * var(--px));
`;

const reassuranceCls = css`
  margin: -0.4rem 0 0;
  max-width: calc(420 * var(--px));
  font-family: ${PAPER.serif};
  font-style: italic;
  font-size: 1.4rem;
  line-height: 1.5;
  color: ${PAPER.inkSoft};
  text-align: center;
  opacity: 0;
  visibility: hidden;
  transform: translateY(4px);
  transition:
    opacity 0.45s ease-out,
    transform 0.45s ease-out,
    visibility 0.45s ease-out;
  pointer-events: none;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
  @media (prefers-reduced-motion: reduce) {
    transform: none;
    transition:
      opacity 0.15s ease-out,
      visibility 0.15s ease-out;
  }
`;

const reassuranceVisibleCls = css`
  opacity: 1;
  visibility: visible;
  transform: translateY(0);
`;

const slowActionWrapCls = css`
  margin-top: 0.2rem;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.9rem;
`;

const slowActionTextCls = css`
  margin: 0;
  max-width: calc(420 * var(--px));
  font-family: ${PAPER.serif};
  font-style: italic;
  font-size: 1.4rem;
  line-height: 1.5;
  color: ${PAPER.inkSoft};
  text-align: center;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.3rem;
  }
`;

const srOnlyCls = css`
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

// Loading and grading in Daily Reflection's paper style: what is happening,
// in a calm serif line, over a slim progress line.
export default function ProgressScreen({
  text,
  progress,
  stageKey,
  reassuranceText,
  reassuranceDelayMs = DAILY_QUESTION_STAGE_REASSURANCE_DELAY_MS,
  slowActionVisible = false,
  slowActionText,
  slowActionLabel = 'Try again',
  onSlowAction
}: {
  text: string;
  progress: number;
  stageKey?: string | number;
  reassuranceText?: string;
  reassuranceDelayMs?: number;
  slowActionVisible?: boolean;
  slowActionText?: string;
  slowActionLabel?: string;
  onSlowAction?: () => void;
}) {
  const clamped = Math.max(0, Math.min(100, Number(progress) || 0));
  const isComplete = clamped >= 100;
  const effectiveStageKey = stageKey !== undefined ? stageKey : text;
  const [showReassurance, setShowReassurance] = useState(false);

  useEffect(() => {
    setShowReassurance(false);
    if (!reassuranceText || isComplete || reassuranceDelayMs <= 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setShowReassurance(true);
    }, reassuranceDelayMs);
    return () => {
      window.clearTimeout(timer);
    };
  }, [effectiveStageKey, reassuranceText, reassuranceDelayMs, isComplete]);

  const showSlowAction = Boolean(
    slowActionVisible && onSlowAction && !isComplete
  );
  const isReassuranceVisible = Boolean(
    reassuranceText && showReassurance && !isComplete && !showSlowAction
  );

  return (
    <div className={containerCls}>
      <span className={paperWorkingDotsCls} aria-hidden="true">
        <span />
        <span />
        <span />
      </span>
      {/* Dedicated span wrappers shield dynamic text updates from mobile
          in-app auto-translators (e.g. Naver/Chrome) that wrap bare text
          nodes in <font> elements. */}
      <p className={titleCls}>
        <span>{text}</span>
      </p>
      <div className={progressWrapCls}>
        <PaperProgress progress={clamped} active={!isComplete} />
      </div>
      {showSlowAction ? (
        <div className={slowActionWrapCls}>
          {slowActionText ? (
            <p className={slowActionTextCls}>
              <span>{slowActionText}</span>
            </p>
          ) : null}
          <button
            type="button"
            className={paperSecondaryButtonCls}
            onClick={onSlowAction}
          >
            <span>{slowActionLabel}</span>
          </button>
        </div>
      ) : reassuranceText ? (
        <>
          <p
            className={cx(
              reassuranceCls,
              isReassuranceVisible && reassuranceVisibleCls
            )}
            aria-hidden="true"
          >
            <span>{reassuranceText}</span>
          </p>
          <span className={srOnlyCls} aria-live="polite">
            <span>{isReassuranceVisible ? reassuranceText : ''}</span>
          </span>
        </>
      ) : null}
    </div>
  );
}
