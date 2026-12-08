import React, { useMemo } from 'react';
import Icon from '~/components/Icon';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { useKeyContext } from '~/contexts';
import { resolveAutoRewardXp } from '~/constants/defaultValues';
import { addCommasToNumber } from '~/helpers/stringHelpers';

export default function RewardLevelExpectation({
  rewardLevel
}: {
  rewardLevel: number;
}) {
  const appliedRewardLevel = Math.max(3, rewardLevel);
  const rewardColor = useKeyContext(
    (v) => v.theme[`level${appliedRewardLevel}`]?.color
  );
  const rewardLevelExpectation = useMemo(() => {
    switch (rewardLevel) {
      case 3:
        return 'moderate effort';
      case 4:
        return 'a lot of effort';
      case 5:
        return 'deep, thorough effort';
      default:
        return '';
    }
  }, [rewardLevel]);
  const xpAmount = useMemo(
    () => addCommasToNumber(resolveAutoRewardXp(rewardLevel)),
    [rewardLevel]
  );
  const rewardLevelExpectationLabel = useMemo(() => {
    return (
      <>
        Put {rewardLevelExpectation} into your response to earn an automatic{' '}
        <strong style={{ color: '#16a34a' }}>+{xpAmount} XP</strong> reward.
      </>
    );
  }, [rewardLevelExpectation, xpAmount]);

  const rewardLevelExplanation = useMemo(() => {
    if (rewardLevelExpectation === '') {
      return '';
    }
    const accent = (Color as any)[rewardColor]?.() || Color.logoBlue();
    return (
      <div
        className={css`
          display: flex;
          gap: 0.8rem;
          align-items: flex-start;
          font-size: 1.5rem;
          @media (max-width: ${mobileMaxWidth}) {
            font-size: 1.2rem;
          }
        `}
      >
        <Icon icon="star" style={{ color: accent }} />
        <div>
          <div
            style={{ fontWeight: 700, color: accent }}
          >{`Effort Level ${rewardLevel}`}</div>
          <div style={{ color: Color.darkBlueGray() }}>
            {rewardLevelExpectationLabel}
          </div>
        </div>
      </div>
    );
  }, [
    rewardLevelExpectation,
    rewardColor,
    rewardLevel,
    rewardLevelExpectationLabel
  ]);

  if (!rewardLevelExpectation) return null;
  return (
    <div
      className={css`
        padding: 0.95rem 1.2rem;
        background: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: calc(8 * var(--px));
        margin-bottom: 1rem;
      `}
    >
      {rewardLevelExplanation}
    </div>
  );
}
