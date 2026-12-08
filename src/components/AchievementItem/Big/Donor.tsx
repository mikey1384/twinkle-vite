import React from 'react';
import DonorBadge from '~/assets/donor.png';
import ItemPanel, { AchievementPhase } from './ItemPanel';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useKeyContext } from '~/contexts';
import { SITE_NAME } from '~/constants/siteBrand';

export default function Donor({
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
    phases,
    milestones,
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
    phases?: AchievementPhase[];
    milestones?: { name: string; completed: boolean }[];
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
    <ErrorBoundary componentPath="AchievementItems/Big/Donor">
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
          'Get Donor License',
          `Donate 10,000,000 ${SITE_NAME} Coins`
        ]}
        progressObj={progressObj}
        phases={phases}
        milestones={milestones}
        badgeSrc={DonorBadge}
      />
    </ErrorBoundary>
  );
}
