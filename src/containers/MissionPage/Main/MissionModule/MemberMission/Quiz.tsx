import React from 'react';
import { choice } from './styles';
import { Color } from '~/constants/css';
import type { QuizQuestion } from './api';

export default function Quiz({
  questions,
  picked,
  wrong,
  guide,
  guideAt,
  onPick
}: {
  questions: QuizQuestion[];
  picked: Record<string, number>;
  wrong: string[];
  // the guide speaks inside this question
  guide?: React.ReactNode;
  guideAt?: string;
  onPick: (id: string, index: number) => void;
}) {
  return (
    <>
      {questions.map((question, number) => (
        <div
          key={question.id}
          role="radiogroup"
          aria-label={question.ask}
          style={{ marginBottom: '2rem' }}
        >
          <b style={{ color: Color.black() }}>
            {number + 1}. {question.ask}
          </b>
          {guideAt === question.id && <div style={{ marginTop: '1rem' }}>{guide}</div>}
          {wrong.includes(question.id) && guideAt !== question.id && (
            <div style={{ color: '#b3261e', fontWeight: 700 }}>
              Think about this one again.
            </div>
          )}
          {question.choices.map((label, index) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={picked[question.id] === index}
              className={choice}
              onClick={() => onPick(question.id, index)}
            >
              {label}
            </button>
          ))}
        </div>
      ))}
    </>
  );
}
