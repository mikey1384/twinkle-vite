import { css, cx } from '@emotion/css';
import React, { useEffect, useRef } from 'react';
import { MeaningPanel, WordMeaningView } from './WordMeaning';

export interface ParryChallenge {
  word: string;
  choices: string[];
  limitMs: number;
  // How long ago the server opened it (a reloaded page resumes the clock).
  agoMs?: number;
}

export interface ParryResult {
  word: string;
  correct: boolean;
  timedOut: boolean;
  choices: string[];
  correctIndex: number;
  aegisShielded?: boolean;
  meaning?: WordMeaningView;
}

const PIXEL_FONT = "'Press Start 2P', monospace";
// A tap meant for the screen before this one never answers the parry.
const ARM_MS = 200;

// The surprise parry's own command window: one word, two meanings, a few
// seconds. Then the word's full meaning stays until Next.
export default function ParryWindow({
  challenge,
  result,
  busy,
  onAnswer,
  onContinue
}: {
  challenge: ParryChallenge | null;
  result: ParryResult | null;
  busy: boolean;
  onAnswer: (answer: number, elapsedMs: number) => void;
  onContinue: () => void;
}) {
  const shownAt = useRef(0);
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;

  useEffect(() => {
    if (!challenge) return;
    shownAt.current = Date.now();
    const left = Math.max(0, challenge.limitMs - (challenge.agoMs || 0));
    const timer = window.setTimeout(() => onAnswerRef.current(-1, challenge.limitMs), left);
    return () => window.clearTimeout(timer);
  }, [challenge]);

  const word = (result || challenge)?.word || '';
  const choices = (result || challenge)?.choices || [];
  if (!word) return null;
  const left = challenge ? Math.max(0, challenge.limitMs - (challenge.agoMs || 0)) : 0;

  return (
    <div className={windowCls} data-testid="battle-parry">
      <div className={headCls} role="status">
        {result ? (result.correct ? 'PARRIED!' : result.timedOut ? 'TOO SLOW!' : 'MISSED!') : 'PARRY! WHICH MEANING?'}
      </div>
      {!result && challenge && (
        <div className={timerCls} aria-hidden>
          <div
            className={timerFillCls}
            style={{
              animationDuration: `${left}ms`,
              animationPlayState: busy ? 'paused' : 'running'
            }}
          />
        </div>
      )}
      <div className={wordCls}>{word.toUpperCase()}</div>
      {choices.map((choice, i) => (
        <button
          key={choice}
          type="button"
          className={cx(
            choiceCls,
            result && i === result.correctIndex && rightCls,
            result && i !== result.correctIndex && dimCls
          )}
          disabled={busy || !!result}
          onClick={() => {
            const elapsed = Date.now() - shownAt.current;
            if (elapsed >= ARM_MS) onAnswer(i, elapsed + (challenge?.agoMs || 0));
          }}
        >
          {choice}
        </button>
      ))}
      {result?.meaning && <MeaningPanel meaning={result.meaning} />}
      {result && (!result.correct || result.meaning) && (
        <button type="button" className={continueCls} onClick={onContinue} data-testid="battle-parry-continue">
          Next →
        </button>
      )}
    </div>
  );
}

const windowCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding: 1.2rem;
  background: #0f0b1a;
  border: 3px solid #ff5a4a;
  color: #fff;
`;
const headCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 1.2rem;
  line-height: 1.5;
  color: #ffd24a;
`;
const timerCls = css`
  height: 1rem;
  border: 2px solid #fff;
  overflow: hidden;
`;
const timerFillCls = css`
  height: 100%;
  background: #ff5a4a;
  transform-origin: left;
  animation: parryClock linear forwards;
  @keyframes parryClock {
    from {
      transform: scaleX(1);
    }
    to {
      transform: scaleX(0);
    }
  }
`;
const wordCls = css`
  font-size: 2rem;
  font-weight: bold;
  overflow-wrap: anywhere;
`;
const choiceCls = css`
  min-height: 4.8rem;
  padding: 1rem 1.2rem;
  text-align: left;
  font-size: 1.6rem;
  line-height: 1.35;
  color: #fff;
  background: #1e1830;
  border: 2px solid #5b4a8a;
  cursor: pointer;
  touch-action: manipulation;
  &:disabled {
    cursor: default;
  }
`;
const rightCls = css`
  border-color: #56e07a;
  background: #143a22;
`;
const dimCls = css`
  color: #b9b3c9;
`;
const continueCls = css`
  position: sticky;
  bottom: 0;
  min-height: 4.4rem;
  padding: 1rem;
  font-family: ${PIXEL_FONT};
  font-size: 1.2rem;
  color: #0f0b1a;
  background: #ffd24a;
  border: 2px solid #fff;
  cursor: pointer;
  touch-action: manipulation;
`;
