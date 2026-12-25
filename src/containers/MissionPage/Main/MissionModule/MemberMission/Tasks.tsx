import React from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { missionGuide } from '~/helpers/featureGates';
import Icon from '~/components/Icon';
import { startWelcomeTour } from '~/containers/App/WelcomeTour/store';
import { INK, LINE, SOFT, pressable } from '~/containers/Mission/Main/styles';
import { startLabel } from './styles';
import type { ChapterTask } from './api';

const rowCls = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  width: 100%;
  min-height: 6rem;
  padding: 1rem 1.2rem;
  border: 2px solid ${LINE};
  border-radius: 10px;
  background: #fff;
  color: ${INK};
  font-size: 1.7rem;
  font-weight: 700;
  line-height: 1.4;
`;
const openRow = css`
  &:active {
    background: #eef4ff;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: ${INK};
      background: #f5f8ff;
    }
  }
`;

export const taskDone = (task: ChapterTask) => task.count >= task.goal;

// The whole row is the button: a kid presses the words, not the small "Go".
// With `guide`, Zero or Ciel walks them through it (App/WelcomeTour).
export default function Tasks({
  tasks,
  guide,
  onGo
}: {
  tasks: ChapterTask[];
  guide?: string;
  // it is on this same page
  onGo?: () => void;
}) {
  const navigate = useNavigate();
  return (
    <ul
      className={css`
        display: grid;
        gap: 0.8rem;
        margin: 0 0 1.6rem;
        padding: 0;
        list-style: none;
      `}
    >
      {tasks.map((task) => {
        const done = taskDone(task);
        const words = (
          <>
            <Icon
              icon={done ? 'check-circle' : ['far', 'circle']}
              style={{ fontSize: '2rem', color: done ? '#1c8a35' : SOFT }}
            />
            <span style={{ flex: 1, minWidth: 0 }}>
              {task.label}
              {task.goal > 1 ? ` (${task.count}/${task.goal})` : ''}
            </span>
          </>
        );
        return (
          <li key={task.key}>
            {done ? (
              <div className={rowCls}>
                {words}
                <span style={{ color: '#1c6b2d' }}>Done</span>
              </div>
            ) : (
              <button
                type="button"
                className={`${pressable} ${rowCls} ${openRow}`}
                onClick={() =>
                  onGo
                    ? onGo()
                    : guide
                    ? startWelcomeTour({ topic: guide, task: task.key, tasks, guide: missionGuide() })
                    : navigate(task.path)
                }
              >
                {words}
                <span className={startLabel}>Go</span>
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
