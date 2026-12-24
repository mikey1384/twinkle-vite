import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { exploreArt } from '~/containers/MissionPage/Main/MissionModule/MemberMission/content';
import type { MemberMissionState } from '~/containers/MissionPage/Main/MissionModule/MemberMission/api';
import { INK, LINE, SOFT, SUN, pressable } from './styles';

// what this page last showed as done, so a newly finished picture lights up once
const shown: { userId: number; done: string[] } = { userId: 0, done: [] };

const picture = css`
  display: block;
  position: relative;
  height: 9rem;
  margin-bottom: 0.7rem;
  border: 2px solid #aeb7c6;
  border-radius: 8px;
  overflow: hidden;
  background: #e7ebf2;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    filter: grayscale(1);
    opacity: 0.5;
  }
  &.done,
  &.next {
    border-color: ${INK};
    img {
      filter: none;
      opacity: 1;
    }
  }
  &.next {
    outline: 4px solid ${SUN};
  }
  @keyframes missionWake {
    from {
      filter: grayscale(1);
      opacity: 0.5;
    }
    40% {
      filter: grayscale(1) brightness(1.7);
      opacity: 1;
    }
    to {
      filter: none;
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    &.woke img {
      animation: missionWake 1.1s ease-out;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-row: 1 / 3;
    height: 5.6rem;
    margin: 0;
    &.next {
      outline-width: 3px;
    }
  }
`;

// Explore Twinkle's chapters as pictures. Grey ones are still to do.
export default function ChapterPath({
  explore,
  nextKey,
  userId,
  onOpen
}: {
  explore: MemberMissionState;
  nextKey: string;
  userId: number;
  onOpen: (key: string) => void;
}) {
  const done = explore.chapters
    .filter((chapter) => chapter.completed)
    .map((chapter) => chapter.key);
  const doneKeys = done.join();
  const [woke, setWoke] = useState<string[]>([]);
  useEffect(() => {
    if (shown.userId === userId) {
      const fresh = done.filter((key) => !shown.done.includes(key));
      if (fresh.length) setWoke(fresh);
    }
    shown.userId = userId;
    shown.done = done;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKeys, userId]);

  // one row up to eight pictures, then two even rows
  const total = explore.chapters.length;
  const columns = total > 8 ? Math.ceil(total / 2) : total || 1;

  return (
    <ol
      className={css`
        display: grid;
        grid-template-columns: repeat(${columns}, minmax(0, 1fr));
        gap: 1rem;
        margin: 1.4rem 0 0;
        padding: 0;
        list-style: none;
        @media (max-width: ${mobileMaxWidth}) {
          grid-template-columns: minmax(0, 1fr);
          gap: 0;
          margin-top: 1rem;
        }
      `}
    >
      {explore.chapters.map((chapter) => {
        const { opens } = chapter;
        const opensSomething =
          !!opens &&
          !!chapter.feature &&
          explore.lockedFeatures.includes(chapter.feature);
        return (
          <li key={chapter.key}>
            <button
              type="button"
              onClick={() => onOpen(chapter.key)}
              className={`${pressable} ${css`
                display: block;
                width: 100%;
                border: 0;
                background: none;
                font-size: 1.35rem;
                line-height: 1.3;
                @media (max-width: ${mobileMaxWidth}) {
                  display: grid;
                  grid-template-columns: 5.6rem minmax(0, 1fr);
                  column-gap: 1.2rem;
                  align-items: center;
                  padding: 0.7rem 0;
                  border-bottom: 1px solid ${LINE};
                  font-size: 1.5rem;
                }
              `}`}
            >
              <span
                className={`${picture} ${chapter.completed ? 'done' : chapter.key === nextKey ? 'next' : ''} ${woke.includes(chapter.key) ? 'woke' : ''}`}
              >
                <img src={exploreArt(chapter.key)} alt="" loading="lazy" />
                {chapter.completed && (
                  <Icon
                    icon="check-circle"
                    style={{
                      position: 'absolute',
                      right: '0.4rem',
                      bottom: '0.4rem',
                      fontSize: '2.1rem',
                      color: '#28b62c',
                      background: '#fff',
                      borderRadius: '50%'
                    }}
                  />
                )}
              </span>
              <b
                className={css`
                  display: block;
                  @media (max-width: ${mobileMaxWidth}) {
                    align-self: end;
                  }
                `}
              >
                {chapter.title}
              </b>
              <span
                className={css`
                  display: block;
                  color: ${SOFT};
                  @media (max-width: ${mobileMaxWidth}) {
                    align-self: start;
                    font-size: 1.35rem;
                  }
                `}
              >
                {chapter.completed
                  ? 'Done'
                  : opensSomething
                    ? opens
                    : `${addCommasToNumber(chapter.xp)} XP`}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
