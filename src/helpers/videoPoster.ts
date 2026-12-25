// Takes the still picture shown before a video plays.
//
// A browser can hand back an empty canvas when it is asked for a frame it has
// not drawn yet (iPhones do this most), and a clip often opens on black. So
// every capture is looked at: an empty one is retried, a black one is skipped
// for a later moment, and when nothing usable turns up the caller gets no
// picture instead of a blank one.

const MAX_POSTER_SIDE = 1280;
const POSTER_QUALITY = 0.82;
const LOAD_TIMEOUT_MS = 15_000;
const SEEK_TIMEOUT_MS = 5_000;
const EMPTY_RETRIES = 3;
// The middle first: it is the one most likely to be the default pick.
const SINGLE_POSTER_MOMENTS = [0.5, 0.25, 0.75, 0.1, 0.9];

// One pair of canvases serves every try of a capture.
interface Drawing {
  frame: HTMLCanvasElement;
  sample: HTMLCanvasElement;
}

export type FrameKind = 'empty' | 'dark' | 'picture';

// pixels: RGBA values of a small copy of the frame.
export function classifyFrame(pixels: ArrayLike<number>): FrameKind {
  const count = Math.floor(pixels.length / 4);
  if (!count) return 'empty';
  let visible = 0;
  let lit = 0;
  for (let i = 0; i < count; i++) {
    const at = i * 4;
    if (pixels[at + 3] > 16) visible++;
    const light =
      0.2126 * pixels[at] + 0.7152 * pixels[at + 1] + 0.0722 * pixels[at + 2];
    if (light > 24) lit++;
  }
  if (visible < count * 0.5) return 'empty';
  // A night scene still has something lit in it; a black opening does not.
  return lit < count * 0.01 ? 'dark' : 'picture';
}

export function fitWithin(width: number, height: number, maxSide: number) {
  const scale = Math.min(1, maxSide / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

// Index of the usable frame nearest the middle.
export function pickPosterIndex(count: number) {
  return Math.floor(count / 2);
}

export async function captureVideoFrames({
  src,
  count = 9,
  signal
}: {
  src: string;
  count?: number;
  signal?: AbortSignal;
}): Promise<string[]> {
  return withVideo(src, signal, async (video, drawing) => {
    const frames: string[] = [];
    for (let i = 0; i < count; i++) {
      const frame = await captureAt(
        video,
        (i / count) * video.duration,
        drawing,
        signal
      );
      if (frame) frames.push(frame);
    }
    return frames;
  });
}

export async function captureVideoPoster({
  src,
  signal
}: {
  src: string;
  signal?: AbortSignal;
}): Promise<string | null> {
  return withVideo(src, signal, async (video, drawing) => {
    for (const moment of SINGLE_POSTER_MOMENTS) {
      const frame = await captureAt(
        video,
        moment * video.duration,
        drawing,
        signal
      );
      if (frame) return frame;
    }
    return null;
  });
}

async function withVideo<T>(
  src: string,
  signal: AbortSignal | undefined,
  run: (video: HTMLVideoElement, drawing: Drawing) => Promise<T>
): Promise<T> {
  signal?.throwIfAborted();
  const video = document.createElement('video');
  const drawing: Drawing = {
    frame: document.createElement('canvas'),
    sample: document.createElement('canvas')
  };
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  if (!src.startsWith('blob:')) video.crossOrigin = 'anonymous';
  video.setAttribute('aria-hidden', 'true');
  // Kept in the page and technically visible: phones may not draw frames for a
  // video that is detached or hidden.
  video.style.cssText =
    'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1';
  document.body.appendChild(video);
  try {
    const loaded = waitFor(video, 'loadeddata', LOAD_TIMEOUT_MS, signal);
    video.src = src;
    video.load();
    // iPhones only fetch picture data once playback has been asked for.
    void video.play().then(
      () => video.pause(),
      () => undefined
    );
    await loaded;
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error('video_has_no_picture');
    }
    if (!Number.isFinite(video.duration)) {
      throw new Error('video_has_no_length');
    }
    video.pause();
    return await run(video, drawing);
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    // Phones keep a canvas's memory until it is shrunk.
    for (const canvas of [drawing.frame, drawing.sample]) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

async function captureAt(
  video: HTMLVideoElement,
  seconds: number,
  drawing: Drawing,
  signal?: AbortSignal
) {
  signal?.throwIfAborted();
  const target = Math.min(seconds, Math.max(0, video.duration - 0.05));
  if (Math.abs(video.currentTime - target) > 0.01) {
    const seeked = waitFor(video, 'seeked', SEEK_TIMEOUT_MS, signal);
    video.currentTime = target;
    await seeked;
  }
  for (let attempt = 0; attempt < EMPTY_RETRIES; attempt++) {
    await nextDrawnFrame(attempt);
    signal?.throwIfAborted();
    const frame = drawFrame(video, drawing);
    if (frame.kind === 'picture') return frame.url;
    if (frame.kind === 'dark') return null;
  }
  return null;
}

function drawFrame(
  video: HTMLVideoElement,
  { frame: canvas, sample }: Drawing
): { kind: 'picture'; url: string } | { kind: 'empty' | 'dark' } {
  const size = fitWithin(video.videoWidth, video.videoHeight, MAX_POSTER_SIDE);
  // Setting the size also clears what the last try left.
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) return { kind: 'empty' };
  context.drawImage(video, 0, 0, size.width, size.height);
  sample.width = 32;
  sample.height = 32;
  const sampleContext = sample.getContext('2d', { willReadFrequently: true });
  if (!sampleContext) return { kind: 'empty' };
  sampleContext.drawImage(canvas, 0, 0, 32, 32);
  const kind = classifyFrame(sampleContext.getImageData(0, 0, 32, 32).data);
  if (kind !== 'picture') return { kind };
  return { kind, url: canvas.toDataURL('image/jpeg', POSTER_QUALITY) };
}

function nextDrawnFrame(attempt: number) {
  return new Promise<void>((resolve) => {
    // 'seeked' can fire before the frame reaches the screen. Animation frames
    // stop in a background tab, so a timer always finishes the wait.
    const timer = setTimeout(resolve, 80 + attempt * 200);
    if (attempt === 0) {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          clearTimeout(timer);
          resolve();
        })
      );
    }
  });
}

function waitFor(
  video: HTMLVideoElement,
  event: 'loadeddata' | 'seeked',
  timeoutMs: number,
  signal?: AbortSignal
) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(
      () => finish(new Error(`video_${event}_timeout`)),
      timeoutMs
    );
    const onEvent = () => finish();
    const onError = () => finish(new Error('video_unreadable'));
    const onAbort = () => finish(new Error('aborted'));
    video.addEventListener(event, onEvent, { once: true });
    video.addEventListener('error', onError, { once: true });
    signal?.addEventListener('abort', onAbort, { once: true });
    function finish(error?: Error) {
      clearTimeout(timer);
      video.removeEventListener(event, onEvent);
      video.removeEventListener('error', onError);
      signal?.removeEventListener('abort', onAbort);
      if (error) reject(error);
      else resolve();
    }
  });
}
