import React from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import type { QuestAnswer, QuestFormat, QuestQuestion } from './types';
import MultiTapQuestion from './MultiTapQuestion';

// The obstacle's question in its own type (Mikey 10-10: "obstacles have
// identities"). Fill the gap stays in MarbleRunScreen; this draws the rest
// with the screen's own choice styles (cls), so every type looks one game.
export const FORMAT_INFO: Record<QuestFormat, { name: string; how: string }> = {
  blank: { name: 'Fill the gap', how: 'Pick the word that fits.' },
  which: { name: 'Which way?', how: 'Pick the sentence that is right.' },
  crack: { name: 'Spot the crack', how: 'Tap a word in the part you would change or remove to fix the sentence.' },
  fix: { name: 'Fix it', how: 'Pick what should replace the wrong part.' },
  stomp: { name: 'Stomp', how: 'Select every wrong sentence, then submit. The count varies.' },
  momentum: {
    name: 'Momentum',
    how: 'Right or wrong? Three quick calls; all three must be right.'
  },
  build: {
    name: 'Build it',
    how: 'Put the pieces in order to build the right sentence.'
  }
};

// the types answered with several taps (MultiTapQuestion)
export const MULTI_TAP = ['stomp', 'momentum', 'build'];

// the stop modifiers' names on the HUD (and the map)
export const MODIFIER_INFO: Record<
  'example' | 'combo' | 'fog' | 'chaser',
  { name: string; how: string }
> = {
  example: {
    name: 'Rule first',
    how: 'A worked example shows the rule before the questions.'
  },
  combo: {
    name: 'Streak',
    how: 'Right answers in a row fill the meter: streak XP ×3.'
  },
  fog: { name: 'Fog', how: 'The choices come out of the fog one at a time.' },
  chaser: {
    name: 'Chaser',
    how: 'Slow or wrong answers let the chaser gain. Caught = try again.'
  }
};

// The words a quick reader trips on ("wrong" vs "right", "every", "all
// three") as bold coloured pills (Mikey 10-10: these gotchas must be easy
// to notice, players don't always read the instruction carefully).
const GOTCHA = /\b(wrong|right|every|all three)\b/gi;
export function GotchaText({ text }: { text: string }) {
  const parts = text.split(GOTCHA);
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <span
            key={i}
            className={cx(
              gotchaCls,
              /wrong/i.test(part)
                ? gotchaWrongCls
                : /right/i.test(part)
                  ? gotchaRightCls
                  : gotchaAllCls
            )}
          >
            {part.toUpperCase()}
          </span>
        ) : (
          part
        )
      )}
    </>
  );
}
const gotchaCls = css`
  display: inline-block;
  padding: 0 0.45rem;
  margin: 0 0.1rem;
  border-radius: 6px;
  font-weight: 900;
  color: #fff;
  letter-spacing: 0.03em;
`;
const gotchaWrongCls = css`
  background: #e0405e;
`;
const gotchaRightCls = css`
  background: #2fa55a;
`;
const gotchaAllCls = css`
  background: #6a4ad6;
`;

export interface ChoiceClasses {
  question: string;
  choices: string;
  choice: string;
  key: string;
  right: string;
  wrong: string;
}

// A boss reuses it with its own choice style (choiceExtra) and the picks
// already crossed out (keep picking until right).
export default function FormatQuestion({
  question,
  answer,
  disabled,
  cls,
  choiceExtra,
  boss = false,
  crossed = [],
  revealed = 99,
  describedBy,
  activeReviewIndex,
  reviewIndices,
  onSelectReview,
  onPick,
  onRepeat
}: {
  question: QuestQuestion;
  answer?: QuestAnswer;
  disabled: boolean;
  cls: ChoiceClasses;
  choiceExtra?: string;
  boss?: boolean;
  crossed?: number[];
  // a several-tap answer already crossed out, entered again
  onRepeat?: () => void;
  // fog: only the first `revealed` choices are out of it yet
  revealed?: number;
  // the item's rule sign (QuestRule): read with every answer
  describedBy?: string;
  // stomp review: syncs the left sentence rows with the right explanation panel
  activeReviewIndex?: number;
  reviewIndices?: number[];
  onSelectReview?: (sentenceIndex: number) => void;
  onPick: (index: number) => void;
}) {
  const format = question.format || 'blank';
  if (MULTI_TAP.includes(format)) {
    return (
      <MultiTapQuestion
        question={question}
        answer={answer}
        disabled={disabled}
        cls={cls}
        choiceExtra={choiceExtra}
        boss={boss}
        tried={crossed}
        revealed={revealed}
        describedBy={describedBy}
        activeReviewIndex={activeReviewIndex}
        reviewIndices={reviewIndices}
        onSelectReview={onSelectReview}
        onPick={onPick}
        onRepeat={onRepeat}
      />
    );
  }
  const isRight = (i: number) =>
    !!answer &&
    answer.correctIndex != null &&
    (answer.correct ? answer.correct.includes(i) : answer.correctIndex === i);
  // a counter right but too late was no wrong pick
  const isPickedWrong = (i: number) =>
    crossed.includes(i) ||
    (!!answer &&
      !answer.isCorrect &&
      !answer.late &&
      answer.selectedIndex === i);

  if (format === 'crack') {
    return (
      <>
        <div
          className={cx(cls.question, wallCls, answer && settledWallCls)}
          role="group"
          aria-label="Tap a word in the part you would change or remove to fix the sentence"
        >
          {(question.tokens || []).map((word, i) => (
            <button
              key={i}
              className={cx(
                brickCls,
                answer && isRight(i) && cls.right,
                isPickedWrong(i) && cls.wrong
              )}
              disabled={disabled || crossed.includes(i)}
              aria-describedby={describedBy}
              onClick={() => onPick(i)}
            >
              {word}
            </button>
          ))}
        </div>
        <p
          className={css`
            font-size: max(1.3rem, calc(13 * var(--px)));
            line-height: 1.5;
            margin: 0.8rem 0 0;
          `}
        >
          For a missing word, tap either side of the gap.
        </p>
      </>
    );
  }

  return (
    <>
      {format === 'fix' && question.parts ? (
        <div className={cls.question}>
          {question.parts.before}
          <span className={jammedCls}>{question.parts.wrong}</span>
          {question.parts.after}
        </div>
      ) : format === 'which' ? null : (
        <div className={cls.question}>{question.question}</div>
      )}
      <div className={cx(cls.choices, format === 'which' && roadsCls)}>
        {question.choices.map((choice, i) => (
          <button
            key={i}
            className={cx(
              cls.choice,
              choiceExtra,
              format === 'which' && roadCls,
              isRight(i) && answer && cls.right,
              isPickedWrong(i) && cls.wrong,
              i >= revealed && foggedCls
            )}
            disabled={disabled || crossed.includes(i) || i >= revealed}
            aria-describedby={describedBy}
            onClick={() => onPick(i)}
          >
            <span className={cls.key}>{'ABCD'[i]}</span>
            {choice}
          </button>
        ))}
      </div>
    </>
  );
}

// fog: a choice still hidden in it
export const foggedCls = css`
  && {
    opacity: 0.08;
    filter: blur(2px);
  }
`;
// a sentence of tappable words, like bricks in a wall. Each brick's tap box
// (::before) fills half the gap around it, so a brick plus a row gap is a
// 44px target (40 on a phone on its side) and neighbours never overlap
// (Mikey 10-11); the bricks still wrap like words. --gy and --gx are the
// gaps the tap boxes split. Where the card's own padding is thin (phones),
// the wall keeps 8px clear at its right end, so a missed row-end brick's ✗
// badge (below) stays inside the card; it is there before any answer, so
// settling never rewraps the wall.
const wallCls = css`
  --gy: 8px;
  --gx: 6px;
  display: flex;
  flex-wrap: wrap;
  gap: var(--gy) var(--gx);
  align-items: center;
  @media (max-width: ${mobileMaxWidth}),
    (max-height: 520px) and (orientation: landscape) {
    padding-right: 8px;
  }
`;
// once the answer is in, the bricks take no more taps: on a phone the wall
// packs back to the words' own height (r23's), so a long sentence's miss
// card (its rule card and Continue) still fits one screen. A missed brick's
// ✗ badge sits in the gap after the brick, centred on it and level with the
// brick's lower half: between the brick's last letter and the next brick's
// first, and above the next row's words, so on a packed wall it covers no
// text (the usual corner badge covered the last letter: "forecas✗"). 18px
// with an 11px ✗ (Mikey's looks bar: the old settled 8px ✗ was too small);
// out of the flow, so no brick changes width.
const settledWallCls = css`
  && > button::after {
    right: calc(-11px - var(--gx) / 2);
    bottom: -7px;
    width: 14px;
    height: 14px;
    font-size: calc(11 * var(--px));
  }
  @media (max-width: ${mobileMaxWidth}),
    (max-height: 520px) and (orientation: landscape) {
    --gy: 0.6rem;
    > button {
      min-height: 0;
      /* the words' own height: only the top and bottom padding go, so no
         brick changes width and the wall never rewraps */
      padding-top: 0.15rem;
      padding-bottom: 0.15rem;
    }
  }
`;
const brickCls = css`
  position: relative;
  min-height: 36px;
  /* a one-letter word ("I", "a") is still a brick you can hit */
  min-width: 38px;
  padding: 0.5rem 0.9rem;
  border-radius: 8px;
  border: 2px solid #8a4a32;
  background: #d98663;
  color: #fff;
  font-size: inherit;
  font-weight: 800;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.3);
  box-shadow: 0 3px 0 #7a3a26;
  cursor: pointer;
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #7a3a26;
  }
  &:disabled {
    cursor: default;
  }
  /* the box is measured from inside the 2px border */
  &::before {
    content: '';
    position: absolute;
    inset: calc(var(--gy) / -2 - 2px) calc(var(--gx) / -2 - 2px);
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.4rem 0.7rem;
  }
  @media (max-height: 520px) and (orientation: landscape) {
    min-height: 32px;
    min-width: 34px;
  }
`;
// the jammed wrong part of a "fix it" sentence
const jammedCls = css`
  padding: 0 0.4rem;
  border-radius: 6px;
  background: rgba(214, 69, 69, 0.18);
  color: #c23030;
  text-decoration: line-through;
  text-decoration-thickness: 3px;
`;
// "which way?": two whole sentences, one per road, full width
const roadsCls = css`
  && {
    grid-template-columns: 1fr;
  }
`;
const roadCls = css`
  && {
    font-size: 1.6rem;
    font-weight: 700;
  }
`;
