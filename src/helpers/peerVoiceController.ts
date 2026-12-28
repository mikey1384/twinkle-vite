import {
  filterRelayOnlyIceServers,
  isRelayOnlyIceCandidate,
  sanitizeRelayIceCandidateLine,
  stripNonRelaySdpCandidates,
  type RelayIceServerConfig
} from '~/containers/Build/PreviewPanel/helpers/buildRuntimeRtcTransport';

export const PEER_VOICE_DISCONNECT_GRACE_MS = 15_000;
export const PEER_VOICE_ICE_RESTART_DEBOUNCE_MS = 2_000;
export const PEER_VOICE_MAX_ICE_RESTARTS = 2;
export const PEER_VOICE_HANDSHAKE_TIMEOUT_MS = 15_000;
export const PEER_VOICE_ERROR_TTL_MS = 4_500;
export const PEER_VOICE_AUDIO_DUCK_GAIN = 0.25;
export const PEER_VOICE_SOUND_CHECK_MS = 1_000;
export const PEER_VOICE_QUIET_AFTER_MS = 15_000;
// Opus DTX still sends a packet every 400 ms while a member is quiet or muted,
// so this long without one means the other side is sending no sound at all.
export const PEER_VOICE_NO_SOUND_AFTER_MS = 4_000;
export const PEER_VOICE_HEALTH_REPORT_MS = 30_000;
export const PEER_VOICE_FIRST_HEALTH_REPORT_MS = 5_000;
const MAX_PENDING_REMOTE_CANDIDATES = 64;

const VOICE_OPUS_FMTP_TARGETS: ReadonlyArray<readonly [string, string]> = [
  ['minptime', '10'],
  ['useinbandfec', '1'],
  ['usedtx', '1'],
  ['stereo', '0']
];
const VOICE_OPUS_FMTP_MAP = new Map<string, string>(VOICE_OPUS_FMTP_TARGETS);
const OPUS_RTPMAP_PATTERN =
  /^a=rtpmap:(\d+)\s+opus\/48000(?:\/\d+)?(?:\s|$)/i;

/**
 * Tunes the Opus codec fmtp line in an SDP for crisp low-latency mono speech:
 * ensures `minptime=10;useinbandfec=1;usedtx=1;stereo=0` without duplicating
 * existing parameters or corrupting non-Opus lines.
 */
export function tuneVoiceOpusSdp(sdp: string): string {
  if (!sdp || typeof sdp !== 'string') return '';
  const lineEnding = sdp.includes('\r\n') ? '\r\n' : '\n';
  const normalized = sdp.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const lines = normalized.split('\n');

  const opusPayloadTypes = new Set<string>();
  for (const line of lines) {
    const match = OPUS_RTPMAP_PATTERN.exec(line);
    if (match?.[1]) {
      opusPayloadTypes.add(match[1]);
    }
  }
  if (opusPayloadTypes.size === 0) {
    return sdp;
  }

  const tunedPayloadTypes = new Set<string>();
  const updatedLines = lines.map((line) => {
    const fmtpMatch = /^a=fmtp:(\d+)(?:\s+(.*))?$/i.exec(line);
    if (!fmtpMatch) return line;
    const pt = fmtpMatch[1];
    if (!opusPayloadTypes.has(pt)) return line;
    tunedPayloadTypes.add(pt);

    const rawParams = (fmtpMatch[2] || '').trim();
    const rawTokens = rawParams
      ? rawParams
          .split(';')
          .map((token) => token.trim())
          .filter(Boolean)
      : [];

    const seenTargetKeys = new Set<string>();
    const seenAllKeys = new Set<string>();
    const mergedTokens: string[] = [];

    for (const token of rawTokens) {
      const eqIdx = token.indexOf('=');
      const rawKey = (eqIdx >= 0 ? token.slice(0, eqIdx) : token).trim();
      const keyLower = rawKey.toLowerCase();
      if (!keyLower) continue;
      if (VOICE_OPUS_FMTP_MAP.has(keyLower)) {
        if (seenTargetKeys.has(keyLower)) continue;
        seenTargetKeys.add(keyLower);
        seenAllKeys.add(keyLower);
        mergedTokens.push(`${keyLower}=${VOICE_OPUS_FMTP_MAP.get(keyLower)}`);
      } else {
        if (seenAllKeys.has(keyLower)) continue;
        seenAllKeys.add(keyLower);
        mergedTokens.push(token);
      }
    }

    for (const [key, value] of VOICE_OPUS_FMTP_TARGETS) {
      if (!seenTargetKeys.has(key)) {
        mergedTokens.push(`${key}=${value}`);
      }
    }

    return `a=fmtp:${pt} ${mergedTokens.join(';')}`;
  });

  if (tunedPayloadTypes.size < opusPayloadTypes.size) {
    const defaultParams = VOICE_OPUS_FMTP_TARGETS.map(
      ([k, v]) => `${k}=${v}`
    ).join(';');
    const finalLines: string[] = [];
    for (const line of updatedLines) {
      finalLines.push(line);
      const match = OPUS_RTPMAP_PATTERN.exec(line);
      if (match?.[1] && !tunedPayloadTypes.has(match[1])) {
        tunedPayloadTypes.add(match[1]);
        finalLines.push(`a=fmtp:${match[1]} ${defaultParams}`);
      }
    }
    return finalLines.join(lineEnding);
  }

  return updatedLines.join(lineEnding);
}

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

export type PeerVoiceMicState =
  | 'off'
  | 'asking'
  | 'on'
  | 'blocked'
  | 'missing'
  | 'failed'
  | 'ended';

// What this side of a call can say about its own sound: states and counts
// only, never sound or an address. The server keeps it with the call's record.
export interface PeerVoiceHealth {
  mic: PeerVoiceMicState;
  micSilencedByDevice: boolean;
  muted: boolean;
  playing: boolean | null;
  packetsSent: number;
  packetsReceived: number;
  // null: this browser does not say how loud the sound is.
  heardVoice: boolean | null;
  sentVoice: boolean | null;
  // Longest stretch with nothing arriving, and time spent not playing it.
  longestSilenceMs: number;
  notPlayingMs: number;
  micEnded: boolean;
  connectMs: number | null;
  // How long the call had been connected when this was counted.
  connectedMs: number;
}

export interface PeerVoiceSnapshot {
  status: PeerVoiceStatus;
  callId: string | null;
  ownerBuildId: number | null;
  peer: PeerVoicePeer | null;
  incoming: PeerVoiceIncoming | null;
  muted: boolean;
  voiceDucked: boolean;
  peerReconnecting: boolean;
  error: string | null;
  expiresAt: number | null;
  needsMicGesture: boolean;
  needsAudioGesture: boolean;
  mic: PeerVoiceMicState;
  // Connected, but nothing has arrived from the other side for a while.
  peerSilent: boolean;
  // Sound arrives, but there has been no voice in it since the call began.
  peerQuiet: boolean;
  // The device itself has silenced this side's microphone.
  micSilenced: boolean;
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
  receiver?: { track?: { kind?: string } | null } | null;
  direction?: string;
}

export interface PeerVoicePeerConnectionLike {
  iceConnectionState: string;
  connectionState?: string;
  signalingState?: string;
  onicecandidate: ((ev: { candidate: any }) => void) | null;
  oniceconnectionstatechange: ((ev?: any) => void) | null;
  onconnectionstatechange: ((ev?: any) => void) | null;
  ontrack: ((ev: { streams?: readonly MediaStream[]; track?: MediaStreamTrack }) => void) | null;
  addTrack?(track: MediaStreamTrack, ...streams: MediaStream[]): PeerVoiceRtpSenderLike;
  addTransceiver?(
    trackOrKind: string | MediaStreamTrack,
    init?: RTCRtpTransceiverInit
  ): PeerVoiceRtpTransceiverLike;
  getTransceivers?(): PeerVoiceRtpTransceiverLike[];
  getStats?(): Promise<{ forEach(fn: (report: any) => void): void }>;
  createOffer(options?: RTCOfferOptions): Promise<RTCSessionDescriptionInit>;
  createAnswer(): Promise<RTCSessionDescriptionInit>;
  setLocalDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  addIceCandidate(candidate: RTCIceCandidateInit): Promise<void>;
  setConfiguration?(configuration: RTCConfiguration): void;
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
  isRemoteAudioPlaying?: () => boolean | null;
  primeAudioPlayback?: () => void;
  subscribeBlockList: (listener: () => void) => () => void;
  isUserBlocked: (userId: number) => boolean;
  endAiVoiceCall: () => Promise<void> | void;
  now?: () => number;
  disconnectGraceMs?: number;
  iceRestartDebounceMs?: number;
  maxIceRestarts?: number;
  handshakeTimeoutMs?: number;
  errorTtlMs?: number;
  soundCheckMs?: number;
  noSoundAfterMs?: number;
  quietAfterMs?: number;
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
  peerReconnecting: false,
  error: null,
  expiresAt: null,
  needsMicGesture: false,
  needsAudioGesture: false,
  mic: 'off',
  peerSilent: false,
  peerQuiet: false,
  micSilenced: false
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

function applySpeechContentHint(stream: MediaStream | null) {
  if (!stream) return;
  try {
    const tracks =
      typeof stream.getAudioTracks === 'function'
        ? stream.getAudioTracks()
        : typeof stream.getTracks === 'function'
          ? stream.getTracks()
          : [];
    for (const track of tracks) {
      if (track && 'contentHint' in track) {
        track.contentHint = 'speech';
      }
    }
  } catch {
    // ignore read-only contentHint errors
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

// One button turns on whatever is still off.
export function getPeerVoiceGestureLabel(snapshot: PeerVoiceSnapshot): string {
  if (snapshot.needsMicGesture && snapshot.needsAudioGesture)
    return 'Turn on sound';
  return snapshot.needsMicGesture ? 'Start mic' : 'Hear audio';
}

function describeMicAlert(
  snapshot: PeerVoiceSnapshot,
  peerName: string
): string | null {
  if (snapshot.mic === 'blocked') {
    return `${peerName} can't hear you. Your microphone is blocked: allow it in your browser's settings for this site, then tap ${getPeerVoiceGestureLabel(snapshot)}.`;
  }
  if (snapshot.mic === 'missing') {
    return `${peerName} can't hear you. No microphone was found on this device.`;
  }
  if (snapshot.mic === 'asking') {
    return `${peerName} can't hear you yet. Allow the microphone when your browser asks.`;
  }
  if (snapshot.needsMicGesture) {
    return `${peerName} can't hear you yet. Tap ${getPeerVoiceGestureLabel(snapshot)}.`;
  }
  if (snapshot.micSilenced) {
    return `${peerName} can't hear you. Your device has silenced the microphone.`;
  }
  return null;
}

// What to tell a member whose connected call has a silent side, or null.
export function describePeerVoiceSoundAlert(
  snapshot: PeerVoiceSnapshot,
  peerName: string
): string | null {
  if (snapshot.status !== 'active' && snapshot.status !== 'connecting')
    return null;
  const micAlert = describeMicAlert(snapshot, peerName);
  if (snapshot.status === 'connecting') return micAlert;
  if (snapshot.needsAudioGesture) {
    const label = getPeerVoiceGestureLabel(snapshot);
    return micAlert
      ? `Your sound is off. Tap ${label} to hear ${peerName}. ${micAlert}`
      : `Your sound is off. Tap ${label} to hear ${peerName}.`;
  }
  if (micAlert) return micAlert;
  if (snapshot.peerSilent) {
    return `No sound is coming from ${peerName}. Their microphone may be off.`;
  }
  if (snapshot.peerQuiet) {
    return `You're connected, but ${peerName} hasn't made a sound yet. They may be muted.`;
  }
  return null;
}

const HEARD_LEVEL = 0.003;
const NO_SOUND_YET = {
  packetsSent: 0,
  packetsReceived: 0,
  heardVoice: null as boolean | null,
  sentVoice: null as boolean | null,
  longestSilenceMs: 0,
  notPlayingMs: 0,
  micEnded: false,
  connectMs: null as number | null,
  connectedMs: 0
};

function addLevel(before: boolean | null, level: unknown): boolean | null {
  if (typeof level !== 'number') return before;
  return before === true || level > HEARD_LEVEL;
}

function micStateForError(error: any): PeerVoiceMicState {
  const name = String(error?.name || '');
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'blocked';
  if (name === 'NotFoundError' || name === 'OverconstrainedError')
    return 'missing';
  return 'failed';
}

export function createPeerVoiceCallController(deps: PeerVoiceControllerDeps) {
  const nowFn = deps.now ?? Date.now;
  const quietAfterMs = deps.quietAfterMs ?? PEER_VOICE_QUIET_AFTER_MS;
  const noSoundAfterMs = deps.noSoundAfterMs ?? PEER_VOICE_NO_SOUND_AFTER_MS;
  let soundTotals = { ...NO_SOUND_YET };
  let pausedChecks = 0;
  let retryingPlayback = false;
  let soundCheckTimer: ReturnType<typeof setInterval> | null = null;
  let lastHealthReportAt = 0;
  const disconnectGraceMs =
    deps.disconnectGraceMs ?? PEER_VOICE_DISCONNECT_GRACE_MS;
  const iceRestartDebounceMs =
    deps.iceRestartDebounceMs ?? PEER_VOICE_ICE_RESTART_DEBOUNCE_MS;
  const maxIceRestarts = Math.max(
    0,
    deps.maxIceRestarts ?? PEER_VOICE_MAX_ICE_RESTARTS
  );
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
  let offerInFlight = false;
  let queuedReofferSdp: string | null = null;
  let pendingRemoteCandidates: RTCIceCandidateInit[] = [];
  let iceRestartAttempts = 0;
  let iceRestartInFlight = false;
  let iceRestartAwaitingAnswer = false;
  let reattachSeq = 0;
  let inviteExpiryTimer: ReturnType<typeof setTimeout> | null = null;
  let handshakeTimer: ReturnType<typeof setTimeout> | null = null;
  let disconnectGraceTimer: ReturnType<typeof setTimeout> | null = null;
  let iceRestartDebounceTimer: ReturnType<typeof setTimeout> | null = null;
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
    if (iceRestartDebounceTimer !== null) {
      clearTimeout(iceRestartDebounceTimer);
      iceRestartDebounceTimer = null;
    }
  }

  function isSocketOffline() {
    return deps.socket.connected === false;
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
    stopSoundCheck();
    const oldPc = pc;
    pc = null;
    audioSender = null;
    remoteDescriptionSet = false;
    pendingOfferSdp = null;
    offerInFlight = false;
    queuedReofferSdp = null;
    pendingRemoteCandidates = [];
    iceRestartAttempts = 0;
    iceRestartInFlight = false;
    iceRestartAwaitingAnswer = false;
    reattachSeq = 0;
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
    // The next call can report before its connection exists.
    soundTotals = { ...NO_SOUND_YET };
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

  function watchLocalTrack(stream: MediaStream, epoch: number) {
    const track = stream.getAudioTracks?.()[0] ?? stream.getTracks?.()[0];
    if (typeof track?.addEventListener !== 'function') return;
    // The device or browser took the microphone away mid-call (unplugged
    // headset, permission withdrawn): offer it again instead of going silent.
    track.addEventListener('ended', () => {
      if (disposed || epoch !== callEpoch || localStream !== stream) return;
      localStream = null;
      soundTotals.micEnded = true;
      updateSnapshot({ mic: 'ended', needsMicGesture: true });
      reportHealth();
    });
  }

  async function acquireLocalMicrophone(epoch: number): Promise<boolean> {
    if (localStream) {
      setStreamMuted(localStream, snapshot.muted);
      if (pc) {
        await attachLocalTrackToPeerConnection(pc, localStream);
        if (disposed || epoch !== callEpoch) return false;
      }
      if (localStream) updateSnapshot({ needsMicGesture: false, mic: 'on' });
      return true;
    }
    updateSnapshot({ mic: 'asking' });
    let stream: MediaStream | null = null;
    try {
      stream = await deps.getUserMedia();
      if (disposed || epoch !== callEpoch) {
        stopMediaStream(stream);
        return false;
      }
      if (localStream && localStream !== stream) {
        stopMediaStream(localStream);
      }
      localStream = stream;
      applySpeechContentHint(localStream);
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
      watchLocalTrack(stream, epoch);
      updateSnapshot({ needsMicGesture: false, mic: 'on' });
      reportHealth();
      return true;
    } catch (error) {
      if (disposed || epoch !== callEpoch) return false;
      // Two requests can be open at once (a double tap). When another one
      // already brought the microphone, refusing this one changes nothing.
      if (!stream && localStream) return true;
      if (isGestureOrPermissionError(error)) {
        updateSnapshot({
          needsMicGesture: true,
          mic: micStateForError(error)
        });
      } else {
        updateSnapshot({
          needsMicGesture: true,
          mic: micStateForError(error),
          error: 'Could not start microphone.'
        });
      }
      reportHealth();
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
      if ('contentHint' in audioTrack) {
        try {
          audioTrack.contentHint = 'speech';
        } catch {
          // ignore read-only contentHint
        }
      }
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
    // The callee answers on the audio line the offer brings. A line it adds
    // before the offer arrives is never matched to it, so a microphone turned
    // on later would send its sound nowhere (see adoptOfferedAudioLine).
    if (
      role === 'caller' &&
      !audioSender &&
      typeof targetPc.addTransceiver === 'function'
    ) {
      const transceiver = targetPc.addTransceiver('audio', {
        direction: 'sendrecv'
      });
      audioSender = transceiver?.sender ?? null;
    }
  }

  async function adoptOfferedAudioLine(targetPc: PeerVoicePeerConnectionLike) {
    if (audioSender) return;
    const line = targetPc
      .getTransceivers?.()
      .find((item) => item.receiver?.track?.kind === 'audio' && item.sender);
    if (!line?.sender) return;
    line.direction = 'sendrecv';
    audioSender = line.sender;
    if (localStream) await attachLocalTrackToPeerConnection(targetPc, localStream);
  }

  function stopSoundCheck() {
    if (soundCheckTimer !== null) clearInterval(soundCheckTimer);
    soundCheckTimer = null;
  }

  function reportHealth() {
    const callId = snapshot.callId;
    if (
      !callId ||
      (snapshot.status !== 'connecting' && snapshot.status !== 'active') ||
      isSocketOffline()
    ) {
      return;
    }
    const track = localStream?.getAudioTracks?.()[0];
    const health: PeerVoiceHealth = {
      mic: snapshot.mic,
      micSilencedByDevice: Boolean(track?.muted),
      muted: snapshot.muted,
      playing: deps.isRemoteAudioPlaying?.() ?? null,
      ...soundTotals
    };
    lastHealthReportAt = nowFn();
    try {
      deps.socket.emit('peer_voice_health', { callId, health });
    } catch {
      // a record of the call must never disturb the call
    }
  }

  function startSoundCheck(
    targetPc: PeerVoicePeerConnectionLike,
    epoch: number
  ) {
    if (soundCheckTimer !== null || typeof targetPc.getStats !== 'function')
      return;
    const connectedAt = nowFn();
    const checkMs = deps.soundCheckMs ?? PEER_VOICE_SOUND_CHECK_MS;
    let lastSoundAt = connectedAt;
    let lastCheckAt = connectedAt;
    let quietSince: number | null = null;
    let micSilencedChecks = 0;
    let checking = false;
    soundCheckTimer = setInterval(() => {
      if (checking) return;
      if (disposed || epoch !== callEpoch || pc !== targetPc) {
        stopSoundCheck();
        return;
      }
      checking = true;
      void targetPc.getStats!()
        .then((stats) => {
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          const before = soundTotals.packetsReceived;
          stats.forEach((report) => {
            if (report?.kind && report.kind !== 'audio') return;
            if (report?.type === 'inbound-rtp') {
              soundTotals.packetsReceived = Number(report.packetsReceived) || 0;
              soundTotals.heardVoice = addLevel(
                soundTotals.heardVoice,
                report.audioLevel
              );
            } else if (report?.type === 'outbound-rtp') {
              soundTotals.packetsSent = Number(report.packetsSent) || 0;
            } else if (report?.type === 'media-source') {
              soundTotals.sentVoice = addLevel(
                soundTotals.sentVoice,
                report.audioLevel
              );
            }
          });
          const now = nowFn();
          // Timers stop while a laptop sleeps: that time was not silence.
          const slept = now - lastCheckAt > checkMs * 5;
          const sinceLastCheck = slept ? 0 : now - lastCheckAt;
          lastCheckAt = now;
          const beforeMs = soundTotals.connectedMs;
          soundTotals.connectedMs = Math.max(0, now - connectedAt);
          const firstReportDue =
            beforeMs < PEER_VOICE_FIRST_HEALTH_REPORT_MS &&
            soundTotals.connectedMs >= PEER_VOICE_FIRST_HEALTH_REPORT_MS;
          // A dropped link has its own "Reconnecting" words.
          const linked =
            !snapshot.peerReconnecting &&
            (targetPc.iceConnectionState === 'connected' ||
              targetPc.iceConnectionState === 'completed');
          const arrived = soundTotals.packetsReceived > before;
          if (arrived || !linked || slept) lastSoundAt = now;
          soundTotals.longestSilenceMs = Math.max(
            soundTotals.longestSilenceMs,
            now - lastSoundAt
          );
          const peerSilent = now - lastSoundAt >= noSoundAfterMs;
          if (arrived && quietSince === null) quietSince = now;
          if (slept && quietSince !== null) quietSince = now;
          const peerQuiet =
            soundTotals.heardVoice === false &&
            quietSince !== null &&
            now - quietSince >= quietAfterMs;
          // Two checks in a row: a device can silence a mic for an instant.
          micSilencedChecks = localStream?.getAudioTracks?.()[0]?.muted
            ? micSilencedChecks + 1
            : 0;
          const micSilenced = micSilencedChecks >= 2;
          keepRemoteAudioPlaying(epoch, sinceLastCheck);
          if (
            peerSilent !== snapshot.peerSilent ||
            peerQuiet !== snapshot.peerQuiet ||
            micSilenced !== snapshot.micSilenced
          ) {
            updateSnapshot({ peerSilent, peerQuiet, micSilenced });
            reportHealth();
          } else if (
            firstReportDue ||
            now - lastHealthReportAt >= PEER_VOICE_HEALTH_REPORT_MS
          ) {
            reportHealth();
          }
        })
        .catch(() => {})
        .finally(() => {
          checking = false;
        });
    }, checkMs);
  }

  // A phone call or a change of speaker can pause the sound mid-call while it
  // keeps arriving. Start it again, and offer a button if the browser refuses.
  function keepRemoteAudioPlaying(epoch: number, sinceLastCheck: number) {
    const playing = deps.isRemoteAudioPlaying?.() ?? null;
    if (playing === null) return;
    if (playing) {
      const wasStopped = pausedChecks > 0;
      pausedChecks = 0;
      if (snapshot.needsAudioGesture) updateSnapshot({ needsAudioGesture: false });
      if (wasStopped) reportHealth();
      return;
    }
    pausedChecks += 1;
    soundTotals.notPlayingMs += sinceLastCheck;
    if (pausedChecks === 1) reportHealth();
    if (pausedChecks >= 2 && !snapshot.needsAudioGesture)
      updateSnapshot({ needsAudioGesture: true });
    if (retryingPlayback || !deps.retryRemoteAudioPlay) return;
    retryingPlayback = true;
    void Promise.resolve(deps.retryRemoteAudioPlay())
      .then((started) => {
        if (disposed || epoch !== callEpoch || !started) return;
        if (snapshot.needsAudioGesture)
          updateSnapshot({ needsAudioGesture: false });
      })
      .catch(() => {})
      .finally(() => {
        retryingPlayback = false;
      });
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

  function applyRelayConfigurationToPc(
    targetPc: PeerVoicePeerConnectionLike,
    relayIceServers: RelayIceServerConfig[]
  ) {
    if (typeof targetPc.setConfiguration !== 'function') return;
    try {
      targetPc.setConfiguration({
        iceServers: relayIceServers,
        iceTransportPolicy: 'relay',
        iceCandidatePoolSize: 2
      });
    } catch {
      try {
        targetPc.setConfiguration({
          iceServers: relayIceServers,
          iceTransportPolicy: 'relay'
        });
      } catch {
        // Keep existing relay-only PC configuration if browser rejects update
      }
    }
  }

  function armDisconnectGraceTimer(
    targetPc: PeerVoicePeerConnectionLike,
    callId: string,
    epoch: number
  ) {
    if (disconnectGraceTimer !== null) return;
    disconnectGraceTimer = setTimeout(() => {
      disconnectGraceTimer = null;
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      const curIce = targetPc.iceConnectionState;
      const curConn = targetPc.connectionState;
      if (
        curIce === 'disconnected' ||
        curIce === 'failed' ||
        curIce === 'closed' ||
        curConn === 'disconnected' ||
        curConn === 'failed' ||
        curConn === 'closed'
      ) {
        const failed = curIce === 'failed' || curConn === 'failed';
        sendByeAndReset(
          callId,
          failed ? 'ice_failed' : 'ice_disconnected_timeout',
          failed ? 'Voice connection dropped.' : 'Voice connection lost.'
        );
      }
    }, disconnectGraceMs);
  }

  type SignalAckOutcome =
    | { ok: true }
    | { ok: false; stale: true }
    | { ok: false; fatal: true; code: string }
    | { ok: false; transient: true; code: string }
    | { ok: false; code: string };

  async function emitPeerVoiceSignalWithAck(
    callId: string,
    type: 'offer' | 'answer',
    payload: Record<string, any>,
    epoch: number,
    targetPc: PeerVoicePeerConnectionLike
  ): Promise<SignalAckOutcome> {
    const ack = await emitSocketWithAck<{
      ok?: boolean;
      code?: string;
      error?: string;
    }>('peer_voice_signal', {
      callId,
      type,
      payload
    });
    if (
      disposed ||
      epoch !== callEpoch ||
      pc !== targetPc ||
      snapshot.callId !== callId
    ) {
      return { ok: false, stale: true };
    }
    if (ack && ack.ok === false) {
      const code = typeof ack.code === 'string' ? ack.code.trim() : '';
      if (code === 'voice_not_found') {
        resetToIdle('Voice call ended.');
        return { ok: false, fatal: true, code };
      }
      if (code === 'voice_offline' || code === 'peer_reconnecting') {
        return { ok: false, transient: true, code };
      }
      return { ok: false, code: code || 'signal_rejected' };
    }
    return { ok: true };
  }

  function scheduleIceRestartAttempt(
    targetPc: PeerVoicePeerConnectionLike,
    callId: string,
    epoch: number,
    delayMs: number
  ) {
    if (
      role !== 'caller' ||
      iceRestartAttempts >= maxIceRestarts ||
      iceRestartInFlight ||
      iceRestartAwaitingAnswer ||
      iceRestartDebounceTimer !== null
    ) {
      return;
    }
    iceRestartDebounceTimer = setTimeout(() => {
      iceRestartDebounceTimer = null;
      if (
        disposed ||
        epoch !== callEpoch ||
        pc !== targetPc ||
        iceRestartAwaitingAnswer
      ) {
        return;
      }
      const curIce = targetPc.iceConnectionState;
      const curConn = targetPc.connectionState;
      if (
        curIce === 'disconnected' ||
        curIce === 'failed' ||
        curConn === 'disconnected' ||
        curConn === 'failed'
      ) {
        void attemptIceRestart(callId, epoch);
      }
    }, delayMs);
  }

  async function attemptIceRestart(
    callId: string,
    epoch: number
  ): Promise<boolean> {
    if (
      disposed ||
      epoch !== callEpoch ||
      snapshot.callId !== callId ||
      role !== 'caller' ||
      !pc
    ) {
      return false;
    }
    // Do not burn ICE restart budget while socket is offline; wait for
    // socket `connect` + `peer_voice_reattach` recovery.
    if (isSocketOffline()) {
      return false;
    }
    if (
      iceRestartInFlight ||
      iceRestartAwaitingAnswer ||
      iceRestartAttempts >= maxIceRestarts
    ) {
      return false;
    }
    if (iceRestartDebounceTimer !== null) {
      clearTimeout(iceRestartDebounceTimer);
      iceRestartDebounceTimer = null;
    }

    const targetPc = pc;
    iceRestartAwaitingAnswer = false;
    iceRestartAttempts += 1;
    iceRestartInFlight = true;
    let succeeded = false;
    let transientFailure = false;

    try {
      const rawIce = await deps.fetchIceServers();
      if (disposed || epoch !== callEpoch || pc !== targetPc) return false;
      const relayIceServers = filterRelayOnlyIceServers(rawIce?.iceServers);
      if (!rawIce?.relayAvailable || relayIceServers.length === 0) {
        throw createVoiceError(
          'Voice relay is unavailable right now.',
          'relay_unavailable'
        );
      }

      applyRelayConfigurationToPc(targetPc, relayIceServers);
      const offer = await targetPc.createOffer({ iceRestart: true });
      if (disposed || epoch !== callEpoch || pc !== targetPc) return false;
      await targetPc.setLocalDescription(offer);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return false;
      // Mark awaiting-answer BEFORE emitting offer so a fast callee answer
      // arriving before the offer ACK resolves cannot be overwritten to true.
      iceRestartAwaitingAnswer = true;
      const sanitizedOfferSdp = tuneVoiceOpusSdp(
        stripNonRelaySdpCandidates(String(offer?.sdp || ''))
      );
      const signalRes = await emitPeerVoiceSignalWithAck(
        callId,
        'offer',
        {
          type: 'offer',
          sdp: sanitizedOfferSdp
        },
        epoch,
        targetPc
      );
      if (!signalRes.ok) {
        if ('stale' in signalRes || 'fatal' in signalRes) {
          return false;
        }
        iceRestartAwaitingAnswer = false;
        if ('transient' in signalRes) {
          transientFailure = true;
          iceRestartAttempts = Math.max(0, iceRestartAttempts - 1);
          return false;
        }
        throw createVoiceError('Voice signal rejected.', signalRes.code);
      }
      succeeded = true;
      return true;
    } catch (error: any) {
      if (disposed || epoch !== callEpoch || pc !== targetPc) return false;
      iceRestartAwaitingAnswer = false;
      const code = String(error?.code || '');
      if (
        code === 'voice_offline' ||
        code === 'peer_reconnecting' ||
        isSocketOffline()
      ) {
        transientFailure = true;
        iceRestartAttempts = Math.max(0, iceRestartAttempts - 1);
        return false;
      }
      const curIce = targetPc.iceConnectionState;
      const curConn = targetPc.connectionState;
      const failed = curIce === 'failed' || curConn === 'failed';
      if (failed && iceRestartAttempts >= maxIceRestarts) {
        sendByeAndReset(callId, 'ice_failed', 'Voice connection dropped.');
      }
      return false;
    } finally {
      if (epoch === callEpoch && pc === targetPc) {
        iceRestartInFlight = false;
        if (!iceRestartAwaitingAnswer && remoteDescriptionSet) {
          void flushPendingRemoteCandidates(targetPc, epoch);
        }
      }
      if (
        !disposed &&
        epoch === callEpoch &&
        pc === targetPc &&
        snapshot.callId === callId &&
        !isSocketOffline() &&
        !transientFailure &&
        !iceRestartAwaitingAnswer &&
        (!succeeded ||
          !targetPc.signalingState ||
          targetPc.signalingState === 'stable') &&
        iceRestartAttempts < maxIceRestarts
      ) {
        const curIce = targetPc.iceConnectionState;
        const curConn = targetPc.connectionState;
        if (
          curIce === 'disconnected' ||
          curIce === 'failed' ||
          curConn === 'disconnected' ||
          curConn === 'failed'
        ) {
          scheduleIceRestartAttempt(
            targetPc,
            callId,
            epoch,
            succeeded ? iceRestartDebounceMs * 2 : iceRestartDebounceMs
          );
        }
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
    if (offerInFlight) {
      queuedReofferSdp = rawSdp;
      return;
    }
    offerInFlight = true;
    const isRenegotiation = remoteDescriptionSet;
    const sanitizedRemoteSdp = stripNonRelaySdpCandidates(rawSdp);
    try {
      if (isRenegotiation && typeof targetPc.setConfiguration === 'function') {
        try {
          const freshIce = await deps.fetchIceServers();
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          const freshRelay = filterRelayOnlyIceServers(freshIce?.iceServers);
          if (freshIce?.relayAvailable && freshRelay.length > 0) {
            applyRelayConfigurationToPc(targetPc, freshRelay);
          }
        } catch {
          // Proceed with existing relay config if refresh fails mid-call
        }
      }
      await targetPc.setRemoteDescription({
        type: 'offer',
        sdp: sanitizedRemoteSdp
      });
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      remoteDescriptionSet = true;
      await adoptOfferedAudioLine(targetPc);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      await flushPendingRemoteCandidates(targetPc, epoch);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      const answer = await targetPc.createAnswer();
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      await targetPc.setLocalDescription(answer);
      if (disposed || epoch !== callEpoch || pc !== targetPc) return;
      const sanitizedAnswerSdp = tuneVoiceOpusSdp(
        stripNonRelaySdpCandidates(String(answer?.sdp || ''))
      );
      const signalRes = await emitPeerVoiceSignalWithAck(
        callId,
        'answer',
        {
          type: 'answer',
          sdp: sanitizedAnswerSdp
        },
        epoch,
        targetPc
      );
      if (!signalRes.ok) {
        if ('stale' in signalRes || 'fatal' in signalRes) {
          return;
        }
        if (
          'transient' in signalRes &&
          isRenegotiation &&
          (snapshot.status === 'active' || snapshot.status === 'connecting')
        ) {
          return;
        }
        throw createVoiceError('Voice answer rejected.', signalRes.code);
      }
    } catch (error: any) {
      if (epoch === callEpoch && snapshot.callId === callId && pc === targetPc) {
        const transientSocketBlip =
          isRenegotiation &&
          (snapshot.status === 'active' || snapshot.status === 'connecting') &&
          (error?.code === 'voice_offline' ||
            error?.code === 'voice_timeout' ||
            error?.code === 'peer_reconnecting');
        if (!transientSocketBlip) {
          sendByeAndReset(
            callId,
            'answer_failed',
            'Could not connect voice call.'
          );
        }
      }
    } finally {
      if (epoch === callEpoch && pc === targetPc) {
        offerInFlight = false;
      }
      if (
        queuedReofferSdp &&
        !disposed &&
        epoch === callEpoch &&
        snapshot.callId === callId &&
        pc === targetPc
      ) {
        const nextSdp = queuedReofferSdp;
        queuedReofferSdp = null;
        void handleIncomingOffer(callId, nextSdp, epoch);
      } else if (
        !disposed &&
        epoch === callEpoch &&
        snapshot.callId === callId &&
        pc === targetPc &&
        remoteDescriptionSet
      ) {
        void flushPendingRemoteCandidates(targetPc, epoch);
      }
    }
  }

  function sendByeAndReset(
    callId: string,
    reason: string,
    errorMessage: string | null = null
  ) {
    reportHealth();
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
    soundTotals = { ...NO_SOUND_YET };
    pausedChecks = 0;
    retryingPlayback = false;
    const setupStartedAt = nowFn();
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

      // 1. Closed is always terminal.
      if (iceState === 'closed' || connState === 'closed') {
        sendByeAndReset(callId, 'ice_closed', null);
        return;
      }

      // 2. ICE/DTLS failed: arm 15s grace window and attempt up to 2 relay-only
      //    ICE restarts (caller) before giving up.
      if (iceState === 'failed' || connState === 'failed') {
        armDisconnectGraceTimer(nextPc, callId, epoch);
        // Never treat a lagging connectionState === 'failed' as fatal while
        // ICE is actively checking or already connected/completed; let
        // checking finish or the 15s grace timer govern terminal teardown.
        const iceRecovering =
          iceState === 'checking' ||
          iceState === 'connected' ||
          iceState === 'completed';
        if (iceState !== 'failed' && iceRecovering) {
          return;
        }
        if (role === 'caller') {
          // Dual iceconnectionstatechange + connectionstatechange events must
          // never double-burn retries or abort an in-flight/unanswered restart.
          if (
            iceRestartInFlight ||
            iceRestartAwaitingAnswer ||
            iceRestartDebounceTimer !== null
          ) {
            return;
          }
          if (iceRestartAttempts < maxIceRestarts) {
            void attemptIceRestart(callId, epoch);
            return;
          }
          sendByeAndReset(callId, 'ice_failed', 'Voice connection dropped.');
          return;
        }
        // Callee: hold open through the grace window so caller's ICE restart
        // re-offer can recover the link seamlessly.
        return;
      }

      // 3. Transient disconnected -> 15s grace window + 2s debounce before
      //    automatic relay-only ICE restart so sub-second blips recover on
      //    their own.
      if (iceState === 'disconnected' || connState === 'disconnected') {
        armDisconnectGraceTimer(nextPc, callId, epoch);
        if (!iceRestartAwaitingAnswer) {
          scheduleIceRestartAttempt(nextPc, callId, epoch, iceRestartDebounceMs);
        }
        return;
      }

      // 4. Connected / completed -> clear timers, reset ICE restart counter,
      //    and transition to active. Guard against lagging connState='connected'
      //    while ICE is still 'checking' or 'new'.
      if (
        iceState === 'connected' ||
        iceState === 'completed' ||
        (connState === 'connected' &&
          iceState !== 'checking' &&
          iceState !== 'new')
      ) {
        if (disconnectGraceTimer !== null) {
          clearTimeout(disconnectGraceTimer);
          disconnectGraceTimer = null;
        }
        if (iceRestartDebounceTimer !== null) {
          clearTimeout(iceRestartDebounceTimer);
          iceRestartDebounceTimer = null;
        }
        if (handshakeTimer !== null) {
          clearTimeout(handshakeTimer);
          handshakeTimer = null;
        }
        iceRestartAttempts = 0;
        iceRestartAwaitingAnswer = false;
        if (snapshot.status === 'connecting' || snapshot.peerReconnecting) {
          updateSnapshot({ status: 'active', peerReconnecting: false });
        }
        if (soundTotals.connectMs === null) {
          soundTotals.connectMs = Math.max(0, nowFn() - setupStartedAt);
          reportHealth();
        }
        startSoundCheck(nextPc, epoch);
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
        const sanitizedOfferSdp = tuneVoiceOpusSdp(
          stripNonRelaySdpCandidates(String(offer?.sdp || ''))
        );
        const signalRes = await emitPeerVoiceSignalWithAck(
          callId,
          'offer',
          {
            type: 'offer',
            sdp: sanitizedOfferSdp
          },
          epoch,
          nextPc
        );
        if (!signalRes.ok) {
          if ('stale' in signalRes || 'fatal' in signalRes) {
            return;
          }
          throw createVoiceError('Could not start voice call.', signalRes.code);
        }
      } catch {
        if (epoch === callEpoch && snapshot.callId === callId && pc === nextPc) {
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
      // Ignore late/overlapping answers when no local offer is pending.
      if (
        targetPc.signalingState &&
        targetPc.signalingState !== 'have-local-offer'
      ) {
        return;
      }
      const isRenegotiationAnswer =
        remoteDescriptionSet || snapshot.status === 'active';
      const sanitizedRemoteSdp = stripNonRelaySdpCandidates(sdp);
      void targetPc
        .setRemoteDescription({ type: 'answer', sdp: sanitizedRemoteSdp })
        .then(async () => {
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          iceRestartAwaitingAnswer = false;
          remoteDescriptionSet = true;
          await flushPendingRemoteCandidates(targetPc, epoch);
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          // If an ICE restart answer resolved (signalingState stable) while ICE
          // is still disconnected/failed, schedule backoff retry #2 cleanly.
          if (
            iceRestartAttempts > 0 &&
            iceRestartAttempts < maxIceRestarts &&
            !isSocketOffline()
          ) {
            const curIce = targetPc.iceConnectionState;
            const curConn = targetPc.connectionState;
            if (
              curIce === 'disconnected' ||
              curIce === 'failed' ||
              curConn === 'disconnected' ||
              curConn === 'failed'
            ) {
              scheduleIceRestartAttempt(
                targetPc,
                callId,
                epoch,
                iceRestartDebounceMs * 2
              );
            }
          }
        })
        .catch(() => {
          if (disposed || epoch !== callEpoch || pc !== targetPc) return;
          iceRestartAwaitingAnswer = false;
          // Do not tear down an active call on a stale/colliding renegotiation
          // answer; let backoff retry or the 15s grace timer own recovery.
          if (isRenegotiationAnswer) {
            return;
          }
          if (snapshot.callId === callId) {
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
        sdpMLineIndex: signalPayload?.sdpMLineIndex ?? null,
        ...(typeof signalPayload?.usernameFragment === 'string'
          ? { usernameFragment: signalPayload.usernameFragment }
          : {})
      };
      if (
        !pc ||
        !remoteDescriptionSet ||
        offerInFlight ||
        iceRestartInFlight ||
        iceRestartAwaitingAnswer
      ) {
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

  function handleSocketPeerReconnecting(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    if (
      !callId ||
      callId !== snapshot.callId ||
      (snapshot.status !== 'active' && snapshot.status !== 'connecting')
    ) {
      return;
    }
    if (!snapshot.peerReconnecting) {
      updateSnapshot({ peerReconnecting: true });
    }
  }

  function handleSocketPeerReconnected(payload: any) {
    if (disposed) return;
    const callId =
      typeof payload?.callId === 'string' ? payload.callId.trim() : '';
    if (!callId || callId !== snapshot.callId) return;
    if (snapshot.peerReconnecting) {
      updateSnapshot({ peerReconnecting: false });
    }
    if (pc && role === 'caller') {
      const iceState = pc.iceConnectionState;
      const connState = pc.connectionState;
      if (
        iceState === 'disconnected' ||
        iceState === 'failed' ||
        connState === 'disconnected' ||
        connState === 'failed'
      ) {
        void attemptIceRestart(callId, callEpoch);
      }
    }
  }

  function handleSocketReconnect() {
    if (disposed) return;
    if (
      (snapshot.status !== 'active' && snapshot.status !== 'connecting') ||
      !snapshot.callId
    ) {
      return;
    }
    const callId = snapshot.callId;
    const epoch = callEpoch;
    reattachSeq += 1;
    const seq = reattachSeq;
    void emitSocketWithAck<{ ok?: boolean; code?: string }>(
      'peer_voice_reattach',
      { callId }
    )
      .then((ack) => {
        if (
          disposed ||
          seq !== reattachSeq ||
          epoch !== callEpoch ||
          snapshot.callId !== callId
        ) {
          return;
        }
        if (
          ack &&
          ack.ok === false &&
          (ack.code === 'voice_not_found' || ack.code === 'voice_unavailable')
        ) {
          resetToIdle(
            ack.code === 'voice_unavailable'
              ? 'Voice chat unavailable.'
              : 'Voice call ended.'
          );
          return;
        }
        if (ack?.ok === true && pc && role === 'caller') {
          const iceState = pc.iceConnectionState;
          const connState = pc.connectionState;
          if (
            iceState === 'disconnected' ||
            iceState === 'failed' ||
            connState === 'disconnected' ||
            connState === 'failed'
          ) {
            void attemptIceRestart(callId, epoch);
          }
        }
      })
      .catch(() => {
        // Transient reattach error: let existing ICE/grace timers govern recovery
      });
  }

  function handleBlockListChange() {
    if (disposed || snapshot.status === 'idle') return;
    const peerId = snapshot.peer?.userId || snapshot.incoming?.from.userId || 0;
    if (!peerId || !deps.isUserBlocked(peerId)) return;
    hangup('blocked');
  }

  deps.socket.on('connect', handleSocketReconnect);
  deps.socket.on('peer_voice_incoming', handleSocketIncoming);
  deps.socket.on('peer_voice_response', handleSocketResponse);
  deps.socket.on('peer_voice_signal', handleSocketSignal);
  deps.socket.on('peer_voice_ended', handleSocketEnded);
  deps.socket.on('peer_voice_peer_reconnecting', handleSocketPeerReconnecting);
  deps.socket.on('peer_voice_peer_reconnected', handleSocketPeerReconnected);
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

    // Connect while the browser is still asking for the microphone: waiting for
    // that answer let the caller give up. The microphone joins when it starts.
    void micPromise;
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

    // Both start inside the tap itself: iPhones refuse sound that is started
    // after waiting for the microphone.
    const playback =
      snapshot.needsAudioGesture && deps.retryRemoteAudioPlay
        ? deps.retryRemoteAudioPlay().catch(() => false)
        : null;
    const microphone =
      !localStream || snapshot.needsMicGesture
        ? acquireLocalMicrophone(epoch)
        : null;

    if (playback) {
      const playing = await playback;
      if (disposed || epoch !== callEpoch) return false;
      if (playing) updateSnapshot({ needsAudioGesture: false });
      ok = playing;
    }
    if (microphone) {
      const gotMic = await microphone;
      if (disposed || epoch !== callEpoch) return false;
      ok = ok && gotMic;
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
    deps.socket.off('connect', handleSocketReconnect);
    deps.socket.off('peer_voice_incoming', handleSocketIncoming);
    deps.socket.off('peer_voice_response', handleSocketResponse);
    deps.socket.off('peer_voice_signal', handleSocketSignal);
    deps.socket.off('peer_voice_ended', handleSocketEnded);
    deps.socket.off('peer_voice_peer_reconnecting', handleSocketPeerReconnecting);
    deps.socket.off('peer_voice_peer_reconnected', handleSocketPeerReconnected);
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
