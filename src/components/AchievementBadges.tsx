import React, { useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import AchievementItem from '~/components/AchievementItem';
import { useAppContext } from '~/contexts';
import { achievementIdToType } from '~/constants/defaultValues';

export default function AchievementBadges({
  onClick,
  style,
  thumbSize,
  unlockedAchievementIds = []
}: {
  onClick?: () => void;
  style?: React.CSSProperties;
  thumbSize?: string;
  unlockedAchievementIds: number[];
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
          justifyContent: 'center',
          alignItems: 'center',
          gap: '0.5rem',
          cursor: onClick ? 'pointer' : undefined
        }}
      >
        {achievements.map((achievement) =>
          achievement ? (
            <AchievementItem
              key={achievement.type}
              isSmall
              isThumb
              thumbSize={thumbSize}
              achievement={achievement}
            />
          ) : null
        )}
      </div>
    </ErrorBoundary>
  );
}
