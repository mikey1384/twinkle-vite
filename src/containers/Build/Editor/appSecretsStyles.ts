import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import { BUILD_WORKSPACE_COMPACT_MEDIA_QUERY } from './constants';

// An absolute grid item measures only the workspace's last (preview) column.
// showModal keeps the live iframe below the sheet and restores keyboard focus.
export const anchorClass = css`
  position: absolute;
  inset: 0;
  grid-column: -2 / -1;
  pointer-events: none;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    position: fixed;
  }
`;

export const sheetClass = css`
  position: fixed;
  inset: auto;
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 10px;
  max-width: none;
  max-height: none;
  overflow: hidden;
  color: #202a43;
  background: #fff;
  font-size: 1.5rem;
  line-height: 1.46;
  overflow-wrap: anywhere;
  box-shadow: 0 8px 36px #12295117;
  &[open] {
    display: flex;
    flex-direction: column;
  }
  &::backdrop {
    background: #14234024;
  }
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    border-radius: 0;
  }
  * {
    box-sizing: border-box;
    min-width: 0;
  }
  h2,
  h3,
  p {
    margin: 0;
    line-height: 1.4;
  }
  h2 {
    font-size: 2.3rem;
    letter-spacing: -0.5px;
  }
  h3 {
    font-size: 1.7rem;
  }
  p {
    color: #55647c;
    font-size: 1.5rem;
  }
  button,
  input,
  select {
    font: inherit;
    color: inherit;
    border: 1px solid #d7deea;
    border-radius: 9px;
    min-height: 40px;
    padding: 8px 12px;
    background: #fff;
    max-width: 100%;
    &:focus-visible {
      outline: 3px solid ${Color.logoBlue(0.42)};
      outline-offset: 2px;
    }
  }
  button {
    cursor: pointer;
    font-weight: 650;
    white-space: normal;
    &:hover {
      border-color: #98b7e5;
      background: ${Color.logoBlue(0.06)};
    }
    &:disabled {
      opacity: 0.55;
      cursor: default;
    }
    &.primary {
      background: #235bdd;
      color: white;
      border-color: #194fc9;
      box-shadow: 0 2px 0 #163fa9;
    }
    &.primary:hover {
      background: ${Color.darkBlue()};
    }
    &.subtle {
      color: ${Color.darkBlue()};
      border-color: transparent;
    }
    &.danger {
      color: #ad3039;
    }
    &.danger.primary {
      background: #b42c39;
      border-color: #9a2531;
      color: white;
      box-shadow: none;
    }
  }
  fieldset {
    padding: 0;
    margin: 0;
    border: none;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }
  .spread {
    justify-content: space-between;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .toolbar {
    padding: max(8px, env(safe-area-inset-top)) 14px 8px;
    border-bottom: 1px solid #dce2ec;
    background: #fbfcff;
  }
  .scroll {
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .body {
    width: min(100%, 660px);
    margin: auto;
    padding: clamp(16px, 3vw, 32px) clamp(16px, 3vw, 32px)
      max(24px, env(safe-area-inset-bottom));
  }
  .trust,
  .notice,
  [role='alert'] {
    padding: 12px 14px;
    border-radius: 10px;
  }
  .trust {
    background: #eaf8f3;
    color: #116953;
  }
  .trust p {
    color: #2c635a;
    margin-top: 4px;
  }
  .notice {
    color: ${Color.darkerOceanBlue()};
    background: ${Color.logoBlue(0.09)};
  }
  [role='alert'] {
    color: #9b2436;
    background: #fff0f2;
  }
  .empty {
    text-align: center;
    border: 1px dashed #c2ccdd;
    border-radius: 10px;
    padding: 24px 16px 14px;
  }
  .empty svg {
    color: #235bdd;
    font-size: 24px;
    margin-bottom: 8px;
  }
  .empty p {
    margin: 6px auto;
    max-width: 385px;
  }
  article {
    padding: 16px;
    border-radius: 10px;
    border: 1px solid #dce2ec;
  }
  code {
    color: #223151;
    font-weight: 700;
    font-size: 1.5rem;
    background: none;
    padding: 0;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .mask {
    letter-spacing: 2px;
    color: #536078;
  }
  .state {
    color: #116953;
    font-size: 1.4rem;
    font-weight: 700;
  }
  .paused {
    color: #855411;
  }
  label {
    display: grid;
    gap: 6px;
    font-size: 1.5rem;
    font-weight: 650;
    margin: 0;
  }
  input,
  select {
    width: 100%;
    font-size: 16px;
    font-weight: 400;
    padding: 10px;
  }
  input[readonly] {
    background: #f5f7fb;
    color: ${Color.blueGray()};
  }
  .hint {
    font-size: 1.4rem;
    color: #56647b;
    font-weight: 400;
  }
  @media (max-width: 440px) {
    .toolbar {
      padding-inline: 5px 14px;
    }
    article {
      padding: 12px;
    }
    button {
      padding-inline: 10px;
    }
  }
`;
