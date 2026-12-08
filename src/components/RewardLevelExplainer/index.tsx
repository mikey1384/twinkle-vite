import React from 'react';
import Video from './Video';

export default function RewardLevelExplainer({
  rewardLevel,
  style,
  type
}: {
  rewardLevel: number;
  style?: React.CSSProperties;
  type: string;
}) {
  if (type === 'video') {
    return <Video rewardLevel={rewardLevel} style={style} />;
  }
  return null;
}
