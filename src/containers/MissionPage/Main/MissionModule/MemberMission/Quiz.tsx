import React from 'react';
import Icon from '~/components/Icon';
import { choice, tickBox } from './styles';
import { Color } from '~/constants/css';
import type { QuizQuestion } from './api';

export default function Quiz({
  questions,
  picked,
  wrong,
  hints,
  guide,
  guideAt,
  onPick
}: {
  questions: QuizQuestion[];
  picked: Record<string, number | number[]>;
  wrong: string[];
  // what a wrong one still needs
  hints?: Record<string, string>;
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
          data-question={question.id}
          role={question.many ? 'group' : 'radiogroup'}
          aria-label={question.ask}
          style={{ marginBottom: '2rem', scrollMargin: '9rem' }}
        >
          <b style={{ color: Color.black() }}>
            {number + 1}. {question.ask}
          </b>
          {guideAt === question.id && <div style={{ marginTop: '1rem' }}>{guide}</div>}
          {wrong.includes(question.id) && guideAt !== question.id && (
            <div style={{ color: hints?.[question.id] ? '#1f5fc4' : '#b3261e', fontWeight: 700 }}>
              {hints?.[question.id] || 'Think about this one again.'}
            </div>
          )}
          {question.choices.map((label, index) => {
            const mine = picked[question.id];
            const on = Array.isArray(mine) ? mine.includes(index) : mine === index;
            return (
              <button
                key={label}
                type="button"
                role={question.many ? 'checkbox' : 'radio'}
                aria-checked={on}
                className={choice}
                style={question.many ? { display: 'flex', alignItems: 'center', gap: '1.2rem' } : undefined}
                onClick={() => onPick(question.id, index)}
              >
                {question.many && (
                  <span className={tickBox} aria-hidden="true">
                    {on && <Icon icon="check" />}
                  </span>
                )}
                {label}
              </button>
            );
          })}
        </div>
      ))}
    </>
  );
}
