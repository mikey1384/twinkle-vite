import { trackEvent } from '~/helpers/analytics';
import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import ItemPanel from './ItemPanel';
import Icon from '~/components/Icon';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { useAppContext, useKeyContext } from '~/contexts';
import {
  karmaPointTable,
  RECOMMENDATION_BOOST_MULTIPLIERS
} from '~/constants/defaultValues';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { mobileMaxWidth } from '~/constants/css';

const MAX_LEVEL = 3;

const ITEM_NAMES = [
  'Recommendation Boost',
  'Recommendation Boost (Level 2)',
  'Recommendation Boost (Level 3)'
];

const TIERS = [
  { level: 1, multiplier: RECOMMENDATION_BOOST_MULTIPLIERS[1], kp: karmaPointTable.recommendationBoost[0] },
  { level: 2, multiplier: RECOMMENDATION_BOOST_MULTIPLIERS[2], kp: karmaPointTable.recommendationBoost[1] },
  { level: 3, multiplier: RECOMMENDATION_BOOST_MULTIPLIERS[3], kp: karmaPointTable.recommendationBoost[2] }
];

const bodyWrapClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
`;

const copyClass = css`
  margin: 0;
  font-size: 1.4rem;
  line-height: 1.55;
  color: #475569;
`;

const tierGridClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.75rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
  }
`;

const tierCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.9rem 1.05rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
`;

const tierCardUnlockedClass = css`
  border-color: #bbf7d0;
  background: #f0fdf4;
`;

const tierCardNextClass = css`
  border-color: #fcd34d;
  background: #fffbeb;
`;

const tierTopClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: #0f172a;
`;

const tierWeightClass = css`
  font-size: 1.55rem;
  font-weight: 800;
  color: #0f172a;
  font-variant-numeric: tabular-nums;
`;

const tierKpClass = css`
  font-size: 1.2rem;
  font-weight: 600;
  color: #64748b;
  font-variant-numeric: tabular-nums;
`;

export default function RecommendationBoostItem({
  loading,
  style
}: {
  loading?: boolean;
  style?: React.CSSProperties;
}) {
  const [unlocking, setUnlocking] = useState(false);
  const rawLvl = useKeyContext((v) => v.myState.recommendationBoostLvl);
  const currentLvl = Math.max(
    0,
    Math.min(MAX_LEVEL, Math.floor(Number(rawLvl) || 0))
  );
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints) || 0;
  const userId = useKeyContext((v) => v.myState.userId);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const upgradeRecommendationBoost = useAppContext(
    (v) => v.requestHelpers.upgradeRecommendationBoost
  );

  const currentMultiplier =
    RECOMMENDATION_BOOST_MULTIPLIERS[currentLvl] || 1;
  const nextMultiplier =
    RECOMMENDATION_BOOST_MULTIPLIERS[Math.min(currentLvl + 1, MAX_LEVEL)] || 5;

  const description = useMemo(() => {
    const actionVerb = currentLvl === 0 ? 'Unlock' : 'Upgrade';
    return (
      <div className={bodyWrapClass}>
        <p className={copyClass}>
          Your recommendations carry boosted weight so the posts and comments
          you recommend get more visibility across Twinkle. {actionVerb} to
          raise your recommendation weight from{' '}
          <b>{currentMultiplier}×</b> to <b>{nextMultiplier}×</b>.
        </p>
        <div className={tierGridClass}>
          {TIERS.map((tier) => {
            const unlocked = currentLvl >= tier.level;
            const isNext = currentLvl + 1 === tier.level;
            return (
              <div
                key={tier.level}
                className={`${tierCardClass} ${
                  unlocked
                    ? tierCardUnlockedClass
                    : isNext
                      ? tierCardNextClass
                      : ''
                }`}
              >
                <div className={tierTopClass}>
                  <span>Level {tier.level}</span>
                  {unlocked ? (
                    <Icon
                      icon="check-circle"
                      style={{ color: '#16a34a', fontSize: '1.3rem' }}
                    />
                  ) : isNext ? (
                    <span
                      style={{
                        fontSize: '1.1rem',
                        fontWeight: 700,
                        color: '#b45309'
                      }}
                    >
                      Next
                    </span>
                  ) : null}
                </div>
                <div className={tierWeightClass}>{tier.multiplier}× weight</div>
                <div className={tierKpClass}>
                  {addCommasToNumber(tier.kp)} KP
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }, [currentLvl, currentMultiplier, nextMultiplier]);

  return (
    <ItemPanel
      isLeveled
      currentLvl={currentLvl}
      maxLvl={MAX_LEVEL}
      karmaPoints={karmaPoints}
      locked={!currentLvl}
      unlocking={unlocking}
      onUnlock={handleUpgrade}
      itemKey="recommendationBoost"
      itemName={currentLvl < MAX_LEVEL ? ITEM_NAMES[currentLvl] : undefined}
      itemDescription={description}
      loading={loading}
      style={style}
      upgradeIcon={<Icon size="2x" icon="heart" />}
    >
      <MaxLevelItemInfo
        icon="heart"
        itemKey="recommendationBoost"
        levelBadge="Lv.3"
        title="Recommendation Boost"
        statusLabel="Max Level · Lv. 3 (5×)"
        description="Your recommendations carry 5× weight so the posts and comments you recommend get maximum visibility across Twinkle."
      />
    </ItemPanel>
  );

  async function handleUpgrade() {
    if (unlocking || currentLvl >= MAX_LEVEL) return;
    setUnlocking(true);
    try {
      const res = await upgradeRecommendationBoost(currentLvl + 1);
      if (res && typeof res.recommendationBoostLvl === 'number') {
        if (res.recommendationBoostLvl > currentLvl && res.recommendationBoostLvl <= MAX_LEVEL) {
          trackEvent('recommendation_outcome', {action:'boost', result:'unlocked', boost_tier:res.recommendationBoostLvl});
        }
        onSetUserState({
          userId,
          newState: {
            recommendationBoostLvl: Math.max(
              0,
              Math.min(MAX_LEVEL, res.recommendationBoostLvl)
            )
          }
        });
      }
    } catch (error) {
      console.error(error);
    } finally {
      setUnlocking(false);
    }
  }
}
