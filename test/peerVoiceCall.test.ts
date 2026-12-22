import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createPeerVoiceCallController,
  type PeerVoiceIceServersResponse,
  type PeerVoicePeerConnectionLike,
  type PeerVoiceRtpSenderLike,
  type PeerVoiceSocketLike
} from '../src/helpers/peerVoiceController';
import { toTrustedHostAvatarUrl } from '../src/helpers/buildProfilePicUrl';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

const RELAY_CANDIDATE_RAW =
  'candidate:842163049 1 udp 1677729535 198.51.100.12 51123 typ relay raddr 192.168.1.44 rport 54321 generation 0';
const HOST_CANDIDATE_RAW =
  'candidate:1001 1 udp 2122260223 192.168.1.44 54321 typ host generation 0';
const SRFLX_CANDIDATE_RAW =
  'candidate:2002 1 udp 1686052607 203.0.113.5 54321 typ srflx raddr 192.168.1.44 rport 54321 generation 0';

const DIRTY_OFFER_SDP = [
  'v=0',
  'o=- 1 2 IN IP4 127.0.0.1',
  's=-',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  `a=${HOST_CANDIDATE_RAW}`,
  `a=${SRFLX_CANDIDATE_RAW}`,
  `a=${RELAY_CANDIDATE_RAW}`,
  'a=remote-candidates:1 192.168.1.44 54321',
  ''
].join('\r\n');

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMockSocket() {
  const handlers = new Map<string, Set<(...args: any[]) => void>>();
  const emitted: Array<{ event: string; payload: any }> = [];
  let ackResponder:
    | ((
        event: string,
        payload: any,
        ack: (response: Record<string, any>) => void
      ) => void)
    | null = null;

  const socket: PeerVoiceSocketLike & {
    trigger: (event: string, payload: any) => void;
    emitted: typeof emitted;
    setAckResponder: (
      fn: (event: string, payload: any) => Record<string, any>
    ) => void;
    setAsyncAckResponder: (
      fn: (
        event: string,
        payload: any,
        ack: (response: Record<string, any>) => void
      ) => void
    ) => void;
  } = {
    connected: true,
    emitted,
    setAckResponder(fn) {
      ackResponder = (event, payload, ack) => ack(fn(event, payload));
    },
    setAsyncAckResponder(fn) {
      ackResponder = fn;
    },
    on(event, listener) {
      let set = handlers.get(event);
      if (!set) {
        set = new Set();
        handlers.set(event, set);
      }
      set.add(listener);
    },
    off(event, listener) {
      handlers.get(event)?.delete(listener);
    },
    emit(event, payload, ack) {
      emitted.push({ event, payload });
      if (ack) {
        if (ackResponder) {
          ackResponder(event, payload, ack);
        } else {
          ack({ ok: true });
        }
      }
    },
    trigger(event, payload) {
      for (const fn of handlers.get(event) || []) {
        fn(payload);
      }
    }
  };
  return socket;
}

function createFakeStream() {
  const track = {
    kind: 'audio',
    enabled: true,
    stopped: 0,
    stop() {
      this.stopped += 1;
    }
  };
  const stream = {
    getTracks: () => [track],
    getAudioTracks: () => [track]
  } as unknown as MediaStream;
  return { track, stream };
}

function createFakePc(config: RTCConfiguration) {
  const addedCandidates: RTCIceCandidateInit[] = [];
  const replacedTracks: Array<MediaStreamTrack | null> = [];
  const addedTracks: MediaStreamTrack[] = [];
  const transceivers: Array<{ kind: string; init?: RTCRtpTransceiverInit }> = [];
  let remoteDesc: RTCSessionDescriptionInit | null = null;
  let localDesc: RTCSessionDescriptionInit | null = null;
  let closed = false;

  const sender: PeerVoiceRtpSenderLike = {
    async replaceTrack(track) {
      replacedTracks.push(track);
    }
  };

  const pc: PeerVoicePeerConnectionLike & {
    config: RTCConfiguration;
    addedCandidates: RTCIceCandidateInit[];
    replacedTracks: Array<MediaStreamTrack | null>;
    addedTracks: MediaStreamTrack[];
    transceivers: typeof transceivers;
    getRemoteDesc: () => RTCSessionDescriptionInit | null;
    getLocalDesc: () => RTCSessionDescriptionInit | null;
    isClosed: () => boolean;
  } = {
    config,
    addedCandidates,
    replacedTracks,
    addedTracks,
    transceivers,
    iceConnectionState: 'new',
    connectionState: 'new',
    onicecandidate: null,
    oniceconnectionstatechange: null,
    onconnectionstatechange: null,
    ontrack: null,
    getRemoteDesc: () => remoteDesc,
    getLocalDesc: () => localDesc,
    isClosed: () => closed,
    addTrack(track) {
      addedTracks.push(track);
      return sender;
    },
    addTransceiver(trackOrKind, init) {
      transceivers.push({ kind: String(trackOrKind), init });
      return { sender };
    },
    async createOffer() {
      return { type: 'offer', sdp: DIRTY_OFFER_SDP };
    },
    async createAnswer() {
      return { type: 'answer', sdp: DIRTY_OFFER_SDP };
    },
    async setLocalDescription(desc) {
      localDesc = desc;
    },
    async setRemoteDescription(desc) {
      remoteDesc = desc;
    },
    async addIceCandidate(candidate) {
      addedCandidates.push(candidate);
    },
    close() {
      closed = true;
    }
  };
  return pc;
}

function createFixture(options?: {
  iceResponse?: PeerVoiceIceServersResponse;
  micError?: Error;
  getUserMediaImpl?: () => Promise<MediaStream>;
  endAiVoiceCallImpl?: () => Promise<void> | void;
  attachRemoteReturns?: boolean;
  retryRemoteReturns?: boolean;
  disconnectGraceMs?: number;
}) {
  const socket = createMockSocket();
  const pcs: Array<ReturnType<typeof createFakePc>> = [];
  const streams: Array<ReturnType<typeof createFakeStream>> = [];
  const blockedIds = new Set<number>();
  const blockListeners = new Set<() => void>();
  let aiVoiceEnds = 0;
  let remoteCleared = 0;
  let remoteAttached = 0;
  let retryAudioCalls = 0;
  let micCalls = 0;
  let micError = options?.micError ?? null;

  const defaultIce: PeerVoiceIceServersResponse = options?.iceResponse ?? {
    relayAvailable: true,
    iceTransportPolicy: 'relay',
    iceServers: [
      {
        urls: [
          'stun:stun.cloudflare.com:3478',
          'turn:turn.cloudflare.com:3478?transport=udp',
          'turns:turn.cloudflare.com:5349?transport=tcp'
        ],
        username: 'u1',
        credential: 'c1'
      }
    ]
  };

  socket.setAckResponder((event, payload) => {
    if (event === 'peer_voice_invite') {
      return {
        ok: true,
        callId: 'call-101',
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      };
    }
    if (event === 'peer_voice_respond') {
      return {
        ok: true,
        callId: payload.callId,
        action: payload.action,
        peer: { userId: 42, username: 'SkyBuilder', profilePicUrl: null }
      };
    }
    return { ok: true };
  });

  const controller = createPeerVoiceCallController({
    socket,
    fetchIceServers: async () => defaultIce,
    getUserMedia: async () => {
      micCalls += 1;
      if (options?.getUserMediaImpl) return await options.getUserMediaImpl();
      if (micError) throw micError;
      const s = createFakeStream();
      streams.push(s);
      return s.stream;
    },
    createPeerConnection: (config) => {
      const pc = createFakePc(config);
      pcs.push(pc);
      return pc;
    },
    attachRemoteStream: async () => {
      remoteAttached += 1;
      return options?.attachRemoteReturns ?? true;
    },
    retryRemoteAudioPlay: async () => {
      retryAudioCalls += 1;
      return options?.retryRemoteReturns ?? true;
    },
    clearRemoteStream: () => {
      remoteCleared += 1;
    },
    subscribeBlockList: (fn) => {
      blockListeners.add(fn);
      return () => blockListeners.delete(fn);
    },
    isUserBlocked: (id) => blockedIds.has(id),
    endAiVoiceCall: () => {
      aiVoiceEnds += 1;
      return options?.endAiVoiceCallImpl?.();
    },
    disconnectGraceMs: options?.disconnectGraceMs ?? 40,
    handshakeTimeoutMs: 5_000,
    errorTtlMs: 0
  });

  return {
    socket,
    pcs,
    streams,
    controller,
    setMicError: (err: Error | null) => {
      micError = err;
    },
    blockUser: (id: number) => {
      blockedIds.add(id);
      blockListeners.forEach((fn) => fn());
    },
    getAiVoiceEnds: () => aiVoiceEnds,
    getRemoteCleared: () => remoteCleared,
    getRemoteAttached: () => remoteAttached,
    getRetryAudioCalls: () => retryAudioCalls,
    getMicCalls: () => micCalls
  };
}

async function flushMicrotasks() {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
  }
}

test('P0 avatar sanitizer strictly allows CloudFront https and safe /img/ paths only', () => {
  const cdn = 'https://d2n0example.cloudfront.net';
  assert.equal(
    toTrustedHostAvatarUrl({ src: '/pictures/5.jpg', cloudFrontBaseUrl: cdn }),
    'https://d2n0example.cloudfront.net/pictures/5.jpg'
  );
  assert.equal(
    toTrustedHostAvatarUrl({ src: 'pictures/5.jpg', cloudFrontBaseUrl: cdn }),
    'https://d2n0example.cloudfront.net/pictures/5.jpg'
  );
  assert.equal(
    toTrustedHostAvatarUrl({
      src: 'https://d2n0example.cloudfront.net/pictures/5.jpg',
      cloudFrontBaseUrl: cdn
    }),
    'https://d2n0example.cloudfront.net/pictures/5.jpg'
  );
  assert.equal(
    toTrustedHostAvatarUrl({ src: '/img/default.png', cloudFrontBaseUrl: cdn }),
    '/img/default.png'
  );

  // Every untrusted / IP-leaking / scheme-bypassing input MUST be rejected.
  for (const bad of [
    'https://attacker.example/pixel.png',
    'http://d2n0example.cloudfront.net/pictures/5.jpg',
    'data:image/svg+xml;utf8,<svg/>',
    'blob:https://d2n0example.cloudfront.net/123',
    'javascript:alert(1)',
    '//attacker.example/pixel.png',
    '/img/../secret.png',
    'pictures/5.jpg\r\nX-Injected: 1',
    'pictures\\5.jpg',
    '',
    null,
    undefined
  ]) {
    assert.equal(
      toTrustedHostAvatarUrl({ src: bad, cloudFrontBaseUrl: cdn }),
      '',
      `must reject: ${String(bad)}`
    );
  }
});

test('enforces strict relay-only ICE config, strips STUN URLs, and sanitizes outbound/inbound SDP & candidates', async () => {
  const f = createFixture();

  await f.controller.requestCall({ userId: 77, buildId: 363 });
  await flushMicrotasks();
  assert.equal(f.getAiVoiceEnds(), 1);
  assert.equal(f.controller.getSnapshot().status, 'inviting');
  assert.equal(f.controller.getSnapshot().ownerBuildId, 363);
  assert.equal(f.controller.getSnapshot().voiceDucked, false);

  // Peer accepts -> caller enters connecting (voiceDucked becomes true) and creates relay-only PC
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77,
    peer: { userId: 77, username: 'Nova', profilePicUrl: '/pic/77.png' }
  });
  await flushMicrotasks();

  assert.equal(f.controller.getSnapshot().status, 'connecting');
  assert.equal(f.controller.getSnapshot().voiceDucked, true);
  assert.equal(f.pcs.length, 1);

  const pc = f.pcs[0];
  assert.equal(pc.config.iceTransportPolicy, 'relay');
  assert.deepEqual(pc.config.iceServers, [
    {
      urls: [
        'turn:turn.cloudflare.com:3478?transport=udp',
        'turns:turn.cloudflare.com:5349?transport=tcp'
      ],
      username: 'u1',
      credential: 'c1'
    }
  ]);

  // Verify outbound SDP offer stripped host, srflx, remote-candidates, and scrubbed raddr/rport
  const offerEmit = f.socket.emitted.find(
    (e) => e.event === 'peer_voice_signal' && e.payload.type === 'offer'
  );
  assert.ok(offerEmit);
  const sentSdp: string = offerEmit.payload.payload.sdp;
  assert.doesNotMatch(sentSdp, /\btyp\s+(?:host|srflx|prflx)\b/i);
  assert.doesNotMatch(sentSdp, /a=remote-candidates:/i);
  assert.doesNotMatch(sentSdp, /192\.168\.1\.44/);
  assert.match(sentSdp, /typ relay raddr 0\.0\.0\.0 rport 0/);

  // Verify outbound ICE candidates: host and srflx dropped, relay scrubbed
  pc.onicecandidate?.({ candidate: { candidate: HOST_CANDIDATE_RAW, sdpMid: '0', sdpMLineIndex: 0 } });
  pc.onicecandidate?.({ candidate: { candidate: SRFLX_CANDIDATE_RAW, sdpMid: '0', sdpMLineIndex: 0 } });
  pc.onicecandidate?.({ candidate: { candidate: RELAY_CANDIDATE_RAW, sdpMid: '0', sdpMLineIndex: 0 } });
  const iceEmits = f.socket.emitted.filter(
    (e) => e.event === 'peer_voice_signal' && e.payload.type === 'ice'
  );
  assert.equal(iceEmits.length, 1);
  assert.doesNotMatch(iceEmits[0].payload.payload.candidate, /192\.168\.1\.44/);
  assert.match(iceEmits[0].payload.payload.candidate, /typ relay raddr 0\.0\.0\.0 rport 0/);

  // Inbound answer + inbound non-relay & relay ICE candidates
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  assert.doesNotMatch(pc.getRemoteDesc()?.sdp || '', /\btyp\s+(?:host|srflx)\b/i);
  assert.doesNotMatch(pc.getRemoteDesc()?.sdp || '', /192\.168\.1\.44/);

  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'ice',
    payload: { candidate: HOST_CANDIDATE_RAW, sdpMid: '0', sdpMLineIndex: 0 }
  });
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'ice',
    payload: { candidate: RELAY_CANDIDATE_RAW, sdpMid: '0', sdpMLineIndex: 0 }
  });
  await flushMicrotasks();
  assert.equal(pc.addedCandidates.length, 1);
  assert.match(pc.addedCandidates[0].candidate || '', /typ relay raddr 0\.0\.0\.0 rport 0/);

  // Transition to active on ICE connected -> voiceDucked stays true; hangup clears it
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');
  assert.equal(f.controller.getSnapshot().voiceDucked, true);

  // Mute toggles track.enabled
  f.controller.toggleMuted();
  assert.equal(f.controller.getSnapshot().muted, true);
  assert.equal(f.streams[0].track.enabled, false);

  f.controller.hangup('done');
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.equal(f.controller.getSnapshot().voiceDucked, false);
  assert.equal(f.streams[0].track.stopped, 1);
  assert.equal(pc.isClosed(), true);
  f.controller.dispose();
});

test('P1 #4 requestCall closes async race gap: blocks concurrent invites and cancels on logout/block during await', async () => {
  const aiEndGate = deferred<void>();
  let inviteAckFn: ((res: Record<string, any>) => void) | null = null;
  const f = createFixture({
    endAiVoiceCallImpl: () => aiEndGate.promise
  });
  f.socket.setAsyncAckResponder((event, _payload, ack) => {
    if (event === 'peer_voice_invite') {
      inviteAckFn = ack;
    } else {
      ack({ ok: true });
    }
  });

  // First requestCall transitions to 'inviting' synchronously BEFORE awaits
  const first = f.controller.requestCall({ userId: 77, buildId: 363 });
  assert.equal(f.controller.getSnapshot().status, 'inviting');

  // Second concurrent requestCall is rejected immediately
  await assert.rejects(
    f.controller.requestCall({ userId: 78, buildId: 363 }),
    (err: any) => err.code === 'voice_busy'
  );

  // Release endAiVoiceCall -> invite is emitted; user logs out while invite ack is in flight
  aiEndGate.resolve();
  await flushMicrotasks();
  assert.ok(inviteAckFn, 'peer_voice_invite should have been emitted');
  f.controller.hangup('logout');
  assert.equal(f.controller.getSnapshot().status, 'idle');

  // Late invite ack arrives -> must immediately emit peer_voice_cancel and NOT re-enter inviting!
  inviteAckFn!({ ok: true, callId: 'call-stale-1', expiresAt: Date.now() + 20_000 });
  await assert.rejects(first, (err: any) => err.code === 'voice_cancelled');
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_cancel' &&
        e.payload.callId === 'call-stale-1'
    )
  );
  f.controller.dispose();
});

test('P1 #5 + P2 #7 double-tap acceptIncoming leaks zero media/PCs and clears inviteExpiryTimer before slow mic prompt', async () => {
  const micGate = deferred<MediaStream>();
  const f = createFixture({
    getUserMediaImpl: () => micGate.promise
  });

  // Incoming invite with very short 30ms TTL
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-303',
    from: { userId: 42, username: 'SkyBuilder', profilePicUrl: null },
    expiresAt: Date.now() + 30
  });
  assert.equal(f.controller.getSnapshot().status, 'incoming');

  // Rapid double-tap on Accept
  const firstAccept = f.controller.acceptIncoming();
  const secondAccept = f.controller.acceptIncoming();
  assert.equal(await secondAccept, false, 'second rapid Accept must return false');
  assert.equal(f.controller.getSnapshot().status, 'connecting');
  assert.equal(f.getMicCalls(), 1, 'getUserMedia must only be called once');

  // Wait 80ms (> 30ms TTL + 50ms) while browser mic prompt is still open —
  // inviteExpiryTimer MUST have been cleared so the call stays connecting!
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(f.controller.getSnapshot().status, 'connecting');

  // Now user clicks "Allow" on mic prompt -> completes cleanly with single PC
  const mic = createFakeStream();
  micGate.resolve(mic.stream);
  assert.equal(await firstAccept, true);
  await flushMicrotasks();
  assert.equal(f.pcs.length, 1);
  assert.equal(f.pcs[0].addedTracks.length, 1);
  f.controller.dispose();
});

test('P1 #6 late-acquired caller microphone attaches immediately via replaceTrack onto existing RTCPeerConnection', async () => {
  const micGate = deferred<MediaStream>();
  const f = createFixture({
    getUserMediaImpl: () => micGate.promise
  });

  // Caller invites -> getUserMedia prompt is still pending
  await f.controller.requestCall({ userId: 77, buildId: 363 });
  assert.equal(f.getMicCalls(), 1);

  // Callee accepts BEFORE caller clicks "Allow" on browser mic prompt
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77,
    peer: { userId: 77, username: 'Nova', profilePicUrl: null }
  });
  await flushMicrotasks();
  assert.equal(f.pcs.length, 1);
  const pc = f.pcs[0];
  assert.equal(pc.transceivers.length, 1);
  assert.equal(pc.replacedTracks.length, 0);

  // Caller clicks "Allow" 2 seconds later -> track MUST be attached to pc immediately
  const lateMic = createFakeStream();
  micGate.resolve(lateMic.stream);
  await flushMicrotasks();
  assert.equal(pc.replacedTracks.length, 1);
  assert.equal(pc.replacedTracks[0], lateMic.track);
  assert.equal(f.controller.getSnapshot().needsMicGesture, false);
  f.controller.dispose();
});

test('refuses call cleanly if TURN relay returns only STUN servers or relayAvailable=false', async () => {
  const f = createFixture({
    iceResponse: {
      relayAvailable: true,
      iceServers: [{ urls: ['stun:stun.l.google.com:19302'], username: 'a', credential: 'b' }]
    }
  });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();

  assert.equal(f.pcs.length, 0);
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.match(f.controller.getSnapshot().error || '', /relay is unavailable/i);
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_signal' &&
        e.payload.type === 'bye' &&
        e.payload.payload.reason === 'relay_unavailable'
    )
  );
  f.controller.dispose();
});

test('blocking active peer immediately hangs up and blocks future invites/incoming calls', async () => {
  const f = createFixture();
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-202',
    from: { userId: 42, username: 'SkyBuilder', profilePicUrl: null },
    expiresAt: Date.now() + 20_000
  });
  assert.equal(f.controller.getSnapshot().status, 'incoming');
  assert.equal(f.controller.getSnapshot().voiceDucked, false);

  await f.controller.acceptIncoming();
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'connecting');
  assert.equal(f.getAiVoiceEnds(), 1);

  // User blocks peer 42 mid-call -> immediate hangup + bye
  f.blockUser(42);
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.equal(f.controller.getSnapshot().voiceDucked, false);
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_signal' &&
        e.payload.callId === 'call-202' &&
        e.payload.type === 'bye' &&
        e.payload.payload.reason === 'blocked'
    )
  );

  // Outgoing call to blocked user rejected immediately
  await assert.rejects(
    f.controller.requestCall({ userId: 42 }),
    /Voice chat unavailable/
  );

  // Incoming invite from blocked user is auto-declined
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-203',
    from: { userId: 42, username: 'SkyBuilder', profilePicUrl: null },
    expiresAt: Date.now() + 20_000
  });
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_respond' &&
        e.payload.callId === 'call-203' &&
        e.payload.action === 'decline'
    )
  );
  f.controller.dispose();
});

test('ICE disconnected waits for grace window, recovers if reconnected, and hangs up if still disconnected or failed', async () => {
  const f = createFixture({ disconnectGraceMs: 40 });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();

  const pc = f.pcs[0];
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Brief disconnect followed by recovery within grace window keeps call alive
  pc.iceConnectionState = 'disconnected';
  pc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 15));
  pc.iceConnectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Sustained disconnect past grace window hangs up cleanly
  pc.iceConnectionState = 'disconnected';
  pc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 65));
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_signal' &&
        e.payload.type === 'bye' &&
        e.payload.payload.reason === 'ice_disconnected_timeout'
    )
  );

  // Immediate ICE failed hangs up right away
  await f.controller.requestCall({ userId: 78 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 78
  });
  await flushMicrotasks();
  const pc2 = f.pcs[1];
  pc2.iceConnectionState = 'failed';
  pc2.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_signal' &&
        e.payload.type === 'bye' &&
        e.payload.payload.reason === 'ice_failed'
    )
  );
  f.controller.dispose();
});

test('iOS Safari gesture recovery: surfaces needsMicGesture / needsAudioGesture and recovers on resumeMedia()', async () => {
  const gestureErr = Object.assign(new Error('User gesture required'), {
    name: 'NotAllowedError'
  });
  const f = createFixture({
    micError: gestureErr,
    attachRemoteReturns: false,
    retryRemoteReturns: true
  });

  await f.controller.requestCall({ userId: 77 });
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'inviting');
  assert.equal(f.controller.getSnapshot().needsMicGesture, true);

  // Peer accepts while mic still needs gesture -> uses addTransceiver('audio', sendrecv)
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  assert.equal(pc.transceivers.length, 1);
  assert.equal(pc.transceivers[0].kind, 'audio');

  // Remote audio track arrives, autoplay blocked -> needsAudioGesture true
  pc.ontrack?.({ streams: [createFakeStream().stream] });
  await flushMicrotasks();
  assert.equal(f.getRemoteAttached(), 1);
  assert.equal(f.controller.getSnapshot().needsAudioGesture, true);

  // User taps 1-tap host prompt -> mic acquired + sender.replaceTrack + audio play retried
  f.setMicError(null);
  const ok = await f.controller.resumeMedia();
  assert.equal(ok, true);
  assert.equal(f.controller.getSnapshot().needsMicGesture, false);
  assert.equal(f.controller.getSnapshot().needsAudioGesture, false);
  assert.equal(pc.replacedTracks.length, 1);
  assert.equal(f.getRetryAudioCalls(), 1);
  f.controller.dispose();
});

test('host bridge guards, moderation error-code preservation, and global overlay mount wiring are in place', () => {
  // Both voice:request and voice:hangup are mutating and foreground-only
  assert.equal(isMutatingPreviewRequestType('voice:request'), true);
  assert.equal(isMutatingPreviewRequestType('voice:hangup'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('voice:request'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('voice:hangup'), true);

  const bridge = readFileSync(
    new URL(
      '../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts',
      import.meta.url
    ),
    'utf8'
  );
  const voiceReqIdx = bridge.indexOf("case 'voice:request':");
  const voiceHangupIdx = bridge.indexOf("case 'voice:hangup':");
  const defaultIdx = bridge.indexOf('default:', voiceHangupIdx);
  assert.ok(voiceReqIdx > 0 && voiceHangupIdx > voiceReqIdx && defaultIdx > voiceHangupIdx);

  const voiceReqBlock = bridge.slice(voiceReqIdx, voiceHangupIdx);
  assert.ok(voiceReqBlock.includes('authHostRef?.current'), 'voice:request must block LiteHost');
  assert.ok(voiceReqBlock.includes('isOfficialTwinkleWorldBuild'), 'voice:request must require official world');
  assert.ok(voiceReqBlock.includes("viewer.accountKind !== 'member'"), 'voice:request must require member');
  assert.ok(voiceReqBlock.includes('userActivation?.isActive'), 'voice:request must require user gesture');
  assert.ok(voiceReqBlock.includes('triggerGuestRestriction(previewAuth)'));
  assert.ok(!voiceReqBlock.includes("'AUTH_REQUIRED'"), 'dead AUTH_REQUIRED throw must be removed');
  assert.ok(!voiceReqBlock.includes('payload?.profilePicUrl'), 'voice:request must ignore iframe profilePicUrl');
  assert.ok(!voiceReqBlock.includes('payload?.username'), 'voice:request must ignore iframe username');

  const voiceHangupBlock = bridge.slice(voiceHangupIdx, defaultIdx);
  assert.ok(voiceHangupBlock.includes('isOfficialTwinkleWorldBuild'));
  assert.ok(voiceHangupBlock.includes('currentVoice.ownerBuildId'));
  assert.ok(voiceHangupBlock.includes("'voice_forbidden'"));

  assert.ok(bridge.includes("type: 'audio:duck'"));
  assert.ok(bridge.includes("type: 'voice:state'"));
  assert.ok(bridge.includes("type: 'voice:incoming'"));
  assert.ok(bridge.includes('isEligibleForVoiceEvents'));
  assert.ok(bridge.includes('payload?.moderate === true ? { moderate: true } : {}'));

  // P1 #2: uploadBuildRuntimeFiles throws moderation error outside handleError
  const buildHelpers = readFileSync(
    new URL('../src/contexts/requestHelpers/build.ts', import.meta.url),
    'utf8'
  );
  const uploadIdx = buildHelpers.indexOf('async uploadBuildRuntimeFiles(');
  const listIdx = buildHelpers.indexOf('async listBuildRuntimeFiles(', uploadIdx);
  const uploadBlock = buildHelpers.slice(uploadIdx, listIdx);
  assert.ok(
    uploadBlock.includes('allFailedError = error') &&
      uploadBlock.includes('throw allFailedError;'),
    'uploadBuildRuntimeFiles must throw structured moderation error outside handleError'
  );
  assert.ok(
    uploadBlock.indexOf('throw allFailedError;') >
      uploadBlock.indexOf('return handleError(error);'),
    'throw allFailedError must be outside try/catch handleError'
  );
  assert.ok(
    buildHelpers.includes('/build/runtime/rtc/voice-ice-servers'),
    'build request helpers missing voice-ice-servers endpoint'
  );

  // P2 #8: PeerVoiceOverlay stays mounted outside !suppressShowcaseChrome
  const appSource = readFileSync(
    new URL('../src/containers/App/index.tsx', import.meta.url),
    'utf8'
  );
  const overlayIdx = appSource.indexOf('<PeerVoiceOverlay />');
  const outgoingIdx = appSource.indexOf('<Outgoing />');
  const assistantIdx = appSource.indexOf('<AssistantDock />');
  assert.ok(overlayIdx > outgoingIdx && overlayIdx < assistantIdx, 'PeerVoiceOverlay must mount next to global Incoming/Outgoing outside suppressShowcaseChrome');
  assert.ok(appSource.includes('resetPeerVoiceCallForAccountChange()'));

  // PeerVoiceOverlay sits below the global top nav bar via APP_SHELL_TOP_OFFSET_VAR (--app-shell-top-offset)
  const overlaySource = readFileSync(
    new URL('../src/containers/App/PeerVoiceOverlay.tsx', import.meta.url),
    'utf8'
  );
  const appShellSource = readFileSync(
    new URL('../src/constants/appShell.ts', import.meta.url),
    'utf8'
  );
  assert.ok(
    appShellSource.includes("APP_SHELL_TOP_OFFSET_VAR = '--app-shell-top-offset'"),
    'APP_SHELL_TOP_OFFSET_VAR must resolve to --app-shell-top-offset'
  );
  assert.ok(
    overlaySource.includes("import { APP_SHELL_TOP_OFFSET_VAR } from '~/constants/appShell';"),
    'PeerVoiceOverlay must import APP_SHELL_TOP_OFFSET_VAR'
  );
  assert.ok(
    overlaySource.includes(
      'top: calc(env(safe-area-inset-top, 0px) + var(${APP_SHELL_TOP_OFFSET_VAR}, 0px) + 10px);'
    ),
    'PeerVoiceOverlay overlayLayerClass must offset below APP_SHELL_TOP_OFFSET_VAR'
  );
});
