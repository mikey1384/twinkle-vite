import React from 'react';
import { Link } from 'react-router-dom';
import MissionBadge from '~/assets/mission.png';
import ItemPanel from './ItemPanel';
import { useKeyContext } from '~/contexts';

export default function Mission({
  hideAchievers,
  isNotification,
  isOwner = true,
  isThumb,
  data: {
    id,
    ap,
    title,
    description,
    unlockMessage,
    milestones,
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
    milestones: { name: string; completed: boolean }[];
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
      ap={ap}
      hideAchievers={hideAchievers}
      isOwner={isOwner}
      isThumb={isThumb}
      isUnlocked={resolvedUnlocked}
      unlockedAt={unlockedAt}
      itemId={id}
      itemName={title}
      isNotification={isNotification}
      description={description}
      unlockMessage={unlockMessage}
      requirements={[
        <>
          Complete all{' '}
          <Link style={{ fontWeight: 'bold' }} to="/missions">
            missions
          </Link>
        </>
      ]}
      style={style}
      badgeSrc={MissionBadge}
      milestones={milestones}
    />
  );
}
