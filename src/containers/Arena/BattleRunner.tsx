import { trackEvent } from '~/helpers/analytics';
import { activeGameplayProps } from '~/constants/appShell';
import { RewardRequirements } from './RewardOffer';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useWelcomeFocusSurface } from '~/containers/App/WelcomeTour/useWelcomeFocusSurface';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { useNavigate } from 'react-router-dom';
import { useAppContext, useNotiContext } from '~/contexts';
import useUserActivity from '~/helpers/hooks/useUserActivity';
import useUserPlace from '~/helpers/hooks/useUserPlace';
import { getArenaBattleActivity } from '~/helpers/arenaActivity';
import { buildTodayStatsPatchFromDailyTaskStatus } from '~/helpers';
import { socket } from '~/constants/sockets/api';
import { mobileMaxWidth } from '~/constants/css';
import { Z_INDEX } from '~/constants/zIndex';
import { ARENA } from './theme';
import ArenaButton from './ArenaButton';
import ArenaLoader from './ArenaLoader';
import { arenaMediaURL } from './media';
import ListeningConsole, { type ListeningTrack } from './ListeningConsole';
import PaperVisual, {
  picturesAreChoices,
  picturesSideBySide,
  tableMarksChoices,
  type Visual
} from './PaperVisual';
import MathText from './MathText';
import PaperText from './PaperText';
import TypedAnswer from './TypedAnswer';
import OrderAnswer, { orderSentence } from './OrderAnswer';
import EssayAnswer from './EssayAnswer';
import SpokenAnswer from './SpokenAnswer';
import MarkReview from './MarkReview';
import PartialCreditReview from './PartialCreditReview';
import C1ScoreReview from './C1ScoreReview';
import StepExplanation from './StepExplanation';
import HelpNudge from './HelpNudge';
import { reviewSteps } from './explanationSteps';
import ParentEmailOffer from './ParentEmailOffer';
import ArenaRewards from './Rewards';
import ArenaBossLootStrip from './ArenaBossLootStrip';
import ArenaBossReactionCard from './ArenaBossReactionCard';
import MasteryProgress from './MasteryProgress';
import { ANSWER_FLUSH_EVENT } from './useAnswerFlush';
import C1ReadingPaper from './C1ReadingPaper';
import PracticeResult from './PracticeResult';
import { isC1Reading } from './examTasks';
import type { ArenaBattle, ArenaItem } from './types';
import AskAgentButton from '~/components/Buttons/AskAgentButton';
import ScoreRules from './ScoreRules';
import type { AssistantAskContext } from '~/containers/App/AssistantDock/dockState';
import {
  WEBSITE_AGENT_NO_PLAY_ATTRIBUTE,
  WEBSITE_AGENT_OFF_LIMITS_ATTRIBUTE
} from '~/helpers/websiteAgentPage';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import { arenaAssistLabel, arenaAssistNote } from '~/helpers/arenaChallengeCopy';

// One sitting of a real exam (Mikey 2026-10-24): the paper looks like the
// real paper (two serif columns, ①-⑤, [3점], <보기>), answers are marked on
// an OMR sheet, the clock is the real time limit and runs out on its own.
// Untimed retakes (Train) have no clock. After submitting, the same paper
// shows the keys and why each answer is right or wrong. Train's re-sits and
// rematches of a finished paper (practiceId, Mikey 11-01) print the same
// paper through this runner; they never pay or rank.

const CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
// polls of a paper still grading (a Train run or a battle), 1.5 s apart
// (about three minutes)
const GRADING_POLL_LIMIT = 120;
// options heard, not printed (TOSEL): the paper shows bare letters
const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

// an option's printed marker: (A)-(E) on English-language exams, ①-⑤ on
// Korean papers (수능 영어 included)
function optionMarker(index: number, letters: boolean) {
  return letters ? `(${LETTERS[index]})` : CIRCLED[index];
}
// how long the result waits between looks while essays are being marked
const MARKING_POLL_MS = 4000;
const MARKING_POLL_LIMIT = 45;

// an essay or spoken answer still being marked (or not yet queued)
function markingPending(item: ArenaItem) {
  return (
    !!item.marked &&
    ['draft', 'queued', 'marking'].includes(item.marking?.status || 'queued')
  );
}
const BODY_FIRST_TYPES = new Set(['eng.order', 'eng.insert']);

// the listening section's opening line, with the numbers this paper prints
// (수능 영어 "1번부터 17번까지", TOEFL Junior "Questions L1 to L42")
function listeningNote(items: ArenaItem[], english: boolean) {
  const first = items[0]?.display || String(items[0]?.no ?? '');
  const last =
    items[items.length - 1]?.display || String(items[items.length - 1]?.no ?? '');
  return english
    ? `Questions ${first} to ${last} are listening questions.`
    : `${first}번부터 ${last}번까지는 듣고 답하는 문제입니다.`;
}

// what the listening broadcast plays, in order: each recording once (a
// shared set's recording once for the set)
function listeningTracks(data: ArenaBattle): ListeningTrack[] {
  const seen = new Set<number>();
  const tracks: ListeningTrack[] = [];
  for (const item of data.items) {
    if (item.section !== 'listening' || item.passageId == null) continue;
    if (seen.has(item.passageId)) continue;
    seen.add(item.passageId);
    const audioPath = data.passages[String(item.passageId)]?.audioPath;
    if (!audioPath) continue;
    // the numbers the paper prints (TOEFL Junior "L12"), a set as first~last
    const members = item.set
      ? data.items.filter((other) => other.set === item.set)
      : [item];
    const printed = (other: ArenaItem) => other.display || String(other.no);
    const label =
      members.length > 1
        ? `${printed(members[0])}~${printed(members[members.length - 1])}`
        : printed(item);
    tracks.push({
      label,
      // the number call's file name: the printed label, a set "15~16" as 15-16
      callKey: label.replace('~', '-'),
      audioPath,
      src: arenaMediaURL(audioPath),
      plays: item.plays || 1,
      type: item.type
    });
  }
  return tracks;
}

function isArtBrief(body: string) {
  // Figure: a 수학 figure note the problem can be solved without
  return /^\s*\[(Picture|Chart|Table|Graph|Map|Photo|Frame|Scene|Figure)\b/i.test(
    body
  );
}

// a picture, chart or map still to come shows a placeholder; a 자료 frame
// or a decorative scene (한국사) is a layout note only
function awaitsArt(body: string) {
  return /^\s*\[(Picture|Chart|Table|Graph|Map|Photo)\b/i.test(body);
}

// a 대화 자료 (한국사): every line "speaker: words", 2 to 6 lines
function isDialogue(text: string) {
  const lines = String(text || '')
    .split('\n')
    .filter((l) => l.trim());
  return (
    lines.length >= 2 &&
    lines.length <= 6 &&
    lines.every((l) => /^[^:\n]{1,10}:\s/.test(l))
  );
}

// 대화 자료 as the paper prints it: the speaker, then the words in a bubble
function DialogueText({ text }: { text: string }) {
  return (
    <div className={dialogueCls}>
      {String(text)
        .split('\n')
        .filter((l) => l.trim())
        .map((line, i) => {
          const at = line.indexOf(':');
          return (
            <div key={i} className={bubbleRowCls}>
              <span className={speakerCls}>{line.slice(0, at)}</span>
              <span className={dialogueBubbleCls}>
                <PaperText text={line.slice(at + 1).trim()} />
              </span>
            </div>
          );
        })}
    </div>
  );
}

// A timeline item's passage also carries its ticks as a text line ("1961
// 5·16 … | (가) | 1964 …") for blind solvers and reviews; the paper draws
// the timeline, so that line is not printed again.
function withoutDrawnTimeline(
  body: string,
  visual: Record<string, unknown> | undefined
) {
  if (visual?.kind !== 'timeline') return body;
  return String(body || '')
    .split('\n')
    .filter((line) => !/\|\s*\(가\)\s*\|/.test(line))
    .join('\n');
}

// the point tag comes from the blueprint, never from authored stem text
function stemText(stem: string) {
  return String(stem || '')
    .replace(/\s*\[\d점\]\s*/g, ' ')
    .trim();
}

export default function BattleRunner({
  battleId,
  practiceId = 0,
  onExit,
  onOpenPractice
}: {
  battleId: number;
  // a Train re-sit or rematch run instead of a battle
  practiceId?: number;
  onExit: () => void;
  onOpenPractice?: (runId: number) => void;
}) {
  // an Arena sitting: the welcome tour waits until they leave it
  useWelcomeFocusSurface();
  const loadArenaBattle = useAppContext(
    (v) => v.requestHelpers.loadArenaBattle
  );
  const saveArenaAnswer = useAppContext(
    (v) => v.requestHelpers.saveArenaAnswer
  );
  const submitArenaBattle = useAppContext(
    (v) => v.requestHelpers.submitArenaBattle
  );
  const changeArenaComponent = useAppContext((v) => v.requestHelpers.changeArenaComponent);
  const loadArenaPractice = useAppContext((v) => v.requestHelpers.loadArenaPractice);
  const saveArenaPracticeAnswer = useAppContext((v) => v.requestHelpers.saveArenaPracticeAnswer);
  const submitArenaPractice = useAppContext((v) => v.requestHelpers.submitArenaPractice);
  const requestArenaMarking = useAppContext(
    (v) => v.requestHelpers.requestArenaMarking
  );
  const onApplyTodayStatsProgress = useNotiContext(
    (v) => v.actions.onApplyTodayStatsProgress
  );
  const [data, setData] = useState<ArenaBattle | null>(null);
  // the review's language: the exam's own unless the member switches
  const [reviewLang, setReviewLang] = useState<'en' | 'ko'>('en');
  useEffect(() => {
    if (data?.battle.exam.language) setReviewLang(data.battle.exam.language);
  }, [data?.battle.exam.language]);
  const hasKoreanReview =
    data?.battle.exam.language === 'en' &&
    // an essay's mark carries Korean feedback too
    !!data?.items.some((i) => i.review?.ko || i.marking?.mark?.feedbackKo);
  const [answers, setAnswers] = useState<
    Record<number, number | string | null>
  >({});
  // spoken answers recorded so far (seconds)
  const [recordings, setRecordings] = useState<Record<number, number | null>>(
    {}
  );
  const markingPollsRef = useRef(0);
  const gradingPollsRef = useRef(0);
  const markingTimerRef = useRef<number | null>(null);
  const gradingTimerRef = useRef<number | null>(null);
  // Leave (or any unmount) stops both polls
  useEffect(
    () => () => {
      if (markingTimerRef.current) window.clearTimeout(markingTimerRef.current);
      if (gradingTimerRef.current) window.clearTimeout(gradingTimerRef.current);
    },
    []
  );
  const [loadError, setLoadError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  // Leave waits for the last answer saves before it exits
  const [leaving, setLeaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [pendingAnswers, setPendingAnswers] = useState<Record<number, number | string | null>>({});
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const unsavedRef = useRef(new Map<number, number | string | null>());
  const autoSubmitFailedRef = useRef(false);
  const [confirmShown, setConfirmShown] = useState(false);
  const [omrOpen, setOmrOpen] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const clockOffsetRef = useRef(0);
  const lastMarkRef = useRef(Date.now());
  const submittedRef = useRef(false);

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [battleId, practiceId]);

  const finished = data?.battle.status === 'finished';
  const answerKeyWithheld = !!data?.battle.answerKeyWithheld;
  // another submit of this paper is being graded (a second tab, or a reply
  // that was lost): the paper waits for it instead of looking open
  const grading = data?.battle.status === 'grading';
  const practice = data?.practice;
  // a timed rematch is the member's own race on the clock: no companions
  // until it is submitted (re-sits and untimed rematches welcome them)
  const noHelp = !finished && (!!data?.battle.mastery?.solo || !!practice?.timed);
  useUserActivity(getArenaBattleActivity(loadError ? null : data?.battle, battleId));
  useUserPlace(
    !loadError && data?.battle && !finished
      ? { kind: 'arena-battle', state: 'active' }
      : null,
    { priority: 5 }
  );
  const component = data?.battle.component;
  const takingBreak = component?.kind === 'break' && !finished;
  const timed = !!data?.battle.deadlineAt && !finished;

  useEffect(() => {
    if (!timed || !data?.battle.deadlineAt) return;
    const deadline = data.battle.deadlineAt;
    const tick = () => {
      const serverNow = Math.floor(Date.now() / 1000) + clockOffsetRef.current;
      const left = Math.max(0, deadline - serverNow);
      setRemaining(left);
      if (left === 0 && !submittedRef.current && !autoSubmitFailedRef.current) void handleSubmit();
    };
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timed, data?.battle.deadlineAt]);

  // the ghost (Mikey 10-24): in an untimed retake, how many you had
  // answered by this point last time
  const [ghostCount, setGhostCount] = useState<number | null>(null);
  useEffect(() => {
    const ghost = data?.ghost;
    if (!ghost?.length || finished || !data) return;
    const startedAt = data.battle.startedAt;
    const tick = () => {
      const elapsed =
        Math.floor(Date.now() / 1000) + clockOffsetRef.current - startedAt;
      setGhostCount(ghost.filter((g) => g.at <= elapsed).length);
    };
    tick();
    const timer = window.setInterval(tick, 5000);
    return () => window.clearInterval(timer);
  }, [data, finished]);

  // the server's clock (HelpNudge)
  const serverNow = useCallback(
    () => Math.floor(Date.now() / 1000) + clockOffsetRef.current,
    []
  );

  const sections = useMemo(() => {
    if (!data) return [];
    const out: { section: string; items: ArenaItem[] }[] = [];
    for (const item of data.items) {
      const last = out[out.length - 1];
      if (last && last.section === item.section) last.items.push(item);
      else out.push({ section: item.section, items: [item] });
    }
    return out;
  }, [data]);

  // Shared floating companions receive current exam context. The solo
  // mastery paper stays hidden until submission.
  useAgentScreenState(
    'arenaBattle',
    data && !finished
      ? {
          live: true,
          exam: data.battle.exam.nameEn,
          kind: practice
            ? practice.kind === 'resit'
              ? 'misses-only re-sit (Train)'
              : `${practice.timed ? 'timed' : 'untimed'} rematch (Train)`
            : data.battle.mode === 'untimed'
              ? 'untimed retake'
              : `${data.battle.length} ${data.battle.difficulty} battle`,
          minutesLeft:
            remaining == null ? null : Math.ceil(remaining / 60),
          answered: data.items.filter(
            (item) => answers[item.no] != null || recordings[item.no] != null
          ).length,
          questions: data.items.length,
          soloMastery: !!data.battle.mastery?.solo,
          ...(practice ? { practiceId: practice.id, timedRematch: practice.timed } : {}),
          battleId: data.battle.id,
          visibleQuestions: noHelp ? [] : data.items.map(item => item.no),
          note: data.battle.mastery?.solo ? 'Solo mastery: review together after submission.'
            : practice?.timed ? 'Timed rematch: the member races their own first attempt. Go through it together after they submit.'
              : practice ? 'Train practice on a paper they already sat (no rewards): teach first, give an explained answer when asked. The member enters every answer.'
                : 'Ordinary exam: teach concepts and steps first. Give an explained answer when asked or after repeated difficulty. The member enters every answer.'
        }
      : null
  );

  if (loadError) {
    return (
      <div className={centerCls}>
        <p>{loadError}</p>
        <button type="button" className={plainButtonCls} onClick={onExit}>
          Back
        </button>
      </div>
    );
  }
  if (!data) return <div className={centerCls}><ArenaLoader text="Opening the exam…" /></div>;
  // A run or exam closed by the old one-at-a-time rule (removed 11-03): it
  // takes no more answers and was never graded. Say so plainly instead of
  // showing a dead paper whose Submit can only fail.
  if (practice?.status === 'abandoned') {
    return (
      <div className={shellCls}>
        <div className={cx(centerCls, leftRunCls)}>
          <p>This {practice.kind === 'resit' ? 're-sit' : 'rematch'} was closed when you started another one, so it was never graded. Runs no longer close each other: start a new one from Train whenever you like.</p>
          <ArenaButton tone="ink" size="md" onClick={onExit}>
            Back to Train
          </ArenaButton>
        </div>
      </div>
    );
  }
  if (!practice && data.battle.status === 'abandoned') {
    return (
      <div className={shellCls}>
        <div className={cx(centerCls, leftRunCls)}>
          <p>This exam was closed when you started another one, so it was never graded and nothing on it counts. Exams no longer close each other: start this exam again from the Arena whenever you like.</p>
          <ArenaButton tone="ink" size="md" onClick={onExit}>
            Back to the Arena
          </ArenaButton>
        </div>
      </div>
    );
  }

  const answeredCount = data.items.filter(
    (item) => answers[item.no] != null || recordings[item.no] != null
  ).length;
  const shownPassages = new Set<number>();
  const readingItems = data.battle.exam.key === 'c1-advanced' ? data.items.filter(isC1Reading) : [];
  // Local drafts remain visible during a save/failure; counts above use only
  // canonical saved answers. Never present a pending draft as a saved receipt.
  const shownAnswers = { ...answers, ...pendingAnswers };

  return (
    <div
      className={shellCls}
      // a timed sitting's clock runs on the server: hold silent website
      // reloads until it is submitted. A submitted paper that is grading
      // has its answers disabled, so the hold ends there.
      {...activeGameplayProps(timed && !grading)}
    >
      {/* while it runs, the agent may see the bar (exam, clock) but tap
          nothing in it (Submit is theirs) */}
      <header
        className={barCls}
        {...(!finished ? { [WEBSITE_AGENT_NO_PLAY_ATTRIBUTE]: 'arenaBattle' } : {})}
      >
        <button type="button" className={plainButtonCls} disabled={submitting} aria-busy={leaving || undefined} onClick={handleLeave}>
          <Icon icon={leaving ? 'spinner' : 'arrow-left'} pulse={leaving} fixedWidth /> {finished ? 'Done' : 'Leave'}
        </button>
        <div className={titleCls}>
          <strong>{data.battle.exam.name}</strong>
          <span>
            {practice ? practiceTitle(practice, data.battle.minutes)
              : component && !finished ? `${component.name} · ${component.minutes} min` : data.battle.mode === 'untimed'
              ? 'Untimed retake'
              : `${lengthLabel(data.battle.length)}${
                  data.battle.difficulty !== 'normal'
                    ? ` · ${data.battle.difficulty === 'hard' ? 'Hard' : 'Easy'}`
                    : ''
                } · ${data.battle.minutes} min`}
          </span>
        </div>
        {timed && remaining != null ? (
          <div className={cx(clockCls, remaining <= 300 && clockLowCls)}>
            <Icon icon="clock" /> {formatClock(remaining)}
          </div>
        ) : (
          <div />
        )}
        {!finished && !takingBreak && component?.state !== 'ready' && (
          <ArenaButton
            tone="red"
            size="md"
            className={submitCls}
            loading={(submitting && !leaving) || grading}
            disabled={submitting || grading || (component?.allowEarlyFinish === false && remaining !== 0)}
            onClick={() => setConfirmShown(true)}
          >
            {component ? 'Submit section' : 'Submit'}
          </ArenaButton>
        )}
      </header>

      {/* never when they chose "I'll take it on alone" (Mikey 11-02); their
          Ask buttons stay */}
      {!finished && !noHelp && !practice && data.battle.mode === 'battle' && data.battle.companion !== 'solo' && !takingBreak && component?.state !== 'ready' && (
        <HelpNudge
          battleId={data.battle.id}
          startedAt={data.battle.startedAt}
          limitSeconds={data.battle.minutes ? data.battle.minutes * 60 : null}
          serverNow={serverNow}
          answered={answeredCount}
          total={data.items.length}
          question={firstBlankAsk(data, answers, recordings)}
          assistant={data.battle.companion}
        />
      )}
      {finished && (practice ? <PracticeResult data={data} onOpenPractice={onOpenPractice} onExit={onExit} /> : <Result data={data} />)}
      {finished && answerKeyWithheld && (
        <p role="status" className={withheldBannerCls}>
          Answer key isn&apos;t shown for blank submissions. Try answering at least one question to review solutions!
        </p>
      )}
      {!finished && !takingBreak && component?.allowEarlyFinish === false && remaining !== 0 && <p className={draftStatusCls}>You can review this section until its clock runs out. {component.index + 1 < component.count ? 'The next section or break opens automatically.' : 'Your saved answers are then submitted.'}</p>}
      {takingBreak && <section className={centerCls} role="status">
        <h2>{component.name}</h2>
        <p>Take a break. Your previous answers are locked, and the next section opens when this clock reaches zero.</p>
      </section>}
      {grading && <p role="status" className={draftStatusCls}><Icon icon="spinner" pulse /> Grading your answers…</p>}
      {!!Object.keys(pendingAnswers).length && <p role="status" className={draftStatusCls}>{!saveError && <><Icon icon="spinner" pulse />{' '}</>}Answers waiting to save: {Object.keys(pendingAnswers).join(', ')}</p>}
      {saveError && <div className={centerCls} role="alert">
        <p>{saveError}</p>
        <button type="button" className={plainButtonCls} disabled={submitting} onClick={retryAnswers}>Retry saves</button>
        {remaining === 0 && <button type="button" className={plainButtonCls} disabled={submitting} onClick={() => void handleSubmit(true)}>Continue with saved answers</button>}
      </div>}
      {component?.state === 'ready' && !finished && <section className={centerCls}>
        <h2>{component.name}</h2>
        <p>The previous component is submitted. Its answers are locked.</p>
        <p>You have {component.minutes} minutes. The clock starts when you press the button below.</p>
        <ArenaButton tone="red" size="md" className={submitCls} loading={submitting} onClick={() => void handleComponentStart()}>
          {`Start ${component.name}`}
        </ArenaButton>
      </section>}
      {/* reviews in both languages, the exam's own first (Mikey 10-24) */}
      {finished && hasKoreanReview && (
        <div className={langBarCls}>
          <span>해설</span>
          {(['en', 'ko'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              className={cx(langCls, reviewLang === lang && langOnCls)}
              onClick={() => setReviewLang(lang)}
            >
              {lang === 'en' ? 'English' : '한국어'}
            </button>
          ))}
        </div>
      )}

      {/* Ordinary exams welcome tutoring. Solo mastery hides the paper;
          the member always enters and submits every answer. */}
      {!takingBreak && <fieldset disabled={!finished && (submitting || grading || remaining === 0)} className={answerFieldsetCls}>
      <div
        className={bodyCls}
        {...(!finished
          ? { [noHelp ? WEBSITE_AGENT_OFF_LIMITS_ATTRIBUTE : WEBSITE_AGENT_NO_PLAY_ATTRIBUTE]: noHelp && practice?.timed ? 'arenaRematch' : 'arenaBattle' }
          : {})}
      >
        <main className={cx(paperCls, readingItems.length > 0 && digitalPaperCls)}>
          <div className={paperHeadCls}>
            {/* a Korean paper's 영역 heading; an English-language exam
                (C1, IELTS, TOEFL) prints its name only */}
            <span>
              {data.battle.exam.language === 'en' &&
              !/^수능 /.test(data.battle.exam.name)
                ? data.battle.exam.name
                : `${data.battle.exam.name.replace(/^수능 /, '')} 영역`}
            </span>
          </div>
          {readingItems.length > 0 && <C1ReadingPaper
            items={readingItems} passages={data.passages} answers={shownAnswers} finished={finished} showReview={!answerKeyWithheld} disabled={finished || submitting || grading || remaining === 0}
            onMark={handleMark}
            renderHelp={!finished && !noHelp && !practice?.sourceAnswerKeyWithheld ? item => <AskAgentButton showLabelOnMobile assistant={data.battle.companion === 'solo' ? undefined : data.battle.companion}
              context={{ kind: 'arenaBattleItem', id: data.battle.id, practiceId: practice?.id, no: item.no, label: `question ${item.display || item.no}`, path: practice ? `/arena?mode=train&practice=${practice.id}` : `/arena?mode=arena&battle=${data.battle.id}` }} /> : undefined}
            renderReview={item => <PaperItem item={item} passage={null} marked={answers[item.no] ?? null} finished reviewOnly
              audioControls={false} allPointTags={false} letters reviewLang={reviewLang} onMark={() => {}}
              ask={{ kind: 'arenaBattleItem', id: data.battle.id, practiceId: practice?.id, no: item.no, label: `question ${item.no}`, path: practice ? `/arena?mode=train&practice=${practice.id}` : `/arena?mode=train&battle=${data.battle.id}` }} />}
          />}
          {sections.map(({ section, items }) => (
            <section key={`${section}-${items[0]?.no}`} className={columnsCls}>
              {section === 'listening' && (
                <p className={sectionNoteCls}>
                  {listeningNote(
                    items,
                    // an English-language exam (TOEFL, IELTS) speaks English
                    data.battle.exam.language === 'en' &&
                      !/^수능 /.test(data.battle.exam.name)
                  )}
                </p>
              )}
              {section === 'listening' &&
                (practice ? practice.timed : data.battle.mode === 'battle') &&
                !finished && (
                  <ListeningConsole
                    battleId={data.battle.id}
                    storageKey={practice ? `arena-listening-practice-${practice.id}` : undefined}
                    examKey={data.battle.exam.key}
                    tracks={listeningTracks(data)}
                    english={
                      data.battle.exam.language === 'en' &&
                      !/^수능 /.test(data.battle.exam.name)
                    }
                  />
                )}
              {items.filter(item => !readingItems.includes(item)).map((item) => {
                const passage =
                  item.passageId != null && !shownPassages.has(item.passageId)
                    ? data.passages[String(item.passageId)]
                    : null;
                if (item.passageId != null) shownPassages.add(item.passageId);
                return (
                  <PaperItem
                    key={item.no}
                    item={item}
                    passage={passage}
                    marked={shownAnswers[item.no] ?? null}
                    allPointTags={data.battle.exam.pointTags === 'all'}
                    letters={data.battle.exam.optionMarkers === 'letters'}
                    problemLayout={data.battle.exam.layout === 'problem' && !item.passageFirst && !item.written}
                    finished={finished}
                    reviewLang={reviewLang}
                    // replay controls only where replays are allowed: Train's
                    // untimed retake and the review after a battle
                    audioControls={finished || (data.battle.mode === 'untimed' && !practice?.timed)}
                    onMark={(choice) => handleMark(item.no, choice)}
                    battleId={data.battle.id}
                    untimed={data.battle.mode === 'untimed' && !practice?.timed}
                    korean={data.battle.exam.language === 'ko'}
                    onRecorded={(seconds) =>
                      setRecordings((prev) => ({ ...prev, [item.no]: seconds }))
                    }
                    onRequestMarking={handleRequestMarking}
                    assistant={data.battle.companion === 'solo' ? undefined : data.battle.companion}
                    ask={
                      (finished ? !answerKeyWithheld : !noHelp && !practice?.sourceAnswerKeyWithheld)
                        ? {
                            kind: 'arenaBattleItem',
                            id: data.battle.id,
                            practiceId: practice?.id,
                            no: item.no,
                            label: `question ${item.display || item.no}`,
                            // Keep this attempt's answers and page, not the
                            // original sitting's answers
                            path: practice ? `/arena?mode=train&practice=${practice.id}` : `/arena?mode=${finished ? 'train' : 'arena'}&battle=${data.battle.id}`
                          }
                        : null
                    }
                  />
                );
              })}
            </section>
          ))}
        </main>

        {!!data.items.length && !readingItems.length && <aside className={cx(omrCls, omrOpen && omrOpenCls)}>
          <button
            type="button"
            className={omrToggleCls}
            onClick={() => setOmrOpen((open) => !open)}
          >
            OMR 답안지 · {answeredCount}/{data.items.length}
            {ghostCount != null && (
              <span className={ghostCls}>
                Last time: {ghostCount} answered by now
              </span>
            )}
            <Icon icon={omrOpen ? 'chevron-down' : 'chevron-up'} />
          </button>
          <div
            className={cx(
              omrGridCls,
              // printed numbers like "LFM42" need a wider number column
              data.items.some((item) => (item.display || '').length > 3) &&
                omrWideNoCls
            )}
          >
            {data.items.map((item) => (
              <div
                key={item.no}
                className={omrRowCls}
                // a matching part's 7-8 options (IELTS, A2 Key) get a bubble
                // each
                style={
                  item.choices.length > 5
                    ? {
                        gridTemplateColumns: `${
                          data.items.some(
                            (other) => (other.display || '').length > 3
                          )
                            ? '4rem'
                            : '2.6rem'
                        } repeat(${item.choices.length}, 1fr)`,
                        gap: '0.1rem'
                      }
                    : undefined
                }
              >
                <span className={omrNoCls}>{item.display || item.no}</span>
                {item.marked || item.written ? (
                  // an essay or recording: written on the paper, ticked here
                  <span className={omrMarkedCls}>
                    {item.marked === 'essay' || item.written
                      ? '서술 · Essay'
                      : '말하기 · Spoken'}{' '}
                    {(item.marked === 'essay' || item.written
                      ? answers[item.no] != null
                      : recordings[item.no] != null) && <Icon icon="check" />}
                  </span>
                ) : item.typed === 'order' ? (
                  // Build a Sentence: built on the paper, ticked here
                  <span className={omrMarkedCls}>
                    Sentence{' '}
                    {answers[item.no] != null && <Icon icon="check" />}
                  </span>
                ) : item.typed ? (
                  // 단답형: the answer sheet's own box, same value as the item's
                  <TypedAnswer
                    compact
                    typed={item.typed}
                    value={shownAnswers[item.no] ?? null}
                    finished={finished}
                    label={
                      data.battle.exam.optionMarkers === 'letters'
                        ? `Question ${item.display || item.no} answer`
                        : `${item.display || item.no}번 답`
                    }
                    onCommit={(value) => handleMark(item.no, value)}
                  />
                ) : (
                  CIRCLED.slice(0, item.choices.length || 5).map(
                    (label, choice) => {
                      const filled = shownAnswers[item.no] === choice;
                      const isKey = finished && item.key === choice;
                      return (
                        <button
                          key={choice}
                          type="button"
                          disabled={finished}
                          aria-label={`${item.display || item.no}번 ${
                            (item.spokenChoices ||
                              data.battle.exam.optionMarkers === 'letters') ? LETTERS[choice] : choice + 1
                          }`}
                          className={cx(
                            bubbleCls,
                            filled && bubbleFilledCls,
                            isKey && bubbleKeyCls
                          )}
                          onClick={() =>
                            handleMark(item.no, filled ? null : choice)
                          }
                        >
                          {filled
                            ? ''
                            : (item.spokenChoices ||
                              data.battle.exam.optionMarkers === 'letters')
                              ? LETTERS[choice]
                              : choice + 1}
                        </button>
                      );
                    }
                  )
                )}
              </div>
            ))}
          </div>
        </aside>}
      </div>
      </fieldset>}

      {confirmShown && (
        // drawn inside the battle screen: a site modal would open beneath it
        <div
          className={confirmBackdropCls}
          role="dialog"
          aria-modal="true"
          {...{ [WEBSITE_AGENT_NO_PLAY_ATTRIBUTE]: 'arenaBattle' }}
        >
          <div className={confirmCls}>
            <strong>{component ? `Submit ${component.name}?` : 'Submit your answers?'}</strong>
            <p>
              {answeredCount < data.items.length
                ? `${data.items.length - answeredCount} questions are still blank. Blank answers are wrong.${answeredCount === 0 && !component ? " Blank submissions don't show the answer key." : ''}`
                : 'Your answers will be graded now.'}
            </p>
            {component && <p>You cannot return to this component. Unused time does not carry over.</p>}
            <div className={confirmButtonsCls}>
              <button
                type="button"
                className={plainButtonCls}
                onClick={() => setConfirmShown(false)}
              >
                Keep working
              </button>
              <button
                type="button"
                className={submitCls}
                onClick={() => {
                  setConfirmShown(false);
                  void handleSubmit();
                }}
              >
                Submit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  async function load() {
    try {
      const battle: ArenaBattle = practiceId ? await loadArenaPractice(practiceId) : await loadArenaBattle(battleId);
      clockOffsetRef.current =
        battle.battle.serverNow - Math.floor(Date.now() / 1000);
      setData(battle);
      submittedRef.current = battle.battle.status === 'finished';
      setAnswers(
        Object.fromEntries(battle.items.map((item) => [item.no, item.answer]))
      );
      setRecordings(
        Object.fromEntries(
          battle.items
            .filter((item) => item.recording)
            .map((item) => [item.no, item.recording!.seconds])
        )
      );
      if (battle.battle.status === 'grading') {
        scheduleGradingPoll();
      } else if (battle.battle.status === 'finished') {
        // essays are marked after the battle: look again until the marks are in
        scheduleMarkingPoll(battle);
      }
    } catch {
      setLoadError('This exam could not be opened.');
    }
  }

  // a choice index, or a typed answer (committed on blur or Enter)
  function handleMark(no: number, choice: number | string | null) {
    if (finished || submittedRef.current) return;
    const value = typeof choice === 'string' && !choice.trim() ? null : choice;
    if (unsavedRef.current.has(no) ? unsavedRef.current.get(no) === value : (answers[no] ?? null) === value) return;
    const elapsed = Date.now() - lastMarkRef.current;
    lastMarkRef.current = Date.now();
    enqueueAnswer(no, value, elapsed);
  }

  function enqueueAnswer(no: number, value: number | string | null, elapsed = 0) {
    unsavedRef.current.set(no, value);
    setPendingAnswers(previous => ({ ...previous, [no]: value }));
    saveQueueRef.current = saveQueueRef.current.then(async () => {
      try {
        const saved = practiceId
          ? await saveArenaPracticeAnswer({ runId: practiceId, no, answer: value })
          : await saveArenaAnswer({ battleId, no, answer: value, responseMs: elapsed });
        if (!saved?.saved) throw new Error('Answer was not saved');
        setAnswers(previous => ({ ...previous, [no]: saved.answer }));
        if (unsavedRef.current.get(no) === value) {
          unsavedRef.current.delete(no);
          setPendingAnswers(previous => { const next = { ...previous }; delete next[no]; return next; });
        }
        if (!unsavedRef.current.size) setSaveError('');
      } catch {
        setSaveError('Some answers could not be saved. Your draft is still here. Retry before submitting.');
      }
    });
  }

  function retryAnswers() {
    autoSubmitFailedRef.current = false;
    for (const [no, value] of unsavedRef.current) enqueueAnswer(no, value);
  }

  async function handleSubmit(savedOnly = false) {
    if (submittedRef.current) return;
    if (!savedOnly) window.dispatchEvent(new Event(ANSWER_FLUSH_EVENT));
    submittedRef.current = true;
    setSubmitting(true);
    try {
      await saveQueueRef.current;
      if (unsavedRef.current.size && !savedOnly) throw new Error('Unsaved answers');
      const result: ArenaBattle & { dailyTaskStatus?: any } =
        practiceId ? await submitArenaPractice(practiceId)
          : component ? await changeArenaComponent(battleId, component.index, 'finish') : await submitArenaBattle(battleId);
      setData(result);
      setAnswers(Object.fromEntries(result.items.map(item => [item.no, item.answer])));
      clockOffsetRef.current = result.battle.serverNow - Math.floor(Date.now() / 1000);
      if (!practice && !finished && result.battle.status === 'finished') {
        trackEvent('arena_exam_complete', {mode: result.battle.mode === 'untimed' ? 'untimed' : 'timed'});
      }
      submittedRef.current = result.battle.status === 'finished';
      autoSubmitFailedRef.current = false;
      unsavedRef.current.clear();
      setPendingAnswers({});
      setSaveError('');
      setRemaining(null);
      // a finished battle can clear today's A goal
      if (result.dailyTaskStatus) {
        onApplyTodayStatsProgress({
          newStats: buildTodayStatsPatchFromDailyTaskStatus(
            result.dailyTaskStatus
          )
        });
      }
      if (result.battle.status === 'grading') scheduleGradingPoll();
      else scheduleMarkingPoll(result);
    } catch {
      submittedRef.current = false;
      autoSubmitFailedRef.current = true;
      setSaveError(unsavedRef.current.size ? 'Some answers are not saved. Retry, or continue with the answers already saved if time has expired.' : 'Submission could not be confirmed. Refresh or try submitting again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComponentStart() {
    if (!component || submitting) return;
    setSubmitting(true);
    try {
      const result: ArenaBattle = await changeArenaComponent(battleId, component.index, 'start');
      setData(result);
      setAnswers(Object.fromEntries(result.items.map(item => [item.no, item.answer])));
      clockOffsetRef.current = result.battle.serverNow - Math.floor(Date.now() / 1000);
      submittedRef.current = false;
      autoSubmitFailedRef.current = false;
      setRemaining(null);
      setSaveError('');
    } catch {
      setSaveError('The next component could not be opened. Try again.');
    } finally { setSubmitting(false); }
  }

  // A Train run's grading that never finishes (a crash) is taken over by the
  // server after about two minutes. Either kind of paper stops looking after
  // about three and says so; the error screen's Back leads out.
  function scheduleGradingPoll() {
    if (gradingPollsRef.current >= GRADING_POLL_LIMIT) {
      setLoadError(practiceId
        ? 'Grading is taking longer than usual. Go back to Train and open this run again in a minute.'
        : 'Grading is taking longer than usual. Go back to the Arena and open this exam again in a minute.');
      return;
    }
    gradingPollsRef.current += 1;
    if (gradingTimerRef.current) window.clearTimeout(gradingTimerRef.current);
    gradingTimerRef.current = window.setTimeout(load, 1500);
  }

  function scheduleMarkingPoll(battle: ArenaBattle) {
    const settlementPending = Boolean(
      battle.battle.marking &&
        !battle.battle.marking.settled &&
        battle.battle.marking.total > 0 &&
        battle.battle.marking.marked === battle.battle.marking.total
    );
    if (!battle.items.some(markingPending) && !settlementPending) return;
    if (markingPollsRef.current >= MARKING_POLL_LIMIT) return;
    markingPollsRef.current += 1;
    if (markingTimerRef.current) window.clearTimeout(markingTimerRef.current);
    markingTimerRef.current = window.setTimeout(load, MARKING_POLL_MS);
  }

  // answers that waited for AI Energy (or failed): mark them now, then look
  async function handleRequestMarking() {
    await requestArenaMarking(battleId);
    markingPollsRef.current = 0;
    await load();
  }

  function handleLeave() {
    if (submittedRef.current && !finished) return;
    if (finished) { onExit(); return; }
    window.dispatchEvent(new Event(ANSWER_FLUSH_EVENT));
    submittedRef.current = true;
    setSubmitting(true);
    setLeaving(true);
    void saveQueueRef.current.then(() => {
      if (!unsavedRef.current.size) onExit();
      else setSaveError('Your latest answers have not saved yet. Retry saves before leaving.');
    }).finally(() => { submittedRef.current = false; setSubmitting(false); setLeaving(false); });
  }
}

// One question as the paper prints it (also Train's 오답 deck cards, which
// pass no: 0 to print no number)
export function PaperItem({
  item,
  passage: suppliedPassage,
  marked,
  finished,
  reviewLang,
  audioControls,
  allPointTags,
  letters = false,
  problemLayout = false,
  onMark,
  battleId = 0,
  untimed = false,
  korean = false,
  onRecorded,
  onRequestMarking,
  ask = null,
  assistant,
  reviewOnly = false,
  stepped = true
}: {
  item: ArenaItem;
  allPointTags: boolean;
  // (A)-(E) instead of ①-⑤ (English-language exams)
  letters?: boolean;
  problemLayout?: boolean;
  reviewLang: 'en' | 'ko';
  passage: { kind: string; body: string; audioPath: string | null } | null;
  marked: number | string | null;
  finished: boolean;
  audioControls: boolean;
  onMark: (choice: number | string | null) => void;
  // essay and spoken answers (a battle only, never Train's cards)
  battleId?: number;
  untimed?: boolean;
  korean?: boolean;
  onRecorded?: (seconds: number) => void;
  onRequestMarking?: () => Promise<void>;
  // "Ask Zero/Ciel" about this question, once it is the member's to go
  // through (a submitted battle's review, a deck card, an answered drill)
  ask?: AssistantAskContext | null;
  assistant?: 'Zero' | 'Ciel';
  reviewOnly?: boolean;
  // the explanation one step at a time (StepExplanation); a parent's copy
  // of the paper shows it whole
  stepped?: boolean;
}) {
  const passage = item.passageFirst ? null : suppliedPassage;
  const listening = item.section === 'listening';
  const ko = reviewLang === 'ko';
  const review =
    item.review && ko && item.review.ko
      ? { ...item.review, ...item.review.ko, steps: item.review.ko.steps }
      : item.review;
  // the given text of an order or insertion item comes before the passage,
  // as on the real paper; a summary or <보기> box comes after it
  const bodyFirst = BODY_FIRST_TYPES.has(item.type);
  // a missed question's stepped explanation carries its own "Ask about
  // step N"
  const stepAsk =
    !!ask &&
    stepped &&
    finished &&
    !item.correct &&
    !item.marked &&
    !item.written &&
    reviewSteps(review?.explanation || '', review?.steps).length > 1;
  return (
    // an essay or recording takes the page's full width, as the answer
    // sheet's writing space does
    <>
    {!reviewOnly && item.heading && <div className={cx(sectionNoteCls, wideItemCls)}>
      <h3>{item.heading.title}</h3><p>{item.heading.directions}</p>
    </div>}
    {!reviewOnly && item.passageFirst && suppliedPassage && suppliedPassage.body.trim() && <div className={cx(itemCls, passageCls, wideItemCls)}><PaperText text={suppliedPassage.body} /></div>}
    <article className={cx(itemCls, (item.fullWidth || item.marked || item.written) && wideItemCls, item.visual && picturesSideBySide(item.visual as unknown as Visual) && pictureItemCls)}>
      {!reviewOnly && <>
      {passage && listening && audioControls && (
        <div className={audioCls}>
          {passage.audioPath ? (
            <audio
              controls
              src={arenaMediaURL(passage.audioPath)}
              preload="none"
            />
          ) : (
            <span>(Audio for this question is being prepared.)</span>
          )}
        </div>
      )}
      {problemLayout && (passage || (item.body && !isArtBrief(item.body))) && (
        // 수학: the number, the setup inline, any box, then the question
        <>
          {passage && (
            <div className={problemCls}>
              {item.no > 0 && <b>{item.display || item.no}.</b>}{' '}
              <PaperText text={passage.body} />
            </div>
          )}
          {item.body && !isArtBrief(item.body) && (
            <div className={boxCls}>
              <PaperText text={item.body} />
            </div>
          )}
        </>
      )}
      <p className={stemCls}>
        {item.no > 0 && !(problemLayout && passage) && <b>{item.display || item.no}.</b>}{' '}
        <MathText text={stemText(item.stem)} />
        {(allPointTags || item.points === 3) && (
          <span className={pointsCls}> [{item.points}점]</span>
        )}
      </p>
      {item.unscored && <p className={sectionNoteCls}>Unscored</p>}
      {item.body && bodyFirst && !problemLayout && (
        <div className={boxCls}>
          <PaperText text={item.body} />
        </div>
      )}
      {item.visual ? (
        <PaperVisual
          visual={item.visual as unknown as Visual}
          writingPrompt={!!item.written}
          marked={typeof marked === 'number' ? marked : null}
          onMark={finished ? undefined : onMark}
          optionMarkers={
            !item.spokenChoices &&
            picturesAreChoices(item.visual as unknown as Visual, item.choices)
              ? item.choices.map((_, i) => optionMarker(i, letters))
              : undefined
          }
        />
      ) : (
        item.body &&
        awaitsArt(item.body) && (
          // a picture or chart item's body is the art brief, never shown
          <div className={artPendingCls}>(그림 / 도표)</div>
        )
      )}
      {passage && passage.body.trim() && !listening && !problemLayout && !(item.heard && !finished) && (
        <div className={passageCls}>
          {isDialogue(passage.body) ? (
            <DialogueText text={passage.body} />
          ) : (
            <PaperText text={withoutDrawnTimeline(passage.body, item.visual)} />
          )}
        </div>
      )}
      {item.body &&
        !bodyFirst &&
        !problemLayout &&
        item.typed !== 'order' &&
        !isArtBrief(item.body) && (
        <div className={boxCls}>
          <PaperText text={item.body} />
        </div>
      )}
      {(item.marked === 'essay' || item.written) && (
        <EssayAnswer
          no={item.no}
          task={item.task}
          value={typeof marked === 'string' ? marked : null}
          finished={finished}
          korean={korean}
          onCommit={onMark}
        />
      )}
      {item.marked === 'spoken' && (
        <SpokenAnswer
          battleId={battleId}
          no={item.no}
          task={item.task}
          recording={item.recording ?? null}
          finished={finished}
          retakeAllowed={untimed}
          // a heard prompt plays once before the answer; replays only where
          // the paper allows them (Train's retake, the review)
          promptSrc={item.promptAudio ? arenaMediaURL(item.promptAudio) : null}
          promptReplay={finished || untimed}
          korean={korean}
          onSaved={(seconds) => onRecorded?.(seconds)}
        />
      )}
      {finished && item.marked && (
        <>
          <MarkReview
            item={item}
            ko={ko}
            onRequestMarking={onRequestMarking}
          />
          {review?.explanation && (
            <p className={strongAnswerCls}>
              <b>{ko ? '좋은 답안은: ' : 'A strong answer: '}</b>
              <MathText text={review.explanation} />
            </p>
          )}
        </>
      )}
      {finished && item.written && review?.explanation && <p className={strongAnswerCls}>
        <b>{ko ? '쓰기 연습 안내: ' : 'Writing practice notes: '}</b><MathText text={review.explanation} />
      </p>}
      {item.typed === 'order' && (
        <OrderAnswer
          frame={item.body || ''}
          tiles={item.choices}
          value={marked}
          finished={finished}
          label={
            letters
              ? `Question ${item.display || item.no} sentence`
              : `${item.display || item.no}번 문장`
          }
          onCommit={onMark}
        />
      )}
      {item.typed && item.typed !== 'order' && (
        <div className={typedRowCls}>
          <TypedAnswer
            typed={item.typed}
            value={marked}
            finished={finished}
            prompt={letters ? 'Answer' : '답'}
            label={
              letters
                ? `Question ${item.display || item.no} answer`
                : `${item.display || item.no}번 답`
            }
            onCommit={onMark}
          />
        </div>
      )}
      {!item.typed &&
        !item.marked &&
        !item.written &&
        !(
          item.visual && tableMarksChoices(item.visual as unknown as Visual)
        ) && (
          <ol
            className={cx(
              choicesCls,
              (item.spokenChoices ||
                item.choices.every((choice, i) => choice.trim() === CIRCLED[i])) &&
                markerRowCls
            )}
          >
            {item.choices.map((choice, index) => {
              const chosen = marked === index;
              const isKey = finished && item.key === index;
              const wrongPick = finished && chosen && item.key != null && item.key !== index;
              return (
                <li key={index}>
                  <button
                    type="button"
                    disabled={finished}
                    aria-pressed={chosen}
                    className={cx(
                      choiceCls,
                      chosen && choiceChosenCls,
                      isKey && choiceKeyCls,
                      wrongPick && choiceWrongCls
                    )}
                    onClick={() => onMark(chosen ? null : index)}
                  >
                    <span className={circledCls}>
                      {optionMarker(index, letters || !!item.spokenChoices)}
                    </span>
                    {/* a marker choice (the underlined ① of a grammar item) is
                    printed once, as the paper does; spoken options are only
                    heard, so the paper prints the bare letters */}
                    {item.spokenChoices || choice.trim() === CIRCLED[index] ? (
                      ''
                    ) : (
                      <>
                        {' '}
                        <MathText text={choice} displayStyle />
                      </>
                    )}
                  </button>
                </li>
              );
            })}
          </ol>
        )}
      </>}
      {finished && item.review && !item.marked && !item.written && (
        <div
          className={cx(
            reviewCls,
            item.correct ? reviewRightCls : reviewWrongCls
          )}
        >
          <b>
            {item.correct ? (
              ko ? (
                '정답'
              ) : (
                'Correct'
              )
            ) : (
              <>
                {ko ? '정답:' : 'Answer:'}{' '}
                {item.typed === 'order' ? (
                  <span className={typedKeyCls}>
                    {orderSentence(item.body, item.choices, item.key)}
                  </span>
                ) : item.typed ? (
                  <span className={typedKeyCls}>{String(item.key ?? '')}</span>
                ) : (
                  <span className={glyphCls}>
                    {optionMarker(Number(item.key ?? 0), letters)}
                  </span>
                )}
              </>
            )}
          </b>
          {item.typed && (!item.correct || item.typed === 'transformation') && (
            <p>
              {ko ? '내 답: ' : 'Your answer: '}
              {marked == null || marked === ''
                ? ko
                  ? '(빈칸)'
                  : '(blank)'
                : item.typed === 'order'
                  ? orderSentence(item.body, item.choices, marked)
                  : String(marked)}
            </p>
          )}
          {item.partialCredit && <PartialCreditReview credit={item.partialCredit} ko={ko} />}
          {review!.evidence && (
            <p className={evidenceCls}>
              “<PaperText text={review!.evidence} />”
            </p>
          )}
          {/* why their pick goes wrong comes first, then the solution one
              step at a time */}
          {typeof marked === 'number' &&
            !item.correct &&
            review!.why?.[marked] && (
              <p>
                {ko ? (
                  <>
                    <span className={glyphCls}>
                      {optionMarker(marked, letters)}
                    </span> 오답
                    이유:{' '}
                  </>
                ) : (
                  <>
                    Why <span className={glyphCls}>
                      {optionMarker(marked, letters)}
                    </span> is
                    wrong:{' '}
                  </>
                )}
                <MathText text={review!.why[marked]} />
              </p>
            )}
          {stepped || review?.steps?.length ? (
            <StepExplanation
              text={review!.explanation}
              steps={review?.steps}
              ko={ko}
              startOpen={!stepped || !!item.correct}
              staticView={!stepped}
              ask={stepAsk && ask ? { ...ask, ...(ko ? { reviewLang: 'ko' as const } : {}) } : null}
              assistant={assistant}
            />
          ) : (
            <p>
              <MathText text={review!.explanation} />
            </p>
          )}
        </div>
      )}
      {ask && !stepAsk && (
        <div className={askRowCls}>
          {/* words on phones too (Mikey 11-02): the face alone was easy to miss */}
          <AskAgentButton context={ko ? { ...ask, reviewLang: 'ko' } : ask} assistant={assistant} showLabelOnMobile />
        </div>
      )}
    </article>
    </>
  );
}

function Result({ data }: { data: ArenaBattle }) {
  const { battle } = data;
  const estimate = battle.estimate?.grade;
  // essay and spoken answers: their marks are AI estimates and may still be
  // on their way; the score says so until they are all in
  const markedItems = data.items.filter((item) => item.marked);
  const aiMarked = markedItems.length > 0;
  const waiting = markedItems.filter(
    (item) => item.marking?.status !== 'marked'
  );
  // marks still coming, or in but not yet settled into the score: the win
  // (and the daily goal) is decided after marking
  // (marks only add points, so a score already at the win line is final)
  const markingOpen = !battle.won && (waiting.length > 0 || (!!battle.marking && !battle.marking.settled));
  const waitingPoints = waiting.reduce((sum, item) => sum + item.points, 0);
  const needsEnergy = waiting.some((item) =>
    ['awaiting', 'failed'].includes(item.marking?.status || '')
  );
  // marks already in count now; the server adds them to the battle's score
  // once every mark is in (settled)
  const shownPoints =
    battle.rawPoints == null
      ? null
      : battle.rawPoints +
        (battle.marking && !battle.marking.settled
          ? battle.marking.markedPoints || 0
          : 0);
  const navigate = useNavigate();
  const shareArenaBattle = useAppContext(
    (v) => v.requestHelpers.shareArenaBattle
  );
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState('');
  const [sharedId, setSharedId] = useState(0);
  const shareArenaBattleWithAI = useAppContext(
    (v) => v.requestHelpers.shareArenaBattleWithAI
  );
  const [agentSharing, setAgentSharing] = useState<'zero' | 'ciel' | null>(
    null
  );
  const [agentShared, setAgentShared] = useState<Record<string, boolean>>({});
  const [agentError, setAgentError] = useState('');
  return (
    <div className={resultCls} role="region" aria-label="Exam results" tabIndex={0}>
      <div>
        <span className={resultLabelCls}>
          {/* an Easy or Hard score is that mode's, never a real 등급 */}
          {battle.difficulty === 'hard'
            ? 'Score on Hard'
            : battle.difficulty === 'easy'
              ? 'Score on Easy'
              : 'Score'}
        </span>
        <strong>
          {shownPoints} / {battle.maxPoints}
        </strong>
        {/* win or not, in words (Mikey 11-08): the reward target pays XP,
            but only a win counts as beating the exam and, on a Full timed
            exam, for today's Arena goals */}
        {battle.mode === 'battle' && battle.winAt != null && (
          <>
            <span className={winStatusCls} role="status">
              {markingOpen
                ? `Win: ${battle.winAt}+ · decided after marking`
                : battle.won
                  ? `Win! You reached ${battle.winAt}+`
                  : `Not a win: ${battle.winAt}+ wins`}
            </span>
            {battle.length === 'full' && (
              <span className={resultNoteCls}>{dailyGoalNote(battle, markingOpen)}</span>
            )}
          </>
        )}
        {battle.exam.scoreRules && <span className={resultNoteCls}><ScoreRules rules={battle.exam.scoreRules} /> Writing and experimental questions are unscored.</span>}
        {aiMarked && (
          <span className={resultNoteCls}>
            {waiting.length
              ? needsEnergy
                ? `Includes AI estimates · up to ${waitingPoints} points wait for marking (below)`
                : `Includes AI estimates · marking ${waiting.length === 1 ? 'one more answer' : `${waiting.length} more answers`} (up to ${waitingPoints} points)…`
              : 'Includes AI-estimated marks'}
          </span>
        )}
      </div>
      {battle.grade != null && (
        <div>
          <span className={resultLabelCls}>
            {aiMarked
              ? 'Grade on this paper · AI estimate'
              : 'Grade on this paper'}
          </span>
          <strong>{gradeText(battle.exam.gradeLabels, battle.grade)}</strong>
        </div>
      )}
      <div>
        <span className={resultLabelCls}>Hunter Rank</span>
        <strong>
          {estimate
            ? `about ${gradeText(battle.exam.gradeLabels, estimate.grade)} (likely ${gradeText(battle.exam.gradeLabels, estimate.low)}–${gradeText(battle.exam.gradeLabels, estimate.high)})`
            : battle.exam.aiMarked
              ? 'Not estimated for this exam'
              : 'Still tracking'}
        </strong>
      </div>
      <div className={rewardPanelCls}>
        {battle.mode === 'battle' && !markingOpen && battle.winAt != null && (
          <ArenaBossReactionCard
            examKey={battle.exam.key}
            examNameEn={battle.exam.nameEn}
            won={battle.won}
            soloCatalystSlug={battle.satchelLoot?.soloCatalystSlug}
          />
        )}
        {battle.masteryProgress && <MasteryProgress progress={battle.masteryProgress} />}
        {battle.mastery && <p role="status">{battle.mastery.version === 2 && battle.mastery.solo
          ? battle.marking?.pending || battle.reward?.rewardPending
            ? 'Mastery progress will update after final marking.'
            : battle.mastery.rewardTier
              ? `${battle.mastery.rewardTier === 'perfect' ? 'Full-marks' : 'Pass'} mastery reward collected! Check the exam’s mastery tracker for the remaining reward and your next step.`
              : 'No reserved mastery reward earned this time. Clear 10 more different Full Hard papers, with Zero or Ciel if you like, before another solo attempt.'
          : battle.masteryProgress
            ? battle.mastery.clearedAt ? 'This Full Hard clear counts toward mastery.' : 'This paper did not add a qualifying clear.'
          : battle.mastery.completed
          ? 'Solo mastery complete! Your one-time mastery reward is shown below. Future papers return to ordinary rewards.'
          : battle.mastery.clearedAt
            ? `Full Hard mastery: ${Math.min(battle.mastery.required, battle.mastery.clearsBefore + 1)} / ${battle.mastery.required} different papers cleared.`
            : battle.marking?.pending || battle.reward?.rewardPending
              ? 'Mastery progress will update after final marking.'
              : `Full Hard mastery: ${battle.mastery.clearsBefore} / ${battle.mastery.required} clears. This paper did not advance it.`}</p>}
        {battle.rewardOffer && <>
          <p>Reward target: {battle.rewardOffer.target} / {battle.rewardOffer.max}</p>
          <RewardRequirements requirements={battle.rewardOffer.requirements} results />
        </>}
        <ArenaRewards
          xp={battle.reward?.xpEarned}
          coins={battle.reward?.coinsEarned}
          rewardPending={battle.reward?.rewardPending}
          markingPending={battle.reward?.markingPending}
          rewardStatus={battle.reward?.rewardStatus}
          scoreBonusXp={battle.reward?.scoreBonusXpEarned}
          scoreBonusCoins={battle.reward?.scoreBonusCoinsEarned}
          emptyNote={battle.mode === 'untimed' ? 'Practice · no rewards' : 'Daily exam reward limit reached'}
        />
        {battle.satchelLoot?.items?.length ? (
          <ArenaBossLootStrip loot={battle.satchelLoot} />
        ) : null}
      </div>
      {battle.scaleReport && <C1ScoreReview report={battle.scaleReport} />}
      {/* A timed battle can be shared as a challenge on Home. */}
      {battle.mode === 'battle' && (
        <div className={shareCls}>
          {!battle.won ? (
            battle.winAt != null && (
              <span className={winHintCls}>
                Win with {battle.winAt}+ to share this paper as a challenge
              </span>
            )
          ) : sharedId ? (
            <ArenaButton
              tone="paper"
              size="md"
              onClick={() =>
                navigate(`/arena?mode=arena&challenge=${sharedId}`)
              }
            >
              <Icon icon="check" /> Shared to Home · See challenge
            </ArenaButton>
          ) : (
            <ArenaButton
              tone="red"
              size="md"
              loading={sharing}
              onClick={handleShare}
            >
              Share as a challenge
            </ArenaButton>
          )}
          {shareError && <span className={agentErrorCls} role="alert">{shareError}</span>}
          {battle.won && arenaAssistLabel(battle) && (
            <span className={winHintCls}>
              {arenaAssistNote(arenaAssistLabel(battle)!)}
            </span>
          )}
          {/* private coaching (Mikey 10-24, Daily Reflection's way): the
              result and every miss go to Zero or Ciel's chat */}
          {!battle.answerKeyWithheld && (['zero', 'ciel'] as const).map((target) => (
            <ArenaButton
              key={target}
              tone="paper"
              size="md"
              loading={agentSharing === target}
              disabled={!!agentShared[target]}
              onClick={() => handleShareWithAgent(target)}
            >
              {agentShared[target]
                ? `Sent to ${target === 'zero' ? 'Zero' : 'Ciel'} ✓`
                : `Ask ${target === 'zero' ? 'Zero' : 'Ciel'} to coach me`}
            </ArenaButton>
          ))}
          {agentError && <span className={agentErrorCls}>{agentError}</span>}
        </div>
      )}
      {/* after a timed win, optionally send the result to a parent (Mikey
          10-24): Korean, exam terms, a one-time reward when the parent
          confirms a first parent email */}
      {battle.mode === 'battle' && battle.mastery?.completed && (
        <ParentEmailOffer battleId={battle.id} />
      )}
    </div>
  );

  async function handleShareWithAgent(target: 'zero' | 'ciel') {
    setAgentSharing(target);
    setAgentError('');
    try {
      const result = await shareArenaBattleWithAI(battle.id, target);
      if (result?.channelId) socket.emit('join_chat_group', result.channelId);
      setAgentShared((prev) => ({ ...prev, [target]: true }));
    } catch (error: any) {
      setAgentError(
        error?.code === 'ARENA_ALREADY_SHARED'
          ? 'Already sent.'
          : error?.message || 'Could not send it. Please try again.'
      );
    } finally {
      setAgentSharing(null);
    }
  }

  async function handleShare() {
    if (sharing) return;
    setSharing(true);
    setShareError('');
    try {
      const { challengeId } = await shareArenaBattle(battle.id);
      setSharedId(challengeId);
    } catch (error: any) {
      setShareError(error?.message || 'Sharing did not work. Please try again.');
    } finally {
      setSharing(false);
    }
  }
}

// The first question still blank, as an Ask attachment (HelpNudge).
function firstBlankAsk(
  data: ArenaBattle,
  answers: Record<number, number | string | null>,
  recordings: Record<number, number | null>
) {
  const item = data.items.find(
    (i) => answers[i.no] == null && recordings[i.no] == null && !i.written
  );
  if (!item) return null;
  return {
    kind: 'arenaBattleItem',
    id: data.battle.id,
    no: item.no,
    label: `question ${item.display || item.no}`,
    path: `/arena?mode=arena&battle=${data.battle.id}`
  };
}

// the exam's own grade name (1급, 불합격) or "N등급"
function gradeText(labels: string[] | null | undefined, grade: number) {
  return labels?.[grade - 1] || `${grade}등급`;
}

// the header: what kind of run, and its clock
function practiceTitle(practice: NonNullable<ArenaBattle['practice']>, minutes: number | null) {
  if (practice.kind === 'resit') return `Re-sit mistakes · ${practice.questions} question${practice.questions === 1 ? '' : 's'} · untimed`;
  if (!practice.timed) return 'Rematch · untimed';
  return minutes ? `Rematch · ${minutes} min` : 'Rematch · timed';
}

function lengthLabel(length: string) {
  return length === 'full'
    ? 'Full exam'
    : length === 'medium'
      ? 'Medium'
      : 'Short';
}

function formatClock(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

// The paper's type, as the real booklet sets it: English in Times New Roman
// and Korean in a Myeongjo serif (신명조 is commercial; these are the
// closest system and free faces). The Latin face comes first so English
// letters and punctuation never fall to the Korean font, which draws ’ and
// “ ” full-width ("It’  s"). 'Arena Old Hangul' covers only archaic jamo (see paperFont.ts).
const PAPER_SERIF =
  "'Times New Roman', Tinos, 'Arena Old Hangul', 'Noto Serif KR', 'Nanum Myeongjo', AppleMyungjo, Batang, serif";

// above the site header and nav, below the modal stack so any modal opens cleanly over it
const shellCls = css`
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX.fullscreenActivity};
  display: flex;
  flex-direction: column;
  background: #e9e5dc;
`;

// a Train run left behind: one short message in the middle of the screen
const leftRunCls = css`
  flex: 1;
  padding: 1.6rem;
  text-align: center;
  font-size: 1.5rem;
  font-weight: 700;
  p {
    max-width: 42rem;
  }
`;

const centerCls = css`
  min-height: 40vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  font-size: 1.6rem;
`;

const barCls = css`
  display: grid;
  grid-template-columns: auto 1fr auto auto;
  align-items: center;
  gap: 1.2rem;
  padding: 0.8rem 1.6rem;
  background: ${ARENA.paper};
  border-bottom: 3px solid ${ARENA.line};
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: auto minmax(0, 1fr) auto;
    > button:last-child:not(:first-child) {
      grid-column: 2 / -1;
      justify-self: end;
    }
  }
`;

const titleCls = css`
  display: flex;
  flex-direction: column;
  strong {
    font-size: 1.7rem;
  }
  span {
    font-size: 1.2rem;
    color: ${ARENA.inkSoft};
  }
`;

const clockCls = css`
  font-variant-numeric: tabular-nums;
  font-size: 1.8rem;
  font-weight: 800;
  display: inline-flex;
  gap: 0.6rem;
  align-items: center;
`;

const clockLowCls = css`
  color: ${ARENA.accent};
`;

const plainButtonCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  border: none;
  background: none;
  font: inherit;
  font-size: 1.4rem;
  font-weight: 700;
  cursor: pointer;
  color: ${ARENA.ink};
`;

const submitCls = css`
  padding: 0.7rem 1.6rem;
  border: 3px solid ${ARENA.line};
  border-radius: 10px;
  background: ${ARENA.accent};
  color: #fff;
  font: inherit;
  font-size: 1.5rem;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 3px 3px 0 ${ARENA.line};
  &:disabled {
    opacity: 0.6;
  }
`;

const bodyCls = css`
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 1.6rem;
  padding: 1.6rem;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.6rem;
    padding-bottom: 5.6rem;
  }
`;

// The answer lock sits between the fixed screen and its scrolling paper.
// Keep that height constraint through the fieldset; otherwise the paper
// expands to its full content height and its lower questions are clipped.
const answerFieldsetCls = css`
  flex: 1;
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 0;
  margin: 0;
  padding: 0;
`;

const paperCls = css`
  container: arena-paper / inline-size;
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  background: #fff;
  color: #111;
  font-family: ${PAPER_SERIF};
  padding: 2.4rem 3rem 4rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.4rem 1.2rem 3rem;
  }
`;

const paperHeadCls = css`
  text-align: center;
  border-bottom: 2px solid #111;
  margin-bottom: 1.6rem;
  span {
    display: inline-block;
    font-size: 2.6rem;
    font-weight: 700;
    padding: 0.4rem 1.6rem;
  }
`;

const digitalPaperCls = css`
  padding: 1rem;
  @media (max-width: ${mobileMaxWidth}) { padding: 0; }
`;

const draftStatusCls = css`margin:0;padding:.5rem 1.6rem;background:#fff7dc;color:#604910;font-size:1.3rem;`;

const withheldBannerCls = css`
  margin: 0;
  padding: 0.75rem 1.6rem;
  background: #fff7dc;
  color: #604910;
  border-bottom: 2px solid ${ARENA.line};
  font-size: 1.35rem;
  font-weight: 700;
  text-align: center;
`;

const columnsCls = css`
  column-count: 2;
  column-gap: 3rem;
  column-rule: 1px solid #111;
  margin-bottom: 2rem;
  @media (max-width: ${mobileMaxWidth}) {
    column-count: 1;
  }
`;

const sectionNoteCls = css`
  font-size: 1.35rem;
  margin: 0 0 1.2rem;
  break-inside: avoid;
`;

const itemCls = css`
  break-inside: avoid;
  margin-bottom: 2.2rem;
  font-size: 1.45rem;
  line-height: 1.7;
`;

const wideItemCls = css`
  column-span: all;
`;

// Picture options need two readable pictures per row. When the paper is too
// narrow for that inside one of its two columns (a tablet beside the OMR
// sheet), the item takes the paper's full width instead.
const pictureItemCls = css`
  @container arena-paper (max-width: 61rem) {
    column-span: all;
  }
`;

const stemCls = css`
  margin: 0 0 0.8rem;
  b {
    font-weight: 700;
  }
`;

const pointsCls = css`
  font-weight: 700;
`;

const passageCls = css`
  border: 1px solid #111;
  padding: 1rem 1.2rem;
  margin-bottom: 0.8rem;
  white-space: pre-wrap;
  text-align: justify;
`;

const boxCls = css`
  border: 1px solid #111;
  padding: 0.8rem 1.2rem;
  margin-bottom: 0.8rem;
  white-space: pre-wrap;
`;

const audioCls = css`
  margin-bottom: 0.6rem;
  font-size: 1.25rem;
  color: #555;
  audio {
    width: 100%;
  }
`;

const choicesCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
`;

const choiceCls = css`
  display: block;
  width: 100%;
  text-align: left;
  border: none;
  background: none;
  font: inherit;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  cursor: pointer;
  color: inherit;
  &:hover:not(:disabled) {
    background: #f3efe6;
  }
  &:disabled {
    cursor: default;
  }
`;

const circledCls = css`
  display: inline-block;
  min-width: 1.6em;
`;

const choiceChosenCls = css`
  background: #ece6d6;
  font-weight: 700;
`;

const choiceKeyCls = css`
  background: #dff2e3;
`;

const choiceWrongCls = css`
  background: #f8dcd8;
  text-decoration: line-through;
`;

const askRowCls = css`
  display: flex;
  justify-content: flex-end;
  margin-top: 0.8rem;
`;

const reviewCls = css`
  margin-top: 0.8rem;
  padding: 0.8rem 1rem;
  border-radius: 6px;
  font-family: system-ui, sans-serif;
  font-size: 1.3rem;
  line-height: 1.5;
  p {
    margin: 0.4rem 0 0;
  }
`;

const reviewRightCls = css`
  background: #eef8f0;
`;

const reviewWrongCls = css`
  background: #fbefed;
`;

const evidenceCls = css`
  font-style: italic;
`;

const omrCls = css`
  width: 25rem;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  background: #fbf3f3;
  border: 2px solid #c9302c;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    width: auto;
    max-height: 4.8rem;
    border-width: 2px 0 0;
    transition: max-height 0.2s;
  }
`;

const omrOpenCls = css`
  @media (max-width: ${mobileMaxWidth}) {
    max-height: 70vh;
  }
`;

const omrToggleCls = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  padding: 1.2rem;
  border: none;
  border-bottom: 1px solid #c9302c;
  background: #f6e2e2;
  color: #a1221f;
  font: inherit;
  font-size: 1.3rem;
  font-weight: 800;
  cursor: pointer;
`;

const omrGridCls = css`
  overflow-y: auto;
  padding: 0.8rem 1rem 1.6rem;
`;

const omrRowCls = css`
  display: grid;
  grid-template-columns: 2.6rem repeat(5, 1fr);
  align-items: center;
  gap: 0.3rem;
  padding: 0.15rem 0;
  &:nth-of-type(5n) {
    border-bottom: 1px solid #e3b4b2;
    padding-bottom: 0.4rem;
    margin-bottom: 0.3rem;
  }
`;

const omrWideNoCls = css`
  > div {
    grid-template-columns: 4rem repeat(5, 1fr);
  }
  > div > span:first-of-type {
    font-size: 0.95rem;
  }
`;

const omrNoCls = css`
  font-size: 1.15rem;
  font-weight: 800;
  color: #a1221f;
  text-align: right;
  padding-right: 0.4rem;
`;

const bubbleCls = css`
  width: 1.9rem;
  height: 2.5rem;
  justify-self: center;
  border: 1.5px solid #c9302c;
  border-radius: 50%;
  background: #fff;
  color: #c9302c;
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  padding: 0;
  &:disabled {
    cursor: default;
  }
`;

const bubbleFilledCls = css`
  background: #111;
  border-color: #111;
`;

const bubbleKeyCls = css`
  box-shadow: 0 0 0 2px #2f9e5b;
`;

const langBarCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.6rem 1rem;
  background: ${ARENA.paper};
  border-bottom: 2px solid ${ARENA.line};
  font-size: 1.3rem;
  font-weight: 800;
`;

const langCls = css`
  padding: 0.2rem 0.9rem;
  border: 2px solid ${ARENA.line};
  border-radius: 999px;
  background: #fff;
  font-weight: 800;
  cursor: pointer;
`;

const langOnCls = css`
  background: ${ARENA.ink};
  color: #fff;
`;

const dialogueCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
`;

const bubbleRowCls = css`
  display: flex;
  align-items: flex-start;
  gap: 0.8rem;
`;

const speakerCls = css`
  flex: none;
  min-width: 4.4rem;
  padding-top: 0.5rem;
  font-weight: 700;
  text-align: right;
`;

const dialogueBubbleCls = css`
  flex: 1;
  padding: 0.5rem 0.9rem;
  border: 1px solid #222;
  border-radius: 14px;
  background: #fff;
`;

const shareCls = css`
  flex-direction: row !important;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem;
`;

// What a finished Full timed result means for the daily Arena goal, in one
// line (Mikey 11-08). A battle counts on the day it started; any win gives
// Basic, a win at the member's age level or higher also gives Excellence.
function dailyGoalNote(battle: ArenaBattle['battle'], markingOpen: boolean) {
  const goal = battle.dailyGoal;
  const ageText = (level: number) => (level >= 19 ? 'Adult' : String(level));
  if (markingOpen) return 'Whether it counts for the daily Arena goal is decided after marking.';
  if (goal?.masteryClearedToday) return "This solo mastery clear counts for today's Arena Basic and Excellence goals.";
  if (!battle.won) {
    return `Only a Full win counts for the daily Arena goal.${(battle.reward?.xpEarned || 0) > 0 ? ' This result still earned XP and Coins at the reward target.' : ''}`;
  }
  if (!goal) return 'A Full win counts for the daily Arena goal.';
  if (!goal.startedToday) return 'Wins count for the Arena goal of the day the exam was started.';
  if (goal.memberAgeLevel == null) return "This win counts for today's Arena Basic goal. Excellence by exam needs an approved birthday.";
  return goal.examAgeLevel >= goal.memberAgeLevel
    ? "This win counts for today's Arena Basic and Excellence goals."
    : `This win counts for today's Arena Basic goal. Excellence needs an exam at age level ${ageText(goal.memberAgeLevel)} or higher (this one is ${ageText(goal.examAgeLevel)}).`;
}

const winStatusCls = css`
  font-size: 1.3rem;
  font-weight: 800;
  line-height: 1.4;
`;

const winHintCls = css`
  align-self: center;
  font-size: 1.25rem;
  font-weight: 800;
  opacity: 0.9;
`;

// its own line under the OMR title
const ghostCls = css`
  order: 3;
  flex-basis: 100%;
  margin-top: 0.3rem;
  text-align: left;
  font-size: 1.15rem;
  font-weight: 700;
  opacity: 0.8;
`;

const agentErrorCls = css`
  width: 100%;
  text-align: center;
  font-size: 1.2rem;
  font-weight: 700;
`;

const resultCls = css`
  /* Detailed score reports must leave room to read the paper on short screens. */
  flex-shrink: 0;
  max-height: 40%;
  overflow-y: auto;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 3rem;
  padding: 1rem;
  background: ${ARENA.train};
  color: #fff;
  border-bottom: 3px solid ${ARENA.line};
  div {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  strong {
    font-size: 2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 1.2rem;
    strong {
      font-size: 1.5rem;
    }
  }
`;

const resultNoteCls = css`
  font-size: 1.1rem;
  font-weight: 700;
  opacity: 0.9;
`;

const resultLabelCls = css`
  font-size: 1.1rem;
  font-weight: 700;
  opacity: 0.85;
  text-transform: uppercase;
`;

// above the sticky listening console (z-index 1), which otherwise covers the
// dialog's buttons when it sits mid-screen
const confirmBackdropCls = css`
  position: absolute;
  inset: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.45);
  padding: 1.6rem;
`;

const confirmCls = css`
  width: 100%;
  max-width: 42rem;
  background: ${ARENA.paper};
  border: 3px solid ${ARENA.line};
  border-radius: 14px;
  box-shadow: 5px 5px 0 ${ARENA.line};
  padding: 2rem;
  strong {
    font-size: 2rem;
  }
  p {
    font-size: 1.5rem;
    color: ${ARENA.inkSoft};
  }
`;

const confirmButtonsCls = css`
  display: flex;
  justify-content: flex-end;
  gap: 1.2rem;
  margin-top: 1.6rem;
`;

// the circled numbers exist in the paper's serif, not in the UI sans
const glyphCls = css`
  font-family: ${PAPER_SERIF};
`;

// marker-only choices (① ② ③ ④ ⑤ of an underline item, the bare (A)-(D) of
// picture and spoken options) sit in one row: each is a full-size touch
// target, and as large on a phone as on the desktop paper
const markerRowCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1.6rem;
  li button {
    width: auto;
    min-width: 44px;
    min-height: 44px;
    text-align: center;
  }
  @media (max-width: ${mobileMaxWidth}) {
    justify-content: space-between;
    gap: 0.8rem;
    font-size: 1.8rem;
  }
`;

const artPendingCls = css`
  border: 1px dashed #999;
  padding: 2.4rem 1rem;
  margin-bottom: 0.8rem;
  text-align: center;
  color: #888;
  font-size: 1.3rem;
`;

// an essay or spoken answer's line in the OMR panel
const omrMarkedCls = css`
  grid-column: 2 / -1;
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 1.1rem;
  font-weight: 800;
  color: #a1221f;
`;

const strongAnswerCls = css`
  margin: 0.6rem 0 0;
  font-family: system-ui, sans-serif;
  font-size: 1.25rem;
  line-height: 1.5;
  color: #444;
`;

// 단답형: the answer box under the stem, as the booklet leaves room for work
const typedRowCls = css`
  margin: 1.2rem 0 0.4rem;
`;

const typedKeyCls = css`
  font-variant-numeric: tabular-nums;
  font-weight: 900;
`;

// 수학's problem text: inline after the number, no box
const problemCls = css`
  margin: 0 0 0.6rem;
  line-height: 1.9;
`;

const rewardPanelCls = css`
  padding: 0.8rem 1rem;
  border-radius: 8px;
  background: ${ARENA.paper};
  color: ${ARENA.ink};
  max-width: 100%;
  && strong { font-size: inherit; }
`;
