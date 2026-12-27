import React, { useState } from 'react';
import { css } from '@emotion/css';
import { enlargedWindowShorterThan } from '~/constants/css';
import type { AiFrameKey, FrameKey } from './frames';
import { FRAME_ART, frameUrl, type FrameArt, type Placement } from './frameArt';

// The XP frame around a profile picture, painted or pixel: whichever the
// caller asks for, normally painted around a photo and pixel around an avatar.
// It sits inside the picture's square (a size container) and picks its drawing
// by the picture's width: the full one from 6.4rem up, a bolder one made for
// small pictures from 3rem, and a clean two-tone ring below that, where any
// drawing would only be noise. Images are lazy and hidden when unused, so only
// the one on show is downloaded.
export default function AvatarFrame({
  frame,
  art: wantedArt = 'pixel',
  simple = false
}: {
  frame: FrameKey | AiFrameKey;
  art?: FrameArt;
  // Keeps the bolder small drawing at every size, where there is no room for
  // the full one's wings and dragons.
  simple?: boolean;
}) {
  // The AI members' frame has no pixel drawing.
  const art = FRAME_ART[frame]?.pixel ? wantedArt : 'painted';
  // What is on screen. When only the style changes, a drawing that has loaded
  // stays until the new one is ready, so the frame never blinks away. Another
  // tier, or a drawing that never loaded, is replaced at once.
  const [shown, setShown] = useState({ frame, art, loaded: false });
  if (shown.frame !== frame || (shown.art !== art && !shown.loaded)) {
    setShown({ frame, art, loaded: false });
  }
  const colors = FRAME_ART[frame];
  // A frame newer than this page: the picture simply has none until a reload.
  if (!colors) return null;
  const settled = shown.art === art;
  return (
    <>
      <span
        aria-hidden="true"
        className={ringClass}
        style={{
          boxShadow: `0 0 0 max(2px, 5cqw) ${colors.ring}, 0 0 0 calc(max(2px, 5cqw) + 1px) ${colors.edge}`
        }}
      />
      {!settled && (
        <Drawing key={`${frame}-${shown.art}`} frame={frame} art={shown.art} simple={simple} />
      )}
      <Drawing
        key={`${frame}-${art}`}
        frame={frame}
        art={art}
        simple={simple}
        waiting={!settled}
        onReady={() => setShown({ frame, art, loaded: true })}
      />
    </>
  );
}

function Drawing({
  frame,
  art,
  simple,
  waiting,
  onReady
}: {
  frame: FrameKey | AiFrameKey;
  art: FrameArt;
  simple: boolean;
  waiting?: boolean;
  onReady?: () => void;
}) {
  async function handleLoad(event: React.SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget;
    // A replacement is shown only once it can be painted without a gap.
    if (waiting) await image.decode().catch(() => {});
    if (image.isConnected) onReady?.();
  }
  const { full, small } = (art === 'pixel' && FRAME_ART[frame].pixel) || FRAME_ART[frame].painted;
  const shared = {
    alt: '',
    loading: 'lazy',
    decoding: 'async',
    draggable: false,
    'data-art': art,
    'data-simple': simple || undefined,
    'data-waiting': waiting || undefined,
    // If a replacement fails to load, the old drawing simply stays.
    onLoad: handleLoad
  } as const;
  return (
    <>
      <img
        {...shared}
        className={smallClass}
        src={frameUrl(frame, art, 'small')}
        style={place(small)}
      />
      {simple ? (
        <img
          {...shared}
          className={fullClass}
          src={frameUrl(frame, art, 'small-400')}
          style={place(small)}
        />
      ) : (
        <img
          {...shared}
          className={fullClass}
          // "auto" lets the browser measure the picture; others assume 260px.
          sizes={art === 'painted' ? 'auto, 260px' : undefined}
          srcSet={
            art === 'painted'
              ? `${frameUrl(frame, art, '320')} 320w, ${frameUrl(frame, art, '640')} 640w`
              : undefined
          }
          src={frameUrl(frame, art, '640')}
          style={place(full)}
        />
      )}
    </>
  );
}

// Percentages of the picture: the frame's opening lies on the circle's edge.
function place({ width, height, left, top }: Placement): React.CSSProperties {
  return {
    width: `${width}%`,
    height: `${height}%`,
    left: `${left}%`,
    top: `${top}%`
  };
}

// For a place too tight for any drawing, such as overlapping faces or a face
// inside a countdown ring: a plain ring at every size, within the circle.
export const ringFrameOnly = `
  --frame-drawing: none;
  --frame-ring: block;
  --frame-ring-inset: calc(max(2px, 5cqw) + 1px);
`;

// For what holds a picture and has its own border or ring: gone, with no layout
// change, while the picture wears a frame (ProfilePic and AiFrame say so).
export const noRingAroundFrame = `
  &:has(> [data-framed]) {
    border-color: transparent;
    background: none;
    box-shadow: none;
  }
`;

// For an AI picture with its own border: none, at the same size, in a frame.
export const noBorderInAiFrame = `
  [data-framed] > & {
    border-width: 0;
  }
`;

// The plain ring on windows too short for a drawing's top, by window height.
// Phones and computers have their own limit: phones end at 767px (styles.css).
export function ringFrameOnShortWindow({
  phone,
  computer
}: {
  phone: number;
  computer: number;
}) {
  return `
    @media (max-height: ${phone}px),
      (min-width: 767.02px) and (max-height: ${computer}px),
      ${enlargedWindowShorterThan(computer)} {
      ${ringFrameOnly}
    }
  `;
}

const ringClass = css`
  position: absolute;
  inset: var(--frame-ring-inset, 0);
  border-radius: 50%;
  pointer-events: none;
  @container (min-width: 3rem) {
    display: var(--frame-ring, none);
  }
`;

const drawing = `
  && {
    display: none;
    position: absolute;
    max-width: none;
    pointer-events: none;
    &[data-waiting] {
      visibility: hidden;
    }
  }
`;

const smallClass = css`
  ${drawing}
  @container (min-width: 3rem) {
    && {
      display: var(--frame-drawing, block);
    }
  }
  @container (min-width: 6.4rem) {
    && {
      display: none;
    }
  }
`;

// The small pixel drawing is scaled smoothly at every size: its squares are barely
// bigger than a screen dot, and hard scaling would drop some of them.
const fullClass = css`
  ${drawing}
  &&[data-art='pixel']:not([data-simple]) {
    image-rendering: pixelated;
  }
  @container (min-width: 6.4rem) {
    && {
      display: var(--frame-drawing, block);
    }
  }
`;
