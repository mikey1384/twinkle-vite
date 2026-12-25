import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Button from '~/components/Button';
import { useKeyContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { KARMA_ITEM_EMBLEMS } from '~/containers/Home/Store/karmaItemEmblems';
import { INK, LINE, SOFT } from '~/containers/Mission/Main/styles';
import { mobileMaxWidth } from '~/constants/css';
import { StarterPicks } from '../TwinkleStore/StarterPickStep';
import GuideLine from './GuideLine';
import Quiz from './Quiz';
import Tasks, { taskDone } from './Tasks';
import { choice, message } from './styles';
import type { Chapter, KarmaInfo } from './api';

export const KARMA_STEPS = ['why', 'lift', 'use', 'grow'];

const GOLD = '#e3a800';
const box = css`
  margin: 0 0 1.6rem;
  padding: 1.2rem 1.4rem;
  border: 2px solid ${GOLD};
  border-radius: 10px;
  background: #fff6d8;
  color: ${INK};
  font-weight: 700;
`;
const list = css`
  margin: 0 0 1.6rem;
  padding: 0;
  list-style: none;
  color: ${INK};
  li {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 1.6rem;
    padding: 0.9rem 0;
    border-bottom: 1px solid ${LINE};
  }
  b {
    flex-shrink: 0;
  }
`;
const goalRow = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  img {
    width: 4.8rem;
    height: 4.8rem;
    flex-shrink: 0;
    border-radius: 8px;
  }
  b,
  small {
    display: block;
  }
  small {
    font-size: 1.4rem;
    font-weight: 400;
    color: ${SOFT};
  }
  > b {
    flex-shrink: 0;
    margin-left: auto;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: 1.4rem;
    }
  }
`;
const plural = (karma: number) => `${addCommasToNumber(karma)} KP`;

// Good Karma: why anyone would want it comes first, then they earn it, use it and
// see how it grows. The words' numbers come from the server.
export default function KarmaStep({
  chapter,
  karma,
  busy,
  onRefresh,
  onFinish
}: {
  chapter: Chapter;
  karma: KarmaInfo;
  busy: boolean;
  onRefresh: () => void;
  onFinish: (answer: any) => Promise<{ error: string; wrong?: string[] }>;
}) {
  const myKarma = useKeyContext((v) => v.myState.karmaPoints);
  const [part, setPart] = useState(0);
  const [goal, setGoal] = useState(karma.goal);
  const [choices, setChoices] = useState<Record<string, number>>({});
  const [wrong, setWrong] = useState<string[]>([]);
  const [error, setError] = useState('');
  const topRef = useRef<HTMLDivElement | null>(null);
  const picksRef = useRef<HTMLDivElement | null>(null);
  const wanted = karma.goals.find((one) => one.key === (karma.goal || goal));
  const tasks = chapter.tasks || [];
  const ready = tasks.every(taskDone);

  // a note's Karma can land a moment after it is sent
  const seenKarma = useRef(myKarma);
  useEffect(() => {
    if (seenKarma.current === myKarma) return;
    seenKarma.current = myKarma;
    if (!chapter.completed) onRefresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myKarma]);

  if (chapter.completed) {
    return (
      <>
        <p style={{ fontWeight: 700, color: '#1c6b2d' }}>You finished this step.</p>
        {(chapter.key === 'why' || chapter.key === 'grow') && wanted && progress()}
      </>
    );
  }

  if (chapter.key === 'why') {
    return (
      <div ref={topRef} style={{ scrollMarginTop: '16rem' }}>
        {part === 0 && (
          <>
            <GuideLine>You know XP and Coins. KP is different. It stands for Karma Points, and you get it when you lift someone else up.</GuideLine>
            <ul className={list}>
              <li>
                <b>XP</b> <span>shows how much you’ve done</span>
              </li>
              <li>
                <b>Coins</b> <span>are for spending</span>
              </li>
              <li>
                <b>KP</b> <span>shows how much good you’ve done for others</span>
              </li>
            </ul>
            {next('Why would I want KP?')}
          </>
        )}
        {part === 1 && (
          <>
            <GuideLine>KP opens things that XP and Coins can’t. Which one do you want most?</GuideLine>
            <div role="radiogroup" aria-label="Which one do you want most?" style={{ marginBottom: '1.8rem' }}>
              {karma.goals.map((one) => (
                <button
                  key={one.key}
                  type="button"
                  role="radio"
                  aria-checked={goal === one.key}
                  className={choice}
                  onClick={() => setGoal(one.key)}
                >
                  <span className={goalRow}>
                    <img src={KARMA_ITEM_EMBLEMS[one.key]} alt="" />
                    <span>
                      <b>{one.title}</b>
                      <small>{one.does}</small>
                    </span>
                    <b>{plural(one.karma)}</b>
                  </span>
                </button>
              ))}
            </div>
            {next('That’s the one', !goal)}
          </>
        )}
        {part === 2 && (
          <>
            <GuideLine>Good pick. And here’s the best part: you never spend KP.</GuideLine>
            {wanted && (
              <div className={box}>
                When you reach {plural(wanted.karma)}, you can unlock “{wanted.title}”. You still have all {plural(wanted.karma)}, so they
                count toward the next one too.
              </div>
            )}
            <p>
              It’s good for the other person too. When you write a thoughtful note about someone’s post, they can earn{' '}
              {addCommasToNumber(karma.authorXp)} XP.
            </p>
            {next('Got it')}
          </>
        )}
        {part === 3 && (
          <>
            <GuideLine>Let’s see if you’ve got it. XP, Coins or KP?</GuideLine>
            {questions()}
            {finish()}
          </>
        )}
      </div>
    );
  }

  if (chapter.key === 'lift') {
    return (
      <>
        <GuideLine>Real members made these. Find one that deserves more readers, press its heart to recommend it, and say why.</GuideLine>
        <Tasks
          tasks={tasks}
          onGo={() => picksRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}
        />
        <div className={box}>
          You have {plural(karma.points)}.
          <div style={{ fontWeight: 400 }}>
            Your first recommendation ever earns {plural(karma.firstPick)}. A thoughtful note earns {plural(karma.note)}. Say what stood out to you.
          </div>
        </div>
        {!ready && (
          <div ref={picksRef} style={{ marginBottom: '1.8rem', scrollMarginTop: '7rem' }}>
            <StarterPicks onNoteSaved={onRefresh} />
          </div>
        )}
        {finish()}
      </>
    );
  }

  if (chapter.key === 'use') {
    return (
      <>
        <GuideLine>
          {ready
            ? 'See? You opened something, and your KP is all still there.'
            : 'Time to use it. Open Reward Boost, then look at your KP.'}
        </GuideLine>
        <div className={box}>
          {ready
            ? `Reward Boost needed ${plural(karma.boost)}. You still have ${plural(karma.points)}.`
            : `You have ${plural(karma.points)}. Reward Boost needs ${plural(karma.boost)}. It gives you more XP and Coins from XP Videos.`}
        </div>
        {!ready && karma.points < karma.boost && (
          <p>You need {plural(karma.boost - karma.points)} more. Recommend another post on Home and say why.</p>
        )}
        <Tasks tasks={tasks} guide="karma-use" />
        {finish()}
      </>
    );
  }

  return (
    <>
      <GuideLine>You’ve started. Here’s how to keep it growing.</GuideLine>
      {wanted && progress()}
      <ul className={list}>
        {karma.ways.map((way) => (
          <li key={way.does}>
            <span>{way.does}</span> <b>+{plural(way.karma)}</b>
          </li>
        ))}
      </ul>
      {questions()}
      {finish()}
    </>
  );

  function next(label: string, disabled = false) {
    return (
      <Button
        color="theme"
        variant="solid"
        disabled={disabled}
        onClick={() => {
          setPart(part + 1);
          setTimeout(() => topRef.current?.scrollIntoView({ block: 'nearest' }), 50);
        }}
      >
        {label}
      </Button>
    );
  }

  // how close they are to what they picked in the first step
  function progress() {
    const { key, title, karma: needs } = wanted!;
    const there = karma.points >= needs;
    return (
      <div className={box}>
        <span className={goalRow}>
          <img src={KARMA_ITEM_EMBLEMS[key]} alt="" />
          <span style={{ flex: 1, minWidth: 0 }}>
            <b>{there ? `You can unlock “${title}” in Settings!` : `You picked “${title}”`}</b>
            <small>
              {there ? `It needs ${plural(needs)}. You have ${addCommasToNumber(karma.points)}.` : `${addCommasToNumber(karma.points)} of ${plural(needs)}`}
            </small>
          </span>
        </span>
        <div
          role="progressbar"
          aria-label={title}
          aria-valuenow={Math.min(karma.points, needs)}
          aria-valuemax={needs}
          style={{ height: '1.2rem', marginTop: '1rem', borderRadius: 6, background: '#eadfb4', overflow: 'hidden' }}
        >
          <div style={{ width: `${Math.min(100, (karma.points / needs) * 100)}%`, height: '100%', background: GOLD }} />
        </div>
      </div>
    );
  }

  function questions() {
    return (
      <Quiz
        questions={chapter.questions || []}
        picked={choices}
        wrong={wrong}
        guideAt={wrong[0]}
        guide={<GuideLine hint>{error}</GuideLine>}
        onPick={(id, index) => {
          setChoices((prev) => ({ ...prev, [id]: index }));
          setWrong((prev) => prev.filter((one) => one !== id));
        }}
      />
    );
  }

  function finish() {
    return (
      <>
        <Button
          color={ready ? 'theme' : 'neutral'}
          tone="raised"
          variant={ready ? 'solid' : 'outline'}
          loading={busy}
          onClick={async () => {
            const result = await onFinish({ choices, goal });
            setError(result.error);
            setWrong(result.wrong || []);
          }}
        >
          Finish this step
        </Button>
        {error && !wrong.length && (
          <p role="alert" className={message} style={{ color: '#b3261e' }}>
            {error}
          </p>
        )}
      </>
    );
  }
}
