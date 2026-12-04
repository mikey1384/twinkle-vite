import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { Z_INDEX } from '~/constants/zIndex';
import { INK, NIGHT, PARCHMENT, type Palette, frame } from '../pixelUi';

// Inset explanation pane palettes for the 2-column desktop review layout
// (slightly recessed against PARCHMENT / NIGHT so the explanation reads as
// its own dedicated column beside the sentences).
const PARCHMENT_WELL: Palette = {
  k: INK,
  l: '#fff7de',
  f: '#efe0b4',
  s: '#cdb172'
};
const NIGHT_WELL: Palette = {
  k: '#0d0816',
  l: '#4d356e',
  f: '#140e24',
  s: '#0b0714'
};

// Breakpoint for the 2-column desktop review/explanation layout: wide screens
// with normal height (excludes phones and short landscape screens).
export const SPLIT_REVIEW_MEDIA =
  '@media (min-width: 900px) and (min-height: 521px)';

// Shared by normal Quest battles and Nemesis reviews. Keep the canvas and
// question dock fitted together, including short landscape screens.
export const wrapCls = css`
  position: fixed;
  inset: 0;
  z-index: ${Z_INDEX.fullscreenActivityNested};
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: ${INK};
  background:
    radial-gradient(
      ellipse at 50% 30%,
      rgba(90, 70, 140, 0.35) 0,
      rgba(26, 20, 38, 0) 60%
    ),
    #1a1426;
`;

export const bossCls = css`
  color: #f3eefc;
  background:
    radial-gradient(
      ellipse at 50% 30%,
      rgba(140, 40, 90, 0.3) 0,
      rgba(20, 13, 34, 0) 60%
    ),
    #140d22;
`;

export const bodyCls = css`
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.8rem;
  padding: 0.8rem 1rem 1rem;
  overflow: hidden;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.5rem;
    padding: 0.5rem 0.4rem 0.6rem;
  }
  @media (max-height: 520px) {
    gap: 0.4rem;
    padding: 0.3rem 0.6rem 0.4rem;
  }
  /* short landscape screens (phones on their side): stage beside the card */
  @media (max-height: 520px) and (orientation: landscape) {
    flex-direction: row;
    align-items: center;
    gap: 0.8rem;
  }
`;

export const dockCls = css`
  flex: 0 1 auto;
  min-height: 0;
  width: 100%;
  max-width: calc(1000 * var(--px));
  max-height: 100%;
  @media (max-height: 520px) and (orientation: landscape) {
    flex: 1;
    width: auto;
    min-width: 0;
  }
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  @media (max-height: 520px) {
    gap: 0.3rem;
  }
`;

export const stageFitCls = css`
  flex: none;
  max-width: calc(1320 * var(--px));
  canvas {
    border-radius: 0;
  }
`;

export const cardCls = css`
  ${frame(PARCHMENT, 3)}
  flex: 0 1 auto;
  min-height: 0;
  overflow-y: auto;
  /* a miss's ✗ badge on a button at the edge never adds a sideways scroll */
  overflow-x: hidden;
  width: 100%;
  max-width: calc(980 * var(--px));
  @media (max-width: ${mobileMaxWidth}) {
    ${frame(PARCHMENT, 2)}
  }
`;

export const bossCardCls = css`
  ${frame(NIGHT, 3)}
  @media (max-width: ${mobileMaxWidth}) {
    ${frame(NIGHT, 2)}
  }
`;

export const cardInnerCls = css`
  padding: 0.8rem 1.2rem 1rem;
  @media (min-height: 760px) {
    min-height: 15rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.6rem 0.6rem 0.8rem;
  }
  @media (max-height: 520px) {
    padding: 0.4rem 0.8rem 0.6rem;
  }
`;

export const ruleScrollCls = css`
  max-height: 26vh;
  max-height: 26dvh;
  overflow-y: auto;
  overscroll-behavior: contain;
  @media (max-height: 520px) {
    max-height: 22vh;
    max-height: 22dvh;
  }
`;

const RULE_FADE =
  'linear-gradient(#000 max(60%, calc(100% - 2.4rem)), transparent)';

// 2-column desktop review layout (Mikey 12-03): sentences/choices on the left,
// tall dedicated Explanation panel on the right, action footer anchored below.
// On phones and short screens it stacks cleanly without squishing the rule card.
export const splitDockCls = css`
  ${SPLIT_REVIEW_MEDIA} {
    max-width: calc(1140 * var(--px));
  }
`;

export const splitCardCls = css`
  display: flex;
  flex-direction: column;
  ${SPLIT_REVIEW_MEDIA} {
    max-width: calc(1120 * var(--px));
  }
`;

export const splitInnerCls = css`
  && {
    flex: 0 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  ${SPLIT_REVIEW_MEDIA} {
    && {
      flex: 1 1 auto;
      padding: 1rem 1.4rem 1.1rem;
    }
  }
`;

export const splitBodyCls = css`
  flex: 0 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  ${SPLIT_REVIEW_MEDIA} {
    display: grid;
    grid-template-columns: minmax(0, 1.18fr) minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    gap: 1.4rem;
    align-items: stretch;
    flex: 1 1 auto;
    overflow: visible;
  }
`;

export const splitLeftCls = css`
  flex: none;
  min-width: 0;
  display: flex;
  flex-direction: column;
  /* breathing room for gold inspection outline and corner ✗ badges */
  padding: 0.35rem 1rem 0.65rem 0.5rem;
  ${SPLIT_REVIEW_MEDIA} {
    min-height: 0;
    max-height: 55vh;
    max-height: 55dvh;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    padding: 0.45rem 1.4rem 0.9rem 0.6rem;
    margin-left: -0.6rem;
  }
`;

export const explanationPaneCls = css`
  flex: none;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.95rem 1.05rem;
  ${SPLIT_REVIEW_MEDIA} {
    flex: 0 1 auto;
    padding: 1rem 1.1rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.75rem 0.75rem;
    gap: 0.6rem;
  }
  @media (max-height: 520px) {
    padding: 0.55rem 0.75rem;
    gap: 0.45rem;
  }
`;

export const questExplanationPaneCls = css`
  ${frame(PARCHMENT_WELL, 2)}
  color: ${INK};
`;

export const bossExplanationPaneCls = css`
  ${frame(NIGHT_WELL, 2)}
  color: #f3eefc;
`;

export const explanationScrollCls = css`
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  overflow-y: auto;
  overscroll-behavior: contain;
  /* Guard against any child carrying outer margin in a gap-spaced pane;
     doubled selector (0,2,0) beats any single Emotion class regardless of
     runtime cx() stylesheet injection order. */
  && > * {
    margin-top: 0;
  }
  /* Toggle the bottom fade via data attribute rather than cx(base, fade),
     which synthesizes and appends a new merged Emotion rule on every flip
     and can alter stylesheet cascade order during ResizeObserver passes. */
  &[data-more-below='true'] {
    -webkit-mask-image: ${RULE_FADE};
    mask-image: ${RULE_FADE};
  }
  /* Desktop 2-column: tall generous reading area beside the sentences */
  ${SPLIT_REVIEW_MEDIA} {
    max-height: 48vh;
    max-height: 48dvh;
  }
  /* Upright phones: generous readable height (38dvh vs old 26dvh) while still
     keeping long explanations cleanly scrollable above Continue/Resume */
  @media (max-width: 899px) and (min-height: 521px) {
    max-height: 38vh;
    max-height: 38dvh;
  }
  /* Short landscape screens: keep Continue reachable while still readable */
  @media (max-height: 520px) {
    flex: 0 1 auto;
    max-height: 36vh;
    max-height: 36dvh;
    min-height: 4.5rem;
  }
`;

export const splitFooterCls = css`
  && {
    flex: none;
    margin-top: 0.9rem;
    padding-top: 0.8rem;
    border-top: 2px solid rgba(26, 20, 38, 0.14);
  }
  @media (max-height: 520px) {
    && {
      margin-top: 0.45rem;
      padding-top: 0.45rem;
    }
  }
`;

export const bossSplitFooterCls = css`
  && {
    border-top-color: rgba(255, 255, 255, 0.14);
  }
`;
