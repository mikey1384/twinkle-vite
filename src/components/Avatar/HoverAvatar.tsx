import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import type { HoverEffect, HoverTransition } from './looks';

// A mouse passing over a list of people sets nothing off.
const START_MS = 150;
// How long a peek stays once the avatar is fully there
const PEEK_MS = 1000;
const TRANSITION_MS = { fade: 180, flip: 420, pixels: 440 };

const lessMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// The avatar taking a photo's place while a mouse rests on it, the way the
// photo's owner chose. Its picture is only downloaded once a mouse rests, and
// nothing changes before it has loaded.
export function useHoverAvatar({
  effect,
  transition: chosenTransition,
  photoUrl,
  avatarUrl,
  userId
}: {
  effect: HoverEffect | undefined;
  transition: HoverTransition | undefined;
  photoUrl: string | null;
  avatarUrl: string;
  // Whose picture it is, where one place shows one member after another
  userId?: number;
}) {
  const active = !!photoUrl && (effect === 'stay' || effect === 'peek');
  const transition =
    chosenTransition === 'flip' || chosenTransition === 'pixels'
      ? chosenTransition
      : 'fade';
  const [asked, setAsked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [avatarLoaded, setAvatarLoaded] = useState(false);
  const [photoLoaded, setPhotoLoaded] = useState(false);
  // Another member or picture in the same place starts over, before it is drawn.
  const about = [effect, transition, photoUrl, avatarUrl, userId].join();
  const [shownAbout, setShownAbout] = useState(about);
  if (shownAbout !== about) {
    setShownAbout(about);
    setAsked(false);
    setPlaying(false);
    setAvatarLoaded(false);
    setPhotoLoaded(false);
  }
  const startTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const ready =
    active && asked && avatarLoaded && (transition === 'fade' || photoLoaded);
  const shown = ready && playing;

  useLayoutEffect(() => {
    return () => clearTimeout(startTimer.current);
  }, [about]);

  // A peek ends by itself. It plays again when the mouse comes back.
  useEffect(() => {
    if (effect !== 'peek' || !shown) return;
    const timer = setTimeout(
      () => setPlaying(false),
      PEEK_MS + (lessMotion() ? 0 : TRANSITION_MS[transition])
    );
    return () => clearTimeout(timer);
  }, [effect, shown, transition]);

  return {
    asked: active && asked,
    shown,
    // A coin has nothing behind it: its own front side is the photo.
    photoHidden: transition === 'flip' && ready,
    start(delay = START_MS) {
      clearTimeout(startTimer.current);
      if (!active) return;
      startTimer.current = setTimeout(() => {
        setAsked(true);
        setPlaying(true);
      }, delay);
    },
    stop() {
      clearTimeout(startTimer.current);
      setPlaying(false);
    },
    // Lies over the photo, inside its circle
    picture(onError?: () => void) {
      if (!active || !asked) return null;
      const avatar = {
        alt: '',
        src: avatarUrl,
        onLoad: (event: React.SyntheticEvent<HTMLImageElement>) => {
          drawFirst(event.currentTarget);
          setAvatarLoaded(true);
        },
        onError
      };
      const photo = {
        alt: '',
        src: photoUrl!,
        onLoad: (event: React.SyntheticEvent<HTMLImageElement>) => {
          drawFirst(event.currentTarget);
          setPhotoLoaded(true);
        }
      };
      if (transition === 'fade')
        return <img {...avatar} className={fadeClass} data-shown={shown} />;
      if (transition === 'flip')
        return (
          <span className={coinClass} data-shown={shown} data-ready={ready}>
            <span>
              <img {...photo} />
              <img {...avatar} />
            </span>
          </span>
        );
      return <Pixels avatar={avatar} photo={photo} shown={shown} />;
    }
  };
}

// A picture the browser already has can load before it was ever drawn. Without a
// starting point the change would jump, so the browser works one out here.
function drawFirst(image: HTMLImageElement) {
  void image.offsetWidth;
}

type Picture = React.ImgHTMLAttributes<HTMLImageElement>;

// The photo breaks into chunky pixels that change over, square by square, and
// settle into the avatar. The canvas exists only while they move. It is only
// ever drawn on, never read, so pictures from another address are fine.
function Pixels({
  avatar,
  photo,
  shown
}: {
  avatar: Picture;
  photo: Picture;
  shown: boolean;
}) {
  const avatarRef = useRef<HTMLImageElement>(null);
  const photoRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // 0: the photo. 1: the avatar. Kept, so turning back starts where it is.
  const progress = useRef(0);
  const [running, setRunning] = useState(false);

  useLayoutEffect(() => {
    const target = shown ? 1 : 0;
    if (progress.current === target) return setRunning(false);
    if (lessMotion()) {
      progress.current = target;
      return setRunning(false);
    }
    if (!running) return setRunning(true);
    const context = canvasRef.current!.getContext('2d')!;
    const from = shrink(photoRef.current!);
    const to = shrink(avatarRef.current!);
    let last = performance.now();
    let frame = 0;
    draw();
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);

    function step(now: number) {
      const moved = Math.max(0, now - last) / TRANSITION_MS.pixels;
      last = now;
      progress.current = shown
        ? Math.min(1, progress.current + moved)
        : Math.max(0, progress.current - moved);
      if (progress.current === target) return setRunning(false);
      draw();
      frame = requestAnimationFrame(step);
    }

    function draw() {
      const at = progress.current;
      // Coarsest in the middle, finer toward both pictures
      const away = Math.abs(at - 0.5);
      const size = away > 0.4 ? 0 : away > 0.27 ? 1 : 2;
      const changed = (at - 0.2) / 0.6;
      const squares = LEVELS[2];
      const part = LEVELS[size] / squares;
      const wide = CANVAS / squares;
      context.imageSmoothingEnabled = false;
      for (let y = 0; y < squares; y++)
        for (let x = 0; x < squares; x++)
          context.drawImage(
            (changed > ORDER[y * squares + x] ? to : from)[size],
            x * part, y * part, part, part,
            x * wide, y * wide, wide, wide
          );
    }
  }, [running, shown]);

  return (
    <>
      <img {...photo} ref={photoRef} className={hiddenClass} />
      <img
        {...avatar}
        ref={avatarRef}
        className={cutClass}
        data-shown={shown}
        data-settled={shown && !running}
      />
      {running && (
        <canvas
          ref={canvasRef}
          className={canvasClass}
          width={CANVAS}
          height={CANVAS}
        />
      )}
    </>
  );
}

const CANVAS = 240;
const LEVELS = [48, 24, 12];
// When each square changes over: scattered, and the same every time
const ORDER = Array.from({ length: LEVELS[2] ** 2 }, (_, i) => {
  const scattered = Math.sin((i + 1) * 78.233) * 43758.5453;
  return scattered - Math.floor(scattered);
});

// The picture as its circle shows it (cropped to a square), at each pixel size
function shrink(image: HTMLImageElement) {
  const width = image.naturalWidth || 100;
  const height = image.naturalHeight || 100;
  // Halved step by step, so each square takes the color of its whole area
  const all = new Map<number, HTMLCanvasElement>();
  let bigger: HTMLCanvasElement | undefined;
  for (let size = 384; size >= LEVELS[2]; size /= 2) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    if (bigger) context.drawImage(bigger, 0, 0, size, size);
    else {
      const scale = size / Math.min(width, height);
      const [wide, high] = [width * scale, height * scale];
      context.drawImage(image, (size - wide) / 2, (size - high) / 2, wide, high);
    }
    all.set(size, canvas);
    bigger = canvas;
  }
  return LEVELS.map((size) => all.get(size)!);
}

const over = `
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  pointer-events: none;
`;
const fadeClass = css`
  && {
    ${over}
    opacity: 0;
    transform: scale(0.94);
    transition:
      opacity ${TRANSITION_MS.fade}ms ease,
      transform ${TRANSITION_MS.fade}ms ease;
  }
  &&[data-shown='true'] {
    opacity: 1;
    transform: none;
  }
  @media (prefers-reduced-motion: reduce) {
    && {
      transform: none;
      transition: none;
    }
  }
`;
const coinClass = css`
  ${over}
  perspective: 300px;
  &[data-ready='false'] {
    visibility: hidden;
  }
  > span {
    position: absolute;
    inset: 0;
    transform-style: preserve-3d;
    transition: transform ${TRANSITION_MS.flip}ms cubic-bezier(0.45, 0.05, 0.3, 1);
  }
  &[data-shown='true'] > span {
    transform: rotateY(180deg);
  }
  &&& img {
    ${over}
    border-radius: 50%;
    -webkit-backface-visibility: hidden;
    backface-visibility: hidden;
  }
  &&& img:last-child {
    transform: rotateY(180deg);
  }
  @media (prefers-reduced-motion: reduce) {
    > span {
      transition: none;
    }
  }
`;
const hiddenClass = css`
  && {
    ${over}
    visibility: hidden;
  }
`;
const cutClass = css`
  && {
    ${over}
    opacity: 0;
  }
  &&[data-settled='true'] {
    opacity: 1;
  }
`;
const canvasClass = css`
  ${over}
  image-rendering: pixelated;
`;
