import React from 'react';
import GrammarBadge from '~/assets/grammar.png';
import ItemPanel from './ItemPanel';
import { useKeyContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';

export default function Grammar({
  hideAchievers,
  isOwner = true,
  isThumb,
  isNotification,
  data: {
    id,
    ap,
    title,
    description,
    progressObj,
    unlockMessage,
    isUnlocked,
    unlockedAt
  },
  style
}: {
  hideAchievers?: boolean;
  isOwner?: boolean;
  isThumb?: boolean;
  isNotification?: boolean;
  data: {
    id: number;
    ap: number;
    title: string;
    description: string;
    unlockMessage: string;
    progressObj?: { label: string; currentValue: number; targetValue: number };
    isUnlocked?: boolean;
    unlockedAt?: number | null;
  };
  style?: React.CSSProperties;
}) {
  const unlockedAchievementIds = useKeyContext(
    (v) => v.myState.unlockedAchievementIds
  );
  const resolvedUnlocked =
    typeof isUnlocked === 'boolean'
      ? isUnlocked
      : unlockedAchievementIds.includes(id);
  return (
    <ItemPanel
      hideAchievers={hideAchievers}
      isOwner={isOwner}
      isThumb={isThumb}
      isNotification={isNotification}
      itemId={id}
      style={style}
      ap={ap}
      isUnlocked={resolvedUnlocked}
      unlockedAt={unlockedAt}
      itemName={title}
      description={description}
      unlockMessage={unlockMessage}
      requirements={[`Earn 100,000 ${SITE_NAME} Coins playing Grammarbles`]}
      progressObj={progressObj}
      badgeSrc={GrammarBadge}
    />
  );
}
