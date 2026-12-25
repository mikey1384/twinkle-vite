import React, { useState } from 'react';
import { css, cx } from '@emotion/css';
import { arenaExamPath } from '~/helpers/arenaActivity';
import {
  getStampState,
  parseStamp,
  STAMP_LEVELS,
  type DirectorStampOption,
  type DirectorStamps,
  type StampLevel
} from './directorStamps';

export default function DirectorStampPicker({
  stamps,
  value,
  disabled,
  onChange,
  onOpenExam
}: {
  stamps: DirectorStamps;
  // '<exam key>:<level>', or '' for no stamp
  value: string;
  disabled: boolean;
  onChange: (stamp: string) => void;
  onOpenExam: (path: string) => void;
}) {
  // A stamp that isn't ready can be looked at, but never goes in the forge.
  const [viewed, setViewed] = useState('');
  const shown = parseStamp(value || viewed, stamps);
  const state = shown && getStampState(shown.director, shown.level);

  function show(director: DirectorStampOption, level: StampLevel) {
    const stamp = `${director.examKey}:${level}`;
    setViewed(stamp);
    onChange(getStampState(director, level) === 'ready' ? stamp : '');
  }

  function pickDirector(director: DirectorStampOption) {
    if (shown?.director.examKey === director.examKey) {
      setViewed('');
      onChange('');
      return;
    }
    const best = [...STAMP_LEVELS]
      .reverse()
      .find(({ level }) => getStampState(director, level) === 'ready');
    show(director, best?.level || 'easy');
  }

  return (
    <div className={boxCls} role="group" aria-label="Director Stamp (optional)">
      <div className="ds-title">Director Stamp (optional)</div>
      <div className="ds-directors">
        {stamps.directors.map((director) => {
          const ready = director.stamps.filter((stamp) => stamp.state === 'ready').length;
          const status = director.gold ? 'Gold' : ready ? `${ready} ready` : 'None';
          return (
            <button
              key={director.examKey}
              type="button"
              disabled={disabled}
              aria-pressed={shown?.director.examKey === director.examKey}
              aria-label={`${director.name}, ${status === 'None' ? 'no stamps ready' : status}`}
              className={cx(!director.gold && !ready && 'empty')}
              onClick={() => pickDirector(director)}
            >
              <img
                src={`/img/arena/boss-expressions/${director.examKey}-respect.webp`}
                alt=""
                loading="lazy"
              />
              <span>{status}</span>
            </button>
          );
        })}
      </div>
      {shown ? (
        <>
          <div className="ds-name">{shown.director.name}</div>
          <div className="ds-levels">
            {STAMP_LEVELS.map(({ level, label }) => {
              const levelState = getStampState(shown.director, level);
              return (
                <button
                  key={level}
                  type="button"
                  disabled={disabled}
                  aria-pressed={shown.level === level}
                  className={levelState}
                  onClick={() => show(shown.director, level)}
                >
                  {label}
                  <small>
                    {levelState === 'ready' ? 'Ready' : levelState === 'used' ? 'Used' : 'Not earned'}
                  </small>
                </button>
              );
            })}
          </div>
          <p>
            {shown.level === 'gold'
              ? `${shown.director.name} becomes the star of the picture, in place of the word’s monster.`
              : `The word’s monster holds ${shown.director.looks[shown.level]}.`}{' '}
            {state === 'ready' && `This adds ${stamps.cost.required} ${stamps.cost.name}.`}
          </p>
          {state === 'ready' && (
            <p>
              {shown.director.gold
                ? 'You mastered this exam, so your stamps never run out.'
                : 'This stamp works once.'}
              {shown.level === 'gold' && ' This card can’t be made into an emoji.'}
            </p>
          )}
          {state === 'used' && (
            <p>
              You already used this stamp, so this card is forged without one.
              Master the exam to use every stamp again.
            </p>
          )}
          {state === 'locked' && (
            <p>
              {shown.level === 'gold'
                ? 'Master this exam in the Arena to earn the Gold Stamp. It never runs out.'
                : `Win a battle on this exam’s ${shown.label} level without Zero or Ciel to earn this stamp.`}{' '}
              <button
                type="button"
                className="ds-link"
                onClick={() => onOpenExam(arenaExamPath(shown.director.examKey))}
              >
                Go to the exam
              </button>{' '}
              Until then, this card is forged without it.
            </p>
          )}
        </>
      ) : (
        <p>Dress the monster as an exam director. You earn stamps by beating their exams in the Arena.</p>
      )}
    </div>
  );
}

const boxCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  .ds-title,
  .ds-name {
    font-size: 13px;
    font-weight: 700;
    color: #334155;
  }
  .ds-name {
    font-size: 14px;
    color: #0f172a;
  }
  p {
    margin: 0;
    font-size: 13px;
    line-height: 1.45;
    color: #475569;
  }
  .ds-directors,
  .ds-levels {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 6px;
  }
  .ds-levels {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 3px;
    min-width: 0;
    min-height: 44px;
    padding: 5px 2px;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    background: #ffffff;
    color: #0f172a;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    &:hover:not(:disabled) {
      border-color: #94a3b8;
    }
    &[aria-pressed='true'] {
      border-color: #2563eb;
      box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.14);
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
    }
    &:disabled {
      cursor: not-allowed;
    }
  }
  .ds-link {
    display: inline;
    min-height: 0;
    padding: 4px 0;
    border: 0;
    background: none;
    color: #1d4ed8;
    text-decoration: underline;
  }
  img {
    width: 100%;
    max-width: 56px;
    aspect-ratio: 1;
    object-fit: cover;
    border-radius: 7px;
  }
  span,
  small {
    font-size: 12px;
    font-weight: 700;
    color: #15803d;
    white-space: nowrap;
  }
  .empty img {
    filter: grayscale(1);
    opacity: 0.6;
  }
  .empty span,
  .locked,
  .locked small,
  .used,
  .used small {
    color: #64748b;
  }
`;
