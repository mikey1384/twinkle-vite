import React from 'react';
import { css, cx } from '@emotion/css';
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
// feed: the post itself. slot: fills a small frame inside another post.
// block: as tall as it needs, on a page or in a message
export default function MissionPoster({
  mission,
  by,
  variant = 'feed'
}: {
  mission: any;
  by?: string;
  variant?: 'feed' | 'slot' | 'block';
}) {
  useMissionTitleFont();
  const feat = FEATS[mission.missionType];
  const hasReward = Number(mission.xpReward) > 0 || Number(mission.coinReward) > 0;
  return (
    <div className={cx('mission-poster', poster, variant !== 'feed' && small, variant)}>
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
        {(by || feat || hasReward) && (
          <div className="facts">
            {(by || feat) && (
              <p>
                {by && <b>{by}</b>}
                {by && feat ? ' · ' : ''}
                {feat}
              </p>
            )}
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
  /* && so a page's own heading and text rules never win over the poster's,
     whichever loads last */
  && {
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
      display: block;
      margin: -2.6rem 0 0.7rem;
      padding: 0;
      overflow: visible;
      color: ${SUN};
      font-size: 4.6rem;
      font-weight: 400;
      line-height: 1.05;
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
      color: ${INK};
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
  }
`;

// Sizes follow the frame it sits in, from a narrow column to a full post
const small = css`
  &&.slot,
  &&.block {
    container-type: inline-size;
    width: 100%;
    margin: 0;
  }
  &&.slot {
    container-type: size;
    height: 100%;
  }
  &&.block {
    height: auto;
  }
  &&.block .art {
    flex: none;
    aspect-ratio: 9 / 4;
  }
  && .stamp {
    top: 8px;
    right: 8px;
    padding: 4px 8px 3px;
    border-width: 2px;
    font-size: clamp(13px, 4cqi, 20px);
  }
  && .words {
    padding: 0 clamp(10px, 3cqi, 18px) 10px;
  }
  && h3 {
    display: block;
    margin: -0.55em 0 6px;
    padding: 0;
    overflow: visible;
    color: ${SUN};
    font-size: clamp(22px, 8cqi, 40px);
    font-weight: 400;
    line-height: 1.05;
    -webkit-text-stroke-width: 6px;
  }
  && p {
    color: ${INK};
    font-size: clamp(13px, 3.2cqi, 16px);
  }
  && .facts {
    gap: 6px 14px;
  }
  @container (max-height: 175px) {
    && p {
      display: none;
    }
  }
  @container (max-width: 230px) {
    && .stamp {
      display: none;
    }
    && .rewards {
      gap: 4px;
    }
    && .rewards .home-feed-card__reward-chip {
      padding: 3px 6px;
      font-size: 11px;
    }
  }
  /* a thumbnail beside a quoted comment: just the picture */
  @container (max-width: 130px) {
    && .words {
      display: none;
    }
  }
`;
