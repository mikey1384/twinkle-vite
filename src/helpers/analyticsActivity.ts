// Tracks whether the current browser tab is visible and has recent trusted
// human interaction. Passive impression events (such as periodic socket-driven
// `live_now_shown` updates) require both so hidden or unattended open tabs
// cannot emit past GA4's 30-minute session timeout and mint 0%-engaged
// "Unassigned" ghost sessions.

export const ANALYTICS_USER_ACTIVITY_WINDOW_MS = 20 * 60 * 1000;
const POINTER_MOVE_PX = 25;
const ACTIVITY_THROTTLE_MS = 1000;

const DIRECT_ACTIVITY_EVENTS = [
  'pointerdown',
  'mousedown',
  'click',
  'touchstart',
  'keydown',
  'wheel'
] as const;

interface ActivityEventLike {
  type?: string;
  isTrusted?: boolean;
  clientX?: number;
  clientY?: number;
}

interface EventTargetLike {
  addEventListener?: (
    type: string,
    listener: (event: ActivityEventLike) => void,
    options?: boolean | AddEventListenerOptions
  ) => void;
  removeEventListener?: (
    type: string,
    listener: (event: ActivityEventLike) => void,
    options?: boolean | EventListenerOptions
  ) => void;
}

interface DocumentLike extends EventTargetLike {
  visibilityState?: string;
}

export interface AnalyticsActivityTracker {
  isVisible: () => boolean;
  isRecentlyActive: () => boolean;
  isForegroundActive: () => boolean;
  noteActivity: () => void;
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
}

export function createAnalyticsActivityTracker({
  activeWindowMs = ANALYTICS_USER_ACTIVITY_WINDOW_MS,
  throttleMs = ACTIVITY_THROTTLE_MS,
  pointerMovePx = POINTER_MOVE_PX,
  now = Date.now,
  win = typeof window !== 'undefined' ? (window as EventTargetLike) : undefined,
  doc = typeof document !== 'undefined' ? (document as DocumentLike) : undefined
}: {
  activeWindowMs?: number;
  throttleMs?: number;
  pointerMovePx?: number;
  now?: () => number;
  win?: EventTargetLike;
  doc?: DocumentLike;
} = {}): AnalyticsActivityTracker {
  const listeners = new Set<() => void>();
  let moveAnchor: { x: number; y: number } | null = null;

  function isVisible() {
    return (
      !doc ||
      typeof doc.visibilityState !== 'string' ||
      doc.visibilityState === 'visible'
    );
  }

  // A tab opened visibly starts active for its initial page load; a tab loaded
  // in the background stays inactive until it becomes visible and receives
  // human input.
  let lastActivityAt: number | null = isVisible() ? now() : null;

  function isRecentlyActive() {
    if (lastActivityAt === null) return false;
    return now() - lastActivityAt < activeWindowMs;
  }

  function isForegroundActive() {
    return isVisible() && isRecentlyActive();
  }

  function notify() {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // Keep activity tracking isolated from listener errors.
      }
    }
  }

  function noteActivity() {
    if (!isVisible()) return;
    const at = now();
    const wasActive =
      lastActivityAt !== null && at - lastActivityAt < activeWindowMs;
    if (
      wasActive &&
      lastActivityAt !== null &&
      at - lastActivityAt < throttleMs
    ) {
      return;
    }
    lastActivityAt = at;
    if (!wasActive) {
      notify();
    }
  }

  function onDirectActivity(event: ActivityEventLike) {
    if (!event || event.isTrusted === false) return;
    noteActivity();
  }

  function onPointerMove(event: ActivityEventLike) {
    if (!event || event.isTrusted === false || !isVisible()) return;
    const x = Number(event.clientX);
    const y = Number(event.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (!moveAnchor) {
      moveAnchor = { x, y };
      return;
    }
    const dx = x - moveAnchor.x;
    const dy = y - moveAnchor.y;
    if (dx * dx + dy * dy < pointerMovePx * pointerMovePx) return;
    moveAnchor = { x, y };
    noteActivity();
  }

  function onVisibilityChange() {
    moveAnchor = null;
    if (isForegroundActive()) {
      notify();
    }
  }

  const listenerOptions: AddEventListenerOptions = {
    capture: true,
    passive: true
  };

  if (win && typeof win.addEventListener === 'function') {
    for (const eventName of DIRECT_ACTIVITY_EVENTS) {
      win.addEventListener(eventName, onDirectActivity, listenerOptions);
    }
    win.addEventListener('pointermove', onPointerMove, listenerOptions);
  }
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', onVisibilityChange);
  }

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function dispose() {
    listeners.clear();
    if (win && typeof win.removeEventListener === 'function') {
      for (const eventName of DIRECT_ACTIVITY_EVENTS) {
        win.removeEventListener(eventName, onDirectActivity, true);
      }
      win.removeEventListener('pointermove', onPointerMove, true);
    }
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('visibilitychange', onVisibilityChange);
    }
  }

  return {
    isVisible,
    isRecentlyActive,
    isForegroundActive,
    noteActivity,
    subscribe,
    dispose
  };
}

let defaultTracker: AnalyticsActivityTracker | null = null;

function getDefaultTracker() {
  if (!defaultTracker) {
    defaultTracker = createAnalyticsActivityTracker();
  }
  return defaultTracker;
}

// Install listeners promptly in browser contexts so interactions before any
// passive impression component mounts still refresh the activity timestamp.
if (typeof window !== 'undefined') {
  getDefaultTracker();
}

export function isAnalyticsTabVisible() {
  return getDefaultTracker().isVisible();
}

export function isAnalyticsUserRecentlyActive() {
  return getDefaultTracker().isRecentlyActive();
}

export function isAnalyticsForegroundActive() {
  return getDefaultTracker().isForegroundActive();
}

export function noteAnalyticsUserActivity() {
  getDefaultTracker().noteActivity();
}

export function subscribeToAnalyticsForegroundResume(listener: () => void) {
  return getDefaultTracker().subscribe(listener);
}
