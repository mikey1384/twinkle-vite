import React from 'react';
import Icon from '~/components/Icon';
import { choice, oddWhy, tickBox } from './styles';
import { Color } from '~/constants/css';
import type { QuizQuestion } from './api';

// One question and its answers
export default function Quiz({
  question,
  picked,
  odd,
  onPick
}: {
  question: QuizQuestion;
  picked: number[];
  // picks that don't belong, with why
  odd: Record<number, string>;
  onPick: (index: number) => void;
}) {
  const { id, ask, choices, many } = question;
  return (
    <div
      data-question={id}
      data-welcome-tour={`quiz-${id}`}
      style={{ marginBottom: '2rem', scrollMargin: '9rem' }}
    >
      <div role={many ? 'group' : 'radiogroup'} aria-label={ask}>
        <b style={{ color: Color.black() }}>{ask}</b>
        {choices.map((label, index) => {
          const on = picked.includes(index);
          const why = on ? odd[index] : undefined;
          return (
            <button
              key={label}
              type="button"
              role={many ? 'checkbox' : 'radio'}
              aria-checked={on}
              className={choice}
              data-odd={why === undefined ? undefined : ''}
              style={many ? { display: 'flex', alignItems: 'center', gap: '1.2rem' } : undefined}
              onClick={() => onPick(index)}
            >
              {many && (
                <span className={tickBox} aria-hidden="true">
                  {on && <Icon icon={why === undefined ? 'check' : 'times'} />}
                </span>
              )}
              <span>
                {label}
                {why && <span className={oddWhy}>{why}</span>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
