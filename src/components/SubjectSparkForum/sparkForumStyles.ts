import type React from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import {
  SPARK_FORUM_THEME_BY_KEY,
  type SparkForumThemeKey
} from '~/helpers/subjectSparkForum';

// Theme tokens become CSS variables on the forum surface; every forum panel
// reads them, so one switch reskins the page. Solid tactile finishes only
// (the website never hand-writes gradients).
export function getSparkThemeVars(themeKey: SparkForumThemeKey) {
  const { tokens } = SPARK_FORUM_THEME_BY_KEY[themeKey];
  return {
    '--sf-bg': tokens.bg,
    '--sf-paper': tokens.paper,
    '--sf-paper-2': tokens.paper2,
    '--sf-ink': tokens.ink,
    '--sf-ink-2': tokens.ink2,
    '--sf-muted': tokens.muted,
    '--sf-line': tokens.line,
    '--sf-accent': tokens.accent,
    '--sf-accent-ink': tokens.accentInk,
    '--sf-accent-strip': tokens.accentStrip,
    '--sf-shadow': tokens.shadow,
    '--sf-head-font': tokens.headFont,
    '--sf-radius': tokens.radius
  } as React.CSSProperties;
}

export const sparkPanelCss = css`
  position: relative;
  background: var(--sf-paper);
  color: var(--sf-ink);
  border: 1px solid var(--sf-line);
  border-radius: var(--sf-radius);
  box-shadow: var(--sf-shadow);
  padding: 1.6rem 1.8rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.3rem 1.4rem;
  }
`;

export const sparkPanelHeadCss = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  margin: 0 0 1rem;
  font-size: 1.1rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--sf-muted);
  svg {
    width: 1.5rem;
    height: 1.5rem;
    color: var(--sf-accent);
  }
  .spark-panel-head__right {
    margin-left: auto;
    letter-spacing: 0.02em;
    text-transform: none;
    font-weight: 700;
    font-size: 1.15rem;
  }
`;

export const sparkSoftButtonCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1.1rem;
  border-radius: 8px;
  border: 1px solid var(--sf-line, #e1e6ee);
  background: var(--sf-paper, #fff);
  color: var(--sf-ink, #1f2937);
  font: inherit;
  font-weight: 800;
  font-size: 1.2rem;
  line-height: 1.2;
  transition:
    border-color 0.15s,
    transform 0.1s;
  &:hover:not([disabled]) {
    border-color: var(--sf-accent, #3d6fd1);
  }
  &:active:not([disabled]) {
    transform: translateY(1px);
  }
  &[disabled] {
    opacity: 0.55;
    cursor: not-allowed;
  }
  svg {
    width: 1.3rem;
    height: 1.3rem;
  }
`;

export const sparkAccentButtonCss = css`
  appearance: none;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  padding: 0.75rem 1.6rem;
  border-radius: 9px;
  border: 1px solid var(--sf-accent, #3d6fd1);
  background: var(--sf-accent, #3d6fd1);
  color: var(--sf-accent-ink, #fff);
  font: inherit;
  font-weight: 800;
  font-size: 1.3rem;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.3),
    0 2px 0 rgba(0, 0, 0, 0.25);
  &:active:not([disabled]) {
    transform: translateY(1px);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3);
  }
  &[disabled] {
    opacity: 0.55;
    cursor: not-allowed;
  }
`;

export const sparkInputCss = css`
  display: block;
  width: 100%;
  border-radius: 9px;
  border: 1px solid #d6dbe4;
  background: #fff;
  color: #1f2937;
  padding: 0.75rem 1rem;
  font: inherit;
  font-size: 1.4rem;
  outline: none;
  &:focus {
    border-color: #3d6fd1;
    box-shadow: 0 0 0 3px rgba(61, 111, 209, 0.18);
  }
  &[disabled] {
    opacity: 0.6;
  }
`;

export const sparkEyebrowCss = css`
  font-size: 1.05rem;
  font-weight: 900;
  letter-spacing: 0.12em;
  text-transform: uppercase;
`;
