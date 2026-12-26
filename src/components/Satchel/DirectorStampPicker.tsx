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
import { reportStampLook } from './forgeTelemetry';

export default function DirectorStampPicker({
  stamps,
  value,
  disabled,
  replaying,
  onChange,
  onOpenExam
}: {
  stamps: DirectorStamps;
  // The stamp this forge sends: '<exam key>:<level>', or '' for none
  value: string;
  disabled: boolean;
  // The next press sends an earlier craft again, stamp and all.
  replaying: boolean;
  onChange: (stamp: string) => void;
  onOpenExam: (path: string) => void;
}) {
  // Any stamp can be looked at. Only `value` goes in the forge.
  const [viewed, setViewed] = useState('');
  const chosen = parseStamp(value, stamps);
  const shown = chosen || (replaying ? null : parseStamp(viewed, stamps));
  const state = shown && getStampState(shown.director, shown.level);

  function show(director: DirectorStampOption, level: StampLevel) {
    const stamp = `${director.examKey}:${level}`;
    reportStampLook(getStampState(director, level), level);
    setViewed(stamp);
    onChange(
      stamp !== value && getStampState(director, level) === 'ready' ? stamp : ''
    );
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
              aria-expanded={shown?.director.examKey === director.examKey}
              aria-pressed={chosen?.director.examKey === director.examKey}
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
                  aria-current={shown.level === level}
                  aria-pressed={chosen?.level === level}
                  className={levelState}
                  onClick={() => show(shown.director, level)}
                >
                  {label}
                  <small>
                    {levelState === 'ready' ? 'Ready' : levelState === 'used' ? 'Used' : 'Locked'}
                  </small>
                </button>
              );
            })}
          </div>
          <p>
            {shown.level === 'gold'
              ? `${shown.director.name} becomes the star of the picture, in place of the word’s monster.`
              : `The word’s monster holds ${shown.director.looks[shown.level]}.`}{' '}
            {chosen && `This adds ${stamps.cost.required} ${stamps.cost.name}.`}
          </p>
          {chosen && !replaying && (
            <p>
              {shown.director.gold
                ? 'You mastered this exam, so your stamps never run out.'
                : 'This stamp works once.'}
              {shown.level === 'gold' && ' This card can’t be made into an emoji.'}
            </p>
          )}
          {!chosen && state === 'ready' && (
            <p>You have this stamp, but this card won’t use it. Press {shown.label} to add it.</p>
          )}
          {!chosen && state === 'used' && (
            <p>
              You already used this stamp, so the next card is forged without it.
              Master the exam to use every stamp again.
            </p>
          )}
          {!chosen && state === 'locked' && (
            <p>
              {shown.level === 'gold'
                ? 'Master this exam in the Arena to earn the Gold Stamp. It never runs out.'
                : `Win a battle on this exam’s ${shown.label} level without Zero or Ciel to earn this stamp.`}{' '}
              <button
                type="button"
                className="ds-link"
                disabled={disabled}
                onClick={() => onOpenExam(arenaExamPath(shown.director.examKey))}
              >
                Go to the exam
              </button>{' '}
              Until then, this card is forged without it.
            </p>
          )}
        </>
      ) : replaying ? null : (
        <p>Dress the monster as an exam director. You earn stamps by beating their exams in the Arena.</p>
      )}
      {replaying && (
        <p>
          {chosen
            ? 'Your last craft used this stamp. Retry sends that same craft, so the stamp can’t be changed now.'
            : 'Your last craft had no stamp. Retry sends that same craft, so a stamp can’t be added now.'}
        </p>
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
    &[aria-expanded='true'],
    &[aria-current='true'] {
      border-color: #475569;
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
  /* Phones, and the narrower Trade window on them: labels stay inside. Kept
     after the rules it changes, or they would win. */
  @media (max-width: 400px) {
    .ds-directors,
    .ds-levels {
      gap: 4px;
    }
    .ds-directors button {
      padding: 5px 0;
    }
    span {
      font-size: 11px;
    }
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
