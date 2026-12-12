import React, { useEffect, useState } from 'react';
import { css, cx, keyframes } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import type { QuestAnswer, QuestQuestion } from './types';
import { GotchaText, foggedCls, type ChoiceClasses } from './FormatQuestion';

// The several-tap question types (Mikey 10-10): each sends one number once
// the taps are done, and the server grades it.
//   stomp    — mark every wrong sentence, then submit the set. Legacy
//              questions still submit when their disclosed count is reached.
//   momentum — three sentences one after another, a quick Right/Wrong call
//              on each (a bit mask of the ones called right)
//   build    — tap the chunks in order (the tapped order in base n)
// Keyboard: 1–4 mark and Enter submits (stomp); 1 or ← Right, 2 or → Wrong (momentum); 1–6
// place a chunk and Backspace takes the last one back (build).

export function encodeOrder(sequence: number[], n: number) {
  return sequence.reduce((value, p) => value * n + p, 0);
}
export function decodeOrder(value: number, n: number) {
  const sequence: number[] = [];
  for (let i = 0; i < n; i++) {
    sequence.unshift(value % n);
    value = Math.floor(value / n);
  }
  return sequence;
}
const bit = (mask: number, i: number) => !!(mask & (1 << i));

// The learner's own answer, shown beside the key once the question settles
// (a several-tap answer is a whole set of taps, so the key alone would erase
// it): a miss's taps, or at a boss the last wrong try before the right one.
// None when a counter's clock ran out.
export function ownAnswer(answer: QuestAnswer | undefined, tried: number[]) {
  if (!answer || answer.correctIndex == null) return null;
  if (answer.isCorrect) return tried.length ? tried[tried.length - 1] : null;
  return answer.selectedIndex >= 0 ? answer.selectedIndex : null;
}
const capitalized = (text: string) =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

export default function MultiTapQuestion({
  question,
  answer,
  disabled,
  cls,
  choiceExtra,
  boss = false,
  tried = [],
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
  // a boss's wrong tries so far: each one starts the taps over, and the
  // same answer again starts them over without sending it (the boss
  // already crossed it out)
  tried?: number[];
  // fog: stomp's sentences come out one at a time
  revealed?: number;
  // the item's rule sign (QuestRule): read with every answer
  describedBy?: string;
  // stomp review: highlights & lets clicks switch the right explanation panel
  activeReviewIndex?: number;
  reviewIndices?: number[];
  onSelectReview?: (sentenceIndex: number) => void;
  onPick: (index: number) => void;
  onRepeat?: () => void;
}) {
  // a fresh set of taps for each question, and again after a wrong try
  const [marks, setMarks] = useState<number[]>([]);
  const attempt = tried.length;
  useEffect(() => setMarks([]), [question.position, attempt]);
  function submit(value: number) {
    if (tried.includes(value)) {
      setMarks([]);
      onRepeat?.();
      return;
    }
    onPick(value);
  }
  const format = question.format;
  const settled = !!answer && answer.correctIndex != null;
  const own = ownAnswer(answer, tried);
  // a right answer's earlier try is told apart from the learner's miss
  const who = answer?.isCorrect ? 'Your last try' : 'You';
  const n =
    format === 'build' ? question.tokens?.length || 0 : question.choices.length;
  const canSubmit = !disabled && !settled && marks.length > 0 && revealed >= n;
  function submitStomp() {
    if (canSubmit) submit(marks.reduce((mask, m) => mask | (1 << m), 0));
  }

  function tap(i: number) {
    if (disabled || settled) return;
    if (format === 'stomp' && i >= revealed) return;
    if (format === 'stomp') {
      const next = marks.includes(i)
        ? marks.filter((m) => m !== i)
        : [...marks, i];
      setMarks(next);
      if (!question.manualSubmit && next.length === (question.targets || n - 1))
        submit(next.reduce((mask, m) => mask | (1 << m), 0));
    } else if (format === 'momentum') {
      // marks: one entry per sentence called, 1 = right, 0 = wrong
      const next = [...marks, i];
      setMarks(next);
      if (next.length === n)
        submit(
          next.reduce((mask, call, k) => (call ? mask | (1 << k) : mask), 0)
        );
    } else if (format === 'build') {
      if (marks.includes(i)) return;
      const next = [...marks, i];
      setMarks(next);
      if (next.length === n) submit(encodeOrder(next, n));
    }
  }

  useEffect(() => {
    if (disabled || settled) return;
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && /INPUT|TEXTAREA/.test(target.tagName)) return;
      if (format === 'stomp' && question.manualSubmit && e.key === 'Enter') {
        // Focused buttons keep their native keyboard activation.
        if (target?.closest('button') || e.repeat) return;
        e.preventDefault();
        submitStomp();
        return;
      }
      const digit = '123456'.indexOf(e.key);
      if (format === 'momentum') {
        if (e.key === '1' || e.key === 'ArrowLeft') tap(1);
        else if (e.key === '2' || e.key === 'ArrowRight') tap(0);
        else return;
      } else if (format === 'build' && e.key === 'Backspace') {
        setMarks((m) => m.slice(0, -1));
      } else if (digit >= 0 && digit < n) tap(digit);
      else return;
      e.preventDefault();
    }
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  if (format === 'stomp') {
    const wrongMask = settled ? Number(answer!.correctIndex) : 0;
    return (
      <>
        <div className={stompHeaderCls}>
          <div className={stompPromptCls}>
            <span>
              <GotchaText
                text={
                  question.manualSubmit
                    ? 'Select every wrong sentence'
                    : `Stomp the ${question.targets || n - 1} wrong ones`
                }
              />
            </span>
            {question.manualSubmit && !settled && (
              <span className={stompHintCls}>Count varies · then submit</span>
            )}
          </div>
          {!settled && (
            <span
              className={cx(
                stompCountCls,
                boss && bossStompCountCls,
                marks.length > 0 &&
                  (boss ? bossStompCountOnCls : stompCountOnCls)
              )}
            >
              {question.manualSubmit
                ? `${marks.length} selected`
                : `${marks.length}/${question.targets || n - 1}`}
            </span>
          )}
        </div>
        <div className={cx(cls.choices, stackCls)}>
          {question.choices.map((sentence, i) => {
            // the learner stomped a right one or left a wrong one standing
            const off = own != null && bit(own, i) !== bit(wrongMask, i);
            const isReviewable =
              settled && !!onSelectReview && !!reviewIndices?.includes(i);
            const isInspecting = isReviewable && activeReviewIndex === i;
            // Mikey 12-12: no line through the words (it hid the sentence
            // he wanted to cross-check); a pressed-in card and a tag say it
            const isMarked = !settled && marks.includes(i);
            // a wrong sentence the learner dealt with (a miss stays red)
            const isSettledWrong =
              settled && bit(wrongMask, i) && !(off && !answer!.isCorrect);
            return (
              <button
                key={i}
                type="button"
                className={cx(
                  cls.choice,
                  choiceExtra,
                  sentenceCls,
                  isMarked && markedCls,
                  isMarked && boss && bossMarkedCls,
                  isSettledWrong && settledWrongCls,
                  settled && !bit(wrongMask, i) && cls.right,
                  off && !answer!.isCorrect && cls.wrong,
                  isReviewable && reviewableCls,
                  isInspecting && inspectingCls,
                  i >= revealed && foggedCls
                )}
                disabled={
                  isReviewable ? false : disabled || settled || i >= revealed
                }
                aria-pressed={settled ? undefined : marks.includes(i)}
                aria-current={isInspecting ? 'true' : undefined}
                aria-describedby={describedBy}
                onClick={() => (isReviewable ? onSelectReview?.(i) : tap(i))}
              >
                <span className={cls.key}>{i + 1}</span>
                <span className={sentenceTextCls}>
                  {sentence}
                  {off && (
                    <span className={ownTagCls}>
                      {who} {bit(own!, i) ? 'stomped it' : 'left it standing'}
                    </span>
                  )}
                </span>
                {/* aria-pressed already tells a screen reader it's marked */}
                {isMarked && (
                  <span className={cx(stompTagCls, markedTagCls)} aria-hidden>
                    Stomped
                  </span>
                )}
                {isSettledWrong && (
                  <span className={cx(stompTagCls, wrongTagCls)}>✗ Wrong</span>
                )}
              </button>
            );
          })}
        </div>
        {question.manualSubmit && !settled && (
          <button
            type="button"
            className={cx(cls.choice, choiceExtra, submitCls)}
            disabled={!canSubmit}
            onClick={submitStomp}
          >
            Submit (Enter)
          </button>
        )}
      </>
    );
  }

  if (format === 'momentum') {
    const at = Math.min(marks.length, n - 1);
    const rightMask = settled ? Number(answer!.correctIndex) : 0;
    if (settled) {
      return (
        <div className={cx(cls.choices, stackCls)}>
          {question.choices.map((sentence, i) => {
            // ✓/✗ is the key; the colour is the learner's call on it (a
            // miss's wrong call red), or the key's when there was no call
            const truth = bit(rightMask, i);
            const off = own != null && bit(own, i) !== truth;
            const green = answer!.isCorrect || (own == null ? truth : !off);
            return (
              <div
                key={i}
                className={cx(
                  cls.choice,
                  choiceExtra,
                  sentenceCls,
                  green ? cls.right : cls.wrong
                )}
              >
                <span className={cls.key}>{truth ? '✓' : '✗'}</span>
                <span>
                  {sentence}
                  {/* a miss shows every call; a right one only its
                      last try's wrong call */}
                  {own != null && (off || !answer!.isCorrect) && (
                    <span className={ownTagCls}>
                      {who} said {bit(own, i) ? 'Right' : 'Wrong'}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    return (
      <>
        <div className={callsCls} aria-hidden>
          {question.choices.map((_, i) => (
            <span
              key={i}
              className={cx(
                callDotCls,
                i < marks.length && callDoneCls,
                i === marks.length && callNowCls
              )}
            />
          ))}
        </div>
        <div className={cx(cls.question, slideCls)} key={at} aria-live="polite">
          {question.choices[at]}
        </div>
        <div className={cls.choices}>
          <button
            className={cx(cls.choice, choiceExtra)}
            disabled={disabled}
            aria-describedby={describedBy}
            onClick={() => tap(1)}
          >
            <span className={cls.key}>1</span>Right
          </button>
          <button
            className={cx(cls.choice, choiceExtra)}
            disabled={disabled}
            aria-describedby={describedBy}
            onClick={() => tap(0)}
          >
            <span className={cls.key}>2</span>Wrong
          </button>
        </div>
      </>
    );
  }

  // build
  const tokens = question.tokens || [];
  const placed = settled ? decodeOrder(Number(answer!.correctIndex), n) : marks;
  const sentenceOf = (order: number[]) =>
    order
      .map((p, k) => (k === 0 ? capitalized(tokens[p]) : tokens[p]))
      .join(' ') + (question.end || '');
  const ownBuilt =
    settled && own != null && own !== Number(answer!.correctIndex)
      ? sentenceOf(decodeOrder(own, n))
      : null;
  return (
    <>
      {ownBuilt && (
        <div className={ownLineCls}>
          <span className={ownLabelCls}>
            {answer!.isCorrect ? 'Your last try:' : 'You built:'}
          </span>{' '}
          {ownBuilt}
        </div>
      )}
      <div
        className={cx(
          cls.question,
          lineCls,
          settled && answer!.isCorrect && builtCls
        )}
      >
        {ownBuilt && <span className={ownLabelCls}>Right:</span>}
        {placed.length ? (
          placed.map((p, k) => (
            <button
              key={k}
              className={cx(chunkCls, placedCls)}
              disabled={disabled || settled}
              // take this chunk (and the ones after it) back
              onClick={() => setMarks(marks.slice(0, k))}
            >
              {/* the pieces don't show the sentence's capital: whichever
                  piece goes first takes it */}
              {k === 0 ? capitalized(tokens[p]) : tokens[p]}
            </button>
          ))
        ) : (
          <span className={hintCls}>Tap the pieces in order…</span>
        )}
        {question.end && <span className={endCls}>{question.end}</span>}
      </div>
      {!settled && (
        <div className={trayCls}>
          {tokens.map((chunk, i) => (
            <button
              key={i}
              className={cx(chunkCls, marks.includes(i) && usedCls)}
              disabled={disabled || marks.includes(i)}
              aria-describedby={describedBy}
              onClick={() => tap(i)}
            >
              <span className={chunkKeyCls}>{i + 1}</span>
              {chunk}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

// the learner's own call on a settled sentence, beside the key
const ownTagCls = css`
  display: inline-block;
  margin-left: 0.6rem;
  padding: 0 0.45rem;
  border-radius: 6px;
  background: rgba(26, 20, 38, 0.35);
  font-size: 1.1rem;
  font-weight: 800;
  white-space: nowrap;
  text-decoration: none;
`;
// Build it: what the learner built, above the right order
const ownLineCls = css`
  margin: 0.2rem 0 0.4rem;
  padding: 0.2rem 0 0.2rem 0.7rem;
  border-left: 4px solid #f0607f;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.35;
  overflow-wrap: anywhere;
  @media (max-height: 480px) {
    font-size: 1.2rem;
    margin-bottom: 0.2rem;
  }
`;
const ownLabelCls = css`
  font-size: 1.2rem;
  font-weight: 800;
  opacity: 0.75;
`;
const stompHeaderCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem 1rem;
  margin: 0.35rem 0 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    margin: 0.3rem 0 0.75rem;
  }
  @media (max-height: 520px) {
    margin: 0.2rem 0 0.5rem;
  }
`;
const stompPromptCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.75rem;
  font-size: 1.85rem;
  font-weight: 800;
  line-height: 1.35;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.65rem;
  }
  @media (max-height: 520px) {
    font-size: 1.45rem;
  }
`;
const stompHintCls = css`
  font-size: 1.25rem;
  font-weight: 600;
  opacity: 0.65;
  @media (max-height: 520px) {
    font-size: 1.15rem;
  }
`;
const stompCountCls = css`
  flex-shrink: 0;
  padding: 0.25rem 0.85rem;
  border-radius: 999px;
  background: rgba(26, 20, 38, 0.08);
  color: rgba(26, 20, 38, 0.72);
  font-size: 1.25rem;
  font-weight: 800;
  white-space: nowrap;
`;
const stompCountOnCls = css`
  background: rgba(47, 111, 209, 0.14);
  color: #1e4f9c;
`;
const bossStompCountCls = css`
  background: rgba(255, 255, 255, 0.12);
  color: rgba(243, 238, 252, 0.82);
`;
const bossStompCountOnCls = css`
  background: rgba(255, 203, 50, 0.2);
  color: #ffe380;
`;
const submitCls = css`
  && {
    align-self: center;
    justify-content: center;
    flex-shrink: 0;
    font-size: 1.4rem;
    font-weight: 900;
    margin-top: 0.5rem;
  }
`;
const stackCls = css`
  && {
    grid-template-columns: 1fr;
  }
  @media (max-height: 480px) {
    && {
      gap: 0.4rem;
    }
  }
`;
const sentenceCls = css`
  && {
    font-size: 1.5rem;
    font-weight: 700;
    text-align: left;
  }
  // phones on their side: a timed attack's sentences fit without scrolling
  @media (max-height: 480px) {
    && {
      font-size: 1.3rem;
      padding-top: 0.45rem;
      padding-bottom: 0.45rem;
      line-height: 1.25;
    }
  }
`;
// the sentence itself: never struck, faded or filtered, in any state, so
// it can always be read and checked against the explanation
const sentenceTextCls = css`
  flex: 1 1 auto;
  min-width: 0;
`;
// a marked sentence while selecting: stomped down into the board, with a
// gold rim, on a darker fill so its white text stays easy to read (the
// light blue practice card was 2.7-3.6:1; this navy is 7.9-10.4:1)
const markedCls = css`
  && {
    border-color: #ffcb32;
    background: linear-gradient(#1f4f9e, #173d80);
    box-shadow:
      inset 0 0 0 2px #ffcb32,
      0 1px 0 rgba(26, 20, 38, 0.45);
    transform: translateY(3px);
  }
  &&:active {
    transform: translateY(3px);
  }
`;
// a boss's marked card: deep wine, still its own magenta family and not
// the practice navy (white text 9.8-12.8:1)
const bossMarkedCls = css`
  && {
    background: linear-gradient(#7a1f4f, #5c1640);
  }
`;
// a wrong sentence once settled: slate, so it can't be taken for a green
// right one or a red miss, at full strength so it stays easy to read
const settledWrongCls = css`
  && {
    border-color: #3a4560;
    background: linear-gradient(#66728d, #535f7a);
    box-shadow: 0 4px 0 #2f3850;
    color: #fff;
    opacity: 1;
  }
`;
// the small tag on the card's right edge, out of the sentence's way
const stompTagCls = css`
  flex: none;
  align-self: center;
  margin-left: 0.8rem;
  padding: 0.15rem 0.55rem;
  border-radius: 6px;
  font-size: 1.05rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  line-height: 1.4;
  text-transform: uppercase;
  text-shadow: none;
  white-space: nowrap;
  @media (max-height: 480px) {
    font-size: 0.95rem;
    padding: 0.1rem 0.45rem;
  }
`;
const markedTagCls = css`
  background: #1a1426;
  color: #ffcb32;
  box-shadow: 0 2px 0 rgba(0, 0, 0, 0.35);
`;
const wrongTagCls = css`
  background: rgba(26, 20, 38, 0.55);
  color: #fff;
`;
const reviewableCls = css`
  && {
    cursor: pointer;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      filter: brightness(1.06);
    }
  }
`;
const inspectingCls = css`
  && {
    outline: 3px solid #ffcb32;
    outline-offset: 2px;
    opacity: 1;
  }
`;
const callsCls = css`
  display: flex;
  gap: 0.6rem;
  justify-content: center;
`;
const callDotCls = css`
  width: 1.2rem;
  height: 1.2rem;
  border-radius: 50%;
  background: rgba(127, 127, 160, 0.35);
`;
const callDoneCls = css`
  background: #7fd3ff;
`;
const callNowCls = css`
  background: #ffd24a;
`;
// each new sentence slides in, like the next gate on the ice
const slideIn = keyframes`
  from {
    transform: translateX(2rem);
    opacity: 0;
  }
  to {
    transform: none;
    opacity: 1;
  }
`;
const slideCls = css`
  animation: ${slideIn} 0.25s ease-out;
`;
const lineCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
  min-height: 3.6rem;
  padding: 0.6rem;
  border-radius: 10px;
  border: 2px dashed rgba(127, 127, 160, 0.5);
`;
const builtCls = css`
  border-style: solid;
  border-color: #4bd17a;
`;
const hintCls = css`
  opacity: 0.6;
  font-size: 1.4rem;
`;
// Build it's end mark: fixed after the slots, never a piece to place
const endCls = css`
  align-self: flex-end;
  font-weight: 700;
  font-size: 1.2em;
  line-height: 1;
  margin-left: -2px;
`;

const trayCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  justify-content: center;
`;
// every piece is a 40px+ tap, 44 on a phone held upright (Mikey 10-11), in
// px since a phone's rem is 8px
const chunkCls = css`
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0.6rem 1rem;
  border-radius: 10px;
  border: 2px solid #3f7f2f;
  background: #73cf57;
  color: #183a10;
  font-size: 1.5rem;
  font-weight: 800;
  box-shadow: 0 3px 0 #3f7f2f;
  cursor: pointer;
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #3f7f2f;
  }
  &:disabled {
    cursor: default;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
    font-size: 1.3rem;
    padding: 0.5rem 0.8rem;
  }
  @media (max-height: 520px) and (orientation: landscape) {
    min-height: 40px;
  }
`;
const placedCls = css`
  background: #b4ec94;
`;
const usedCls = css`
  opacity: 0.3;
`;
const chunkKeyCls = css`
  margin-right: 0.5rem;
  opacity: 0.55;
  font-size: 1.1rem;
`;
