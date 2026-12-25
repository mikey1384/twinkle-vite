import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

// An on and off switch across a whole row, with its words
export const switchClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.3rem;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  background: #f8fafc;
  color: #1e293b;
  text-align: left;
  cursor: pointer;
  strong,
  small {
    display: block;
  }
  strong {
    font-size: 1.35rem;
  }
  small {
    margin-top: 0.3rem;
    font-size: 1.15rem;
    color: #475569;
  }
  i {
    position: relative;
    flex-shrink: 0;
    width: 4.2rem;
    height: 2.4rem;
    border-radius: 999px;
    background: #94a3b8;
  }
  i::after {
    content: '';
    position: absolute;
    top: 0.3rem;
    left: 0.3rem;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    background: #fff;
    transition: transform 160ms ease;
  }
  i[data-on='true'] {
    background: #2563eb;
  }
  i[data-on='true']::after {
    transform: translateX(1.8rem);
  }
  &:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    i::after {
      transition: none;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    small {
      font-size: 1.4rem;
    }
  }
`;
