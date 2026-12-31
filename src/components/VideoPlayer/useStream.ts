import { useEffect, useRef, useState, type RefObject } from 'react';
import type Hls from 'hls.js';

let preferred = 0;

export interface Quality {
  choices: number[];
  selected: number;
  select: (height: number) => void;
}

export function streamFolder(src: string) {
  return src.match(/^([^?#]*\/hls-[^/?#]*\/)[^/?#]+(?:[?#].*)?$/)?.[1];
}

export default function useStream(
  ref: RefObject<HTMLMediaElement | HTMLIFrameElement | null>,
  src: string,
  fullscreen: boolean,
  preview = false
) {
  const [quality, setQuality] = useState<Quality>();
  const engine = useRef<Hls | null>(null);
  const fallback = useRef<(() => void) | null>(null);
  const stream = streamFolder(src);
  const full = useRef(fullscreen);
  useEffect(() => {
    full.current = fullscreen;
    if (engine.current) engine.current.capLevelToPlayerSize = !fullscreen;
  }, [fullscreen]);

  useEffect(() => {
    setQuality(undefined);
    const element = ref.current;
    if (!(element instanceof HTMLVideoElement)) return;
    if (!stream) {
      return () => {
        if (!element.isConnected) {
          element.removeAttribute('src');
          element.load();
        }
      };
    }
    const video = element;
    let disposed = false;
    const manifest = stream + 'stream/master.m3u8';
    const native =
      video.canPlayType('application/vnd.apple.mpegurl') &&
      (/Apple/.test(navigator.vendor) || !window.MediaSource);
    const time = video.currentTime;
    let playing = false;
    function onPause() {
      if (!video.error) playing = false;
    }
    function onPlay() {
      playing = true;
    }
    video.addEventListener('play', onPlay);
    video.addEventListener('pause', onPause);
    function destroy() {
      engine.current?.destroy();
      engine.current = null;
      fallback.current = null;
    }
    fallback.current = () => {
      if (disposed || !fallback.current) return;
      const position = video.currentTime || (video.readyState ? 0 : time);
      const rate = video.playbackRate;
      const resume = playing || !video.paused;
      video.removeEventListener('loadedmetadata', resumeNative);
      destroy();
      setQuality(undefined);
      video.src = src;
      video.currentTime = position;
      video.playbackRate = rate;
      if (resume) video.play().catch(() => {});
    };
    function resumeNative() {
      if (time) video.currentTime = time;
    }
    if (native) {
      video.preload = 'none';
      video.addEventListener('loadedmetadata', resumeNative, { once: true });
      video.src = manifest;
    } else {
      // The frame and the native controls both call play() on the same element.
      video.addEventListener('play', start, { once: true });
    }

    async function start() {
      try {
        const { default: Hls } = await import('hls.js');
        if (disposed) return;
        if (!Hls.isSupported()) return fallback.current?.();
        const hls = new Hls({
          capLevelToPlayerSize: !full.current,
          startLevel: -1,
          startPosition: video.currentTime || time,
          maxBufferLength: preview ? 8 : 16,
          maxMaxBufferLength: preview ? 8 : 24,
          backBufferLength: preview ? 4 : 20,
          abrEwmaFastVoD: 2,
          abrEwmaSlowVoD: 5
        });
        engine.current = hls;
        hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal && engine.current === hls) fallback.current?.();
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const heights = hls.levels.map((l) => Math.min(l.width, l.height));
          const choices = [...new Set(heights.filter(Boolean))].sort(
            (a, b) => b - a
          );
          function select(height: number) {
            preferred = height;
            hls.nextLevel = height ? heights.indexOf(height) : -1;
            setQuality({ choices, selected: height, select });
          }
          if (!preview && choices.includes(preferred)) select(preferred);
          else if (choices.length > 1)
            setQuality({ choices, selected: 0, select });
        });
        const resume = !video.paused;
        hls.loadSource(manifest);
        hls.attachMedia(video);
        if (resume) video.play().catch(() => {});
      } catch {
        if (!disposed) fallback.current?.();
      }
    }
    return () => {
      disposed = true;
      video.removeEventListener('loadedmetadata', resumeNative);
      video.removeEventListener('play', start);
      video.removeEventListener('play', onPlay);
      video.removeEventListener('pause', onPause);
      destroy();
      if (
        video.getAttribute('src') === manifest ||
        video.getAttribute('src') === src
      ) {
        video.removeAttribute('src');
        video.load();
      }
    };
  }, [ref, src, stream, preview]);
  return { quality, fallback, videoSrc: stream ? undefined : src };
}
