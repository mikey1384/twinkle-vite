import React, { useEffect, useRef, useState, type RefObject } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { allowsPreview, preferSound, watchPreview } from './activeVideo';

export function videoTimeKey(
  type: string,
  id: number,
  src: string,
  secret = false
) {
  return `${type}-${id}${secret ? '-secretAttachment' : ''}-${src}`;
}

export default function usePreview(
  frame: RefObject<HTMLElement | null>,
  ref: RefObject<HTMLVideoElement | null>,
  src: string,
  enabled = true,
  // the home feed's small tiles never play sound; a tap opens them large
  silent = false
) {
  const [chosen, setChosen] = useState(false);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(true);
  const [failed, setFailed] = useState(false);
  const manual = useRef(false);
  const eligible = enabled && allowsPreview(src);

  useEffect(() => {
    const node = frame.current;
    if (!node || !eligible || failed || manual.current) return;
    return watchPreview({
      node,
      video: () => ref.current,
      select(value) {
        if (!value && !manual.current) ref.current?.pause();
        setChosen(value);
        if (!value) setReady(false);
      }
    });
  }, [eligible, failed, frame, ref, src]);

  useEffect(() => {
    const video = ref.current;
    if (!video || !chosen || manual.current) return;
    let disposed = false;
    video.loop = true;
    video.muted = silent || !preferSound();
    setMuted(video.muted);
    function fail() {
      if (!disposed && !manual.current) setFailed(true);
    }
    const timeout = window.setTimeout(fail, 15000);
    function playing() {
      if (!video || video.paused || manual.current) return;
      window.clearTimeout(timeout);
      if (!video.videoWidth) return fail();
      setReady(true);
    }
    video.addEventListener('playing', playing);
    video.play().catch((error) => {
      // Attaching MediaSource replaces the pending play request.
      if (disposed || manual.current || error?.name === 'AbortError') return;
      if (!video.muted && error?.name === 'NotAllowedError') {
        video.muted = true;
        setMuted(true);
        video.play().catch((err) => {
          if (err?.name !== 'AbortError') fail();
        });
      } else fail();
    });
    return () => {
      disposed = true;
      window.clearTimeout(timeout);
      video.removeEventListener('playing', playing);
      if (!manual.current) video.pause();
    };
  }, [chosen, ref, silent]);

  function takeOver() {
    manual.current = true;
    if (ref.current) {
      ref.current.loop = false;
      ref.current.muted = false;
    }
  }
  return {
    eligible,
    chosen,
    ready,
    muted,
    manual,
    takeOver,
    fail: () => setFailed(true)
  };
}

export function SoundButton({
  muted,
  label = muted ? 'Turn sound on' : 'Turn sound off',
  onTap
}: {
  // no picture on the button when left out
  muted?: boolean;
  label?: string;
  onTap: () => void;
}) {
  const down = useRef<{ x: number; y: number } | null>(null);
  return (
    <button
      type="button"
      data-feed-card-interactive="true"
      className={soundClass}
      aria-label={label}
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY };
      }}
      onPointerMove={(e) => {
        const start = down.current;
        if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10)
          down.current = null;
      }}
      onPointerCancel={() => {
        down.current = null;
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (!e.detail || down.current) onTap();
        down.current = null;
      }}
    >
      {muted !== undefined && (
        <span>
          <Icon icon={muted ? 'volume-mute' : 'volume'} />
        </span>
      )}
    </button>
  );
}

const soundClass = css`
  position: absolute;
  inset: 0;
  z-index: 4;
  width: 100%;
  height: 100%;
  display: flex;
  justify-content: flex-end;
  align-items: flex-end;
  padding: 10px;
  background: transparent;
  border: none;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  touch-action: manipulation;
  &:focus-visible {
    outline: 3px solid white;
    outline-offset: -5px;
  }
  > span {
    display: grid;
    place-items: center;
    width: 34px;
    height: 34px;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.68);
    color: white;
    font-size: 16px;
    pointer-events: none;
  }
`;
