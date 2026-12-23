import QuestQuestionReview from '../Review/QuestQuestionReview';
import { FORMAT_INFO } from './FormatQuestion';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import type { QuestAnswer, QuestResult } from './types';
import QuestMarble from './QuestMarble';
import { GOLD_STREAK, answerLooks, bestStreak } from './marbleLooks';
import { reviewList, withForgiven } from './reviewList';
import PixelIcon from './PixelIcon';
import { VICTORY_TRACK, playMusic, stopMusic } from './MarbleRun/music';
import ChallengeModal from '../Review/ChallengeModal';
import useChallengeReviews from '../Review/useChallengeReviews';
import {
  challengeReviewLabel,
  isChallengeReviewSettled,
  getSavedChallengeReview,
  type ChallengeReview
} from '../Review/challengeReviews';
import {
  BLUE,
  GOLD,
  INK,
  PARCHMENT,
  PIXEL_FONT,
  TAG,
  button,
  challengeButton,
  frame,
  inkShadow,
  pixelSvg,
  reviewedButton,
  spriteUri
} from './pixelUi';

export default function Result({
  result: initialResult,
  answers,
  kind,
  runId,
  onBackToMap,
  onCorrected,
  onPracticeAgain,
  startingPractice = false
}: {
  result: QuestResult;
  answers: QuestAnswer[];
  kind: string;
  runId: number;
  onBackToMap: () => void;
  onCorrected: (result: QuestResult) => void;
  onPracticeAgain?: () => void;
  startingPractice?: boolean;
}) {
  const boss = kind === 'fort' || kind === 'castle';
  const [result, setResult] = useState(initialResult);
  const [refreshError, setRefreshError] = useState(false);
  const refreshed = useRef('');
  const refreshSequence = useRef(0);
  const finishRun = useAppContext((v) => v.requestHelpers.finishGrammarQuestRun);
  const goals = result.dailyTaskStatus?.grammarbles;
  // the run's missed questions, for Classic's Challenge (a boss's misses
  // can only be challenged here: its clock doesn't stop for one)
  const [listOpen, setListOpen] = useState(false);
  const [challengeId, setChallengeId] = useState<number | null>(null);
  const { reviews } = useChallengeReviews();
  const displayAnswers = withForgiven(answers, result.answers);
  const listed = reviewList(displayAnswers);
  // counters are bonus, not hits: they show as a line below
  const marbleAnswers = displayAnswers.filter((a) => !a.counter);
  const looks = answerLooks(marbleAnswers);
  // a stop's and a ghost run's streak pays (bosses grade each hit instead):
  // the server's best combo, or the same rule over the answers when an older
  // server leaves it out; its XP only as the server counted it
  const streak = kind === 'stop' || kind === 'nemesis'
    ? typeof result.bestCombo === 'number' ? result.bestCombo : bestStreak(marbleAnswers)
    : 0;
  const streakXp = streak > 0 && typeof result.streakXp === 'number' && result.streakXp > 0 ? result.streakXp : 0;
  const challengeable = listed.filter((a) => a.challenge);
  const allReviewed = challengeable.every(
    (a) =>
      a.challenge!.checked ||
      isChallengeReviewSettled(reviews[a.challenge!.questionId])
  );
  const selectedChallenge = challengeable.find(
    (a) => a.challenge?.questionId === challengeId
  );
  const refreshKey = listed.flatMap((a) => {
    const id = a.challenge?.questionId;
    const review = id ? reviews[id] : undefined;
    return review?.status === 'complete' && review.result.justified && review.result.questRunId === runId ? [id] : [];
  }).sort((a, b) => Number(a) - Number(b)).join(',');
  const refreshResult = useCallback(async () => {
    const sequence = ++refreshSequence.current;
    try {
      const fresh = await finishRun(runId);
      if (!fresh || Number(fresh.runId) !== runId) throw new Error('Result unavailable');
      if (sequence === refreshSequence.current) {
        setResult(fresh);
        setRefreshError(false);
        onCorrected(fresh);
      }
    } catch {
      if (sequence === refreshSequence.current) setRefreshError(true);
    }
  }, [finishRun, onCorrected, runId]);
  useEffect(() => {
    setResult(initialResult);
    refreshed.current = '';
    const sequence = refreshSequence;
    sequence.current++;
    return () => { sequence.current++; };
  }, [initialResult, runId]);
  useEffect(() => {
    if (!refreshKey || refreshed.current === refreshKey) return;
    refreshed.current = refreshKey;
    void refreshResult();
  }, [refreshKey, refreshResult]);
  // never "perfect" while the boss (or the stop) still stands
  const perfect = !!result.perfect && (result.cleared || kind === 'nemesis');
  const ungradedBoss = boss && result.score == null;
  const headline = perfect
    ? boss
      ? result.forgivenHits ? 'Flawless on every graded hit.' : 'Flawless! Every hit landed first try.'
      : kind === 'nemesis'
        ? result.forgivenQuestions ? 'Flawless on every graded question.' : `Perfect! All ${result.size} right on the first try.`
        : result.answers?.some((answer) => answer.forgiven) ? 'Flawless on every graded question.' : 'Perfect! Five right answers, not a single miss.'
    : result.cleared
      ? kind === 'castle'
        ? 'Castle cleared! The next world is open.'
        : boss
          ? 'Boss defeated!'
          : 'Stop cleared!'
      : kind === 'nemesis'
        ? result.practiceOnly ? 'Ghost practice complete' : 'Ghost review complete'
        : boss
          ? ungradedBoss ? 'Every hit was forgiven. Play again for a score.' : 'Not yet: the boss is still standing'
          : result.caught
            ? 'The chaser caught you! Try the stop again.'
            : 'Not cleared yet';
  // display only: the level-complete banner says the headline in one word
  const banner = perfect
    ? 'PERFECT!'
    : kind === 'nemesis'
      ? result.practiceOnly ? 'PRACTICE DONE!' : 'REVIEW DONE!'
      : result.cleared
        ? kind === 'castle'
          ? 'CASTLE CLEAR!'
          : boss
            ? 'BOSS DEFEATED!'
            : 'STOP CLEAR!'
        : ungradedBoss ? 'NO GRADE' : 'NOT YET';
  const celebrate = !!result.cleared;
  const won = celebrate || kind === 'nemesis';
  // a cleared stop, fort or castle gets the victory song (Mikey 10-12): its
  // burst plays once, then the happy tune loops until BACK TO MAP. The run's
  // level song has just stopped; a stop that isn't cleared stays quiet, and
  // nemesis practice keeps its own clear chime. It follows the music switch.
  const fanfare = celebrate && kind !== 'nemesis';
  useEffect(() => {
    if (!fanfare) return;
    playMusic(VICTORY_TRACK, { fade: 0.02 });
    return () => stopMusic(0.6);
  }, [fanfare]);
  return (
    <div className={wrapCls}>
      {celebrate && (
        <div className={confettiCls} aria-hidden>
          {CONFETTI.map((c, i) => (
            <span
              key={i}
              className={i % 2 ? driftRightCls : driftLeftCls}
              style={{
                left: `${c.x}%`,
                background: c.color,
                animationDelay: `${c.delay}ms`,
                animationDuration: `${c.duration}ms`
              }}
            />
          ))}
        </div>
      )}
      <div className={heroCls}>
        <img
          className={heroMarbleCls}
          // the letter this run puts on the map (nemesis runs have none)
          src={spriteUri(result.grade || null, won ? 'happy' : 'strained')}
          width={72}
          height={72}
          alt=""
          aria-hidden
        />
      </div>
      <div className={bannerWrapCls}>
        <div className={cx(bannerCls, !won && bannerMissCls)}>{banner}</div>
        {celebrate &&
          SPARKLES.map((s, i) => (
            <span
              key={i}
              className={sparkleCls}
              style={{
                left: s.x,
                top: s.y,
                animationDelay: `${s.delay}ms`
              }}
              aria-hidden
            >
              <PixelIcon name="sparkle" scale={3} />
            </span>
          ))}
      </div>
      <div className={marblesCls}>
        {marbleAnswers.map((a, i) => (
            <span
              key={a.position}
              className={popCls}
              style={{ animationDelay: `${300 + i * 60}ms` }}
            >
              {a.forgiven ? (
                <span aria-label="Forgiven: the question was at fault">
                  <QuestMarble look="clear" size={24} title="Forgiven: the question was at fault" />
                </span>
              ) : a.grade ? (
                <img
                  className={spriteCls}
                  src={spriteUri(a.grade, 'happy')}
                  width={24}
                  height={24}
                  alt=""
                  title={a.grade}
                />
              ) : (
                <QuestMarble
                  look={looks[i]}
                  size={24}
                  title={a.isCorrect ? 'Right' : 'Missed'}
                />
              )}
            </span>
          ))}
      </div>
      <div className={cx(scoreCls, !won && scoreMissCls)}>
        {result.score == null ? '—' : boss ? `${result.points ?? 0}` : `${result.score}%`}
      </div>
      {!!result.forgivenHits && (
        <div className={lineCls}>
          {result.score == null
            ? 'The questions were forgiven, so there is no graded score.'
            : `${result.forgivenHits} ${result.forgivenHits === 1 ? 'question is' : 'questions are'} forgiven and won’t count against your result.`}
        </div>
      )}
      {!!result.forgivenQuestions && (
        <div className={lineCls}>{result.forgivenQuestions} {result.forgivenQuestions === 1 ? 'question is' : 'questions are'} forgiven and won’t count against your result.</div>
      )}
      <div className={headCls}>{headline}</div>
      {!ungradedBoss && <div className={lineCls}>
        {boss
          ? result.counterHits
            ? // a counter's damage counts toward beating the boss, not
              // toward the grade (Mikey 10-10)
              `${result.points ?? 0} points from hits + ${result.counterDamage} from ${result.counterHits === 1 ? 'a counter' : `${result.counterHits} counters`}, against ${result.passPoints ?? 490} health`
            : `${result.points ?? 0} of ${result.passPoints ?? 490} points needed to defeat the boss`
          : kind === 'nemesis'
            ? result.size ? `${result.firstTryCorrect} of ${result.size} right on the first try` : 'Every question was forgiven.'
            : `${result.rights ?? 0} right · ${result.misses ?? 0} missed${result.misses ? ' (they came back until you got them)' : ''}`}
      </div>}
      {streak > 0 && (
        <div className={cx(lineCls, dailyCls)}>
          <PixelIcon name="flame" scale={2} /> Best streak: {streak} in a row
          {streakXp > 0 && ` · +${streakXp.toLocaleString()} XP`}
          {streak >= GOLD_STREAK && <span className={goldStreakCls}>GOLD</span>}
        </div>
      )}
      {result.cleared &&
        kind !== 'nemesis' &&
        result.dailyTaskStatus &&
        (goals?.excellenceQualified ||
          goals?.basicQualified ||
          result.countsForGoals === false) && (
          // which of today's goals stand now (Mikey 10-08: a replay of a
          // node too far back plays today's Grammarbles but meets no goal)
          <div className={cx(lineCls, dailyCls)}>
            {goals?.excellenceQualified ? (
              <>
                <PixelIcon name="star" scale={3} /> Today&apos;s Excellence goal
                is met
              </>
            ) : goals?.basicQualified ? (
              <>
                <PixelIcon name="check" scale={3} /> Today&apos;s Basic goal is
                met
              </>
            ) : (
              "Too far back to count for today's goals. Play a newer stop or boss."
            )}
          </div>
        )}
      <div className={rewardCls}>
        {result.xp || result.coins ? (
          <>
            <span className={rewardTagCls}>
              <PixelIcon name="star" scale={2} />+{result.xp.toLocaleString()}{' '}
              XP
            </span>
            {result.replayCut ? (
              <span className={noRewardCls}>
                Replay: half XP, no Coins until you beat the Logic Tower castle.
              </span>
            ) : ungradedBoss ? null : boss && !result.cleared ? (
              <span className={noRewardCls}>
                Half XP while the boss stands. Beat it to earn Coins.
              </span>
            ) : (
              <span className={rewardTagCls}>
                <PixelIcon name="coin" scale={2} />+
                {result.coins.toLocaleString()} Coins
              </span>
            )}
          </>
        ) : (
          <span className={noRewardCls}>
            {result.practiceOnly
              ? 'Practice run · No XP or Coins. Review as often as you like.'
              : 'No more ordinary run rewards today. Your marbles and all-S world bonuses still count.'}
          </span>
        )}
      </div>
      {result.masteryBonus && (
        <div className={masteryCls} role="status">
          <div><PixelIcon name="star" scale={3} /> World {result.masteryBonus.worldId} mastered!</div>
          <div>Every level at S · One-time bonus earned</div>
          <strong>+{result.masteryBonus.xp.toLocaleString()} XP · +{result.masteryBonus.coins.toLocaleString()} Coins</strong>
        </div>
      )}
      {listOpen && (
        <div className={challengeListCls}>
          {listed.map((a) => {
            const id = a.challenge?.questionId;
            const review = id ? reviews[id] : undefined;
            const savedReview = getSavedChallengeReview(
              a.challenge?.checked,
              a.challenge?.review
            );
            const settled = isChallengeReviewSettled(review, savedReview);
            return (
              <div key={`${a.position}:${a.challenge?.questionId ?? a.questionText}`} className={challengeItemCls}>
                <div className={challengeTextCls}>
                  {a.counter && <span className={counterTagCls}>Counter</span>}
                  {a.forgiven && (
                    // ruled the question's fault after the miss (Mikey 10-11)
                    <div className={forgivenCls}>
                      <PixelIcon name="check" scale={2} />{' '}
                      {boss
                        ? 'Forgiven — the question was at fault. Free rematch earned.'
                        : 'Forgiven — the question was at fault.'}
                    </div>
                  )}
                  {a.presentation ? <>
                    <div>{FORMAT_INFO[a.presentation.format || 'blank'].name}</div>
                    <QuestQuestionReview question={a.presentation} selectedTaps={a.selectedIndex >= 0 ? [a.selectedIndex] : []} sourceIndex={a.reviewSourceIndex} />
                  </> : a.questionText}
                  {review && (
                    <div className={checkedCls}>{reviewStatusLine(review)}</div>
                  )}
                </div>
                {id != null && (
                  <button
                    className={
                      settled
                        ? reviewedSmallCls
                        : review
                          ? reviewSmallCls
                          : challengeSmallCls
                    }
                    title={
                      settled ? 'Read the reviewer’s explanation' : undefined
                    }
                    onClick={() => setChallengeId(id)}
                  >
                    <PixelIcon name={settled ? 'check' : 'flag'} scale={2} />{' '}
                    {challengeReviewLabel(review, savedReview)}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className={buttonsCls}>
        {refreshError && (
          <button className={challengeOpenCls} onClick={() => void refreshResult()}>
            Refresh corrected result
          </button>
        )}
        {onPracticeAgain && (
          <button className={practiceCls} onClick={onPracticeAgain}
            disabled={startingPractice} aria-busy={startingPractice}>
            <span>{startingPractice ? 'Starting…' : 'Practice again'}</span>
            <small>No XP or Coins</small>
          </button>
        )}
        {listed.length > 0 && (
          <button
            className={challengeOpenCls}
            aria-expanded={listOpen}
            onClick={() => setListOpen((o) => !o)}
          >
            <PixelIcon name={allReviewed ? 'check' : 'flag'} scale={2} />{' '}
            {allReviewed ? 'View reviews' : 'Review questions'} ({listed.length}
            )
          </button>
        )}
        <button className={primaryCls} onClick={onBackToMap} disabled={startingPractice}>
          Back to map
        </button>
      </div>
      {challengeId != null && (
        <ChallengeModal
          isOpen
          questionId={challengeId}
          questionText={selectedChallenge?.questionText}
          presentation={selectedChallenge?.presentation}
          savedReview={getSavedChallengeReview(
            selectedChallenge?.challenge?.checked,
            selectedChallenge?.challenge?.review
          )}
          questKind={kind as 'stop' | 'fort' | 'castle' | 'nemesis'}
          questCounter={!!selectedChallenge?.counter}
          questRef={
            selectedChallenge
              ? { runId, position: selectedChallenge.position }
              : undefined
          }
          returnLabel="Back to results"
          continueLabel="Back to map"
          onContinue={onBackToMap}
          onClose={() => setChallengeId(null)}
        />
      )}
    </div>
  );

}

// fixed, so every clear looks the same and nothing is random per render
const CONFETTI_COLORS = [
  '#ffcb32',
  '#ff4f6d',
  '#418ceb',
  '#4fd17c',
  '#df3296',
  '#ffffff'
];
const CONFETTI = Array.from({ length: 18 }, (_, i) => ({
  x: (i * 37 + 7) % 96,
  color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
  delay: (i * 97) % 600,
  duration: 1800 + ((i * 131) % 900)
}));
const SPARKLES = [
  { x: '-1.6rem', y: '-1rem', delay: 200 },
  { x: 'calc(100% + 0.4rem)', y: '-0.6rem', delay: 450 },
  { x: '8%', y: 'calc(100% + 0.2rem)', delay: 650 },
  { x: '88%', y: 'calc(100% + 0.4rem)', delay: 900 }
];

// ribbon tails: a notched end tucked behind the banner
const TAIL = [
  'kkkkkkkk',
  'kddddddd',
  '.kdddddd',
  '..kddddd',
  '...kdddd',
  '....kddd',
  '....kddd',
  '...kdddd',
  '..kddddd',
  '.kdddddd',
  'kddddddd',
  'kkkkkkkk'
];
const tail = (d: string, flip: boolean) =>
  `url("${pixelSvg(
    flip
      ? TAIL.map((r) => r.padEnd(8, '.').split('').reverse().join(''))
      : TAIL,
    { k: INK, d }
  )}")`;
const RED = { k: INK, l: '#ff9aa9', f: '#e64560', s: '#a8233c' };

const masteryCls = css`
  ${frame(GOLD, 3)}
  color: ${INK};
  max-width: 100%;
  padding: 1.2rem 1.6rem;
  margin: 1rem auto;
  font-size: 1.3rem;
  line-height: 1.7;
  text-align: center;
  strong { font-size: 1.7rem; }
`;

const wrapCls = css`
  ${frame(PARCHMENT, 4)}
  position: relative;
  isolation: isolate;
  overflow: hidden;
  /* the pane around it scrolls a long result (an open challenge list); the
     card never shrinks to the pane and clips its own buttons */
  flex-shrink: 0;
  width: min(100%, calc(560 * var(--px)));
  min-width: 0;
  margin: 2rem auto;
  padding: 1.4rem 1.6rem 1.8rem;
  text-align: center;
  @media (max-width: ${mobileMaxWidth}) {
    ${frame(PARCHMENT, 3)}
    margin: 1rem auto;
    padding: 1rem 0.8rem 1.4rem;
  }
`;

const confettiCls = css`
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  span {
    position: absolute;
    top: -12px;
    width: 6px;
    height: 9px;
    box-shadow: 0 0 0 1px rgba(26, 20, 38, 0.6);
    opacity: 0;
    animation-name: questConfettiL;
    animation-timing-function: cubic-bezier(0.3, 0.6, 0.6, 1);
    animation-fill-mode: forwards;
  }
  @keyframes questConfettiL {
    0% {
      opacity: 1;
      transform: translate(0, 0) rotate(0deg);
    }
    80% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(-30px, 420px) rotate(540deg);
    }
  }
  @keyframes questConfettiR {
    0% {
      opacity: 1;
      transform: translate(0, 0) rotate(0deg);
    }
    80% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(30px, 420px) rotate(-540deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;
const driftLeftCls = css`
  animation-name: questConfettiL;
`;
const driftRightCls = css`
  && {
    animation-name: questConfettiR;
  }
`;

const heroCls = css`
  display: flex;
  justify-content: center;
`;
const heroMarbleCls = css`
  image-rendering: pixelated;
  filter: drop-shadow(0 4px 0 rgba(26, 20, 38, 0.3));
  animation: questHeroIn 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) both;
  @keyframes questHeroIn {
    from {
      transform: translateY(-24px) scale(0.6);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const bannerWrapCls = css`
  position: relative;
  display: inline-block;
  max-width: calc(100% - 4rem);
  margin: 0.6rem 0 1rem;
`;
const bannerCls = css`
  ${frame(RED, 3)}
  position: relative;
  padding: 0.5rem 1.4rem;
  font-family: ${PIXEL_FONT};
  font-size: 2rem;
  line-height: 1.4;
  color: #fff;
  ${inkShadow(2)}
  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 0.6rem;
    width: 24px;
    height: 36px;
    z-index: -1;
    background: ${tail('#a8233c', false)} center / 100% 100% no-repeat;
  }
  &::before {
    left: -27px;
  }
  &::after {
    right: -27px;
    background-image: ${tail('#a8233c', true)};
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.4rem;
    padding: 0.4rem 0.8rem;
  }
`;
const bannerMissCls = css`
  ${frame(BLUE, 3)}
  &::before {
    background-image: ${tail('#2a5fb0', false)};
  }
  &::after {
    background-image: ${tail('#2a5fb0', true)};
  }
`;

const sparkleCls = css`
  position: absolute;
  z-index: 1;
  opacity: 0;
  animation: questSparkle 0.7s ease-out 2 both;
  @keyframes questSparkle {
    0% {
      opacity: 0;
      transform: scale(0.3) rotate(0deg);
    }
    50% {
      opacity: 1;
      transform: scale(1.1) rotate(45deg);
    }
    100% {
      opacity: 0;
      transform: scale(0.4) rotate(90deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const marblesCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.4rem;
  margin-bottom: 0.8rem;
`;
const popCls = css`
  display: inline-flex;
  animation: questMarblePop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1) both;
  @keyframes questMarblePop {
    from {
      transform: scale(0);
      opacity: 0;
    }
    to {
      transform: none;
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;
const spriteCls = css`
  image-rendering: pixelated;
`;

const scoreCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 4rem;
  line-height: 1.3;
  color: #ffcb32;
  ${inkShadow(3)}
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 3.2rem;
  }
`;
const scoreMissCls = css`
  color: #e6ebf5;
`;
const headCls = css`
  margin-top: 0.6rem;
  font-size: 1.8rem;
  font-weight: 800;
  color: ${INK};
`;
const lineCls = css`
  margin-top: 0.6rem;
  font-size: 1.4rem;
  font-weight: 700;
  color: #5b4026;
`;
const goldStreakCls = css`
  ${frame(GOLD, 1)}
  padding: 0 0.4rem;
  font-family: ${PIXEL_FONT};
  font-size: 0.9rem;
  line-height: 1.8;
  color: #5a3a00;
`;
const dailyCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
`;
const rewardCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.8rem;
  margin-top: 1.2rem;
`;
const rewardTagCls = css`
  ${frame(TAG, 2)}
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.3rem 0.8rem;
  font-family: ${PIXEL_FONT};
  font-size: 1.2rem;
  line-height: 1.6;
  color: #8a5200;
`;
const noRewardCls = css`
  font-size: 1.4rem;
  font-weight: 800;
  color: #8a5a2b;
`;
const buttonsCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 1rem;
  margin-top: 1.6rem;
`;
const challengeOpenCls = css`
  ${challengeButton()}
  min-height: 5.2rem;
  padding: 0.6rem 1.4rem;
  font-size: 1.2rem;
`;
const challengeListCls = css`
  ${frame(PARCHMENT, 3)}
  width: min(100%, 52rem);
  max-height: 30vh;
  max-height: 30dvh;
  overflow-y: auto;
  margin-top: 1.2rem;
  padding: 0.6rem 0.8rem;
`;
const challengeItemCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.5rem 0;
  & + & {
    border-top: 2px dashed rgba(26, 20, 38, 0.2);
  }
`;
const challengeTextCls = css`
  flex: 1;
  min-width: 0;
  font-size: 1.3rem;
  color: ${INK};
  text-align: left;
  overflow-wrap: anywhere;
`;
// the line under a reviewed miss; a saved or reworded one reads finished,
// like its button
function reviewStatusLine(review: ChallengeReview) {
  if (review.status === 'complete') {
    return review.result.justified
      ? 'Accepted · question fixed'
      : 'Not accepted · answer correct';
  }
  if (review.status === 'pending') return 'Review in progress';
  if (review.savedReview?.outcome === 'accepted') {
    return 'Accepted · question fixed';
  }
  if (review.savedReview?.outcome === 'rejected') {
    return 'Not accepted · answer correct';
  }
  if (review.savedReview) return 'Already reviewed';
  if (review.rewritten) return 'Reworded since';
  return 'Review interrupted';
}
const challengeSmallCls = css`
  ${challengeButton()}
  flex: none;
  padding: 0.3rem 0.9rem;
  font-size: 1rem;
  /* px: a phone's rem is 8px, and this stays a 44px tap */
  min-height: 44px;
  max-width: 14rem;
`;
const reviewSmallCls = css`
  ${challengeSmallCls}
  ${button(BLUE, '#2a5fb0', '#fff')}
`;
// nothing left to do: a quiet tag, so open challenges stand out
const reviewedSmallCls = css`
  ${challengeSmallCls}
  ${reviewedButton()}
`;
const counterTagCls = css`
  display: inline-block;
  margin-right: 0.5rem;
  padding: 0 0.4rem;
  border-radius: 4px;
  background: #ffcb32;
  color: ${INK};
  font-size: 1rem;
  font-weight: 800;
  text-transform: uppercase;
`;
const forgivenCls = css`
  margin-top: 0.4rem;
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-weight: 700;
  font-size: 1.2rem;
  color: #2f6b2a;
`;
const checkedCls = css`
  margin-top: 0.6rem;
  font-weight: 700;
  font-size: 1.2rem;
  color: #425338;
`;
const primaryCls = css`
  ${button(GOLD, '#8a5200')}
  min-height: 5.2rem;
  min-width: 18rem;
  margin-bottom: 4px;
  padding: 0.6rem 1.8rem;
  font-size: 1.6rem;
  text-transform: uppercase;
`;
const practiceCls = css`
  ${primaryCls}
  ${button(BLUE, '#2a5fb0', '#fff')}
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  small { font-size: 1.1rem; text-transform: none; }
  &:disabled { opacity: 0.6; cursor: default; }
`;
