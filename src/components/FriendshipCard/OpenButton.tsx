import React from 'react';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';

// Opens the card. One more pill beside "Lv 12" and "Since 2024".
export default function OpenButton({
  size,
  onClick
}: {
  size: 'cover' | 'popup';
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={cx(
        pillClass,
        size === 'cover'
          ? css`
              padding: 0.35rem 0.95rem;
              font-size: 1.3rem;
              box-shadow: 0 1px 2px rgba(15, 23, 42, 0.18);
            `
          : css`
              padding: 0.15rem 0.7rem;
              font-size: 1.1rem;
            `
      )}
      onClick={onClick}
    >
      <Icon icon="heart" />
      Friendship card
    </button>
  );
}

const pillClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
  width: fit-content;
  border: 1px solid #fbcfe8;
  border-radius: 999px;
  background: #fff1f7;
  color: #9d174d;
  font-family: var(--tw-font-ui, inherit);
  font-weight: 700;
  line-height: 1.2;
  white-space: nowrap;
  text-shadow: none;
  cursor: pointer;
  svg {
    font-size: 0.85em;
    color: #db2777;
  }
  /* a slim pill, with room for a finger */
  &::after {
    content: '';
    position: absolute;
    inset: -0.9rem -0.3rem;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #fce7f3;
      border-color: #f9a8d4;
    }
  }
  &:focus-visible {
    outline: 2px solid #db2777;
    outline-offset: 2px;
  }
`;
