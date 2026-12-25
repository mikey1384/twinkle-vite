import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import type { HoverEffect } from './looks';

// A mouse passing over a list of people sets nothing off.
const START_MS = 150;
const PEEK_MS = 1200;

// The avatar taking a photo's place while a mouse rests on it, the way the
// photo's owner chose. Its picture is only downloaded once a mouse rests, and
// nothing shows before it has loaded.
export function useHoverAvatar(
  effect: HoverEffect | undefined,
  avatarUrl: string,
  // Whose picture it is, where one place shows one member after another
  userId?: number
) {
  const active = effect === 'stay' || effect === 'peek';
  const [asked, setAsked] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState('');
  const startTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const shown = active && playing && loadedUrl === avatarUrl;

  useEffect(() => {
    setPlaying(false);
    setAsked(false);
    setLoadedUrl('');
    return () => clearTimeout(startTimer.current);
  }, [effect, avatarUrl, userId]);

  // A peek ends by itself. It plays again when the mouse comes back.
  useEffect(() => {
    if (effect !== 'peek' || !shown) return;
    const timer = setTimeout(() => setPlaying(false), PEEK_MS);
    return () => clearTimeout(timer);
  }, [effect, shown]);

  return {
    shown,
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
      return (
        <img
          alt=""
          className={pictureClass}
          data-shown={shown}
          src={avatarUrl}
          onLoad={() => setLoadedUrl(avatarUrl)}
          onError={onError}
        />
      );
    }
  };
}

const pictureClass = css`
  && {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    pointer-events: none;
    opacity: 0;
    transform: scale(0.94);
    transition:
      opacity 0.18s ease,
      transform 0.18s ease;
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
