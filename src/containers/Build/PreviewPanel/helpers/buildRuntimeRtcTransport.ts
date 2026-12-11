export type BuildRuntimeNetcodeTransport = 'udp-relay' | 'websocket';
export type BuildRuntimeRtcSendDatagramStatus =
  | 'sent'
  | 'too-large'
  | 'not-open';

export interface RelayIceServerConfig {
  urls: string[];
  username: string;
  credential: string;
}

export interface BuildRuntimeRtcIceServersResult {
  relayAvailable: boolean;
  iceServers: RelayIceServerConfig[];
  transport: BuildRuntimeNetcodeTransport;
  iceTransportPolicy?: 'relay';
  ttlSeconds?: number;
  expiresAt?: number;
  fallbackReason?: string;
}

export type BuildRuntimeRtcSignalType =
  | 'rtcOffer'
  | 'rtcAnswer'
  | 'rtcIceCandidate'
  | 'rtcBye';

export interface BuildRuntimeRtcIncomingSignal {
  fromSessionId: string;
  targetSessionId: string;
  signalType: BuildRuntimeRtcSignalType;
  payload: Record<string, any>;
}

export const BUILD_RUNTIME_RTC_DATA_CHANNEL_LABEL = 'twinkle-netcode';
export const BUILD_RUNTIME_RTC_DATA_CHANNEL_INIT: RTCDataChannelInit = {
  ordered: false,
  maxRetransmits: 0
};
export const BUILD_RUNTIME_RTC_HANDSHAKE_TIMEOUT_MS = 8_000;
export const BUILD_RUNTIME_RTC_DISCONNECT_GRACE_MS = 3_500;
export const BUILD_RUNTIME_RTC_MAX_DATAGRAM_BYTES = 4_096;
export const BUILD_RUNTIME_RTC_MAX_PEERS = 16;
export const BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES = 32;
const PRE_ENTRY_CANDIDATE_TTL_MS = 15_000;
// Hard cap on a pre-entry queue's life from creation: only an opted-in /
// offering peer that is still appending candidates may refresh it, and never
// past this.
const PRE_ENTRY_CANDIDATE_MAX_LIFETIME_MS = 30_000;
// Unsolicited peers (no opt-in, no offer) may hold at most this many of the
// BUILD_RUNTIME_RTC_MAX_PEERS pre-entry queue slots, so strangers can never
// starve opted-in peers.
const MAX_UNSOLICITED_PRE_ENTRY_QUEUES = 4;
const PENDING_OFFER_TTL_MS = 10_000;
const MAX_PENDING_OFFERS_PER_SESSION = 4;

// RFC 5245 / 8839 candidate line prefix:
// candidate:<foundation> <component-id> <transport> <priority> <connection-address> <port> typ relay ...
const RFC5245_RELAY_CANDIDATE_PATTERN =
  /^candidate:\S+\s+\d+\s+(?:udp|tcp)\s+\d+\s+(\S+)\s+\d+\s+typ\s+relay(?:\s|$)/i;
const FORBIDDEN_CANDIDATE_TYPE_PATTERN = /\btyp\s+(?:host|srflx|prflx)\b/i;
const RADDR_PATTERN = /\braddr\s+\S+/gi;
const RPORT_PATTERN = /\brport\s+\d+/gi;
const SDP_CANDIDATE_LINE_PREFIX = /^a=candidate:/i;
const SDP_REMOTE_CANDIDATES_LINE_PREFIX = /^a=remote-candidates:/i;

/**
 * Hard privacy invariant: only RFC 5245 `typ relay` ICE candidates are
 * permitted. Host, srflx, and prflx candidates are strictly rejected so a
 * child's home or school IP address is never exposed to peers.
 */
export function isRelayOnlyIceCandidate(candidateLine: unknown): boolean {
  if (typeof candidateLine !== 'string') return false;
  const trimmed = candidateLine.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  if (/[\r\n]/.test(trimmed)) return false;
  if (FORBIDDEN_CANDIDATE_TYPE_PATTERN.test(trimmed)) return false;
  return RFC5245_RELAY_CANDIDATE_PATTERN.test(trimmed);
}

/**
 * Scrubs all diagnostic `raddr`/`rport` fields from a relay candidate line
 * while preserving IPv6 (`::`) vs IPv4 (`0.0.0.0`) address family per RFC 8839.
 */
export function sanitizeRelayIceCandidateLine(candidateLine: string): string {
  const trimmed = candidateLine.trim();
  const match = RFC5245_RELAY_CANDIDATE_PATTERN.exec(trimmed);
  const candidateAddr = match?.[1] || '';
  const zeroAddr = candidateAddr.includes(':') ? '::' : '0.0.0.0';
  return trimmed
    .replace(RADDR_PATTERN, `raddr ${zeroAddr}`)
    .replace(RPORT_PATTERN, 'rport 0');
}

/**
 * Defense-in-depth SDP filter: drops any embedded `a=candidate:` line that is
 * not `typ relay`, removes `a=remote-candidates:` lines, and scrubs
 * `raddr`/`rport` on kept relay lines.
 */
export function stripNonRelaySdpCandidates(rawSdp: string): string {
  const normalized = String(rawSdp || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
  const lines = normalized.split('\n');
  const kept: string[] = [];
  for (const line of lines) {
    if (SDP_REMOTE_CANDIDATES_LINE_PREFIX.test(line)) continue;
    if (SDP_CANDIDATE_LINE_PREFIX.test(line)) {
      const body = line.slice('a='.length);
      if (!isRelayOnlyIceCandidate(body)) continue;
      kept.push(`a=${sanitizeRelayIceCandidateLine(body)}`);
      continue;
    }
    kept.push(line);
  }
  return kept.join('\r\n');
}

/**
 * Strips any `stun:` URLs and retains strictly `turn:` / `turns:` relay servers.
 */
export function filterRelayOnlyIceServers(
  rawServers: unknown
): RelayIceServerConfig[] {
  if (!Array.isArray(rawServers)) return [];
  const filtered: RelayIceServerConfig[] = [];
  for (const entry of rawServers) {
    if (!entry || typeof entry !== 'object') continue;
    const username =
      typeof (entry as any).username === 'string'
        ? (entry as any).username.trim()
        : '';
    const credential =
      typeof (entry as any).credential === 'string'
        ? (entry as any).credential.trim()
        : '';
    if (!username || !credential) continue;
    const rawUrls = Array.isArray((entry as any).urls)
      ? (entry as any).urls
      : typeof (entry as any).urls === 'string'
        ? [(entry as any).urls]
        : [];
    const relayUrls = rawUrls
      .map((url: unknown) => (typeof url === 'string' ? url.trim() : ''))
      .filter((url: string) => /^turns?:/i.test(url) && !/[\r\n\s]/.test(url));
    if (relayUrls.length === 0) continue;
    filtered.push({
      urls: Array.from(new Set(relayUrls)),
      username,
      credential
    });
  }
  return filtered;
}

export interface RtcDataChannelLike {
  label: string;
  readyState: string;
  binaryType?: string;
  onopen: ((ev?: any) => void) | null;
  onclose: ((ev?: any) => void) | null;
  onerror: ((ev?: any) => void) | null;
  onmessage: ((ev: { data: any }) => void) | null;
  send(data: string | ArrayBuffer | Uint8Array): void;
  close(): void;
}

export interface RtcPeerConnectionLike {
  iceConnectionState: string;
  connectionState?: string;
  signalingState?: string;
  remoteDescription?: any;
  onicecandidate: ((ev: { candidate: any }) => void) | null;
  oniceconnectionstatechange: ((ev?: any) => void) | null;
  onconnectionstatechange: ((ev?: any) => void) | null;
  ondatachannel: ((ev: { channel: RtcDataChannelLike }) => void) | null;
  createDataChannel(
    label: string,
    init?: RTCDataChannelInit
  ): RtcDataChannelLike;
  createOffer(): Promise<RTCSessionDescriptionInit>;
  createAnswer(): Promise<RTCSessionDescriptionInit>;
  setLocalDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  setRemoteDescription(desc: RTCSessionDescriptionInit): Promise<void>;
  addIceCandidate(candidate: RTCIceCandidateInit): Promise<void>;
  close(): void;
}

interface PeerEntry {
  key: string;
  sessionId: string;
  peerId: string;
  buildId: number;
  pc: RtcPeerConnectionLike | null;
  dc: RtcDataChannelLike | null;
  transport: BuildRuntimeNetcodeTransport;
  pendingRemoteCandidates: RTCIceCandidateInit[];
  remoteDescriptionSet: boolean;
  // True while flushPendingCandidates is adding queued candidates; live
  // arrivals queue behind it so ICE candidate order is preserved.
  drainingCandidates: boolean;
  handshakeTimer: ReturnType<typeof setTimeout> | null;
  disconnectGraceTimer: ReturnType<typeof setTimeout> | null;
  // Feature Health: this connection attempt's local id, and which of its
  // one-shot outcomes were reported (ICE connected, relay channel open, a
  // fallback to WebSocket).
  attemptId: number;
  iceConnected: boolean;
  relayReported: boolean;
  fallbackReported: boolean;
  closed: boolean;
}

// Feature Health: the closed set of local reasons an active connection
// attempt fell back to WebSocket. Never a peer-supplied string (a remote
// rtcBye reason is not trusted) and never an error message.
export const BUILD_RUNTIME_RTC_FALLBACK_REASONS = [
  'ice_timeout',
  'offer_failed',
  'answer_failed',
  'ice_failed',
  'relay_unavailable',
  'channel_error',
  'peer_timeout',
  'peer_limit'
] as const;
export type BuildRuntimeRtcFallbackReason =
  (typeof BUILD_RUNTIME_RTC_FALLBACK_REASONS)[number];

export type BuildRuntimeRtcLinkHealthEvent =
  | 'rtc_connected'
  | 'turn_relay_connected'
  | 'ws_fallback'
  | 'stall_detected'
  | 'session_recovered';

/**
 * Maps a LOCAL setup/transport failure to its fallback code, or null for a
 * normal teardown (clean bye, client disconnect, session closed, frame
 * retired, unmount, a peer's own reason...), which is never a fallback.
 */
export function rtcFallbackReasonCode(
  localReason: unknown
): BuildRuntimeRtcFallbackReason | null {
  switch (localReason) {
    case 'ice-handshake-timeout':
      return 'ice_timeout';
    case 'offer-failed':
      return 'offer_failed';
    case 'answer-failed':
      return 'answer_failed';
    case 'ice-failed':
    case 'conn-failed':
      return 'ice_failed';
    case 'ice-disconnected-timeout':
      return 'peer_timeout';
    case 'datachannel-error':
    case 'datachannel-send-error':
      return 'channel_error';
    case 'relay-unavailable':
    case 'ice-fetch-failed':
      return 'relay_unavailable';
    case 'peer-limit-or-rtc-unavailable':
      return 'peer_limit';
    default:
      return null;
  }
}

interface CachedIceEntry {
  result: BuildRuntimeRtcIceServersResult;
  expiresAt: number;
}

interface PreEntryCandidateQueue {
  candidates: RTCIceCandidateInit[];
  createdAt: number;
  expiresAt: number;
}

interface PendingOfferEntry {
  buildId: number;
  sdp: string;
  expiresAt: number;
}

export interface BuildRuntimeRtcTransportManagerOptions {
  fetchIceServers: (params: {
    buildId: number;
    sessionId: string;
  }) => Promise<BuildRuntimeRtcIceServersResult>;
  sendSignal: (params: {
    sessionId: string;
    targetSessionId: string;
    signalType: BuildRuntimeRtcSignalType;
    payload: Record<string, any>;
  }) => Promise<any>;
  onDatagram: (params: {
    sessionId: string;
    peerId: string;
    packet: any;
  }) => void;
  onTransportChange: (params: {
    sessionId: string;
    peerId: string;
    transport: BuildRuntimeNetcodeTransport;
    reason: string;
  }) => void;
  isViewerLoggedIn: () => boolean;
  // Discrete peer-link transitions for Feature Health (never per packet),
  // separate from onTransportChange (the SDK's notifications): ICE connected
  // the first time, the relay channel opened, an active attempt fell back to
  // WebSocket because of a local setup/transport failure (once per attempt,
  // with a closed reason code), a transient disconnect (grace armed), and a
  // recovery within the grace window. attemptId is local, never sent.
  onLinkHealth?: (params: {
    sessionId: string;
    peerId: string;
    attemptId: number;
    event: BuildRuntimeRtcLinkHealthEvent;
    reason?: BuildRuntimeRtcFallbackReason;
  }) => void;
  isHostVisible?: () => boolean;
  isSessionActive?: (sessionId: string) => boolean;
  createPeerConnection?: (config: RTCConfiguration) => RtcPeerConnectionLike;
  now?: () => number;
  handshakeTimeoutMs?: number;
  disconnectGraceMs?: number;
}

function defaultCreatePeerConnection(
  config: RTCConfiguration
): RtcPeerConnectionLike {
  if (typeof RTCPeerConnection !== 'function') {
    throw new Error('RTCPeerConnection is unavailable');
  }
  return new RTCPeerConnection(config) as unknown as RtcPeerConnectionLike;
}

export function createBuildRuntimeRtcTransportManager(
  options: BuildRuntimeRtcTransportManagerOptions
) {
  const peers = new Map<string, PeerEntry>();
  const optedInPeers = new Set<string>();
  const pendingOffers = new Map<string, PendingOfferEntry>();
  const preEntryCandidates = new Map<string, PreEntryCandidateQueue>();
  const sessionEpochs = new Map<string, number>();
  const peerEpochs = new Map<string, number>();
  const iceCacheBySession = new Map<string, CachedIceEntry>();
  const iceInFlightBySession = new Map<
    string,
    Promise<BuildRuntimeRtcIceServersResult>
  >();
  const createPeerConnection =
    options.createPeerConnection || defaultCreatePeerConnection;
  const nowFn = options.now || Date.now;
  const isHostVisible = options.isHostVisible || (() => true);
  const isSessionActive = options.isSessionActive || (() => true);
  const handshakeTimeoutMs =
    options.handshakeTimeoutMs ?? BUILD_RUNTIME_RTC_HANDSHAKE_TIMEOUT_MS;
  const disconnectGraceMs =
    options.disconnectGraceMs ?? BUILD_RUNTIME_RTC_DISCONNECT_GRACE_MS;
  let disposed = false;
  let attemptSeq = 0;

  function peerKey(sessionId: string, peerId: string) {
    return `${sessionId}::${peerId}`;
  }

  function getSessionEpoch(sessionId: string) {
    return sessionEpochs.get(sessionId) || 0;
  }

  function getPeerEpoch(key: string) {
    return peerEpochs.get(key) || 0;
  }

  function bumpSessionEpoch(sessionId: string) {
    const next = getSessionEpoch(sessionId) + 1;
    sessionEpochs.set(sessionId, next);
    return next;
  }

  function bumpPeerEpoch(key: string) {
    const next = getPeerEpoch(key) + 1;
    peerEpochs.set(key, next);
    return next;
  }

  function clearEntryTimers(entry: PeerEntry) {
    if (entry.handshakeTimer !== null) {
      clearTimeout(entry.handshakeTimer);
      entry.handshakeTimer = null;
    }
    if (entry.disconnectGraceTimer !== null) {
      clearTimeout(entry.disconnectGraceTimer);
      entry.disconnectGraceTimer = null;
    }
  }

  function isSolicitedKey(key: string) {
    return optedInPeers.has(key) || pendingOffers.has(key);
  }

  function pruneExpiredQueues(nowMs: number) {
    for (const [k, q] of preEntryCandidates) {
      if (q.expiresAt <= nowMs) preEntryCandidates.delete(k);
    }
    for (const [k, o] of pendingOffers) {
      if (o.expiresAt <= nowMs) pendingOffers.delete(k);
    }
  }

  function setEntryTransport(
    entry: PeerEntry,
    nextTransport: BuildRuntimeNetcodeTransport,
    reason: string
  ) {
    if (entry.transport === nextTransport) return;
    entry.transport = nextTransport;
    if (!disposed) {
      options.onTransportChange({
        sessionId: entry.sessionId,
        peerId: entry.peerId,
        transport: nextTransport,
        reason
      });
    }
  }

  function notifyLinkHealth(
    target: { sessionId: string; peerId: string; attemptId: number },
    event: BuildRuntimeRtcLinkHealthEvent,
    reason?: BuildRuntimeRtcFallbackReason
  ) {
    if (disposed || !options.onLinkHealth) return;
    try {
      options.onLinkHealth({
        sessionId: target.sessionId,
        peerId: target.peerId,
        attemptId: target.attemptId,
        event,
        ...(reason ? { reason } : {})
      });
    } catch {
      // telemetry never affects the transport
    }
  }

  // An active match/attempt fell back to WebSocket because of a LOCAL setup
  // or transport failure: once per connection attempt, whether or not the
  // transport value changed (a peer that never left websocket counts too).
  function reportFallback(
    target: { sessionId: string; peerId: string },
    localReason: string,
    entry?: PeerEntry
  ) {
    const code = rtcFallbackReasonCode(localReason);
    if (!code || disposed || !isSessionActive(target.sessionId)) return;
    if (entry) {
      if (entry.fallbackReported) return;
      entry.fallbackReported = true;
    }
    notifyLinkHealth(
      {
        sessionId: target.sessionId,
        peerId: target.peerId,
        attemptId: entry ? entry.attemptId : ++attemptSeq
      },
      'ws_fallback',
      code
    );
  }

  function markRelayOpen(entry: PeerEntry) {
    setEntryTransport(entry, 'udp-relay', 'datachannel-open');
    if (entry.relayReported) return;
    entry.relayReported = true;
    notifyLinkHealth(entry, 'turn_relay_connected');
  }

  function teardownPeerEntry(
    entry: PeerEntry,
    reason: string,
    {
      notifyPeer = false,
      notifyFallback = true,
      // Feature Health: only local failure paths set this; a remote rtcBye,
      // closePeer/closeSession and destroy never do.
      localFailure = false
    } = {}
  ) {
    if (entry.closed) return;
    if (localFailure) reportFallback(entry, reason, entry);
    entry.closed = true;
    clearEntryTimers(entry);
    const oldDc = entry.dc;
    const oldPc = entry.pc;
    entry.dc = null;
    entry.pc = null;
    entry.pendingRemoteCandidates = [];
    if (oldDc) {
      oldDc.onopen = null;
      oldDc.onclose = null;
      oldDc.onerror = null;
      oldDc.onmessage = null;
      try {
        oldDc.close();
      } catch {
        // ignore close errors
      }
    }
    if (oldPc) {
      oldPc.onicecandidate = null;
      oldPc.oniceconnectionstatechange = null;
      oldPc.onconnectionstatechange = null;
      oldPc.ondatachannel = null;
      try {
        oldPc.close();
      } catch {
        // ignore close errors
      }
    }
    peers.delete(entry.key);
    if (notifyFallback) {
      setEntryTransport(entry, 'websocket', reason);
    }
    if (notifyPeer && !disposed) {
      void options
        .sendSignal({
          sessionId: entry.sessionId,
          targetSessionId: entry.peerId,
          signalType: 'rtcBye',
          payload: { reason }
        })
        .catch(() => {});
    }
  }

  async function resolveIceServersForSession(
    buildId: number,
    sessionId: string
  ): Promise<BuildRuntimeRtcIceServersResult> {
    if (!options.isViewerLoggedIn()) {
      return {
        relayAvailable: false,
        iceServers: [],
        transport: 'websocket',
        iceTransportPolicy: 'relay',
        fallbackReason: 'guest-viewer'
      };
    }
    const startEpoch = getSessionEpoch(sessionId);
    const now = nowFn();
    const cached = iceCacheBySession.get(sessionId);
    if (cached && cached.expiresAt > now) {
      return cached.result;
    }
    const existing = iceInFlightBySession.get(sessionId);
    if (existing) return existing;

    const promise = Promise.resolve()
      .then(() => options.fetchIceServers({ buildId, sessionId }))
      .then((raw): BuildRuntimeRtcIceServersResult => {
        const relayServers = filterRelayOnlyIceServers(raw?.iceServers);
        if (!raw?.relayAvailable || relayServers.length === 0) {
          return {
            relayAvailable: false,
            iceServers: [],
            transport: 'websocket',
            iceTransportPolicy: 'relay',
            fallbackReason: raw?.fallbackReason || 'relay-unavailable'
          };
        }
        const normalized: BuildRuntimeRtcIceServersResult = {
          relayAvailable: true,
          iceServers: relayServers,
          transport: 'udp-relay',
          iceTransportPolicy: 'relay',
          ttlSeconds: raw.ttlSeconds,
          expiresAt: raw.expiresAt
        };
        // Never repopulate cache if session closed/reset while HTTP was in flight.
        if (
          !disposed &&
          getSessionEpoch(sessionId) === startEpoch &&
          isSessionActive(sessionId)
        ) {
          const cacheUntil = Math.min(
            now + 4 * 60 * 1000,
            raw.expiresAt ? raw.expiresAt - 60_000 : now + 4 * 60 * 1000
          );
          if (cacheUntil > now) {
            iceCacheBySession.set(sessionId, {
              result: normalized,
              expiresAt: cacheUntil
            });
          }
        }
        return normalized;
      })
      .catch((): BuildRuntimeRtcIceServersResult => ({
        relayAvailable: false,
        iceServers: [],
        transport: 'websocket',
        iceTransportPolicy: 'relay',
        fallbackReason: 'ice-fetch-failed'
      }))
      .finally(() => {
        iceInFlightBySession.delete(sessionId);
      });

    iceInFlightBySession.set(sessionId, promise);
    return promise;
  }

  function attachDataChannel(entry: PeerEntry, dc: RtcDataChannelLike) {
    if (entry.closed) {
      try {
        dc.close();
      } catch {
        // ignore
      }
      return;
    }
    entry.dc = dc;
    dc.onopen = () => {
      if (entry.closed || disposed) return;
      clearEntryTimers(entry);
      markRelayOpen(entry);
    };
    dc.onclose = () => {
      if (entry.closed) return;
      // Not a fallback signal: a channel also closes after a clean bye or
      // disconnect; real link loss surfaces as ICE failure/timeout.
      teardownPeerEntry(entry, 'datachannel-closed', { notifyPeer: true });
    };
    dc.onerror = () => {
      if (entry.closed) return;
      teardownPeerEntry(entry, 'datachannel-error', {
        notifyPeer: true,
        localFailure: true
      });
    };
    dc.onmessage = (ev) => {
      if (entry.closed || disposed) return;
      const raw = ev?.data;
      if (typeof raw !== 'string') return;
      if (raw.length > BUILD_RUNTIME_RTC_MAX_DATAGRAM_BYTES * 2) return;
      try {
        const packet = JSON.parse(raw);
        options.onDatagram({
          sessionId: entry.sessionId,
          peerId: entry.peerId,
          packet
        });
      } catch {
        // Drop malformed datagrams cleanly
      }
    };
    if (dc.readyState === 'open') {
      clearEntryTimers(entry);
      markRelayOpen(entry);
    }
  }

  function createConfiguredPeerEntry({
    buildId,
    sessionId,
    peerId,
    iceServers
  }: {
    buildId: number;
    sessionId: string;
    peerId: string;
    iceServers: RelayIceServerConfig[];
  }): PeerEntry | null {
    if (disposed) return null;
    if (peers.size >= BUILD_RUNTIME_RTC_MAX_PEERS) return null;
    const relayOnlyIceServers = filterRelayOnlyIceServers(iceServers);
    if (relayOnlyIceServers.length === 0) return null;

    // HARD PRIVACY INVARIANT: iceTransportPolicy MUST ALWAYS be 'relay' so
    // host / srflx candidates are never gathered or exposed.
    const pc = createPeerConnection({
      iceServers: relayOnlyIceServers,
      iceTransportPolicy: 'relay',
      iceCandidatePoolSize: 2
    });

    const key = peerKey(sessionId, peerId);
    const queuedPreEntry = preEntryCandidates.get(key);
    preEntryCandidates.delete(key);
    const initialCandidates =
      queuedPreEntry && queuedPreEntry.expiresAt > nowFn()
        ? queuedPreEntry.candidates.slice(
            0,
            BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES
          )
        : [];

    const entry: PeerEntry = {
      key,
      sessionId,
      peerId,
      buildId,
      pc,
      dc: null,
      transport: 'websocket',
      pendingRemoteCandidates: initialCandidates,
      remoteDescriptionSet: false,
      drainingCandidates: false,
      handshakeTimer: null,
      disconnectGraceTimer: null,
      attemptId: ++attemptSeq,
      iceConnected: false,
      relayReported: false,
      fallbackReported: false,
      closed: false
    };
    peers.set(key, entry);

    entry.handshakeTimer = setTimeout(() => {
      if (entry.closed) return;
      if (entry.dc?.readyState !== 'open') {
        teardownPeerEntry(entry, 'ice-handshake-timeout', {
          notifyPeer: true,
          localFailure: true
        });
      }
    }, handshakeTimeoutMs);

    pc.onicecandidate = (event) => {
      if (entry.closed || disposed) return;
      const candidateObj = event?.candidate;
      if (!candidateObj) return;
      const rawLine =
        typeof candidateObj.candidate === 'string'
          ? candidateObj.candidate
          : '';
      // Defense-in-depth on SEND: drop any non-relay candidate immediately!
      if (!isRelayOnlyIceCandidate(rawLine)) {
        return;
      }
      void options
        .sendSignal({
          sessionId,
          targetSessionId: peerId,
          signalType: 'rtcIceCandidate',
          payload: {
            candidate: sanitizeRelayIceCandidateLine(rawLine),
            sdpMid: candidateObj.sdpMid ?? null,
            sdpMLineIndex: candidateObj.sdpMLineIndex ?? null,
            ...(candidateObj.usernameFragment !== undefined
              ? { usernameFragment: candidateObj.usernameFragment }
              : {})
          }
        })
        .catch(() => {});
    };

    const handleConnectionStateChange = () => {
      if (entry.closed) return;
      const iceState = pc.iceConnectionState;
      const connState = pc.connectionState;
      // 1. Check terminal states FIRST so a healthy state on the other property
      //    never masks a DTLS/ICE failure or close.
      if (
        iceState === 'failed' ||
        iceState === 'closed' ||
        connState === 'failed' ||
        connState === 'closed'
      ) {
        teardownPeerEntry(
          entry,
          iceState === 'failed' || iceState === 'closed'
            ? `ice-${iceState}`
            : `conn-${connState}`,
          // 'closed' is our own close, not a failure (reportFallback maps
          // only *-failed).
          { notifyPeer: true, localFailure: true }
        );
        return;
      }
      // 2. Check transient 'disconnected' on either state next and arm the
      //    grace timer (mobile/Wi-Fi hiccups often recover within 1-3 s).
      if (iceState === 'disconnected' || connState === 'disconnected') {
        if (entry.disconnectGraceTimer === null) {
          notifyLinkHealth(entry, 'stall_detected');
          entry.disconnectGraceTimer = setTimeout(() => {
            entry.disconnectGraceTimer = null;
            if (entry.closed) return;
            const curIce = pc.iceConnectionState;
            const curConn = pc.connectionState;
            if (
              curIce === 'disconnected' ||
              curIce === 'failed' ||
              curIce === 'closed' ||
              curConn === 'disconnected' ||
              curConn === 'failed' ||
              curConn === 'closed'
            ) {
              teardownPeerEntry(entry, 'ice-disconnected-timeout', {
                notifyPeer: true,
                localFailure: true
              });
            }
          }, disconnectGraceMs);
        }
        return;
      }
      // 3. Only cancel the grace timer when NEITHER state is failed/closed/
      //    disconnected and at least one reports connected/completed.
      if (
        iceState === 'connected' ||
        iceState === 'completed' ||
        connState === 'connected'
      ) {
        if (entry.disconnectGraceTimer !== null) {
          clearTimeout(entry.disconnectGraceTimer);
          entry.disconnectGraceTimer = null;
          notifyLinkHealth(entry, 'session_recovered');
        }
        if (!entry.iceConnected) {
          entry.iceConnected = true;
          notifyLinkHealth(entry, 'rtc_connected');
        }
      }
    };
    pc.oniceconnectionstatechange = handleConnectionStateChange;
    pc.onconnectionstatechange = handleConnectionStateChange;

    pc.ondatachannel = (ev) => {
      if (entry.closed || !ev?.channel) return;
      attachDataChannel(entry, ev.channel);
    };

    return entry;
  }

  // Adds queued remote candidates strictly in arrival order. Candidates that
  // arrive while a drain is running are appended to the same queue and
  // picked up by the running drain, so they never overtake earlier ones.
  async function flushPendingCandidates(entry: PeerEntry) {
    if (
      entry.closed ||
      !entry.pc ||
      !entry.remoteDescriptionSet ||
      entry.drainingCandidates
    ) {
      return;
    }
    entry.drainingCandidates = true;
    try {
      while (entry.pendingRemoteCandidates.length > 0) {
        const pc = entry.pc;
        if (entry.closed || !pc) return;
        const candidate = entry.pendingRemoteCandidates.shift();
        if (!candidate) continue;
        try {
          await pc.addIceCandidate(candidate);
        } catch {
          // Ignore stale ICE candidates
        }
      }
    } finally {
      entry.drainingCandidates = false;
    }
  }

  async function answerValidatedOffer({
    buildId,
    sessionId,
    peerId,
    sanitizedRemoteSdp
  }: {
    buildId: number;
    sessionId: string;
    peerId: string;
    sanitizedRemoteSdp: string;
  }) {
    const key = peerKey(sessionId, peerId);
    const sEpoch = getSessionEpoch(sessionId);
    const pEpoch = getPeerEpoch(key);

    const iceResult = await resolveIceServersForSession(buildId, sessionId);
    if (
      disposed ||
      getSessionEpoch(sessionId) !== sEpoch ||
      getPeerEpoch(key) !== pEpoch ||
      !optedInPeers.has(key) ||
      !isSessionActive(sessionId)
    ) {
      return;
    }
    if (!iceResult.relayAvailable || iceResult.iceServers.length === 0) {
      // Whatever the server's own reason, the code is the closed local one
      // (a guest viewer never had a relay to fall back from).
      if (iceResult.fallbackReason !== 'guest-viewer') {
        reportFallback({ sessionId, peerId }, 'relay-unavailable');
      }
      void options
        .sendSignal({
          sessionId,
          targetSessionId: peerId,
          signalType: 'rtcBye',
          payload: {
            reason: iceResult.fallbackReason || 'relay-unavailable'
          }
        })
        .catch(() => {});
      return;
    }

    const previous = peers.get(key);
    if (previous && !previous.closed) {
      teardownPeerEntry(previous, 'replaced-by-offer', {
        notifyFallback: false
      });
    }

    let entry: PeerEntry | null = null;
    try {
      entry = createConfiguredPeerEntry({
        buildId,
        sessionId,
        peerId,
        iceServers: iceResult.iceServers
      });
      if (!entry || !entry.pc) {
        reportFallback({ sessionId, peerId }, 'peer-limit-or-rtc-unavailable');
        return;
      }
      await entry.pc.setRemoteDescription({
        type: 'offer',
        sdp: sanitizedRemoteSdp
      });
      if (entry.closed || !entry.pc) return;
      entry.remoteDescriptionSet = true;
      await flushPendingCandidates(entry);
      const answer = await entry.pc.createAnswer();
      if (entry.closed || !entry.pc) return;
      // JSEP compliance: pass unmodified local description to setLocalDescription,
      // and strip non-relay candidates strictly on the outbound signaled SDP.
      await entry.pc.setLocalDescription(answer);
      if (entry.closed) return;
      const sanitizedAnswerSdp = stripNonRelaySdpCandidates(answer.sdp || '');
      await options.sendSignal({
        sessionId,
        targetSessionId: peerId,
        signalType: 'rtcAnswer',
        payload: {
          type: 'answer',
          sdp: sanitizedAnswerSdp
        }
      });
    } catch {
      if (entry && !entry.closed) {
        teardownPeerEntry(entry, 'answer-failed', {
          notifyPeer: true,
          localFailure: true
        });
      } else if (!entry) {
        // the peer connection itself could not be created
        reportFallback({ sessionId, peerId }, 'answer-failed');
      }
    }
  }

  async function connectPeer({
    buildId,
    sessionId,
    peerId
  }: {
    buildId: number;
    sessionId: string;
    peerId: string;
  }): Promise<{
    relayAvailable: boolean;
    transport: BuildRuntimeNetcodeTransport;
    fallbackReason?: string;
  }> {
    if (disposed || !sessionId || !peerId || sessionId === peerId) {
      return {
        relayAvailable: false,
        transport: 'websocket',
        fallbackReason: 'invalid-peer'
      };
    }

    const key = peerKey(sessionId, peerId);
    optedInPeers.add(key);
    pruneExpiredQueues(nowFn());

    const existing = peers.get(key);
    if (existing && !existing.closed) {
      return {
        relayAvailable: true,
        transport: existing.transport
      };
    }

    const sEpoch = getSessionEpoch(sessionId);
    const pEpoch = getPeerEpoch(key);

    // If an offer from this opted-in peer already arrived while our app was
    // finishing room join, consume and answer it immediately.
    const bufferedOffer = pendingOffers.get(key);
    if (bufferedOffer && bufferedOffer.expiresAt > nowFn()) {
      pendingOffers.delete(key);
      await answerValidatedOffer({
        buildId,
        sessionId,
        peerId,
        sanitizedRemoteSdp: bufferedOffer.sdp
      });
      const created = peers.get(key);
      return {
        relayAvailable: Boolean(created && !created.closed),
        transport: created && !created.closed ? created.transport : 'websocket'
      };
    }
    pendingOffers.delete(key);

    const iceResult = await resolveIceServersForSession(buildId, sessionId);
    if (
      disposed ||
      getSessionEpoch(sessionId) !== sEpoch ||
      getPeerEpoch(key) !== pEpoch ||
      !optedInPeers.has(key) ||
      !isSessionActive(sessionId)
    ) {
      return {
        relayAvailable: false,
        transport: 'websocket',
        fallbackReason: 'session-closed'
      };
    }
    if (!iceResult.relayAvailable || iceResult.iceServers.length === 0) {
      options.onTransportChange({
        sessionId,
        peerId,
        transport: 'websocket',
        reason: iceResult.fallbackReason || 'relay-unavailable'
      });
      // Whatever the server's own reason, the code is the closed local one
      // (a guest viewer never had a relay to fall back from).
      if (iceResult.fallbackReason !== 'guest-viewer') {
        reportFallback({ sessionId, peerId }, 'relay-unavailable');
      }
      return {
        relayAvailable: false,
        transport: 'websocket',
        fallbackReason: iceResult.fallbackReason || 'relay-unavailable'
      };
    }

    // Re-check after await in case an incoming rtcOffer arrived during TURN fetch
    const afterAwait = peers.get(key);
    if (afterAwait && !afterAwait.closed) {
      return {
        relayAvailable: true,
        transport: afterAwait.transport
      };
    }

    // Locale-independent deterministic tie-breaker avoids offer glare: the
    // lexicographically smaller sessionId creates the unreliable DataChannel
    // and sends rtcOffer; the peer waits for rtcOffer and answers.
    const isOfferer = sessionId < peerId;
    if (!isOfferer) {
      return {
        relayAvailable: true,
        transport: 'websocket'
      };
    }

    let entry: PeerEntry | null = null;
    try {
      entry = createConfiguredPeerEntry({
        buildId,
        sessionId,
        peerId,
        iceServers: iceResult.iceServers
      });
      if (!entry || !entry.pc) {
        reportFallback({ sessionId, peerId }, 'peer-limit-or-rtc-unavailable');
        return {
          relayAvailable: false,
          transport: 'websocket',
          fallbackReason: 'peer-limit-or-rtc-unavailable'
        };
      }
      const dc = entry.pc.createDataChannel(
        BUILD_RUNTIME_RTC_DATA_CHANNEL_LABEL,
        BUILD_RUNTIME_RTC_DATA_CHANNEL_INIT
      );
      attachDataChannel(entry, dc);

      const offer = await entry.pc.createOffer();
      if (entry.closed || !entry.pc) {
        return { relayAvailable: true, transport: 'websocket' };
      }
      // JSEP compliance: keep local description unmodified, strip non-relay
      // candidates strictly from the outbound signaled SDP.
      await entry.pc.setLocalDescription(offer);
      if (entry.closed) {
        return { relayAvailable: true, transport: 'websocket' };
      }
      const sanitizedSdp = stripNonRelaySdpCandidates(offer.sdp || '');
      await options.sendSignal({
        sessionId,
        targetSessionId: peerId,
        signalType: 'rtcOffer',
        payload: {
          type: 'offer',
          sdp: sanitizedSdp
        }
      });
      return {
        relayAvailable: true,
        transport: entry.transport
      };
    } catch {
      if (entry && !entry.closed) {
        teardownPeerEntry(entry, 'offer-failed', {
          notifyPeer: true,
          localFailure: true
        });
      } else if (!entry) {
        // the peer connection itself could not be created
        reportFallback({ sessionId, peerId }, 'offer-failed');
      }
      return {
        relayAvailable: false,
        transport: 'websocket',
        fallbackReason: 'offer-failed'
      };
    }
  }

  async function handleRemoteSignal({
    buildId,
    signal
  }: {
    buildId: number;
    signal: BuildRuntimeRtcIncomingSignal;
  }) {
    if (disposed || !signal) return;
    const sessionId = String(signal.targetSessionId || '').trim();
    const peerId = String(signal.fromSessionId || '').trim();
    if (!sessionId || !peerId || sessionId === peerId) return;
    const key = peerKey(sessionId, peerId);
    const nowMs = nowFn();
    pruneExpiredQueues(nowMs);

    if (signal.signalType === 'rtcBye') {
      pendingOffers.delete(key);
      preEntryCandidates.delete(key);
      const existing = peers.get(key);
      if (existing) {
        teardownPeerEntry(
          existing,
          String(signal.payload?.reason || 'peer-bye')
        );
      }
      return;
    }

    if (signal.signalType === 'rtcIceCandidate') {
      const candidateLine =
        typeof signal.payload?.candidate === 'string'
          ? signal.payload.candidate
          : '';
      // Defense-in-depth on RECEIVE: strictly reject non-relay candidates!
      if (!isRelayOnlyIceCandidate(candidateLine)) {
        return;
      }
      const sanitizedCandidate: RTCIceCandidateInit = {
        candidate: sanitizeRelayIceCandidateLine(candidateLine),
        sdpMid:
          typeof signal.payload?.sdpMid === 'string'
            ? signal.payload.sdpMid
            : null,
        sdpMLineIndex:
          typeof signal.payload?.sdpMLineIndex === 'number'
            ? signal.payload.sdpMLineIndex
            : null,
        ...(typeof signal.payload?.usernameFragment === 'string'
          ? { usernameFragment: signal.payload.usernameFragment }
          : {})
      };
      const entry = peers.get(key);
      if (!entry || entry.closed || !entry.pc) {
        // Buffer early trickle relay candidates that arrive before there is a
        // peer connection to add them to: while the answerer awaits TURN
        // credentials, before local netcode:connect, or even before the offer
        // itself (signals are separate requests and can overtake each other).
        // Zero network/TURN/PC allocation; bounded per peer, per session and
        // overall; dropped on TTL, rtcBye, closePeer, closeSession, destroy.
        // createConfiguredPeerEntry hands them to the peer connection, which
        // adds them once its remote description is set.
        const solicited = optedInPeers.has(key) || pendingOffers.has(key);
        // An unsolicited peer (no opt-in, no offer yet) gets the same gate
        // as an unsolicited offer on EVERY arrival: a hidden host never
        // creates, appends to, or extends a stranger's queue.
        if (!solicited && !isHostVisible()) return;
        let queue = preEntryCandidates.get(key);
        if (!queue) {
          if (!solicited) {
            // A few strangers per session, and a small share of the overall
            // budget.
            let sessionQueueCount = 0;
            let unsolicitedQueueCount = 0;
            for (const k of preEntryCandidates.keys()) {
              if (k.startsWith(`${sessionId}::`)) sessionQueueCount += 1;
              if (!isSolicitedKey(k)) unsolicitedQueueCount += 1;
            }
            if (sessionQueueCount >= MAX_PENDING_OFFERS_PER_SESSION) return;
            if (unsolicitedQueueCount >= MAX_UNSOLICITED_PRE_ENTRY_QUEUES) {
              return;
            }
            if (preEntryCandidates.size >= BUILD_RUNTIME_RTC_MAX_PEERS) return;
          } else if (preEntryCandidates.size >= BUILD_RUNTIME_RTC_MAX_PEERS) {
            // An opted-in / offering peer takes the slot of the oldest
            // unsolicited queue (Map order is insertion order).
            let evictKey: string | null = null;
            for (const k of preEntryCandidates.keys()) {
              if (!isSolicitedKey(k)) {
                evictKey = k;
                break;
              }
            }
            if (evictKey === null) return;
            preEntryCandidates.delete(evictKey);
          }
          queue = {
            candidates: [],
            createdAt: nowMs,
            expiresAt: nowMs + PRE_ENTRY_CANDIDATE_TTL_MS
          };
          preEntryCandidates.set(key, queue);
        }
        if (queue.candidates.length >= BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES) {
          // Full: drop the candidate and leave the expiry alone.
          return;
        }
        queue.candidates.push(sanitizedCandidate);
        if (solicited) {
          // Only a peer that is actively connecting keeps its queue alive,
          // and never past a fixed lifetime from creation. Unsolicited
          // queues keep their creation TTL.
          queue.expiresAt = Math.min(
            nowMs + PRE_ENTRY_CANDIDATE_TTL_MS,
            queue.createdAt + PRE_ENTRY_CANDIDATE_MAX_LIFETIME_MS
          );
        }
        return;
      }
      // Queue behind any not-yet-added candidates (remote description not
      // set yet, or a drain in progress) so live arrivals never overtake
      // queued ones; then drain if possible. With an empty queue and no drain
      // running this adds the candidate at once.
      if (
        entry.pendingRemoteCandidates.length >=
        BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES
      ) {
        return;
      }
      entry.pendingRemoteCandidates.push(sanitizedCandidate);
      await flushPendingCandidates(entry);
      return;
    }

    if (signal.signalType === 'rtcOffer') {
      const rawSdp =
        typeof signal.payload?.sdp === 'string' ? signal.payload.sdp : '';
      if (!rawSdp) return;
      const sanitizedRemoteSdp = stripNonRelaySdpCandidates(rawSdp);

      // Require explicit opt-in via netcode:connect before minting TURN
      // credentials or allocating an RTCPeerConnection. If the local app hasn't
      // opted in yet (and the frame is foreground visible), buffer at most a
      // bounded pending offer with zero network/TURN/PC allocation so legit
      // offer-before-connect timing races still succeed once connectPeer runs.
      if (!optedInPeers.has(key)) {
        if (!isHostVisible()) return;
        let sessionPendingCount = 0;
        for (const k of pendingOffers.keys()) {
          if (k.startsWith(`${sessionId}::`)) sessionPendingCount += 1;
        }
        if (
          !pendingOffers.has(key) &&
          sessionPendingCount >= MAX_PENDING_OFFERS_PER_SESSION
        ) {
          return;
        }
        pendingOffers.set(key, {
          buildId,
          sdp: sanitizedRemoteSdp,
          expiresAt: nowMs + PENDING_OFFER_TTL_MS
        });
        return;
      }

      await answerValidatedOffer({
        buildId,
        sessionId,
        peerId,
        sanitizedRemoteSdp
      });
      return;
    }

    if (signal.signalType === 'rtcAnswer') {
      const entry = peers.get(key);
      if (!entry || entry.closed || !entry.pc) return;
      const rawSdp =
        typeof signal.payload?.sdp === 'string' ? signal.payload.sdp : '';
      if (!rawSdp) return;
      try {
        const sanitizedRemoteSdp = stripNonRelaySdpCandidates(rawSdp);
        await entry.pc.setRemoteDescription({
          type: 'answer',
          sdp: sanitizedRemoteSdp
        });
        if (entry.closed) return;
        entry.remoteDescriptionSet = true;
        await flushPendingCandidates(entry);
      } catch {
        if (!entry.closed) {
          teardownPeerEntry(entry, 'answer-apply-failed', { notifyPeer: true });
        }
      }
    }
  }

  function sendDatagram({
    sessionId,
    peerId,
    packet
  }: {
    sessionId: string;
    peerId: string;
    packet: unknown;
  }): BuildRuntimeRtcSendDatagramStatus {
    if (disposed) return 'not-open';
    const entry = peers.get(peerKey(sessionId, peerId));
    if (!entry || entry.closed || !entry.dc || entry.dc.readyState !== 'open') {
      return 'not-open';
    }
    try {
      const serialized = JSON.stringify(packet);
      if (
        !serialized ||
        serialized.length > BUILD_RUNTIME_RTC_MAX_DATAGRAM_BYTES
      ) {
        return 'too-large';
      }
      entry.dc.send(serialized);
      return 'sent';
    } catch {
      teardownPeerEntry(entry, 'datachannel-send-error', {
        notifyPeer: true,
        localFailure: true
      });
      return 'not-open';
    }
  }

  function closePeer(sessionId: string, peerId: string, reason = 'disconnected') {
    const key = peerKey(sessionId, peerId);
    bumpPeerEpoch(key);
    optedInPeers.delete(key);
    pendingOffers.delete(key);
    preEntryCandidates.delete(key);
    const entry = peers.get(key);
    if (!entry) return;
    teardownPeerEntry(entry, reason, { notifyPeer: true });
  }

  function closeSession(sessionId: string, reason = 'session-closed') {
    const normalized = String(sessionId || '').trim();
    if (!normalized) return;
    bumpSessionEpoch(normalized);
    iceCacheBySession.delete(normalized);
    const prefix = `${normalized}::`;
    for (const k of Array.from(optedInPeers)) {
      if (k.startsWith(prefix)) optedInPeers.delete(k);
    }
    for (const k of Array.from(pendingOffers.keys())) {
      if (k.startsWith(prefix)) pendingOffers.delete(k);
    }
    for (const k of Array.from(preEntryCandidates.keys())) {
      if (k.startsWith(prefix)) preEntryCandidates.delete(k);
    }
    for (const entry of Array.from(peers.values())) {
      if (entry.sessionId === normalized) {
        bumpPeerEpoch(entry.key);
        teardownPeerEntry(entry, reason, { notifyPeer: true });
      }
    }
  }

  function destroy() {
    if (disposed) return;
    disposed = true;
    optedInPeers.clear();
    pendingOffers.clear();
    preEntryCandidates.clear();
    iceCacheBySession.clear();
    iceInFlightBySession.clear();
    for (const entry of Array.from(peers.values())) {
      teardownPeerEntry(entry, 'manager-destroyed', {
        notifyPeer: false,
        notifyFallback: false
      });
    }
  }

  function getTransport(
    sessionId: string,
    peerId: string
  ): BuildRuntimeNetcodeTransport {
    const entry = peers.get(peerKey(sessionId, peerId));
    return entry && !entry.closed ? entry.transport : 'websocket';
  }

  return {
    connectPeer,
    handleRemoteSignal,
    sendDatagram,
    closePeer,
    closeSession,
    getTransport,
    destroy,
    getActivePeerCount: () => peers.size
  };
}
