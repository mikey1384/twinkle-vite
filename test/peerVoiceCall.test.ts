import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  describePeerVoiceSoundAlert,
  createPeerVoiceCallController,
  PEER_VOICE_DISCONNECT_GRACE_MS,
  tuneVoiceOpusSdp,
  type PeerVoiceIceServersResponse,
  type PeerVoicePeerConnectionLike,
  type PeerVoiceRtpSenderLike,
  type PeerVoiceSocketLike
} from '../src/helpers/peerVoiceController';
import {
  clampPeerVoiceOffset,
  hasExceededDragThreshold,
  loadPersistedPeerVoiceOffset,
  PEER_VOICE_POS_STORAGE_KEY,
  savePersistedPeerVoiceOffset
} from '../src/containers/App/peerVoiceHudPosition';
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
  'm=audio 9 UDP/TLS/RTP/SAVPF 111 101',
  'a=rtpmap:111 opus/48000/2',
  'a=fmtp:111 minptime=20;stereo=1',
  'a=rtpmap:101 telephone-event/8000',
  'a=fmtp:101 0-16',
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
    trigger: (event: string, payload?: any) => void;
    listenerCount: (event: string) => number;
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
    listenerCount(event) {
      return handlers.get(event)?.size || 0;
    },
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
    contentHint: '',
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
  const offerOptions: Array<RTCOfferOptions | undefined> = [];
  const setConfigurationCalls: RTCConfiguration[] = [];
  let remoteDesc: RTCSessionDescriptionInit | null = null;
  let remoteDescCalls = 0;
  let localDesc: RTCSessionDescriptionInit | null = null;
  let answerCount = 0;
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
    offerOptions: typeof offerOptions;
    setConfigurationCalls: typeof setConfigurationCalls;
    setRemoteDescImpl:
      | ((desc: RTCSessionDescriptionInit) => Promise<void>)
      | null;
    getRemoteDescCalls: () => number;
    getAnswerCount: () => number;
    getRemoteDesc: () => RTCSessionDescriptionInit | null;
    getLocalDesc: () => RTCSessionDescriptionInit | null;
    isClosed: () => boolean;
  } = {
    config,
    addedCandidates,
    replacedTracks,
    addedTracks,
    transceivers,
    offerOptions,
    setConfigurationCalls,
    setRemoteDescImpl: null,
    iceConnectionState: 'new',
    connectionState: 'new',
    signalingState: 'stable',
    onicecandidate: null,
    oniceconnectionstatechange: null,
    onconnectionstatechange: null,
    ontrack: null,
    getRemoteDescCalls: () => remoteDescCalls,
    getAnswerCount: () => answerCount,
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
    setConfiguration(nextConfig) {
      setConfigurationCalls.push(nextConfig);
    },
    async createOffer(opts) {
      offerOptions.push(opts);
      return { type: 'offer', sdp: DIRTY_OFFER_SDP };
    },
    async createAnswer() {
      answerCount += 1;
      return { type: 'answer', sdp: DIRTY_OFFER_SDP };
    },
    async setLocalDescription(desc) {
      localDesc = desc;
      if (desc?.type === 'offer') {
        pc.signalingState = 'have-local-offer';
      } else if (desc?.type === 'answer') {
        pc.signalingState = 'stable';
      }
    },
    async setRemoteDescription(desc) {
      remoteDescCalls += 1;
      if (pc.setRemoteDescImpl) {
        await pc.setRemoteDescImpl(desc);
        return;
      }
      remoteDesc = desc;
      if (desc?.type === 'answer') {
        pc.signalingState = 'stable';
      } else if (desc?.type === 'offer') {
        pc.signalingState = 'have-remote-offer';
      }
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
  fetchIceServersImpl?: () => Promise<PeerVoiceIceServersResponse>;
  micError?: Error;
  getUserMediaImpl?: () => Promise<MediaStream>;
  endAiVoiceCallImpl?: () => Promise<void> | void;
  attachRemoteReturns?: boolean;
  retryRemoteReturns?: boolean;
  disconnectGraceMs?: number;
  iceRestartDebounceMs?: number;
  maxIceRestarts?: number;
  extra?: Record<string, unknown>;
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
  let iceFetchCalls = 0;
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
    fetchIceServers: async () => {
      iceFetchCalls += 1;
      if (options?.fetchIceServersImpl) {
        return await options.fetchIceServersImpl();
      }
      return defaultIce;
    },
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
    iceRestartDebounceMs: options?.iceRestartDebounceMs ?? 2_000,
    maxIceRestarts: options?.maxIceRestarts ?? 2,
    handshakeTimeoutMs: 5_000,
    errorTtlMs: 0,
    ...options?.extra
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
    getMicCalls: () => micCalls,
    getIceFetchCalls: () => iceFetchCalls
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

  // ICE failed triggers automatic relay-only ICE restarts (up to 2) before giving up
  const f2 = createFixture({ disconnectGraceMs: 250, iceRestartDebounceMs: 25 });
  await f2.controller.requestCall({ userId: 78 });
  f2.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 78
  });
  await flushMicrotasks();
  const pc2 = f2.pcs[0];
  pc2.iceConnectionState = 'failed';
  pc2.oniceconnectionstatechange?.();
  await flushMicrotasks();
  assert.equal(f2.controller.getSnapshot().status, 'connecting');
  assert.equal(
    pc2.offerOptions.filter((o) => o?.iceRestart === true).length,
    1,
    'first ICE failure should trigger relay-only ICE restart #1'
  );

  // Peer answers restart #1 (signalingState -> stable), ICE still failed -> backoff triggers restart #2 cleanly without offer collision
  f2.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 78,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  await new Promise((r) => setTimeout(r, 70));
  await flushMicrotasks();
  assert.equal(
    pc2.offerOptions.filter((o) => o?.iceRestart === true).length,
    2,
    'backoff retry after answer #1 should trigger relay-only ICE restart #2'
  );

  // Peer answers restart #2, then ICE still fails -> hangs up cleanly with ice_failed
  f2.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 78,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc2.oniceconnectionstatechange?.();
  assert.equal(f2.controller.getSnapshot().status, 'idle');
  assert.ok(
    f2.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_signal' &&
        e.payload.type === 'bye' &&
        e.payload.payload.reason === 'ice_failed'
    )
  );
  f2.controller.dispose();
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
  assert.ok(
    overlaySource.includes('@media (hover: hover) and (pointer: fine)'),
    'PeerVoiceOverlay must scope hover styles behind @media (hover: hover) and (pointer: fine)'
  );
  assert.ok(
    overlaySource.includes('data-peer-voice-drag-handle="true"'),
    'PeerVoiceOverlay must include a 6-dot drag grip handle'
  );
  assert.ok(
    overlaySource.includes('Reconnecting…'),
    'PeerVoiceOverlay must display Reconnecting… when peerReconnecting is true'
  );
});

test('Wave 4: speech-tuned Opus SDP helper, speech contentHint, and mono getUserMedia', async () => {
  assert.equal(PEER_VOICE_DISCONNECT_GRACE_MS, 15_000);

  // Updates existing Opus fmtp params without duplicating and preserves non-Opus lines
  const tunedExisting = tuneVoiceOpusSdp(
    [
      'v=0',
      'm=audio 9 UDP/TLS/RTP/SAVPF 111 101',
      'a=rtpmap:111 opus/48000/2',
      'a=fmtp:111 minptime=20;stereo=1;useinbandfec=0;maxaveragebitrate=40000',
      'a=rtpmap:101 telephone-event/8000',
      'a=fmtp:101 0-16',
      ''
    ].join('\r\n')
  );
  assert.match(
    tunedExisting,
    /^a=fmtp:111 minptime=10;stereo=0;useinbandfec=1;maxaveragebitrate=40000;usedtx=1$/m
  );
  assert.match(tunedExisting, /^a=fmtp:101 0-16$/m);
  // Idempotent on second pass
  assert.equal(tuneVoiceOpusSdp(tunedExisting), tunedExisting);

  // Inserts fmtp line when Opus rtpmap has no fmtp line yet (including opus/48000 without /2)
  const inserted = tuneVoiceOpusSdp(
    ['v=0', 'a=rtpmap:96 opus/48000', 'a=sendrecv', ''].join('\r\n')
  );
  assert.match(
    inserted,
    /a=rtpmap:96 opus\/48000\r\na=fmtp:96 minptime=10;useinbandfec=1;usedtx=1;stereo=0\r\na=sendrecv/
  );

  // Non-Opus SDP untouched
  const nonOpus = ['v=0', 'a=rtpmap:0 PCMU/8000', ''].join('\r\n');
  assert.equal(tuneVoiceOpusSdp(nonOpus), nonOpus);

  // Local audio track gets contentHint = 'speech' and outbound offer SDP is Opus-tuned
  const f = createFixture();
  await f.controller.requestCall({ userId: 77, buildId: 363 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  assert.equal(f.streams[0].track.contentHint, 'speech');
  const offerEmit = f.socket.emitted.find(
    (e) => e.event === 'peer_voice_signal' && e.payload.type === 'offer'
  );
  assert.ok(offerEmit);
  assert.match(
    offerEmit.payload.payload.sdp,
    /^a=fmtp:111 minptime=10;stereo=0;useinbandfec=1;usedtx=1$/m
  );
  assert.match(offerEmit.payload.payload.sdp, /^a=fmtp:101 0-16$/m);

  // peerVoiceCall.ts requests mono speech constraints
  const voiceCallSource = readFileSync(
    new URL('../src/helpers/peerVoiceCall.ts', import.meta.url),
    'utf8'
  );
  assert.ok(voiceCallSource.includes('channelCount: { ideal: 1 }'));
  assert.ok(voiceCallSource.includes('echoCancellation: true'));
  assert.ok(voiceCallSource.includes('noiseSuppression: true'));
  assert.ok(voiceCallSource.includes('autoGainControl: true'));
  f.controller.dispose();
});

test('Wave 4: socket reconnect auto-reattach, peer_reconnecting indicator, and ICE restart on reconnect', async () => {
  const f = createFixture({ disconnectGraceMs: 500, iceRestartDebounceMs: 400 });
  let reattachReply: Record<string, any> = { ok: true };
  f.socket.setAckResponder((event, payload) => {
    if (event === 'peer_voice_invite') {
      return {
        ok: true,
        callId: 'call-reattach-1',
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      };
    }
    if (event === 'peer_voice_reattach') {
      return reattachReply;
    }
    return { ok: true };
  });

  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-reattach-1',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');
  assert.equal(f.controller.getSnapshot().peerReconnecting, false);

  // Peer reconnecting / reconnected events toggle snapshot.peerReconnecting cleanly
  f.socket.trigger('peer_voice_peer_reconnecting', { callId: 'call-reattach-1' });
  assert.equal(f.controller.getSnapshot().peerReconnecting, true);
  assert.equal(f.controller.getSnapshot().status, 'active');
  f.socket.trigger('peer_voice_peer_reconnected', { callId: 'call-reattach-1' });
  assert.equal(f.controller.getSnapshot().peerReconnecting, false);

  // Socket reconnects while ICE is disconnected -> emits peer_voice_reattach and triggers relay-only ICE restart
  pc.iceConnectionState = 'disconnected';
  f.socket.trigger('connect');
  await flushMicrotasks();

  assert.ok(
    f.socket.emitted.some(
      (e) =>
        e.event === 'peer_voice_reattach' &&
        e.payload.callId === 'call-reattach-1'
    )
  );
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    1,
    'caller must trigger ICE restart on reconnect when ICE is disconnected'
  );
  assert.equal(pc.setConfigurationCalls.length, 1);
  assert.equal(pc.setConfigurationCalls[0].iceTransportPolicy, 'relay');

  // If server responds voice_not_found on reconnect -> clean reset to idle with 'Voice call ended.'
  reattachReply = { ok: false, code: 'voice_not_found' };
  f.socket.trigger('connect');
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.equal(f.controller.getSnapshot().error, 'Voice call ended.');

  // dispose() detaches connect & peer_reconnecting listeners
  f.controller.dispose();
  assert.equal(f.socket.listenerCount('connect'), 0);
  assert.equal(f.socket.listenerCount('peer_voice_peer_reconnecting'), 0);
  assert.equal(f.socket.listenerCount('peer_voice_peer_reconnected'), 0);
});

test('Wave 4: debounced relay-only ICE restart resets counter on recovery and callee renegotiates cleanly', async () => {
  // Caller side: sub-debounce blip triggers zero ICE restarts; sustained disconnect triggers restart and resets counter on connect
  const caller = createFixture({
    disconnectGraceMs: 400,
    iceRestartDebounceMs: 30
  });
  await caller.controller.requestCall({ userId: 77 });
  caller.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const callerPc = caller.pcs[0];
  callerPc.iceConnectionState = 'connected';
  callerPc.connectionState = 'connected';
  callerPc.oniceconnectionstatechange?.();

  // 10ms blip (< 30ms debounce) -> zero ICE restarts
  callerPc.iceConnectionState = 'disconnected';
  callerPc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 10));
  callerPc.iceConnectionState = 'connected';
  callerPc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(
    callerPc.offerOptions.filter((o) => o?.iceRestart === true).length,
    0,
    'brief blip must recover without triggering ICE restart'
  );

  // Sustained disconnect > 30ms debounce -> triggers relay-only ICE restart #1
  callerPc.iceConnectionState = 'disconnected';
  callerPc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 45));
  await flushMicrotasks();
  assert.equal(
    callerPc.offerOptions.filter((o) => o?.iceRestart === true).length,
    1
  );
  // Recover -> resets ICE restart counter so a later episode gets fresh attempts
  callerPc.iceConnectionState = 'connected';
  callerPc.oniceconnectionstatechange?.();

  // Second disconnect episode gets 2 fresh restarts again (without overlapping offer_1/offer_2)
  callerPc.iceConnectionState = 'failed';
  callerPc.oniceconnectionstatechange?.();
  await flushMicrotasks();
  assert.equal(
    callerPc.offerOptions.filter((o) => o?.iceRestart === true).length,
    2
  );
  // While answer #1 is still pending, backoff must NOT send an overlapping offer #2
  await new Promise((r) => setTimeout(r, 75));
  await flushMicrotasks();
  assert.equal(
    callerPc.offerOptions.filter((o) => o?.iceRestart === true).length,
    2,
    'must not overlap offer_2 while offer_1 awaits its answer'
  );
  // Once answer #1 resolves (signalingState stable) and ICE is still failed, backoff triggers restart #2 cleanly
  caller.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  await new Promise((r) => setTimeout(r, 75));
  await flushMicrotasks();
  assert.equal(
    callerPc.offerOptions.filter((o) => o?.iceRestart === true).length,
    3
  );
  caller.controller.dispose();

  // Callee side: accepts ICE restart re-offer on already-active PC cleanly without leaking tracks or resetting state
  const callee = createFixture({ disconnectGraceMs: 400 });
  callee.socket.trigger('peer_voice_incoming', {
    callId: 'call-reneg-1',
    from: { userId: 42, username: 'SkyBuilder', profilePicUrl: null },
    expiresAt: Date.now() + 20_000
  });
  await callee.controller.acceptIncoming();
  await flushMicrotasks();
  const calleePc = callee.pcs[0];

  // Initial offer
  callee.socket.trigger('peer_voice_signal', {
    callId: 'call-reneg-1',
    fromUserId: 42,
    type: 'offer',
    payload: { type: 'offer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  calleePc.iceConnectionState = 'connected';
  calleePc.connectionState = 'connected';
  calleePc.oniceconnectionstatechange?.();
  assert.equal(callee.controller.getSnapshot().status, 'active');
  assert.equal(calleePc.getAnswerCount(), 1);
  assert.equal(calleePc.addedTracks.length, 1);

  // Re-offer during active call (ICE restart renegotiation)
  callee.socket.trigger('peer_voice_signal', {
    callId: 'call-reneg-1',
    fromUserId: 42,
    type: 'offer',
    payload: { type: 'offer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  assert.equal(callee.controller.getSnapshot().status, 'active');
  assert.equal(calleePc.getAnswerCount(), 2, 'callee must answer re-offer');
  assert.equal(calleePc.addedTracks.length, 1, 'callee must not leak duplicate audio tracks');
  assert.equal(callee.pcs.length, 1, 'callee must reuse existing PC');
  const answers = callee.socket.emitted.filter(
    (e) => e.event === 'peer_voice_signal' && e.payload.type === 'answer'
  );
  assert.equal(answers.length, 2);
  assert.match(
    answers[1].payload.payload.sdp,
    /^a=fmtp:111 minptime=10;stereo=0;useinbandfec=1;usedtx=1$/m
  );
  callee.controller.dispose();
});

test('Wave 4: PeerVoiceOverlay drag clamping, 6px threshold, resize re-clamp, and sessionStorage persistence', () => {
  // 6px drag threshold prevents accidental drags on button taps
  assert.equal(hasExceededDragThreshold(3, 4), false); // hypot = 5 < 6
  assert.equal(hasExceededDragThreshold(0, 5.9), false);
  assert.equal(hasExceededDragThreshold(6, 0), true);
  assert.equal(hasExceededDragThreshold(4, 5), true); // hypot ~6.4 >= 6

  // Desktop 1280x720 with 60px top nav + 0 safe area; pill 360x50 centered at left=460, top=70
  const desktopBounds = {
    viewportWidth: 1280,
    viewportHeight: 720,
    safeAreaTop: 0,
    appShellTopOffset: 60,
    defaultLeft: 460,
    defaultTop: 70,
    cardWidth: 360,
    cardHeight: 50
  };
  // Trying to drag way above top nav and off left edge clamps strictly to left=8, top=68 (60+0+8)
  const topLeft = clampPeerVoiceOffset({ x: -1000, y: -500 }, desktopBounds);
  assert.equal(desktopBounds.defaultLeft + topLeft.x, 8);
  assert.equal(desktopBounds.defaultTop + topLeft.y, 68);

  // Trying to drag off bottom-right corner clamps strictly to right=1272, bottom=712
  const bottomRight = clampPeerVoiceOffset({ x: 1000, y: 1000 }, desktopBounds);
  assert.equal(desktopBounds.defaultLeft + bottomRight.x + desktopBounds.cardWidth, 1272);
  assert.equal(desktopBounds.defaultTop + bottomRight.y + desktopBounds.cardHeight, 712);

  // Re-clamping when window shrinks to mobile 375x812 with 44px safe-area-top
  const mobileBounds = {
    viewportWidth: 375,
    viewportHeight: 812,
    safeAreaTop: 44,
    appShellTopOffset: 0,
    defaultLeft: 16,
    defaultTop: 54,
    cardWidth: 343,
    cardHeight: 60
  };
  const reclamped = clampPeerVoiceOffset(bottomRight, mobileBounds);
  assert.ok(mobileBounds.defaultLeft + reclamped.x >= 8);
  assert.ok(
    mobileBounds.defaultLeft + reclamped.x + mobileBounds.cardWidth <= 375 - 8
  );
  assert.ok(mobileBounds.defaultTop + reclamped.y >= 44 + 8);
  assert.ok(
    mobileBounds.defaultTop + reclamped.y + mobileBounds.cardHeight <= 812 - 8
  );

  // sessionStorage persistence under twinkle_peer_voice_pos_v1
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v)
  };
  assert.equal(loadPersistedPeerVoiceOffset(mockStorage), null);
  savePersistedPeerVoiceOffset({ x: 120.4, y: 310.7 }, mockStorage);
  assert.equal(map.has(PEER_VOICE_POS_STORAGE_KEY), true);
  assert.deepEqual(loadPersistedPeerVoiceOffset(mockStorage), { x: 120, y: 311 });

  // Corrupt or blocked storage returns null safely
  map.set(PEER_VOICE_POS_STORAGE_KEY, '{bad-json');
  assert.equal(loadPersistedPeerVoiceOffset(mockStorage), null);
});

test('Gate 2: offline socket during ICE disconnect does not exhaust retries and recovers on socket connect + reattach', async () => {
  const f = createFixture({ disconnectGraceMs: 500, iceRestartDebounceMs: 20 });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Wi-Fi -> cellular switch: socket drops offline while ICE fails/disconnects
  f.socket.connected = false;
  pc.iceConnectionState = 'disconnected';
  pc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 35));
  pc.iceConnectionState = 'failed';
  pc.connectionState = 'failed';
  pc.oniceconnectionstatechange?.();
  pc.onconnectionstatechange?.();
  await flushMicrotasks();

  // Zero ICE restarts burned while offline; call stays alive within grace window
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    0,
    'offline socket must not burn ICE restart attempts'
  );
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Socket comes back online -> peer_voice_reattach succeeds -> ICE restart fires cleanly
  f.socket.connected = true;
  f.socket.trigger('connect');
  await flushMicrotasks();
  assert.ok(
    f.socket.emitted.some(
      (e) => e.event === 'peer_voice_reattach' && e.payload.callId === 'call-101'
    )
  );
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    1,
    'recovery after reconnect must trigger fresh relay-only ICE restart'
  );
  f.controller.dispose();
});

test('Gate 2: duplicate iceConnectionState + connectionState failed events do not double-burn retries or abort restart #2', async () => {
  const f = createFixture({ disconnectGraceMs: 400, iceRestartDebounceMs: 35 });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();

  // Dual failure events fire back-to-back (iceconnectionstatechange + connectionstatechange)
  pc.iceConnectionState = 'failed';
  pc.connectionState = 'failed';
  pc.oniceconnectionstatechange?.();
  await flushMicrotasks();
  pc.onconnectionstatechange?.();
  await flushMicrotasks();
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    1,
    'duplicate failed event while awaiting answer #1 must NOT burn retry #2'
  );
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Answer #1 resolves -> backoff timer fires restart #2 -> another duplicate failed event while awaiting answer #2 must NOT hang up!
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  await new Promise((r) => setTimeout(r, 85));
  await flushMicrotasks();
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    2
  );
  pc.onconnectionstatechange?.();
  pc.oniceconnectionstatechange?.();
  assert.equal(
    f.controller.getSnapshot().status,
    'active',
    'duplicate failed events while restart #2 awaits answer must NOT prematurely hang up'
  );
  f.controller.dispose();
});

test('Gate 2: late/stale answer when signalingState is stable is ignored and failing renegotiation answer does not kill active call', async () => {
  const f = createFixture({ disconnectGraceMs: 500 });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  // Apply initial answer -> signalingState becomes 'stable'
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(pc.signalingState, 'stable');
  const callsAfterInitial = pc.getRemoteDescCalls();

  // Late/duplicate answer arrives while signalingState === 'stable' -> ignored without setRemoteDescription or teardown
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  assert.equal(pc.getRemoteDescCalls(), callsAfterInitial);
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Even if setRemoteDescription throws on a colliding renegotiation answer during active call, do NOT tear down
  pc.signalingState = 'have-local-offer';
  pc.setRemoteDescImpl = async () => {
    throw new Error('InvalidStateError: wrong m-line');
  };
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'active');
  f.controller.dispose();
});

test('Gate 2: non-ok peer_voice_signal ACKs (voice_not_found / peer_reconnecting) and epoch-guarded finally flags', async () => {
  // 1. peer_reconnecting ACK does NOT burn retry budget; voice_not_found cleanly resets to idle
  let signalAck: Record<string, any> = { ok: true };
  const f = createFixture({ disconnectGraceMs: 500, iceRestartDebounceMs: 300 });
  f.socket.setAckResponder((event, payload) => {
    if (event === 'peer_voice_invite') {
      return {
        ok: true,
        callId: 'call-ack-1',
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      };
    }
    if (event === 'peer_voice_signal') {
      return signalAck;
    }
    return { ok: true };
  });

  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-ack-1',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();

  // Transient peer_reconnecting ACK during ICE failure must NOT burn retry budget
  signalAck = { ok: false, code: 'peer_reconnecting' };
  pc.iceConnectionState = 'failed';
  pc.oniceconnectionstatechange?.();
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'active');

  // Peer comes back -> signalAck ok -> still has full retry budget (1st and 2nd attempts succeed)
  signalAck = { ok: true };
  f.socket.trigger('peer_voice_peer_reconnected', { callId: 'call-ack-1' });
  await flushMicrotasks();
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    2,
    'peer_reconnecting must refund retry budget so recovery restart still runs'
  );

  // While offer awaits answer, direct peer_reconnected must NOT send an overlapping offer_2
  f.socket.trigger('peer_voice_peer_reconnected', { callId: 'call-ack-1' });
  await flushMicrotasks();
  assert.equal(
    pc.offerOptions.filter((o) => o?.iceRestart === true).length,
    2,
    'direct reconnect trigger must not overlap offer_2 while awaiting answer'
  );

  // Answer resolves -> voice_not_found ACK on subsequent restart resets cleanly to idle with 'Voice call ended.'
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-ack-1',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  signalAck = { ok: false, code: 'voice_not_found' };
  f.socket.trigger('peer_voice_peer_reconnected', { callId: 'call-ack-1' });
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().status, 'idle');
  assert.equal(f.controller.getSnapshot().error, 'Voice call ended.');
  f.controller.dispose();

  // 2. Monotonic reattachSeq: double socket.connect flap emits a fresh
  //    peer_voice_reattach immediately without blocking, and ignores stale acks
  //    from superseded attempts or previous calls!
  const pendingReattachAcks: Array<{
    callId: string;
    ack: (res: Record<string, any>) => void;
  }> = [];
  let inviteSeq = 0;
  const fFlap = createFixture({ disconnectGraceMs: 500 });
  fFlap.socket.setAsyncAckResponder((event, payload, ack) => {
    if (event === 'peer_voice_invite') {
      inviteSeq += 1;
      ack({
        ok: true,
        callId: `call-flap-${inviteSeq}`,
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      });
      return;
    }
    if (event === 'peer_voice_reattach') {
      pendingReattachAcks.push({ callId: payload.callId, ack });
      return;
    }
    ack({ ok: true });
  });

  await fFlap.controller.requestCall({ userId: 77 });
  fFlap.socket.trigger('peer_voice_response', {
    callId: 'call-flap-1',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const flapPc = fFlap.pcs[0];
  flapPc.iceConnectionState = 'connected';
  flapPc.connectionState = 'connected';
  flapPc.oniceconnectionstatechange?.();

  // Rapid Wi-Fi -> LTE double-flap emits TWO peer_voice_reattach requests without blocking
  fFlap.socket.trigger('connect');
  fFlap.socket.trigger('connect');
  await flushMicrotasks();
  assert.equal(
    pendingReattachAcks.length,
    2,
    'double socket.connect flap must emit a second peer_voice_reattach immediately'
  );

  // Stale ack #1 returning voice_not_found MUST be ignored because seq #2 superseded it!
  pendingReattachAcks[0].ack({ ok: false, code: 'voice_not_found' });
  await flushMicrotasks();
  assert.equal(
    fFlap.controller.getSnapshot().status,
    'active',
    'superseded reattach ack #1 must not tear down the call'
  );

  // Current ack #2 succeeds cleanly
  pendingReattachAcks[1].ack({ ok: true });
  await flushMicrotasks();
  assert.equal(fFlap.controller.getSnapshot().status, 'active');
  fFlap.controller.dispose();
});

test('Gate 2 re-review: incoming relay ICE candidates during renegotiation are queued with usernameFragment and flushed after setRemoteDescription', async () => {
  let iceGate: ReturnType<typeof deferred<PeerVoiceIceServersResponse>> | null = null;
  let fetchCount = 0;
  const relayIce: PeerVoiceIceServersResponse = {
    relayAvailable: true,
    iceTransportPolicy: 'relay',
    iceServers: [
      {
        urls: ['turns:turn.cloudflare.com:5349?transport=tcp'],
        username: 'u1',
        credential: 'c1'
      }
    ]
  };
  const callee = createFixture({
    disconnectGraceMs: 500,
    fetchIceServersImpl: async () => {
      fetchCount += 1;
      if (fetchCount === 2 && iceGate) {
        return await iceGate.promise;
      }
      return relayIce;
    }
  });

  callee.socket.trigger('peer_voice_incoming', {
    callId: 'call-ice-q-1',
    from: { userId: 42, username: 'SkyBuilder', profilePicUrl: null },
    expiresAt: Date.now() + 20_000
  });
  await callee.controller.acceptIncoming();
  await flushMicrotasks();
  const calleePc = callee.pcs[0];

  // Initial offer completes normally
  callee.socket.trigger('peer_voice_signal', {
    callId: 'call-ice-q-1',
    fromUserId: 42,
    type: 'offer',
    payload: { type: 'offer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  calleePc.iceConnectionState = 'connected';
  calleePc.connectionState = 'connected';
  calleePc.oniceconnectionstatechange?.();
  assert.equal(calleePc.addedCandidates.length, 0);

  // ICE restart re-offer arrives -> callee pauses awaiting fresh fetchIceServers()
  iceGate = deferred<PeerVoiceIceServersResponse>();
  callee.socket.trigger('peer_voice_signal', {
    callId: 'call-ice-q-1',
    fromUserId: 42,
    type: 'offer',
    payload: { type: 'offer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();

  // New-generation relay ICE candidate arrives BEFORE setRemoteDescription runs
  callee.socket.trigger('peer_voice_signal', {
    callId: 'call-ice-q-1',
    fromUserId: 42,
    type: 'ice',
    payload: {
      candidate: RELAY_CANDIDATE_RAW,
      sdpMid: '0',
      sdpMLineIndex: 0,
      usernameFragment: 'ufrag-gen-2'
    }
  });
  await flushMicrotasks();
  assert.equal(
    calleePc.addedCandidates.length,
    0,
    'candidate arriving during renegotiation offerInFlight must be queued, not added early'
  );

  // Release fetchIceServers -> setRemoteDescription completes -> queued candidate flushed with usernameFragment preserved!
  iceGate.resolve(relayIce);
  await flushMicrotasks();
  assert.equal(calleePc.addedCandidates.length, 1);
  assert.equal(calleePc.addedCandidates[0].usernameFragment, 'ufrag-gen-2');
  assert.match(
    calleePc.addedCandidates[0].candidate || '',
    /typ relay raddr 0\.0\.0\.0 rport 0/
  );
  callee.controller.dispose();
});

test('Gate 2 final: fast answer before offer ACK does not freeze ICE candidates, and lagging connectionState=failed during checking does not kill restart #2', async () => {
  // (a) Fast callee answer arrives BEFORE offer signal ACK resolves
  let restartOfferAck: ((res: Record<string, any>) => void) | null = null;
  let offerCount = 0;
  const f = createFixture({ disconnectGraceMs: 500, iceRestartDebounceMs: 400 });
  f.socket.setAsyncAckResponder((event, payload, ack) => {
    if (event === 'peer_voice_invite') {
      ack({
        ok: true,
        callId: 'call-fast-ans-1',
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      });
      return;
    }
    if (event === 'peer_voice_signal' && payload.type === 'offer') {
      offerCount += 1;
      if (offerCount === 2) {
        // Hold ICE restart offer ACK so callee answer arrives first
        restartOfferAck = ack;
        return;
      }
    }
    ack({ ok: true });
  });

  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-fast-ans-1',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-fast-ans-1',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();

  // Trigger ICE restart #1 -> offer #2 ACK is held pending
  pc.iceConnectionState = 'failed';
  pc.oniceconnectionstatechange?.();
  await flushMicrotasks();
  assert.ok(restartOfferAck, 'restart offer ACK should be pending');

  // Callee's fast answer arrives BEFORE offer ACK resolves; ICE begins checking!
  pc.iceConnectionState = 'checking';
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-fast-ans-1',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();

  // Now the offer ACK finally resolves -> must NOT overwrite iceRestartAwaitingAnswer back to true!
  restartOfferAck!({ ok: true });
  await flushMicrotasks();

  // Subsequent relay ICE candidate must be added immediately (not frozen in pendingRemoteCandidates!)
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-fast-ans-1',
    fromUserId: 77,
    type: 'ice',
    payload: {
      candidate: RELAY_CANDIDATE_RAW,
      sdpMid: '0',
      sdpMLineIndex: 0,
      usernameFragment: 'ufrag-fast'
    }
  });
  await flushMicrotasks();
  assert.equal(
    pc.addedCandidates.length,
    1,
    'relay ICE candidate must not be frozen after fast answer beat offer ACK'
  );
  assert.equal(pc.addedCandidates[0].usernameFragment, 'ufrag-fast');

  // (b) Trigger restart #2, answer it, ICE moves to 'checking' while connectionState still lags at 'failed' -> must NOT kill call!
  pc.iceConnectionState = 'failed';
  pc.connectionState = 'failed';
  pc.oniceconnectionstatechange?.();
  await flushMicrotasks();
  assert.equal(pc.offerOptions.filter((o) => o?.iceRestart === true).length, 2);

  f.socket.trigger('peer_voice_signal', {
    callId: 'call-fast-ans-1',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();

  pc.iceConnectionState = 'checking';
  pc.connectionState = 'failed';
  pc.onconnectionstatechange?.();
  assert.equal(
    f.controller.getSnapshot().status,
    'active',
    'lagging connectionState=failed while iceConnectionState=checking must NOT kill restart #2'
  );

  // ICE finishes checking -> connected, then connectionState catches up -> connected
  pc.iceConnectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');
  pc.connectionState = 'connected';
  pc.onconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');
  f.controller.dispose();
});

test('Gate 2 final P2/parity: lagging connState=connected while iceState=checking does not cancel grace timer or reset restarts, and reattach voice_unavailable resets cleanly', async () => {
  const f = createFixture({ disconnectGraceMs: 60, iceRestartDebounceMs: 200 });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  const pc = f.pcs[0];
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-101',
    fromUserId: 77,
    type: 'answer',
    payload: { type: 'answer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();

  // Disconnect arms grace timer; ICE transitions to 'checking' while connState still lags as 'connected'
  pc.iceConnectionState = 'disconnected';
  pc.oniceconnectionstatechange?.();
  pc.iceConnectionState = 'checking';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  // Then ICE drops back to disconnected — original grace timer MUST NOT have been cancelled by lagging connState='connected'
  pc.iceConnectionState = 'disconnected';
  pc.oniceconnectionstatechange?.();
  await new Promise((r) => setTimeout(r, 80));
  assert.equal(
    f.controller.getSnapshot().status,
    'idle',
    'lagging connState=connected while iceState=checking must not cancel disconnectGraceTimer'
  );

  // Reattach returning voice_unavailable cleanly resets call to idle
  const f2 = createFixture({ disconnectGraceMs: 500 });
  f2.socket.setAckResponder((event, payload) => {
    if (event === 'peer_voice_invite') {
      return {
        ok: true,
        callId: 'call-unavail-1',
        targetUserId: payload.targetUserId,
        expiresAt: Date.now() + 20_000
      };
    }
    if (event === 'peer_voice_reattach') {
      return { ok: false, code: 'voice_unavailable' };
    }
    return { ok: true };
  });
  await f2.controller.requestCall({ userId: 77 });
  f2.socket.trigger('peer_voice_response', {
    callId: 'call-unavail-1',
    action: 'accept',
    fromUserId: 77
  });
  await flushMicrotasks();
  f2.socket.trigger('connect');
  await flushMicrotasks();
  assert.equal(f2.controller.getSnapshot().status, 'idle');
  assert.equal(f2.controller.getSnapshot().error, 'Voice chat unavailable.');
  f.controller.dispose();
  f2.controller.dispose();
});

test('a callee whose microphone starts late sends on the audio line the offer brought', async () => {
  const blocked = Object.assign(new Error('denied'), { name: 'NotAllowedError' });
  const f = createFixture({ micError: blocked });
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-late',
    from: { userId: 42, username: 'SkyBuilder' },
    expiresAt: Date.now() + 20_000
  });
  assert.equal(await f.controller.acceptIncoming(), true);
  await flushMicrotasks();
  const pc: any = f.pcs[0];
  assert.equal(pc.transceivers.length, 0, 'no line of its own before the offer');
  assert.equal(f.controller.getSnapshot().mic, 'blocked');

  const sent: any[] = [];
  const line = {
    direction: 'recvonly',
    receiver: { track: { kind: 'audio' } },
    sender: { replaceTrack: async (track: any) => void sent.push(track) }
  };
  pc.getTransceivers = () => [line];
  f.socket.trigger('peer_voice_signal', {
    callId: 'call-late', type: 'offer', payload: { type: 'offer', sdp: DIRTY_OFFER_SDP }
  });
  await flushMicrotasks();
  assert.equal(line.direction, 'sendrecv');
  assert.equal(pc.getAnswerCount(), 1);

  f.setMicError(null);
  assert.equal(await f.controller.resumeMedia(), true);
  assert.equal(sent.length, 1);
  assert.equal(f.controller.getSnapshot().mic, 'on');
  f.controller.dispose();
});

async function activeCall(extra: Record<string, unknown>, stats: () => any[]) {
  const f = createFixture({ extra: { soundCheckMs: 5, ...extra } });
  await f.controller.requestCall({ userId: 77 });
  f.socket.trigger('peer_voice_response', {
    callId: 'call-101', action: 'accept', fromUserId: 77
  });
  await flushMicrotasks();
  const pc: any = f.pcs[0];
  pc.getStats = async () => stats();
  pc.iceConnectionState = 'connected';
  pc.connectionState = 'connected';
  pc.oniceconnectionstatechange?.();
  assert.equal(f.controller.getSnapshot().status, 'active');
  return f;
}
const later = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('sound paused mid-call is started again, and a refusal shows the button', async () => {
  let playing = true;
  let allow = true;
  let packets = 0;
  const f = await activeCall(
    {
      isRemoteAudioPlaying: () => playing,
      retryRemoteAudioPlay: async () => (allow ? (playing = true) : false)
    },
    () => [{ type: 'inbound-rtp', kind: 'audio', packetsReceived: ++packets, audioLevel: 0.2 }]
  );
  await later(30);
  playing = false;
  await later(40);
  assert.equal(playing, true, 'started again by itself');
  assert.equal(f.controller.getSnapshot().needsAudioGesture, false);

  allow = false;
  playing = false;
  await later(60);
  const snapshot = f.controller.getSnapshot();
  assert.equal(snapshot.needsAudioGesture, true);
  assert.match(describePeerVoiceSoundAlert(snapshot, 'Sky') || '', /Your sound is off\. Tap Hear audio/);
  allow = true;
  assert.equal(await f.controller.resumeMedia(), true);
  assert.equal(f.controller.getSnapshot().needsAudioGesture, false);
  f.controller.dispose();
});

test('packets without a voice give a soft hint, and unknown loudness gives none', async () => {
  let packets = 0;
  let level: number | undefined = 0;
  const read = () => [
    { type: 'inbound-rtp', kind: 'audio', packetsReceived: ++packets, audioLevel: level }
  ];
  const f = await activeCall({ quietAfterMs: 30 }, read);
  await later(90);
  assert.equal(f.controller.getSnapshot().peerQuiet, true);
  level = 0.3;
  await later(30);
  assert.equal(f.controller.getSnapshot().peerQuiet, false);
  f.controller.dispose();

  level = undefined;
  const g = await activeCall({ quietAfterMs: 30 }, read);
  await later(90);
  assert.equal(g.controller.getSnapshot().peerQuiet, false);
  g.controller.dispose();
});

test('answering connects while the browser still asks for the microphone', async () => {
  let give: (s: any) => void = () => {};
  const f = createFixture({ getUserMediaImpl: () => new Promise((r) => (give = r)) });
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-ask', from: { userId: 42, username: 'SkyBuilder' }, expiresAt: Date.now() + 20_000
  });
  assert.equal(await f.controller.acceptIncoming(), true);
  await flushMicrotasks();
  assert.equal(f.pcs.length, 1, 'connecting without waiting for the answer');
  assert.match(
    describePeerVoiceSoundAlert(f.controller.getSnapshot(), 'Sky') || '',
    /Allow the microphone/
  );
  give(createFakeStream());
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().mic, 'on');
  f.controller.dispose();
});

test('a blocked microphone and refused sound are both named, with one button', () => {
  const both: any = {
    status: 'active', mic: 'blocked', needsMicGesture: true, needsAudioGesture: true
  };
  const text = describePeerVoiceSoundAlert(both, 'Sky') || '';
  assert.match(text, /Your sound is off\. Tap Turn on sound to hear Sky/);
  assert.match(text, /Sky can't hear you/);
});

test('refusing a second microphone request does not hide a live microphone', async () => {
  const asks: { give: (s: any) => void; refuse: (e: any) => void }[] = [];
  const refused = () => Object.assign(new Error('no'), { name: 'NotAllowedError' });
  const f = createFixture({
    getUserMediaImpl: () =>
      new Promise((give, refuse) => asks.push({ give, refuse }))
  });
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-two', from: { userId: 42, username: 'SkyBuilder' }, expiresAt: Date.now() + 20_000
  });
  await f.controller.acceptIncoming();
  asks[0].refuse(refused());
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().mic, 'blocked');
  void f.controller.resumeMedia();
  void f.controller.resumeMedia();
  await flushMicrotasks();
  assert.equal(asks.length, 3, 'a double tap opens two requests');
  asks[1].give(createFakeStream());
  await flushMicrotasks();
  asks[2].refuse(refused());
  await flushMicrotasks();
  assert.equal(f.controller.getSnapshot().mic, 'on');
  assert.equal(f.controller.getSnapshot().needsMicGesture, false);
  f.controller.dispose();
});

test('a new call never reports the numbers of the call before it', async () => {
  let packets = 500;
  const f = await activeCall({}, () => [
    { type: 'inbound-rtp', kind: 'audio', packetsReceived: ++packets, audioLevel: 0.2 }
  ]);
  await later(40);
  await f.controller.hangup();
  const sent = f.socket.emitted.length;
  f.socket.trigger('peer_voice_incoming', {
    callId: 'call-next', from: { userId: 42, username: 'SkyBuilder' }, expiresAt: Date.now() + 20_000
  });
  await f.controller.acceptIncoming();
  await flushMicrotasks();
  const reports = f.socket.emitted
    .slice(sent)
    .filter((e: any) => e.event === 'peer_voice_health');
  assert.ok(reports.length > 0);
  for (const r of reports) assert.equal((r as any).payload.health.packetsReceived || 0, 0);
  f.controller.dispose();
});
