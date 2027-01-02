import React, { useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import AchievementItem from '~/components/AchievementItem';
import { useAppContext } from '~/contexts';
import { achievementIdToType } from '~/constants/defaultValues';
import { css } from '@emotion/css';

// Opt-in rounded frame around each badge thumb (UserPopup's top strip). Other
// callers leave `framed` off and keep the bare thumbs.
const framedTileClass = css`
  display: inline-flex;
  flex-shrink: 0;
  line-height: 0;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.32);
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.22);
  overflow: hidden;
`;

export default function AchievementBadges({
  framed = false,
  onClick,
  style,
  thumbSize,
  unlockedAchievementIds = [],
  wrap = framed
}: {
  framed?: boolean;
  onClick?: () => void;
  style?: React.CSSProperties;
  thumbSize?: string;
  unlockedAchievementIds: number[];
  wrap?: boolean;
}) {
  const achievementsObj = useAppContext((v) => v.user.state.achievementsObj);
  const achievements = useMemo(() => {
    if (!achievementsObj) return [];
    return unlockedAchievementIds.map(
      (achievementId) => achievementsObj[achievementIdToType[achievementId]]
    );
  }, [achievementsObj, unlockedAchievementIds]);

  return (
    <ErrorBoundary
      style={{
        display: 'flex',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        ...style
      }}
      componentPath="ProfilePanel/AchievementBadges"
    >
      <div
        role={onClick ? 'button' : undefined}
        tabIndex={onClick ? 0 : undefined}
        aria-label={onClick ? 'View achievements' : undefined}
        onClick={onClick}
        onKeyDown={
          onClick
            ? (event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onClick();
                }
              }
            : undefined
        }
        style={{
          width: 'auto',
          display: 'flex',
          flexWrap: wrap ? 'wrap' : undefined,
          justifyContent: wrap && !framed ? 'flex-start' : 'center',
          alignItems: 'center',
          gap: '0.5rem',
          cursor: onClick ? 'pointer' : undefined
        }}
      >
        {achievements.map((achievement) => {
          if (!achievement) return null;
          const item = (
            <AchievementItem
              key={achievement.type}
              isSmall
              isThumb
              thumbSize={thumbSize}
              achievement={achievement}
            />
          );
          return framed ? (
            <span
              key={achievement.type}
              className={framedTileClass}
              data-achievement-tile="framed"
            >
              {item}
            </span>
          ) : (
            item
          );
        })}
      </div>
    </ErrorBoundary>
  );
}
