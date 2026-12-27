import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import { useAppContext } from '~/contexts';
import { messageOf } from './shared';
import type { StartedRound } from './types';

interface Answered {
  picked: number;
  correct: boolean;
  key: number;
  explanation?: string;
  done: boolean;
  score: number;
}

// Pick an answer, see at once whether it was right, go on.
export default function ChoiceRound({
  round,
  againLabel,
  onAgain
}: {
  round: StartedRound;
  againLabel: string;
  onAgain: () => void;
}) {
  const answerLearnerRound = useAppContext(
    (v) => v.requestHelpers.answerLearnerRound
  );
  const [index, setIndex] = useState(0);
  const [answered, setAnswered] = useState<Answered | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [score, setScore] = useState<number | null>(null);
  const current = round.questions?.[index];

  if (score !== null) {
    return (
      <section className={box} role="status">
        <h2>
          {score} of {round.total} right
        </h2>
        <Button color="logoBlue" onClick={onAgain}>
          {againLabel}
        </Button>
      </section>
    );
  }
  if (!current) return null;
  return (
    <section className={box}>
      <small>
        Question {index + 1} of {round.total}
      </small>
      <h2>{current.question}</h2>
      <div className={choices}>
        {current.choices.map((choice, i) => (
          <button
            key={i}
            type="button"
            disabled={busy || !!answered}
            className={cx(
              answered?.key === i && 'right',
              answered && !answered.correct && answered.picked === i && 'wrong'
            )}
            onClick={() => handlePick(i)}
          >
            {choice}
          </button>
        ))}
      </div>
      <div role="status">
        {answered && (
          <p>
            <b>{answered.correct ? 'Right!' : 'Not this time.'}</b>{' '}
            {answered.explanation}
          </p>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {answered && (
        <Button color="logoBlue" onClick={handleNext}>
          {answered.done ? 'See how I did' : 'Next'}
        </Button>
      )}
    </section>
  );

  async function handlePick(picked: number) {
    if (busy || answered) return;
    setBusy(true);
    setError('');
    try {
      const result = await answerLearnerRound({
        roundId: round.roundId,
        index,
        answer: picked
      });
      setAnswered({ ...result, picked });
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  }

  function handleNext() {
    if (answered?.done) {
      setScore(answered.score);
      return;
    }
    setAnswered(null);
    setIndex((i) => i + 1);
  }
}

const box = css`
  max-width: 64rem;
  h2 {
    margin: 0.6rem 0 1.6rem;
    font-size: 2rem;
    line-height: 1.5;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  small {
    font-size: 1.4rem;
    color: #5b6b7f;
  }
  p {
    margin: 0 0 1.6rem;
  }
`;
const choices = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  margin-bottom: 1.6rem;
  button {
    padding: 1.2rem 1.6rem;
    border: 1px solid var(--ui-border);
    border-radius: 1rem;
    background: #fff;
    font-size: 1.7rem;
    line-height: 1.4;
    text-align: left;
    color: inherit;
    cursor: pointer;
    overflow-wrap: anywhere;
    &:hover:not(:disabled) {
      border-color: #418cec;
    }
    &:disabled {
      cursor: default;
      color: inherit;
    }
    &.right {
      border-color: #1f9d55;
      background: #e8f7ee;
    }
    &.wrong {
      border-color: #d64545;
      background: #fdecec;
    }
  }
`;
