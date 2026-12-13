import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts/hooks';
import Roulette, {
  RouletteOutcome,
  RouletteResolveResult,
  RouletteSegment
} from '~/components/Roulette';
import {
  CANONICAL_VOCAB_ROULETTE_ODDS,
  buildBonusWheelSegments,
  describeBonusSpinError,
  type MaterialGrant,
  type VocabRouletteOdds
} from '~/helpers/vocabRouletteOdds';
import {
  BONUS_CHANCE_WAGER,
  BonusOutcome,
  CoinGlyph,
  NextBattleButton,
  WheelCardHeader
} from './BonusChanceParts';
import BonusOddsPanel from './BonusOddsPanel';
import {
  describeWordMasterBreak,
  settleBonusSpin
} from '~/helpers/bonusSpinSettlement';
import { applyCanonicalCoinsAndReconcile } from '~/helpers/canonicalUserCoins';
import { requestSatchelReload } from '~/helpers/satchelSnapshot';

export interface SpinDefinitions {
  partOfSpeechOrder: string[];
  partOfSpeeches: any;
  battle?: { locked: true; wordId: number; wordLevel?: number };
}

export interface SpinData {
  coins?: number;
  materialGrant?: MaterialGrant | null;
  battle?: SpinDefinitions['battle'];
}

function BonusRoulette({
  word,
  firstDiscoverer = false,
  battleWord,
  battleLevel = 3,
  onAIDefinitionsGenerated,
  onWordMasterBreak,
  onContinueToBattle
}: {
  word: string;
  firstDiscoverer?: boolean;
  // The word's monster (a form-of word battles its lemma) for the Next button.
  battleWord?: string;
  battleLevel?: number;
  onAIDefinitionsGenerated: (data: SpinDefinitions) => void;
  onWordMasterBreak?: (status: any) => void;
  // Given on a word the member still has to battle: after the spin, "Next ·
  // Battle <word>" calls it and the battle starts at once (Option A).
  onContinueToBattle?: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const getVocabRouletteResult = useAppContext(
    (v) => v.requestHelpers.getVocabRouletteResult
  );
  const getVocabRouletteOdds = useAppContext(
    (v) => v.requestHelpers.getVocabRouletteOdds
  );
  const loadCoins = useAppContext((v) => v.requestHelpers.loadCoins);
  // The viewer on screen right now; a spin settles only for the viewer who
  // pressed Spin, and only while that viewer is still shown.
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  // Honest fixed odds from the API; the canonical v2 table while it loads.
  const [odds, setOdds] = useState<VocabRouletteOdds>(
    CANONICAL_VOCAB_ROULETTE_ODDS
  );
  // Someone else took the first spin before this one: no wheel, just say so.
  const [takenMessage, setTakenMessage] = useState<string | null>(null);
  const [takenBattle, setTakenBattle] = useState<SpinDefinitions['battle']>();
  // A refused spin (426 refresh, 409 coins / in-progress, 503): the wheel
  // stays unspun and this line explains why.
  const [spinError, setSpinError] = useState<string | null>(null);
  const callbacksRef = useRef({ onAIDefinitionsGenerated, onWordMasterBreak });
  callbacksRef.current = { onAIDefinitionsGenerated, onWordMasterBreak };

  useEffect(() => {
    let cancelled = false;
    getVocabRouletteOdds?.()
      .then((next: VocabRouletteOdds) => {
        if (!cancelled && next) setOdds(next);
      })
      .catch(() => {
        // the canonical table stays up
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const segments = useMemo<RouletteSegment[]>(
    () => buildBonusWheelSegments(odds),
    [odds]
  );

  const resolveOutcome = useCallback(async (): Promise<
    RouletteResolveResult<SpinData>
  > => {
    setSpinError(null);
    const settlement = await settleBonusSpin({
      word,
      viewerId: userIdRef.current,
      // (a credential switched in flight is rejected by the request helper
      // itself, even after an early close)
      getCurrentViewerId: () => userIdRef.current,
      getVocabRouletteResult,
      // The confirmed absolute post-spin wallet, written on HTTP receipt
      // (not when the wheel lands), so closing early never loses it.
      applyCoins: ({ userId: spinnerId, coins }) =>
        onSetUserState({ userId: spinnerId, newState: { twinkleCoins: coins } }),
      // An ambiguous answer: reload the canonical wallet and Satchel.
      reloadBalances: (spinnerId) => {
        void applyCanonicalCoinsAndReconcile({
          loadCoins,
          onSetUserState,
          userId: spinnerId
        });
        requestSatchelReload();
      }
    });
    if (settlement.type === 'account_changed') return { type: 'cancel' };
    if (settlement.type === 'break') {
      if (callbacksRef.current.onWordMasterBreak) {
        callbacksRef.current.onWordMasterBreak(settlement.status);
      } else {
        // No break flow on this entry point (Wordle's word popup): say why
        // the wheel stayed put instead of resetting silently.
        setSpinError(describeWordMasterBreak(settlement.status));
      }
      return { type: 'cancel' };
    }

    const {
      coins,
      message,
      outcome,
      materialGrant,
      partOfSpeechOrder,
      partOfSpeeches,
      wordId,
      wordLevel,
      battleLocked
    } = settlement.result;

    const battle = battleLocked && wordId
      ? { locked: true as const, wordId, wordLevel }
      : undefined;
    // Spun (by anyone): its first spin is used either way.
    callbacksRef.current.onAIDefinitionsGenerated({
      partOfSpeechOrder: partOfSpeechOrder || [],
      partOfSpeeches,
      battle
    });

    if (settlement.type === 'taken' || !outcome) {
      setTakenBattle(battle);
      setTakenMessage(message || 'Someone else has already spun the wheel for this word.');
      return { type: 'cancel' };
    }

    return {
      type: 'outcome',
      outcome: {
        outcomeKey: outcome,
        message,
        data: { coins, materialGrant: materialGrant || null, battle }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [word]);

  const renderOutcome = useCallback(
    (outcome: RouletteOutcome<SpinData>) => <BonusOutcome outcome={outcome} />,
    []
  );

  const postSpinAction = useCallback(
    (outcome: RouletteOutcome<SpinData>) =>
      onContinueToBattle && outcome.data?.battle ? (
        <NextBattleButton
          word={battleWord || word}
          level={outcome.data.battle.wordLevel || battleLevel}
          onClick={onContinueToBattle}
        />
      ) : null,
    [battleLevel, battleWord, onContinueToBattle, word]
  );

  const notEnoughCoins = twinkleCoins < BONUS_CHANCE_WAGER;

  return (
    <div className={wheelCardCls} data-bonus-roulette="">
      <WheelCardHeader firstDiscoverer={firstDiscoverer} />
      {takenMessage ? (
        <div className={takenCls}>
          <div className={takenTextCls}>{takenMessage}</div>
          {onContinueToBattle && takenBattle && (
            <NextBattleButton
              word={battleWord || word}
              level={takenBattle.wordLevel || battleLevel}
              onClick={onContinueToBattle}
            />
          )}
        </div>
      ) : (
        <>
          <Roulette<SpinData>
            segments={segments}
            wheelSize={300}
            legend={<BonusOddsPanel odds={odds} />}
            spinButtonDisabled={notEnoughCoins}
            spinButtonLabel="Spin the Wheel"
            spinButtonDisabledLabel={
              <>
                <CoinGlyph size={16} /> Need 500 coins
              </>
            }
            onResolveOutcome={resolveOutcome}
            renderOutcome={renderOutcome}
            postSpinAction={postSpinAction}
            onError={(error) => {
              const message = describeBonusSpinError(error, odds.wager);
              if ((error as { code?: string })?.code === 'word_not_eligible') {
                // A stale wheel can be closed by the server without a wager.
                setTakenMessage(message);
                onAIDefinitionsGenerated({ partOfSpeechOrder: [], partOfSpeeches: {} });
                return;
              }
              setSpinError(message);
            }}
          />
          {spinError && (
            <div className={errorCls} role="alert" data-bonus-error="">
              {spinError}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default memo(BonusRoulette);

const wheelCardCls = css`
  width: 100%;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  border-radius: 16px;
  padding: 1.8rem;
  display: grid;
  gap: 1.6rem;
  justify-items: center;
  @media (max-width: 767px) {
    padding: 1.4rem;
  }
`;

const takenCls = css`
  width: 100%;
  display: grid;
  gap: 1.2rem;
`;

const takenTextCls = css`
  padding: 1.4rem 1.6rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-size: 1.4rem;
  font-weight: 600;
  color: #334155;
  text-align: center;
`;

const errorCls = css`
  width: 100%;
  box-sizing: border-box;
  padding: 1rem 1.4rem;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #991b1b;
  font-size: 1.3rem;
  font-weight: 600;
  text-align: center;
`;
