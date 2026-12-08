import React from 'react';
import SummonerBadge from '~/assets/summoner.png';
import ItemPanel from './ItemPanel';
import { useKeyContext } from '~/contexts';

export default function Summoner({
  hideAchievers,
  isNotification,
  isOwner = true,
  isThumb,
  data: { id, ap, title, description, unlockMessage, isUnlocked, unlockedAt },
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
      isUnlocked={resolvedUnlocked}
      unlockedAt={unlockedAt}
      isNotification={isNotification}
      itemId={id}
      style={style}
      ap={ap}
      itemName={title}
      description={description}
      unlockMessage={unlockMessage}
      requirements={['Unlock the AI Card Summoner License']}
      badgeSrc={SummonerBadge}
    />
  );
}
