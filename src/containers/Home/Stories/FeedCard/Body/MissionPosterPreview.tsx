import React from 'react';
import { css } from '@emotion/css';
import RewardChips from '~/components/RewardChips';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { missionArtPosition } from '~/containers/Mission/Main/ComicPanel';
import { INK, SUN, title } from '~/containers/Mission/Main/styles';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';

// What finishing it took. A mission without a line here shows just its art.
const FEATS: Record<string, string> = {
  basics: 'Beat all five computer games.',
  explore: 'Explored Twinkle, all seven chapters.',
  karma: 'Did something good for someone.',
  'system-prompt': 'Designed an AI of their own.',
  lumine: 'Took one app from an idea to version 2.'
};

// Somebody finished a whole mission: its picture, like the Missions page
export default function MissionPosterPreview({ mission }: { mission: any }) {
  useMissionTitleFont();
  const feat = FEATS[mission.missionType];
  const hasReward = Number(mission.xpReward) > 0 || Number(mission.coinReward) > 0;
  return (
    <div className={poster}>
      <div className="art">
        <img
          loading="lazy"
          src={returnMissionThumb(mission.missionType)}
          alt=""
          style={{ objectPosition: missionArtPosition(mission.missionType) }}
        />
        <span className={`${title} stamp`}>Mission complete!</span>
      </div>
      <div className="words">
        <h3 className={title}>{mission.title}</h3>
        {(feat || hasReward) && (
          <div className="facts">
            {feat && <p>{feat}</p>}
            {hasReward && (
              <div className="rewards">
                <RewardChips
                  xp={Number(mission.xpReward)}
                  coins={Number(mission.coinReward)}
                  className="home-feed-card__reward-chip"
                />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

const poster = css`
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  width: calc(100% - 2.2rem);
  height: calc(100% - 1.4rem);
  margin: 0 1.1rem 1.4rem;
  overflow: hidden;
  border: 3px solid ${INK};
  border-radius: 12px;
  background: #fff;
  color: ${INK};
  .art {
    position: relative;
    flex: 1;
    min-height: 0;
    background: #e7ebf2;
  }
  .art img {
    position: absolute;
    inset: 0;
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .stamp {
    position: absolute;
    top: 12px;
    right: 12px;
    padding: 6px 12px 5px;
    border: 3px solid ${INK};
    border-radius: 6px;
    background: #fff;
    color: ${INK};
    font-size: max(2rem, 18px);
    transform: rotate(3deg);
  }
  .words {
    position: relative;
    padding: 0 1.8rem 1.3rem;
  }
  h3 {
    margin: -2.6rem 0 0.7rem;
    color: ${SUN};
    font-size: 4.6rem;
    -webkit-text-stroke: 8px ${INK};
    paint-order: stroke fill;
    transform: rotate(-1.5deg);
    transform-origin: left;
  }
  .facts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.7rem 1.6rem;
  }
  p {
    margin: 0;
    font-size: max(1.6rem, 15px);
    line-height: 1.35;
  }
  .rewards {
    display: flex;
    gap: 0.6rem;
  }
  .rewards .home-feed-card__reward-chip {
    min-height: 2.4rem;
    padding: 0.42rem 0.85rem;
    font-size: max(1.35rem, 12px);
  }
  @media (max-width: ${mobileMaxWidth}) {
    .words {
      padding: 0 1.4rem 1.3rem;
    }
    h3 {
      margin-top: -2.2rem;
      font-size: 4rem;
      -webkit-text-stroke-width: 7px;
    }
  }
`;
