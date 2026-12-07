import type { PreviewFrameKey } from '../types';

export const PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS = 4_000;
export const PREVIEW_BRIDGE_NO_LOAD_TIMEOUT_MS = 18_000;
export const PREVIEW_BRIDGE_CONFIRMED_LOAD_FALLBACK_MS = 3_000;
export const PREVIEW_MAX_AUTO_RETRIES = 1;

export interface PreviewBootWatchdogTimeoutEvent {
  frame: PreviewFrameKey;
  src: string;
  attempt: number;
  nextAttempt?: number;
  hadOnLoad: boolean;
  elapsedMs: number;
}

type WatchPhase = 'no_load' | 'post_load' | 'confirmed_fallback';

interface FrameWatchState {
  src: string;
  attempt: number;
  hadOnLoad: boolean;
  bridgeConfirmed: boolean;
  revealed: boolean;
  failed: boolean;
  phase: WatchPhase;
  activeElapsedMs: number;
  phaseElapsedMs: number;
  activeSince: number | null;
  timer: ReturnType<typeof setTimeout> | null;
}

export interface PreviewBootWatchdog {
  startAttempt: (params: {
    frame: PreviewFrameKey;
    src: string;
    attempt: number;
  }) => void;
  noteFrameLoad: (
    frame: PreviewFrameKey,
    src: string
  ) => { shouldReveal: boolean };
  noteBridgeConfirmed: (frame: PreviewFrameKey) => {
    shouldReveal: boolean;
    src: string | null;
  };
  setActive: (active: boolean) => void;
  clearFrame: (frame: PreviewFrameKey) => void;
  dispose: () => void;
}

export function createPreviewBootWatchdog({
  active = true,
  postLoadTimeoutMs = PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS,
  noLoadTimeoutMs = PREVIEW_BRIDGE_NO_LOAD_TIMEOUT_MS,
  confirmedLoadFallbackMs = PREVIEW_BRIDGE_CONFIRMED_LOAD_FALLBACK_MS,
  maxAutoRetries = PREVIEW_MAX_AUTO_RETRIES,
  now = Date.now,
  scheduleTimer = (callback: () => void, ms: number) =>
    setTimeout(callback, ms),
  cancelTimer = (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
  onReveal,
  onAutoRetry,
  onFinalFailure
}: {
  active?: boolean;
  postLoadTimeoutMs?: number;
  noLoadTimeoutMs?: number;
  confirmedLoadFallbackMs?: number;
  maxAutoRetries?: number;
  now?: () => number;
  scheduleTimer?: (
    callback: () => void,
    ms: number
  ) => ReturnType<typeof setTimeout>;
  cancelTimer?: (timer: ReturnType<typeof setTimeout>) => void;
  onReveal: (frame: PreviewFrameKey, src: string) => void;
  onAutoRetry: (event: PreviewBootWatchdogTimeoutEvent) => void;
  onFinalFailure: (event: PreviewBootWatchdogTimeoutEvent) => void;
}): PreviewBootWatchdog {
  let isActive = Boolean(active);
  let disposed = false;
  const frames: Record<PreviewFrameKey, FrameWatchState | null> = {
    primary: null,
    secondary: null
  };

  function clearEntryTimer(entry: FrameWatchState | null) {
    if (!entry || entry.timer === null) return;
    cancelTimer(entry.timer);
    entry.timer = null;
  }

  function flushActiveTime(entry: FrameWatchState) {
    if (entry.activeSince === null) return;
    const delta = Math.max(0, now() - entry.activeSince);
    entry.activeElapsedMs += delta;
    entry.phaseElapsedMs += delta;
    entry.activeSince = isActive ? now() : null;
  }

  function getElapsedMs(entry: FrameWatchState) {
    const runningMs =
      entry.activeSince !== null ? Math.max(0, now() - entry.activeSince) : 0;
    return entry.activeElapsedMs + runningMs;
  }

  function getPhaseTimeoutMs(phase: WatchPhase) {
    if (phase === 'confirmed_fallback') return confirmedLoadFallbackMs;
    if (phase === 'post_load') return postLoadTimeoutMs;
    return noLoadTimeoutMs;
  }

  function transitionPhase(entry: FrameWatchState, nextPhase: WatchPhase) {
    flushActiveTime(entry);
    entry.phase = nextPhase;
    entry.phaseElapsedMs = 0;
    entry.activeSince = isActive ? now() : null;
  }

  function scheduleForFrame(frame: PreviewFrameKey) {
    if (disposed || !isActive) return;
    const entry = frames[frame];
    if (!entry || entry.revealed || entry.failed) return;

    clearEntryTimer(entry);
    if (entry.activeSince === null) {
      entry.activeSince = now();
    }

    const phaseBudgetMs = getPhaseTimeoutMs(entry.phase);
    const remainingMs = Math.max(0, phaseBudgetMs - entry.phaseElapsedMs);

    if (entry.phase === 'confirmed_fallback') {
      entry.timer = scheduleTimer(() => {
        if (disposed || frames[frame] !== entry) return;
        if (entry.revealed || entry.failed) return;
        entry.timer = null;
        entry.revealed = true;
        onReveal(frame, entry.src);
      }, remainingMs);
      return;
    }

    entry.timer = scheduleTimer(() => {
      if (disposed || frames[frame] !== entry) return;
      if (entry.revealed || entry.failed || entry.bridgeConfirmed) return;
      entry.timer = null;
      entry.failed = true;
      const elapsedMs = getElapsedMs(entry);
      if (entry.attempt <= maxAutoRetries) {
        onAutoRetry({
          frame,
          src: entry.src,
          attempt: entry.attempt,
          nextAttempt: entry.attempt + 1,
          hadOnLoad: entry.hadOnLoad,
          elapsedMs
        });
      } else {
        onFinalFailure({
          frame,
          src: entry.src,
          attempt: entry.attempt,
          hadOnLoad: entry.hadOnLoad,
          elapsedMs
        });
      }
    }, remainingMs);
  }

  function startAttempt({
    frame,
    src,
    attempt
  }: {
    frame: PreviewFrameKey;
    src: string;
    attempt: number;
  }) {
    if (disposed) return;
    clearEntryTimer(frames[frame]);
    frames[frame] = {
      src,
      attempt: Math.max(1, Math.floor(attempt || 1)),
      hadOnLoad: false,
      bridgeConfirmed: false,
      revealed: false,
      failed: false,
      phase: 'no_load',
      activeElapsedMs: 0,
      phaseElapsedMs: 0,
      activeSince: isActive ? now() : null,
      timer: null
    };
    scheduleForFrame(frame);
  }

  function noteFrameLoad(frame: PreviewFrameKey, src: string) {
    if (disposed) return { shouldReveal: false };
    const entry = frames[frame];
    if (!entry || entry.src !== src || entry.revealed || entry.failed) {
      return { shouldReveal: false };
    }
    entry.hadOnLoad = true;
    if (entry.bridgeConfirmed) {
      clearEntryTimer(entry);
      entry.revealed = true;
      return { shouldReveal: true };
    }
    if (entry.phase !== 'post_load') {
      transitionPhase(entry, 'post_load');
    }
    scheduleForFrame(frame);
    return { shouldReveal: false };
  }

  function noteBridgeConfirmed(frame: PreviewFrameKey) {
    if (disposed) return { shouldReveal: false, src: null };
    const entry = frames[frame];
    if (!entry || entry.revealed || entry.failed) {
      return { shouldReveal: false, src: entry?.src ?? null };
    }
    entry.bridgeConfirmed = true;
    clearEntryTimer(entry);
    if (entry.hadOnLoad) {
      entry.revealed = true;
      return { shouldReveal: true, src: entry.src };
    }
    if (entry.phase !== 'confirmed_fallback') {
      transitionPhase(entry, 'confirmed_fallback');
    }
    scheduleForFrame(frame);
    return { shouldReveal: false, src: entry.src };
  }

  function setActive(nextActive: boolean) {
    if (disposed) return;
    const normalized = Boolean(nextActive);
    if (normalized === isActive) return;
    if (!normalized) {
      for (const frame of ['primary', 'secondary'] as const) {
        const entry = frames[frame];
        if (!entry || entry.revealed || entry.failed) continue;
        flushActiveTime(entry);
        entry.activeSince = null;
        clearEntryTimer(entry);
      }
      isActive = false;
      return;
    }
    isActive = true;
    for (const frame of ['primary', 'secondary'] as const) {
      const entry = frames[frame];
      if (!entry || entry.revealed || entry.failed) continue;
      entry.activeSince = now();
      scheduleForFrame(frame);
    }
  }

  function clearFrame(frame: PreviewFrameKey) {
    clearEntryTimer(frames[frame]);
    frames[frame] = null;
  }

  function dispose() {
    disposed = true;
    clearFrame('primary');
    clearFrame('secondary');
  }

  return {
    startAttempt,
    noteFrameLoad,
    noteBridgeConfirmed,
    setActive,
    clearFrame,
    dispose
  };
}
