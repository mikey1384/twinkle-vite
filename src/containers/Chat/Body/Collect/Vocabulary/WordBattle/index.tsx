import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import ErrorBoundary from '~/components/ErrorBoundary';
import MonsterSprite, { MonsterPose } from '~/components/WordMonster/MonsterSprite';
import { useAppContext, useChatContext } from '~/contexts';
import BattleScreen, { BattleApi, BattleState } from './BattleScreen';
import BattleLogModal from './BattleLogModal';
import ExploringScene, { EncounterFlash, useExplorePhase } from './ExploringScene';
import { resetTimeLabel } from './lines';
import RanAwayCard from './RanAwayCard';
import {
  canSkipWakeGate,
  nextPreparePollDecision,
  nextWakeStage,
  readingMs,
  WAKE_JOLT_MS,
  WakeStage,
  wakeLine
} from './wake';

const PIXEL_FONT = "'Press Start 2P', monospace";

// The monster wakes up while its questions are fetched (Mikey 11-22: "keep
// 'A wild X appears!' out until it actually wakes up"), one line at a time at
// reading pace (Mikey 11-23: "give it more time before they go away and make
// it skippable"). Each line holds for readingMs of its text; a tap on the gate
// or Space/Enter moves to the next line at once, and "Wake it!" jumps straight
// into the battle once it is ready. Until the battle is ready the lines never
// go past one cracked eye (a long wait loops stir and peek). The word's name
// is only shown once it is awake.
function holdMs(stage: WakeStage, word: string) {
  return stage === 'wake' ? WAKE_JOLT_MS : readingMs(wakeLine(stage, word));
}

function useWakeStage({
  ready,
  skip,
  stopped,
  word
}: {
  ready: boolean;
  skip: boolean;
  // A failed load: the lines stop where they are.
  stopped: boolean;
  word: string;
}) {
  const [stage, setStage] = useState<WakeStage>(skip ? 'awake' : 'sleep');
  const stageRef = useRef(stage);
  stageRef.current = stage;
  const readyRef = useRef(ready);
  readyRef.current = ready;
  // When the current line appeared, so a battle becoming ready mid-line
  // keeps that line's remaining time instead of restarting it.
  const shownAt = useRef(Date.now());

  useEffect(() => {
    shownAt.current = Date.now();
  }, [stage]);

  useEffect(() => {
    if (skip) {
      setStage('awake');
      return;
    }
    if (stopped) return;
    const next = nextWakeStage(stage, ready);
    if (!next) return;
    const left = Math.max(0, holdMs(stage, word) - (Date.now() - shownAt.current));
    const timer = window.setTimeout(() => setStage(next), left);
    return () => window.clearTimeout(timer);
  }, [stage, ready, skip, stopped, word]);

  // The member's skip: the next line now, but never past a cracked eye
  // before the battle is ready.
  const advance = useCallback(() => {
    const current = stageRef.current;
    if (!readyRef.current && current === 'peek') return;
    const next = nextWakeStage(current, readyRef.current);
    if (next) setStage(next);
  }, []);

  return { stage, setStage, advance };
}

const POSE_FOR: Record<WakeStage, MonsterPose> = {
  sleep: 'sleep',
  stir: 'stir',
  peek: 'peek',
  yawn: 'yawn',
  wake: 'wake',
  awake: 'idle'
};

export function wordIdOf(wordObj: any) {
  return Number(wordObj?.battle?.wordId || wordObj?.wordId || wordObj?.id) || 0;
}

export function isBattleLocked(wordObj: any) {
  return Boolean(wordObj?.battle?.locked);
}

// The gate in front of an unplayed word's definition (design §1): the word's
// monster blocks the way until the member battles it. The battle opens over
// everything, like the definition sheet it guards,
// and when it ends the definitions it guarded are handed to `onUnlocked`.
export default function WordBattleGate({
  wordObj,
  onUnlocked,
  compact,
  autoStartBattle = false
}: {
  wordObj: any;
  onUnlocked: (unlocked: Record<string, any>) => void;
  compact?: boolean;
  // Set by the word modal's "Next · Battle <word>" after its Bonus Chance
  // spin (Option A, Mikey 12-08): the battle opens as soon as it is ready,
  // with no extra click. Past today's battles it never starts one; the gate
  // shows Capture / Just read it as usual.
  autoStartBattle?: boolean;
}) {
  const loadWordBattle = useAppContext((v) => v.requestHelpers.loadWordBattle);
  const startWordBattle = useAppContext((v) => v.requestHelpers.startWordBattle);
  const answerWordBattle = useAppContext((v) => v.requestHelpers.answerWordBattle);
  const continueWordBattle = useAppContext((v) => v.requestHelpers.continueWordBattle);
  const loadWordBattleAudio = useAppContext((v) => v.requestHelpers.loadWordBattleAudio);
  const captureWordBattle = useAppContext((v) => v.requestHelpers.captureWordBattle);
  const readWordBattle = useAppContext((v) => v.requestHelpers.readWordBattle);
  const onUnlockWordDefinitions = useChatContext((v) => v.actions.onUnlockWordDefinitions);
  const wordId = wordIdOf(wordObj);
  // A form-of word (running) battles its lemma (run), as it collects.
  const typed = String(wordObj?.content || '');
  const word = String(wordObj?.battle?.word || typed);
  const seenForm = typed && typed !== word ? typed : undefined;
  const [state, setState] = useState<BattleState | null>(null);
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [denBusy, setDenBusy] = useState<'capture' | 'read' | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;

  const api: BattleApi = useMemo(
    () => ({
      start: async (id) => {
        try {
          return await startWordBattle(id, seenForm);
        } catch (error: any) {
          // Today's battles ran out since the gate loaded: back to the gate,
          // which now offers Capture or Just read it. (handleError rejects
          // with the server's error code as `message`.)
          if (error?.message === 'daily_limit') {
            setOpen(false);
            setState((prev) => (prev ? { ...prev, battlesLeft: 0 } : prev));
          }
          throw error;
        }
      },
      answer: (args) => answerWordBattle(args),
      continueBattle: (args) => continueWordBattle(args),
      loadAudio: (args) => loadWordBattleAudio(args)
    }),
    [answerWordBattle, continueWordBattle, loadWordBattleAudio, startWordBattle, seenForm]
  );

  useEffect(() => {
    if (!wordId) return;
    let cancelled = false;
    let timer: number | undefined;
    let tries = 0;
    setFailed(false);
    async function load() {
      try {
        const next: BattleState = await loadWordBattle(wordId);
        if (cancelled) return;
        // Already played (another tab, or earlier): straight to the meaning.
        if (next?.unlocked) return handleUnlocked(next.unlocked);
        setState(next);
        // The monster's questions are being written the first time anyone
        // opens this word: check again shortly.
        // An older API answers 'preparing' while it writes the questions.
        const pollDecision = nextPreparePollDecision({
          status: next?.status,
          tries
        });
        if (pollDecision === 'poll') {
          tries += 1;
          timer = window.setTimeout(load, 1500);
        } else if (pollDecision === 'fail') {
          setFailed(true);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    }
    void load();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wordId, reloadKey]);

  // A slow first load shows the exploring scene, then a quick encounter
  // flash into the gate; a fast one goes straight to the gate (Mikey 11-24).
  const explorePhase = useExplorePhase({ loading: !state && !failed, failed: failed && !state });
  const exploring = !state && (failed || explorePhase === 'explore');

  function handleUnlocked(unlocked: Record<string, any>) {
    onUnlockWordDefinitions(unlocked);
    onUnlockedRef.current(unlocked);
  }

  const level = Math.max(1, Math.min(5, Number(state?.wordLevel || wordObj?.wordLevel || wordObj?.battle?.wordLevel) || 3));
  const ready = !!state && (state.status === 'ready' || state.status === 'active');
  const unavailable = state?.status === 'unavailable' || state?.status === 'off';
  // A battle already under way skips the wake-up: it is awake and waiting.
  const active = state?.status === 'active';
  // Already awake when the gate first loads (its battle was written before):
  // no sleep-to-wake lines, straight to "A wild X appears!" (Mikey 11-23).
  // The wake-up plays only while the battle is really still being written.
  const awakeAtOpen = useRef<boolean | null>(null);
  if (state && awakeAtOpen.current === null) awakeAtOpen.current = ready;
  const { stage, setStage, advance } = useWakeStage({
    ready,
    skip: active || awakeAtOpen.current === true,
    // Nothing advances before the first state arrives, or when failed/unavailable.
    stopped: failed || unavailable || !state,
    word
  });
  const awake = stage === 'wake' || stage === 'awake';
  const asleep = stage === 'sleep' || stage === 'stir';
  // Monster Den (Mikey 11-23): past the day's battles the gate never starts
  // one; it offers Capture (locked, battle later with full loot) or Just read
  // it (the meaning now, no loot ever). Capture is offered on every gate.
  const pastLimit = state?.status === 'ready' && state.battlesLeft === 0;
  const captured = state?.captured === true;
  const canCapture = state?.status === 'ready' && state.captured === false;
  const skippable = canSkipWakeGate({
    hasState: Boolean(state),
    ready,
    stage,
    failed,
    unavailable,
    pastLimit
  });
  const gateRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // The gate stops being focusable once the monster is awake: a focused gate
  // hands its focus to the battle button.
  useEffect(() => {
    if (!skippable && document.activeElement === gateRef.current) {
      buttonRef.current?.focus();
    }
  }, [skippable]);

  async function handleCapture() {
    if (denBusy) return;
    setDenBusy('capture');
    try {
      const next: BattleState = await captureWordBattle(wordId);
      if (next?.status) setState(next);
    } catch (error) {
      console.error(error);
    } finally {
      setDenBusy(null);
    }
  }

  async function handleRead() {
    if (denBusy) return;
    setDenBusy('read');
    try {
      const next: BattleState = await readWordBattle(wordId);
      if (next?.unlocked) return handleUnlocked(next.unlocked);
      if (next?.status) setState(next);
    } catch (error) {
      console.error(error);
    } finally {
      setDenBusy(null);
    }
  }

  function openBattle() {
    // Ready while still waking: skip the rest of it.
    setStage('awake');
    setOpen(true);
  }

  // Once per request: closing the battle never reopens it by itself.
  const autoStartedRef = useRef(false);
  useEffect(() => {
    if (!autoStartBattle) {
      autoStartedRef.current = false;
      return;
    }
    if (autoStartedRef.current || open || !ready || pastLimit) return;
    autoStartedRef.current = true;
    openBattle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartBattle, ready, pastLimit, open]);

  return (
    <ErrorBoundary componentPath="Chat/Body/Collect/Vocabulary/WordBattle">
      {exploring ? (
        <ExploringScene
          word={word}
          failed={failed}
          onRetry={() => {
            setFailed(false);
            setReloadKey((key) => key + 1);
          }}
          compact={compact}
        />
      ) : (
      <div
        // the tour moves on only to a monster that can be battled
        data-welcome-tour={!state || failed || unavailable || pastLimit ? undefined : 'word-monster'}
        // and lights the monster with its button
        data-welcome-tour-frame=""
        className={cx(gateCls, skippable && gateSkippableCls)}
        // Hidden (space kept) until the first state says asleep or awake, so
        // an awake monster never flashes its sleeping frame first.
        style={{
          ...(compact ? { padding: '1rem' } : null),
          ...(!state && !failed ? { visibility: 'hidden' as const } : null),
          ...(explorePhase === 'encounter' ? { position: 'relative' as const, overflow: 'hidden' as const } : null)
        }}
        ref={gateRef}
        tabIndex={skippable ? 0 : undefined}
        role={skippable ? 'button' : undefined}
        aria-label={skippable ? 'Skip to the next line' : undefined}
        onClick={skippable ? advance : undefined}
        onKeyDown={
          skippable
            ? (event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === ' ' || event.key === 'Enter') {
                  event.preventDefault();
                  advance();
                }
              }
            : undefined
        }
      >
        <div className={cx(gateMonsterCls, awake && !unavailable && !failed && gateMonsterAwakeCls)}>
          <MonsterSprite
            word={word}
            level={level}
            scale={2}
            pose={unavailable || failed ? 'sleep' : POSE_FOR[stage]}
            label={
              unavailable
                ? 'No battle available'
                : awake && !failed
                  ? undefined
                  : 'A sleeping word monster'
            }
          />
          {asleep && !unavailable && !failed && (
            <div className={cx(zzzCls, stage === 'stir' && zzzPopCls)} aria-hidden="true">
              <span>z</span>
              <span>z</span>
              <span>z</span>
            </div>
          )}
        </div>
        <div className={gateTextCls} aria-live="polite">
          <div className={gateTitleCls}>
            {!state && !failed
              ? '\u00a0'
              : unavailable
                ? 'No battle right now'
                : failed
                  ? wakeLine('sleep', word)
                  : active
                    ? `${word.toUpperCase()} is waiting!`
                    : pastLimit
                      ? "Today's battles are used up!"
                      : wakeLine(stage, word)}
          </div>
          <div className={gateSubCls}>
            {unavailable
              ? 'No battle available for this word right now.'
              : failed
                ? 'It is fast asleep right now. Try again soon.'
                : pastLimit
                  ? captured
                    ? `${word.toUpperCase()} waits in your Den. Battles are back at ${resetTimeLabel(state?.resetAt)}.`
                    : 'Capture it to battle later for loot, or read it now and skip battle loot. You keep any discovery or collection credit.'
                  : captured && awake
                    ? 'Captured! It waits in your Den, or beat it now to see what it means.'
                    : awake
                      ? 'Beat it to see what it means. Two questions, two hearts.'
                      : 'Something is sleeping here...'}
          </div>
          {unavailable ? null : failed ? (
            <div className={gateActionsCls}>
              <button
                ref={buttonRef}
                type="button"
                className={gateSecondaryButtonCls}
                onClick={(event) => {
                  event.stopPropagation();
                  setFailed(false);
                  setReloadKey((key) => key + 1);
                }}
              >
                Try again
              </button>
            </div>
          ) : pastLimit ? (
            <div className={gateActionsCls}>
              {canCapture && (
                <button
                  type="button"
                  className={gateButtonCls}
                  disabled={!!denBusy}
                  onClick={(event) => {
                    event.stopPropagation();
                    void handleCapture();
                  }}
                >
                  Capture ▶
                </button>
              )}
              <button
                type="button"
                className={gateSecondaryButtonCls}
                disabled={!!denBusy}
                onClick={(event) => {
                  event.stopPropagation();
                  void handleRead();
                }}
              >
                Just read it
              </button>
            </div>
          ) : (
          <div className={gateActionsCls}>
            <button
              ref={buttonRef}
              data-welcome-tour="word-battle-button"
              type="button"
              className={gateButtonCls}
              disabled={!ready}
              onClick={(event) => {
                event.stopPropagation();
                openBattle();
              }}
            >
              {active ? 'Back to battle ▶' : awake ? 'Battle! ▶' : ready ? 'Wake it! ▶' : 'Shh...'}
            </button>
            {(canCapture || captured) && !active && (
              <button
                type="button"
                className={gateSecondaryButtonCls}
                disabled={captured || !!denBusy}
                onClick={(event) => {
                  event.stopPropagation();
                  void handleCapture();
                }}
              >
                {captured ? 'In your Den ✓' : 'Capture'}
              </button>
            )}
            {skippable && (
              <span className={skipHintCls} aria-hidden="true">
                <span className={skipArrowCls}>▼</span> tap to skip
              </span>
            )}
          </div>
          )}
        </div>
        {explorePhase === 'encounter' && <EncounterFlash />}
      </div>
      )}
      {open && state && (
        <Modal
          modalKey="WordBattle"
          isOpen
          size="md"
          hasHeader={false}
          bodyPadding={0}
          closeOnBackdropClick={false}
          showCloseButton={false}
          xpActivity
          onClose={() => setOpen(false)}
          aria-label={`Battle ${word}`}
        >
          <BattleScreen
            initial={state}
            api={api}
            onClose={() => setOpen(false)}
            onFinished={(finished) => {
              setOpen(false);
              if (finished.unlocked) handleUnlocked(finished.unlocked);
            }}
          />
        </Modal>
      )}
    </ErrorBoundary>
  );
}

// "Collection pride": the monster stays on the word after its battle, beaten
// (with a crown of stars) or the one that ran away, which can be re-hunted a
// day later (RanAwayCard; the parent hides the definitions while hunting).
export function BattleTrophy({
  wordObj,
  onHuntingChange,
  onUnlocked
}: {
  wordObj: any;
  onHuntingChange?: (hunting: boolean) => void;
  onUnlocked?: (unlocked: Record<string, any>) => void;
}) {
  const [logOpen, setLogOpen] = useState(false);
  const status = wordObj?.battle?.status;
  if (status !== 'won' && status !== 'lost') return null;
  const wordId = wordIdOf(wordObj);
  const word = String(wordObj?.battle?.word || wordObj?.content || '');
  const level = Math.max(1, Math.min(5, Number(wordObj?.battle?.wordLevel || wordObj?.wordLevel) || 3));
  if (status === 'lost') {
    return (
      <div className={ranAwayWrapCls} data-trophy="lost">
        <RanAwayCard
          wordId={wordId}
          word={word}
          level={level}
          onHuntingChange={onHuntingChange}
          onUnlocked={onUnlocked}
        />
        <DiscovererMeta discoverer={wordObj?.discoverer} align="left" />
      </div>
    );
  }
  return (
    <>
      <div className={trophyCls} data-trophy="won">
        <span className={trophyTileCls}>
          <MonsterSprite word={word} level={level} scale={1} still />
        </span>
        <span className={trophyBodyCls}>
          <span className={trophyLabelCls}>DEFEATED</span>
          <span className={trophyStarsCls} aria-label={`${level} stars`}>
            {'★'.repeat(level)}
          </span>
        </span>
        <span className={trophyAsideCls}>
          <DiscovererMeta discoverer={wordObj?.discoverer} />
          {wordId > 0 && (
            <button
              type="button"
              className={trophyReviewCls}
              onClick={() => setLogOpen(true)}
            >
              Review battle
            </button>
          )}
        </span>
      </div>
      {logOpen && wordId > 0 && (
        <BattleLogModal
          isOpen
          wordId={wordId}
          word={word}
          wordLevel={level}
          onClose={() => setLogOpen(false)}
        />
      )}
    </>
  );
}

// "Discovered by <username>" and the date, on a beaten or escaped word.
export function DiscovererMeta({
  discoverer,
  align = 'right'
}: {
  discoverer?: { username?: string; timeStamp?: number | null } | null;
  align?: 'left' | 'right';
}) {
  if (!discoverer?.username) return null;
  const date =
    discoverer.timeStamp && Number(discoverer.timeStamp) > 0
      ? new Date(Number(discoverer.timeStamp) * 1000).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric'
        })
      : null;
  return (
    <span
      className={discovererCls}
      style={{ textAlign: align, alignItems: align === 'right' ? 'flex-end' : 'flex-start' }}
      data-discoverer=""
    >
      <span>
        Discovered by <b>{discoverer.username}</b>
      </span>
      {date && <span className={discovererDateCls}>{date}</span>}
    </span>
  );
}

function escapeRegExp(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The example with each use of the word (and its inflections: -s, -ed, ...)
// marked.
export function highlightWord(example: string, word?: string): React.ReactNode[] {
  const target = String(word || '').trim();
  if (!target) return [example];
  const pattern = new RegExp(`(${escapeRegExp(target)}[\\w'’]*)`, 'gi');
  return example.split(pattern).map((part, index) =>
    index % 2 === 1 ? <mark key={index}>{part}</mark> : part
  );
}

export function BattleExamples({
  examples,
  word
}: {
  examples?: string[];
  word?: string;
}) {
  if (!examples?.length) return null;
  return (
    <div className={examplesCls} data-in-the-wild="">
      <div className={examplesTitleCls}>
        <span aria-hidden="true">★</span> In the wild
      </div>
      <ul>
        {examples.map((example, i) => (
          <li key={i}>{highlightWord(example, word)}</li>
        ))}
      </ul>
    </div>
  );
}

const gateCls = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 1.4rem;
  padding: 1.4rem;
  background: #0f0b1a;
  border: 3px solid #1a1426;
  box-shadow: inset 0 0 0 3px #2c2442;
  color: #ffffff;
  @media (max-width: 480px) {
    flex-direction: column;
    text-align: center;
    gap: 0.8rem;
  }
`;

const gateSkippableCls = css`
  cursor: pointer;
  &:focus-visible {
    outline: 3px solid #ffd34d;
    outline-offset: 2px;
  }
`;

const gateActionsCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1.2rem;
  @media (max-width: 480px) {
    justify-content: center;
  }
`;

// The Dragon Quest "more text" arrow.
const skipHintCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  color: #a99fc4;
  white-space: nowrap;
`;

const skipArrowCls = css`
  display: inline-block;
  color: #ffffff;
  animation: gate-skip-arrow 0.8s steps(2) infinite;
  @keyframes gate-skip-arrow {
    50% {
      transform: translateY(3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const gateMonsterCls = css`
  position: relative;
  flex-shrink: 0;
`;

const gateMonsterAwakeCls = css`
  animation: gate-bob 1.2s steps(2) infinite;
  @keyframes gate-bob {
    50% {
      transform: translateY(-3px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

// "z z z" drifting up from the sleeping monster; a stir pops them.
const zzzCls = css`
  position: absolute;
  top: 6px;
  right: -6px;
  width: 44px;
  height: 64px;
  pointer-events: none;
  font-family: ${PIXEL_FONT};
  color: #cfe3ff;
  span {
    position: absolute;
    left: 0;
    bottom: 0;
    opacity: 0;
    animation: gate-zzz 2.4s steps(6) infinite;
  }
  span:nth-of-type(1) {
    font-size: 9px;
  }
  span:nth-of-type(2) {
    font-size: 12px;
    animation-delay: -1.6s;
  }
  span:nth-of-type(3) {
    font-size: 15px;
    animation-delay: -0.8s;
  }
  @keyframes gate-zzz {
    0% {
      opacity: 0;
      transform: translate(0, 0);
    }
    20% {
      opacity: 1;
    }
    100% {
      opacity: 0;
      transform: translate(18px, -44px);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    span {
      animation: none;
      opacity: 1;
    }
    span:nth-of-type(1) {
      transform: translate(2px, -6px);
    }
    span:nth-of-type(2) {
      transform: translate(10px, -22px);
    }
    span:nth-of-type(3) {
      transform: translate(20px, -40px);
    }
  }
`;

const zzzPopCls = css`
  span {
    animation: gate-zzz-pop 0.6s steps(4) 1 forwards;
    animation-delay: 0s;
  }
  span:nth-of-type(2) {
    animation-delay: 0.05s;
  }
  span:nth-of-type(3) {
    animation-delay: 0.1s;
  }
  @keyframes gate-zzz-pop {
    0% {
      opacity: 1;
      transform: translate(8px, -20px) scale(1);
    }
    60% {
      opacity: 1;
      transform: translate(14px, -30px) scale(1.6);
    }
    100% {
      opacity: 0;
      transform: translate(16px, -34px) scale(0.4);
    }
  }
`;

const gateTextCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  min-width: 0;
  @media (max-width: 480px) {
    align-items: center;
  }
`;

const gateTitleCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 13px;
  line-height: 1.6;
  overflow-wrap: anywhere;
`;

const gateSubCls = css`
  font-size: 1.4rem;
  color: #d8d0ea;
`;

const gateButtonCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 12px;
  padding: 12px 16px;
  color: #3b2200;
  background: #ffd34d;
  border: 3px solid #ffffff;
  box-shadow: 0 4px 0 #b88a00;
  cursor: pointer;
  &:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #b88a00;
  }
  &:disabled {
    opacity: 0.6;
    cursor: default;
  }
`;

// The quieter choice next to the gold one: same pixel shape, dark fill.
const gateSecondaryButtonCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 11px;
  padding: 11px 14px;
  color: #ffffff;
  background: #2c2442;
  border: 3px solid #a99fc4;
  box-shadow: 0 4px 0 #120d1f;
  cursor: pointer;
  &:active:not(:disabled) {
    transform: translateY(3px);
    box-shadow: 0 1px 0 #120d1f;
  }
  &:disabled {
    opacity: 0.75;
    cursor: default;
  }
`;

const trophyCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  padding: 1rem 1.4rem 1rem 1rem;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 12px;
  box-shadow: inset 0 1px 0 #ffffff;
  min-width: 0;
  @media (max-width: 480px) {
    flex-wrap: wrap;
  }
`;

const trophyTileCls = css`
  flex: none;
  width: 4.6rem;
  height: 4.6rem;
  border-radius: 9px;
  background: #eef2f7;
  border: 1px solid #e2e8f0;
  display: grid;
  place-items: center;
  overflow: hidden;
  canvas {
    max-width: 3.8rem !important;
    max-height: 3.8rem !important;
    image-rendering: pixelated;
  }
`;

const trophyBodyCls = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.4rem;
`;

const trophyAsideCls = css`
  margin-left: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.6rem;
  @media (max-width: 480px) {
    margin-left: 5.8rem;
    width: 100%;
    align-items: flex-start;
    margin-top: -0.4rem;
    [data-discoverer] {
      align-items: flex-start !important;
      text-align: left !important;
    }
  }
`;

const ranAwayWrapCls = css`
  display: grid;
  gap: 0.6rem;
`;

const discovererCls = css`
  display: flex;
  flex-direction: column;
  font-size: 1.2rem;
  line-height: 1.45;
  color: #64748b;
  b {
    color: #334155;
    font-weight: 700;
  }
`;

const discovererDateCls = css`
  font-size: 1.2rem;
`;

const trophyReviewCls = css`
  min-height: 3.2rem;
  padding: 0 1rem;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #ffffff;
  color: #334155;
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 2px 0 #e2e8f0;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #f8fafc;
    }
  }
  &:focus-visible {
    outline: 3px solid #1a1426;
    outline-offset: 2px;
  }
`;

const trophyLabelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  letter-spacing: 0.04em;
  line-height: 1.5;
  color: #0f172a;
`;

const trophyStarsCls = css`
  font-size: 1.4rem;
  color: #f5b800;
  letter-spacing: 2px;
  line-height: 1;
`;

const examplesCls = css`
  background: #fffbf0;
  border: 1px solid #f3dfb3;
  border-radius: 14px;
  padding: 1.4rem 1.6rem 0.6rem;
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    font-size: 1.45rem;
    line-height: 1.6;
    color: #334155;
    padding: 0.9rem 0;
    border-top: 1px solid #f5e8c8;
  }
  li:first-child {
    border-top: 0;
  }
  mark {
    background: none;
    color: #0f172a;
    font-weight: 700;
    box-shadow: inset 0 -0.6rem 0 #ffe7a3;
  }
`;

const examplesTitleCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.1rem;
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: #7c5a10;
  margin-bottom: 0.4rem;
  span {
    color: #f5b800;
    font-size: 1.3rem;
  }
`;
