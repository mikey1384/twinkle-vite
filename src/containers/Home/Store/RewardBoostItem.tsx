import React, { useMemo, useState } from 'react';
import ItemPanel from './ItemPanel';
import Icon from '~/components/Icon';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { css } from '@emotion/css';
import { Color, Theme, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { videoRewardHash } from '~/constants/defaultValues';
import { SITE_NAME } from '~/constants/siteBrand';

const boostRewardsFromWatchingXPVideosLabel =
  'Boost rewards from watching XP Videos';

const item = {
  maxLvl: 10,
  name: [
    boostRewardsFromWatchingXPVideosLabel,
    `${boostRewardsFromWatchingXPVideosLabel} (level 2)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 3)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 4)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 5)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 6)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 7)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 8)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 9)`,
    `${boostRewardsFromWatchingXPVideosLabel} (level 10)`
  ],
  description: [...Array(10).keys()].map((key) => {
    const rewardLevels: number[] = [1, 2, 3, 4, 5];
    const keyNumber = Number(key);
    const descriptionLabel = (
      <>
        {keyNumber === 0 ? 'Unlock' : 'Upgrade'} this item to earn the following
        rewards <b>per minute</b> while watching XP Videos
      </>
    );

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }} key={key}>
        <p style={{ margin: 0 }}>{descriptionLabel}</p>
        <div
          className={css`
            width: 100%;
            display: flex;
            flex-direction: column;
            gap: 0.6rem;
          `}
        >
          {rewardLevels.map((rewardLevel, index) => {
            const levelToken = Theme()[`level${rewardLevel}`];
            const levelColorKey =
              (levelToken && levelToken.color) || 'logoBlue';
            const levelColorFn = Color[levelColorKey] || Color.logoBlue;
            const levelColor = levelColorFn();
            return (
              <div
                key={index}
                className={css`
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  gap: 1rem;
                  padding: 0.7rem 1rem;
                  border-radius: 10px;
                  border: 1px solid #e2e8f0;
                  background: #f8fafc;
                  font-variant-numeric: tabular-nums;
                  @media (max-width: ${mobileMaxWidth}) {
                    flex-wrap: wrap;
                    gap: 0.55rem 0.8rem;
                    padding: 0.65rem 0.85rem;
                  }
                `}
              >
                <div
                  className={css`
                    height: 2.3rem;
                    min-width: 7.4rem;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    padding: 0 0.7rem;
                    border-radius: 6px;
                    background: ${levelColor};
                    color: #ffffff;
                    flex-shrink: 0;
                  `}
                >
                  <div style={{ fontSize: '1.05rem', lineHeight: 1, whiteSpace: 'nowrap' }}>
                    {[...Array(rewardLevel)].map((_, i) => (
                      <Icon key={i} style={{ verticalAlign: 0 }} icon="star" />
                    ))}
                  </div>
                </div>
                <div
                  className={css`
                    display: flex;
                    align-items: center;
                    justify-content: flex-end;
                    gap: 0.85rem;
                    flex: 1 1 auto;
                    min-width: 0;
                    font-size: 1.35rem;
                    @media (max-width: ${mobileMaxWidth}) {
                      justify-content: flex-start;
                      font-size: 1.25rem;
                      gap: 0.55rem;
                    }
                  `}
                >
                  <span style={{ whiteSpace: 'nowrap' }}>
                    <span style={{ color: Color.logoGreen(), fontWeight: 700 }}>
                      {(videoRewardHash[keyNumber]?.xp || 0) * rewardLevel}
                    </span>{' '}
                    <span style={{ color: Color.gold(), fontWeight: 700 }}>
                      XP
                    </span>
                    {rewardLevel > 2 ? (
                      <span
                        style={{
                          marginLeft: '0.55rem',
                          color: Color.brownOrange(),
                          fontWeight: 700
                        }}
                      >
                        <Icon icon="coins" />{' '}
                        {videoRewardHash[keyNumber]?.coin}
                      </span>
                    ) : null}
                  </span>
                  <Icon
                    icon="arrow-right"
                    style={{ color: Color.green(), flexShrink: 0 }}
                  />
                  <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                    <span style={{ color: Color.logoGreen() }}>
                      {videoRewardHash[keyNumber + 1]?.xp * rewardLevel}
                    </span>{' '}
                    <span style={{ color: Color.gold() }}>XP</span>
                    {rewardLevel > 2 ? (
                      <span
                        style={{
                          marginLeft: '0.55rem',
                          color: Color.brownOrange(),
                          fontWeight: 700
                        }}
                      >
                        <Icon icon="coins" />{' '}
                        {videoRewardHash[keyNumber + 1]?.coin}
                      </span>
                    ) : null}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  })
};

export default function RewardBoostItem({
  loading,
  style
}: {
  loading?: boolean;
  style?: React.CSSProperties;
}) {
  const [unlocking, setUnlocking] = useState(false);
  const rewardBoostLvl = useKeyContext((v) => v.myState.rewardBoostLvl);
  const karmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const userId = useKeyContext((v) => v.myState.userId);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const upgradeRewardBoost = useAppContext(
    (v) => v.requestHelpers.upgradeRewardBoost
  );
  const maxLevelItemDescriptionLabel = useMemo(() => {
    if (!videoRewardHash[rewardBoostLvl]) {
      return '';
    }
    return `Earn up to ${videoRewardHash[rewardBoostLvl].xp} XP per Effort Level star plus ${videoRewardHash[rewardBoostLvl].coin} ${SITE_NAME} Coins every minute while watching XP Videos.`;
  }, [rewardBoostLvl]);

  return (
    <ItemPanel
      isLeveled
      currentLvl={rewardBoostLvl}
      maxLvl={item.maxLvl}
      karmaPoints={karmaPoints}
      locked={!rewardBoostLvl}
      unlocking={unlocking}
      onUnlock={handleUpgrade}
      itemKey="rewardBoost"
      itemName={item.name[rewardBoostLvl]}
      itemDescription={item.description[rewardBoostLvl]}
      loading={loading}
      style={style}
      upgradeIcon={<Icon size="3x" icon="bolt" />}
    >
      <MaxLevelItemInfo
        icon="bolt"
        itemKey="rewardBoost"
        levelBadge="Lv.10"
        title="XP Video Reward Boost"
        statusLabel="Max Level · Lv. 10"
        description={maxLevelItemDescriptionLabel}
      />
    </ItemPanel>
  );

  async function handleUpgrade() {
    setUnlocking(true);
    try {
      const success = await upgradeRewardBoost();
      if (success) {
        onSetUserState({
          userId,
          newState: {
            rewardBoostLvl: Math.min(
              Number(rewardBoostLvl) + 1,
              Number(item.maxLvl)
            )
          }
        });
      }
      return Promise.resolve();
    } catch (error) {
      console.error(error);
    } finally {
      setUnlocking(false);
    }
  }
}
