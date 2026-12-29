import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { exploreArt } from '~/containers/MissionPage/Main/MissionModule/MemberMission/content';
import type { MemberMissionState } from '~/containers/MissionPage/Main/MissionModule/MemberMission/api';
import { INK, LINE, SOFT, SUN, pressable } from './styles';

// what this page last showed as done, so a newly finished chapter gets its check once
const shown: { userId: number; done: string[] } = { userId: 0, done: [] };

const picture = css`
  display: block;
  position: relative;
  height: 7.6rem;
  margin-bottom: 0.6rem;
  border: 1px solid ${LINE};
  border-radius: 8px;
  background: #e7ebf2;
  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: 7px;
  }
  &.next {
    outline: 4px solid ${SUN};
  }
  /* can't be played yet */
  &.locked img {
    filter: grayscale(1);
    opacity: 0.5;
  }
  .mark {
    position: absolute;
    right: 0.4rem;
    bottom: 0.4rem;
    font-size: 2.1rem;
    color: ${INK};
    background: #fff;
    border-radius: 50%;
  }
  .check {
    color: #16a34a;
  }
  .lock,
  .play {
    width: 1.2rem;
    height: 1.2rem;
    padding: 0.45rem;
    box-sizing: content-box;
  }
  .lock {
    color: ${SOFT};
  }
  @keyframes chapterCheck {
    0% {
      transform: scale(3);
      opacity: 0;
    }
    60% {
      transform: scale(0.8);
      opacity: 1;
    }
    100% {
      transform: none;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    &.woke .check {
      animation: chapterCheck 0.5s 0.35s ease-out backwards;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-row: 1 / 3;
    height: 5rem;
    margin: 0;
    &.next {
      outline-width: 3px;
    }
    .mark {
      right: 0.2rem;
      bottom: 0.2rem;
      font-size: 1.8rem;
    }
    .lock,
    .play {
      width: 1.1rem;
      height: 1.1rem;
      padding: 0.35rem;
    }
  }
`;

// Explore Twinkle's chapters, inside the mission's own panel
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
    <div
      className={css`
        padding: 1.6rem 2.6rem 2.2rem;
        border-top: 1px solid ${LINE};
        @media (max-width: ${mobileMaxWidth}) {
          padding: 1.3rem 1.4rem 0.6rem;
        }
      `}
    >
      <p style={{ margin: 0, fontSize: '1.5rem', fontWeight: 'bold' }}>
        {total} chapters in this mission. {done.length} done.
      </p>
      <ol
        className={css`
          display: grid;
          grid-template-columns: repeat(${columns}, minmax(0, 1fr));
          gap: 1rem;
          margin: 1.2rem 0 0;
          padding: 0;
          list-style: none;
          @media (max-width: ${mobileMaxWidth}) {
            grid-template-columns: minmax(0, 1fr);
            gap: 0;
            margin-top: 0.6rem;
          }
        `}
      >
        {explore.chapters.map((chapter, number) => {
          const { opens } = chapter;
          const locked = !!chapter.blocked && !chapter.completed;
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
                  className={`${picture} ${chapter.key === nextKey ? 'next' : ''} ${woke.includes(chapter.key) ? 'woke' : ''} ${locked ? 'locked' : ''}`}
                >
                  <img src={exploreArt(chapter.key)} alt="" loading="lazy" />
                  <Icon
                    icon={chapter.completed ? 'check-circle' : locked ? 'lock' : 'play'}
                    className={`mark ${chapter.completed ? 'check' : locked ? 'lock' : 'play'}`}
                  />
                </span>
                <b
                  className={css`
                    display: block;
                    color: ${locked ? SOFT : INK};
                    @media (max-width: ${mobileMaxWidth}) {
                      align-self: end;
                    }
                  `}
                >
                  {number + 1}. {chapter.title}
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
                    : locked
                      ? 'Locked'
                    : opensSomething
                      ? opens
                      : `${addCommasToNumber(chapter.xp)} XP`}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
