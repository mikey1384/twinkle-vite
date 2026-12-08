import React from 'react';
import Meetup from './Meetup';
import Donor from './Donor';
import Mission from './Mission';
import Summoner from './Summoner';
import Grammar from './Grammar';
import Gold from './Gold';
import Mentor from './Mentor';
import Teenager from './Teenager';
import Adult from './Adult';
import Sage from './Sage';
import TwinkleFounder from './TwinkleFounder';
import ChessLegend from './ChessLegend';
import { Content } from '~/types';

export default function Big({
  achievement,
  hideAchievers,
  isNotification,
  isOwner = true,
  isThumb,
  style
}: {
  achievement: Content;
  hideAchievers?: boolean;
  isNotification?: boolean;
  isOwner?: boolean;
  isThumb?: boolean;
  style?: React.CSSProperties;
}) {
  const achievementComponentMap: {
    [key: string]: React.ComponentType<{
      hideAchievers?: boolean;
      isOwner?: boolean;
      isThumb?: boolean;
      isNotification?: boolean;
      data: any;
      style?: React.CSSProperties;
    }>;
  } = {
    donor: Donor,
    meetup: Meetup,
    mission: Mission,
    summoner: Summoner,
    grammar: Grammar,
    teenager: Teenager,
    adult: Adult,
    gold: Gold,
    mentor: Mentor,
    sage: Sage,
    twinkle_founder: TwinkleFounder,
    chess_legend: ChessLegend
  };
  const Component = achievement?.type
    ? achievementComponentMap[achievement.type]
    : undefined;

  if (!Component || !achievement?.type) {
    return null;
  }

  return (
    <div
      style={{
        padding: isNotification ? '1rem' : '0.6rem 0',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        flexDirection: 'column',
        width: '100%',
        ...style
      }}
    >
      <Component
        key={achievement?.type}
        hideAchievers={hideAchievers}
        isOwner={isOwner}
        isThumb={isThumb}
        isNotification={isNotification}
        data={achievement}
        style={{ width: '100%', ...style }}
      />
    </div>
  );
}
