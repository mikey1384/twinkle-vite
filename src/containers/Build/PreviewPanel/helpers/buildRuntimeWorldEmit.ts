import { buildRuntimeWorldAdmission } from './buildRuntimeWorldAdmission';

export const BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS = 8000;
export const BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS = 1800;

const HIGH_FREQUENCY_VOLATILE_WORLD_EVENTS = new Set([
  'build_app_world_update_presence',
  'build_app_world_send'
]);

export function shouldUseReliableBuildRuntimeWorldEmit(eventName: string) {
  return (
    eventName === 'build_app_world_join' ||
    eventName === 'build_app_world_leave' ||
    // A dropped land edit would leave the editor's change unconfirmed.
    eventName === 'build_app_world_edit' ||
    // WebRTC SDP/ICE signaling must not be dropped by volatile emits.
    eventName === 'build_app_world_rtc_signal'
  );
}

export function resolveBuildRuntimeWorldRequestTimeoutMs(
  eventName: string,
  overrideTimeoutMs?: number
) {
  if (
    typeof overrideTimeoutMs === 'number' &&
    Number.isFinite(overrideTimeoutMs) &&
    overrideTimeoutMs > 0
  ) {
    return overrideTimeoutMs;
  }
  if (HIGH_FREQUENCY_VOLATILE_WORLD_EVENTS.has(eventName)) {
    return BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS;
  }
  return BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS;
}

export function isBuildRuntimeWorldSocketWritable(targetSocket: any) {
  if (!targetSocket?.connected) return false;
  const engine = targetSocket?.io?.engine;
  if (!engine) return true;
  return Boolean(engine.transport?.writable);
}

function resetSocketEmitFlags(targetSocket: any) {
  if (
    targetSocket &&
    typeof targetSocket === 'object' &&
    'flags' in targetSocket
  ) {
    targetSocket.flags = {};
  }
}

function cleanupPendingAck(
  targetSocket: any,
  ackIdBeforeEmit: number | null
) {
  if (
    ackIdBeforeEmit !== null &&
    targetSocket?.acks &&
    Object.prototype.hasOwnProperty.call(targetSocket.acks, ackIdBeforeEmit)
  ) {
    delete targetSocket.acks[ackIdBeforeEmit];
  }
}

export interface BuildRuntimeWorldEmitError extends Error {
  code?: string;
  reachedServer?: boolean;
}

export interface BuildRuntimeWorldAdmissionLike {
  admit(eventName: string): { admitted: boolean; retryAfterMs: number };
}

export function emitBuildRuntimeWorldSocketRequest({
  socket: targetSocket,
  eventName,
  payload,
  timeoutMs,
  admission = buildRuntimeWorldAdmission,
  createError,
  attachAckDetails
}: {
  socket: any;
  eventName: string;
  payload: Record<string, any>;
  timeoutMs?: number;
  admission?: BuildRuntimeWorldAdmissionLike;
  createError: (message: string, code: string) => BuildRuntimeWorldEmitError;
  attachAckDetails?: (error: BuildRuntimeWorldEmitError, response: any) => void;
}) {
  return new Promise<Record<string, any>>((resolve, reject) => {
    const useReliableEmit = shouldUseReliableBuildRuntimeWorldEmit(eventName);
    if (!targetSocket?.connected) {
      reject(
        createError('Socket is not connected', 'WORLD_SOCKET_DISCONNECTED')
      );
      return;
    }
    // Check transport writability for BOTH reliable and volatile emits.
    // socket.io-client's socket.volatile.emit(..., ack) registers the ack in
    // socket.acks BEFORE discarding the packet when !transport.writable,
    // leaving the ack leaked and hanging the Promise until timeout.
    if (!isBuildRuntimeWorldSocketWritable(targetSocket)) {
      reject(
        createError('Socket transport is not ready', 'WORLD_SOCKET_NOT_READY')
      );
      return;
    }
    const admitted = admission.admit(eventName);
    if (!admitted.admitted) {
      reject(
        createError(
          `World updates are arriving too quickly. Drop this transient update and try again in ${admitted.retryAfterMs}ms.`,
          'WORLD_EVENT_RATE_LIMITED'
        )
      );
      return;
    }
    const effectiveTimeoutMs = resolveBuildRuntimeWorldRequestTimeoutMs(
      eventName,
      timeoutMs
    );
    let settled = false;
    const handleServerResponse = (response: any) => {
      if (!response?.ok) {
        const serverError = createError(
          response?.error || 'World request failed',
          response?.code || 'WORLD_REQUEST_FAILED'
        );
        attachAckDetails?.(serverError, response);
        // The backend acked with a failure (room full / validation / auth),
        // so it already recorded its own join telemetry row. Mark it so we
        // don't ALSO log a client-side "bridge" failure for the same event.
        serverError.reachedServer = true;
        reject(serverError);
        return;
      }
      resolve(response);
    };
    const ackIdBeforeEmit =
      typeof targetSocket.ids === 'number' ? targetSocket.ids : null;

    // Prefer socket.io-client's built-in .timeout(ms), which automatically
    // deletes socket.acks[id] and removes unsent packets from sendBuffer when
    // an acknowledgement does not arrive in time. Access .volatile at most once
    // and reset socket.flags on synchronous throw so an unserializable iframe
    // payload can never poison flags on the shared website socket.
    if (typeof targetSocket.timeout === 'function') {
      try {
        const emitter = useReliableEmit
          ? targetSocket
          : targetSocket.volatile || targetSocket;
        emitter
          .timeout(effectiveTimeoutMs)
          .emit(eventName, payload, (timeoutErr: any, response: any) => {
            if (settled) return;
            settled = true;
            if (timeoutErr) {
              const isDisconnected =
                !targetSocket?.connected ||
                /disconnect/i.test(String(timeoutErr?.message || ''));
              reject(
                createError(
                  isDisconnected
                    ? 'Socket is not connected'
                    : 'World request timed out',
                  isDisconnected
                    ? 'WORLD_SOCKET_DISCONNECTED'
                    : 'WORLD_REQUEST_TIMED_OUT'
                )
              );
              return;
            }
            handleServerResponse(response);
          });
      } catch (emitError: any) {
        settled = true;
        resetSocketEmitFlags(targetSocket);
        cleanupPendingAck(targetSocket, ackIdBeforeEmit);
        reject(
          createError(
            emitError?.message || 'World request failed',
            'WORLD_REQUEST_FAILED'
          )
        );
      }
      return;
    }

    let timeout: ReturnType<typeof setTimeout> | null = null;
    try {
      const emitter = useReliableEmit
        ? targetSocket
        : targetSocket.volatile || targetSocket;
      emitter.emit(eventName, payload, (response: any) => {
        if (settled) return;
        settled = true;
        if (timeout !== null) clearTimeout(timeout);
        handleServerResponse(response);
      });
      if (!settled) {
        timeout = setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanupPendingAck(targetSocket, ackIdBeforeEmit);
          reject(
            createError('World request timed out', 'WORLD_REQUEST_TIMED_OUT')
          );
        }, effectiveTimeoutMs);
      }
    } catch (emitError: any) {
      settled = true;
      if (timeout !== null) clearTimeout(timeout);
      resetSocketEmitFlags(targetSocket);
      cleanupPendingAck(targetSocket, ackIdBeforeEmit);
      reject(
        createError(
          emitError?.message || 'World request failed',
          'WORLD_REQUEST_FAILED'
        )
      );
    }
  });
}
