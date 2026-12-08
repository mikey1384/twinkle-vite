import React from 'react';
import teenagerBadge from '~/assets/teenager.png';
import AgeMilestoneItem from './AgeMilestoneItem';

export default function Teenager({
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
      badgeSrc={teenagerBadge}
      componentPath="AchievementItems/Teenager"
      hideAchievers={hideAchievers}
      isOwner={isOwner}
      isThumb={isThumb}
      isNotification={isNotification}
      data={data}
      secondaryRequirement="Survive childhood and enter teenage years and beyond"
      style={style}
    />
  );
}
