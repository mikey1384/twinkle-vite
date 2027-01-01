import { css } from '@emotion/css';

// Warm, calm Twinkle Creative Club workspace shell tokens.
// Contrast verified >= 4.5:1 WCAG AA for all interactive labels and icons.
export const ARTIFACT_WORKSPACE_TOKENS = {
  railBg: '#f7f9fc',
  stageBg: '#ffffff',
  border: '#dce2eb',
  divider: '#e4e8ef',
  railBorder: '#e0e5ee',
  textPrimary: '#192332',
  textSecondary: '#435367',
  accent: '#1f5bb5',
  accentHoverBg: '#edf2f8',
  accentSoftBg: '#e8f1fe',
  accentSoftBorder: '#c5dafc',
  accentFocus: '#418ceb',
  gripIdle: '#c7d0df',
  errorText: '#a72a2a',
  errorBg: '#fef2f2',
  errorBorder: '#fecaca',
  backdrop: '#f7f9fc',
  mobileShade: 'rgba(16, 28, 53, 0.38)'
};

// Line one: History, reload, the title and the window buttons. Line two: the
// tabs, then the actions (which take a third line only if they can't fit).
const twoLineBarStyles = `
  .bar-title-group {
    /* leaves room for the four buttons beside it, and for nothing else */
    flex-basis: calc(100% - 270px);
  }
  .aw-tabs {
    order: 1;
    flex: 0 1 auto;
    width: auto;
  }
  .aw-tab-btn {
    flex: none;
  }
  .aw-header-actions {
    order: 2;
    margin-left: auto;
    button {
      min-height: 36px;
    }
  }
  .aw-tab-btn svg {
    display: none;
  }
`;

const sharedChromeStyles = `
  &,
  & * {
    box-sizing: border-box;
  }
  color: ${ARTIFACT_WORKSPACE_TOKENS.textPrimary};
  font:
    normal 1.4rem/1.45 -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    sans-serif;
  text-align: left;

  .aw-tool-btn,
  .aw-expand-btn,
  .aw-tab-btn,
  .aw-mobile-trigger,
  .aw-actions button,
  .aw-options button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    color: ${ARTIFACT_WORKSPACE_TOKENS.textSecondary};
    background: transparent;
    border: 0;
    cursor: pointer;
    font: inherit;
    font-weight: 550;
    min-width: 42px;
    min-height: 42px;
    border-radius: 10px;
    padding: 0 10px;
    white-space: nowrap;
    font-size: 1.4rem;
    > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }
    svg {
      flex-shrink: 0;
    }
    @media (hover: hover) and (pointer: fine) {
      &:hover:not(:disabled) {
        background: ${ARTIFACT_WORKSPACE_TOKENS.accentHoverBg};
        color: ${ARTIFACT_WORKSPACE_TOKENS.textPrimary};
      }
    }
    &:active:not(:disabled) {
      background: #e2eaf4;
      color: ${ARTIFACT_WORKSPACE_TOKENS.textPrimary};
    }
    &:disabled {
      opacity: 0.4;
      cursor: default;
    }
    &:focus-visible {
      outline: 2px solid ${ARTIFACT_WORKSPACE_TOKENS.accentFocus};
      outline-offset: -2px;
    }
  }

  .preview {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    flex: 1;
    background: ${ARTIFACT_WORKSPACE_TOKENS.stageBg};
  }

  .bar,
  .actions {
    display: flex;
    align-items: center;
    padding: 5px 8px;
    flex: none;
  }

  .bar {
    gap: 4px;
    border-bottom: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.divider};
    background: ${ARTIFACT_WORKSPACE_TOKENS.stageBg};
  }

  /* The conversation rail can leave a narrow stage even on desktop. */
  .bar:has(.aw-history-btn) {
    container-type: inline-size;
    flex-wrap: wrap;
    .aw-tool-btn {
      min-width: 44px;
      min-height: 44px;
      flex-shrink: 0;
    }
    @container (max-width: 800px) {
      ${twoLineBarStyles}
    }
  }
  /* Movies has fewer buttons, so its title takes more of line one. */
  .bar:has(.aw-history-btn):not(:has(.aw-header-actions)) {
    @container (max-width: 800px) {
      .bar-title-group {
        flex-basis: calc(100% - 200px);
      }
    }
  }
  /* More than one action leaves less room for the title. */
  .bar:has(.aw-history-btn):has(.aw-header-actions :is(button ~ button, span button)) {
    @container (max-width: 960px) {
      .aw-tab-btn svg {
        display: none;
      }
    }
    @container (max-width: 880px) {
      ${twoLineBarStyles}
    }
    /* phones: the title matters more than its badge */
    @container (max-width: 420px) {
      .bar-title-group:has(~ .aw-close-btn) .bar-badge {
        display: none;
      }
      .aw-tab-btn {
        padding: 0 7px;
      }
    }
  }

  .bar-title-group {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 10px;
    flex: 1;
    min-width: 0;
  }

  .bar strong {
    outline: none;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    font-size: 1.5rem;
    font-weight: 650;
    letter-spacing: -0.02em;
    color: ${ARTIFACT_WORKSPACE_TOKENS.textPrimary};
  }

  .bar-subtitle {
    color: ${ARTIFACT_WORKSPACE_TOKENS.textSecondary};
    font-size: 1.25rem;
    font-weight: 500;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    flex-shrink: 1;
  }

  .bar-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px 8px;
    border-radius: 8px;
    background: ${ARTIFACT_WORKSPACE_TOKENS.accentSoftBg};
    color: ${ARTIFACT_WORKSPACE_TOKENS.accent};
    font-size: 1.2rem;
    font-weight: 650;
    flex-shrink: 0;
  }

  .aw-version-pill {
    display: inline-flex;
    align-items: center;
    padding: 2px 7px;
    border-radius: 8px;
    background: #eef2f7;
    color: ${ARTIFACT_WORKSPACE_TOKENS.textSecondary};
    font-size: 1.2rem;
    font-weight: 650;
    flex-shrink: 0;
  }

  .aw-tabs {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 2px;
    border-radius: 10px;
    background: #f1f5fa;
    border: 1px solid #e2e8f2;
    flex-shrink: 0;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
  }

  .aw-tab-btn {
    min-width: 38px;
    min-height: 36px;
    padding: 0 11px;
    border-radius: 8px;
    font-size: 1.3rem;
    font-weight: 600;
    color: ${ARTIFACT_WORKSPACE_TOKENS.textSecondary};
    gap: 6px;
    &[aria-selected='true'] {
      background: #ffffff;
      color: ${ARTIFACT_WORKSPACE_TOKENS.accent};
      box-shadow: 0 1px 3px rgba(20, 33, 59, 0.08);
    }
  }

  .aw-tab-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 6px;
    background: ${ARTIFACT_WORKSPACE_TOKENS.accentSoftBg};
    color: ${ARTIFACT_WORKSPACE_TOKENS.accent};
    font-size: 1.1rem;
    font-weight: 700;
  }

  .aw-header-actions {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .actions {
    border-top: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.divider};
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 6px;
    background: ${ARTIFACT_WORKSPACE_TOKENS.stageBg};
  }

  .actions button:first-child,
  .aw-mobile-trigger {
    color: ${ARTIFACT_WORKSPACE_TOKENS.accent};
  }

  .stage {
    flex: 1;
    min-height: 0;
    min-width: 0;
    position: relative;
    isolation: isolate;
    z-index: 0;
  }

  .more {
    position: relative;
    flex-shrink: 0;
  }

  .options {
    position: absolute;
    top: calc(100% + 4px);
    right: 0;
    background: #ffffff;
    border: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.divider};
    box-shadow: 0 6px 24px rgba(20, 33, 59, 0.14);
    border-radius: 12px;
    padding: 5px;
    z-index: 6;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 180px;
  }

  .options button {
    width: 100%;
    justify-content: flex-start;
  }

  .aw-error {
    color: ${ARTIFACT_WORKSPACE_TOKENS.errorText};
    background: ${ARTIFACT_WORKSPACE_TOKENS.errorBg};
    border-bottom: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.errorBorder};
    font-size: 1.3rem;
    padding: 8px 14px;
    flex-shrink: 0;
  }

  aside:not([hidden]) {
    display: flex;
    flex-direction: column;
    position: relative;
    background: ${ARTIFACT_WORKSPACE_TOKENS.railBg};
    border-right: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.railBorder};
    width: min(50%, var(--chat-width));
    min-width: 0;
    min-height: 0;
    flex-shrink: 0;
  }

  .aw-aside-body {
    flex: 1 1 0;
    min-height: 0;
    min-width: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .aw-sheet-handle {
    flex-shrink: 0;
    width: 100%;
    min-height: 24px;
    border: 0;
    padding: 0;
    background: transparent;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    touch-action: none;
    border-radius: 20px 20px 0 0;
    &:hover {
      background: rgba(148, 163, 184, 0.08);
    }
    &:focus-visible {
      outline: 2px solid ${ARTIFACT_WORKSPACE_TOKENS.accentFocus};
      outline-offset: -2px;
    }
  }

  .aw-sheet-pill {
    display: block;
    width: 36px;
    height: 4px;
    border-radius: 999px;
    background: #c7d0df;
  }

  .grip {
    position: absolute;
    right: -5px;
    top: 0;
    bottom: 0;
    width: 10px;
    cursor: col-resize;
    touch-action: none;
    z-index: 2;
  }

  .grip:after {
    content: '';
    position: absolute;
    top: calc(50% - 18px);
    left: 3px;
    width: 4px;
    height: 36px;
    border-radius: 4px;
    background: ${ARTIFACT_WORKSPACE_TOKENS.gripIdle};
  }

  @media (hover: hover) and (pointer: fine) {
    .grip:hover:after {
      background: ${ARTIFACT_WORKSPACE_TOKENS.accentFocus};
    }
  }

  .grip:focus-visible {
    outline: none;
  }

  .grip:focus-visible:after {
    background: ${ARTIFACT_WORKSPACE_TOKENS.accentFocus};
  }

  .aw-portal-root {
    position: relative;
    z-index: 20;
  }
`;

export const inlineExpandableShellCls = css`
  ${sharedChromeStyles}
  position: relative;
  padding: 0;
  margin: 0;
  border: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.border};
  border-radius: 16px;
  width: 100%;
  max-width: 680px;
  background: ${ARTIFACT_WORKSPACE_TOKENS.stageBg};
  overflow: hidden;

  &[open] {
    display: flex;
  }

  &[aria-modal='true'] {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    max-width: none;
    max-height: none;
    border: 0;
    border-radius: 0;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      env(safe-area-inset-bottom) env(safe-area-inset-left);
    overscroll-behavior: none;
  }

  &::backdrop {
    background: ${ARTIFACT_WORKSPACE_TOKENS.backdrop};
  }

  &:not([aria-modal='true']) .stage {
    flex: auto;
  }

  @media (max-width: 799px) {
    &[aria-modal='true'] .bar {
      padding: 4px 6px;
      flex-wrap: wrap;
    }
    &[aria-modal='true'] .bar-title-group {
      margin: 0 4px;
    }
    &[aria-modal='true'] .bar strong {
      font-size: 1.35rem;
    }
    &[aria-modal='true'] .aw-tabs {
      order: 10;
      flex: 1 0 100%;
      margin-top: 4px;
      justify-content: flex-start;
    }
    &[aria-modal='true'] .actions .aw-mobile-trigger {
      width: 100%;
      background: #eff5ff;
    }
    .shade {
      position: absolute;
      inset: 0;
      border: 0;
      border-radius: 0;
      background: ${ARTIFACT_WORKSPACE_TOKENS.mobileShade} !important;
      z-index: 10;
      cursor: pointer;
    }
    aside:not([hidden]) {
      position: absolute;
      inset: auto 0 0;
      width: 100%;
      height: min(60%, 520px);
      padding-bottom: env(safe-area-inset-bottom);
      border-right: 0;
      border-top: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.railBorder};
      border-radius: 20px 20px 0 0;
      box-shadow: 0 -8px 28px rgba(16, 28, 53, 0.16);
      overflow: hidden;
      z-index: 4;
      &[data-size='tall'] {
        height: calc(100% - 6px);
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      aside:not([hidden]) {
        animation: artifact-sheet 0.22s ease-out;
        &:not([data-dragging]) {
          transition: height 0.18s ease-out;
        }
      }
      @keyframes artifact-sheet {
        from {
          transform: translateY(30px);
          opacity: 0.7;
        }
      }
    }
  }
`;

export const pageWorkspaceShellCls = css`
  ${sharedChromeStyles}
  position: relative;
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  min-width: 0;
  background: ${ARTIFACT_WORKSPACE_TOKENS.stageBg};
  overflow: hidden;

  &[data-fullscreen='true'] {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    z-index: 50;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      env(safe-area-inset-bottom) env(safe-area-inset-left);
    overscroll-behavior: none;
  }

  @media (max-width: 799px) {
    .bar {
      padding: 4px 6px;
      flex-wrap: wrap;
    }
    .bar-title-group {
      margin: 0 4px;
    }
    .bar strong {
      font-size: 1.35rem;
    }
    .aw-tabs {
      order: 10;
      flex: 1 0 100%;
      margin-top: 4px;
      justify-content: flex-start;
    }
    .actions .aw-mobile-trigger {
      width: 100%;
      background: #eff5ff;
    }
    .shade {
      position: absolute;
      inset: 0;
      border: 0;
      border-radius: 0;
      background: ${ARTIFACT_WORKSPACE_TOKENS.mobileShade} !important;
      z-index: 10;
      cursor: pointer;
    }
    aside:not([hidden]) {
      position: absolute;
      inset: auto 0 0;
      width: 100%;
      height: min(60%, 520px);
      padding-bottom: env(safe-area-inset-bottom);
      border-right: 0;
      border-top: 1px solid ${ARTIFACT_WORKSPACE_TOKENS.railBorder};
      border-radius: 20px 20px 0 0;
      box-shadow: 0 -8px 28px rgba(16, 28, 53, 0.16);
      overflow: hidden;
      z-index: 4;
      &[data-size='tall'] {
        height: calc(100% - 6px);
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      aside:not([hidden]) {
        animation: artifact-sheet 0.22s ease-out;
        &:not([data-dragging]) {
          transition: height 0.18s ease-out;
        }
      }
      @keyframes artifact-sheet {
        from {
          transform: translateY(30px);
          opacity: 0.7;
        }
      }
    }
  }
`;
