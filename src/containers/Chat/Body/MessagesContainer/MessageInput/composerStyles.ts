import { css, keyframes } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';

const glowPulse = keyframes`
  0%, 100% {
    box-shadow: 0 0 0 1px rgba(255, 203, 50, 0.24);
  }
  50% {
    box-shadow: 0 0 0 2px rgba(255, 203, 50, 0.44);
  }
`;

export const composerGlowButtonClass = css`
  &&& {
    position: relative;
    overflow: visible;
    background: ${Color.gold(0.2)};
    border-color: ${Color.darkGold()};
    color: ${Color.darkAmber()};
    box-shadow: 0 0 0 2px ${Color.gold(0.28)};
    animation: ${glowPulse} 1.8s ease-in-out infinite;
  }

  @media (hover: hover) and (pointer: fine) {
    &&&:hover {
      background: ${Color.gold(0.28)};
      border-color: ${Color.darkGold()};
      color: ${Color.darkAmber()};
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &&& {
      animation: none;
    }
  }
`;

export const composerRowClass = css`
  display: flex;

  @media (max-width: ${mobileMaxWidth}) {
    &[data-composer-layout='inline'] {
      align-items: center;
    }

    &[data-composer-layout='stacked'] {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-rows: auto auto;
      column-gap: 6px;
      row-gap: 6px;
      align-items: end;
    }

    &[data-composer-layout='stacked'][data-has-send='true'] {
      grid-template-columns: auto minmax(0, 1fr) auto;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='input'] {
      grid-row: 1;
      grid-column: 1 / -1;
      min-width: 0;
    }

    &[data-composer-layout='stacked'][data-has-send='true']
      > [data-composer-area='input'] {
      grid-column: 1 / 3;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='input'] > div {
      margin-right: 0 !important;
    }

    &[data-composer-layout='stacked']
      > [data-composer-area='input']
      > [role='alert'] {
      right: 0;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='send'] {
      grid-row: 1;
      grid-column: 3;
      margin: 0 !important;
      align-self: end;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='send'] > button {
      min-width: 40px;
      min-height: 40px;
      padding: 0 10px;
      border-radius: 10px;
      font-size: clamp(13px, 1.75rem, 17px);
    }

    &[data-composer-layout='stacked'] > [data-composer-area='left'] {
      grid-row: 2;
      grid-column: 1;
      justify-self: start;
      align-self: center;
      margin: 0 !important;
      gap: 8px;
    }

    &[data-composer-layout='stacked'] [data-composer-area='right'] {
      grid-row: 2;
      grid-column: 2 / -1;
      justify-self: end;
      align-self: center;
      margin: 0 !important;
      gap: 8px;
      min-width: 0;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='left'] > button,
    &[data-composer-layout='stacked'] [data-composer-area='right'] > button {
      min-width: 36px;
      min-height: 36px;
      padding: 0 8px;
      margin-left: 0 !important;
      border-radius: 10px;
      font-size: clamp(12px, 1.75rem, 16px);
    }

    &[data-composer-layout='stacked']
      > [data-composer-area='left']
      > button:not(.${composerGlowButtonClass}),
    &[data-composer-layout='stacked']
      [data-composer-area='right']
      > button:not(.${composerGlowButtonClass}) {
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
    }
  }

  @media (max-width: 340px) {
    &[data-composer-layout='stacked'] > [data-composer-area='left'],
    &[data-composer-layout='stacked'] [data-composer-area='right'] {
      gap: 4px;
    }

    &[data-composer-layout='stacked'] > [data-composer-area='left'] > button,
    &[data-composer-layout='stacked'] [data-composer-area='right'] > button {
      min-width: 30px;
      min-height: 32px;
      padding: 0 5px;
      font-size: clamp(11px, 1.5rem, 14px);
    }
  }
`;

export const composerGlowDotClass = css`
  position: absolute;
  top: -2px;
  right: -2px;
  z-index: 1;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: ${Color.darkGold()};
  border: 2px solid var(--chat-side-bg, #f8fafc);
  pointer-events: none;
`;

export const composerSrOnlyClass = css`
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
`;
