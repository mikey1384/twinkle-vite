import { css, cx } from '@emotion/css';
import React, { useEffect, useRef, useState } from 'react';
import { MeaningText, WordMeaningView } from './WordMeaning';

export interface LastWordChallenge {
  words: Array<{ word: string; shown: string }>;
  limitMs: number;
  // How long ago the server opened it (a reloaded page resumes the clock).
  agoMs?: number;
}

export interface LastWordResult {
  // Which definitions were ticked: 0 both, 1 only the first, 2 only the second,
  // 3 neither (answerOf and wasTicked below).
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

// The server takes the ticks as one number, and gives it back the same way.
function answerOf([first, second]: boolean[]) {
  return first ? (second ? 0 : 1) : second ? 2 : 3;
}
export function wasTicked(picked: number | null, i: number) {
  return picked === 0 || picked === i + 1;
}

// A regular's last word: two hard words with a definition each. The member
// ticks every correct one (maybe neither), then presses one button. Afterwards
// both real meanings stay up until Next.
export default function LastWordWindow({
  challenge,
  result,
  aftermath,
  busy,
  onAnswer,
  onContinue
}: {
  challenge: LastWordChallenge | null;
  result: LastWordResult | null;
  // What a miss did. Never said before the answer: members learn it by playing.
  aftermath?: string;
  busy: boolean;
  onAnswer: (answer: number, elapsedMs: number) => void;
  onContinue: () => void;
}) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const shownAt = useRef(0);
  const onAnswerRef = useRef(onAnswer);
  onAnswerRef.current = onAnswer;
  const [ticked, setTicked] = useState([false, false]);
  const tickedRef = useRef(ticked);
  tickedRef.current = ticked;

  useEffect(() => {
    if (!challenge) return;
    shownAt.current = Date.now();
    setTicked([false, false]);
    boxRef.current?.scrollIntoView?.({ block: 'nearest' });
    const left = Math.max(0, challenge.limitMs - (challenge.agoMs || 0));
    // Out of time: what is ticked counts as the answer; nothing ticked is a miss.
    const timer = window.setTimeout(
      () => onAnswerRef.current(tickedRef.current.includes(true) ? answerOf(tickedRef.current) : -1, challenge.limitMs),
      left
    );
    return () => window.clearTimeout(timer);
  }, [challenge]);

  const words = (result || challenge)?.words || [];
  if (words.length < 2) return null;
  const left = challenge ? Math.max(0, challenge.limitMs - (challenge.agoMs || 0)) : 0;

  const armed = () => Date.now() - shownAt.current >= ARM_MS;

  const cards = result
    ? result.words.map((entry, i) => {
        const tick = wasTicked(result.picked, i);
        const judged = !result.timedOut && tick === entry.right;
        return (
          <div
            key={entry.word}
            className={cx(cardCls, !result.timedOut && (judged ? cardGoodCls : cardBadCls))}
            data-testid="battle-last-word-meaning"
          >
            <div className={shownCls}>
              <span className={cx(boxCls, tick && boxOnCls)} aria-label={tick ? 'You ticked it' : 'You left it unticked'} role="img">
                {tick ? '✓' : ''}
              </span>
              <span className={shownTextCls}>{entry.shown}</span>
              <span className={cx(pillCls, entry.right ? rightPillCls : wrongPillCls)}>{entry.right ? 'CORRECT' : 'NOT IT'}</span>
            </div>
            {entry.meaning ? <MeaningText meaning={entry.meaning} /> : <b>{entry.word.toUpperCase()}</b>}
          </div>
        );
      })
    : words.map(({ word, shown }, i) => (
        <button
          key={word}
          type="button"
          role="checkbox"
          aria-checked={ticked[i]}
          className={cx(cardCls, pickCls, ticked[i] && pickOnCls)}
          data-testid={`battle-last-word-pick-${i}`}
          disabled={busy}
          onClick={() => {
            if (armed()) setTicked((now) => now.map((on, j) => (j === i ? !on : on)));
          }}
        >
          <span className={cx(boxCls, ticked[i] && boxOnCls)} aria-hidden>
            {ticked[i] ? '✓' : ''}
          </span>
          <span className={shownTextCls}>
            <span className={wordCls}>{word.toUpperCase()}</span>
            <span className={meaningCls}>{shown}</span>
          </span>
        </button>
      ));

  return (
    <div ref={boxRef} className={windowCls} data-testid="battle-last-word">
      <div role="status">
        <div className={cx(headCls, result && !result.correct && headHitCls)}>
          {result
            ? result.correct
              ? 'RIGHT! YOU KNEW BOTH'
              : `${result.timedOut ? 'TOO SLOW!' : 'MISSED!'} DESPERATION ATTACK!`
            : 'LAST WORD! CHOOSE ALL THE CORRECT DEFINITIONS'}
        </div>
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
      {cards}
      {!result && (
        <button
          type="button"
          className={submitCls}
          data-testid="battle-last-word-submit"
          disabled={busy}
          onClick={() => {
            if (armed()) onAnswer(answerOf(ticked), Date.now() - shownAt.current + (challenge?.agoMs || 0));
          }}
        >
          {ticked.includes(true) ? 'Done' : 'Neither is correct'}
        </button>
      )}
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
const cardGoodCls = css`
  border-color: #3ad16f;
`;
const cardBadCls = css`
  border-color: #ff3b5c;
`;
const pickCls = css`
  display: flex;
  align-items: flex-start;
  gap: 11px;
  width: 100%;
  min-height: 44px;
  text-align: left;
  color: #fff;
  border-color: #5b4a8a;
  cursor: pointer;
  touch-action: manipulation;
  &:disabled {
    cursor: default;
  }
`;
const pickOnCls = css`
  background: #2a1d4a;
  border-color: #c27bff;
`;
const boxCls = css`
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  font-size: 17px;
  font-weight: bold;
  line-height: 1;
  border: 2px solid #8f7cc4;
`;
const boxOnCls = css`
  color: #1b0b33;
  background: #c27bff;
  border-color: #fff;
`;
const wordCls = css`
  display: block;
  font-size: 18px;
  font-weight: bold;
  overflow-wrap: anywhere;
`;
const meaningCls = css`
  display: block;
  margin-top: 2px;
  font-size: 15px;
  line-height: 1.4;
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
const submitCls = css`
  min-height: 46px;
  padding: 10px;
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  line-height: 1.4;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #fff;
  cursor: pointer;
  touch-action: manipulation;
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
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
