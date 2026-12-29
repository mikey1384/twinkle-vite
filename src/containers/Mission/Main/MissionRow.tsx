import React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { LINE, SOFT, pressable } from './styles';

// A hidden mission, for admins
export default function MissionRow({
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
