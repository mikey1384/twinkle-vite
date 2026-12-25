import React from 'react';
import { css, cx } from '@emotion/css';

export type GuidePersona = 'zero' | 'ciel';

export const GUIDE_COLOR: Record<GuidePersona, string> = {
  zero: 'rgb(65, 140, 235)',
  ciel: 'rgb(255, 105, 180)'
};

// The one look for everything Zero and Ciel point at (Mikey 12-25: the DRY
// standard for their tours): the thing to press is lit and all else is dark.
// Hosts find the thing and choose the layer (className); this only draws, and
// never takes a click.
export default function GuideSpotlightRing({
  box,
  guide,
  moving,
  className,
  ...marks
}: {
  // on screen, with the room around the thing already added
  box: { left: number; top: number; width: number; height: number };
  guide: GuidePersona;
  // on its way to the next thing: stay dark, light nothing yet
  moving?: boolean;
  className: string;
  [mark: `data-${string}`]: string | undefined;
}) {
  return (
    <div
      {...marks}
      className={cx(ringClass, moving && movingClass, className)}
      style={
        {
          '--ring': GUIDE_COLOR[guide],
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height
        } as React.CSSProperties
      }
    />
  );
}

const DARK = 'rgba(4, 6, 18, 0.76)';

const ringClass = css`
  position: fixed;
  pointer-events: none;
  border-radius: 1.2rem;
  box-shadow:
    0 0 0 4px var(--ring),
    0 0 2.4rem 0.8rem var(--ring),
    0 0 0 9999px ${DARK};
  transition:
    top 0.25s ease,
    left 0.25s ease,
    width 0.25s ease,
    height 0.25s ease;
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

// no hole where the last thing was
const movingClass = css`
  border-radius: 0;
  background: ${DARK};
  box-shadow: 0 0 0 9999px ${DARK};
`;
