import React, { useState } from 'react';
import BonusRoulette from './BonusRoulette';
import { useKeyContext } from '~/contexts/hooks';
import {
  BONUS_CHANCE_WAGER,
  BonusChanceCard,
  BonusChanceDock
} from './BonusChanceParts';

// A word's Bonus Chance: the warm-gold card (a word still to be battled, or
// one with no definitions yet) or the docked bar under an unlocked word's
// definitions; either opens the roulette in place.
export default function EmptyDictionary({
  word,
  alreadySpun = false,
  variant = 'card',
  firstDiscoverer = false,
  battleWord,
  battleLevel,
  onAIDefinitionsGenerated,
  onWordMasterBreak,
  onContinueToBattle
}: {
  word: string;
  alreadySpun?: boolean;
  variant?: 'card' | 'dock';
  firstDiscoverer?: boolean;
  battleWord?: string;
  battleLevel?: number;
  onAIDefinitionsGenerated: (data: {
    partOfSpeechOrder: string[];
    partOfSpeeches: any;
  }) => void;
  onWordMasterBreak?: (status: any) => void;
  onContinueToBattle?: () => void;
}) {
  const [showRoulette, setShowRoulette] = useState(false);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const notEnoughCoins = twinkleCoins < BONUS_CHANCE_WAGER;

  if (!showRoulette && alreadySpun) {
    return null;
  }

  if (showRoulette) {
    return (
      <BonusRoulette
        word={word}
        firstDiscoverer={firstDiscoverer}
        battleWord={battleWord}
        battleLevel={battleLevel}
        onAIDefinitionsGenerated={onAIDefinitionsGenerated}
        onWordMasterBreak={onWordMasterBreak}
        onContinueToBattle={onContinueToBattle}
      />
    );
  }

  return variant === 'dock' ? (
    <BonusChanceDock
      disabled={notEnoughCoins}
      onStart={() => setShowRoulette(true)}
    />
  ) : (
    <BonusChanceCard
      firstDiscoverer={firstDiscoverer}
      disabled={notEnoughCoins}
      onStart={() => setShowRoulette(true)}
    />
  );
}
