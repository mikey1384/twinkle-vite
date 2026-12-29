import React from 'react';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import { Color, mobileMaxWidth } from '~/constants/css';

export default function GoBack({
  to,
  style,
  text
}: {
  to: string;
  style?: React.CSSProperties;
  text: string;
}) {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      style={style}
      className={css`
        display: inline-flex;
        align-items: center;
        gap: 0.8rem;
        min-width: 0;
        min-height: 4.4rem;
        padding: 0;
        border: 0;
        background: none;
        font-family: inherit;
        font-size: 1.8rem;
        font-weight: bold;
        text-align: left;
        color: ${Color.black()};
        cursor: pointer;
        &:focus-visible {
          outline: 3px solid #1f6fd1;
          outline-offset: 3px;
        }
        @media (hover: hover) and (pointer: fine) {
          &:hover {
            text-decoration: underline;
          }
        }
        @media (max-width: ${mobileMaxWidth}) {
          font-size: 1.7rem;
        }
      `}
      onClick={() => navigate(to)}
    >
      <Icon icon="arrow-left" /> {text}
    </button>
  );
}
