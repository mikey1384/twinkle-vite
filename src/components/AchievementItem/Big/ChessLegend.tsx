import React from 'react';
import ItemPanel, { AchievementPhase } from './ItemPanel';
import ChessLegendBadge from '~/assets/chess-legend.png';
import { useKeyContext } from '~/contexts';

export default function ChessLegend({
  hideAchievers,
  isOwner = true,
  isThumb,
  isNotification,
  data: {
    id,
    ap,
    title,
    description,
    unlockMessage,
    milestones,
    progressObj,
    phases,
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
    milestones?: { name: string; completed: boolean }[];
    progressObj?: { label: string; currentValue: number; targetValue: number };
    phases?: AchievementPhase[];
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
      requirements={[
        'Reach level 31+',
        'Solve 100 Legendary+ chess puzzles'
      ]}
      milestones={milestones}
      progressObj={progressObj}
      phases={phases}
      badgeSrc={ChessLegendBadge}
    />
  );
}
