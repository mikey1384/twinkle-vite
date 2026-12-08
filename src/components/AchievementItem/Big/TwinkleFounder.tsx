import React from 'react';
import FounderBadge from '~/assets/founder.png';
import ItemPanel from './ItemPanel';
import { useKeyContext } from '~/contexts';

export default function TwinkleFounder({
  hideAchievers,
  isOwner = true,
  isThumb,
  isNotification,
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
      isNotification={isNotification}
      itemId={id}
      style={style}
      ap={ap}
      isUnlocked={resolvedUnlocked}
      unlockedAt={unlockedAt}
      itemName={title}
      description={description}
      unlockMessage={unlockMessage}
      requirements={['Found Twinkle English Academy']}
      badgeSrc={FounderBadge}
    />
  );
}
