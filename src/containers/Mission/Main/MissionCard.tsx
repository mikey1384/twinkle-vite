import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { INK, LINE, SOFT, pressable, title } from './styles';

export function MissionCard({
  mission,
  status,
  onOpen
}: {
  mission: any;
  status: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-scroll-anchor-id={`mission:${mission.id}`}
      className={`${pressable} ${css`
        display: block;
        width: 100%;
        border: 2px solid ${INK};
        border-radius: 12px;
        overflow: hidden;
        background: #fff;
        @media (max-width: ${mobileMaxWidth}) {
          display: grid;
          grid-template-columns: 10.5rem minmax(0, 1fr);
          border: 1px solid ${LINE};
        }
        @media (max-width: 340px) {
          grid-template-columns: 8.4rem minmax(0, 1fr);
        }
      `}`}
    >
      <img
        src={returnMissionThumb(mission.missionType)}
        alt=""
        loading="lazy"
        className={css`
          display: block;
          width: 100%;
          aspect-ratio: 2 / 1;
          object-fit: cover;
          object-position: 50% 30%;
          background: #e7ebf2;
          @media (max-width: ${mobileMaxWidth}) {
            height: 100%;
            aspect-ratio: auto;
          }
        `}
      />
      <span
        className={css`
          display: block;
          padding: 1.5rem 1.8rem 1.7rem;
          font-size: 1.6rem;
          line-height: 1.5;
          @media (max-width: ${mobileMaxWidth}) {
            padding: 1.1rem 1.2rem;
            font-size: 1.4rem;
          }
        `}
      >
        <span
          className={`${title} ${css`
            font-size: 3rem;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 2.2rem;
            }
          `}`}
        >
          {mission.title}
        </span>
        <span style={{ display: 'block', margin: '0.4rem 0 0.9rem' }}>
          {mission.subtitle}
        </span>
        <span
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.2rem 1.2rem',
            fontWeight: 'bold'
          }}
        >
          {!!mission.xpReward && (
            <span style={{ color: '#1c7a30' }}>
              {addCommasToNumber(mission.xpReward)} XP
            </span>
          )}
          {!!mission.coinReward && (
            <span style={{ color: '#9a6200' }}>
              {addCommasToNumber(mission.coinReward)} Coins
            </span>
          )}
          {status && (
            <span style={{ marginLeft: 'auto', color: SOFT }}>{status}</span>
          )}
        </span>
      </span>
    </button>
  );
}

export function MissionRow({
  mission,
  note,
  onOpen
}: {
  mission: any;
  note: string;
  onOpen: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      data-scroll-anchor-id={`mission:${mission.id}`}
      className={`${pressable} ${css`
        display: flex;
        align-items: center;
        gap: 1.4rem;
        width: 100%;
        margin-top: 0.8rem;
        padding: 0.9rem 1.4rem 0.9rem 0.9rem;
        border: 1px solid ${LINE};
        border-radius: 10px;
        background: #fff;
        font-size: 1.6rem;
        line-height: 1.4;
        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.5rem;
        }
      `}`}
    >
      <img
        src={returnMissionThumb(mission.missionType)}
        alt=""
        loading="lazy"
        className={css`
          width: 9rem;
          height: 5.4rem;
          flex-shrink: 0;
          object-fit: cover;
          border-radius: 6px;
          background: #e7ebf2;
          @media (max-width: ${mobileMaxWidth}) {
            width: 6.4rem;
            height: 4.4rem;
          }
        `}
      />
      <b style={{ flex: 1, minWidth: 0 }}>{mission.title}</b>
      <span style={{ color: SOFT, fontWeight: 'bold', textAlign: 'right' }}>
        {note}
      </span>
    </button>
  );
}
