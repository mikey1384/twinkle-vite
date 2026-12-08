import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { vocabRouletteChances } from '~/constants/defaultValues';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts/hooks';
import Roulette, {
  RouletteOutcome,
  RouletteResolveResult,
  RouletteSegment
} from '~/components/Roulette';
import {
  BONUS_CHANCE_WAGER,
  BonusOutcome,
  CoinGlyph,
  NextBattleButton,
  WheelCardHeader
} from './BonusChanceParts';

export interface SpinDefinitions {
  partOfSpeechOrder: string[];
  partOfSpeeches: any;
  battle?: { locked: true; wordId: number; wordLevel?: number };
}

interface SpinData {
  coins?: number;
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
  const onInsertBlackAICardUpdateLog = useChatContext(
    (v) => v.actions.onInsertBlackAICardUpdateLog
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const getVocabRouletteResult = useAppContext(
    (v) => v.requestHelpers.getVocabRouletteResult
  );
  // Someone else took the first spin before this one: no wheel, just say so.
  const [takenMessage, setTakenMessage] = useState<string | null>(null);
  const [takenBattle, setTakenBattle] = useState<SpinDefinitions['battle']>();
  const callbacksRef = useRef({ onAIDefinitionsGenerated, onWordMasterBreak });
  callbacksRef.current = { onAIDefinitionsGenerated, onWordMasterBreak };

  const segments = useMemo<RouletteSegment[]>(
    () => [
      {
        key: 'better_luck',
        label: 'Too Bad',
        weight: vocabRouletteChances.better_luck,
        gradient: ['#334155', '#1e293b'],
        color: '#334155'
      },
      {
        key: 'coins_500',
        label: '500',
        weight: vocabRouletteChances.coins_500,
        gradient: ['#2563eb', '#1d4ed8'],
        color: '#2563eb'
      },
      {
        key: 'coins_1000',
        label: '1,000',
        weight: vocabRouletteChances.coins_1000,
        gradient: ['#e11d48', '#be123c'],
        color: '#e11d48'
      },
      {
        key: 'ai_card',
        label: 'AI CARD',
        legendLabel: 'Black AI Card',
        weight: vocabRouletteChances.ai_card,
        gradient: ['#f5b800', '#d99b00'],
        color: '#f5b800',
        labelColor: '#1b1300'
      }
    ],
    []
  );

  const resolveOutcome = useCallback(async (): Promise<
    RouletteResolveResult<SpinData>
  > => {
    const result = await getVocabRouletteResult({ word });
    if (result?.wordMasterBreak) {
      callbacksRef.current.onWordMasterBreak?.(result.wordMasterBreak);
      return { type: 'cancel' };
    }

    const {
      coins,
      message,
      outcome,
      partOfSpeechOrder,
      partOfSpeeches,
      alreadyExists,
      wordId,
      wordLevel,
      battleLocked
    } = result || {};

    const battle = battleLocked && wordId
      ? { locked: true as const, wordId, wordLevel }
      : undefined;
    // Spun (by anyone): its first spin is used either way.
    callbacksRef.current.onAIDefinitionsGenerated({
      partOfSpeechOrder,
      partOfSpeeches,
      battle
    });

    if (alreadyExists || !outcome) {
      setTakenBattle(battle);
      setTakenMessage(message || 'Someone else has already spun the wheel for this word.');
      return { type: 'cancel' };
    }

    return {
      type: 'outcome',
      outcome: {
        outcomeKey: outcome,
        message,
        data: { coins, battle }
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
        <Roulette<SpinData>
          segments={segments}
          wheelSize={300}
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
            onInsertBlackAICardUpdateLog(
              (error as any)?.message || 'Something went wrong'
            );
          }}
          onSpinComplete={(outcome) => {
            const coins = outcome.data?.coins;
            if (typeof coins === 'number') {
              onSetUserState({
                userId,
                newState: { twinkleCoins: coins }
              });
            }
          }}
        />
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
