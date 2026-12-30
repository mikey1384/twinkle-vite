import { css, keyframes } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { INK, LINE } from '~/containers/Mission/Main/styles';

export const card = css`
  background: #fff;
  color: ${INK};
  border: 1px solid ${LINE};
  border-radius: 10px;
  overflow: hidden;
  margin-top: 1rem;
  /* clears the fixed header when a chapter is scrolled to */
  scroll-margin-top: 6rem;
  &.open {
    border: 2px solid ${INK};
  }
`;

// looks like a button; the whole row is the real one
export const startLabel = css`
  flex-shrink: 0;
  padding: 0.8rem 1.8rem;
  border-radius: 12px;
  background: var(--tw-accent, #418ceb);
  box-shadow: 0 2px 0 var(--tw-accent-lip, #2563b8);
  color: var(--tw-accent-fg, #fff);
  font-size: 1.6rem;
  font-weight: bold;
`;

export const cardHead = css`
  display: flex;
  align-items: center;
  gap: 1.2rem;
  width: 100%;
  padding: 1.3rem 1.8rem;
  border: 0;
  background: none;
  font-family: inherit;
  text-align: left;
  color: ${Color.black()};
  cursor: pointer;
  &:disabled {
    cursor: default;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.3rem 1.2rem;
  }
`;

export const cardTitle = css`
  font-family: MissionTitle, Impact, sans-serif;
  font-size: 2.4rem;
  letter-spacing: 0.03em;
  line-height: 1.15;
`;

export const sub = css`
  display: block;
  margin-top: 0.3rem;
  font-size: 1.4rem;
  color: ${Color.darkerGray()};
`;

const settle = keyframes`
  from { opacity: 0; transform: translateY(-0.6rem); }
`;

export const body = css`
  animation: ${settle} 0.32s ease-out;
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
  padding: 1.8rem 2rem 2.2rem;
  font-size: 1.6rem;
  line-height: 1.6;
  color: ${Color.darkerGray()};
  p {
    margin: 0 0 1.2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.5rem 1.2rem 2rem;
  }
`;

export const row = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  align-items: center;
`;

export const field = css`
  box-sizing: border-box;
  width: 100%;
  padding: 1rem 1.2rem;
  border: 2px solid #b8c0cf;
  border-radius: 8px;
  background: #fff;
  font-family: inherit;
  font-size: 1.7rem;
  line-height: 1.5;
  color: ${Color.black()};
  &:focus-visible {
    outline: 3px solid ${Color.logoBlue(0.5)};
    border-color: ${Color.logoBlue()};
  }
`;

export const magicWord = css`
  display: inline-block;
  max-width: 100%;
  padding: 0.6rem 1.2rem;
  border: 2px dashed #c9861f;
  border-radius: 8px;
  background: #fff6c9;
  color: #3a2600;
  font-size: 1.8rem;
  font-weight: 700;
  overflow-wrap: anywhere;
  user-select: text;
  -webkit-user-select: text;
  -webkit-touch-callout: default;
`;

export const tile = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 6.4rem;
  height: 6.4rem;
  padding: 0;
  border: 3px solid #0b0a1f;
  border-radius: 8px;
  background: #1d3f8f;
  cursor: pointer;
  &[aria-pressed='true'] {
    background: #0b0a1f;
    border-color: #ffe12a;
  }
  &:focus-visible {
    outline: 3px solid ${Color.logoBlue(0.6)};
    outline-offset: 2px;
  }
`;

export const choice = css`
  overflow-wrap: anywhere;
  display: block;
  width: 100%;
  margin-top: 0.8rem;
  padding: 1rem 1.4rem;
  border: 2px solid #c9d0dc;
  border-radius: 8px;
  background: #fff;
  font-family: inherit;
  font-size: 1.6rem;
  text-align: left;
  color: ${Color.black()};
  cursor: pointer;
  &[aria-checked='true'] {
    border-color: ${Color.logoBlue()};
    background: ${Color.logoBlue(0.1)};
    font-weight: 700;
  }
  /* the one to change */
  &[data-odd] {
    border-color: #d9480f;
    background: #fff1e8;
  }
  &:focus-visible {
    outline: 3px solid ${Color.logoBlue(0.5)};
  }
`;

export const oddWhy = css`
  display: block;
  margin-top: 0.2rem;
  font-size: 1.5rem;
  font-weight: 600;
  color: #a8320a;
`;

export const tickBox = css`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 2.4rem;
  height: 2.4rem;
  border: 2px solid #9aa5b8;
  border-radius: 6px;
  font-size: 1.3rem;
  color: #fff;
  [aria-checked='true'] > & {
    border-color: ${Color.logoBlue()};
    background: ${Color.logoBlue()};
  }
  [data-odd] > & {
    border-color: #d9480f;
    background: #d9480f;
  }
`;

export const message = css`
  min-height: 2.6rem;
  margin: 1.2rem 0 0 !important;
  font-weight: 700;
`;

export const makerBody = css`
  overflow-wrap: anywhere;
  h2, h3 { display: block; margin: 1.6rem 0 1rem; color: ${INK}; }
  h2 { margin-top: 0; }
  button { max-width: 100%; white-space: normal; }
  button span { white-space: normal; min-width: 0; }
  code { user-select: all; font-size: 1.4rem; }
  label { display: block; margin-top: 1rem; }
  > div + button { margin-top: 1rem; }
  div + p, label + p, label + button, button + p { margin-top: 1rem; }
`;

export const stages = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  @media (max-width: 520px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  margin: 0 0 1.5rem;
  padding: 0;
  list-style: decimal;
  gap: 0.4rem;
  li {
    list-style-position: inside;
    text-align: center;
    text-transform: capitalize;
    padding: 0.6rem;
    background: #edf1f6;
    border-radius: 6px;
    font-size: 1.5rem;
  }
  [aria-current] {
    background: ${INK};
    color: white;
    font-weight: bold;
  }
`;
