import React from 'react';
import Big from './Big';
import Small from './Small';
import { Content } from '~/types';

export default function AchievementItem({
  hideAchievers,
  isOwner = true,
  isSmall,
  isNotification,
  isThumb,
  achievement,
  thumbSize,
  style
}: {
  hideAchievers?: boolean;
  isOwner?: boolean;
  isSmall?: boolean;
  isNotification?: boolean;
  isThumb?: boolean;
  achievement: Content;
  thumbSize?: string;
  style?: React.CSSProperties;
}) {
  return isSmall ? (
    <Small
      isThumb={isThumb}
      achievement={achievement}
      style={style}
      thumbSize={thumbSize}
    />
  ) : (
    <Big
      hideAchievers={hideAchievers}
      isOwner={isOwner}
      isThumb={isThumb}
      isNotification={isNotification}
      achievement={achievement}
      style={style}
    />
  );
}
