import { css, cx } from '@emotion/css';
import React, { useEffect, useRef } from 'react';
import { MeaningText, WordMeaningView } from './WordMeaning';

export interface LastWordChallenge {
  words: Array<{ word: string; shown: string }>;
  limitMs: number;
  // How long ago the server opened it (a reloaded page resumes the clock).
  agoMs?: number;
}

export interface LastWordResult {
  // The choices: 0 both right, 1 only the first, 2 only the second, 3 neither.
  picked: number | null;
  correctIndex: number;
  correct: boolean;
  timedOut: boolean;
  words: Array<{ word: string; shown: string; right: boolean; meaning?: WordMeaningView }>;
  aegisShielded?: boolean;
}

const PIXEL_FONT = "'Press Start 2P', monospace";
// A tap meant for the screen before this one never answers it.
const ARM_MS = 400;
const CHOICES = [0, 1, 2, 3];

// A regular's last word: two hard words with a meaning each, and one choice
// about both. Afterwards both real meanings stay up until Next.
export default function LastWordWindow({
  challenge,
  result,
  danger,
  aftermath,
  busy,
  onAnswer,
  onContinue
}: {
  challenge: LastWordChallenge | null;
  result: LastWordResult | null;
  // What a miss would do, and what it did.
  danger?: string;
  aftermath?: string;
  busy: boolean;
  onAnswer: (answer: number, elapsedMs: number) => void;
  onContinue: () => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const shownAt = useRef(0);
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;

  useEffect(() => {
    if (!challenge) return;
    shownAt.current = Date.now();
    boxRef.current?.scrollIntoView?.({ block: 'nearest' });
    const left = Math.max(0, challenge.limitMs - (challenge.agoMs || 0));
    const timer = window.setTimeout(() => onAnswerRef.current(-1, challenge.limitMs), left);
    return () => window.clearTimeout(timer);
  }, [challenge]);

  const words = (result || challenge)?.words || [];
  if (words.length < 2) return null;
  const left = challenge ? Math.max(0, challenge.limitMs - (challenge.agoMs || 0)) : 0;

  const cards = result
    ? result.words.map((entry, i) => (
        <div key={entry.word} className={cardCls} data-testid="battle-last-word-meaning">
          <div className={shownCls}>
            <span className={cx(pillCls, entry.right ? rightPillCls : wrongPillCls)}>{entry.right ? 'RIGHT' : 'WRONG'}</span>
            <span className={shownTextCls}>
              <b className={nameCls[i]}>{entry.word.toUpperCase()}</b>: {entry.shown}
            </span>
          </div>
          {entry.meaning && <MeaningText meaning={entry.meaning} />}
        </div>
      ))
    : words.map(({ word, shown }, i) => (
        <div key={word} className={cardCls}>
          <div className={cx(wordCls, nameCls[i])}>{word.toUpperCase()}</div>
          <div className={meaningCls}>{shown}</div>
        </div>
      ));

  return (
    <div ref={boxRef} className={windowCls} data-testid="battle-last-word">
      <div role="status">
        <div className={cx(headCls, result && !result.correct && headHitCls)}>
          {result
            ? result.correct
              ? 'RIGHT! YOU KNEW BOTH'
              : `${result.timedOut ? 'TOO SLOW!' : 'MISSED!'} DESPERATION ATTACK!`
            : 'LAST WORD! ARE THESE MEANINGS RIGHT?'}
        </div>
        {!result && danger && (
          <div className={dangerCls} data-testid="battle-last-word-danger">
            {danger}
          </div>
        )}
        {result && !result.correct && aftermath && (
          <div className={aftermathCls} data-testid="battle-last-word-aftermath">
            {aftermath}
          </div>
        )}
      </div>
      {!result && (
        <div className={timerCls} aria-hidden>
          <div
            className={timerFillCls}
            style={{ animationDuration: `${left}ms`, animationPlayState: busy ? 'paused' : 'running' }}
          />
        </div>
      )}
      {!result && cards}
      <div className={choicesCls}>
        {CHOICES.map((i) => {
          const isRight = result?.correctIndex === i;
          const isPick = result?.picked === i;
          // Once it is over, only the right choice and the member's own stay.
          if (result && !isRight && !isPick) return null;
          return (
            <button
              key={i}
              type="button"
              data-testid={`battle-last-word-${i}`}
              className={cx(choiceCls, isRight && choiceRightCls, isPick && !isRight && choiceWrongCls)}
              disabled={busy || !!result}
              onClick={() => {
                const elapsed = Date.now() - shownAt.current;
                if (elapsed >= ARM_MS) onAnswer(i, elapsed + (challenge?.agoMs || 0));
              }}
            >
              {i === 0 || i === 3 ? (
                <>
                  <b>BOTH</b> are <span className={cx(pillCls, i ? wrongPillCls : rightPillCls)}>{i ? 'WRONG' : 'RIGHT'}</span>
                </>
              ) : (
                <>
                  Only <b className={nameCls[i - 1]}>{words[i - 1].word.toUpperCase()}</b> is{' '}
                  <span className={cx(pillCls, rightPillCls)}>RIGHT</span>
                </>
              )}
              {result && <span className={markCls}>{isRight ? '✓' : '✗ your pick'}</span>}
            </button>
          );
        })}
      </div>
      {result && cards}
      {result && (
        <button type="button" className={continueCls} onClick={onContinue} data-testid="battle-last-word-continue">
          Next →
        </button>
      )}
    </div>
  );
}

const windowCls = css`
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  background: #0f0b1a;
  border: 3px solid #c27bff;
  color: #fff;
  @media (max-width: 480px) {
    gap: 7px;
    padding: 9px;
  }
`;
const headCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  line-height: 1.5;
  color: #ffd34d;
  @media (max-width: 480px) {
    font-size: 10px;
  }
`;
const headHitCls = css`
  color: #ff8095;
`;
const dangerCls = css`
  margin-top: 5px;
  padding: 4px 9px;
  font-size: 15px;
  font-weight: bold;
  line-height: 1.35;
  color: #fff;
  background: #a3122f;
  @media (max-width: 480px) {
    font-size: 14px;
  }
`;
const aftermathCls = css`
  margin-top: 4px;
  font-size: 15px;
  font-weight: bold;
  line-height: 1.4;
`;
const timerCls = css`
  height: 9px;
  border: 2px solid #fff;
  overflow: hidden;
`;
const timerFillCls = css`
  height: 100%;
  background: #c27bff;
  transform-origin: left;
  animation: lastWordClock linear forwards;
  @keyframes lastWordClock {
    from {
      transform: scaleX(1);
    }
    to {
      transform: scaleX(0);
    }
  }
`;
const cardCls = css`
  padding: 8px 11px;
  background: #171126;
  border: 2px solid #3a3150;
`;
const wordCls = css`
  font-size: 18px;
  font-weight: bold;
  overflow-wrap: anywhere;
`;
// Each word keeps its own colour in the choices.
const nameCls = [
  css`
    color: #7fd0ff;
    overflow-wrap: anywhere;
  `,
  css`
    color: #ffb36b;
    overflow-wrap: anywhere;
  `
];
const meaningCls = css`
  margin-top: 2px;
  font-size: 15px;
  line-height: 1.4;
  overflow-wrap: anywhere;
`;
const shownCls = css`
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin-bottom: 7px;
  padding-bottom: 7px;
  font-size: 14px;
  line-height: 1.4;
  color: #cfc7e6;
  border-bottom: 2px dashed #3a3150;
`;
const shownTextCls = css`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
`;
const pillCls = css`
  flex: none;
  display: inline-block;
  padding: 1px 7px;
  font-size: 13px;
  font-weight: bold;
  line-height: 1.5;
  white-space: nowrap;
`;
const rightPillCls = css`
  color: #06210f;
  background: #5ee38a;
`;
const wrongPillCls = css`
  color: #fff;
  background: #d92b4c;
`;
const choicesCls = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  @media (max-width: 480px) {
    grid-template-columns: 1fr;
    gap: 6px;
  }
`;
const choiceCls = css`
  min-height: 44px;
  padding: 7px 12px;
  text-align: left;
  font-size: 15px;
  line-height: 1.5;
  color: #fff;
  background: #1e1830;
  border: 2px solid #5b4a8a;
  cursor: pointer;
  touch-action: manipulation;
  overflow-wrap: anywhere;
  &:disabled {
    cursor: default;
  }
`;
const choiceRightCls = css`
  border-color: #3ad16f;
  background: #173d2a;
`;
const choiceWrongCls = css`
  border-color: #ff3b5c;
  background: #4a1626;
`;
const markCls = css`
  float: right;
  font-weight: bold;
`;
const continueCls = css`
  position: sticky;
  bottom: 0;
  min-height: 44px;
  padding: 10px;
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #fff;
  cursor: pointer;
  touch-action: manipulation;
`;
