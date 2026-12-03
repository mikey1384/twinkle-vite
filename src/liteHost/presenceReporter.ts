// Pure controller for app-scoped Twinkle presence reporting from LiteHost
// (custom domains and *.lumine.app). Kept free of app/Vite-env imports so
// Node tests can load it directly.
import { TWINKLE_SOCKET_AUTH_READY_EVENT } from '~/constants/socketEvents';
import { withJoinable } from '~/helpers/socialWalkups';
import { USER_ACTIVITY_INPUT_EVENT } from '~/helpers/userActivity';

export const LITE_ACTIVITY_HEARTBEAT_MS = 25_000;
export const LITE_INTERACTION_THROTTLE_MS = 30_000;
export const LITE_PENDING_INTERACTION_MAX_AGE_MS = 15_000;

export interface LitePresenceSocket {
  emit(event: string, ...args: any[]): any;
  timeout(ms: number): { emit(event: string, ...args: any[]): any };
  on(event: string, listener: (...args: any[]) => void): any;
  off(event: string, listener: (...args: any[]) => void): any;
}

export interface LiteJoinableStore {
  get(buildId: number): any;
  subscribe(listener: () => void): () => void;
}

export interface LitePresenceReporterDeps {
  buildId: number;
  userId: number;
  getWalkupsAllowed: () => boolean;
  socket: LitePresenceSocket;
  win: Pick<Window, 'addEventListener' | 'removeEventListener'>;
  doc: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'>;
  store: LiteJoinableStore;
  isAuthReady: (userId: number) => boolean;
  now?: () => number;
  scheduleTimeout?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>;
  cancelTimeout?: (id: ReturnType<typeof setTimeout> | undefined) => void;
  scheduleInterval?: (fn: () => void, ms: number) => ReturnType<typeof setInterval>;
  cancelInterval?: (id: ReturnType<typeof setInterval> | undefined) => void;
}

export function createLitePresenceReporter({
  buildId,
  userId,
  getWalkupsAllowed,
  socket: sock,
  win,
  doc,
  store,
  isAuthReady,
  now = Date.now,
  scheduleTimeout = (fn, ms) => setTimeout(fn, ms),
  cancelTimeout = (id) => {
    if (id !== undefined) clearTimeout(id);
  },
  scheduleInterval = (fn, ms) => setInterval(fn, ms),
  cancelInterval = (id) => {
    if (id !== undefined) clearInterval(id);
  }
}: LitePresenceReporterDeps) {
  let stopped = false;
  let revision = 0;
  let lastKey = '';
  let lastInputAt = -Infinity;
  let pendingInteractionAt = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  function report(force = false) {
    if (stopped || !isAuthReady(userId)) return;
    const activity = withJoinable(
      { kind: 'app' as const, id: buildId },
      {
        walkupsAllowed: getWalkupsAllowed(),
        store: store as any
      }
    );
    const key = JSON.stringify(activity);
    if (!force && key === lastKey) return;
    lastKey = key;
    const requestRevision = ++revision;
    cancelTimeout(retry);
    retry = undefined;
    sock
      .timeout(8000)
      .emit('set_user_activity', activity, (error: any, response: any) => {
        if (stopped || requestRevision !== revision) return;
        if (error || response?.ok !== true) {
          lastKey = '';
          const delay = Math.max(
            1000,
            Math.min(25_000, Number(response?.retryAfterMs) || 5000)
          );
          retry = scheduleTimeout(() => report(true), delay);
        }
      });
  }

  function emitInteractionIfAllowed() {
    if (stopped || doc.visibilityState !== 'visible') return;
    const currentTime = now();
    if (!isAuthReady(userId)) {
      pendingInteractionAt = currentTime;
      return;
    }
    if (currentTime - lastInputAt < LITE_INTERACTION_THROTTLE_MS) return;
    lastInputAt = currentTime;
    pendingInteractionAt = 0;
    sock.emit('presence_user_action', { type: 'game-interaction' });
  }

  function flushPendingInteraction() {
    if (
      stopped ||
      !pendingInteractionAt ||
      doc.visibilityState !== 'visible' ||
      !isAuthReady(userId)
    ) {
      return;
    }
    const currentTime = now();
    const age = currentTime - pendingInteractionAt;
    pendingInteractionAt = 0;
    if (age >= 0 && age <= LITE_PENDING_INTERACTION_MAX_AGE_MS) {
      if (currentTime - lastInputAt >= LITE_INTERACTION_THROTTLE_MS) {
        lastInputAt = currentTime;
        sock.emit('presence_user_action', { type: 'game-interaction' });
      }
    }
  }

  function handleUserInput(event: Event) {
    if (stopped || doc.visibilityState !== 'visible') return;
    if (event.type === USER_ACTIVITY_INPUT_EVENT) {
      if (Number((event as CustomEvent).detail?.buildId) !== buildId) return;
    } else if (!event.isTrusted) {
      return;
    }
    emitInteractionIfAllowed();
  }

  function handleAuthReady() {
    flushPendingInteraction();
    report(true);
  }

  function handleOnlineAcknowledged() {
    report(true);
  }

  function handleVisibilityChange() {
    if (doc.visibilityState === 'visible') report(true);
  }

  function handleFocus() {
    if (doc.visibilityState === 'visible') report(true);
  }

  function handlePageShow(event: Event) {
    if ((event as PageTransitionEvent).persisted) report(true);
  }

  function handleDisconnect() {
    revision++;
    lastKey = '';
    // Allow immediate re-qualification on the next real interaction after a
    // reconnect instead of waiting out the previous socket's 30 s throttle.
    lastInputAt = -Infinity;
    cancelTimeout(retry);
    retry = undefined;
  }

  function handlePageHide() {
    if (isAuthReady(userId)) {
      sock.emit('set_user_activity', null);
    }
    revision++;
    lastKey = '';
    cancelTimeout(retry);
    retry = undefined;
  }

  function handleJoinableChange() {
    report(false);
  }

  const unsubscribeJoinable = store.subscribe(handleJoinableChange);
  const heartbeat = scheduleInterval(() => {
    if (doc.visibilityState === 'visible') report(true);
  }, LITE_ACTIVITY_HEARTBEAT_MS);

  win.addEventListener('pointerdown', handleUserInput, true);
  win.addEventListener('keydown', handleUserInput, true);
  win.addEventListener('touchstart', handleUserInput, {
    capture: true,
    passive: true
  });
  win.addEventListener('wheel', handleUserInput, {
    capture: true,
    passive: true
  });
  win.addEventListener(USER_ACTIVITY_INPUT_EVENT, handleUserInput);
  win.addEventListener('pagehide', handlePageHide);
  win.addEventListener('pageshow', handlePageShow);
  win.addEventListener('focus', handleFocus);
  win.addEventListener(TWINKLE_SOCKET_AUTH_READY_EVENT, handleAuthReady);
  doc.addEventListener('visibilitychange', handleVisibilityChange);
  sock.on('online_acknowledged', handleOnlineAcknowledged);
  sock.on('disconnect', handleDisconnect);

  report(true);

  return {
    notifyPolicyChanged() {
      report(false);
    },
    stop() {
      if (stopped) return;
      handlePageHide();
      stopped = true;
      unsubscribeJoinable();
      cancelInterval(heartbeat);
      cancelTimeout(retry);
      retry = undefined;
      win.removeEventListener('pointerdown', handleUserInput, true);
      win.removeEventListener('keydown', handleUserInput, true);
      win.removeEventListener('touchstart', handleUserInput, true);
      win.removeEventListener('wheel', handleUserInput, true);
      win.removeEventListener(USER_ACTIVITY_INPUT_EVENT, handleUserInput);
      win.removeEventListener('pagehide', handlePageHide);
      win.removeEventListener('pageshow', handlePageShow);
      win.removeEventListener('focus', handleFocus);
      win.removeEventListener(TWINKLE_SOCKET_AUTH_READY_EVENT, handleAuthReady);
      doc.removeEventListener('visibilitychange', handleVisibilityChange);
      sock.off('online_acknowledged', handleOnlineAcknowledged);
      sock.off('disconnect', handleDisconnect);
    }
  };
}
