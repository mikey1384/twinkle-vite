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

export const composerRowContainerClass = css`
  container-type: inline-size;
  container-name: composer-row;
  width: 100%;
`;

export const composerRowClass = css`
  display: flex;

  @media (max-width: 900px) {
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

  @container composer-row (max-width: 640px) {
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

// Unified warm golden Open Wand pill in non-AI chat composers (Group Chats &
// 1-on-1 DMs), matching CommentWandButton's golden Wand tokens and sibling
// chat composer button heights with a >=44px mobile touch target via ::after.
export const composerChatWandButtonClass = css`
  &&&& {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    height: 4rem;
    padding: 0 1.2rem;
    border-radius: var(--tw-radius-sm, 10px);
    border: 1px solid rgba(217, 119, 6, 0.34);
    background: var(--tw-wand-bg, #fef3c7);
    color: var(--tw-wand-ink, #92400e);
    font-family: 'Ubuntu', sans-serif, Arial, Helvetica;
    font-size: 1.4rem;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    box-shadow:
      0 1px 2px rgba(15, 23, 42, 0.08),
      0 8px 16px rgba(15, 23, 42, 0.08);
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      color 0.14s ease,
      opacity 0.14s ease;

    &::after {
      content: '';
      position: absolute;
      inset: -4px;
    }

    svg {
      color: var(--tw-wand-icon, #d97706);
      font-size: 1.55rem;
      flex-shrink: 0;
    }

    &:focus-visible {
      outline: 2px solid ${Color.logoBlue()};
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: var(--tw-wand-bg-hover, #fde68a);
        border-color: rgba(180, 83, 9, 0.45);
        color: #78350f;
      }
    }

    &:active:not(:disabled) {
      background: var(--tw-wand-bg-active, #fcd34d);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
      pointer-events: none;
    }

    @media (max-width: ${mobileMaxWidth}) {
      height: 36px;
      min-height: 36px;
      padding: 0 11px;
      border-radius: var(--tw-radius-sm, 10px);
      font-size: clamp(12px, 1.4rem, 14px);
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);

      svg {
        font-size: 14px;
      }
    }

    @media (max-width: 359px) {
      min-width: 36px;
      padding: 0;

      [data-wand-label] {
        display: none;
      }
    }

    @media (max-width: 340px) {
      min-width: 30px;
      height: 32px;
      min-height: 32px;
    }
  }
`;

export const composerAskLumineToggleClass = css`
  &&&& {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 0.65rem;
    height: 4rem;
    padding: 0 1.1rem;
    border-radius: var(--tw-radius-sm, 10px);
    border: 1px solid #dad9e9;
    background: #ffffff;
    color: #595078;
    font-family: 'Ubuntu', sans-serif, Arial, Helvetica;
    font-size: 1.35rem;
    font-weight: 700;
    line-height: 1;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    transition:
      background-color 0.14s ease,
      border-color 0.14s ease,
      color 0.14s ease,
      opacity 0.14s ease;

    &::after {
      content: '';
      position: absolute;
      inset: -4px;
    }

    &[aria-checked='true'] {
      background: #f0ebff;
      border-color: #bba5f2;
      color: #5d34b1;
    }

    &:focus-visible {
      outline: 2px solid ${Color.logoBlue()};
      outline-offset: 2px;
    }

    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: #f5f3ff;
        border-color: #c4b5fd;
        color: #5d34b1;
      }
      &[aria-checked='true']:hover:not(:disabled) {
        background: #e7ddff;
      }
    }

    &:active:not(:disabled) {
      transform: translateY(1px);
    }

    &:disabled {
      opacity: 0.5;
      cursor: default;
      pointer-events: none;
    }

    @media (max-width: ${mobileMaxWidth}) {
      height: 36px;
      min-height: 36px;
      padding: 0 9px;
      gap: 6px;
      font-size: clamp(11.5px, 1.3rem, 13px);
    }

    @media (max-width: 345px) {
      padding: 0 6px;
      gap: 5px;
      font-size: 11px;
    }

    @media (prefers-reduced-motion: reduce) {
      transition: none;
    }
  }
`;

export const composerAskLumineSwitchTrackClass = css`
  display: inline-flex;
  align-items: center;
  width: 28px;
  height: 16px;
  padding: 2px;
  border-radius: 999px;
  background: #bdc3d1;
  flex-shrink: 0;
  transition: background-color 0.14s ease;

  &[data-checked='true'] {
    background: #7650d4;
  }

  &::after {
    content: '';
    width: 12px;
    height: 12px;
    border-radius: 999px;
    background: #ffffff;
    box-shadow: 0 1px 3px rgba(40, 51, 78, 0.22);
    transition: transform 0.14s ease;
  }

  &[data-checked='true']::after {
    transform: translateX(12px);
  }

  @media (prefers-reduced-motion: reduce) {
    transition: none;
    &::after {
      transition: none;
    }
  }
`;

export const composerAskLumineBannerClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.6rem 0.9rem;
  margin: 0 0 0.65rem;
  padding: 0.65rem 0.95rem;
  border-radius: 10px;
  background: #f0ecff;
  border: 1px solid #ddd6fe;
  color: #5b3da8;
  font-size: 1.25rem;
  line-height: 1.35;

  &[data-tone='warn'] {
    background: #fff4eb;
    border-color: #fed7aa;
    color: #9a3412;
  }

  @media (max-width: ${mobileMaxWidth}) {
    margin: 0 0 0.5rem;
    padding: 0.55rem 0.8rem;
    font-size: 1.2rem;
  }
`;

export const composerAskLumineBannerTextClass = css`
  flex: 1 1 16rem;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    flex: 1 1 100%;
  }
`;

export const composerAskLumineBannerActionsClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-left: auto;
`;

export const composerAskLumineActionBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 28px;
  padding: 0.2rem 0.75rem;
  border-radius: 8px;
  border: 1px solid #c4b5fd;
  background: #ffffff;
  color: #5b3da8;
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  touch-action: manipulation;

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: #f5f3ff;
    }
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
    padding: 0.45rem 0.9rem;
  }
`;

export const composerAskLumineDismissBtnClass = css`
  ${composerAskLumineActionBtnClass};
  min-width: 28px;
  padding: 0.2rem 0.55rem;
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-width: 44px;
    min-height: 44px;
    padding: 0;
  }
`;

export const composerAskRunnerMenuClass = css`
  position: absolute;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 80;
  min-width: 21rem;
  max-width: min(26rem, calc(100vw - 2rem));
  padding: 0.45rem;
  border-radius: 10px;
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 10px 26px rgba(15, 23, 42, 0.16);
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

export const composerAskRunnerMenuItemClass = css`
  ${composerAskLumineActionBtnClass};
  width: 100%;
  justify-content: space-between;
  border-color: transparent;
  &[data-selected='true'] {
    border-color: #7650d4;
    background: #f5f3ff;
  }
`;
