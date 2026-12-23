import { questPresentationText } from '../Review/QuestQuestionReview';
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { createPortal } from 'react-dom';
import { css, cx } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { lockBodyScroll } from '~/helpers/bodyScrollLock';
import { useAppContext } from '~/contexts';
import RuleCard from '../Review/RuleCard';
import LessonCard from './LessonCard';
import ChallengeModal from '../Review/ChallengeModal';
import useChallengeReviews from '../Review/useChallengeReviews';
import {
  challengeReviewLabel,
  isChallengeReviewSettled,
  getSavedChallengeReview
} from '../Review/challengeReviews';
import {
  initialKoreanShown,
  saveKoreanShown
} from '~/helpers/grammarblesRuleCard';
import Stage from './MarbleRun/Stage';
import { useStageFit } from './MarbleRun/useStageFit';
import {
  wrapCls,
  bossCls,
  bodyCls,
  dockCls,
  splitDockCls,
  stageFitCls,
  cardCls,
  bossCardCls,
  splitCardCls,
  cardInnerCls,
  splitInnerCls,
  splitBodyCls,
  splitLeftCls,
  explanationPaneCls,
  questExplanationPaneCls,
  bossExplanationPaneCls,
  explanationScrollCls,
  splitFooterCls,
  bossSplitFooterCls,
  ruleScrollCls
} from './MarbleRun/battleLayout';
import AudioToggles from './AudioToggles';
import PixelIcon from './PixelIcon';
import {
  VICTORY_TRACK,
  musicForNode,
  playMusic,
  preloadMusic,
  stopMusic
} from './MarbleRun/music';
import { useReadCooldown } from './readCooldown';
import { useMoreBelow } from './moreBelow';
import { PracticeRun } from './MarbleRun/level/runner';
import { themeFor } from './MarbleRun/level/themes';
import { BossFight, type BossTurn } from './MarbleRun/boss/fight';
import { ATTACK_KINDS } from './MarbleRun/boss/attacks';
import { bossFor } from './MarbleRun/boss/catalog';
import { LADDER, type Grade } from './MarbleRun/marble';
import { FORMAT_OBSTACLES } from './MarbleRun/level/obstacles/formats';
import FormatQuestion, {
  FORMAT_INFO,
  MODIFIER_INFO,
  GotchaText,
  foggedCls
} from './FormatQuestion';
import QuestRule from './QuestRule';
import { ownAnswer } from './MultiTapQuestion';
import type {
  QuestAnswer,
  QuestQuestion,
  QuestResult,
  QuestRules,
  QuestRun
} from './types';
import {
  GOLD,
  INK,
  NIGHT,
  PIXEL_FONT,
  PLATE,
  TAG,
  WOOD,
  type Palette,
  button,
  challengeButton,
  discRows,
  reviewedButton,
  frame,
  inkShadow,
  pixelSvg,
  spriteUri
} from './pixelUi';

// boss (Mikey 10-11): a landed pick shows on its button (green, or a
// counter's miss red beside the key) for this long before the throw, as
// practice shows it before the marble moves. The next turn's reading pause
// and clock start on this device after the throw, so the beat delays them
// and never shortens them (the server grades on device time).
const FEEDBACK_BEAT_MS = 500;

// a boss question as the fight engine plays it
function turnOf(q: QuestQuestion): BossTurn {
  return {
    baseTimeMs: q.baseTimeMs || 12000,
    graceMs: q.graceMs || 0,
    revealDelayMs: q.revealDelayMs || 1500,
    telegraphMs: q.telegraphMs,
    attack: q.attack,
    counter: q.counter
  };
}

// A practice stop or a boss fight played as the marble run (Mikey 10-07).
// The canvas shows the level; the card below asks the questions. Every pick
// is graded on the server; the engine only animates what the server said.
//   Practice: accuracy only. Right = past the obstacle and promoted; wrong =
//   the obstacle wins this time, the rule card shows, and the question comes
//   back at the end of the run. S finishes the stop.
//   Boss: seven question marbles. Wrong = immediate F with an explanation;
//   clean answers use speed grades. Points are damage; 490 beats it. Each hit
//   is one of the boss's named attacks, asked its own way on its own clock
//   (its name shows first); a new phase opens a counter: one try, a big hit
//   if right, no harm if not (Mikey 10-10).
export default function MarbleRunScreen({
  run,
  onFinished,
  onQuit
}: {
  run: QuestRun;
  onFinished: (result: QuestResult, answers: QuestAnswer[]) => void;
  onQuit: () => void;
}) {
  const answerQuestion = useAppContext(
    (v) => v.requestHelpers.answerGrammarQuestQuestion
  );
  const finishRun = useAppContext(
    (v) => v.requestHelpers.finishGrammarQuestRun
  );
  const loadRun = useAppContext((v) => v.requestHelpers.loadGrammarQuestRun);
  const resumeReview = useAppContext(
    (v) => v.requestHelpers.resumeGrammarQuestRun
  );
  const boss = run.rules.mode === 'boss';
  const ruleId = `quest-rule-${useId()}`;
  const savedReviewPosition = boss ? run.reviewPosition : undefined;
  const [questions, setQuestions] = useState<QuestQuestion[]>(run.questions);
  const [answers, setAnswers] = useState<Record<number, QuestAnswer>>(() =>
    Object.fromEntries((run.answers || []).map((a) => [a.position, a]))
  );
  // Saved pre-update wrong picks and compatibility with an older API.
  const [wrongPicks, setWrongPicks] = useState<number[]>(
    () => run.wrongPicks || []
  );
  const [wrongCount, setWrongCount] = useState(run.wrongPicks?.length || 0);
  const [phase, setPhase] = useState<
    | 'waiting'
    | 'reading'
    | 'asking'
    | 'sending'
    | 'feedback'
    | 'review'
    | 'bossReview'
    | 'finishing'
  >(savedReviewPosition != null ? 'bossReview' : 'waiting');
  // practice: the marble can take the next question (bosses say so per hit)
  const [ready, setReady] = useState(!boss || savedReviewPosition != null);
  const [resuming, setResuming] = useState(false);
  const resumingRef = useRef(false);
  const [error, setError] = useState('');
  // practice: the fifth right answer sends the S marble to the flag
  // a stop reopened after its fifth right answer just rolls to the flag
  const [toFlag, setToFlag] = useState(
    () => run.rules.mode === 'practice' && (run.rights || 0) >= run.rules.goal
  );
  const [koreanShown, setKoreanShown] = useState(initialKoreanShown);
  // the stop's twist (Mikey 10-10): a worked example before the first
  // question, a combo meter, fog (choices come out one at a time) or a chaser
  const rules = run.rules.mode === 'practice' ? run.rules : null;
  const modifier = rules?.modifier || null;
  // a stop with approved lessons teaches them, one page per point
  // (Mikey 10-11); one without still shows its worked example
  const lessons = rules?.lessons?.length ? rules.lessons : null;
  const [showExample, setShowExample] = useState(
    () =>
      modifier === 'example' &&
      (!!lessons || !!rules?.example) &&
      !run.answers?.length
  );
  const [fogShown, setFogShown] = useState(99);
  const [chaser, setChaser] = useState(rules?.chaser || null);
  const [refreshedCombo, setRefreshedCombo] = useState<number | null>(null);
  // the question being challenged (Classic's Challenge, opened from a miss)
  const [challengeId, setChallengeId] = useState<number | null>(null);
  const { reviews } = useChallengeReviews();
  const appliedReviews = useRef(new Set<number>());
  const challengeOpenRef = useRef(false);
  challengeOpenRef.current = challengeId != null;
  // boss: the last wrong pick, for the explanation shown after the hit lands
  const [bossMissPick, setBossMissPick] = useState<number | null>(() =>
    run.answers?.find((a) => a.position === savedReviewPosition)?.selectedIndex ?? null
  );
  const shownAt = useRef(0);
  // boss: a wrong click on this hit came back forgiven (its check already
  // ruled the question at fault); the landed hit keeps the note
  const forgivenHit = useRef<number | null>(null);
  const finishedRef = useRef(false);
  const answersRef = useRef(answers);
  answersRef.current = answers;

  // the next question to ask; the card keeps showing the one just answered
  // (with its rule card after a miss) until the marble is ready to move on
  const nextOpen = useMemo(() => {
    if (boss)
      return questions.findIndex((q) =>
        q.counter ? !answers[q.position] : !answers[q.position]?.grade
      );
    return questions.findIndex((q) => !answers[q.position]);
  }, [boss, questions, answers]);
  // boss: the attack's name shows before its question (the telegraph)
  const [telegraph, setTelegraph] = useState(false);
  const [shown, setShown] = useState(() =>
    savedReviewPosition != null
      ? questions.findIndex((q) => q.position === savedReviewPosition)
      : nextOpen
  );
  const position = shown;
  const question = position >= 0 ? questions[position] : null;
  const answer = question ? answers[question.position] : undefined;
  const [reviewSentence, setReviewSentence] = useState(0);
  useEffect(() => setReviewSentence(0), [question?.position]);
  const sentenceReview =
    answer?.sentences?.[reviewSentence] ?? answer?.sentences?.[0];
  const stompMask = sentenceReview ? ownAnswer(answer, wrongPicks) : null;
  // Legacy Stomp returns a single pickedText for the wrong sentence left
  // standing. Independent Stomp gives each misjudgment its own review tab.
  const missedSentence = sentenceReview
    ? sentenceReview.isWrong &&
      (stompMask === null || !(stompMask & (1 << sentenceReview.index)))
    : question?.format === 'stomp' && !!answer?.pickedText;
  const feedback = sentenceReview || answer;
  const challengeReview = feedback?.challenge
    ? reviews[feedback.challenge.questionId]
    : undefined;
  const savedReview = getSavedChallengeReview(
    feedback?.challenge?.checked,
    feedback?.challenge?.review
  );
  const challengeSettled = isChallengeReviewSettled(
    challengeReview,
    savedReview
  );
  const challengeButton = feedback?.challenge ? (
    <button
      className={challengeSettled ? reviewedCls : challengeCls}
      title={
        challengeSettled
          ? 'Read the reviewer’s explanation'
          : 'Think the answer key is wrong? Challenge it'
      }
      onClick={() => setChallengeId(feedback.challenge!.questionId)}
    >
      <PixelIcon name={challengeSettled ? 'check' : 'flag'} scale={2} />{' '}
      {challengeReviewLabel(challengeReview, savedReview)}
    </button>
  ) : null;
  // The minimum reading wait unlocks Continue/Resume; manual boss review
  // stays open without running the next grade clock until the player resumes.
  const { reading, secondsLeft } = useReadCooldown(
    phase === 'review' && answer && !answer.isCorrect && question
      ? `miss-${question.position}`
      : phase === 'bossReview' && question
        ? `hit-${question.position}`
        : null,
    answer?.readMs
  );

  useEffect(() => {
    const all = Object.values(answers).flatMap((a) => [a, ...(a.sentences || [])]);
    for (const a of all) {
      const id = a.challenge?.questionId;
      const review = id ? reviews[id] : undefined;
      if (
        !id ||
        review?.status !== 'complete' ||
        appliedReviews.current.has(id)
      )
        continue;
      appliedReviews.current.add(id);
      setAnswers((prev) =>
        Object.fromEntries(
          Object.entries(prev).map(([key, value]) => [
            key,
            {
              ...value,
              challenge: value.challenge?.questionId === id
                ? { ...value.challenge, checked: true, upheld: review.result.justified }
                : value.challenge,
              sentences: value.sentences?.map((sentence) => sentence.challenge?.questionId === id
                ? { ...sentence, challenge: { ...sentence.challenge, checked: true, upheld: review.result.justified } }
                : sentence)
            }
          ])
        )
      );
      // This also runs if the learner closed the review before it finished.
      if (review.result.justified) void refreshQueued();
    }
    // The request helper isn't an effect dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, reviews]);

  const engine = useMemo(() => {
    const [, world, kind, index] =
      /^w(\d+)([sfc])(\d*)$/.exec(run.nodeId) || [];
    if (boss) {
      const fight = new BossFight(
        bossFor(
          Number(world) || 1,
          kind === 'c' ? 'castle' : 'fort',
          Number(index) || 1
        ),
        {
          onReady: () => {
            setPhase('reading');
            setReady(true);
          },
          onReviewReady: () => setReady(true),
          onFinish: () => finish()
        }
      );
      const gradedAnswers = (run.answers || []).filter((a) => !a.counter && a.grade);
      const graded = gradedAnswers.map((a) => a.grade) as Grade[];
      const forgivenIndices = gradedAnswers.flatMap((a, index) => a.forgiven ? [index] : []);
      if (graded.length || run.hp != null) fight.resume(graded, run.hp, forgivenIndices);
      if (savedReviewPosition != null) {
        fight.restoreReview();
        return fight;
      }
      const answered = new Set((run.answers || []).map((a) => a.position));
      // the turn being played: the first handed out and not yet settled
      const next = run.questions.find((q) =>
        q.counter
          ? !answered.has(q.position)
          : !(run.answers || []).some(
              (a) => a.position === q.position && a.grade
            )
      );
      if (next?.baseTimeMs)
        fight.setQuestion({
          ...turnOf(next),
          usedMs: run.usedMs || 0,
          wrongPicks: run.wrongPicks?.length || 0
        });
      return fight;
    }
    const practice = new PracticeRun(
      themeFor(Number(world) || 1, Number(index) || 1),
      run.nodeId,
      {
        onReady: () => setReady(true),
        onFinish: () => finish()
      },
      // each obstacle is built for the type of question it asks (the server
      // picks the five types; fill-the-gap obstacles keep the theme's own)
      run.rules.mode === 'practice'
        ? (run.rules.slots || []).map((format) =>
            format && format !== 'blank' ? FORMAT_OBSTACLES[format] : null
          )
        : []
    );
    const rights = run.rights || 0;
    // a miss ruled the question's fault doesn't count
    const misses = (run.answers || []).filter(
      (a: QuestAnswer) => !a.isCorrect && !a.forgiven
    ).length;
    practice.resume(rights, misses);
    if (run.rules.mode === 'practice') {
      practice.fog = run.rules.modifier === 'fog';
      if (run.rules.modifier === 'chaser')
        practice.setChaser(
          run.rules.chaser || { gap: 100, start: 100 },
          run.rules.chaser?.gap === 0 && rights < run.rules.goal
        );
    }
    return practice;
    // one engine per run
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run.runId]);

  // the world's theme for a stop, the fort/castle/final theme for a boss;
  // the result screen's victory fanfare is warmed up now so a clear starts
  // it on the beat
  useEffect(() => {
    playMusic(musicForNode(run.nodeId));
    preloadMusic(VICTORY_TRACK);
    return () => stopMusic(0.6);
  }, [run.nodeId]);

  // practice: a question can be answered while the marble is still rolling
  // up to its obstacle; it plays out when the marble gets there
  useEffect(() => {
    if (
      !boss &&
      !showExample &&
      phase === 'waiting' &&
      ready &&
      nextOpen >= 0
    ) {
      setShown(nextOpen);
      setPhase('asking');
      shownAt.current = performance.now();
    }
  }, [boss, showExample, phase, ready, nextOpen]);

  // fog: the choices come out of it one at a time
  useEffect(() => {
    if (modifier !== 'fog' || phase !== 'asking' || !question) return;
    if (answers[question.position]) return setFogShown(99);
    setFogShown(1);
    const timer = setInterval(() => setFogShown((n) => n + 1), 700);
    return () => clearInterval(timer);
    // once per question
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modifier, phase === 'asking', question?.position]);

  // boss: Classic's reading pause, then the choices and the clock
  useEffect(() => {
    if (!boss || phase !== 'reading') return;
    if (shown !== nextOpen) {
      setShown(nextOpen);
      // the last hit's crossed-out tries stayed up through its review
      setWrongPicks([]);
      setWrongCount(0);
      return;
    }
    if (!question) return;
    const telegraphMs = question.telegraphMs || 0;
    setTelegraph(telegraphMs > 0);
    const told = setTimeout(() => setTelegraph(false), telegraphMs);
    const timer = setTimeout(
      () => {
        setPhase('asking');
        shownAt.current = performance.now();
      },
      Math.max(telegraphMs, question.revealDelayMs || 1500)
    );
    return () => {
      clearTimeout(told);
      clearTimeout(timer);
    };
  }, [boss, phase, question, shown, nextOpen]);

  // a counter is one try on its own clock: when it runs out, it's a miss
  // (sent as -1; nothing is lost)
  useEffect(() => {
    if (!boss || phase !== 'asking' || !question?.counter) return;
    const timer = setTimeout(
      () => handlePick(-1),
      (question.baseTimeMs || 8000) + 150
    );
    return () => clearTimeout(timer);
    // handlePick reads the current question itself
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boss, phase, question]);

  // keyboard: 1–4 or A–D picks, Enter continues
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (/INPUT|TEXTAREA|SELECT/.test(target.tagName) ||
          target.isContentEditable)
      ) {
        return;
      }
      if (challengeOpenRef.current) return;
      const n =
        '1234'.indexOf(e.key) + 1 || 'abcd'.indexOf(e.key.toLowerCase()) + 1;
      // keys pick choices; a cracked wall's words are tapped, and the
      // several-tap types read their own keys (MultiTapQuestion)
      if (
        n &&
        phase === 'asking' &&
        ['blank', 'which', 'fix'].includes(question?.format || 'blank') &&
        n <= Math.min(question?.choices.length || 0, fogShown)
      )
        handlePick(n - 1);
      // a lesson card turns its own pages on Enter (LessonCard)
      if (e.key === 'Enter' && showExample) {
        if (!lessons) setShowExample(false);
      } else if (e.key === 'Enter' && ready && !reading) {
        // Focused controls (sentence tabs, settled stomp sentences, translation,
        // Challenge, Map) keep their own Enter action. A key held down must
        // never dismiss an explanation.
        if (
          !e.repeat &&
          !target?.closest('button, a, [role="button"]')
        ) {
          if (phase === 'review') {
            e.preventDefault();
            handleContinue();
          } else if (phase === 'bossReview') {
            e.preventDefault();
            void handleResume();
          }
        }
      }
    }
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  });

  // Escape leaves the run for the map. Caught before the modal's own
  // Escape handler (which would close Grammarbles outright); the modal
  // skips events that are already handled.
  useEffect(() => {
    function onEscape(e: KeyboardEvent) {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      // an open challenge closes first, by its own Escape
      if (challengeOpenRef.current) return;
      e.preventDefault();
      onQuit();
    }
    document.addEventListener('keydown', onEscape, true);
    return () => document.removeEventListener('keydown', onEscape, true);
  }, [onQuit]);

  // the run plays on its own full-screen layer (Mikey 10-07: inside the
  // modal the card got cut off and Continue hid behind the footer), so the
  // page under it must not scroll while it is open. Share ownership with
  // dialogs so leaving a run and its dialog in either order unlocks the page.
  useEffect(() => {
    return lockBodyScroll(document.body);
  }, []);

  const lessonOpen = showExample && !!lessons;
  const missOpen =
    !showExample &&
    !toFlag &&
    !!question &&
    ((phase === 'review' && !!answer && (!answer.isCorrect || answer.caught)) ||
      (phase === 'bossReview' && !!answer));
  const hasExplanationPanel = !!(
    answer?.sentences?.length || feedback?.ruleCard
  );
  const splitReview = missOpen && hasExplanationPanel;
  const { bodyRef, dockRef, cardRef, stageWidth } = useStageFit({
    lessonOpen, missOpen, resetKey: `${run.runId}:${question?.position}`
  });
  const ruleRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ruleRef.current) ruleRef.current.scrollTop = 0;
  }, [reviewSentence, question?.position]);
  const ruleMore = useMoreBelow(
    ruleRef,
    missOpen
      ? `${run.runId}:${question?.position}:${reviewSentence}:${koreanShown}`
      : null
  );

  const practice = engine instanceof PracticeRun ? engine : null;
  // the current streak: the last answer's combo, or the reopened run's
  const lastAnswer = Object.values(answers).sort(
    (a, b) => b.position - a.position
  )[0];
  const combo = Math.min(5, refreshedCombo ?? lastAnswer?.combo ?? run.combo ?? 0);
  const grade = practice?.grade || null;
  const promotions = grade ? LADDER.indexOf(grade) + 1 : 0;

  return createPortal(
    <div
      className={cx(wrapCls, boss && bossCls)}
      onKeyDown={handleLayerKeyDown}
    >
      <div className={cx(hudCls, boss && bossHudCls)}>
        <button className={quitCls} onClick={onQuit}>
          ← Map
        </button>
        <span className={labelCls}>
          {boss
            ? 'BOSS · THE TEST'
            : modifier
              ? `PRACTICE · ${MODIFIER_INFO[modifier].name.toUpperCase()}`
              : 'PRACTICE · NO TIMER'}
        </span>
        <AudioToggles className={audioCls} />
      </div>
      {/* the stage, the progress marbles and the question card sit together;
          the stage takes the size the card leaves (one screen, any device) */}
      <div className={bodyCls} ref={bodyRef}>
        <div className={stageFitCls} style={{ width: stageWidth }}>
          <Stage engine={engine} runId={run.runId} />
        </div>
        <div className={cx(dockCls, splitReview && splitDockCls)} ref={dockRef}>
          <span className={cx(slotsCls, lessonOpen && hiddenCls)}>
            {boss
              ? Array.from({ length: 7 }, (_, i) => {
                  const g = Object.values(answers)
                    .map((a) => a.grade)
                    .filter(Boolean)[i] as Grade | undefined;
                  return (
                    <span
                      key={i}
                      className={cx(slotCls, !g && emptySlotCls)}
                      style={
                        g
                          ? { backgroundImage: `url(${spriteUri(g)})` }
                          : undefined
                      }
                    >
                      {g || ''}
                    </span>
                  );
                }).concat(
                  // counters landed: bonus damage on top of the seven
                  Object.values(answers)
                    .filter((a) => a.counter && a.isCorrect)
                    .map((a) => (
                      <span
                        key={`counter-${a.position}`}
                        className={cx(slotCls, counterSlotCls)}
                        title="Counter landed"
                      >
                        <PixelIcon name="star" scale={2} />
                      </span>
                    ))
                )
              : // practice counts right answers, not speed (Mikey 10-07:
                // grade marbles here read like Classic's speed grades)
                [
                  <span key="label" className={pipLabelCls}>
                    Right answers
                  </span>,
                  ...LADDER.map((g, i) => (
                    <span
                      key={g}
                      className={cx(pipCls, i < promotions && pipOnCls)}
                      aria-hidden
                    />
                  )),
                  <span key="count" className={pipLabelCls}>
                    {promotions}/{LADDER.length}
                  </span>
                ]}
          </span>
          {modifier === 'combo' && (
            // the combo meter: right answers in a row; a full streak pays
            // its XP three times over
            <span
              className={meterRowCls}
              title="Right answers in a row pay triple streak XP"
            >
              <span className={pipLabelCls}>Streak ×3 XP</span>
              {Array.from({ length: 5 }, (_, i) => (
                <span
                  key={i}
                  className={cx(meterCls, i < combo && meterOnCls)}
                  aria-hidden
                />
              ))}
              <span className={pipLabelCls}>{combo}</span>
            </span>
          )}
          {modifier === 'chaser' && chaser && practice && (
            <ChaserMeter
              runner={practice}
              chaser={chaser}
              timing={rules?.chaserTiming}
              paceMs={question?.paceMs}
              askingSince={phase === 'asking' ? shownAt.current : null}
              sending={phase === 'sending'}
              caught={chaser.gap === 0 && !toFlag}
            />
          )}
          <div
            className={cx(
              cardCls,
              boss && bossCardCls,
              missOpen && missCardCls,
              splitReview && splitCardCls
            )}
            ref={cardRef}
          >
            <div
              className={cx(
                cardInnerCls,
                missOpen && !splitReview && missInnerCls,
                splitReview && splitInnerCls
              )}
            >
              {phase === 'finishing' || toFlag || !question ? (
                <div className={readyCls}>
                  {phase === 'finishing'
                    ? 'SAVING…'
                    : boss
                      ? 'THE LAST HIT…'
                      : 'TO THE FLAG…'}
                </div>
              ) : showExample && lessons ? (
                <LessonCard
                  lessons={lessons}
                  scrollerRef={cardRef}
                  onDone={() => setShowExample(false)}
                  koreanShown={koreanShown}
                  onToggleKorean={handleToggleKorean}
                />
              ) : showExample && rules?.example ? (
                // a worked example first: a solved question on this stop's
                // grammar, with its rule card
                <div className={exampleCls}>
                  <div className={metaCls}>
                    Watch this first · {rules.example.card.nameEn}
                  </div>
                  <div className={questionCls}>{rules.example.sentence}</div>
                  <div className={ruleScrollCls}>
                    <RuleCard
                      card={rules.example.card}
                      look="quest"
                      pickedChoice={null}
                      koreanShown={koreanShown}
                      onToggleKorean={handleToggleKorean}
                    />
                  </div>
                  <div className={nextRowCls}>
                    <span className={nextNoteCls}>
                      Now you try: the questions use this rule.
                    </span>
                    <button
                      className={nextCls}
                      onClick={() => setShowExample(false)}
                    >
                      Got it (Enter)
                    </button>
                  </div>
                </div>
              ) : boss && phase === 'waiting' ? (
                <div className={readyCls}>GET READY…</div>
              ) : boss && phase === 'reading' && telegraph ? (
                // the attack's name, as the boss winds up (the canvas shows
                // it too); then the question to read
                <div className={telegraphCls} role="status">
                  <div
                    className={telegraphNameCls}
                    style={{
                      color: question.counter
                        ? '#ffcb32'
                        : question.attack
                          ? ATTACK_KINDS[question.attack].color
                          : undefined
                    }}
                  >
                    {question.counter
                      ? 'Counter chance!'
                      : (engine as BossFight).attackName(question.attack) ||
                        'Attack!'}
                  </div>
                  <div className={telegraphTagCls}>
                    {question.counter
                      ? 'It is open. One try: a big hit if right, no harm if not.'
                      : question.attack
                        ? ATTACK_KINDS[question.attack].tag
                        : ''}
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={cx(splitReview && splitBodyCls)}
                    data-fit-columns={splitReview ? '' : undefined}
                  >
                    <div
                      className={cx(splitReview && splitLeftCls)}
                      data-fit-col={splitReview ? '' : undefined}
                    >
                      <div className={metaCls}>
                        {/* just the grammar point: the level shows what a right answer does */}
                        {boss
                          ? question.counter
                            ? `Counter · one try · ${question.skillLabel || question.skillName}`
                            : [
                                (engine as BossFight).attackName(question.attack),
                                `Hit ${Math.min(
                                  questions
                                    .slice(0, position + 1)
                                    .filter((q) => !q.counter).length,
                                  7
                                )} of 7`,
                                question.skillLabel || question.skillName
                              ]
                                .filter(Boolean)
                                .join(' · ')
                          : [
                              question.format && question.format !== 'blank'
                                ? FORMAT_INFO[question.format].name
                                : null,
                              question.retryOf != null ? 'Again' : null,
                              question.skillLabel || question.skillName
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                      </div>
                      {boss && !question.counter && (!answer?.grade || !answer.isCorrect) && (
                        <div className={bossRuleCls} role="status">
                          {answer?.grade === 'F'
                            ? 'Wrong answer · F for this marble'
                            : 'One wrong answer = F for this marble.'}
                        </div>
                      )}
                      {question.format &&
                        question.format !== 'blank' &&
                        (question.format !== 'stomp' ||
                          (boss && phase === 'reading')) && (
                          <div className={cx(howCls, boss && bossHowCls)}>
                            <GotchaText text={FORMAT_INFO[question.format].how} />
                          </div>
                        )}
                      {question.instruction && (
                        <QuestRule
                          id={ruleId}
                          instruction={question.instruction}
                        />
                      )}
                      {boss &&
                      phase === 'reading' &&
                      question.format &&
                      question.format !== 'blank' ? (
                        // a typed attack's content is its answer: it comes out
                        // with the clock (its reading time is in the window)
                        <div className={readyCls}>GET READY…</div>
                      ) : question.format && question.format !== 'blank' ? (
                        <FormatQuestion
                          question={question}
                          answer={answer}
                          disabled={phase !== 'asking'}
                          cls={{
                            question: questionCls,
                            choices: choicesCls,
                            choice: choiceCls,
                            key: keyCls,
                            right: rightCls,
                            wrong: answer?.forgiven ? forgivenChoiceCls : wrongCls
                          }}
                          choiceExtra={boss ? bossChoiceCls : undefined}
                          boss={boss}
                          crossed={boss && !answer?.forgiven ? wrongPicks : undefined}
                          revealed={fogShown}
                          describedBy={question.instruction ? ruleId : undefined}
                          activeReviewIndex={
                            splitReview ? sentenceReview?.index : undefined
                          }
                          reviewIndices={
                            splitReview
                              ? answer?.sentences?.map((s) => s.index)
                              : undefined
                          }
                          onSelectReview={
                            splitReview && answer?.sentences?.length
                              ? (sentenceIdx) => {
                                  const tabIdx = answer.sentences!.findIndex(
                                    (s) => s.index === sentenceIdx
                                  );
                                  if (tabIdx >= 0) setReviewSentence(tabIdx);
                                }
                              : undefined
                          }
                          onPick={handlePick}
                          onRepeat={() =>
                            setError('Already tried that one. Try another answer.')
                          }
                        />
                      ) : (
                        <div className={questionCls}>{question.question}</div>
                      )}
                      {boss && phase === 'reading' ? null : question.format &&
                        question.format !== 'blank' ? null : (
                        <div className={choicesCls}>
                          {question.choices.map((choice, i) => {
                            // a counter's one try shows its key either way
                            // (right but late is no wrong pick)
                            const picked =
                              answer?.selectedIndex === i &&
                              !answer.isCorrect &&
                              !answer.late;
                            const right =
                              answer?.correctIndex === i &&
                              (answer.isCorrect || !boss || !!answer.counter);
                            const crossed = !answer?.forgiven && (
                              wrongPicks.includes(i) ||
                              (picked && (!boss || !!answer.counter)));
                            return (
                              <button
                                key={i}
                                className={cx(
                                  choiceCls,
                                  boss && bossChoiceCls,
                                  right && rightCls,
                                  picked && answer?.forgiven && forgivenChoiceCls,
                                  crossed && wrongCls,
                                  i >= fogShown && foggedCls
                                )}
                                disabled={
                                  phase !== 'asking' ||
                                  wrongPicks.includes(i) ||
                                  i >= fogShown
                                }
                                aria-describedby={
                                  question.instruction ? ruleId : undefined
                                }
                                onClick={() => handlePick(i)}
                              >
                                <span className={keyCls}>{'ABCD'[i]}</span>
                                {choice}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    {splitReview && (
                      <aside
                        className={cx(
                          explanationPaneCls,
                          boss ? bossExplanationPaneCls : questExplanationPaneCls
                        )}
                        aria-label="Explanation"
                      >
                        {!!answer?.sentences?.length && (
                          <div
                            className={sentenceTabsCls}
                            role="group"
                            aria-label="Review each sentence"
                          >
                            {answer.sentences.map((sentence, i) => {
                              const activeTab =
                                sentenceReview?.index === sentence.index;
                              return (
                                <button
                                  key={sentence.index}
                                  type="button"
                                  className={cx(
                                    sentenceTabCls,
                                    boss && bossSentenceTabCls,
                                    activeTab && sentenceTabActiveCls
                                  )}
                                  aria-pressed={activeTab}
                                  onClick={() => setReviewSentence(i)}
                                >
                                  Sentence {sentence.index + 1}
                                </button>
                              );
                            })}
                          </div>
                        )}
                        <div
                          className={explanationScrollCls}
                          data-more-below={ruleMore ? 'true' : undefined}
                          ref={ruleRef}
                          data-fit-flex
                        >
                          {sentenceReview && (
                            <div
                              className={cx(
                                correctedBoxCls,
                                boss && bossCorrectedBoxCls
                              )}
                            >
                              <span
                                className={cx(
                                  correctedLabelCls,
                                  boss && bossCorrectedLabelCls
                                )}
                              >
                                {sentenceReview.isWrong
                                  ? 'Corrected: '
                                  : 'This sentence is correct: '}
                              </span>
                              {sentenceReview.correctText}
                            </div>
                          )}
                          {feedback?.ruleCard && (
                            <RuleCard
                              card={feedback.ruleCard}
                              missed={missedSentence}
                              look={boss ? 'boss' : 'quest'}
                              pickedChoice={
                                feedback.pickedText ??
                                question.choices[
                                  boss
                                    ? (bossMissPick ?? -1)
                                    : answer.selectedIndex
                                ] ??
                                null
                              }
                              koreanShown={koreanShown}
                              onToggleKorean={handleToggleKorean}
                            />
                          )}
                        </div>
                      </aside>
                    )}
                  </div>
                  {error && <div className={errorCls}>{error}</div>}
                  {missOpen && answer && (
                    boss ? (
                      <div
                        className={cx(
                          nextRowCls,
                          splitReview && splitFooterCls,
                          splitReview && bossSplitFooterCls
                        )}
                      >
                        {/* Mikey 11-10: a boss miss is graded F at once
                            and its grade timer pauses until Resume, so it
                            can be challenged here too (an older API with
                            no pause keeps it for the result screen). */}
                        {answer.reviewPending && challengeButton}
                        <span className={cx(nextNoteCls, bossNoteCls)}>
                          {/* a wrong click its check already ruled the
                              question's fault */}
                          {answer.forgiven ? 'Forgiven. Free rematch earned. ' : ''}
                          {answer.reviewPending
                            ? 'Grade timer paused. Take your time.'
                            : reading ? `Next hit in ${secondsLeft}…` : 'Get ready…'}
                        </span>
                        {answer.reviewPending && (
                          <button
                            className={nextCls}
                            disabled={!ready || reading || resuming}
                            onClick={handleResume}
                          >
                            {resuming ? 'Resuming…' : reading ? `Resume in ${secondsLeft}…` : 'Resume'}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div
                        className={cx(
                          nextRowCls,
                          splitReview && splitFooterCls
                        )}
                      >
                        {/* Mikey 10-07: a learner who thinks the key is
                            wrong challenges it right here, by Continue (in
                            this row so the card keeps its height). */}
                        {challengeButton}
                        <span className={nextNoteCls}>
                          {/* an upheld challenge forgives a practice miss */}
                          {answer.caught
                            ? 'The chaser caught you! This stop ends here; try it again.'
                            : answer.forgiven
                              ? // its check already ruled the question
                                // at fault: not counted, not asked again
                                'Forgiven — the question was at fault.'
                              : feedback?.challenge?.upheld &&
                                  run.rules.mode !== 'practice'
                                ? 'Upheld! The answer key is fixed.'
                                : feedback?.challenge?.upheld
                                  ? 'Challenge accepted. The question has been corrected.'
                                  : answer.retry || answer.requeued
                                    ? 'It comes back later in this run.'
                                    : 'That was the last try in this run.'}
                        </span>
                        <button
                          className={nextCls}
                          disabled={!ready || reading}
                          onClick={handleContinue}
                        >
                          {reading
                            ? `Read it · ${secondsLeft}`
                            : 'Continue (Enter)'}
                        </button>
                      </div>
                    )
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      {challengeId != null && (
        <ChallengeModal
          isOpen
          questionId={challengeId}
          // a type that showed the sentence changed (cracked, jammed, in
          // chunks): the bank's own sentence, sent once answered
          questionText={question ? questPresentationText(question) : feedback?.prompt}
          presentation={question || undefined}
          savedReview={savedReview}
          questKind={run.kind}
          questRef={
            question
              ? { runId: run.runId, position: question.position }
              : undefined
          }
          returnLabel="Back to question"
          continueLabel={
            ready && !reading ? (boss ? 'Resume' : 'Continue') : undefined
          }
          onContinue={
            ready && !reading
              ? () => {
                  setChallengeId(null);
                  if (boss) void handleResume();
                  else handleContinue();
                }
              : undefined
          }
          onClose={() => setChallengeId(null)}
        />
      )}
    </div>,
    document.body
  );

  async function handlePick(choiceIndex: number) {
    if (!question || phase !== 'asking') return;
    if (boss && wrongPicks.includes(choiceIndex)) return;
    // -1: a counter's clock ran out
    if (choiceIndex < 0 && !(boss && question.counter)) return;
    if (practice?.busy) return;
    const responseMs = Math.round(performance.now() - shownAt.current);
    setPhase('sending');
    setError('');
    try {
      const result: QuestAnswer = await answerQuestion({
        runId: run.runId,
        position: question.position,
        choiceIndex,
        responseMs
      });
      setRefreshedCombo(null);
      if (boss) {
        const fight = engine as BossFight;
        // the next turn comes with the answer
        const incoming = result.next;
        if (incoming) {
          setQuestions((qs) =>
            qs.some((q) => q.position === incoming.position)
              ? qs
              : [...qs, incoming]
          );
          fight.setQuestion(turnOf(incoming));
        }
        if (question.counter) {
          setAnswers((prev) => ({ ...prev, [result.position]: result }));
          await feedbackBeat(fight);
          fight.counterResult(result.isCorrect || !!result.counterCredited, result.damage || 0, result.hp);
          setReady(false);
          setPhase('waiting');
          return;
        }
        // Compatibility with an older API that has not settled the marble.
        // Never invent a server grade or advance without its confirmation.
        if (!result.isCorrect && !result.settled) {
          if (result.forgiven) forgivenHit.current = result.position;
          setWrongPicks((w) =>
            w.includes(choiceIndex) ? w : [...w, choiceIndex]
          );
          const confirmedWrongCount = result.wrong ?? wrongCount + 1;
          setWrongCount(confirmedWrongCount);
          fight.answerWrong(confirmedWrongCount);
          setPhase('asking');
          return;
        }
        const landed =
          forgivenHit.current === result.position
            ? { ...result, forgiven: true }
            : result;
        setAnswers((prev) => ({ ...prev, [result.position]: landed }));
        setBossMissPick(
          !result.isCorrect
            ? result.selectedIndex
            : wrongPicks.length ? wrongPicks[wrongPicks.length - 1] : null
        );
        if (!result.isCorrect && !landed.forgiven) fight.answerWrong();
        // the crossed-out tries stay up through the review (cleared when
        // the next turn starts)
        await feedbackBeat(fight);
        // Manual review waits for Resume after the throw. An older API
        // keeps its fixed reading pause until both sides support Resume.
        const holdMs = result.readMs || 0;
        fight.answerRight(
          (result.grade || 'F') as Grade,
          holdMs,
          result.hp,
          !!result.reviewPending,
          !!landed.forgiven
        );
        setReady(false);
        setPhase(result.reviewPending || holdMs ? 'bossReview' : 'waiting');
        return;
      }
      const run_ = engine as PracticeRun;
      setAnswers((prev) => ({ ...prev, [result.position]: result }));
      // the next question comes with the answer, already in the next
      // obstacle's type (an older server sends only re-asks, as retry)
      const incoming = result.next || result.retry;
      if (incoming)
        setQuestions((qs) =>
          qs.some((q) => q.position === incoming.position)
            ? qs
            : [...qs, incoming]
        );
      setReady(false);
      if (result.chaser) {
        setChaser(result.chaser);
        run_.setChaser(result.chaser, !!result.caught);
      }
      // Every right sentence's enemy is spared; stomp exactly the wrong set.
      const hint =
        question.format === 'stomp' && result.correctIndex != null
          ? Number(result.correctIndex)
          : null;
      run_.answer(result.isCorrect, hint, !!result.forgiven);
      if (result.isCorrect && (result.rights || 0) >= (result.goal || 5))
        setToFlag(true);
      setPhase(result.isCorrect && !result.caught ? 'waiting' : 'review');
    } catch (e: any) {
      setError(
        e?.response?.data?.error ||
          'That answer did not reach the server. Try again.'
      );
      setPhase('asking');
    }
  }

  // the landed pick's look first, then the throw
  async function feedbackBeat(fight: BossFight) {
    fight.lockIn();
    setPhase('feedback');
    await new Promise((resolve) => setTimeout(resolve, FEEDBACK_BEAT_MS));
  }

  // the modal behind keeps its own Tab trap; keep focus on this layer
  function handleLayerKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    // the Challenge modal traps Tab itself
    if (challengeOpenRef.current) return;
    if (e.key !== 'Tab') return;
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )
    );
    if (!items.length) return;
    e.preventDefault();
    const i = items.indexOf(document.activeElement as HTMLElement);
    const next = e.shiftKey
      ? i <= 0
        ? items.length - 1
        : i - 1
      : i === -1 || i === items.length - 1
        ? 0
        : i + 1;
    items[next].focus();
  }

  async function handleResume() {
    if (!boss || phase !== 'bossReview' || !answer?.reviewPending ||
      !question || !ready || reading || resumingRef.current) return;
    resumingRef.current = true;
    setResuming(true);
    setError('');
    try {
      const result = await resumeReview(run.runId, question.position);
      const fight = engine as BossFight;
      if (result.next) {
        const incoming: QuestQuestion = result.next;
        setQuestions((qs) => qs.some((q) => q.position === incoming.position)
          ? qs.map((q) => q.position === incoming.position ? incoming : q)
          : [...qs, incoming]);
        fight.setQuestion(turnOf(incoming));
      }
      setAnswers((prev) => ({ ...prev, [question.position]: { ...prev[question.position], reviewPending: false } }));
      setReady(false);
      setPhase('waiting');
      fight.resumeReview();
    } catch (e: any) {
      setError(e?.response?.data?.error || 'Could not resume. Your explanation is saved. Try again.');
    } finally {
      resumingRef.current = false;
      setResuming(false);
    }
  }

  function handleContinue() {
    if (reading) return;
    // practice: the run has room for only so many re-asks; a miss with none
    // left (and nothing else open) ends the stop here, uncleared
    if (!boss && !toFlag && nextOpen < 0) {
      finish();
      return;
    }
    setPhase('waiting');
  }

  async function finish() {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setPhase('finishing');
    // let the flag or the boss's last moment play before the result
    await new Promise((resolve) => setTimeout(resolve, 1400));
    try {
      const result = await finishRun(run.runId);
      // the result lists missed questions to challenge, so it needs their text
      const byPosition = new Map(
        questions.map((q) => [
          q.position,
          questPresentationText(q)
        ])
      );
      onFinished(
        result,
        Object.values(answersRef.current).map((a) => ({
          ...a,
          questionText: byPosition.get(a.position),
          presentation: questions.find((q) => q.position === a.position)
        }))
      );
    } catch {
      finishedRef.current = false;
      setError('Could not save the run. Try again from the map.');
    }
  }

  async function refreshQueued() {
    try {
      const fresh = await loadRun(run.runId, { refresh: true });
      const latestAnswers = (fresh?.answers || []) as QuestAnswer[];
      const forgiven = new Set(latestAnswers.filter((a) => a.forgiven).map((a) => a.position));
      const freshChaser = fresh?.rules?.mode === 'practice' ? fresh.rules.chaser : null;
      setAnswers((previous) => Object.fromEntries(Object.entries(previous).map(([position, value]) => [position,
        forgiven.has(Number(position)) ? { ...value, forgiven: true, ...(freshChaser && freshChaser.gap > 0 ? { caught: false } : {}) } : value
      ])));
      if (typeof fresh?.combo === 'number') setRefreshedCombo(fresh.combo);
      if (engine instanceof PracticeRun) {
        engine.misses = latestAnswers.filter((a) => !a.isCorrect && !a.forgiven).length;
        if (freshChaser) {
          setChaser(freshChaser);
          // A challenge refresh can cross the fifth right answer in flight.
          const won = toFlag || fresh.rights >= fresh.rules.goal;
          engine.setChaser(freshChaser, freshChaser.gap === 0 && !won);
        }
      } else if (engine instanceof BossFight && typeof fresh?.hp === 'number') {
        const graded = latestAnswers.filter((a) => !a.counter && a.grade);
        engine.syncForgivenHits(graded.flatMap((a, i) => a.forgiven ? [i] : []), fresh.hp);
      }
      const byPosition = new Map<number, QuestQuestion>(
        (fresh?.questions || []).map((q: QuestQuestion) => [q.position, q])
      );
      setQuestions((qs) => [
        ...qs.map((q) => answersRef.current[q.position] ? q : byPosition.get(q.position) || q),
        ...(fresh?.questions || []).filter((q: QuestQuestion) => !qs.some((old) => old.position === q.position))
      ]);
    } catch {
      // reopening the run shows the new wording
    }
  }

  function handleToggleKorean() {
    setKoreanShown((shown) => {
      saveKoreanShown(!shown);
      return !shown;
    });
  }
}

// Defaults for runs opened against an older API. Only the server resolves
// the answer, including a possible recovery from a preview of zero.
const CHASER_PACE_MS = 12000;
const CHASER_EASE_MS = 360;
const DEFAULT_TIMING = { lossPerSecond: 3, maxSlowLoss: 35 };

function ChaserMeter({
  runner,
  chaser,
  timing = DEFAULT_TIMING,
  paceMs = CHASER_PACE_MS,
  askingSince,
  sending,
  caught
}: {
  runner: PracticeRun;
  chaser: NonNullable<QuestAnswer['chaser']>;
  timing?: Extract<QuestRules, { mode: 'practice' }>['chaserTiming'];
  paceMs?: number;
  askingSince: number | null;
  sending: boolean;
  caught: boolean;
}) {
  const fill = useRef<HTMLSpanElement>(null);
  const [cue, setCue] = useState('ahead');

  useLayoutEffect(() => {
    // Freeze the last preview frame until the server replies.
    if (sending) return;
    function show(gap: number) {
      runner.shownGap = gap;
      if (fill.current)
        fill.current.style.transform = `scaleX(${gap / chaser.start})`;
    }
    // Ease both displays together only when settling a server result.
    // Live creep stays on the question clock without any interpolation lag.
    const from = runner.shownGap;
    let frame = 0;
    if (askingSince === null && from !== chaser.gap) {
      const start = performance.now();
      function settle() {
        const progress = Math.min(1, (performance.now() - start) / CHASER_EASE_MS);
        show(chaser.gap + (from - chaser.gap) * (1 - progress) ** 3);
        if (progress < 1) frame = requestAnimationFrame(settle);
      }
      frame = requestAnimationFrame(settle);
      return () => cancelAnimationFrame(frame);
    }
    show(chaser.gap);
    if (askingSince === null) return;

    const due = askingSince + paceMs;
    let timer = 0;
    function tick() {
      const late = performance.now() - due;
      if (late <= 0) {
        setCue('ahead');
        timer = window.setTimeout(tick, 1 - late);
        return;
      }
      const loss = Math.min(
        timing.maxSlowLoss,
        (late / 1000) * timing.lossPerSecond
      );
      const gap = Math.max(0, chaser.gap - loss);
      show(gap);
      if (!gap) setCue('close!');
      else if (loss === timing.maxSlowLoss) setCue('holding');
      else {
        if (!frame) setCue('gaining');
        frame = requestAnimationFrame(tick);
      }
    }
    tick();
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [askingSince, chaser, paceMs, runner, sending, timing]);

  const label = caught ? 'caught!' : askingSince === null ? 'paused' : cue;
  return (
    <span
      className={cx(
        meterRowCls,
        askingSince !== null && cue !== 'ahead' && chaserWarmCls
      )}
      title="Slow or wrong answers let the chaser gain"
      role="status"
    >
      <span className={pipLabelCls}>Chaser</span>
      <span className={chaserTrackCls}>
        <span className={chaserFillCls} ref={fill} />
      </span>
      <span className={cx(pipLabelCls, chaserCueCls)}>{label}</span>
    </span>
  );
}

const audioCls = css`
  margin-left: auto;
`;
// the status bar above the level, like the canvas HUD
const hudCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.5rem 0.8rem;
  background: #2a2140;
  border-bottom: 3px solid ${INK};
  color: #fff3d0;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
    padding: 0.4rem 0.5rem;
  }
`;
const bossHudCls = css`
  background: #2a1838;
`;
const quitCls = css`
  ${button(WOOD, '#3b1f0c', '#fff3d0')}
  flex-shrink: 0;
  min-height: 4.4rem;
  margin-bottom: 4px;
  padding: 0 0.8rem;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 800;
  text-shadow: 1px 1px 0 ${INK};
  /* phones (8px rem): a 44px thumb target */
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
  }
`;
const labelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 1rem;
  color: #ffd84a;
  ${inkShadow(1)}
`;
const hiddenCls = css`
  display: none;
`;
// the progress marbles on their own row (Mikey 10-07): a dark plate as wide
// as the card, the marbles centered both ways with room around them
const slotsCls = css`
  ${frame(NIGHT, 2)}
  flex: none;
  width: 100%;
  min-height: 5.2rem;
  padding: 0.8rem 1rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 4.4rem;
    padding: 0.6rem 0.6rem;
    gap: 0.5rem;
  }
  @media (max-height: 520px) {
    min-height: 3.6rem;
    padding: 0.4rem 0.6rem;
  }
`;
// filled slots show the run's pixel marble (its letter is drawn on it)
const pipLabelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 1rem;
  color: #c9bfa3;
  white-space: nowrap;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 0.85rem;
  }
`;
// a practice stop's progress: one pip per right answer (5 clear the stop)
const pipCls = css`
  ${frame(PLATE, 1)}
  width: 2.2rem;
  height: 2.2rem;
  flex: none;
  @media (max-width: ${mobileMaxWidth}) {
    width: 1.8rem;
    height: 1.8rem;
  }
`;
const pipOnCls = css`
  ${frame(GOLD, 1)}
`;
const slotCls = css`
  width: 28px;
  height: 28px;
  @media (max-width: ${mobileMaxWidth}) {
    width: 24px;
    height: 24px;
  }
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  background-size: 100% 100%;
  background-repeat: no-repeat;
  image-rendering: pixelated;
  font-size: 0;
  color: transparent;
`;
const emptySlotCls = css`
  background-image: url('${pixelSvg(discRows(12, { dotted: true }), {
    k: '#8d8aa0',
    f: '#4a4160',
    l: '#5a5072',
    s: '#3d3552',
    g: '#6b6286'
  })}');
  font-family: ${PIXEL_FONT};
  font-size: 0.8rem;
  color: #a39cb8;
`;
const DUSK_TAB: Palette = {
  k: '#0d0816',
  l: '#7a56a6',
  f: '#2a1d44',
  s: '#1a1130'
};
const sentenceTabsCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  flex: none;
`;
const sentenceTabCls = css`
  ${frame(TAG, 2)}
  font-family: ${PIXEL_FONT};
  font-size: 0.9rem;
  line-height: 1.4;
  text-transform: uppercase;
  color: ${INK};
  padding: 0.45rem 0.85rem;
  min-height: 3.4rem;
  cursor: pointer;
  filter: drop-shadow(0 3px 0 #b89a5c);
  margin-bottom: 3px;
  transition: transform 0.06s;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      transform: translateY(-1px);
    }
  }
  &:active {
    transform: translateY(3px);
    filter: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 40px;
    font-size: 0.85rem;
  }
`;
const bossSentenceTabCls = css`
  ${frame(DUSK_TAB, 2)}
  color: #e4daf7;
  filter: drop-shadow(0 3px 0 #0d0816);
`;
const sentenceTabActiveCls = css`
  && {
    ${frame(GOLD, 2)}
    color: #3b2200;
    filter: drop-shadow(0 3px 0 #8a5200);
  }
`;
const correctedBoxCls = css`
  padding: 0.8rem 1rem;
  background: #eef9f1;
  border: 2px solid #72c48c;
  border-left: 5px solid #2fa55a;
  color: #163a24;
  font-size: 1.4rem;
  font-weight: 700;
  line-height: 1.45;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.35rem;
    padding: 0.7rem 0.85rem;
  }
`;
const bossCorrectedBoxCls = css`
  background: rgba(47, 165, 90, 0.16);
  border-color: rgba(102, 217, 142, 0.45);
  border-left-color: #4fd17c;
  color: #e9fff0;
`;
const correctedLabelCls = css`
  color: #176b37;
  font-weight: 900;
`;
const bossCorrectedLabelCls = css`
  color: #7df0a6;
`;
const challengeCls = css`
  ${challengeButton()}
  flex: none;
  margin-right: auto;
  min-height: 4rem;
  padding: 0.3rem 1.2rem;
  font-size: 1.1rem;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
  }
  @media (max-height: 520px) and (orientation: landscape) {
    min-height: 40px;
  }
`;
const reviewedCls = css`
  ${reviewedButton()}
  flex: none;
  margin-right: auto;
  min-height: 4rem;
  padding: 0.3rem 1.2rem;
  font-size: 1.1rem;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
  }
  @media (max-height: 520px) and (orientation: landscape) {
    min-height: 40px;
  }
`;
// a miss: the card lays its parts out in a column that fits the card
const missCardCls = css`
  display: flex;
  flex-direction: column;
`;
const missInnerCls = css`
  && {
    flex: 0 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  > * {
    flex: none;
  }
`;
const readyCls = css`
  padding: 4rem 0;
  text-align: center;
  font-family: 'Press Start 2P', monospace;
  font-size: 1.3rem;
  opacity: 0.7;
  @media (max-height: 520px) {
    padding: 1.6rem 0;
  }
`;
const howCls = css`
  margin-top: 0.2rem;
  font-size: 1.3rem;
  font-weight: 800;
  color: #2f6fd1;
`;
const metaCls = css`
  font-size: 1.25rem;
  font-weight: 700;
  opacity: 0.7;
`;
const bossRuleCls = css`
  margin: 0.3rem 0;
  color: #ffb0bf;
  font-size: 1.2rem;
  font-weight: 800;
`;
const questionCls = css`
  margin: 0.3rem 0 1.3rem;
  font-size: 2.1rem;
  font-weight: 800;
  line-height: 1.35;
  overflow-wrap: anywhere;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.8rem;
  }
  /* short screens (phone landscape): keep all four choices in view */
  @media (max-height: 520px) {
    margin: 0.2rem 0 0.6rem;
    font-size: 1.6rem;
  }
`;
const choicesCls = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 0.7rem;
  }
  @media (max-height: 520px) {
    gap: 0.6rem;
  }
  @media (max-height: 520px) and (orientation: landscape) {
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 15rem), 1fr));
  }
`;
// Classic's chunky game buttons; bosses switch to red-purple
const choiceCls = css`
  display: flex;
  min-width: 0;
  align-items: center;
  overflow-wrap: anywhere;
  padding: 1.2rem 1.4rem;
  border-radius: 14px;
  border: 2px solid #2f6fd1;
  background: linear-gradient(#5aa0f2, #3f86e6);
  color: #fff;
  font-size: 1.7rem;
  font-weight: 800;
  text-align: left;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.25);
  box-shadow: 0 4px 0 #2a5fb0;
  cursor: pointer;
  transition:
    transform 0.06s,
    box-shadow 0.06s;
  &:active {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #2a5fb0;
  }
  &:disabled {
    cursor: default;
  }
  /* every answer is a comfortable tap (Mikey 10-11: 39px was too small
     on a phone); px, since a phone's rem is 8px */
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
    padding: 0.9rem 1.2rem;
    font-size: 1.6rem;
  }
  @media (max-height: 520px) {
    min-height: 40px;
    padding: 0.7rem 1rem;
    font-size: 1.4rem;
  }
`;
// the attack's name before its question (the telegraph)
const telegraphCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  min-height: 9rem;
  text-align: center;
`;
const telegraphNameCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 2.6rem;
  color: #ff9db0;
  text-shadow: 3px 3px 0 ${INK};
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 2rem;
  }
`;
const telegraphTagCls = css`
  font-weight: 800;
  font-size: 1.4rem;
  color: #f3eaff;
`;
const bossHowCls = css`
  color: #d9c8ff;
`;
const counterSlotCls = css`
  background: #ffcb32;
  color: ${INK};
`;
const exampleCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;
const meterRowCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
`;
const meterCls = css`
  width: 1.6rem;
  height: 0.9rem;
  border-radius: 3px;
  background: rgba(127, 127, 160, 0.3);
`;
const meterOnCls = css`
  background: #ffcb32;
  box-shadow: 0 0 6px rgba(255, 203, 50, 0.7);
`;
const chaserTrackCls = css`
  width: 10rem;
  height: 0.9rem;
  border-radius: 3px;
  overflow: hidden;
  background: rgba(255, 90, 122, 0.35);
  box-shadow: var(--chaser-glow, none);
`;
const chaserFillCls = css`
  display: block;
  height: 100%;
  background: var(--chaser-fill, #7fd3ff);
  transform-origin: left;
  transition: background-color 180ms;
`;
const chaserCueCls = css`
  min-width: 7em;
  font-size: 1rem;
`;
const chaserWarmCls = css`
  --chaser-glow: 0 0 8px #ff785c88;
  --chaser-fill: #ff9378;
  > span:last-child {
    color: #ffab91;
  }
`;
const bossChoiceCls = css`
  border-color: #9b2d5c;
  background: linear-gradient(#c0407a, #9b2d6a);
  box-shadow: 0 4px 0 #6d1f4b;
`;
const rightCls = css`
  && {
    border-color: #1f9a4c;
    background: linear-gradient(#4fd17c, #2fb862);
    box-shadow: 0 4px 0 #18803e;
  }
`;
const forgivenChoiceCls = css`
  && {
    border-color: #285777;
    background: #356f99;
    box-shadow: 0 4px 0 #204963;
  }
`;
// a miss reads as red at a glance, with readable text (the old pale pink
// at 85% looked like a faded boss button: about 2.5:1). White text clears
// 4.5:1 on every part of the gradient, and a ✗ tells it from the boss's
// magenta buttons without relying on the hue. The ✗ is a badge on the
// corner, out of the flow: a button never changes size when it turns red
// (a boss's crossed brick stayed in its row while the clock ran, instead
// of pushing the words after it along), and a struck line doesn't cross it.
const wrongCls = css`
  && {
    position: relative;
    border-color: #6e1229;
    background: linear-gradient(#d23552, #c02a4a);
    box-shadow: 0 4px 0 #6e1229;
    color: #fff;
    opacity: 1;
  }
  &&::after {
    content: '✗';
    position: absolute;
    /* on the bottom corner, mostly outside the button so it hides little
       of a short word (above it sit the instruction line and the row
       before); the card clips the odd pixel past its padding */
    bottom: -8px;
    right: -6px;
    z-index: 1;
    width: 14px;
    height: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: 2px solid #6e1229;
    border-radius: 50%;
    background: #fff;
    color: #c02a4a;
    font-size: calc(9 * var(--px));
    font-weight: 900;
    line-height: 1;
    text-shadow: none;
    pointer-events: none;
  }
`;
const keyCls = css`
  display: inline-flex;
  flex-shrink: 0;
  width: 2.6rem;
  height: 2.6rem;
  margin-right: 1rem;
  border-radius: 8px;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.25);
`;
const errorCls = css`
  margin-top: 1rem;
  color: #f0607f;
  font-size: 1.3rem;
`;
const nextRowCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  margin-top: 0.6rem;
  @media (max-height: 520px) and (orientation: landscape) {
    margin-top: 0.3rem;
  }
`;
const nextNoteCls = css`
  font-size: 1.25rem;
  font-weight: 700;
  opacity: 0.7;
  flex: 1 1 10rem;
`;
// the boss card is dark: its notes read light (Mikey 10-08: "Get ready…"
// vanished on it)
const bossNoteCls = css`
  color: #f3eefc;
  opacity: 0.85;
`;
const nextCls = css`
  ${button(GOLD, '#8a5200')}
  min-height: 4.8rem;
  margin-bottom: 4px;
  padding: 0.4rem 1.6rem;
  font-size: 1.2rem;
  text-transform: uppercase;
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 44px;
  }
  /* phones on their side: the miss card's row stays as short as the chips */
  @media (max-height: 520px) and (orientation: landscape) {
    min-height: 40px;
  }
`;
