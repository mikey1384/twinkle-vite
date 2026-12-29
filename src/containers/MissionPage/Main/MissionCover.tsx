import React from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import RichText from '~/components/Texts/RichText';
import ComicPanel, { missionArtPosition } from '~/containers/Mission/Main/ComicPanel';
import { INK, LINE, SOFT, title } from '~/containers/Mission/Main/styles';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useMissionTitleFont } from '~/helpers/hooks/useMissionTitleFont';

// The chapters below already say what these ask for
const CHAPTER_MISSIONS = ['basics', 'explore', 'karma', 'lumine'];

// The top of a mission's page: what it is, what to do and what it pays
export default function MissionCover({
  mission,
  status,
  isRepeating
}: {
  mission: any;
  status?: string;
  isRepeating?: boolean;
}) {
  useMissionTitleFont();
  const passed = status === 'pass';
  const goal =
    !passed &&
    status !== 'pending' &&
    !CHAPTER_MISSIONS.includes(mission.missionType) &&
    mission.objective;
  // an old mission says 0 where it has no description
  const line =
    mission.description && mission.description !== '0'
      ? mission.description
      : mission.subtitle;
  const words = (
    <>
      {line && (
        <RichText style={{ fontSize: '1.7rem', lineHeight: 1.5 }}>
          {line}
        </RichText>
      )}
      {goal && (
        <div
          className={css`
            display: flex;
            gap: 0.7rem;
            margin-top: 0.6rem;
            font-size: 1.6rem;
            line-height: 1.5;
            color: ${SOFT};
          `}
        >
          <b>Goal:</b>
          <RichText style={{ flex: 1, minWidth: 0, fontSize: 'inherit' }}>
            {goal}
          </RichText>
        </div>
      )}
      {status !== 'pending' && (
        <Rewards
          earned={passed}
          xp={mission.xpReward}
          coins={mission.coinReward}
        />
      )}
      {isRepeating && (
        <Rewards
          label="Play again for"
          xp={mission.repeatXpReward}
          coins={mission.repeatCoinReward}
        />
      )}
    </>
  );

  // retired missions and their tasks keep their small old pictures
  if (Number(mission.isHidden) === 1 || Number(mission.isTask) === 1) {
    return (
      <section
        className={css`
          display: flex;
          gap: 2rem;
          padding: 2rem 2.4rem;
          border: 1px solid ${LINE};
          border-radius: 12px;
          background: #fff;
          color: ${INK};
          @media (max-width: ${mobileMaxWidth}) {
            gap: 1.4rem;
            padding: 1.4rem;
          }
        `}
      >
        <img
          src={returnMissionThumb(mission.missionType)}
          alt=""
          className={css`
            width: 11rem;
            height: 11rem;
            flex-shrink: 0;
            object-fit: cover;
            border-radius: 8px;
            background: #e7ebf2;
            @media (max-width: ${mobileMaxWidth}) {
              width: 7rem;
              height: 7rem;
            }
          `}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1
            className={`${title} ${css`
              margin-bottom: 0.6rem;
              font-size: 3.6rem;
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 2.8rem;
              }
            `}`}
          >
            {mission.title}
          </h1>
          {words}
        </div>
      </section>
    );
  }
  return (
    <ComicPanel
      isPageTitle
      art={returnMissionThumb(mission.missionType)}
      artPosition={missionArtPosition(mission.missionType)}
      name={mission.title}
    >
      {words}
    </ComicPanel>
  );
}

function Rewards({
  xp,
  coins,
  earned,
  label
}: {
  xp: number;
  coins: number;
  earned?: boolean;
  label?: string;
}) {
  if (!(xp > 0) && !(coins > 0)) return null;
  return (
    <div
      className={css`
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.2rem 1.4rem;
        margin-top: 1rem;
        font-size: 1.8rem;
        font-weight: bold;
      `}
    >
      {earned && (
        <span>
          <Icon icon="check-circle" style={{ color: '#1c7a30' }} /> Earned
        </span>
      )}
      {label && <span>{label}</span>}
      {xp > 0 && (
        <span style={{ color: '#1c7a30' }}>{addCommasToNumber(xp)} XP</span>
      )}
      {coins > 0 && (
        <span style={{ color: '#9a6200' }}>
          {addCommasToNumber(coins)} Coins
        </span>
      )}
    </div>
  );
}
