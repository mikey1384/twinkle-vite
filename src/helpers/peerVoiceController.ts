import {
  filterRelayOnlyIceServers,
  isRelayOnlyIceCandidate,
  sanitizeRelayIceCandidateLine,
  stripNonRelaySdpCandidates,
  type RelayIceServerConfig
} from '~/containers/Build/PreviewPanel/helpers/buildRuntimeRtcTransport';

export const PEER_VOICE_DISCONNECT_GRACE_MS = 5_000;
export const PEER_VOICE_HANDSHAKE_TIMEOUT_MS = 15_000;
export const PEER_VOICE_ERROR_TTL_MS = 4_500;
export const PEER_VOICE_AUDIO_DUCK_GAIN = 0.25;
const MAX_PENDING_REMOTE_CANDIDATES = 64;

export type PeerVoiceStatus =
  | 'idle'
  | 'inviting'
  | 'incoming'
  | 'connecting'
  | 'active';

export interface PeerVoicePeer {
  userId: number;
  username: string;
  profilePicUrl: string | null;
}

export interface PeerVoiceContext {
  buildId?: number | null;
  roomKey?: string | null;
}

export interface PeerVoiceIncoming {
  callId: string;
  from: PeerVoicePeer;
  expiresAt: number;
  context?: PeerVoiceContext;
}

export interface PeerVoiceSnapshot {
  status: PeerVoiceStatus;
  callId: string | null;
  ownerBuildId: number | null;
  peer: PeerVoicePeer | null;
  incoming: PeerVoiceIncoming | null;
  muted: boolean;
  voiceDucked: boolean;
  error: string | null;
  expiresAt: number | null;
  needsMicGesture: boolean;
  needsAudioGesture: boolean;
}

export interface PeerVoiceIceServersResponse {
  relayAvailable?: boolean;
  iceServers?: unknown;
  iceTransportPolicy?: string;
  fallbackReason?: string;
}

export interface PeerVoiceSocketLike {
  connected?: boolean;
  on(event: string, listener: (...args: any[]) => void): any;
  off(event: string, listener: (...args: any[]) => void): any;
  emit(event: string, payload?: any, ack?: (response: any) => void): any;
}

export interface PeerVoiceRtpSenderLike {
  replaceTrack?(track: MediaStreamTrack | null): Promise<void>;
}

export interface PeerVoiceRtpTransceiverLike {
  sender?: PeerVoiceRtpSenderLike | null;
}

export interface PeerVoicePeerConnectionLike {
  iceConnectionState: string;
  connectionState?: string;
  onicecandidate: ((ev: { candidate: any }) => void) | null;
  oniceconnectionstatechange: ((ev?: any) => void) | null;
  onconnectionstatechange: ((ev?: any) => void) | null;
  ontrack: ((ev: { streams?: readonly MediaStream[]; track?: MediaStreamTrack }) => void) | null;
  addTrack?(track: MediaStreamTrack, ...streams: MediaStream[]): PeerVoiceRtpSenderLike;
  addTransceiver?(
    trackOrKind: string | MediaStreamTrack,
    init?: RTCRtpTransceiverInit
  ): PeerVoiceRtpTransceiverLike;
  createOffer(): Promise<RTCSessionDescriptionInit>;
  createAnswer(): Promise<RTCSessionDescriptionInit>;
  setLocalDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  addIceCandidate(candidate: RTCIceCandidateInit): Promise<void>;
  close(): void;
}

export interface PeerVoiceControllerDeps {
  socket: PeerVoiceSocketLike;
  fetchIceServers: () => Promise<PeerVoiceIceServersResponse>;
  getUserMedia: () => Promise<MediaStream>;
  createPeerConnection: (config: RTCConfiguration) => PeerVoicePeerConnectionLike;
  attachRemoteStream: (stream: MediaStream) => Promise<boolean>;
  retryRemoteAudioPlay?: () => Promise<boolean>;
  clearRemoteStream: () => void;
  primeAudioPlayback?: () => void;
  subscribeBlockList: (listener: () => void) => () => void;
  isUserBlocked: (userId: number) => boolean;
  endAiVoiceCall: () => Promise<void> | void;
  now?: () => number;
  disconnectGraceMs?: number;
  handshakeTimeoutMs?: number;
  errorTtlMs?: number;
}

export interface RequestPeerVoiceCallInput {
  userId: number;
  buildId?: number | null;
  roomKey?: string | null;
}

export interface RequestPeerVoiceCallResult {
  ok: true;
  callId: string;
  status: PeerVoiceStatus;
  expiresAt: number;
}

const INITIAL_SNAPSHOT: PeerVoiceSnapshot = {
  status: 'idle',
  callId: null,
  ownerBuildId: null,
  peer: null,
  incoming: null,
  muted: false,
  voiceDucked: false,
  error: null,
  expiresAt: null,
  needsMicGesture: false,
  needsAudioGesture: false
};

function normalizeUserId(value: unknown): number {
  const n = Number(value);
  return Number.isSafeInteger(n) && n > 0 ? n : 0;
}

function normalizePeer(raw: any, fallbackUserId = 0): PeerVoicePeer | null {
  const userId = normalizeUserId(raw?.userId ?? fallbackUserId);
  if (!userId) return null;
  const username =
    typeof raw?.username === 'string' && raw.username.trim()
      ? raw.username.trim()
      : `Player #${userId}`;
  const profilePicUrl =
    typeof raw?.profilePicUrl === 'string' && raw.profilePicUrl.trim()
      ? raw.profilePicUrl.trim()
      : null;
  return { userId, username, profilePicUrl };
}

function stopMediaStream(stream: MediaStream | null) {
  if (!stream) return;
  try {
    const tracks =
      typeof stream.getTracks === 'function'
        ? stream.getTracks()
        : typeof stream.getAudioTracks === 'function'
          ? stream.getAudioTracks()
          : [];
    for (const track of tracks) {
      try {
        track.stop();
      } catch {
        // ignore stop errors
      }
    }
  } catch {
    // ignore stream cleanup errors
  }
}

function setStreamMuted(stream: MediaStream | null, muted: boolean) {
  if (!stream) return;
  try {
    const tracks =
      typeof stream.getAudioTracks === 'function'
        ? stream.getAudioTracks()
        : typeof stream.getTracks === 'function'
          ? stream.getTracks()
          : [];
    for (const track of tracks) {
      track.enabled = !muted;
    }
  } catch {
    // ignore track toggle errors
  }
}

function createVoiceError(message: string, code: string) {
  const err = new Error(message) as Error & { code?: string };
  err.code = code;
  return err;
}

function isGestureOrPermissionError(error: any): boolean {
  const name = String(error?.name || '');
  const message = String(error?.message || '').toLowerCase();
  return (
    name === 'NotAllowedError' ||
    name === 'SecurityError' ||
    name === 'AbortError' ||
    name === 'InvalidStateError' ||
    message.includes('gesture') ||
    message.includes('permission') ||
    message.includes('not allowed')
  );
}

export function createPeerVoiceCallController(deps: PeerVoiceControllerDeps) {
  const nowFn = deps.now ?? Date.now;
  const disconnectGraceMs =
    deps.disconnectGraceMs ?? PEER_VOICE_DISCONNECT_GRACE_MS;
  const handshakeTimeoutMs =
    deps.handshakeTimeoutMs ?? PEER_VOICE_HANDSHAKE_TIMEOUT_MS;
  const errorTtlMs = deps.errorTtlMs ?? PEER_VOICE_ERROR_TTL_MS;

  let snapshot: PeerVoiceSnapshot = { ...INITIAL_SNAPSHOT };
  const listeners = new Set<(next: PeerVoiceSnapshot) => void>();

  let callEpoch = 0;
  let role: 'caller' | 'callee' | null = null;
  let pc: PeerVoicePeerConnectionLike | null = null;
  let localStream: MediaStream | null = null;
  let audioSender: PeerVoiceRtpSenderLike | null = null;
  let remoteDescriptionSet = false;
  let pendingOfferSdp: string | null = null;
  let pendingRemoteCandidates: RTCIceCandidateInit[] = [];
  let inviteExpiryTimer: ReturnType<typeof setTimeout> | null = null;
  let handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  let disconnectGraceTimer: ReturnType<typeof setTimeout> | null = null;
  let errorClearTimer: ReturnType<typeof setTimeout> | null = null;
  let disposed = false;

  function emitSnapshot() {
    const current = getSnapshot();
    listeners.forEach((listener) => {
      try {
        listener(current);
      } catch {
        // listener errors never break voice signaling
      }
    });
  }

  function updateSnapshot(patch: Partial<PeerVoiceSnapshot>) {
    const nextStatus = patch.status ?? snapshot.status;
    snapshot = {
      ...snapshot,
      ...patch,
      voiceDucked: nextStatus === 'connecting' || nextStatus === 'active'
    };
    emitSnapshot();
  }

  function clearErrorTimer() {
    if (errorClearTimer !== null) {
      clearTimeout(errorClearTimer);
      errorClearTimer = null;
    }
  }

  function scheduleTransientError(message: string) {
    clearErrorTimer();
    updateSnapshot({ error: message });
    if (errorTtlMs > 0) {
      errorClearTimer = setTimeout(() => {
        errorClearTimer = null;
        if (snapshot.status === 'idle' && snapshot.error === message) {
          updateSnapshot({ error: null });
        }
      }, errorTtlMs);
    }
  }

  function clearCallTimers() {
    if (inviteExpiryTimer !== null) {
      clearTimeout(inviteExpiryTimer);
      inviteExpiryTimer = null;
    }
    if (handshakeTimer !== null) {
      clearTimeout(handshakeTimer);
      handshakeTimer = null;
    }
    if (disconnectGraceTimer !== null) {
      clearTimeout(disconnectGraceTimer);
      disconnectGraceTimer = null;
    }
  }

  function emitSocketWithAck<T = any>(
    event: string,
    payload: Record<string, any>
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      if (deps.socket.connected === false) {
        reject(
          createVoiceError(
            'Not connected to Twinkle right now.',
            'voice_offline'
          )
        );
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        reject(createVoiceError('Voice request timed out.', 'voice_timeout'));
      }, 15_000);
      try {
        deps.socket.emit(event, payload, (response: T) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(response);
        });
      } catch (error) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
    });
  }

  function teardownLocalMediaAndConnection() {
    clearCallTimers();
    const oldPc = pc;
    pc = null;
    audioSender = null;
    remoteDescriptionSet = false;
    pendingOfferSdp = null;
    pendingRemoteCandidates = [];
    if (oldPc) {
      oldPc.onicecandidate = null;
      oldPc.oniceconnectionstatechange = null;
      oldPc.onconnectionstatechange = null;
      oldPc.ontrack = null;
      try {
        oldPc.close();
      } catch {
        // ignore close errors
      }
    }
    stopMediaStream(localStream);
    localStream = null;
    try {
      deps.clearRemoteStream();
    } catch {
      // ignore remote audio cleanup errors
    }
  }

  function resetToIdle(errorMessage: string | null = null) {
    callEpoch += 1;
    role = null;
    teardownLocalMediaAndConnection();
    clearErrorTimer();
    snapshot = {
      ...INITIAL_SNAPSHOT,
      error: errorMessage
    };
    emitSnapshot();
    if (errorMessage && errorTtlMs > 0) {
      errorClearTimer = setTimeout(() => {
        errorClearTimer = null;
        if (snapshot.status === 'idle' && snapshot.error === errorMessage) {
          updateSnapshot({ error: null });
        }
      }, errorTtlMs);
    }
  }

  function armInviteExpiryTimer(callId: string, expiresAt: number) {
    if (inviteExpiryTimer !== null) {
      clearTimeout(inviteExpiryTimer);
      inviteExpiryTimer = null;
    }
    const delayMs = Math.max(0, expiresAt - nowFn()) + 500;
    inviteExpiryTimer = setTimeout(() => {
      inviteExpiryTimer = null;
      if (
        snapshot.callId !== callId ||
        (snapshot.status !== 'inviting' && snapshot.status !== 'incoming')
      ) {
        return;
      }
      resetToIdle(
        snapshot.status === 'inviting' ? 'No answer.' : null
      );
    }, delayMs);
  }

  async function acquireLocalMicrophone(epoch: number): Promise<boolean> {
    if (localStream) {
      setStreamMuted(localStream, snapshot.muted);
      if (pc) {
        await attachLocalTrackToPeerConnection(pc, localStream);
      }
      return true;
    }
    try {
      const stream = await deps.getUserMedia();
      if (disposed || epoch !== callEpoch) {
        stopMediaStream(stream);
        return false;
      }
      if (localStream && localStream !== stream) {
        stopMediaStream(localStream);
      }
      localStream = stream;
      setStreamMuted(localStream, snapshot.muted);
      // If setupPeerConnection already created `pc` with a trackless sendrecv
      // transceiver while the browser mic prompt was still open, attach the
      // newly acquired track immediately so the peer does not hear silence.
      if (pc) {
        await attachLocalTrackToPeerConnection(pc, localStream);
        if (disposed || epoch !== callEpoch) {
          stopMediaStream(stream);
          if (localStream === stream) localStream = null;
          return false;
        }
      }
      if (snapshot.needsMicGesture) {
        updateSnapshot({ needsMicGesture: false });
      }
      return true;
    } catch (error) {
      if (disposed || epoch !== callEpoch) return false;
      if (isGestureOrPermissionError(error)) {
        updateSnapshot({ needsMicGesture: true });
      } else {
        updateSnapshot({
          needsMicGesture: true,
          error: 'Could not start microphone.'
        });
      }
      return false;
    }
  }

  async function attachLocalTrackToPeerConnection(
    targetPc: PeerVoicePeerConnectionLike,
    stream: MediaStream | null
  ) {
    const audioTrack =
      stream?.getAudioTracks?.()[0] ?? stream?.getTracks?.()[0] ?? null;
    if (audioTrack && stream) {
      audioTrack.enabled = !snapshot.muted;
      if (audioSender && typeof audioSender.replaceTrack === 'function') {
        await audioSender.replaceTrack(audioTrack);
        return;
      }
      if (typeof targetPc.addTrack === 'function') {
        audioSender = targetPc.addTrack(audioTrack, stream);
        return;
      }
    }
    if (!audioSender && typeof targetPc.addTransceiver === 'function') {
      const transceiver = targetPc.addTransceiver('audio', {
        direction: 'sendrecv'
      });
      audioSender = transceiver?.sender ?? null;
    }
  }

  async function flushPendingRemoteCandidates(
    targetPc: PeerVoicePeerConnectionLike,
    epoch: number
  ) {
    if (!remoteDescriptionSet || pendingRemoteCandidates.length === 0) return;
    const queued = pendingRemoteCandidates;
    pendingRemoteCandidates = [];
    for (const candidate of queued) {
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      try {
        await targetPc.addIceCandidate(candidate);
      } catch {
        // drop stale/invalid candidate without crashing call
      }
    }
  }

  async function handleIncomingOffer(
    callId: string,
    rawSdp: string,
    epoch: number
  ) {
    if (disposed || epoch !== callEpoch || snapshot.callId !== callId) return;
    const targetPc = pc;
    if (!targetPc) {
      pendingOfferSdp = rawSdp;
      return;
    }
    const sanitizedRemoteSdp = stripNonRelaySdpCandidates(rawSdp);
    try {
      await targetPc.setRemoteDescription({
        type: 'offer',
        sdp: sanitizedRemoteSdp
      });
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      remoteDescriptionSet = true;
      await flushPendingRemoteCandidates(targetPc, epoch);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      const answer = await targetPc.createAnswer();
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      await targetPc.setLocalDescription(answer);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      const sanitizedAnswerSdp = stripNonRelaySdpCandidates(
        String(answer?.sdp || '')
      );
      await emitSocketWithAck('peer_voice_signal', {
        callId,
        type: 'answer',
        payload: {
          type: 'answer',
          sdp: sanitizedAnswerSdp
        }
      });
    } catch {
      if (epoch === callEpoch && snapshot.callId === callId) {
        sendByeAndReset(callId, 'answer_failed', 'Could not connect voice call.');
      }
    }
  }

  function sendByeAndReset(
    callId: string,
    reason: string,
    errorMessage: string | null = null
  ) {
    if (deps.socket.connected !== false) {
      try {
        deps.socket.emit('peer_voice_signal', {
          callId,
          type: 'bye',
          payload: { reason }
        });
      } catch {
        // ignore emit failure during teardown
      }
    }
    resetToIdle(errorMessage);
  }

  async function setupPeerConnection(
    callId: string,
    isCaller: boolean,
    epoch: number
  ) {
    let rawIce: PeerVoiceIceServersResponse;
    try {
      rawIce = await deps.fetchIceServers();
    } catch {
      if (epoch === callEpoch && snapshot.callId === callId) {
        sendByeAndReset(
          callId,
          'ice_fetch_failed',
          'Voice relay is unavailable right now.'
        );
      }
      return;
    }
    if (disposed || epoch !== callEpoch || snapshot.callId !== callId) return;

    const relayIceServers: RelayIceServerConfig[] = filterRelayOnlyIceServers(
      rawIce?.iceServers
    );
    if (!rawIce?.relayAvailable || relayIceServers.length === 0) {
      sendByeAndReset(
        callId,
        'relay_unavailable',
        'Voice relay is unavailable right now.'
      );
      return;
    }

    // HARD PRIVACY INVARIANT: strict relay-only ICE transport policy so a
    // child's home or school IP address is never gathered or exposed.
    let nextPc: PeerVoicePeerConnectionLike;
    try {
      nextPc = deps.createPeerConnection({
        iceServers: relayIceServers,
        iceTransportPolicy: 'relay',
        iceCandidatePoolSize: 2
      });
    } catch {
      sendByeAndReset(
        callId,
        'rtc_unavailable',
        'Voice chat is not supported in this browser.'
      );
      return;
    }
    pc = nextPc;
    remoteDescriptionSet = false;

    handshakeTimer = setTimeout(() => {
      handshakeTimer = null;
      if (
        epoch === callEpoch &&
        snapshot.callId === callId &&
        snapshot.status === 'connecting'
      ) {
        sendByeAndReset(
          callId,
          'handshake_timeout',
          'Voice call took too long to connect.'
        );
      }
    }, handshakeTimeoutMs);

    nextPc.onicecandidate = (event) => {
      if (disposed || epoch !== callEpoch || pc !== nextPc) return;
      const candidateObj = event?.candidate;
      if (!candidateObj) return;
      const rawLine =
        typeof candidateObj.candidate === 'string'
          ? candidateObj.candidate
          : '';
      // Defense-in-depth on SEND: drop any host/srflx/prflx candidate.
      if (!isRelayOnlyIceCandidate(rawLine)) return;
      const sanitized = sanitizeRelayIceCandidateLine(rawLine);
      try {
        deps.socket.emit('peer_voice_signal', {
          callId,
          type: 'ice',
          payload: {
            candidate: sanitized,
            sdpMid: candidateObj.sdpMid ?? null,
            sdpMLineIndex: candidateObj.sdpMLineIndex ?? null,
            ...(candidateObj.usernameFragment !== undefined
              ? { usernameFragment: candidateObj.usernameFragment }
              : {})
          }
        });
      } catch {
        // ignore transient emit error
      }
    };

    nextPc.ontrack = (event) => {
      if (disposed || epoch !== callEpoch || pc !== nextPc) return;
      let stream: MediaStream | null =
        event?.streams && event.streams[0] ? event.streams[0] : null;
      if (!stream && event?.track && typeof MediaStream === 'function') {
        stream = new MediaStream([event.track]);
      }
      if (!stream) return;
      void Promise.resolve(deps.attachRemoteStream(stream))
        .then((playing) => {
          if (disposed || epoch !== callEpoch) return;
          if (playing === false) {
            updateSnapshot({ needsAudioGesture: true });
          } else if (snapshot.needsAudioGesture) {
            updateSnapshot({ needsAudioGesture: false });
          }
        })
        .catch(() => {
          if (disposed || epoch !== callEpoch) return;
          updateSnapshot({ needsAudioGesture: true });
        });
    };

    const handleConnectionStateChange = () => {
      if (disposed || epoch !== callEpoch || pc !== nextPc) return;
      const iceState = nextPc.iceConnectionState;
      const connState = nextPc.connectionState;

      // 1. Terminal states checked first so healthy state on the other property
      //    never masks a DTLS/ICE failure or close.
      if (
        iceState === 'failed' ||
        iceState === 'closed' ||
        connState === 'failed' ||
        connState === 'closed'
      ) {
        const failed = iceState === 'failed' || connState === 'failed';
        sendByeAndReset(
          callId,
          failed ? 'ice_failed' : 'ice_closed',
          failed ? 'Voice connection dropped.' : null
        );
        return;
      }

      // 2. Transient disconnected -> 5s grace timer for Wi-Fi/mobile hiccups.
      if (iceState === 'disconnected' || connState === 'disconnected') {
        if (disconnectGraceTimer === null) {
          disconnectGraceTimer = setTimeout(() => {
            disconnectGraceTimer = null;
            if (disposed || epoch !== callEpoch || pc !== nextPc) return;
            const curIce = nextPc.iceConnectionState;
            const curConn = nextPc.connectionState;
            if (
              curIce === 'disconnected' ||
              curIce === 'failed' ||
              curIce === 'closed' ||
              curConn === 'disconnected' ||
              curConn === 'failed' ||
              curConn === 'closed'
            ) {
              sendByeAndReset(
                callId,
                'ice_disconnected_timeout',
                'Voice connection lost.'
              );
            }
          }, disconnectGraceMs);
        }
        return;
      }

      // 3. Connected / completed -> clear timers and transition to active.
      if (
        iceState === 'connected' ||
        iceState === 'completed' ||
        connState === 'connected'
      ) {
        if (disconnectGraceTimer !== null) {
          clearTimeout(disconnectGraceTimer);
          disconnectGraceTimer = null;
        }
        if (handshakeTimer !== null) {
          clearTimeout(handshakeTimer);
          handshakeTimer = null;
        }
        if (snapshot.status === 'connecting') {
          updateSnapshot({ status: 'active' });
        }
      }
    };

    nextPc.oniceconnectionstatechange = handleConnectionStateChange;
    nextPc.onconnectionstatechange = handleConnectionStateChange;

    await attachLocalTrackToPeerConnection(nextPc, localStream);
    if (disposed || epoch !== callEpoch || pc !== nextPc) return;

    if (isCaller) {
      try {
        const offer = await nextPc.createOffer();
        if (disposed || epoch !== callEpoch || pc !== nextPc) return;
        await nextPc.setLocalDescription(offer);
        if (disposed || epoch !== callEpoch || pc !== nextPc) return;
        const sanitizedOfferSdp = stripNonRelaySdpCandidates(
          String(offer?.sdp || '')
        );
        await emitSocketWithAck('peer_voice_signal', {
          callId,
          type: 'offer',
          payload: {
            type: 'offer',
            sdp: sanitizedOfferSdp
          }
        });
      } catch {
        if (epoch === callEpoch && snapshot.callId === callId) {
          sendByeAndReset(
            callId,
            'offer_failed',
            'Could not start voice call.'
          );
        }
      }
    } else if (pendingOfferSdp) {
      const queuedOffer = pendingOfferSdp;
      pendingOfferSdp = null;
      await handleIncomingOffer(callId, queuedOffer, epoch);
    }
  }

  // ---- Incoming Socket Listeners ----

  function handleSocketIncoming(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    const from = normalizePeer(payload?.from);
    if (!callId || !from) return;

    if (deps.isUserBlocked(from.userId)) {
      try {
        deps.socket.emit('peer_voice_respond', { callId, action: 'decline' });
      } catch {
        // ignore
      }
      return;
    }

    if (snapshot.status !== 'idle') {
      try {
        deps.socket.emit('peer_voice_respond', { callId, action: 'busy' });
      } catch {
        // ignore
      }
      return;
    }

    const expiresAt = Number(payload?.expiresAt) || nowFn() + 20_000;
    const context =
      payload?.context && typeof payload.context === 'object'
        ? {
            buildId:
              Number.isSafeInteger(Number(payload.context.buildId)) &&
              Number(payload.context.buildId) > 0
                ? Number(payload.context.buildId)
                : null,
            roomKey:
              typeof payload.context.roomKey === 'string'
                ? payload.context.roomKey
                : null
          }
        : undefined;

    callEpoch += 1;
    role = 'callee';
    clearErrorTimer();
    const incoming: PeerVoiceIncoming = {
      callId,
      from,
      expiresAt,
      ...(context ? { context } : {})
    };
    snapshot = {
      ...INITIAL_SNAPSHOT,
      status: 'incoming',
      callId,
      ownerBuildId: context?.buildId ?? null,
      peer: from,
      incoming,
      expiresAt
    };
    armInviteExpiryTimer(callId, expiresAt);
    emitSnapshot();
  }

  function handleSocketResponse(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    if (!callId || callId !== snapshot.callId || snapshot.status !== 'inviting') {
      return;
    }
    const action = String(payload?.action || '').trim();
    if (action === 'decline') {
      resetToIdle('Voice invite declined.');
      return;
    }
    if (action === 'busy') {
      resetToIdle('That player is busy in another call.');
      return;
    }
    if (action !== 'accept') return;

    if (inviteExpiryTimer !== null) {
      clearTimeout(inviteExpiryTimer);
      inviteExpiryTimer = null;
    }
    const updatedPeer =
      normalizePeer(payload?.peer, snapshot.peer?.userId || 0) || snapshot.peer;
    if (updatedPeer && deps.isUserBlocked(updatedPeer.userId)) {
      sendByeAndReset(callId, 'blocked', null);
      return;
    }
    const epoch = callEpoch;
    updateSnapshot({
      status: 'connecting',
      peer: updatedPeer,
      expiresAt: null
    });
    void setupPeerConnection(callId, true, epoch);
  }

  function handleSocketSignal(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    if (!callId || callId !== snapshot.callId) return;
    const type = String(payload?.type || '').trim();
    const signalPayload = payload?.payload;
    const epoch = callEpoch;

    if (type === 'bye') {
      resetToIdle(null);
      return;
    }

    if (type === 'offer') {
      const sdp =
        typeof signalPayload?.sdp === 'string' ? signalPayload.sdp : '';
      if (!sdp) return;
      if (role !== 'callee') return;
      void handleIncomingOffer(callId, sdp, epoch);
      return;
    }

    if (type === 'answer') {
      const sdp =
        typeof signalPayload?.sdp === 'string' ? signalPayload.sdp : '';
      if (!sdp || role !== 'caller' || !pc) return;
      const targetPc = pc;
      const sanitizedRemoteSdp = stripNonRelaySdpCandidates(sdp);
      void targetPc
        .setRemoteDescription({ type: 'answer', sdp: sanitizedRemoteSdp })
        .then(() => {
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          remoteDescriptionSet = true;
          return flushPendingRemoteCandidates(targetPc, epoch);
        })
        .catch(() => {
          if (epoch === callEpoch && snapshot.callId === callId) {
            sendByeAndReset(
              callId,
              'answer_apply_failed',
              'Could not complete voice handshake.'
            );
          }
        });
      return;
    }

    if (type === 'ice') {
      const rawCandidate =
        typeof signalPayload?.candidate === 'string'
          ? signalPayload.candidate
          : '';
      // Defense-in-depth on RECEIVE: reject any non-relay candidate.
      if (!isRelayOnlyIceCandidate(rawCandidate)) return;
      const candidateInit: RTCIceCandidateInit = {
        candidate: sanitizeRelayIceCandidateLine(rawCandidate),
        sdpMid: signalPayload?.sdpMid ?? null,
        sdpMLineIndex: signalPayload?.sdpMLineIndex ?? null
      };
      if (!pc || !remoteDescriptionSet) {
        if (pendingRemoteCandidates.length < MAX_PENDING_REMOTE_CANDIDATES) {
          pendingRemoteCandidates.push(candidateInit);
        }
        return;
      }
      void pc.addIceCandidate(candidateInit).catch(() => {});
    }
  }

  function handleSocketEnded(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    if (!callId || callId !== snapshot.callId) return;
    const reason = String(payload?.reason || '');
    const note =
      reason === 'timeout' && snapshot.status === 'inviting'
        ? 'No answer.'
        : reason === 'unavailable'
          ? 'Voice chat unavailable.'
          : null;
    resetToIdle(note);
  }

  function handleBlockListChange() {
    if (disposed || snapshot.status === 'idle') return;
    const peerId = snapshot.peer?.userId || snapshot.incoming?.from.userId || 0;
    if (!peerId || !deps.isUserBlocked(peerId)) return;
    hangup('blocked');
  }

  deps.socket.on('peer_voice_incoming', handleSocketIncoming);
  deps.socket.on('peer_voice_response', handleSocketResponse);
  deps.socket.on('peer_voice_signal', handleSocketSignal);
  deps.socket.on('peer_voice_ended', handleSocketEnded);
  const unsubscribeBlocks = deps.subscribeBlockList(handleBlockListChange);

  // ---- Public Actions ----

  async function requestCall(
    input: RequestPeerVoiceCallInput
  ): Promise<RequestPeerVoiceCallResult> {
    if (disposed) {
      throw createVoiceError('Voice chat unavailable', 'voice_unavailable');
    }
    const targetUserId = normalizeUserId(input?.userId);
    if (!targetUserId) {
      throw createVoiceError('Valid target userId is required.', 'voice_invalid_target');
    }
    if (deps.isUserBlocked(targetUserId)) {
      scheduleTransientError('Voice chat unavailable');
      throw createVoiceError('Voice chat unavailable', 'voice_unavailable');
    }
    if (snapshot.status !== 'idle') {
      throw createVoiceError(
        'You are already in a voice call.',
        'voice_busy'
      );
    }

    const ownerBuildId =
      Number.isSafeInteger(Number(input.buildId)) && Number(input.buildId) > 0
        ? Number(input.buildId)
        : null;

    // Synchronously lock state & bump epoch BEFORE any await so concurrent
    // invites, incoming calls, logout, or blocks cannot race or leak media.
    callEpoch += 1;
    const epoch = callEpoch;
    role = 'caller';
    clearErrorTimer();
    snapshot = {
      ...INITIAL_SNAPSHOT,
      status: 'inviting',
      callId: null,
      ownerBuildId,
      peer: {
        userId: targetUserId,
        username: `Player #${targetUserId}`,
        profilePicUrl: null
      },
      expiresAt: null
    };
    emitSnapshot();

    // Mutual exclusion with Zero/Ciel AI voice.
    try {
      await Promise.resolve(deps.endAiVoiceCall());
    } catch {
      // proceed even if AI call cleanup fails
    }

    if (disposed || epoch !== callEpoch || snapshot.status !== 'inviting') {
      throw createVoiceError('Voice call was cancelled.', 'voice_cancelled');
    }
    if (deps.isUserBlocked(targetUserId)) {
      resetToIdle('Voice chat unavailable');
      throw createVoiceError('Voice chat unavailable', 'voice_unavailable');
    }

    let ack: {
      ok?: boolean;
      callId?: string;
      expiresAt?: number;
      peer?: any;
      error?: string;
      code?: string;
    };
    try {
      ack = await emitSocketWithAck('peer_voice_invite', {
        targetUserId,
        ...(ownerBuildId ? { buildId: ownerBuildId } : {}),
        ...(input.roomKey ? { roomKey: String(input.roomKey) } : {})
      });
    } catch (error: any) {
      if (epoch === callEpoch && snapshot.status === 'inviting') {
        resetToIdle(error?.message || 'Voice chat unavailable');
      }
      throw error;
    }

    if (!ack?.ok || !ack?.callId) {
      const msg = ack?.error || 'Voice chat unavailable';
      if (epoch === callEpoch && snapshot.status === 'inviting') {
        resetToIdle(msg);
      }
      throw createVoiceError(msg, ack?.code || 'voice_unavailable');
    }

    const callId = String(ack.callId);

    // If cancelled, logged out, superseded, or blocked while invite was in
    // flight, immediately cancel on the server so the peer stops ringing.
    if (disposed || epoch !== callEpoch || snapshot.status !== 'inviting') {
      if (deps.socket.connected !== false) {
        try {
          deps.socket.emit('peer_voice_cancel', { callId });
        } catch {
          // ignore
        }
      }
      throw createVoiceError('Voice call was cancelled.', 'voice_cancelled');
    }
    if (deps.isUserBlocked(targetUserId)) {
      if (deps.socket.connected !== false) {
        try {
          deps.socket.emit('peer_voice_cancel', { callId });
        } catch {
          // ignore
        }
      }
      resetToIdle('Voice chat unavailable');
      throw createVoiceError('Voice chat unavailable', 'voice_unavailable');
    }

    const expiresAt = Number(ack.expiresAt) || nowFn() + 20_000;
    const serverPeer = normalizePeer(ack.peer, targetUserId) || {
      userId: targetUserId,
      username: `Player #${targetUserId}`,
      profilePicUrl: null
    };

    updateSnapshot({
      status: 'inviting',
      callId,
      ownerBuildId,
      peer: serverPeer,
      expiresAt
    });
    armInviteExpiryTimer(callId, expiresAt);

    // Try acquiring microphone now. If triggered via iframe postMessage on iOS
    // Safari where user activation is absent, sets needsMicGesture: true so the
    // host overlay surfaces a 1-tap [Tap to start mic] button.
    void acquireLocalMicrophone(epoch);

    return {
      ok: true,
      callId,
      status: 'inviting',
      expiresAt
    };
  }

  async function acceptIncoming(): Promise<boolean> {
    if (disposed || snapshot.status !== 'incoming' || !snapshot.callId) {
      return false;
    }
    const callId = snapshot.callId;
    const peer = snapshot.peer || snapshot.incoming?.from || null;
    if (peer && deps.isUserBlocked(peer.userId)) {
      declineIncoming();
      return false;
    }

    // Clear inviteExpiryTimer and transition out of 'incoming' SYNCHRONOUSLY
    // before any await: prevents double-tap Accept races and prevents a slow
    // browser mic prompt from letting the 20s invite timer drop an accepted call.
    if (inviteExpiryTimer !== null) {
      clearTimeout(inviteExpiryTimer);
      inviteExpiryTimer = null;
    }
    callEpoch += 1;
    const epoch = callEpoch;
    updateSnapshot({
      status: 'connecting',
      incoming: null,
      expiresAt: null
    });

    // Prime audio & acquire mic immediately inside the user click gesture!
    try {
      deps.primeAudioPlayback?.();
    } catch {
      // ignore audio priming error
    }
    try {
      void Promise.resolve(deps.endAiVoiceCall()).catch(() => {});
    } catch {
      // ignore
    }

    const micPromise = acquireLocalMicrophone(epoch);

    let ack: any;
    try {
      ack = await emitSocketWithAck('peer_voice_respond', {
        callId,
        action: 'accept'
      });
    } catch (error: any) {
      if (epoch === callEpoch && snapshot.callId === callId) {
        resetToIdle(error?.message || 'Could not accept voice invite.');
      }
      return false;
    }

    if (disposed || epoch !== callEpoch || snapshot.callId !== callId) {
      if (ack?.ok && deps.socket.connected !== false) {
        try {
          deps.socket.emit('peer_voice_signal', {
            callId,
            type: 'bye',
            payload: { reason: 'cancelled' }
          });
        } catch {
          // ignore
        }
      }
      return false;
    }
    if (!ack?.ok) {
      resetToIdle(ack?.error || 'Voice invite is no longer active.');
      return false;
    }

    const updatedPeer =
      normalizePeer(ack?.peer, peer?.userId || 0) || peer;
    if (updatedPeer && deps.isUserBlocked(updatedPeer.userId)) {
      sendByeAndReset(callId, 'blocked', null);
      return false;
    }
    updateSnapshot({ peer: updatedPeer });

    await micPromise;
    if (disposed || epoch !== callEpoch || snapshot.callId !== callId) {
      return false;
    }
    if (updatedPeer && deps.isUserBlocked(updatedPeer.userId)) {
      sendByeAndReset(callId, 'blocked', null);
      return false;
    }

    void setupPeerConnection(callId, false, epoch);
    return true;
  }

  function declineIncoming() {
    if (snapshot.status !== 'incoming' || !snapshot.callId) return;
    const callId = snapshot.callId;
    if (deps.socket.connected !== false) {
      try {
        deps.socket.emit('peer_voice_respond', { callId, action: 'decline' });
      } catch {
        // ignore
      }
    }
    resetToIdle(null);
  }

  function cancelOutgoing() {
    if (snapshot.status !== 'inviting') return;
    const callId = snapshot.callId;
    if (callId && deps.socket.connected !== false) {
      try {
        deps.socket.emit('peer_voice_cancel', { callId });
      } catch {
        // ignore
      }
    }
    resetToIdle(null);
  }

  function hangup(reason = 'hangup') {
    if (snapshot.status === 'idle') return;
    const callId = snapshot.callId;
    if (snapshot.status === 'inviting' && callId) {
      if (deps.socket.connected !== false) {
        try {
          deps.socket.emit('peer_voice_cancel', { callId });
        } catch {
          // ignore
        }
      }
      resetToIdle(null);
      return;
    }
    if (snapshot.status === 'incoming' && callId) {
      if (deps.socket.connected !== false) {
        try {
          deps.socket.emit('peer_voice_respond', {
            callId,
            action: 'decline'
          });
        } catch {
          // ignore
        }
      }
      resetToIdle(null);
      return;
    }
    if (callId) {
      sendByeAndReset(callId, reason, null);
      return;
    }
    resetToIdle(null);
  }

  function setMuted(muted: boolean) {
    const nextMuted = Boolean(muted);
    setStreamMuted(localStream, nextMuted);
    if (snapshot.muted !== nextMuted) {
      updateSnapshot({ muted: nextMuted });
    }
  }

  function toggleMuted() {
    setMuted(!snapshot.muted);
  }

  async function resumeMedia(): Promise<boolean> {
    if (snapshot.status === 'idle') return false;
    const epoch = callEpoch;
    let ok = true;

    try {
      deps.primeAudioPlayback?.();
    } catch {
      // ignore
    }

    if (!localStream || snapshot.needsMicGesture) {
      const gotMic = await acquireLocalMicrophone(epoch);
      if (disposed || epoch !== callEpoch) return false;
      ok = ok && gotMic;
    }

    if (snapshot.needsAudioGesture && deps.retryRemoteAudioPlay) {
      try {
        const playing = await deps.retryRemoteAudioPlay();
        if (disposed || epoch !== callEpoch) return false;
        if (playing) {
          updateSnapshot({ needsAudioGesture: false });
        } else {
          ok = false;
        }
      } catch {
        ok = false;
      }
    }

    return ok;
  }

  function clearError() {
    clearErrorTimer();
    if (snapshot.error !== null) {
      updateSnapshot({ error: null });
    }
  }

  function getSnapshot(): PeerVoiceSnapshot {
    return {
      ...snapshot,
      peer: snapshot.peer ? { ...snapshot.peer } : null,
      incoming: snapshot.incoming
        ? {
            ...snapshot.incoming,
            from: { ...snapshot.incoming.from },
            ...(snapshot.incoming.context
              ? { context: { ...snapshot.incoming.context } }
              : {})
          }
        : null
    };
  }

  function subscribe(listener: (next: PeerVoiceSnapshot) => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  function dispose() {
    if (disposed) return;
    hangup('dispose');
    disposed = true;
    deps.socket.off('peer_voice_incoming', handleSocketIncoming);
    deps.socket.off('peer_voice_response', handleSocketResponse);
    deps.socket.off('peer_voice_signal', handleSocketSignal);
    deps.socket.off('peer_voice_ended', handleSocketEnded);
    unsubscribeBlocks();
    clearCallTimers();
    clearErrorTimer();
    listeners.clear();
  }

  return {
    requestCall,
    acceptIncoming,
    declineIncoming,
    cancelOutgoing,
    hangup,
    setMuted,
    toggleMuted,
    resumeMedia,
    clearError,
    getSnapshot,
    subscribe,
    dispose
  };
}
