import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import MonsterSprite from '~/components/WordMonster/MonsterSprite';
import { useAppContext, useChatContext } from '~/contexts';
import BattleScreen, { BattleApi, BattleState, RehuntEscape } from './BattleScreen';
import BattleLogModal from './BattleLogModal';
import { backInLabel, resetTimeLabel } from './lines';

const PIXEL_FONT = "'Press Start 2P', monospace";

// The RAN AWAY card on a word whose battle was lost (Mikey 11-23: the ones
// that ran away matter most for review). A full day after the escape it
// offers a re-hunt: a real battle with full loot on a catch, once per word.
// Before then it says when ("Re-hunt in 5h", worked out once per render, no
// ticking timer). Once it is back (and while the re-hunt is open) the parent
// hides the definitions (onHuntingChange): the battle tests what the member
// kept, so the meaning isn't sitting next to the button. Peeking stays the
// member's choice ("Peek at the meaning").
export default function RanAwayCard({
  wordId,
  word,
  level,
  onHuntingChange,
  onUnlocked
}: {
  wordId: number;
  word: string;
  level: number;
  onHuntingChange?: (hunting: boolean) => void;
  onUnlocked?: (unlocked: Record<string, any>) => void;
}) {
  const loadWordBattle = useAppContext((v) => v.requestHelpers.loadWordBattle);
  const startWordRehunt = useAppContext((v) => v.requestHelpers.startWordRehunt);
  const answerWordBattle = useAppContext((v) => v.requestHelpers.answerWordBattle);
  const continueWordBattle = useAppContext((v) => v.requestHelpers.continueWordBattle);
  const loadWordBattleAudio = useAppContext((v) => v.requestHelpers.loadWordBattleAudio);
  const onUnlockWordDefinitions = useChatContext((v) => v.actions.onUnlockWordDefinitions);
  const [escape, setEscape] = useState<RehuntEscape | null>(null);
  const [caught, setCaught] = useState(false);
  const [open, setOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [peeked, setPeeked] = useState(false);

  const reloadEscapeState = useMemo(
    () => async () => {
      if (!wordId) return;
      try {
        const state: BattleState = await loadWordBattle(wordId);
        if (state?.status === 'won') setCaught(true);
        setEscape(state?.escape || null);
      } catch (error) {
        console.error(error);
      }
    },
    [loadWordBattle, wordId]
  );

  useEffect(() => {
    if (!wordId) return;
    let cancelled = false;
    (async () => {
      try {
        const state: BattleState = await loadWordBattle(wordId);
        if (cancelled) return;
        if (state?.status === 'won') setCaught(true);
        setEscape(state?.escape || null);
      } catch (error) {
        console.error(error);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadWordBattle, wordId]);

  const pastLimit = !!escape && !escape.active && escape.ready && escape.battlesLeft === 0;
  const huntOpen = !caught && !!escape && (escape.active || escape.ready);
  const pastLimitRef = useRef(pastLimit);
  pastLimitRef.current = pastLimit;
  const concealed = open || (huntOpen && !peeked);
  useEffect(() => {
    onHuntingChange?.(concealed);
    // A catch turns this card into the DEFEATED trophy (unmounting it) in
    // the same render that closes the battle: the definitions come back.
    return () => {
      if (concealed) onHuntingChange?.(false);
    };
  }, [onHuntingChange, concealed]);

  const api: BattleApi = useMemo(
    () => ({
      start: async (id) => {
        try {
          return await startWordRehunt(id, pastLimitRef.current);
        } catch (error: any) {
          // The full-pay battles ran out since the card loaded: it says so.
          if (error?.message === 'daily_limit') {
            setOpen(false);
            setEscape((prev) => (prev ? { ...prev, battlesLeft: 0 } : prev));
          }
          throw error;
        }
      },
      answer: (args) => answerWordBattle({ ...args, rehunt: true }),
      continueBattle: (args) => continueWordBattle({ ...args, rehunt: true }),
      loadAudio: (args) => loadWordBattleAudio({ ...args, rehunt: true })
    }),
    [answerWordBattle, continueWordBattle, loadWordBattleAudio, startWordRehunt]
  );

  function handleFinished(finished: BattleState) {
    setOpen(false);
    if (finished.status === 'won') {
      setCaught(true);
      setEscape(null);
    } else if (finished.status === 'lost' && finished.rehuntReadyAt) {
      const readyNow = Date.now() >= finished.rehuntReadyAt;
      setEscape((prev) =>
        prev
          ? {
              ...prev,
              active: false,
              ready: readyNow,
              readyAt: finished.rehuntReadyAt!
            }
          : prev
      );
    }
    if (finished.unlocked) {
      onUnlockWordDefinitions(finished.unlocked);
      onUnlocked?.(finished.unlocked);
    }
  }

  let action: React.ReactNode = null;
  if (!caught && escape) {
    if (huntOpen) {
      action = (
        <span className={huntRowCls}>
          <button type="button" className={huntButtonCls} onClick={() => setOpen(true)}>
            {escape.active ? 'Back to the hunt ▶' : 'Re-hunt ▶'}
          </button>
          {!peeked && !escape.active && (
            <button type="button" className={peekCls} onClick={() => setPeeked(true)}>
              Peek at the meaning
            </button>
          )}
          {pastLimit && (
            <span className={payNoteCls}>
              Half XP and Coins now, full pay after {resetTimeLabel(escape.resetAt)}.
            </span>
          )}
        </span>
      );
    } else {
      action = <span className={waitCls}>Re-hunt in {backInLabel(escape.readyAt)}</span>;
    }
  }

  return (
    <>
      <div className={cardCls} data-testid="ran-away-card">
        <MonsterSprite word={word} level={level} scale={1} />
        <span className={bodyCls}>
          <span className={titleRowCls}>
            <span className={labelCls} style={{ color: caught ? '#2f8f4e' : '#8a6d2f' }}>
              {caught ? 'CAUGHT' : 'RAN AWAY'}
            </span>
            <span className={starsCls}>{'★'.repeat(level)}</span>
          </span>
          {action}
          {!escape?.active && (
            <button
              type="button"
              className={reviewBtnCls}
              data-testid="ran-away-review-btn"
              onClick={() => setLogOpen(true)}
            >
              Review battle
            </button>
          )}
        </span>
      </div>
      {logOpen && (
        <BattleLogModal
          isOpen
          wordId={wordId}
          word={word}
          wordLevel={level}
          onClose={() => setLogOpen(false)}
          onCooldownWaived={() => void reloadEscapeState()}
        />
      )}
      {open && (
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
          aria-label={`Re-hunt ${word}`}
        >
          <BattleScreen
            initial={{ status: 'ready', wordId, word, wordLevel: level }}
            api={api}
            rehunt
            onClose={() => setOpen(false)}
            onFinished={handleFinished}
          />
        </Modal>
      )}
    </>
  );
}

// Sprite on the left; the label over the re-hunt line, so the card stays
// narrow (clear of the Edit button beside it).
const cardCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.2rem 0.8rem 0.2rem 0.2rem;
  margin-bottom: 0.8rem;
  border: 2px solid #1a1426;
  background: #fffdf5;
  max-width: 100%;
`;

const bodyCls = css`
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.5rem;
  min-width: 0;
  max-width: 22rem;
  padding: 0.4rem 0;
`;

const titleRowCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
`;

const labelCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
`;

const starsCls = css`
  font-size: 1.2rem;
  color: #d18b00;
  letter-spacing: 1px;
`;

const huntButtonCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 10px;
  padding: 8px 10px;
  color: #3b2200;
  background: #ffd34d;
  border: 2px solid #1a1426;
  box-shadow: 0 3px 0 #b88a00;
  cursor: pointer;
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #b88a00;
  }
  &:focus-visible {
    outline: 3px solid #1a1426;
    outline-offset: 2px;
  }
`;

const huntRowCls = css`
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem 0.8rem;
`;

const peekCls = css`
  padding: 0;
  border: 0;
  background: none;
  font-size: 1.2rem;
  color: #6f6590;
  text-decoration: underline;
  cursor: pointer;
`;

const waitCls = css`
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  line-height: 1.6;
  color: #6f6590;
`;

const payNoteCls = css`
  flex-basis: 100%;
  margin-bottom: 4px;
  font-size: 1.2rem;
  line-height: 1.4;
  color: #6f6590;
`;

const reviewBtnCls = css`
  min-height: 38px;
  padding: 8px 12px;
  border: 2px solid #2c2442;
  background: #f4effc;
  color: #1a1426;
  font-family: ${PIXEL_FONT};
  font-size: 9px;
  cursor: pointer;
  &:hover {
    background: #ffd34d;
  }
  &:focus-visible {
    outline: 3px solid #1a1426;
    outline-offset: 2px;
  }
`;
