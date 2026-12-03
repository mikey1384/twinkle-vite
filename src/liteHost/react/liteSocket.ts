// The lite host's socket: the website's own client (constants/sockets/api),
// signed in with the app pass from this origin's `token` storage key. The
// server binds an app-pass socket to this one app (twinkle-api
// socket/lumineAppSocketGuard.ts): its worlds, app chat rooms, this app's
// notification room, and (for signed-in Twinkle members only) strictly
// app-scoped Twinkle presence ("Playing <App>" + Live Now). Never Twinkle
// chat rooms, DMs, or Twinkle-wide presence broadcasts. Once bound, the shared
// bridge's world/chat requests stop waiting (helpers/socketAuthReady.ts),
// exactly as on twin-kle.com.
import { socket, socketKeepalive } from '~/constants/sockets/api';
import {
  clearSocketAuthReady,
  isSocketAuthReadyForUser,
  markSocketAuthReady,
  SOCKET_BIND_ACK_TIMEOUT_MS
} from '~/helpers/socketAuthReady';
import {
  clearPresenceContinuity,
  getPresenceContinuityBindMetadata,
  recordCanonicalPresenceContinuity
} from '~/helpers/presenceContinuity';
import { emitLatestState } from '~/helpers/socketStateEmit';
import { getTwinkleDeviceId } from '~/helpers/userDataHelpers';

function randomId() {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export interface LiteSocketIdentity {
  userId: number;
  username: string;
  profilePicUrl: string | null;
  token: string;
  // True only for signed-in Twinkle members; app-only accounts never emit
  // Twinkle presence.
  presenceEligible: boolean;
}

export function createLiteSocketBinder() {
  let identity: LiteSocketIdentity | null = null;
  let bindSeq = 0;
  let stopHeartbeat: (() => void) | null = null;

  function stopUserHeartbeat() {
    if (!stopHeartbeat) return;
    stopHeartbeat();
    stopHeartbeat = null;
  }

  function startUserHeartbeat() {
    const current = identity;
    if (
      stopHeartbeat ||
      !current?.presenceEligible ||
      !socket.connected ||
      typeof document === 'undefined' ||
      document.visibilityState !== 'visible'
    ) {
      return;
    }
    stopHeartbeat = socketKeepalive.subscribe(() => {
      const live = identity;
      if (
        !live?.presenceEligible ||
        !socket.connected ||
        document.visibilityState !== 'visible'
      ) {
        stopUserHeartbeat();
        return;
      }
      if (isSocketAuthReadyForUser(live.userId)) {
        socket.emit('user_heartbeat');
      }
    });
  }

  function recordContinuity(payload?: {
    userId?: number;
    continuityToken?: string;
    continuityExpiresAt?: number;
  }) {
    const current = identity;
    if (!current?.presenceEligible || !payload?.continuityToken) return;
    if (Number(payload.userId || 0) !== current.userId) return;
    recordCanonicalPresenceContinuity({
      userId: current.userId,
      token: payload.continuityToken,
      expiresAt: Number(payload.continuityExpiresAt || 0)
    });
  }

  function emitAwayStatus(visible: boolean) {
    const current = identity;
    if (!current?.presenceEligible || !isSocketAuthReadyForUser(current.userId)) {
      return;
    }
    emitLatestState(socket, 'change_away_status', visible);
  }

  function onVisibilityChange() {
    if (typeof document === 'undefined') return;
    const visible = document.visibilityState === 'visible';
    if (visible) {
      emitAwayStatus(true);
      startUserHeartbeat();
    } else {
      stopUserHeartbeat();
      emitAwayStatus(false);
    }
  }

  function onFocus() {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
      return;
    }
    emitAwayStatus(true);
    startUserHeartbeat();
  }

  function onOnline() {
    if (identity && !socket.connected) {
      socket.connect();
      return;
    }
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      emitAwayStatus(true);
      startUserHeartbeat();
    }
  }

  function bind() {
    const current = identity;
    if (!current || !socket.connected) return;
    const seq = ++bindSeq;
    const presenceMeta = current.presenceEligible
      ? getPresenceContinuityBindMetadata(current.userId)
      : { presenceSessionId: randomId(), presenceVisible: false };
    socket.timeout(SOCKET_BIND_ACK_TIMEOUT_MS).emit(
      'bind_uid_to_socket',
      {
        chatBindId: randomId(),
        userId: current.userId,
        username: current.username,
        profilePicUrl: current.profilePicUrl || '',
        token: current.token,
        deviceId: getTwinkleDeviceId(),
        ...presenceMeta
      },
      (
        error: Error | null,
        result?: { authError?: boolean; bindError?: boolean }
      ) => {
        if (seq !== bindSeq || identity !== current) return;
        if (error || result?.authError || result?.bindError) {
          stopUserHeartbeat();
          clearSocketAuthReady();
          return;
        }
        markSocketAuthReady(current.userId);
        if (current.presenceEligible) {
          const currentVisible =
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';
          // Reconcile any visibility change that happened while the bind
          // round-trip was in flight (when emitAwayStatus was gated on auth).
          if (currentVisible !== presenceMeta.presenceVisible) {
            emitLatestState(socket, 'change_away_status', currentVisible);
          }
          if (currentVisible) {
            startUserHeartbeat();
          } else {
            stopUserHeartbeat();
          }
        }
      }
    );
  }

  function onDisconnect() {
    stopUserHeartbeat();
    clearSocketAuthReady();
  }

  socket.on('connect', bind);
  socket.on('disconnect', onDisconnect);
  socket.on('online_acknowledged', recordContinuity);
  socket.on('presence_continuity_updated', recordContinuity);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
  }

  return {
    setIdentity(next: LiteSocketIdentity | null) {
      const previous = identity;
      identity = next;
      if (
        previous &&
        next &&
        previous.userId === next.userId &&
        previous.presenceEligible === next.presenceEligible &&
        previous.token !== next.token &&
        socket.connected &&
        isSocketAuthReadyForUser(next.userId)
      ) {
        // A refreshed app pass while the socket is already bound stays bound.
        return;
      }
      if (
        previous?.presenceEligible &&
        (!next ||
          !next.presenceEligible ||
          previous.userId !== next.userId) &&
        isSocketAuthReadyForUser(previous.userId)
      ) {
        socket.emit('set_user_activity', null);
      }
      if (!next?.presenceEligible || previous?.userId !== next.userId) {
        clearPresenceContinuity();
      }
      stopUserHeartbeat();
      clearSocketAuthReady();
      if (previous && !next) {
        // Signed out: drop the member's socket identity entirely.
        bindSeq += 1;
        socket.disconnect();
        socket.connect();
        return;
      }
      if (!socket.connected) {
        socket.connect();
        return;
      }
      bind();
    },
    dispose() {
      stopUserHeartbeat();
      socket.off('connect', bind);
      socket.off('disconnect', onDisconnect);
      socket.off('online_acknowledged', recordContinuity);
      socket.off('presence_continuity_updated', recordContinuity);
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocus);
        window.removeEventListener('online', onOnline);
      }
    }
  };
}
