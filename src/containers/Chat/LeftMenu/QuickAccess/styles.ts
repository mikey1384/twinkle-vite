import type { CSSProperties } from 'react';
import { css } from '@emotion/css';
import { ringFrameOnly } from '~/components/Avatar/AvatarFrame';
import { Color } from '~/constants/css';
import { COMPACT_CONTROLS_MEDIA_QUERY } from '../../constants/layout';
import { NARROW_CONTROLS_INSET, narrowChannelsPanel } from '../styles';

// A narrow panel shows the faces and the gear as one grid of equal circles.
// Past these counts the faces stay on two rows and scroll sideways. "Tiny" is
// the narrowest panel, where four circles in a row would be under 28px.
export const MAX_GRID_FACES = 7;
export const MAX_TINY_GRID_FACES = 5;
const TINY_PANEL = '@container chat-channels (max-width: 127.9px)';
// Below this the circles stand 2 to 6px apart: an XP frame's wings would lie on
// the next face, so the frame is a ring inside the face's own circle. Past
// 1512px the page scales with rem, so the same width is also asked in rem.
const ringPanel = `
  @container chat-channels (max-width: 149.9px) { ${ringFrameOnly} }
  @media (width > 1512px) {
    @container chat-channels (max-width: 14.99rem) { ${ringFrameOnly} }
  }
`;

export function getQuickAccessGridVars(faceCount: number) {
  const total = faceCount + 1;
  const columns = total <= 4 ? total : total <= 6 ? 3 : 4;
  const tinyColumns = total === 4 ? 2 : Math.min(total, 3);
  return {
    '--normal-columns': columns,
    '--tiny-columns': tinyColumns
  } as CSSProperties;
}

const scrollingFaces = `
  .quick-access-faces {
    display: grid;
    grid-area: 1 / 1 / 3 / -2;
    grid-template-columns: none;
    grid-template-rows: auto auto;
    grid-auto-flow: column;
    grid-auto-columns: var(--circle);
    gap: 0 var(--circle-gap);
    max-width: none;
    /* The scroller would cut the XP frames, which reach past the circles. This
       room is smaller than the gap to New Group, so it covers nothing. */
    margin: calc(var(--circle) * -0.1) calc(var(--circle) * -0.11) 0;
    padding: calc(var(--circle) * 0.1) calc(var(--circle) * 0.11) 0;
    overflow-x: auto;
    overflow-y: hidden;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: calc(var(--circle) * 0.11);
    scrollbar-width: none;
    &::-webkit-scrollbar { display: none; }
  }
  .quick-access-more {
    display: flex;
    grid-column: -2;
    grid-row: 1;
  }
  .quick-access-gear { grid-row: 2; }
`;

export const quickAccessClass = css`
  --gear: 2.6rem;
  --face: 3.75rem;
  @media (pointer: coarse) {
    --gear: 44px;
    --face: 3.6rem;
  }
  display: flex;
  align-items: center;
  gap: 0.55rem;
  width: 100%;
  margin-top: 1rem;
  .quick-access-faces {
    min-width: 0;
    flex: 1;
    /* Room for whole faces only, so none is cut in half. */
    max-width: calc(
      round(down, 100cqi - 2.75rem - var(--gear), var(--face) + 0.7rem) + 0.2rem
    );
    /* The top padding is room for the XP frames, which this row would cut. */
    margin: -0.6rem auto 0;
    display: flex;
    align-items: center;
    justify-content: safe center;
    gap: 0.7rem;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 0.9rem 0.45rem 0.45rem;
    touch-action: pan-x pan-y;
    scrollbar-width: thin;
    overscroll-behavior-x: contain;
    scroll-snap-type: x mandatory;
    scroll-padding-inline: 0.45rem;
    > button {
      width: var(--face);
      scroll-snap-align: start;
    }
    @media (pointer: coarse) {
      > button {
        flex: 0 1 44px;
        min-width: var(--face);
        min-height: 44px;
      }
    }
    @media ${COMPACT_CONTROLS_MEDIA_QUERY} {
      padding: 0.8rem 0.45rem 0.2rem;
    }
  }
  .quick-access-more {
    display: none;
  }
  .quick-access-gear {
    width: var(--gear);
    @media (pointer: coarse) {
      min-height: 44px;
    }
  }
  .quick-access-more,
  .quick-access-gear {
    > span {
      border-width: 1px;
      border-color: var(--ui-border);
      color: ${Color.darkGray()};
    }
    &:hover > span {
      color: ${Color.logoBlue()};
      border-color: ${Color.logoBlue(0.5)};
    }
  }
  ${narrowChannelsPanel(`
    --columns: var(--normal-columns);
    --circle-gap: clamp(2px, calc((100cqi - 126px) / 4), calc(6 * var(--px)));
    --circle: min(
      calc(44 * var(--px)),
      calc(
        (100cqi - 2 * ${NARROW_CONTROLS_INSET} -
          (var(--columns) - 1) * var(--circle-gap)) / var(--columns)
      )
    );
    display: grid;
    grid-template-columns: repeat(var(--columns), var(--circle));
    justify-content: space-between;
    gap: 0;
    margin-top: 0;
    .quick-access-faces {
      display: contents;
    }
    .quick-access-faces > button,
    .quick-access-more,
    .quick-access-gear {
      width: 100%;
      min-width: 0;
      /* on wide screens the circles outgrow 44px; the extra keeps an XP
         frame's top off the face above */
      height: max(44px, calc(var(--circle) * 1.4));
    }
    .quick-access-gear {
      grid-column: -2;
    }
    /* The faces are as big as the gear's circle; only the open one has a ring. */
    .quick-access-faces > button > span:not([data-selected='true']) {
      padding: 0;
      border-width: 0;
    }
    &[data-scrolls='true'] { ${scrollingFaces} }
  `)}
  ${ringPanel}
  ${TINY_PANEL} {
    --columns: var(--tiny-columns);
    &[data-scrolls-tiny='true'] {
      ${scrollingFaces}
    }
  }
`;

// The button is the touch area; the circle inside it is what you see.
export const quickAccessButtonClass = css`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
  &:disabled {
    cursor: default;
    opacity: 0.5;
  }
  &:hover:not(:disabled) > span {
    transform: translateY(-2px);
    box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
  }
  &:active:not(:disabled) > span {
    transform: translateY(0);
  }
`;

export const quickAccessCircleClass = css`
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  aspect-ratio: 1;
  padding: 2px;
  border: 2px solid transparent;
  border-radius: 50%;
  background: #fff;
  &[data-selected='true'] {
    border-color: ${Color.logoBlue()};
  }
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease,
    border-color 0.18s ease;
`;
