import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS,
  BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS,
  emitBuildRuntimeWorldSocketRequest,
  isBuildRuntimeWorldSocketWritable,
  resolveBuildRuntimeWorldRequestTimeoutMs,
  shouldUseReliableBuildRuntimeWorldEmit
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeWorldEmit';
import { createBuildRuntimeWorldAdmission } from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeWorldAdmission';

function createError(message: string, code: string) {
  const error = new Error(message) as Error & {
    code?: string;
    reachedServer?: boolean;
  };
  error.code = code;
  return error;
}

function createFakeSocketIoClient({
  connected = true,
  writable = true,
  hasTransport = true,
  supportTimeout = true
}: {
  connected?: boolean;
  writable?: boolean;
  hasTransport?: boolean;
  supportTimeout?: boolean;
} = {}) {
  const emitted: Array<{
    eventName: string;
    payload: any;
    volatile: boolean;
    timeout: number | undefined;
    ackId: number;
  }> = [];
  const acks: Record<number, any> = {};
  let volatileGetterReads = 0;

  const fakeSocket: any = {
    connected,
    ids: 0,
    acks,
    flags: {} as { volatile?: boolean; timeout?: number },
    io: {
      engine: {
        transport: hasTransport ? { writable } : undefined
      }
    },
    get volatile() {
      volatileGetterReads += 1;
      fakeSocket.flags.volatile = true;
      return fakeSocket;
    },
    emit(eventName: string, payload: any, ack?: (...args: any[]) => void) {
      const currentFlags = { ...fakeSocket.flags };
      const ackId = fakeSocket.ids++;
      if (typeof ack === 'function') {
        if (currentFlags.timeout !== undefined) {
          const timer = setTimeout(() => {
            delete acks[ackId];
            ack(new Error('operation has timed out'));
          }, currentFlags.timeout);
          const fn: any = (err: any, response?: any) => {
            clearTimeout(timer);
            delete acks[ackId];
            ack(err, response);
          };
          fn.withError = true;
          acks[ackId] = fn;
        } else {
          acks[ackId] = (response: any) => {
            delete acks[ackId];
            ack(response);
          };
        }
      }
      // Mirrors socket.io-client: Encoder.encode (JSON.stringify) runs BEFORE
      // this.flags = {}, so a synchronous throw leaves this.flags populated!
      JSON.stringify(payload);
      // Mirrors socket.io-client: volatile emits discard when !writable AFTER
      // registering the ack callback.
      const isTransportWritable = Boolean(
        fakeSocket.io?.engine?.transport?.writable
      );
      if (!currentFlags.volatile || isTransportWritable) {
        emitted.push({
          eventName,
          payload,
          volatile: Boolean(currentFlags.volatile),
          timeout: currentFlags.timeout,
          ackId
        });
      }
      fakeSocket.flags = {};
      return fakeSocket;
    }
  };

  if (supportTimeout) {
    fakeSocket.timeout = (ms: number) => {
      fakeSocket.flags.timeout = ms;
      return fakeSocket;
    };
  }

  return {
    socket: fakeSocket,
    emitted,
    getVolatileGetterReads: () => volatileGetterReads,
    ack(ackId: number, response: any) {
      const fn = acks[ackId];
      assert.equal(typeof fn, 'function', `expected ack ${ackId} to exist`);
      if (fn.withError) fn(null, response);
      else fn(response);
    },
    disconnectInFlight() {
      fakeSocket.connected = false;
      for (const id of Object.keys(acks)) {
        const fn = acks[Number(id)];
        delete acks[Number(id)];
        if (fn?.withError) {
          fn(new Error('socket has been disconnected'));
        }
      }
    }
  };
}

test('unwritable volatile world emits fail fast in 0ms without emitting, leaking socket.acks, or draining admission tokens', async () => {
  const { socket, emitted, getVolatileGetterReads } = createFakeSocketIoClient({
    connected: true,
    writable: false
  });
  const admission = createBuildRuntimeWorldAdmission({
    now: () => 0,
    eventsPerSecond: 1,
    burst: 1
  });

  for (const eventName of [
    'build_app_world_update_presence',
    'build_app_world_send'
  ]) {
    const startedAt = Date.now();
    await assert.rejects(
      emitBuildRuntimeWorldSocketRequest({
        socket,
        eventName,
        payload: { sessionId: 'sess-1' },
        admission,
        createError
      }),
      (error: any) => error?.code === 'WORLD_SOCKET_NOT_READY'
    );
    assert(
      Date.now() - startedAt < 50,
      `${eventName} should reject immediately when transport is not writable`
    );
  }

  assert.equal(emitted.length, 0);
  assert.equal(Object.keys(socket.acks).length, 0);
  assert.equal(socket.ids, 0);
  assert.equal(getVolatileGetterReads(), 0);
  assert.equal(admission.admit('build_app_world_update_presence').admitted, true);
});

test('disconnected fast-fail preserves admission tokens and rate-limited requests reject cleanly', async () => {
  const { socket } = createFakeSocketIoClient({
    connected: false,
    writable: false
  });
  const admission = createBuildRuntimeWorldAdmission({
    now: () => 0,
    eventsPerSecond: 1,
    burst: 1
  });

  await assert.rejects(
    emitBuildRuntimeWorldSocketRequest({
      socket,
      eventName: 'build_app_world_update_presence',
      payload: { sessionId: 'sess-1' },
      admission,
      createError
    }),
    (error: any) => error?.code === 'WORLD_SOCKET_DISCONNECTED'
  );
  // Token still intact after disconnected fast-fail.
  assert.equal(admission.admit('build_app_world_update_presence').admitted, true);

  // Now bucket is empty; connected writable socket rejects with WORLD_EVENT_RATE_LIMITED.
  const live = createFakeSocketIoClient({ connected: true, writable: true });
  await assert.rejects(
    emitBuildRuntimeWorldSocketRequest({
      socket: live.socket,
      eventName: 'build_app_world_send',
      payload: { sessionId: 'sess-1' },
      admission,
      createError
    }),
    (error: any) => error?.code === 'WORLD_EVENT_RATE_LIMITED'
  );
  assert.equal(live.emitted.length, 0);
});

test('missing engine transport is treated as unwritable to prevent silent volatile discards', async () => {
  const { socket, emitted } = createFakeSocketIoClient({
    connected: true,
    hasTransport: false
  });
  assert.equal(isBuildRuntimeWorldSocketWritable(socket), false);
  await assert.rejects(
    emitBuildRuntimeWorldSocketRequest({
      socket,
      eventName: 'build_app_world_update_presence',
      payload: { sessionId: 'sess-1', presence: { x: 1 } },
      admission: createBuildRuntimeWorldAdmission(),
      createError
    }),
    (error: any) => error?.code === 'WORLD_SOCKET_NOT_READY'
  );
  assert.equal(emitted.length, 0);
  assert.equal(Object.keys(socket.acks).length, 0);
});

test('volatile emits use short ACK timeout (~1.8s), access .volatile once, and clean up socket.acks while reliable emits keep 8s timeout', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });

  assert.equal(
    shouldUseReliableBuildRuntimeWorldEmit('build_app_world_join'),
    true
  );
  assert.equal(
    shouldUseReliableBuildRuntimeWorldEmit('build_app_world_leave'),
    true
  );
  assert.equal(
    shouldUseReliableBuildRuntimeWorldEmit('build_app_world_edit'),
    true
  );
  assert.equal(
    shouldUseReliableBuildRuntimeWorldEmit('build_app_world_update_presence'),
    false
  );
  assert.equal(
    shouldUseReliableBuildRuntimeWorldEmit('build_app_world_send'),
    false
  );

  assert.equal(
    resolveBuildRuntimeWorldRequestTimeoutMs('build_app_world_update_presence'),
    BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS
  );
  assert.equal(
    resolveBuildRuntimeWorldRequestTimeoutMs('build_app_world_send'),
    BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS
  );
  assert.equal(
    resolveBuildRuntimeWorldRequestTimeoutMs('build_app_world_join'),
    BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS
  );
  assert.equal(
    resolveBuildRuntimeWorldRequestTimeoutMs('build_app_world_leave'),
    BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS
  );
  assert.equal(
    resolveBuildRuntimeWorldRequestTimeoutMs('build_app_world_heartbeat'),
    BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS
  );
  assert(
    BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS >= 1500 &&
      BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS <= 2000
  );

  const { socket, emitted, getVolatileGetterReads } = createFakeSocketIoClient({
    connected: true,
    writable: true
  });
  const admission = createBuildRuntimeWorldAdmission();

  let volatileRejected: any = null;
  const volatilePromise = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_update_presence',
    payload: { sessionId: 'sess-1', presence: { x: 1 } },
    admission,
    createError
  }).catch((error) => {
    volatileRejected = error;
  });

  let reliableRejected: any = null;
  const reliablePromise = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_join',
    payload: { buildId: 1340 },
    admission,
    createError
  }).catch((error) => {
    reliableRejected = error;
  });

  assert.equal(getVolatileGetterReads(), 1);
  assert.equal(emitted.length, 2);
  assert.equal(emitted[0].volatile, true);
  assert.equal(emitted[0].timeout, BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS);
  assert.equal(emitted[1].volatile, false);
  assert.equal(emitted[1].timeout, BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS);
  assert.equal(Object.keys(socket.acks).length, 2);

  t.mock.timers.tick(BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS);
  await volatilePromise;
  assert.equal(volatileRejected?.code, 'WORLD_REQUEST_TIMED_OUT');
  assert.equal(
    Object.prototype.hasOwnProperty.call(socket.acks, emitted[0].ackId),
    false,
    'timed-out volatile ack must be removed from socket.acks'
  );
  assert.equal(
    reliableRejected,
    null,
    'reliable join must still be waiting after volatile timeout'
  );

  t.mock.timers.tick(
    BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS -
      BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS
  );
  await reliablePromise;
  assert.equal(reliableRejected?.code, 'WORLD_REQUEST_TIMED_OUT');
  assert.equal(Object.keys(socket.acks).length, 0);
});

test('synchronous emit throw resets socket.flags and cleans up acks without poisoning subsequent calls', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  for (const supportTimeout of [true, false]) {
    const { socket, emitted, ack } = createFakeSocketIoClient({
      connected: true,
      writable: true,
      supportTimeout
    });
    const circular: any = {};
    circular.self = circular;

    await assert.rejects(
      emitBuildRuntimeWorldSocketRequest({
        socket,
        eventName: 'build_app_world_update_presence',
        payload: { sessionId: 'sess-1', presence: circular },
        admission: createBuildRuntimeWorldAdmission(),
        createError
      }),
      (error: any) => error?.code === 'WORLD_REQUEST_FAILED'
    );

    assert.deepEqual(
      socket.flags,
      {},
      `socket.flags must be reset after sync throw (supportTimeout=${supportTimeout})`
    );
    assert.equal(
      Object.keys(socket.acks).length,
      0,
      `socket.acks must be cleaned up after sync throw (supportTimeout=${supportTimeout})`
    );

    // Subsequent unrelated emit on the shared socket must not inherit volatile/timeout flags.
    let unrelatedRes: any = null;
    socket.emit('unrelated_site_event', { ok: 1 }, (res: any) => {
      unrelatedRes = res;
    });
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].volatile, false);
    assert.equal(emitted[0].timeout, undefined);
    ack(emitted[0].ackId, { site: 'healthy' });
    assert.deepEqual(unrelatedRes, { site: 'healthy' });

    // Advancing timers must not affect any later state or reject anything.
    t.mock.timers.tick(BUILD_RUNTIME_WORLD_RELIABLE_TIMEOUT_MS);
  }
});

test('in-flight disconnect cleared by socket.timeout reports WORLD_SOCKET_DISCONNECTED instead of timeout', async () => {
  const { socket, disconnectInFlight } = createFakeSocketIoClient({
    connected: true,
    writable: true
  });

  const pending = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_join',
    payload: { buildId: 1340 },
    admission: createBuildRuntimeWorldAdmission(),
    createError
  });

  disconnectInFlight();

  await assert.rejects(
    pending,
    (error: any) => error?.code === 'WORLD_SOCKET_DISCONNECTED'
  );
  assert.equal(Object.keys(socket.acks).length, 0);
});

test('fallback timeout path (socket without .timeout) still cleans up socket.acks on volatile timeout', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { socket, emitted } = createFakeSocketIoClient({
    connected: true,
    writable: true,
    supportTimeout: false
  });

  let rejected: any = null;
  const pending = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_send',
    payload: { sessionId: 'sess-1', action: { type: 'pvp.act' } },
    admission: createBuildRuntimeWorldAdmission(),
    createError
  }).catch((error) => {
    rejected = error;
  });

  assert.equal(emitted.length, 1);
  assert.equal(Object.keys(socket.acks).length, 1);

  t.mock.timers.tick(BUILD_RUNTIME_WORLD_VOLATILE_TIMEOUT_MS);
  await pending;
  assert.equal(rejected?.code, 'WORLD_REQUEST_TIMED_OUT');
  assert.equal(Object.keys(socket.acks).length, 0);
});

test('writable volatile emit resolves on ok ack and propagates server error details with reachedServer', async () => {
  const { socket, emitted, ack } = createFakeSocketIoClient({
    connected: true,
    writable: true
  });
  const admission = createBuildRuntimeWorldAdmission();

  const okPromise = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_update_presence',
    payload: { sessionId: 'sess-1', presence: { x: 4 } },
    admission,
    createError
  });
  ack(emitted[0].ackId, { ok: true, serverTime: 1234 });
  const okResult = await okPromise;
  assert.deepEqual(okResult, { ok: true, serverTime: 1234 });
  assert.equal(Object.keys(socket.acks).length, 0);

  let attachedResponse: any = null;
  const errPromise = emitBuildRuntimeWorldSocketRequest({
    socket,
    eventName: 'build_app_world_update_presence',
    payload: { sessionId: 'sess-1', presence: { x: 5 } },
    admission,
    createError,
    attachAckDetails: (_err, res) => {
      attachedResponse = res;
    }
  });
  ack(emitted[1].ackId, {
    ok: false,
    code: 'WORLD_SESSION_SUPERSEDED',
    error: 'This world was opened in another tab'
  });
  await assert.rejects(errPromise, (error: any) => {
    assert.equal(error.code, 'WORLD_SESSION_SUPERSEDED');
    assert.equal(error.reachedServer, true);
    return true;
  });
  assert.equal(attachedResponse?.code, 'WORLD_SESSION_SUPERSEDED');
  assert.equal(Object.keys(socket.acks).length, 0);
});
