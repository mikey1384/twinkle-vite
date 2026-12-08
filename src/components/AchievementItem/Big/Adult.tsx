import React from 'react';
import adultBadge from '~/assets/adult.png';
import AgeMilestoneItem from './AgeMilestoneItem';

export default function Adult({
  hideAchievers,
  isOwner = true,
  isThumb,
  isNotification,
  data,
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
    isUnlocked?: boolean;
    unlockedAt?: number | null;
  };
  style?: React.CSSProperties;
}) {
  return (
    <AgeMilestoneItem
      badgeSrc={adultBadge}
      componentPath="AchievementItems/Big/Adult"
      hideAchievers={hideAchievers}
      isOwner={isOwner}
      isThumb={isThumb}
      isNotification={isNotification}
      data={data}
      secondaryRequirement="Close the chapter on teenage years. Enter adulthood"
      style={style}
    />
  );
}
