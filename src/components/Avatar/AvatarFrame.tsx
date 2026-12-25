import React from 'react';
import { css } from '@emotion/css';
import type { FrameKey } from './catalog';
import { FRAME_ART } from './frameArt';

// The XP frame around a profile picture. It sits inside the picture's square
// (a size container): the drawn frame from 6.4rem up, and a clean two-tone ring
// below that, where the drawing would only be noise.
export default function AvatarFrame({ frame }: { frame: FrameKey }) {
  const art = FRAME_ART[frame];
  // A frame newer than this page: the picture simply has none until a reload.
  if (!art) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={ringClass}
        style={{
          boxShadow: `0 0 0 max(2px, 5cqw) ${art.ring}, 0 0 0 calc(max(2px, 5cqw) + 1px) ${art.edge}`
        }}
      />
      <img
        className={artClass}
        src={`/img/avatar-frames/${frame}.png`}
        alt=""
        loading="lazy"
        draggable={false}
        // Percentages of the picture: the frame's opening is exactly the circle.
        style={{
          width: `${art.width}%`,
          left: `${art.left}%`,
          top: `${art.top}%`
        }}
      />
    </>
  );
}

const ringClass = css`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  pointer-events: none;
  @container (min-width: 6.4rem) {
    display: none;
  }
`;

const artClass = css`
  && {
    display: none;
    position: absolute;
    max-width: none;
    height: auto;
    pointer-events: none;
    image-rendering: pixelated;
  }
  @container (min-width: 6.4rem) {
    && {
      display: block;
    }
  }
`;
