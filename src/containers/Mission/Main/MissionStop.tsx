import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { returnMissionThumb } from '~/constants/defaultValues';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { INK, LINE, SOFT, SUN, pressable, title } from './styles';

export type StopState = 'done' | 'now' | 'later' | 'locked';

// One mission on the path: its number (or a check), and its card. The current
// one passes its big panel as children.
export default function MissionStop({
  mission,
  number,
  state,
  note,
  opensAfter,
  isLast,
  isFresh,
  onOpen,
  children
}: {
  mission: any;
  number: number;
  state: StopState;
  note: string;
  // the Explore chapter a locked one waits for
  opensAfter: string;
  isLast: boolean;
  // finished since they last saw this page
  isFresh: boolean;
  onOpen: () => void;
  children?: React.ReactNode;
}) {
  return (
    <li className={cx(stop, state, isLast && 'last')} data-current-mission={state === 'now' || undefined}>
      <span className={cx(badge, state, isFresh && 'fresh')} aria-hidden>
        {state === 'done' ? <Icon icon="check" /> : number}
      </span>
      {children ? (
        <div className="panel" data-scroll-anchor-id={`mission:${mission.id}`}>
          <p className="here">Mission {number}: you are here</p>
          {children}
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          data-scroll-anchor-id={`mission:${mission.id}`}
          className={cx(pressable, card, state === 'locked' && 'locked')}
        >
          <img src={returnMissionThumb(mission.missionType)} alt="" loading="lazy" />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className={cx(title, 'name')}>{mission.title}</span>
            {state === 'done' ? (
              <span className="paid">
                <b>Done</b>
                {reward(mission) && <span>You earned {reward(mission)}</span>}
              </span>
            ) : state === 'locked' ? (
              <span className="line">
                {opensAfter ? `Finish “${opensAfter}” in Explore Twinkle first.` : 'Opens in Explore Twinkle.'}
              </span>
            ) : (
              <>
                <span className="line">{mission.subtitle}</span>
                {reward(mission) && <span className="paid">{reward(mission)}</span>}
              </>
            )}
          </span>
          {note && <span className="note">{note}</span>}
          <Icon icon={state === 'locked' ? 'lock' : 'chevron-right'} style={{ color: SOFT, fontSize: '1.6rem' }} />
        </button>
      )}
    </li>
  );
}

function reward({ xpReward, coinReward }: any) {
  return [
    xpReward ? `${addCommasToNumber(xpReward)} XP` : '',
    coinReward ? `${addCommasToNumber(coinReward)} Coins` : ''
  ]
    .filter(Boolean)
    .join(' and ');
}

const stop = css`
  position: relative;
  display: grid;
  grid-template-columns: 4.8rem minmax(0, 1fr);
  column-gap: 1.8rem;
  align-items: center;
  padding-bottom: 1.6rem;
  /* the path between two numbers */
  &::before {
    content: '';
    position: absolute;
    left: 2.2rem;
    top: 50%;
    bottom: -50%;
    width: 4px;
    background: ${LINE};
  }
  &.now::before {
    top: 2.4rem;
    bottom: -4rem;
  }
  &.done::before {
    background: #16a34a;
  }
  &.last::before {
    display: none;
  }
  &.now {
    align-items: start;
    /* landing here keeps the mission before it in sight */
    scroll-margin-top: 13rem;
  }
  .here {
    margin: 1rem 0 1.2rem;
    font-size: 1.7rem;
    font-weight: bold;
    line-height: 2.8rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 3.4rem minmax(0, 1fr);
    column-gap: 1rem;
    padding-bottom: 1.2rem;
    &::before {
      left: 1.55rem;
      width: 3px;
    }
    /* the big panel keeps the whole width; its number sits on the line above */
    &.now {
      display: block;
      &::before {
        display: none;
      }
      > span {
        position: absolute;
      }
      .here {
        margin: 0 0 1rem 4.4rem;
        line-height: 3.4rem;
      }
    }
  }
`;

const badge = css`
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 4.8rem;
  height: 4.8rem;
  border: 3px solid ${LINE};
  border-radius: 50%;
  background: #fff;
  color: ${SOFT};
  font-size: 2rem;
  font-weight: bold;
  &.now {
    border-color: ${INK};
    background: ${SUN};
    color: ${INK};
  }
  &.done {
    border-color: #15803d;
    background: #16a34a;
    color: #fff;
  }
  @keyframes missionStamp {
    0% {
      transform: scale(2.6) rotate(-25deg);
      opacity: 0;
    }
    55% {
      transform: scale(0.85) rotate(4deg);
      opacity: 1;
    }
    100% {
      transform: none;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    &.fresh {
      animation: missionStamp 0.55s 0.35s ease-out backwards;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 3.4rem;
    height: 3.4rem;
    border-width: 2px;
    font-size: 1.6rem;
  }
`;

const card = css`
  display: flex;
  align-items: center;
  gap: 1.6rem;
  width: 100%;
  padding: 1rem 1.6rem 1rem 1rem;
  border: 1px solid ${LINE};
  border-radius: 12px;
  background: #fff;
  font-size: 1.5rem;
  line-height: 1.45;
  img {
    width: 13rem;
    height: 7.8rem;
    flex-shrink: 0;
    object-fit: cover;
    object-position: 50% 30%;
    border-radius: 8px;
    background: #e7ebf2;
  }
  /* can't be played yet */
  &.locked {
    background: #f3f5f9;
    color: ${SOFT};
    img {
      filter: grayscale(1);
      opacity: 0.5;
    }
  }
  .name {
    margin-bottom: 0.3rem;
    font-size: 2.4rem;
  }
  .line {
    display: block;
  }
  .paid {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.9rem;
    color: ${SOFT};
    b {
      color: #15803d;
    }
  }
  .note {
    flex-shrink: 0;
    color: ${SOFT};
    font-weight: bold;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: ${INK};
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 1rem;
    padding: 0.8rem 1rem 0.8rem 0.8rem;
    font-size: 1.35rem;
    img {
      width: 7.4rem;
      height: 6rem;
    }
    .name {
      font-size: 2rem;
    }
    .note {
      display: none;
    }
  }
`;
