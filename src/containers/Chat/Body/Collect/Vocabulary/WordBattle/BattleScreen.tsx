import { trackEvent } from '~/helpers/analytics';
import {
  featureHealthErrorCode,
  reportFeatureHealth
} from '~/helpers/featureHealthBeacon';
import { activeGameplayProps } from '~/constants/appShell';
import { dictionaryView } from '../WordModal/wordShape';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import MonsterSprite, { MonsterPose } from '~/components/WordMonster/MonsterSprite';
import { backdropUri, HEART, HEART_EMPTY, HEART_HALF, SCROLL, SPEAKER, STAR } from './art';
import { playBattleSound } from './battleSfx';
import {
  BossTelegraphView,
  EXAM_LABELS,
  examTurnLine,
  HuntStreakView,
  streakEscalationLine,
  telegraphTurnLine
} from './battleFlow';
import {
  BossGuardMeter,
  commandTelegraphCls,
  commandWeaknessCls,
  counterTagChipCls,
  DesperationBanner,
  FlowImpactStamp,
  FlowStamp,
  hitStopFlashCls,
  HuntStreakBadge,
  MomentumMeter,
  panelFeverCls,
  streakSceneClass,
  TelegraphBanner,
  weaknessTagChipCls
} from './BattleFlowHud';
import CardPopup from './CardPopup';
import ParryWindow, { ParryChallenge, ParryResult } from './ParryWindow';
import LastWordWindow, { LastWordChallenge, LastWordResult } from './LastWordWindow';
import { createReadTimes, ReadKey } from './readTimes';
import { MeaningPanel, RecapWordView, WordMeaningView, WordRecap } from './WordMeaning';
import BattleLogModal from './BattleLogModal';
import ExploringScene, { EncounterFlash, useExplorePhase } from './ExploringScene';
import LootWindow from './LootWindow';
import {
  AttackTier,
  BattleEvent,
  applyEvent,
  BattleMeter,
  cardKoLine,
  computePromptRevealDelayMs,
  computeQuestionWindowMs,
  eventHoldMs,
  eventLine,
  FIRST_BATTLE_TIP,
  FOCUS_CAP,
  formatRightAnswer,
  freeStrikeLine,
  heartSlots,
  hpBand,
  koLines,
  monsterTurnLine,
  pickMissedClaimReasons,
  TIER_TAGS,
  turnFlagText,
  answerVerdict,
  lastWordAftermath,
  lastWordDanger,
  openingTip,
  survivorLines
} from './turns';
import { ServerLoot, summarizeLoot } from './loot';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  COMMAND_NAMES,
  QuestionType,
  commandLine,
  defeatLines,
  encounterLines,
  hitLine,
  missLine,
  practiceWinLine,
  ranAwayLines,
  rehuntEscapeLines,
  rehuntLines,
  rematchLines
} from './lines';

const PIXEL_FONT = "'Press Start 2P', monospace";
const TYPE_MS = 24;
// How long a card effect or stun line stays readable after it finishes typing.
const READ_HOLD_MS = 2000;
const PREPARE_POLL_MS = 1500;
const PREPARE_MAX_POLLS = 45;

export interface BattleQuestion {
  index: number;
  type: QuestionType;
  prompt: string;
  choices?: string[];
  claims?: string[];
  hint?: string | null;
  letters?: number;
  hasSentenceAudio?: boolean;
  timeLimitMs: number;
  revealDelayMs: number;
  // Engine 2: whose question this is, and for the monster's, the word it
  // attacks with and where that word came from.
  side?: 'player' | 'monster';
  attacker?: { word: string; tier: AttackTier };
  // Defense rules 2: your free strike (the stunned monster's turn).
  free?: boolean;
  // Satchel Battle Crafts applied to this question.
  eliminatedChoiceIndices?: number[];
  hourglassBoosted?: boolean;
  // Battle Flow Big Wins: Boss telegraphed heavy strike.
  telegraph?: BossTelegraphView;
}

// What a finished battle paid (loot.ts): base Word Master points for playing,
// XP and Coins on a win, and every drop the win rolled.
export type BattleLoot = ServerLoot;

export interface BattleState {
  status:
    | 'ready'
    | 'preparing'
    | 'active'
    | 'won'
    | 'lost'
    | 'discovered'
    | 'quizzed'
    | 'read'
    | 'off'
    | 'unavailable';
  playId?: number;
  wordId: number;
  word: string;
  wordLevel: number;
  hearts?: number;
  questionIndex?: number;
  question?: BattleQuestion | null;
  awaitingContinue?: boolean;
  servedAgoMs?: number;
  won?: boolean;
  loot?: BattleLoot;
  unlocked?: Record<string, any>;
  answered?: {
    questionIndex: number;
    correct: boolean;
    timedOut: boolean;
    correctIndex?: number;
    answers?: boolean[];
    spelling?: string;
    rationale?: string;
    claimReasons?: string[];
    revealHoldMs?: number;
    aegisShielded?: boolean;
    // What the word really means, right or wrong (older servers leave it out).
    meaning?: WordMeaningView;
    // It is about to be asked outright, so it comes after that question.
    meaningLater?: boolean;
    // `rationale` is only the dictionary meaning again.
    rationaleFromDictionary?: boolean;
  };
  // A finished battle: every word in it.
  recap?: RecapWordView[];
  stale?: boolean;
  aegisActive?: boolean;
  // Monster Den: a rematch (practice, never pays), the identity pool's
  // battles left today (null: unknown), when they reset (ms), and whether
  // the word waits in the member's Den (null: no Den yet).
  practice?: boolean;
  battlesLeft?: number | null;
  battleLimit?: number;
  resetAt?: number;
  captured?: boolean | null;
  // Re-hunt: a re-hunt battle's own states carry rehunt: true (and, after
  // another escape, when the next one opens). A lost word's state carries
  // escape: when its re-hunt opens, or that one is under way.
  rehunt?: boolean;
  rehuntReadyAt?: number;
  escape?: RehuntEscape;
  // Engine 2 (turns.ts): the meters, this answer's events in order, and how
  // a lost battle ended. Absent from engine-1 battles and older servers.
  engine?: number;
  battle?: BattleMeter;
  events?: BattleEvent[];
  reason?: 'ko' | 'escaped';
  // Battle Flow Big Wins: server-tracked consecutive victory streak.
  huntStreak?: HuntStreakView;
  // A surprise parry waits before the next question; `parry` once opened,
  // `parried` once answered.
  parryPending?: boolean;
  parry?: ParryChallenge;
  parried?: ParryResult;
  // A regular's last word, the same way.
  lastWordPending?: boolean;
  lastWord?: LastWordChallenge;
  lastWordSaid?: LastWordResult;
}

export interface RehuntEscape {
  ready: boolean;
  readyAt: number;
  active: boolean;
  battlesLeft: number | null;
  battleLimit: number;
  resetAt: number;
}

export interface BattleApi {
  start: (wordId: number) => Promise<BattleState>;
  answer: (args: {
    playId: number;
    questionIndex: number;
    answer: number | Array<boolean | null> | string;
    elapsedMs?: number;
    manualWrongContinue?: boolean;
    deferNextQuestion?: boolean;
    parryReady?: boolean;
  }) => Promise<BattleState>;
  // No answer opens the surprise parry; an answer (-1: out of time) ends it.
  parry?: (args: { playId: number; answer?: number; elapsedMs?: number }) => Promise<BattleState>;
  // The same for a last word (0-3, or -1: out of time).
  lastWord?: (args: { playId: number; answer?: number; elapsedMs?: number }) => Promise<BattleState>;
  continueBattle?: (args: {
    playId: number;
    questionIndex?: number;
  }) => Promise<BattleState>;
  loadAudio: (args: { playId: number; kind: 'word' | 'sentence' }) => Promise<Blob>;
}

type Phase = 'loading' | 'talk' | 'question' | 'loot' | 'done' | 'error';

// Feature Health: an error screen a member saw (counts only), e.g.
// detail "rehunt:answer:http_500".
function reportBattleErrorScreen(
  mode: string,
  outcome: 'error_banner' | 'prepare_timeout' | 'sync_error',
  step: string,
  error?: unknown
) {
  reportFeatureHealth({
    feature: 'word_battle_screen',
    outcome,
    detail: [mode, step, featureHealthErrorCode(error)].filter(Boolean).join(':')
  });
}

// Waits that stop while the tab is hidden, so a battle never plays on (and
// never heats a phone) in the background.
const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    const go = () => setTimeout(resolve, ms);
    if (typeof document !== 'undefined' && document.hidden) {
      document.addEventListener('visibilitychange', function onShow() {
        if (document.hidden) return;
        document.removeEventListener('visibilitychange', onShow);
        go();
      });
    } else go();
  });

function useDocumentHidden() {
  const [hidden, setHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return hidden;
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

function useNarrowViewport() {
  const [narrow, setNarrow] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 480
  );
  useEffect(() => {
    const onResize = () => setNarrow(window.innerWidth <= 480);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return narrow;
}

// Whole-number sprite scales so the pixels stay crisp; bosses are drawn
// bigger (approved art: 5x for level 5 against 3x for levels 1-2).
function monsterScaleFor(level: number, narrow: boolean) {
  if (narrow) return level >= 5 ? 4 : level >= 3 ? 3 : 2;
  return level >= 5 ? 5 : level >= 3 ? 4 : 3;
}

// The battle itself: a first-person, turn-based fight in a classic style, all
// original. Monster centred on its backdrop, hearts top left, a text window
// that types the battle lines, and a command window with the question.
export default function BattleScreen({
  initial,
  api,
  onFinished,
  onClose,
  practice = false,
  rehunt = false,
  speed = 1
}: {
  initial: BattleState;
  api: BattleApi;
  onFinished: (finished: BattleState) => void;
  onClose?: () => void;
  // A Monster Den rematch: the same battle, practice only (no loot reel).
  practice?: boolean;
  // A re-hunt of a monster that ran away: its own lines; loot as a battle.
  rehunt?: boolean;
  // tests and previews run the typed lines faster
  speed?: number;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const loadSatchel = useAppContext((v) => v.requestHelpers?.loadSatchel);
  const recordReads = useAppContext((v) => v.requestHelpers?.recordWordBattleReads);
  const [readTimes] = useState(() => createReadTimes());
  const applyBattleConsumable = useAppContext(
    (v) => v.requestHelpers?.useBattleConsumable
  );
  const word = initial.word;
  const level = Math.max(1, Math.min(5, Number(initial.wordLevel) || 1));
  const narrow = useNarrowViewport();
  const monsterScale = monsterScaleFor(level, narrow);
  const [phase, setPhase] = useState<Phase>('loading');
  const [startAttempt, setStartAttempt] = useState(0);
  const [line, setLine] = useState('');
  const [typed, setTyped] = useState('');
  // Mikey 12-06 binding rule: wrong answers NEVER auto-advance on a timer.
  // After the turn's feedback renders, battle progression pauses here until
  // the learner explicitly clicks Continue (or presses Enter/Space).
  const [manualContinue, setManualContinue] = useState<{
    state: BattleState;
    isFinal: boolean;
    busy: boolean;
    error: string;
    reason: 'wrong_review' | 'continue_error';
  } | null>(null);
  const manualContinueRef = useRef(manualContinue);
  manualContinueRef.current = manualContinue;
  const manualContinueArmedAtRef = useRef(0);
  const continuingRef = useRef(false);
  // Tapping the battle text finishes the current line and skips its hold
  // (card effects and stuns stay up long enough to read; a tap moves on).
  const skipTap = useRef(0);
  const skipWaiters = useRef(new Set<() => void>());
  // Next, under a right answer's meaning: works at once, and cuts short what is
  // left of the turn's show.
  const [nextReady, setNextReady] = useState(false);
  const nextPressed = useRef(false);
  const nextWaiter = useRef<(() => void) | null>(null);
  const nextArmedAt = useRef(0);
  const holdOrTap = useCallback(
    (ms: number) =>
      new Promise<void>((resolve) => {
        if (nextPressed.current) return resolve();
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          skipWaiters.current.delete(finish);
          resolve();
        };
        skipWaiters.current.add(finish);
        wait(ms).then(finish);
      }),
    []
  );
  const skipLine = useCallback(() => {
    skipTap.current++;
    for (const finish of [...skipWaiters.current]) finish();
  }, []);
  const pressNext = useCallback(() => {
    if (nextPressed.current || Date.now() < nextArmedAt.current) return;
    nextPressed.current = true;
    readTimes.done();
    playBattleSound('select');
    skipLine();
    nextWaiter.current?.();
  }, [readTimes, skipLine]);
  useEffect(() => {
    if (!nextReady) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const interactive = (event.target as HTMLElement | null)?.closest?.('button, a, input, textarea, select');
      if (interactive && !interactive.matches(':disabled')) return;
      event.preventDefault();
      pressNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextReady, pressNext]);
  const [pose, setPose] = useState<MonsterPose>('idle');
  const [entered, setEntered] = useState(false);
  const [ranAway, setRanAway] = useState(false);
  const [shake, setShake] = useState(false);
  const [hearts, setHearts] = useState(2);
  const [lostHeart, setLostHeart] = useState(-1);
  const [question, setQuestion] = useState<BattleQuestion | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [claimPicks, setClaimPicks] = useState<(boolean | null)[]>([null, null, null]);
  const claimPicksRef = useRef<(boolean | null)[]>(claimPicks);
  const [spellInput, setSpellInput] = useState('');
  const [answerReveal, setAnswerReveal] = useState<BattleState['answered'] | null>(null);
  const [verdict, setVerdict] = useState<{ correct: boolean; text: string; rationale?: string } | null>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [burst, setBurst] = useState<string | null>(null);
  const [burstTone, setBurstTone] = useState<'gold' | 'white' | 'big'>('gold');
  // Mikey 11-25: when YOU dodge, the scene sidesteps and the word pops by
  // your hearts, so it never reads as the monster dodging.
  const [playerDodge, setPlayerDodge] = useState(false);
  const [finished, setFinished] = useState<BattleState | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const logOpenRef = useRef(logOpen);
  logOpenRef.current = logOpen;
  const [cooldownWaived, setCooldownWaived] = useState(false);
  const [errorText, setErrorText] = useState('');
  // Feature Health: which battle kind an error screen belongs to.
  const battleMode = rehunt ? 'rehunt' : practice ? 'practice' : 'battle';
  const battleModeRef = useRef(battleMode);
  battleModeRef.current = battleMode;
  // Engine 2: the meters (HP, half-hearts, focus), whose turn it is, a card
  // on screen, the first battle's tip and the HP segments draining now.
  const [meter, setMeter] = useState<BattleMeter | null>(initial.battle || null);
  const [turnFlag, setTurnFlag] = useState<'player' | 'monster' | null>(null);
  const [cardEvent, setCardEvent] = useState<Extract<BattleEvent, { kind: 'card' }> | null>(null);
  const [cardLeaving, setCardLeaving] = useState(false);
  const [tip, setTip] = useState('');
  const [drainFrom, setDrainFrom] = useState<number | null>(null);
  // The STUNNED! stamp over the monster while the stun event plays.
  const [stunStamp, setStunStamp] = useState(false);
  // Satchel Battle Crafts (real/rehunt battles only; canonical server state).
  const [aegisActive, setAegisActive] = useState(Boolean(initial.aegisActive));
  const [pouch, setPouch] = useState<
    Record<string, { name: string; iconKey: string; available: number }>
  >({});
  const [usingItemSlug, setUsingItemSlug] = useState<string | null>(null);
  const [pouchNotice, setPouchNotice] = useState('');
  // Battle Flow Big Wins: canonical Hunt Streak + impact stamp + hit-stop flash.
  const [huntStreak, setHuntStreak] = useState<HuntStreakView | null>(initial.huntStreak || null);
  const [flowStamp, setFlowStamp] = useState<FlowStamp | null>(null);
  const [parry, setParry] = useState<ParryChallenge | null>(null);
  const [parryResult, setParryResult] = useState<ParryResult | null>(null);
  const [parryBusy, setParryBusy] = useState(false);
  const parryAnswerRef = useRef<((answer: { answer: number; elapsedMs: number }) => void) | null>(null);
  const parryContinueRef = useRef<(() => void) | null>(null);
  const [lastWord, setLastWord] = useState<LastWordChallenge | null>(null);
  const [lastWordResult, setLastWordResult] = useState<LastWordResult | null>(null);
  const [lastWordBusy, setLastWordBusy] = useState(false);
  const [lastWordAfter, setLastWordAfter] = useState('');
  const sceneRef = useRef<HTMLDivElement | null>(null);
  // Every heart a desperation attack took breaks at once: [from, to).
  const [brokenHearts, setBrokenHearts] = useState<[number, number] | null>(null);
  const lastWordAnswerRef = useRef<((answer: { answer: number; elapsedMs: number }) => void) | null>(null);
  const lastWordContinueRef = useRef<(() => void) | null>(null);
  const [hitFlash, setHitFlash] = useState(false);
  const [streakPulse, setStreakPulse] = useState(false);
  const hidden = useDocumentHidden();
  const mounted = useRef(true);
  const meterRef = useRef<BattleMeter | null>(meter);
  meterRef.current = meter;
  const playIdRef = useRef<number>(initial.playId || 0);
  const revealAtRef = useRef(0);
  const deadlineRef = useRef(0);
  const submittingRef = useRef(false);
  const questionRef = useRef<BattleQuestion | null>(null);
  const audioUrls = useRef<Record<string, string>>({});
  const visibilityCleanupsRef = useRef(new Set<() => void>());

  const waitUntilVisible = useCallback(
    () =>
      new Promise<void>((resolve) => {
        if (typeof document === 'undefined' || !document.hidden) {
          resolve();
          return;
        }
        let settled = false;
        const finishWait = () => {
          if (settled) return;
          settled = true;
          document.removeEventListener('visibilitychange', onShow);
          visibilityCleanupsRef.current.delete(finishWait);
          resolve();
        };
        const onShow = () => {
          if (document.hidden) return;
          finishWait();
        };
        visibilityCleanupsRef.current.add(finishWait);
        document.addEventListener('visibilitychange', onShow);
      }),
    []
  );

  useEffect(() => {
    if (practice || !loadSatchel || !userId) return;
    let active = true;
    loadSatchel()
      .then((res: any) => {
        if (!active || !Array.isArray(res?.items)) return;
        const next: Record<
          string,
          { name: string; iconKey: string; available: number }
        > = {};
        for (const item of res.items) {
          if (
            [
              'consumable_hourglass_dew',
              'consumable_scholars_lens',
              'consumable_aegis_feather'
            ].includes(item.itemSlug) &&
            Number(item.availableQuantity) > 0
          ) {
            next[item.itemSlug] = {
              name: item.name,
              iconKey: item.iconKey,
              available: Number(item.availableQuantity)
            };
          }
        }
        setPouch(next);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [practice, loadSatchel, userId]);

  // How long each meaning is read (readTimes.ts): counted from when it shows
  // until Next, and sent apart from the battle's own requests.
  const readKey: ReadKey | null = answerReveal?.meaning
    ? `${answerReveal.correct ? 'r' : 'w'}${Number(answerReveal.questionIndex) || 0}`
    : parryResult?.meaning
      ? 'p'
      : lastWordResult
        ? 'l'
        : null;
  useEffect(() => {
    if (!readKey) return;
    readTimes.show(readKey);
    return () => readTimes.drop(readKey);
  }, [readKey, readTimes]);
  const sendReadsRef = useRef<() => void>(() => undefined);
  sendReadsRef.current = () => {
    if (practice || rehunt || !recordReads || !playIdRef.current) return;
    const reads = readTimes.take();
    if (reads) void recordReads({ playId: playIdRef.current, reads });
  };
  useEffect(() => {
    const onVisibility = () => {
      readTimes.setHidden(document.hidden);
      if (document.hidden) sendReadsRef.current();
    };
    const onLeave = () => sendReadsRef.current();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeave);
      readTimes.done();
      sendReadsRef.current();
    };
  }, [readTimes]);

  useEffect(() => {
    mounted.current = true;
    const urls = audioUrls.current;
    const cleanups = visibilityCleanupsRef.current;
    return () => {
      mounted.current = false;
      for (const cleanup of [...cleanups]) cleanup();
      cleanups.clear();
      Object.values(urls).forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  // Types one battle line, then holds it a moment.
  const say = useCallback(
    async (text: string, hold = 550) => {
      if (!mounted.current) return;
      if (!text?.trim()) return;
      setLine(text);
      setTyped('');
      const step = Math.max(4, TYPE_MS / speed);
      const tapAtStart = skipTap.current;
      for (let i = 1; i <= text.length; i++) {
        if (!mounted.current) return;
        if (skipTap.current !== tapAtStart || nextPressed.current) {
          setTyped(text);
          break;
        }
        setTyped(text.slice(0, i));
        await wait(step);
      }
      if (hold > 0) await holdOrTap(hold / speed);
    },
    [speed, holdOrTap]
  );

  const measuredBattle = useRef<number | null>(null);
  const finish = useCallback(
    async (state: BattleState, observedCompletion = true) => {
      if (observedCompletion && (state.status === 'won' || state.status === 'lost') && measuredBattle.current !== playIdRef.current) {
        measuredBattle.current = playIdRef.current;
        trackEvent('word_battle_complete', {result: state.status === 'won' ? 'win' : 'loss'});
      }
      if (state.huntStreak) setHuntStreak(state.huntStreak);
      if (state.status === 'won' && practice) {
        setPose('defeat');
        playBattleSound('defeat');
        await say(defeatLines(word)[0], 700);
        await say(practiceWinLine(word), 600);
        setFinished(state);
        setPhase('done');
      } else if (state.status === 'won') {
        setPose('defeat');
        playBattleSound('defeat');
        const [defeated, dropped] = defeatLines(word);
        await say(defeated, 700);
        if (!mounted.current) return;
        if (state.battle?.lastWord === 'missed') {
          playBattleSound('streakUp');
          await say(survivorLines(state.battle).line, 700);
          if (!mounted.current) return;
        }
        const streakLine = streakEscalationLine(state.huntStreak);
        if (streakLine) {
          setStreakPulse(true);
          playBattleSound('streakUp');
          await say(streakLine, 650);
          if (!mounted.current) return;
        }
        setPhase('loot');
        await say(dropped, 300);
        // the loot window calls handleRevealed once every slot is open
        setFinished(state);
      } else if (state.status === 'lost') {
        setRanAway(true);
        playBattleSound('ranAway');
        const [ran, left] =
          state.reason === 'ko' ? koLines(word) : rehunt ? rehuntEscapeLines(word) : ranAwayLines(word);
        await say(ran, 500);
        await say(left, 600);
        setFinished(state);
        setPhase('done');
      } else {
        setFinished(state);
        setPhase('done');
      }
    },
    [practice, rehunt, say, word]
  );

  const askQuestion = useCallback(
    async (
      q: BattleQuestion,
      options?:
        | number
        | {
            resumedAgoMs?: number;
            deliveredAtMs?: number;
            introAllowanceMs?: number;
          }
    ) => {
      const resumedAgoMs =
        typeof options === 'number' ? options : options?.resumedAgoMs || 0;
      const deliveredAtMs =
        typeof options === 'object' && typeof options.deliveredAtMs === 'number'
          ? options.deliveredAtMs
          : Date.now() - resumedAgoMs;
      const introAllowanceMs =
        typeof options === 'object' && typeof options.introAllowanceMs === 'number'
          ? options.introAllowanceMs
          : resumedAgoMs > 0
            ? 0
            : q.telegraph
              ? 2400
              : 1600;
      questionRef.current = q;
      setQuestion(q);
      setRevealed(false);
      setPicked(null);
      const blankClaims = (q.claims || [null, null, null]).map(() => null);
      claimPicksRef.current = blankClaims;
      setClaimPicks(blankClaims);
      setSpellInput('');
      setAnswerReveal(null);
      setVerdict(null);
      setManualContinue(null);
      continuingRef.current = false;
      submittingRef.current = false;
      setPhase('talk');
      if (q.side) setTurnFlag(q.side);
      if (q.side === 'monster' && q.telegraph) playBattleSound('telegraph');
      await say(
        q.side === 'monster' && q.telegraph?.exam
          ? examTurnLine(word, q.telegraph.exam, q.attacker?.word)
          : q.side === 'monster' && q.telegraph
          ? telegraphTurnLine(word, q.telegraph.moveName, q.attacker?.word)
          : q.side === 'monster' && q.attacker
            ? monsterTurnLine(word, q.attacker.word)
            : q.free
              ? freeStrikeLine(word)
              : commandLine(q.type, word),
        200
      );
      if (!mounted.current) return;
      setPhase('question');
      const delay = computePromptRevealDelayMs({
        revealDelayMs: q.revealDelayMs,
        deliveredAtMs,
        nowMs: Date.now(),
        resumedAgoMs,
        introAllowanceMs,
        speed
      });
      if (delay > 0) await wait(delay);
      if (!mounted.current) return;
      const nowMs = Date.now();
      revealAtRef.current = nowMs;
      const initialWindowMs = computeQuestionWindowMs({
        timeLimitMs: q.timeLimitMs,
        revealDelayMs: q.revealDelayMs,
        deliveredAtMs,
        nowMs,
        introAllowanceMs
      });
      deadlineRef.current = nowMs + initialWindowMs;
      setRevealed(true);
      setRemainingMs(initialWindowMs);
      setPouchNotice('');
      if (q.type === 'bee' && initialWindowMs > 0) void playClip('word');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [say, speed, word]
  );

  // Opening: start (or resume) the battle, then the encounter.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let state = initial;
        if (state.status === 'ready') {
          await waitUntilVisible();
          if (cancelled) return;
          state = await api.start(initial.wordId);
          let polls = 0;
          while (
            !cancelled &&
            state.status === 'preparing' &&
            polls++ < PREPARE_MAX_POLLS
          ) {
            await wait(PREPARE_POLL_MS);
            if (cancelled) return;
            await waitUntilVisible();
            if (cancelled) return;
            state = await api.start(initial.wordId);
          }
          if (!cancelled && state.status === 'preparing') {
            throw new Error('battle_prepare_timeout');
          }
        }
        if (cancelled) return;
        if (state.status === 'active' && ((state.parryPending && api.parry) || (state.lastWordPending && api.lastWord))) {
          // Reopened at a surprise parry or a last word: it comes first.
          playIdRef.current = state.playId || 0;
          if (state.battle) setMeter(state.battle);
          if (state.huntStreak) setHuntStreak(state.huntStreak);
          if (typeof state.aegisActive === 'boolean') setAegisActive(state.aegisActive);
          setPhase('talk');
          setEntered(true);
          await advanceDeferredState(state);
          return;
        }
        if (
          state.status === 'active' &&
          state.awaitingContinue &&
          !state.question &&
          api.continueBattle &&
          state.playId
        ) {
          await waitUntilVisible();
          if (cancelled) return;
          state = await api.continueBattle({
            playId: state.playId,
            questionIndex: state.questionIndex
          });
          if (cancelled) return;
          if (
            state.status === 'active' &&
            state.awaitingContinue &&
            !state.question &&
            state.stale
          ) {
            state = await api.continueBattle({
              playId: state.playId || initial.playId || 0,
              questionIndex: state.questionIndex
            });
            if (cancelled) return;
          }
        }
        if (state.status !== 'active') {
          setEntered(true);
          await finish(state, false);
          return;
        }
        if (!state.question) {
          setEntered(true);
          setErrorText('The battle got out of sync. Tap Try again to resume.');
          setPhase('error');
          reportBattleErrorScreen(battleModeRef.current, 'sync_error', 'open');
          return;
        }
        const deliveredAtMs = Date.now() - (state.servedAgoMs || 0);
        playIdRef.current = state.playId || 0;
        setHearts(state.hearts ?? 2);
        if (typeof state.aegisActive === 'boolean') {
          setAegisActive(state.aegisActive);
        }
        if (state.engine === 2 && state.battle) setMeter(state.battle);
        if (state.huntStreak) setHuntStreak(state.huntStreak);
        setPhase('talk');
        await wait(60);
        setEntered(true);
        playBattleSound(level >= 5 ? 'boss' : 'encounter');
        if (level >= 5) {
          setShake(true);
          setTimeout(() => mounted.current && setShake(false), 500);
        }
        const startingFirstQuestion = (state.questionIndex ?? state.question.index ?? 0) === 0;
        if (!state.servedAgoMs && startingFirstQuestion) {
          const opening = practice
            ? rematchLines(word)
            : rehunt
              ? rehuntLines(word)
              : encounterLines(word, level);
          for (const text of opening) await say(text, 450);
          // The gentle first v2 battle: a one-line tip under the encounter.
          if (state.battle?.firstBattle) setTip(FIRST_BATTLE_TIP);
          else if (state.battle) setTip(openingTip(state.battle));
        }
        await askQuestion(state.question, {
          resumedAgoMs: state.servedAgoMs || 0,
          deliveredAtMs,
          introAllowanceMs:
            !state.servedAgoMs && startingFirstQuestion
              ? state.engine === 2
                ? 4200
                : 3000
              : undefined
        });
      } catch (error: any) {
        if (cancelled) return;
        console.error(error);
        setErrorText('The monster wandered off. Try again in a moment.');
        setPhase('error');
        if (error?.message === 'battle_prepare_timeout') {
          reportBattleErrorScreen(battleModeRef.current, 'prepare_timeout', 'open');
        } else {
          reportBattleErrorScreen(battleModeRef.current, 'error_banner', 'open', error);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startAttempt]);

  // The answer window: a timeout sends an empty answer (the server marks it).
  useEffect(() => {
    if (phase !== 'question' || !revealed || !question) return;
    const expireNow = () => {
      setRemainingMs(0);
      const claimLen = question.claims?.length ?? claimPicksRef.current.length;
      const claimSnapshot = Array.from({ length: claimLen }, (_, idx) =>
        typeof claimPicksRef.current[idx] === 'boolean' ? claimPicksRef.current[idx] : null
      );
      void submit(
        question.type === 'truefalse'
          ? claimSnapshot
          : question.type === 'bee'
            ? ''
            : -1,
        true
      );
    };
    if (deadlineRef.current - Date.now() <= 0) {
      expireNow();
      return;
    }
    const id = window.setInterval(() => {
      const left = deadlineRef.current - Date.now();
      if (left <= 0) {
        window.clearInterval(id);
        expireNow();
        return;
      }
      setRemainingMs(left);
    }, 100);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, revealed, question]);

  async function handleUseConsumable(itemSlug: string) {
    if (
      practice ||
      phase !== 'question' ||
      !revealed ||
      !question ||
      !playIdRef.current ||
      !applyBattleConsumable ||
      usingItemSlug ||
      submittingRef.current
    ) {
      return;
    }
    const owned = pouch[itemSlug];
    if (!owned || owned.available <= 0) return;
    const targetQuestionIndex = question.index;
    setUsingItemSlug(itemSlug);
    setPouchNotice('');
    try {
      const clientRequestId =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `bc-${playIdRef.current}-${targetQuestionIndex}-${crypto.randomUUID().slice(0, 8)}`
          : `bc-${playIdRef.current}-${targetQuestionIndex}-${Date.now()}`;
      const res: any = await applyBattleConsumable({
        playId: playIdRef.current,
        itemSlug,
        clientRequestId,
        questionIndex: targetQuestionIndex,
        rehunt
      });
      if (!mounted.current) return;
      // Always sync canonical remaining pouch quantity from the server.
      setPouch((prev) => {
        const entry = prev[itemSlug];
        if (!entry) return prev;
        const nextRemaining = Math.max(0, Number(res?.remaining ?? 0));
        if (nextRemaining <= 0) {
          const copy = { ...prev };
          delete copy[itemSlug];
          return copy;
        }
        return {
          ...prev,
          [itemSlug]: { ...entry, available: nextRemaining }
        };
      });
      // Guard against stale response arriving after the player already answered
      // or timed out on this question.
      if (
        submittingRef.current ||
        questionRef.current?.index !== targetQuestionIndex
      ) {
        return;
      }
      playBattleSound('select');
      if (res?.question) {
        questionRef.current = res.question;
        setQuestion(res.question);
      }
      if (typeof res?.aegisActive === 'boolean') {
        setAegisActive(res.aegisActive);
      }
      if (res?.effect?.kind === 'hourglass_dew') {
        const bonus = Number(res.effect.bonusMs) || 4000;
        deadlineRef.current += bonus;
        setRemainingMs(Math.max(0, deadlineRef.current - Date.now()));
        setPouchNotice('+4s added to timer!');
      } else if (res?.effect?.kind === 'scholars_lens') {
        setPouchNotice('1 wrong choice cleared!');
      } else if (res?.effect?.kind === 'aegis_feather') {
        setPouchNotice('Aegis Shield active — next miss softened!');
      }
    } catch (err: any) {
      if (!mounted.current) return;
      if (
        !submittingRef.current &&
        questionRef.current?.index === targetQuestionIndex
      ) {
        setPouchNotice(
          err?.response?.data?.error || 'Could not use that item right now.'
        );
      }
    } finally {
      if (mounted.current) setUsingItemSlug(null);
    }
  }

  const handleManualContinue = useCallback(async () => {
    const pending = manualContinueRef.current;
    if (!pending || continuingRef.current || !mounted.current) return;
    continuingRef.current = true;
    readTimes.done();
    playBattleSound('select');
    let nextState = pending.state;
    if (
      nextState.status === 'active' &&
      ((nextState.parryPending && api.parry) || (nextState.lastWordPending && api.lastWord))
    ) {
      // The connection dropped at the parry or last word, or it follows a
      // review: on to it.
      setManualContinue(null);
      continuingRef.current = false;
      await advanceDeferredStateRef.current(nextState);
      return;
    }
    let calledContinueApi = false;
    let deliveredAtMs = Date.now() - (nextState.servedAgoMs || 0);
    if (
      nextState.status === 'active' &&
      nextState.awaitingContinue &&
      !nextState.question &&
      api.continueBattle &&
      playIdRef.current
    ) {
      await waitUntilVisible();
      if (!mounted.current) {
        continuingRef.current = false;
        return;
      }
      calledContinueApi = true;
      setManualContinue((prev) => (prev ? { ...prev, busy: true, error: '' } : prev));
      try {
        nextState = await api.continueBattle({
          playId: playIdRef.current,
          questionIndex: nextState.questionIndex
        });
        // If another tab moved the battle forward to a newer paused question,
        // retry once with the canonical server questionIndex.
        if (
          nextState.status === 'active' &&
          nextState.awaitingContinue &&
          !nextState.question &&
          nextState.stale
        ) {
          nextState = await api.continueBattle({
            playId: playIdRef.current,
            questionIndex: nextState.questionIndex
          });
        }
        deliveredAtMs = Date.now() - (nextState.servedAgoMs || 0);
      } catch (error) {
        console.error(error);
        continuingRef.current = false;
        if (mounted.current) {
          setManualContinue((prev) =>
            prev
              ? {
                  ...prev,
                  busy: false,
                  error: 'Connection hiccup — tap Continue to try again.'
                }
              : prev
          );
        }
        return;
      }
      if (!mounted.current) return;
      if (nextState.battle) setMeter(nextState.battle);
      if (typeof nextState.hearts === 'number') setHearts(nextState.hearts);
      if (typeof nextState.aegisActive === 'boolean') {
        setAegisActive(nextState.aegisActive);
      }
      if (nextState.huntStreak) setHuntStreak(nextState.huntStreak);
    }
    setManualContinue(null);
    continuingRef.current = false;
    if (nextState.status === 'active') {
      if (nextState.question) {
        const resumedAgoMs = calledContinueApi
          ? nextState.servedAgoMs || 0
          : nextState.stale
            ? nextState.servedAgoMs || 0
            : 0;
        await askQuestion(nextState.question, {
          resumedAgoMs,
          deliveredAtMs: calledContinueApi || nextState.stale ? deliveredAtMs : Date.now()
        });
        return;
      }
      if (nextState.awaitingContinue && api.continueBattle) {
        manualContinueArmedAtRef.current = Date.now() + 250;
        setManualContinue({
          state: nextState,
          isFinal: false,
          busy: false,
          error: 'Tap Continue to load the next turn.',
          reason: 'continue_error'
        });
        return;
      }
      setErrorText('The battle got out of sync. Tap Try again to resume.');
      setPhase('error');
      if (mounted.current) {
        reportBattleErrorScreen(battleModeRef.current, 'sync_error', 'continue');
      }
      return;
    }
    await finish(nextState);
  }, [api, askQuestion, finish, readTimes, waitUntilVisible]);

  useEffect(() => {
    if (!manualContinue) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (event.key !== 'Enter' && event.key !== ' ') return;
      if (logOpenRef.current) return;
      const pending = manualContinueRef.current;
      if (!pending || pending.busy || continuingRef.current) return;
      if (Date.now() < manualContinueArmedAtRef.current) return;
      const target = event.target as HTMLElement | null;
      const interactive = target?.closest?.('button, a, input, textarea, select');
      if (interactive && interactive.getAttribute('data-testid') !== 'battle-wrong-continue') {
        return;
      }
      event.preventDefault();
      void handleManualContinue();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manualContinue, handleManualContinue]);

  // A surprise parry (server: helpers/wordBattle/parry.ts): the monster lunges,
  // a beaten word flashes with two meanings, and the answer's result plays.
  // Returns the state after it, or null when it could not finish (a Continue
  // button is up, or the screen closed).
  async function playParry(state: BattleState): Promise<BattleState | null> {
    const retry = (error: unknown) => {
      console.error(error);
      if (!mounted.current) return null;
      setParry(null);
      setParryResult(null);
      setParryBusy(false);
      manualContinueArmedAtRef.current = Date.now() + 250;
      setManualContinue({
        state,
        isFinal: false,
        busy: false,
        error: 'Connection hiccup — tap Continue to carry on.',
        reason: 'continue_error'
      });
      return null;
    };
    const reduced = prefersReducedMotion();
    setPhase('talk');
    setQuestion(null);
    setRevealed(false);
    setAnswerReveal(null);
    setVerdict(null);
    setTip('');
    setTurnFlag('monster');
    setPose('attack');
    setFlowStamp({ kind: 'parry', title: 'IT LUNGES!', sub: 'GET READY TO PARRY' });
    playBattleSound('telegraph');
    await say(`${word.toUpperCase()} lunges! Parry it!`, 500);
    // The server's clock starts when the parry opens: never on a hidden tab.
    await waitUntilVisible();
    if (!mounted.current) return null;
    let next: BattleState;
    try {
      next = await api.parry!({ playId: playIdRef.current });
      if (!mounted.current) return null;
      setFlowStamp(null);
      if (next.parry) {
        const answered = new Promise<{ answer: number; elapsedMs: number }>((resolve) => {
          parryAnswerRef.current = resolve;
        });
        setParryBusy(false);
        setParryResult(null);
        setParry(next.parry);
        const { answer, elapsedMs } = await answered;
        parryAnswerRef.current = null;
        if (!mounted.current) return null;
        setParryBusy(true);
        next = await api.parry!({ playId: playIdRef.current, answer, elapsedMs });
        if (!mounted.current) return null;
      }
    } catch (error) {
      return retry(error);
    }
    setParryBusy(false);
    setParry(null);
    setFlowStamp(null);
    const event = next.events?.find((e) => e.kind === 'parry');
    if (next.parried && event?.kind === 'parry') {
      setParryResult(next.parried);
      const before = meterRef.current;
      if (before) setMeter(applyEvent(before, event));
      if (next.parried.aegisShielded) setAegisActive(false);
      if (event.correct) {
        setPose('hit');
        setBurstTone('big');
        setBurst(`-${event.damage || 0} PARRY!`);
        playBattleSound('parry');
      } else {
        setPose('attack');
        if (before) setLostHeart(Math.floor(Math.max(0, before.php - (event.halfHearts || 0)) / 2));
        playBattleSound('counter');
      }
      if (!reduced) {
        setShake(true);
        setTimeout(() => mounted.current && setShake(false), 450);
      }
      // Ready before the line types: an early tap on Continue counts too.
      const continued = new Promise<void>((resolve) => {
        parryContinueRef.current = resolve;
      });
      await say(eventLine(event, { word, focus: 0 }) || '', eventHoldMs(event));
      if (!mounted.current) return null;
      setBurst(null);
      setLostHeart(-1);
      // A wrong answer never moves on by itself, and nor does a meaning to read
      // (one that finished the monster goes straight to the win).
      if (!event.correct || (next.parried.meaning && next.status === 'active')) {
        await continued;
        parryContinueRef.current = null;
        if (!mounted.current) return null;
      }
    }
    setPose('idle');
    setParryResult(null);
    if (next.battle) setMeter(next.battle);
    return next;
  }

  // A regular's last word (server: helpers/wordBattle/lastWord.ts): at 0 HP the
  // monster shows two hard words with a meaning each, and the member says which
  // meanings are right. Returns like playParry.
  async function playLastWord(state: BattleState): Promise<BattleState | null> {
    setPhase('talk');
    setQuestion(null);
    setRevealed(false);
    setAnswerReveal(null);
    setVerdict(null);
    setTip('');
    setTurnFlag(null);
    setPose('attack');
    playBattleSound('telegraph');
    await say(`${word.toUpperCase()} isn't done. It has a last word, and it's charging everything it has!`, 500);
    // The server's clock starts when it opens: never on a hidden tab.
    await waitUntilVisible();
    if (!mounted.current) return null;
    let next: BattleState;
    try {
      next = await api.lastWord!({ playId: playIdRef.current });
      if (!mounted.current) return null;
      if (next.lastWord) {
        const answered = new Promise<{ answer: number; elapsedMs: number }>((resolve) => {
          lastWordAnswerRef.current = resolve;
        });
        setLastWordBusy(false);
        setLastWordResult(null);
        if (next.battle) setMeter(next.battle);
        setLastWord(next.lastWord);
        const { answer, elapsedMs } = await answered;
        lastWordAnswerRef.current = null;
        if (!mounted.current) return null;
        setLastWordBusy(true);
        next = await api.lastWord!({ playId: playIdRef.current, answer, elapsedMs });
        if (!mounted.current) return null;
      }
    } catch (error) {
      console.error(error);
      if (!mounted.current) return null;
      setLastWord(null);
      setLastWordBusy(false);
      manualContinueArmedAtRef.current = Date.now() + 250;
      setManualContinue({
        state,
        isFinal: false,
        busy: false,
        error: 'Connection hiccup — tap Continue to carry on.',
        reason: 'continue_error'
      });
      return null;
    }
    setLastWordBusy(false);
    setLastWord(null);
    const event = next.events?.find((e) => e.kind === 'last_word');
    if (next.lastWordSaid && event?.kind === 'last_word') {
      // Both meanings stay up until Next, whatever the answer was.
      const continued = new Promise<void>((resolve) => {
        lastWordContinueRef.current = resolve;
      });
      setLastWordResult(next.lastWordSaid);
      const before = meterRef.current;
      const after = before && applyEvent(before, event);
      const php = next.battle?.php ?? after?.php ?? 1;
      if (after) setMeter(after);
      setLastWordAfter(event.correct ? '' : lastWordAftermath({ ...(next.battle || after || { php, mhp: event.healed || 0 }), status: next.status }, word));
      if (next.lastWordSaid.aegisShielded) setAegisActive(false);
      if (event.correct) {
        setPose('hit');
        playBattleSound('crit');
      } else {
        // Its desperation attack: everything at once, while the meanings are
        // already up and Next already works.
        setPose('attack');
        // A phone may have scrolled past the hearts to fit the question.
        requestAnimationFrame(() => sceneRef.current?.scrollIntoView?.({ block: 'start' }));
        setFlowStamp({
          kind: 'desperation',
          title: 'DESPERATION ATTACK!',
          sub: php <= 0 ? 'KNOCKED OUT' : event.shielded ? 'YOUR FEATHER HOLDS' : 'HALF A HEART LEFT'
        });
        playBattleSound('counterBreak');
        if (!prefersReducedMotion()) {
          if (before) setBrokenHearts([Math.floor(php / 2), Math.ceil(before.php / 2)]);
          setHitFlash(true);
          setShake(true);
          setTimeout(() => {
            if (!mounted.current) return;
            setShake(false);
            setHitFlash(false);
          }, 450);
        }
      }
      await say(eventLine(event, { word, focus: 0, php }) || '', eventHoldMs(event));
      if (!mounted.current) return null;
      setBrokenHearts(null);
      await continued;
      lastWordContinueRef.current = null;
      if (!mounted.current) return null;
      setFlowStamp(null);
    }
    setPose('idle');
    setLastWordResult(null);
    if (next.battle) setMeter(next.battle);
    return next;
  }

  const advanceDeferredStateRef = useRef(advanceDeferredState);
  advanceDeferredStateRef.current = advanceDeferredState;
  async function advanceDeferredState(received: BattleState, receivedAtMs = Date.now()) {
    let state = received;
    if (state.status === 'active' && state.parryPending && api.parry) {
      const afterParry = await playParry(state);
      if (!afterParry || !mounted.current) return;
      state = afterParry;
      receivedAtMs = Date.now();
    }
    if (state.status === 'active' && state.lastWordPending && api.lastWord) {
      const afterLastWord = await playLastWord(state);
      if (!afterLastWord || !mounted.current) return;
      state = afterLastWord;
      receivedAtMs = Date.now();
    }
    let nextState = state;
    let calledContinueApi = false;
    let deliveredAtMs = receivedAtMs - (nextState.servedAgoMs || 0);
    if (
      nextState.status === 'active' &&
      nextState.awaitingContinue &&
      !nextState.question &&
      api.continueBattle &&
      playIdRef.current
    ) {
      // Never start Q_{N+1}'s server clock while the tab is still backgrounded.
      await waitUntilVisible();
      if (!mounted.current) return;
      calledContinueApi = true;
      try {
        nextState = await api.continueBattle({
          playId: playIdRef.current,
          questionIndex: nextState.questionIndex
        });
        if (!mounted.current) return;
        if (
          nextState.status === 'active' &&
          nextState.awaitingContinue &&
          !nextState.question &&
          nextState.stale
        ) {
          nextState = await api.continueBattle({
            playId: playIdRef.current,
            questionIndex: nextState.questionIndex
          });
          if (!mounted.current) return;
        }
        deliveredAtMs = Date.now() - (nextState.servedAgoMs || 0);
      } catch (error) {
        console.error(error);
        if (!mounted.current) return;
        // Surface a recoverable Continue button instead of soft-locking on a
        // transient network hiccup between turns.
        manualContinueArmedAtRef.current = Date.now() + 250;
        setManualContinue({
          state: nextState,
          isFinal: false,
          busy: false,
          error: 'Connection hiccup — tap Continue to load the next turn.',
          reason: 'continue_error'
        });
        return;
      }
      if (nextState.battle) setMeter(nextState.battle);
      if (typeof nextState.hearts === 'number') setHearts(nextState.hearts);
      if (typeof nextState.aegisActive === 'boolean') {
        setAegisActive(nextState.aegisActive);
      }
      if (nextState.huntStreak) setHuntStreak(nextState.huntStreak);
    }
    if (nextState.status === 'active') {
      if (nextState.question) {
        const resumedAgoMs = calledContinueApi
          ? nextState.servedAgoMs || 0
          : nextState.stale
            ? nextState.servedAgoMs || 0
            : 0;
        await askQuestion(nextState.question, {
          resumedAgoMs,
          deliveredAtMs: calledContinueApi || nextState.stale ? deliveredAtMs : Date.now()
        });
        return;
      }
      if (nextState.awaitingContinue && api.continueBattle) {
        manualContinueArmedAtRef.current = Date.now() + 250;
        setManualContinue({
          state: nextState,
          isFinal: false,
          busy: false,
          error: 'Tap Continue to load the next turn.',
          reason: 'continue_error'
        });
        return;
      }
      setErrorText('The battle got out of sync. Tap Try again to resume.');
      setPhase('error');
      if (mounted.current) {
        reportBattleErrorScreen(battleModeRef.current, 'sync_error', 'deferred');
      }
      return;
    }
    await finish(nextState);
  }

  async function submit(answer: number | Array<boolean | null> | string, timedOutLocally = false) {
    const q = questionRef.current;
    if (!q || submittingRef.current || !playIdRef.current) return;
    submittingRef.current = true;
    nextPressed.current = false;
    const rawElapsedMs = Math.max(0, Date.now() - revealAtRef.current);
    const elapsedMs = timedOutLocally
      ? Math.max(rawElapsedMs, q.timeLimitMs)
      : rawElapsedMs;
    setPhase('talk');
    let state: BattleState;
    try {
      state = await api.answer({
        playId: playIdRef.current,
        questionIndex: q.index,
        answer,
        elapsedMs,
        manualWrongContinue: true,
        deferNextQuestion: Boolean(api.continueBattle),
        parryReady: Boolean(api.continueBattle && api.parry)
      });
    } catch (error) {
      console.error(error);
      // Closed while the answer was in flight: no error screen, no beacon.
      if (!mounted.current) return;
      setErrorText('The connection fizzled. Close and open the word to carry on.');
      setPhase('error');
      reportBattleErrorScreen(battleModeRef.current, 'error_banner', 'answer', error);
      return;
    }
    if (!mounted.current) return;
    const answerReceivedAtMs = Date.now();
    if (state.answered?.aegisShielded) {
      setAegisActive(false);
    } else if (typeof state.aegisActive === 'boolean') {
      setAegisActive(state.aegisActive);
    }
    const submittedCompleteClaims =
      q.type === 'truefalse' &&
      (q.claims?.length ?? 0) > 0 &&
      Array.isArray(answer) &&
      answer.length === (q.claims?.length ?? 0) &&
      answer.every((v) => typeof v === 'boolean');
    const localTimeoutFallback = timedOutLocally && !submittedCompleteClaims;
    if (state.engine === 2 && state.events) {
      await playTurn(state, q, localTimeoutFallback);
      if (!mounted.current) return;
      if (state.answered && !state.answered.correct) {
        // NEVER auto-skip wrong answers: hold indefinitely until the player
        // manually clicks Continue / See result (or presses Enter/Space).
        manualContinueArmedAtRef.current = Date.now() + 250;
        setManualContinue({
          state,
          isFinal: state.status !== 'active',
          busy: false,
          error: '',
          reason: 'wrong_review'
        });
        return;
      }
      await untilNext();
      if (!mounted.current) return;
      await advanceDeferredState(state, answerReceivedAtMs);
      return;
    }
    // A stale engine-2 reply (a repeat) carries no events: just its meters.
    if (state.battle) setMeter(state.battle);
    const result = state.answered;
    const isFinal = state.status !== 'active';
    if (result) {
      const effectiveTimedOut = Boolean(result.timedOut || (!result.correct && localTimeoutFallback));
      setAnswerReveal({ ...result, timedOut: effectiveTimedOut });
      if (result.correct) {
        setPose('hit');
        setBurst(isFinal ? 'CRITICAL!' : 'HIT!');
        offerNext(state);
        playBattleSound('hit');
        await say(hitLine(q.type, word, isFinal && state.status === 'won'), 500);
      } else {
        setPose('attack');
        setShake(true);
        playBattleSound('counter');
        setTimeout(() => mounted.current && setShake(false), 450);
        setLostHeart((state.hearts ?? hearts - 1));
        setHearts(state.hearts ?? Math.max(0, hearts - 1));
        const rightAnswer = formatRightAnswer(q, result);
        setVerdict(
          answerVerdict({
            correct: false,
            timedOut: effectiveTimedOut,
            rightAnswer,
            rationale: result.rationaleFromDictionary && result.meaning ? undefined : result.rationale,
            events: [],
            side: q.side
          })
        );
        await say(missLine(word, effectiveTimedOut), 0);
        setBurst(null);
        if (!mounted.current) return;
        setPose('idle');
        setLostHeart(-1);
        // NEVER auto-skip wrong answers on Engine 1 either.
        manualContinueArmedAtRef.current = Date.now() + 250;
        setManualContinue({
          state,
          isFinal,
          busy: false,
          error: '',
          reason: 'wrong_review'
        });
        return;
      }
      setBurst(null);
      if (!mounted.current) return;
      setPose('idle');
      setLostHeart(-1);
      await untilNext();
      if (!mounted.current) return;
    }
    await advanceDeferredState(state, answerReceivedAtMs);
  }

  // A right answer's meaning waits for Next. The blow that ends the battle goes
  // straight to the win: the end screen lists the meanings.
  const nextOffered = useRef(false);
  function offerNext(state: BattleState) {
    nextOffered.current = Boolean(state.answered?.correct && state.answered.meaning && state.status === 'active');
    if (!nextOffered.current) return;
    nextArmedAt.current = Date.now() + 250;
    setNextReady(true);
  }
  async function untilNext() {
    if (nextOffered.current && !nextPressed.current) {
      await new Promise<void>((resolve) => {
        nextWaiter.current = resolve;
      });
    }
    nextWaiter.current = null;
    nextOffered.current = false;
    nextPressed.current = false;
    if (mounted.current) setNextReady(false);
  }

  // Engine 2: the server's events for this answer, in order. The right
  // answer shows first, then each event animates and types its line; the
  // meters move with them and end on the server's numbers.
  async function playTurn(state: BattleState, q: BattleQuestion, timedOutLocally = false) {
    const reduced = prefersReducedMotion();
    const pace = (ms: number) => (reduced ? Math.min(ms, 900) : ms) / speed;
    // A wait Next cuts short (a tap on the battle text doesn't).
    const beat = (ms: number) =>
      new Promise<void>((resolve) => {
        if (nextPressed.current) return resolve();
        nextWaiter.current = resolve;
        void wait(ms).then(resolve);
      });
    if (state.answered) {
      const effectiveTimedOut = Boolean(
        state.answered.timedOut || (!state.answered.correct && timedOutLocally)
      );
      setAnswerReveal({ ...state.answered, timedOut: effectiveTimedOut });
      const rightAnswer = formatRightAnswer(q, state.answered);
      const nextVerdict = answerVerdict({
        correct: !!state.answered.correct,
        timedOut: effectiveTimedOut,
        rightAnswer,
        rationale: state.answered.rationaleFromDictionary && state.answered.meaning ? undefined : state.answered.rationale,
        events: state.events || [],
        side: q.side
      });
      setVerdict(nextVerdict);
      offerNext(state);
    }
    setTip('');
    // The command window stays up with the right answer marked while the
    // turn plays: the card saves hearts, not learning. On wrong answers,
    // submit() holds indefinitely after the turn's events until manual Continue.
    await beat(pace(450));
    if (!mounted.current) return;
    let local: BattleMeter | null = meterRef.current;
    const attacker = q.attacker?.word;
    const focusAfter = state.battle?.focus ?? 0;
    for (const event of state.events || []) {
      if (!mounted.current) return;
      if (nextPressed.current) break;
      const before = local;
      local = local ? applyEvent(local, event) : local;
      const showMeters = () => {
        if (!local) return;
        if (before && local.mhp < before.mhp) setDrainFrom(before.mhp);
        setMeter(local);
      };
      // A parry or counter that finishes the monster gets its own line.
      const cardKo = event.kind === 'card' && !!event.damage && !!local && local.mhp <= 0;
      const line =
        cardKo && event.kind === 'card' ? cardKoLine(event, word) : eventLine(event, { word, attacker, focus: focusAfter });
      let narrated = false;
      const triggerImpactPunch = () => {
        if (reduced) return;
        setHitFlash(true);
        setShake(true);
        setTimeout(() => mounted.current && setHitFlash(false), 160);
        setTimeout(() => mounted.current && setShake(false), 450);
      };
      switch (event.kind) {
        case 'attack':
        case 'glancing': {
          setPose('hit');
          const heavyAttack =
            event.kind === 'attack' && Boolean(event.crit || event.overdrive || event.staggered);
          setBurstTone(heavyAttack ? 'big' : 'gold');
          const tag =
            event.kind === 'attack'
              ? event.overdrive
                ? ' OVERDRIVE!'
                : event.staggered
                  ? ' BREAK!'
                  : event.crit
                    ? ' CRITICAL!'
                    : event.weaknessHit
                      ? ' WEAK!'
                      : ''
              : '';
          setBurst(`-${event.damage}${tag}`);
          if (event.kind === 'attack' && (event.overdrive || event.staggered)) {
            playBattleSound('overdrive');
            triggerImpactPunch();
            if (event.overdrive) {
              setFlowStamp({
                kind: 'overdrive',
                title: 'OVERDRIVE!',
                sub: event.staggered ? 'FEVER + BREAK 1.5×' : 'FULL MOMENTUM'
              });
            }
          } else if (event.kind === 'attack' && event.crit) {
            playBattleSound('crit');
            triggerImpactPunch();
          } else {
            playBattleSound(event.kind === 'attack' && event.weaknessHit ? 'guardCrack' : 'hit');
          }
          showMeters();
          break;
        }
        case 'guard_break': {
          setPose('hit');
          triggerImpactPunch();
          playBattleSound('guardBreak');
          setFlowStamp({
            kind: 'guard_break',
            title: 'WEAKNESS BREAK!',
            sub: event.focusGained ? 'NEXT HIT 1.5× · FOCUS +1' : 'NEXT HIT 1.5× DMG'
          });
          showMeters();
          break;
        }
        case 'counter_break': {
          setPose('hit');
          triggerImpactPunch();
          playBattleSound('counterBreak');
          setBurstTone('big');
          if (event.damage > 0) setBurst(`-${event.damage} COUNTER!`);
          setFlowStamp({
            kind: 'counter_break',
            title: 'COUNTER BREAK!',
            sub: `${event.moveName.toUpperCase()} CANCELED`
          });
          showMeters();
          break;
        }
        case 'miss':
          setBurstTone('white');
          setBurst('MISS');
          playBattleSound('nothing');
          break;
        case 'dodge':
          setPose('attack');
          setBurstTone('white');
          setPlayerDodge(true);
          playBattleSound('dodge');
          break;
        case 'hit': {
          setPose('attack');
          setShake(true);
          playBattleSound('counter');
          setTimeout(() => mounted.current && setShake(false), 450);
          if (local) setLostHeart(Math.floor(Math.max(0, local.php) / 2));
          showMeters();
          break;
        }
        case 'card': {
          setCardLeaving(false);
          setCardEvent(event);
          playBattleSound('cardFlip');
          // The words explain the card while it is on screen (Mikey 11-25:
          // the line used to appear after the card left and vanish in 0.3 s).
          const narration = line ? say(line, 0) : Promise.resolve();
          narrated = true;
          await beat(pace(1000));
          if (!mounted.current) return;
          if (event.outcome === 'block') playBattleSound('block');
          if (event.outcome === 'counter') playBattleSound('beam');
          if (event.outcome === 'parry') playBattleSound('parry');
          if (event.outcome === 'boost') playBattleSound('hit');
          if (event.damage) {
            setPose('hit');
            showMeters();
            if (cardKo) {
              setShake(true);
              setTimeout(() => mounted.current && setShake(false), 450);
            }
          }
          await beat(pace(eventHoldMs(event) - 1000));
          if (!mounted.current) return;
          await narration;
          if (!mounted.current) return;
          await holdOrTap(READ_HOLD_MS / speed);
          if (!mounted.current) return;
          setCardLeaving(true);
          await wait(pace(350));
          setCardEvent(null);
          setPose('idle');
          break;
        }
        case 'stun':
          // The monster reels: stars circle its head until your free strike.
          setPose('hit');
          setStunStamp(true);
          playBattleSound('stun');
          showMeters();
          break;
        default:
          break;
      }
      if (line && !narrated)
        await say(line, event.kind === 'stun' ? Math.max(eventHoldMs(event), READ_HOLD_MS) : eventHoldMs(event));
      setStunStamp(false);
      setFlowStamp(null);
      if (!mounted.current) return;
      setBurst(null);
      setPlayerDodge(false);
      setPose('idle');
      setLostHeart(-1);
      setDrainFrom(null);
    }
    if (state.battle) setMeter(state.battle);
  }

  async function playClip(kind: 'word' | 'sentence') {
    const playId = playIdRef.current;
    if (!playId) return;
    try {
      let url = audioUrls.current[kind];
      if (!url) {
        const blob = await api.loadAudio({ playId, kind });
        url = URL.createObjectURL(blob);
        audioUrls.current[kind] = url;
      }
      const audio = new Audio(url);
      await audio.play();
    } catch (error) {
      console.warn('Battle audio could not play', error);
    }
  }

  function handlePick(index: number) {
    if (
      phase !== 'question' ||
      !revealed ||
      picked !== null ||
      questionRef.current?.eliminatedChoiceIndices?.includes(index)
    ) {
      return;
    }
    playBattleSound('select');
    setPicked(index);
    void submit(index);
  }

  function handleClaim(i: number, value: boolean) {
    const count = questionRef.current?.claims?.length ?? 0;
    if (
      phase !== 'question' ||
      !revealed ||
      submittingRef.current ||
      i < 0 ||
      i >= count
    ) {
      return;
    }
    const current = claimPicksRef.current;
    if (count > 1 && current[i] === value) return;
    playBattleSound('select');
    const next = Array.from({ length: count }, (_, idx) =>
      typeof current[idx] === 'boolean' ? current[idx] : null
    );
    next[i] = value;
    claimPicksRef.current = next;
    setClaimPicks(next);
    // Single-claim turns (e.g., 1-claim monster defend) keep snappy 1-tap submit.
    if (count === 1) {
      void submit([value]);
    }
  }

  function handleComboSubmit() {
    const count = questionRef.current?.claims?.length ?? 0;
    if (
      phase !== 'question' ||
      !revealed ||
      submittingRef.current ||
      count === 0
    ) {
      return;
    }
    const picks = Array.from({ length: count }, (_, idx) =>
      typeof claimPicksRef.current[idx] === 'boolean' ? claimPicksRef.current[idx] : null
    );
    if (picks.some((v) => typeof v !== 'boolean')) return;
    playBattleSound('select');
    void submit(picks as boolean[]);
  }

  function handleCast(event?: React.FormEvent) {
    event?.preventDefault();
    if (phase !== 'question' || !revealed || !spellInput.trim()) return;
    playBattleSound('select');
    void submit(spellInput);
  }

  const lootSummary = useMemo(() => summarizeLoot(finished?.loot), [finished]);
  const handleRevealed = useCallback(() => {
    if (!finished) return;
    const loot = finished.loot;
    // The member's XP and Coins after the win, as the server counted them.
    const newState: Record<string, number> = {};
    if (typeof loot?.xp === 'number') newState.twinkleXP = loot.xp;
    if (typeof loot?.coins === 'number') newState.twinkleCoins = loot.coins;
    if (userId && Object.keys(newState).length) onSetUserState({ userId, newState });
    if (finished.status === 'won') setPhase('done');
  }, [finished, onSetUserState, userId]);

  const shortChoices =
    question?.choices && question.choices.every((c) => c.length <= 18) && question.type !== 'meaning';
  const claimCount = question?.claims?.length ?? 0;
  const pickedClaimCount =
    claimCount > 0
      ? Array.from({ length: claimCount }, (_, idx) => claimPicks[idx]).filter(
          (v) => typeof v === 'boolean'
        ).length
      : 0;
  const allClaimsPicked = claimCount > 0 && pickedClaimCount === claimCount;
  const timeShare = question ? Math.max(0, Math.min(1, remainingMs / Math.max(1, question.timeLimitMs))) : 0;
  const inlineClaimReasons = useMemo(() => {
    if (!answerReveal || answerReveal.correct || !question?.claims?.length) return {} as Record<number, string>;
    return pickMissedClaimReasons({
      claimCount: question.claims.length,
      claimPicks,
      answers: answerReveal.answers,
      claimReasons: answerReveal.claimReasons,
      maxShown: question.claims.length,
      timedOut: !!answerReveal.timedOut
    });
  }, [answerReveal, claimPicks, question]);
  const inlineReasonValues = Object.values(inlineClaimReasons);
  const showBannerRationale = Boolean(
    verdict && !verdict.correct && verdict.rationale && inlineReasonValues.length === 0
  );
  const showVerdictBanner = Boolean(verdict && (verdict.text || showBannerRationale));
  const fought = finished?.status === 'won' || finished?.status === 'lost';
  const hasMeaning = !!finished?.unlocked && dictionaryView(finished.unlocked).posOrder.length > 0;
  // Legacy "quizzed", "read" and "discovered" results may arrive directly
  // from start without a single encounter line or a battle to review.
  let dialogue = typed.trim() ? typed : 'Get ready…';
  if (phase === 'error') {
    dialogue = errorText?.trim() || 'The battle was interrupted. Please try again.';
  } else if (finished && !fought) {
    dialogue = hasMeaning ? 'The meaning is ready.' : 'No battle or definition is available right now.';
  } else if (finished && !typed.trim()) {
    dialogue = finished.status === 'won' ? 'You won the battle!' : 'The monster got away!';
  }
  const logSource = finished || (manualContinue?.isFinal ? manualContinue.state : null);
  const liveAnnouncement = [
    verdict?.text || '',
    showBannerRationale && verdict?.rationale ? verdict.rationale : '',
    ...inlineReasonValues
  ]
    .filter(Boolean)
    .join(' ');

  const isTelegraphTurn = Boolean(
    question?.side === 'monster' &&
      question.telegraph &&
      !answerReveal &&
      (phase === 'talk' || phase === 'question')
  );
  const isWeaknessTurn = Boolean(
    question?.side === 'player' &&
      meter?.flow &&
      meter.flow.guard > 0 &&
      meter.flow.weakType === question.type &&
      (phase === 'talk' || phase === 'question')
  );

  const explorePhase = useExplorePhase({
    loading: phase === 'loading',
    failed: phase === 'error'
  });

  if (phase === 'loading' && explorePhase === 'explore') {
    return (
      <div className={cx(rootCls, loadingRootCls)} data-phase={phase}>
        {onClose && (
          <div className={loadingHeaderCls}>
            <button
              type="button"
              className={closeCls}
              onClick={onClose}
              aria-label="Close"
            >
              ×
            </button>
          </div>
        )}
        <div className={loadingSceneWrapCls}>
          <ExploringScene word={word} />
        </div>
      </div>
    );
  }

  return (
    <div
      data-welcome-tour="word-battle"
      className={cx(rootCls, shake && shakeCls)}
      data-phase={phase}
      // a turn is live (its timer runs on the server): hold silent reloads
      {...activeGameplayProps(phase === 'talk' || phase === 'question')}
      style={
        explorePhase === 'encounter'
          ? { position: 'relative', overflow: 'hidden' }
          : undefined
      }
    >
      {explorePhase === 'encounter' && <EncounterFlash />}
      <div className={srOnlyCls} aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
      <div
        ref={sceneRef}
        className={cx(
          sceneCls,
          playerDodge && sceneDodgeCls,
          (lastWord || lastWordResult || parryResult?.meaning || answerReveal?.meaning) && sceneShortCls,
          !practice && streakSceneClass(huntStreak?.tier),
          hitFlash && hitStopFlashCls
        )}
        style={{ backgroundImage: `url("${backdropUri(level)}")` }}
      >
        {playerDodge && <div className={burstPlayerCls}>YOU DODGED!</div>}
        <div className={hudCls}>
          {meter ? (
            <div
              className={cx(heartsCls, panelV2Cls, meter.flow?.fever && panelFeverCls)}
              aria-label={`${meter.php / 2} hearts left, focus ${meter.focus} of ${FOCUS_CAP}${meter.flow ? `, momentum ${meter.flow.momentum} of ${meter.flow.momentumMax}` : ''}`}
            >
              <span className={panelLabelCls}>YOU</span>
              <div className={heartRowCls}>
                {heartSlots(meter.php, meter.pmax).map((slot, i) => (
                  <img
                    key={i}
                    src={slot === 'full' ? HEART : slot === 'half' ? HEART_HALF : HEART_EMPTY}
                    alt=""
                    className={cx(
                      heartCls,
                      heartV2Cls,
                      (i === lostHeart || (brokenHearts && i >= brokenHearts[0] && i < brokenHearts[1])) && heartLostCls
                    )}
                  />
                ))}
              </div>
              <div className={focusCls}>
                FOCUS
                {Array.from({ length: FOCUS_CAP }, (_, i) => (
                  <span key={i} className={cx(pipCls, i < meter.focus && pipOnCls)} />
                ))}
              </div>
              {aegisActive && (
                <div className={aegisBadgeCls} aria-label="Aegis Shield active">
                  AEGIS SHIELD
                </div>
              )}
              <MomentumMeter flow={meter.flow} paused={hidden} />
            </div>
          ) : (
            <div className={heartsCls} aria-label={`${hearts} hearts left`}>
              {[0, 1].map((i) => (
                <img
                  key={i}
                  src={i < hearts ? HEART : HEART_EMPTY}
                  alt=""
                  className={cx(heartCls, i === lostHeart && heartLostCls)}
                />
              ))}
              {aegisActive && (
                <span className={aegisBadgeCls} aria-label="Aegis Shield active">
                  AEGIS
                </span>
              )}
            </div>
          )}
          <div className={cx(plateCls, meter && plateV2Cls)}>
            <span className={plateNameCls}>{word.toUpperCase()}</span>
            <span className={plateLevelCls}>
              {level >= 5 ? 'BOSS' : `Lv${level}`}
              {practice ? ' · REMATCH' : rehunt ? ' · RE-HUNT' : meter?.hunt?.hp ? ' · TOUGH' : ''}
            </span>
            {meter && (
              <div className={hpWrapCls} aria-label={`${word} HP ${meter.mhp} of ${meter.mmax}`}>
                <div
                  className={cx(
                    hpBarCls,
                    hpBandCls[hpBand(meter.mhp, meter.mmax)],
                    meter.mmax > HP_ROW_MAX && hpTwoRowsCls
                  )}
                  style={
                    meter.mmax > HP_ROW_MAX
                      ? { gridTemplateColumns: `repeat(${Math.ceil(meter.mmax / 2)}, auto)` }
                      : undefined
                  }
                >
                  {Array.from({ length: meter.mmax }, (_, i) => (
                    <span
                      key={i}
                      className={cx(
                        hpSegCls,
                        i < meter.mhp && hpFullCls,
                        drainFrom != null && i >= meter.mhp && i < drainFrom && hpDrainCls
                      )}
                    />
                  ))}
                </div>
                <span className={hpNumCls}>
                  {Math.max(0, meter.mhp)}/{meter.mmax}
                </span>
              </div>
            )}
            <BossGuardMeter flow={meter?.flow} paused={hidden} />
            {meter?.lastWord === 'waiting' && (
              <span
                className={lastWordTagCls}
                title={lastWordDanger({ php: meter.php, shielded: aegisActive }).line}
                data-testid="battle-last-word-tag"
              >
                LAST WORD
                {/* The red line waits for the last word: it covers the monster. */}
                {lastWord ? (
                  <small>{lastWordDanger({ php: meter.php, shielded: aegisActive }).tag}</small>
                ) : (
                  <span className={srOnlyCls}>. {lastWordDanger({ php: meter.php, shielded: aegisActive }).line}</span>
                )}
              </span>
            )}
          </div>
          {onClose && (
            <button type="button" className={closeCls} onClick={onClose} aria-label="Close">
              ×
            </button>
          )}
        </div>
        <div
          className={cx(
            monsterWrapCls,
            entered && monsterEnteredCls,
            entered && level >= 5 && bossEnterCls,
            ranAway && ranAwayCls
          )}
        >
          <div
            className={cx(
              (meter?.stunned || meter?.flow?.staggered) && !ranAway && dazedCls,
              lastWord && desperateCls,
              hidden && pausedCls
            )}
          >
            <MonsterSprite word={word} level={level} pose={pose} scale={monsterScale} still={hidden} />
          </div>
          {meter?.stunned && !ranAway && (
            <div className={cx(starsCls, hidden && pausedCls)} aria-hidden>
              {[0, 1, 2].map((i) => (
                <img key={i} src={STAR} alt="" className={starCls} style={{ animationDelay: `${-0.4 * i}s` }} />
              ))}
            </div>
          )}
          {stunStamp && (
            <div className={stunStampCls}>
              STUNNED!
              <span className={stunSubCls}>SKIPS ITS TURN</span>
            </div>
          )}
          {flowStamp && <FlowImpactStamp stamp={flowStamp} />}
          {burst && (
            <div className={cx(burstCls, burstTone === 'white' && burstWhiteCls, burstTone === 'big' && burstBigCls)}>
              {burst}
            </div>
          )}
        </div>
        {!practice && (
          <HuntStreakBadge
            streak={huntStreak}
            escalated={streakPulse}
            dimmed={Boolean(flowStamp || stunStamp || cardEvent)}
            paused={hidden}
          />
        )}
        {lastWord && <DesperationBanner paused={hidden} />}
        {isTelegraphTurn && question?.telegraph && !cardEvent && !stunStamp && !flowStamp ? (
          <TelegraphBanner moveName={question.telegraph.moveName} exam={question.telegraph.exam} paused={hidden} />
        ) : (
          meter &&
          turnFlag &&
          !cardEvent &&
          !stunStamp &&
          !flowStamp &&
          (phase === 'talk' || phase === 'question') && (
            <div
              key={turnFlag + (question?.index ?? '')}
              className={cx(
                turnFlagCls,
                turnFlag === 'monster' && turnFlagItsCls,
                turnFlag === 'player' && question?.free && turnFlagFreeCls
              )}
            >
              {turnFlagText(turnFlag, word, turnFlag === 'player' && !!question?.free)}
            </div>
          )
        )}
        {cardEvent && <CardPopup event={cardEvent} leaving={cardLeaving} paused={hidden} />}
      </div>

      <div className={windowCls} aria-live="polite">
        <div className={textCls} onClick={skipLine}>
          {dialogue}
          {phase !== 'error' && typed.length < line.length && <span className={caretCls}>▌</span>}
        </div>
        {tip && <div className={tipCls}>{tip}</div>}
      </div>

      {(parry || parryResult) && (
        <ParryWindow
          challenge={parry}
          result={parryResult}
          busy={parryBusy}
          onAnswer={(answer, elapsedMs) => {
            if (answer >= 0) playBattleSound('select');
            parryAnswerRef.current?.({ answer, elapsedMs });
          }}
          onContinue={() => {
            readTimes.done();
            parryContinueRef.current?.();
          }}
        />
      )}

      {(lastWord || lastWordResult) && (
        <LastWordWindow
          challenge={lastWord}
          result={lastWordResult}
          busy={lastWordBusy}
          onAnswer={(answer, elapsedMs) => {
            if (answer >= 0) playBattleSound('select');
            lastWordAnswerRef.current?.({ answer, elapsedMs });
          }}
          danger={meter ? lastWordDanger({ ...meter, shielded: aegisActive }).line : undefined}
          aftermath={lastWordAfter}
          onContinue={() => {
            // Next never waits for the attack's line to finish.
            readTimes.done();
            skipLine();
            lastWordContinueRef.current?.();
          }}
        />
      )}

      {(phase === 'question' || (phase === 'talk' && question && revealed)) && question && (
        <div
          className={cx(
            commandCls,
            question.side === 'monster' && commandItsCls,
            isTelegraphTurn && commandTelegraphCls,
            isWeaknessTurn && commandWeaknessCls
          )}
        >
          <div className={commandHeadCls}>
            <span className={commandNameCls}>
              {question.side === 'monster' ? 'DEFEND!' : COMMAND_NAMES[question.type]}
            </span>
            {isTelegraphTurn && (
              <span className={counterTagChipCls}>
                {question?.telegraph?.exam ? EXAM_LABELS[question.telegraph.exam] : 'COUNTER BREAK'}
              </span>
            )}
            {isWeaknessTurn && <span className={weaknessTagChipCls}>WEAKNESS!</span>}
            {question.side === 'monster' && question.attacker && !isTelegraphTurn && (
              <span className={commandTagCls}>{TIER_TAGS[question.attacker.tier] || ''}</span>
            )}
            {manualContinue || nextReady ? (
              <span className={reviewNoTimerPillCls} data-testid="battle-review-no-timer">
                {!manualContinue
                  ? 'READ · NO TIMER'
                  : manualContinue.reason === 'continue_error'
                    ? 'NEXT TURN · NO TIMER'
                    : 'REVIEW ANSWER · NO TIMER'}
              </span>
            ) : (
              <div className={timerCls} aria-hidden>
                <div className={timerFillCls} style={{ width: `${Math.round(timeShare * 100)}%` }} />
              </div>
            )}
          </div>
          <div className={promptCls}>{renderPrompt(question.prompt?.trim() || 'Choose your answer.')}</div>
          {!practice &&
            revealed &&
            phase === 'question' &&
            (Object.keys(pouch).length > 0 || pouchNotice) && (
              <div className={pouchBarCls} role="group" aria-label="Battle items in your bag">
                {(
                  [
                    {
                      slug: 'consumable_hourglass_dew',
                      label: 'Hourglass +4s',
                      disabled: Boolean(question.hourglassBoosted)
                    },
                    {
                      slug: 'consumable_scholars_lens',
                      label: "Scholar's Lens",
                      disabled:
                        !question.choices ||
                        question.choices.length -
                          (question.eliminatedChoiceIndices?.length || 0) <=
                          2
                    },
                    {
                      slug: 'consumable_aegis_feather',
                      label: 'Aegis Feather',
                      disabled: aegisActive
                    }
                  ] as const
                ).map((item) => {
                  const held = pouch[item.slug];
                  if (!held || held.available <= 0) return null;
                  const busy = usingItemSlug === item.slug;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      className={pouchBtnCls}
                      disabled={
                        item.disabled || Boolean(usingItemSlug) || picked !== null
                      }
                      onClick={() => void handleUseConsumable(item.slug)}
                    >
                      <img
                        src={getSatchelIconUri(held.iconKey)}
                        alt=""
                        className={pouchIconCls}
                      />
                      <span>{busy ? '...' : item.label}</span>
                      <span className={pouchQtyCls}>×{held.available}</span>
                    </button>
                  );
                })}
                {pouchNotice && (
                  <span className={pouchNoticeCls} role="status">
                    {pouchNotice}
                  </span>
                )}
              </div>
            )}
          {question.hint && <div className={hintCls}>Hint: it's a {question.hint}.</div>}
          {showVerdictBanner && verdict && (
            <div
              className={cx(
                verdictCls,
                verdict.correct ? verdictRightCls : verdictWrongCls
              )}
              data-testid="battle-verdict"
            >
              {verdict.text && <div>{verdict.text}</div>}
              {showBannerRationale && verdict.rationale && (
                <div className={verdictRationaleCls} data-testid="battle-rationale">
                  {verdict.rationale}
                </div>
              )}
            </div>
          )}
          {answerReveal?.meaning && (
            <MeaningPanel
              meaning={answerReveal.meaning}
              action={
                nextReady && (
                  <button type="button" className={nextBtnCls} data-testid="battle-next" onClick={pressNext}>
                    Next →
                  </button>
                )
              }
            />
          )}
          {answerReveal?.meaningLater && (
            <div className={hintCls} data-testid="battle-meaning-later">
              Its meaning is coming up in a question. You’ll read it after that.
            </div>
          )}
          {revealed && question.choices && (
            <div className={cx(choicesCls, shortChoices && choicesGridCls)}>
              {question.choices.map((choice, i) => {
                const isPicked = picked === i;
                const isRight = answerReveal?.correctIndex === i;
                const isWrongPick = isPicked && answerReveal && !answerReveal.correct;
                const isEliminated = Boolean(
                  question.eliminatedChoiceIndices?.includes(i)
                );
                return (
                  <button
                    key={i}
                    type="button"
                    data-testid="battle-choice"
                    className={cx(
                      choiceCls,
                      isEliminated && choiceEliminatedCls,
                      isPicked && choicePickedCls,
                      answerReveal && isRight && choiceRightCls,
                      isWrongPick && choiceWrongCls,
                      answerReveal && !isRight && !isWrongPick && choiceDimCls
                    )}
                    disabled={phase !== 'question' || picked !== null || isEliminated}
                    onClick={() => handlePick(i)}
                  >
                    <span className={cursorCls}>{isPicked ? '▶' : ''}</span>
                    <span className={choiceTextCls}>{choice}</span>
                    {answerReveal && isRight && <span className={choiceMarkCls} aria-label="right answer">✓</span>}
                    {isWrongPick && <span className={choiceMarkCls} aria-label="your pick, wrong">✗</span>}
                  </button>
                );
              })}
            </div>
          )}
          {revealed && question.claims && (
            <div className={claimsCls}>
              {question.claims.map((claim, i) => {
                const truth = answerReveal?.answers?.[i];
                const isMissedClaim =
                  Boolean(answerReveal) &&
                  typeof claimPicks[i] === 'boolean' &&
                  typeof truth === 'boolean' &&
                  claimPicks[i] !== truth;
                const inlineReason = inlineClaimReasons[i];
                return (
                  <div
                    key={i}
                    className={cx(claimRowCls, (isMissedClaim || inlineReason) && claimRowMissedCls)}
                  >
                    <div className={claimMainCls}>
                      <span
                        id={`battle-claim-text-${question.index}-${i}`}
                        className={claimTextCls}
                      >
                        {claim}
                      </span>
                      <div
                        className={claimButtonsCls}
                        role="group"
                        aria-labelledby={`battle-claim-text-${question.index}-${i}`}
                      >
                        {[true, false].map((value) => {
                          const chosen = claimPicks[i] === value;
                          const label = value ? 'TRUE' : 'FALSE';
                          return (
                            <button
                              key={String(value)}
                              type="button"
                              data-testid={`battle-claim-${i}-${value ? 'true' : 'false'}`}
                              aria-pressed={chosen}
                              className={cx(
                                claimButtonCls,
                                chosen && !answerReveal && claimPickedCls,
                                chosen && answerReveal && choicePickedCls,
                                answerReveal && truth === value && choiceRightCls,
                                answerReveal && chosen && truth !== value && choiceWrongCls,
                                answerReveal && truth !== value && !chosen && choiceDimCls
                              )}
                              disabled={phase !== 'question'}
                              onClick={() => handleClaim(i, value)}
                            >
                              {answerReveal && truth === value ? (
                                <span aria-hidden="true">✓ </span>
                              ) : answerReveal && chosen && truth !== value ? (
                                <span aria-hidden="true">✗ </span>
                              ) : chosen ? (
                                <span aria-hidden="true">✓ </span>
                              ) : null}
                              {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    {inlineReason && (
                      <div className={claimReasonWrapCls}>
                        <div className={claimReasonCls} data-testid="battle-claim-reason">
                          {inlineReason}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              {claimCount > 1 && !answerReveal && (
                <div className={claimsFooterCls}>
                  <div
                    className={claimsProgressCls}
                    aria-live={phase === 'question' ? 'polite' : 'off'}
                    aria-atomic="true"
                  >
                    <span className={claimsPipsCls} aria-hidden>
                      {question.claims.map((_, i) => (
                        <span
                          key={i}
                          className={cx(
                            claimsPipCls,
                            typeof claimPicks[i] === 'boolean' && claimsPipOnCls
                          )}
                        />
                      ))}
                    </span>
                    <span
                      className={cx(
                        claimsProgressTextCls,
                        allClaimsPicked &&
                          phase === 'question' &&
                          claimsProgressReadyCls
                      )}
                    >
                      {phase !== 'question'
                        ? 'LOCKED'
                        : allClaimsPicked
                          ? `${pickedClaimCount}/${claimCount} READY`
                          : `${pickedClaimCount}/${claimCount} PICKED`}
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="battle-combo-strike"
                    className={strikeCls}
                    disabled={phase !== 'question' || !allClaimsPicked}
                    onClick={handleComboSubmit}
                  >
                    {question.side === 'monster'
                      ? isTelegraphTurn
                        ? 'COUNTER'
                        : 'DEFEND'
                      : 'STRIKE'}
                  </button>
                </div>
              )}
            </div>
          )}
          {revealed && question.type === 'bee' && (
            <form className={beeCls} onSubmit={handleCast}>
              <div className={beeAudioRowCls}>
                <button type="button" className={beeAudioCls} onClick={() => playClip('word')}>
                  <img src={SPEAKER} alt="" className={beeIconCls} /> Hear it
                </button>
                {question.hasSentenceAudio && (
                  <button type="button" className={beeAudioCls} onClick={() => playClip('sentence')}>
                    <img src={SCROLL} alt="" className={beeIconCls} /> In a sentence
                  </button>
                )}
              </div>
              <div className={beeInputRowCls}>
                <input
                  className={beeInputCls}
                  value={spellInput}
                  onChange={(e) => setSpellInput(e.target.value)}
                  placeholder={question.letters ? `${question.letters} letters` : 'Type its name'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  maxLength={60}
                  disabled={phase !== 'question'}
                  autoFocus
                />
                <button type="submit" className={castCls} disabled={phase !== 'question' || !spellInput.trim()}>
                  CAST
                </button>
              </div>
              {answerReveal?.spelling && !answerReveal.correct && (
                <div className={hintCls}>The right spelling: {answerReveal.spelling}</div>
              )}
            </form>
          )}
          {manualContinue && (
            <div
              className={manualContinueFooterCls}
              data-testid="battle-wrong-continue-bar"
            >
              <div className={manualContinueLeftCls}>
                {manualContinue.error ? (
                  <div className={manualContinueErrorCls} role="alert">
                    {manualContinue.error}
                  </div>
                ) : manualContinue.reason === 'continue_error' ? (
                  <div className={manualContinueHintCls}>
                    {manualContinue.busy
                      ? 'Loading next turn…'
                      : 'Ready for the next turn.'}
                  </div>
                ) : manualContinue.isFinal ? (
                  <button
                    type="button"
                    className={manualChallengeBtnCls}
                    data-testid="battle-wrong-challenge"
                    disabled={manualContinue.busy}
                    onClick={() => setLogOpen(true)}
                  >
                    Review &amp; challenge
                  </button>
                ) : (
                  <div className={manualContinueHintCls} data-testid="battle-wrong-challenge-hint">
                    Disagree? Challenge it in <strong>Review battle</strong> after the fight.
                  </div>
                )}
              </div>
              <button
                type="button"
                className={manualContinueBtnCls}
                data-testid="battle-wrong-continue"
                disabled={manualContinue.busy}
                onClick={() => void handleManualContinue()}
              >
                {manualContinue.busy
                  ? 'Loading…'
                  : manualContinue.isFinal
                    ? 'See result →'
                    : 'Continue →'}
              </button>
            </div>
          )}
        </div>
      )}

      {finished?.status === 'won' && finished.battle?.lastWord === 'missed' && (phase === 'loot' || phase === 'done') && (
        <div className={survivorCls} data-testid="battle-survivor">
          <strong>{survivorLines(finished.battle).title}</strong>
          You took its desperation attack and finished the fight.
        </div>
      )}
      {!practice &&
        finished &&
        ((finished.status === 'won' && (phase === 'loot' || phase === 'done')) ||
          (finished.status === 'lost' && phase === 'done' && lootSummary.basePoints > 0)) && (
          <LootWindow
            summary={lootSummary}
            won={finished.status === 'won'}
            onRevealed={handleRevealed}
          />
        )}

      {phase === 'done' && finished && (
        <div className={doneRowCls}>
          {fought && (
            <button
              type="button"
              className={reviewBattleButtonCls}
              data-testid="battle-done-review-btn"
              onClick={() => setLogOpen(true)}
            >
              Review battle
            </button>
          )}
          <button
            type="button"
            className={doneButtonCls}
            onClick={() =>
              onFinished(
                cooldownWaived
                  ? { ...finished, rehuntReadyAt: Date.now() - 1000 }
                  : finished
              )
            }
          >
            {practice || !hasMeaning ? 'Done ▶' : 'See what it means ▶'}
          </button>
        </div>
      )}
      {phase === 'done' && finished?.recap && (
        <WordRecap
          words={finished.recap}
          onVisible={(visible) => {
            // Never in view counts too, as 0.
            readTimes.show('end');
            if (!visible) readTimes.done();
          }}
        />
      )}
      {logOpen && logSource && (
        <BattleLogModal
          isOpen
          wordId={logSource.wordId || initial.wordId}
          word={logSource.word || initial.word}
          wordLevel={logSource.wordLevel || initial.wordLevel}
          initialMode={rehunt ? 'rehunt' : practice ? 'practice' : 'battle'}
          onClose={() => setLogOpen(false)}
          onCooldownWaived={() => setCooldownWaived(true)}
        />
      )}
      {phase === 'error' && (
        <div className={doneRowCls}>
          <button
            type="button"
            className={doneButtonCls}
            onClick={() => {
              setErrorText('');
              setEntered(false);
              setPhase('loading');
              setStartAttempt((attempt) => attempt + 1);
            }}
          >
            Try again ▶
          </button>
          {onClose && (
            <button type="button" className={doneButtonCls} onClick={onClose}>
              Close
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Prompts carry the word in curly quotes and an optional second line (the
// spell sentence with its gap).
function renderPrompt(prompt: string) {
  const [head, ...rest] = prompt.split('\n');
  return (
    <>
      <div>{head}</div>
      {rest.length > 0 && <div className={spellLineCls}>{rest.join(' ')}</div>}
    </>
  );
}

const rootCls = css`
  width: 100%;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 10px;
  background: #0f0b1a;
  padding: 12px;
  color: #ffffff;
  min-height: 100%;
  user-select: none;
  @media (max-width: 480px) {
    padding: 8px;
    gap: 8px;
  }
`;

const loadingRootCls = css`
  position: relative;
  gap: 8px;
`;

const loadingHeaderCls = css`
  display: flex;
  justify-content: flex-end;
  width: 100%;
`;

const loadingSceneWrapCls = css`
  width: 100%;
  display: flex;
  justify-content: center;
  > * {
    width: 100%;
    justify-content: center;
  }
`;

const shakeCls = css`
  animation: battle-shake 0.45s steps(3) 1;
  @keyframes battle-shake {
    0% {
      transform: translate(0, 0);
    }
    25% {
      transform: translate(-6px, 3px);
    }
    50% {
      transform: translate(5px, -3px);
    }
    75% {
      transform: translate(-3px, 2px);
    }
    100% {
      transform: translate(0, 0);
    }
  }
`;

const sceneCls = css`
  position: relative;
  height: 360px;
  background-size: cover;
  background-position: center bottom;
  image-rendering: pixelated;
  border: 3px solid #ffffff;
  box-shadow: 0 0 0 3px #0f0b1a;
  overflow: hidden;
  @media (max-width: 480px) {
    height: 300px;
  }
`;

// Meanings to read and the last word's choices need the room.
const sceneShortCls = css`
  height: 240px;
  @media (max-width: 480px) {
    height: 150px;
  }
`;

const hudCls = css`
  position: absolute;
  top: 8px;
  left: 8px;
  right: 8px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  z-index: 2;
`;

const heartsCls = css`
  display: flex;
  gap: 6px;
  padding: 6px 8px;
  background: rgba(15, 11, 26, 0.75);
  border: 2px solid #ffffff;
`;

const heartCls = css`
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
`;

const heartLostCls = css`
  animation: heart-lost 0.6s steps(2) 2;
  @keyframes heart-lost {
    0% {
      transform: scale(1.4);
      opacity: 0.3;
    }
    100% {
      transform: scale(1);
      opacity: 1;
    }
  }
`;

const plateCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background: rgba(15, 11, 26, 0.75);
  border: 2px solid #ffffff;
  max-width: 60%;
`;

const plateNameCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  line-height: 1.1;
  letter-spacing: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 100%;
  @media (max-width: 480px) {
    font-size: 10px;
  }
`;

const plateLevelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  line-height: 1;
  color: #ffd34d;
`;

const closeCls = css`
  width: 36px;
  height: 36px;
  flex-shrink: 0;
  font-size: 22px;
  line-height: 1;
  color: #ffffff;
  background: rgba(15, 11, 26, 0.75);
  border: 2px solid #ffffff;
  cursor: pointer;
`;

const monsterWrapCls = css`
  position: absolute;
  left: 50%;
  bottom: -14px;
  transform: translate(-50%, -140%);
  opacity: 0;
  transition: transform 0.45s steps(5), opacity 0.2s;
`;

const monsterEnteredCls = css`
  transform: translate(-50%, 0);
  opacity: 1;
`;

const bossEnterCls = css`
  transition: transform 0.3s steps(3), opacity 0.1s;
`;

const ranAwayCls = css`
  transform: translate(160%, 0) !important;
  transition: transform 0.6s steps(6) !important;
`;

// You dodged: a quick sidestep of the whole scene (the view is your eyes).
const sceneDodgeCls = css`
  animation: player-sidestep 0.5s ease-out 1;
  @keyframes player-sidestep {
    0% {
      background-position: center bottom;
      transform: translateX(0);
    }
    30% {
      transform: translateX(-16px);
    }
    60% {
      transform: translateX(6px);
    }
    100% {
      transform: translateX(0);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// "YOU DODGED!" pops under your hearts panel (top left), not over the monster.
const burstPlayerCls = css`
  position: absolute;
  top: 142px;
  left: 14px;
  z-index: 3;
  font-family: ${PIXEL_FONT};
  font-size: 16px;
  color: #ffffff;
  text-shadow: 3px 3px 0 #0f0b1a, -2px -2px 0 #0f0b1a;
  pointer-events: none;
  animation: burst-player 0.7s steps(4) 1 forwards;
  @keyframes burst-player {
    0% {
      transform: translateY(8px) scale(0.6);
    }
    40% {
      transform: translateY(-4px) scale(1.15);
    }
    100% {
      transform: translateY(-10px) scale(1);
    }
  }
`;

const burstCls = css`
  position: absolute;
  top: 38%;
  left: 50%;
  transform: translateX(-50%);
  font-family: ${PIXEL_FONT};
  font-size: 20px;
  color: #ffd34d;
  text-shadow: 3px 3px 0 #0f0b1a, -2px -2px 0 #0f0b1a;
  animation: burst-up 0.7s steps(4) 1 forwards;
  @keyframes burst-up {
    0% {
      transform: translate(-50%, 10px) scale(0.6);
    }
    40% {
      transform: translate(-50%, -6px) scale(1.2);
    }
    100% {
      transform: translate(-50%, -24px) scale(1);
    }
  }
`;

const windowCls = css`
  background: #0f0b1a;
  border: 3px solid #ffffff;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 0 3px #2c2442;
  padding: 14px 16px;
  min-height: 74px;
`;

const textCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 13px;
  line-height: 1.8;
  @media (max-width: 480px) {
    font-size: 11px;
  }
`;

const caretCls = css`
  animation: caret-blink 0.6s steps(1) infinite;
  @keyframes caret-blink {
    50% {
      opacity: 0;
    }
  }
`;

const commandCls = css`
  background: #0f0b1a;
  border: 3px solid #ffffff;
  box-shadow: 0 0 0 3px #0f0b1a, inset 0 0 0 3px #2c2442;
  padding: 12px 14px 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const commandHeadCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 12px;
`;

const reviewNoTimerPillCls = css`
  margin-left: auto;
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  line-height: 1.2;
  letter-spacing: 0.6px;
  color: #ffd34d;
  background: #1d1630;
  border: 2px solid #7c6ba8;
  padding: 4px 8px;
  white-space: nowrap;
  @media (max-width: 480px) {
    font-size: 9px;
    padding: 4px 6px;
  }
`;

const commandNameCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  color: #ffd34d;
  white-space: nowrap;
`;

const timerCls = css`
  flex: 1;
  height: 10px;
  border: 2px solid #ffffff;
  background: #2c2442;
`;

const timerFillCls = css`
  height: 100%;
  background: #3ad16f;
  transition: width 0.1s linear;
`;

const promptCls = css`
  font-size: 17px;
  font-weight: 700;
  line-height: 1.4;
  @media (max-width: 480px) {
    font-size: 15px;
  }
`;

const spellLineCls = css`
  margin-top: 8px;
  padding: 8px 10px;
  background: #f6e6bf;
  color: #3b2200;
  font-weight: 600;
  border: 2px solid #d6b46f;
`;

const hintCls = css`
  font-size: 13px;
  color: #b9a6ff;
`;

const choicesCls = css`
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  animation: choices-in 0.25s steps(3) 1;
  @keyframes choices-in {
    0% {
      opacity: 0;
      transform: translateY(6px);
    }
    100% {
      opacity: 1;
      transform: translateY(0);
    }
  }
`;

const choicesGridCls = css`
  @media (min-width: 400px) {
    grid-template-columns: 1fr 1fr;
  }
`;

const choiceCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 46px;
  padding: 8px 12px 8px 6px;
  text-align: left;
  color: #ffffff;
  background: #1d1630;
  border: 2px solid #5a4d7a;
  cursor: pointer;
  font-size: 15px;
  line-height: 1.3;
  &:hover:not(:disabled) {
    border-color: #ffffff;
    background: #2a2045;
  }
  &:disabled {
    cursor: default;
  }
  @media (max-width: 480px) {
    font-size: 14px;
  }
`;

const cursorCls = css`
  width: 14px;
  flex-shrink: 0;
  color: #ffd34d;
  font-size: 12px;
`;

const choiceTextCls = css`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
`;

const choicePickedCls = css`
  border-color: #ffd34d !important;
`;

const choiceRightCls = css`
  border-color: #3ad16f !important;
  background: #173d2a !important;
`;

const choiceDimCls = css`
  opacity: 0.45;
`;

const choiceMarkCls = css`
  margin-left: auto;
  padding-left: 8px;
  font-weight: 700;
`;

const verdictCls = css`
  position: relative;
  margin: 6px 0 8px;
  padding: 8px 12px;
  font-weight: 700;
  font-size: 14px;
  line-height: 1.4;
  border: 2px solid;
  user-select: text;
`;

const verdictRationaleCls = css`
  margin-top: 5px;
  font-size: 13.5px;
  font-weight: 400;
  line-height: 1.45;
  color: #ffe8ed;
  overflow-wrap: anywhere;
`;

const srOnlyCls = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;

const verdictRightCls = css`
  color: #b8f5c9;
  border-color: #3ad16f;
  background: #173d2a;
`;

const verdictWrongCls = css`
  color: #ffd0d8;
  border-color: #ff3b5c;
  background: #4a1626;
`;

const choiceWrongCls = css`
  border-color: #ff3b5c !important;
  background: #4a1626 !important;
`;

const claimsCls = css`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const claimRowCls = css`
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 6px;
  padding: 6px 8px;
  background: #1d1630;
  border: 2px solid #5a4d7a;
`;

const claimRowMissedCls = css`
  border-color: #ff3b5c;
`;

const claimMainCls = css`
  display: flex;
  align-items: center;
  gap: 10px;
  @media (max-width: 480px) {
    flex-direction: column;
    align-items: stretch;
  }
`;

const claimReasonWrapCls = css`
  display: flex;
  align-items: flex-end;
  gap: 6px;
`;

const claimReasonCls = css`
  flex: 1;
  min-width: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: #e6defa;
  border-left: 2px solid #ff3b5c;
  padding-left: 8px;
  overflow-wrap: anywhere;
  user-select: text;
`;

const manualContinueFooterCls = css`
  position: sticky;
  bottom: 0;
  z-index: 1;
  padding-bottom: 8px;
  background: #0f0b1a;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px 14px;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 2px solid rgba(255, 255, 255, 0.16);
  @media (max-width: 480px) {
    flex-direction: column-reverse;
    align-items: stretch;
    gap: 10px;
  }
`;

const manualContinueLeftCls = css`
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  @media (max-width: 480px) {
    justify-content: stretch;
  }
`;

const manualContinueHintCls = css`
  font-size: 12.5px;
  line-height: 1.4;
  color: #c5b9e3;
  strong {
    color: #ffffff;
    font-weight: 700;
  }
`;

const manualContinueErrorCls = css`
  font-size: 12.5px;
  line-height: 1.4;
  color: #ff9cb0;
  font-weight: 600;
`;

const manualChallengeBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  line-height: 1.3;
  min-height: 44px;
  padding: 10px 14px;
  color: #ffffff;
  background: #2c2442;
  border: 2px solid #a99fc4;
  box-shadow: 0 3px 0 #120d1f;
  cursor: pointer;
  white-space: nowrap;
  &:hover:not(:disabled) {
    border-color: #ffd34d;
    color: #ffd34d;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #120d1f;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
  &:disabled {
    opacity: 0.55;
    cursor: default;
  }
  @media (max-width: 480px) {
    width: 100%;
    text-align: center;
  }
`;

const manualContinueBtnCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  line-height: 1.2;
  letter-spacing: 0.8px;
  min-height: 44px;
  min-width: 156px;
  padding: 10px 20px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #ffffff;
  box-shadow: 0 3px 0 #b88a00;
  cursor: pointer;
  flex-shrink: 0;
  white-space: nowrap;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background 0.12s ease;
  &:hover:not(:disabled) {
    background: #ffe078;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #b88a00;
  }
  &:focus-visible {
    outline: 2px solid #ffffff;
    outline-offset: 3px;
  }
  &:disabled {
    opacity: 0.65;
    cursor: default;
  }
  @media (max-width: 480px) {
    width: 100%;
    min-width: 0;
  }
`;

const claimTextCls = css`
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
  font-size: 15px;
  line-height: 1.3;
`;

const claimButtonsCls = css`
  display: flex;
  gap: 6px;
  flex-shrink: 0;
`;

const claimButtonCls = css`
  min-width: 104px;
  min-height: 44px;
  padding: 0 10px;
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  white-space: nowrap;
  color: #ffffff;
  background: #0f0b1a;
  border: 2px solid #5a4d7a;
  cursor: pointer;
  transition: background 0.1s ease, border-color 0.1s ease, color 0.1s ease, box-shadow 0.1s ease;
  &:hover:not(:disabled) {
    border-color: #ffffff;
    background: #2a2045;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
  &:disabled {
    cursor: default;
  }
  @media (max-width: 480px) {
    flex: 1;
    min-width: 0;
    min-height: 44px;
    font-size: 11px;
  }
`;

const claimPickedCls = css`
  background: #523c10;
  border-color: #ffd34d;
  color: #ffe680;
  box-shadow: inset 0 0 0 1px rgba(255, 211, 77, 0.55), 0 2px 0 #b88a00;
  &:hover:not(:disabled) {
    background: #614714;
    border-color: #ffe680;
    color: #fff0a8;
  }
`;

const claimsFooterCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 2px;
`;

const claimsProgressCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
`;

const claimsPipsCls = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
`;

const claimsPipCls = css`
  width: 12px;
  height: 8px;
  background: #2c2442;
  border: 1px solid #6d6290;
  @media (max-width: 480px) {
    width: 14px;
    height: 10px;
  }
`;

const claimsPipOnCls = css`
  background: #ffd34d;
  border-color: #fff3b0;
`;

const claimsProgressTextCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  line-height: 1;
  min-width: 10ch;
  color: #b4a9cf;
  letter-spacing: 0.5px;
  @media (max-width: 480px) {
    font-size: 11px;
  }
`;

const claimsProgressReadyCls = css`
  color: #ffd34d;
`;

const strikeCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  letter-spacing: 1px;
  min-height: 44px;
  min-width: 144px;
  padding: 10px 20px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #ffffff;
  box-shadow: 0 3px 0 #b88a00;
  cursor: pointer;
  transition: transform 0.08s ease, box-shadow 0.08s ease, background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  &:hover:not(:disabled) {
    background: #ffe078;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #b88a00;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 3px;
  }
  &:disabled {
    background: #2c2442;
    color: #8277a6;
    border-color: #5a4d7a;
    box-shadow: none;
    cursor: default;
  }
  @media (max-width: 480px) {
    flex: 1;
    min-width: 132px;
    padding: 10px 14px;
  }
`;

const beeCls = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const beeAudioRowCls = css`
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
`;

const beeAudioCls = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  font-size: 14px;
  font-weight: 700;
  color: #ffffff;
  background: #2a2045;
  border: 2px solid #ffffff;
  cursor: pointer;
`;

const beeIconCls = css`
  width: 18px;
  height: 18px;
  image-rendering: pixelated;
`;

const beeInputRowCls = css`
  display: flex;
  gap: 8px;
`;

const beeInputCls = css`
  flex: 1;
  min-width: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 1px;
  padding: 10px 12px;
  color: #ffffff;
  background: #1d1630;
  border: 2px solid #ffffff;
  outline: none;
  &:focus {
    border-color: #ffd34d;
  }
`;

const castCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  padding: 0 16px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #ffffff;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;




// ---- engine 2 (turns.ts) ----
const panelV2Cls = css`
  flex-direction: column;
  gap: 5px;
  background: #0f0b1a;
  flex-shrink: 0;
  @media (max-width: 480px) {
    gap: 3px;
  }
`;

const panelLabelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  line-height: 1;
  color: #8d84a8;
  letter-spacing: 1px;
`;

const heartRowCls = css`
  display: flex;
  gap: 5px;
`;

const heartV2Cls = css`
  width: 26px;
  height: 26px;
  @media (max-width: 480px) {
    width: 22px;
    height: 22px;
  }
`;

const focusCls = css`
  display: flex;
  align-items: center;
  gap: 4px;
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  line-height: 1;
  color: #8d84a8;
`;

const pipCls = css`
  width: 10px;
  height: 6px;
  background: #3a3150;
  border: 1px solid #6d6290;
`;

const pipOnCls = css`
  background: #ffd34d;
  border-color: #fff3b0;
`;

const plateV2Cls = css`
  min-width: 0;
  max-width: 58%;
  background: #0f0b1a;
  @media (max-width: 480px) {
    max-width: 55%;
    padding: 5px 8px;
  }
`;

const hpWrapCls = css`
  display: flex;
  align-items: center;
  gap: 6px;
`;

const hpBarCls = css`
  display: flex;
  gap: 2px;
  padding: 2px;
  background: #0f0b1a;
  border: 2px solid #ffffff;
`;

// More HP than one row holds (a tough monster): two rows of smaller segments.
const HP_ROW_MAX = 10;
const hpTwoRowsCls = css`
  display: grid;
  @media (max-width: 480px) {
    & > span {
      width: 6px;
      height: 5px;
    }
  }
`;

const hpSegCls = css`
  width: 11px;
  height: 8px;
  background: #3a3150;
  @media (max-width: 480px) {
    width: 8px;
    height: 7px;
  }
`;

const hpFullCls = css`
  background: var(--hp);
`;

const hpBandCls = {
  high: css`
    --hp: #5ee36a;
  `,
  mid: css`
    --hp: #ffd34d;
  `,
  low: css`
    --hp: #ff3b5c;
  `
};

const hpDrainCls = css`
  animation: hp-drain 0.5s steps(2) 1 forwards;
  @keyframes hp-drain {
    0% {
      background: #ffffff;
    }
    100% {
      background: #3a3150;
    }
  }
`;

const hpNumCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  color: #d9d2ee;
`;

const turnFlagCls = css`
  position: absolute;
  left: 50%;
  top: 100px;
  transform: translateX(-50%);
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  padding: 6px 10px;
  border: 2px solid #ffffff;
  background: #0f0b1a;
  color: #ffd34d;
  z-index: 3;
  letter-spacing: 1px;
  white-space: nowrap;
  max-width: 92%;
  overflow: hidden;
  text-overflow: ellipsis;
  animation: flag-in 0.3s steps(3) 1;
  @keyframes flag-in {
    0% {
      transform: translate(-50%, -14px);
      opacity: 0;
    }
    100% {
      transform: translate(-50%, 0);
      opacity: 1;
    }
  }
  @media (max-width: 480px) {
    top: 102px;
    font-size: 8px;
  }
`;

const turnFlagItsCls = css`
  color: #ff7d93;
`;

const burstWhiteCls = css`
  color: #ffffff;
`;

const burstBigCls = css`
  font-size: 26px;
  @media (max-width: 480px) {
    font-size: 20px;
  }
`;

const lastWordTagCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  padding: 3px 5px;
  color: #1c0b2e;
  background: #c27bff;
  white-space: nowrap;
  text-align: center;
  small {
    display: block;
    margin: 3px -5px -3px;
    padding: 3px 4px;
    font-family: Arial, sans-serif;
    font-size: 10px;
    font-weight: bold;
    line-height: 1.1;
    color: #ffffff;
    background: #a3122f;
  }
`;

// Charging its desperation attack (transform only: this runs for a while).
const desperateCls = css`
  animation: last-word-charge 0.5s steps(2) infinite;
  @keyframes last-word-charge {
    0%,
    100% {
      transform: translateX(-2px) scale(1);
    }
    50% {
      transform: translateX(2px) scale(1.06);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const survivorCls = css`
  padding: 10px 12px;
  text-align: center;
  font-size: 14px;
  line-height: 1.5;
  color: #fff3c4;
  background: #4a1626;
  border: 3px solid #ffd34d;
  strong {
    display: block;
    font-family: ${PIXEL_FONT};
    font-size: 13px;
    font-weight: normal;
    color: #ffd34d;
  }
`;

const nextBtnCls = css`
  flex: none;
  align-self: flex-start;
  min-width: 84px;
  min-height: 48px;
  padding: 10px 12px;
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #ffffff;
  cursor: pointer;
  touch-action: manipulation;
`;

const tipCls = css`
  margin-top: 8px;
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  line-height: 1.8;
  color: #cfe6ff;
  border-top: 2px dashed #3a3150;
  padding-top: 8px;
`;

const commandItsCls = css`
  & > div:first-child > span:first-child {
    color: #ff7d93;
  }
`;

const commandTagCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 7px;
  color: #8d84a8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
`;

const doneRowCls = css`
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const doneButtonCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  padding: 14px 18px;
  color: #3b2200;
  background: #ffd34d;
  border: 3px solid #ffffff;
  box-shadow: 0 4px 0 #b88a00;
  cursor: pointer;
  &:active {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #b88a00;
  }
`;

const reviewBattleButtonCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  padding: 13px 16px;
  color: #ffffff;
  background: #2c2442;
  border: 3px solid #a99fc4;
  box-shadow: 0 4px 0 #120d1f;
  cursor: pointer;
  &:hover {
    border-color: #ffd34d;
    color: #ffd34d;
  }
  &:active {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #120d1f;
  }
`;

// ---- defense rules 2: the stunned monster ----
// It sways, dizzy, while stars circle its head (stepped, light on phones;
// paused while the tab is hidden; still under reduced motion).
const dazedCls = css`
  transform-origin: 50% 100%;
  animation: dazed-sway 1.2s steps(4) infinite;
  @keyframes dazed-sway {
    0%,
    100% {
      transform: rotate(-4deg);
    }
    50% {
      transform: rotate(4deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const pausedCls = css`
  &,
  * {
    animation-play-state: paused !important;
  }
`;

const starsCls = css`
  position: absolute;
  left: 50%;
  top: 22px;
  z-index: 2;
  width: 0;
  height: 0;
  pointer-events: none;
`;

const starCls = css`
  position: absolute;
  left: -14px;
  top: -14px;
  width: 28px;
  height: 28px;
  image-rendering: pixelated;
  filter: drop-shadow(2px 2px 0 #0f0b1a);
  animation: star-orbit 1.2s steps(8) infinite;
  @keyframes star-orbit {
    0% {
      transform: translate(0, -14px) scale(1);
    }
    12.5% {
      transform: translate(40px, -10px) scale(0.95);
    }
    25% {
      transform: translate(58px, 0) scale(0.85);
    }
    37.5% {
      transform: translate(40px, 10px) scale(0.75);
    }
    50% {
      transform: translate(0, 14px) scale(0.7);
    }
    62.5% {
      transform: translate(-40px, 10px) scale(0.75);
    }
    75% {
      transform: translate(-58px, 0) scale(0.85);
    }
    87.5% {
      transform: translate(-40px, -10px) scale(0.95);
    }
    100% {
      transform: translate(0, -14px) scale(1);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    &:nth-child(1) {
      transform: translate(-44px, 0);
    }
    &:nth-child(2) {
      transform: translate(0, -14px);
    }
    &:nth-child(3) {
      transform: translate(44px, 0);
    }
  }
  @media (max-width: 480px) {
    width: 22px;
    height: 22px;
    left: -11px;
    top: -11px;
  }
`;

const stunStampCls = css`
  position: absolute;
  left: 50%;
  bottom: 18%;
  z-index: 4;
  font-family: ${PIXEL_FONT};
  font-size: 22px;
  line-height: 1;
  text-align: center;
  color: #ffd34d;
  padding: 8px 12px 7px;
  background: #0f0b1a;
  border: 3px solid #ffd34d;
  box-shadow: 0 0 0 3px #0f0b1a, 5px 5px 0 3px rgba(15, 11, 26, 0.6);
  white-space: nowrap;
  animation: stun-in 0.36s steps(3) 1 both;
  @keyframes stun-in {
    0% {
      transform: translateX(-50%) scale(2.4) rotate(10deg);
      opacity: 0;
    }
    60% {
      transform: translateX(-50%) scale(0.92) rotate(4deg);
      opacity: 1;
    }
    100% {
      transform: translateX(-50%) scale(1) rotate(5deg);
      opacity: 1;
    }
  }
  @media (max-width: 480px) {
    bottom: 10%;
    font-size: 14px;
    padding: 6px 9px 5px;
  }  @media (prefers-reduced-motion: reduce) {
    animation: none;
    transform: translateX(-50%) rotate(5deg);
  }
`;

const stunSubCls = css`
  display: block;
  margin-top: 6px;
  font-size: 7px;
  letter-spacing: 1px;
  color: #ffffff;
`;

const turnFlagFreeCls = css`
  color: #0f0b1a;
  background: #ffd34d;
  border-color: #ffffff;
`;

const aegisBadgeCls = css`
  margin-top: 3px;
  font-family: ${PIXEL_FONT};
  font-size: 8px;
  color: #7dd3fc;
  border: 1px solid #38bdf8;
  background: rgba(14, 116, 144, 0.38);
  padding: 2px 5px;
  letter-spacing: 0.6px;
  align-self: flex-start;
`;

const pouchBarCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
`;

const pouchBtnCls = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 32px;
  padding: 4px 8px;
  border: 2px solid #59c1ff;
  background: rgba(20, 16, 42, 0.92);
  color: #eaf6ff;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  &:hover:not(:disabled) {
    background: rgba(56, 189, 248, 0.22);
    border-color: #93e1ff;
  }
  &:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }
  &:focus-visible {
    outline: 2px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const pouchIconCls = css`
  width: 18px;
  height: 18px;
  image-rendering: pixelated;
`;

const pouchQtyCls = css`
  color: #ffd34d;
  font-family: ${PIXEL_FONT};
  font-size: 9px;
`;

const pouchNoticeCls = css`
  font-size: 12px;
  font-weight: 700;
  color: #7dd3fc;
`;

const choiceEliminatedCls = css`
  opacity: 0.32;
  text-decoration: line-through;
  border-color: rgba(255, 255, 255, 0.22);
`;
