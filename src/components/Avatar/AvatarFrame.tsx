import React, { useState } from 'react';
import { css } from '@emotion/css';
import type { FrameKey } from './catalog';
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
  art = 'pixel'
}: {
  frame: FrameKey;
  art?: FrameArt;
}) {
  // The style on screen. When it changes, the old one stays until the new one
  // has loaded, so the frame never blinks away.
  const [shownArt, setShownArt] = useState(art);
  const colors = FRAME_ART[frame];
  // A frame newer than this page: the picture simply has none until a reload.
  if (!colors) return null;
  const settled = shownArt === art;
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
        <Drawing key={`${frame}-${shownArt}`} frame={frame} art={shownArt} />
      )}
      <Drawing
        key={`${frame}-${art}`}
        frame={frame}
        art={art}
        waiting={!settled}
        onReady={settled ? undefined : () => setShownArt(art)}
      />
    </>
  );
}

function Drawing({
  frame,
  art,
  waiting,
  onReady
}: {
  frame: FrameKey;
  art: FrameArt;
  waiting?: boolean;
  onReady?: () => void;
}) {
  const { full, small } = FRAME_ART[frame][art];
  const shared = {
    alt: '',
    loading: 'lazy',
    decoding: 'async',
    draggable: false,
    'data-art': art,
    'data-waiting': waiting || undefined,
    onLoad: onReady,
    onError: onReady
  } as const;
  return (
    <>
      <img
        {...shared}
        className={smallClass}
        src={frameUrl(frame, art, 'small')}
        style={place(small)}
      />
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

const ringClass = css`
  position: absolute;
  inset: 0;
  border-radius: 50%;
  pointer-events: none;
  @container (min-width: 3rem) {
    display: none;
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
      display: block;
    }
  }
  @container (min-width: 6.4rem) {
    && {
      display: none;
    }
  }
`;

// The small pixel drawing is scaled smoothly instead: its squares are barely
// bigger than a screen dot, and hard scaling would drop some of them.
const fullClass = css`
  ${drawing}
  &&[data-art='pixel'] {
    image-rendering: pixelated;
  }
  @container (min-width: 6.4rem) {
    && {
      display: block;
    }
  }
`;
