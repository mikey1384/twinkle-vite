import React from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

export const LEVELS = [1, 2, 3, 4, 5];

export function Head({ title }: { title: string }) {
  return (
    <div className={head}>
      <Link to="/">Back</Link>
      <h1>{title}</h1>
    </div>
  );
}

export function LevelPicker({
  level,
  disabled,
  onPick
}: {
  level: number;
  disabled?: boolean;
  onPick: (level: number) => void;
}) {
  return (
    <div className={levels} role="group" aria-label="Level">
      {LEVELS.map((one) => (
        <button
          key={one}
          type="button"
          aria-pressed={one === level}
          disabled={disabled}
          onClick={() => onPick(one)}
        >
          Level {one}
        </button>
      ))}
    </div>
  );
}

// #App scrolls on a computer; on a phone the page itself does
export function toTop() {
  document.getElementById('App')?.scrollTo(0, 0);
  window.scrollTo(0, 0);
}

export const messageOf = (error: any) =>
  error?.response?.data?.error ||
  (error?.code && error?.message) ||
  'That didn’t work. Please try again.';

const head = css`
  margin-bottom: 2rem;
  h1 {
    margin: 0.4rem 0 0;
  }
`;
const levels = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-bottom: 2rem;
  button {
    padding: 0.8rem 1.6rem;
    border: 1px solid var(--ui-border);
    border-radius: 999px;
    background: #fff;
    font-size: 1.5rem;
    font-weight: 700;
    color: inherit;
    cursor: pointer;
    &[aria-pressed='true'] {
      border-color: #418cec;
      background: #418cec;
      color: #fff;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.6rem;
    button {
      padding: 0.8rem 1.2rem;
    }
  }
`;
