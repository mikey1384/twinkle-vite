import React from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import { startWelcomeTour } from '~/containers/App/WelcomeTour/store';
import { Color } from '~/constants/css';
import type { ChapterTask } from './api';

export default function Tasks({ tasks }: { tasks: ChapterTask[] }) {
  const navigate = useNavigate();
  return (
    <ul
      className={css`
        list-style: none;
        margin: 0 0 1.6rem;
        padding: 0;
        border-top: 1px solid var(--ui-border);
        li {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 0.8rem 1.2rem;
          padding: 1.1rem 0;
          border-bottom: 1px solid var(--ui-border);
        }
      `}
    >
      {tasks.map((task) => {
        const done = task.count >= task.goal;
        return (
          <li key={task.key}>
            <Icon
              icon={done ? 'check-circle' : ['far', 'circle']}
              style={{ fontSize: '2rem', color: done ? '#1c8a35' : Color.gray() }}
            />
            <span style={{ flex: 1, minWidth: '16rem', color: Color.black(), fontWeight: 700 }}>
              {task.label}
              {task.goal > 1 ? ` (${task.count}/${task.goal})` : ''}
            </span>
            {done ? (
              <span style={{ color: '#1c6b2d', fontWeight: 700 }}>Done</span>
            ) : (
              <Button color="logoBlue" variant="soft" onClick={() => (task.key === 'make' ? startWelcomeTour({ stopKey: 'lumine' }) : navigate(task.path))}>
                Go
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
