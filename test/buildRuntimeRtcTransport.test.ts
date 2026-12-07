import assert from 'node:assert/strict';
import test from 'node:test';

import {
  BUILD_RUNTIME_RTC_DATA_CHANNEL_LABEL,
  createBuildRuntimeRtcTransportManager,
  filterRelayOnlyIceServers,
  isRelayOnlyIceCandidate,
  stripNonRelaySdpCandidates,
  type RtcDataChannelLike,
  type RtcPeerConnectionLike
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeRtcTransport';

const RELAY_CAND =
  'candidate:4 1 udp 16777295 198.51.100.11 54321 typ relay raddr 192.168.1.9 rport 40000 generation 0';
const HOST_CAND =
  'candidate:1 1 udp 2122260223 192.168.1.9 40000 typ host generation 0';
const SRFLX_CAND =
  'candidate:2 1 udp 1686052607 203.0.113.55 41000 typ srflx raddr 192.168.1.9 rport 40000 generation 0';

class FakeDataChannel implements RtcDataChannelLike {
  label: string;
  init?: RTCDataChannelInit;
  readyState = 'connecting';
  onopen: ((ev?: any) => void) | null = null;
  onclose: ((ev?: any) => void) | null = null;
  onerror: ((ev?: any) => void) | null = null;
  onmessage: ((ev: { data: any }) => void) | null = null;
  sent: string[] = [];
  closed = false;
  peerChannel: FakeDataChannel | null = null;

  constructor(label: string, init?: RTCDataChannelInit) {
    this.label = label;
    this.init = init;
  }

  open() {
    this.readyState = 'open';
    this.onopen?.();
  }

  send(data: string | ArrayBuffer | Uint8Array) {
    if (this.readyState !== 'open') throw new Error('DC not open');
    const text = String(data);
    this.sent.push(text);
    this.peerChannel?.onmessage?.({ data: text });
  }

  close() {
    this.closed = true;
    this.readyState = 'closed';
  }
}

class FakePeerConnection implements RtcPeerConnectionLike {
  config: RTCConfiguration;
  iceConnectionState = 'new';
  connectionState = 'new';
  onicecandidate: ((ev: { candidate: any }) => void) | null = null;
  oniceconnectionstatechange: ((ev?: any) => void) | null = null;
  onconnectionstatechange: ((ev?: any) => void) | null = null;
  ondatachannel: ((ev: { channel: RtcDataChannelLike }) => void) | null = null;
  createdChannels: FakeDataChannel[] = [];
  localDescriptions: RTCSessionDescriptionInit[] = [];
  remoteDescriptions: RTCSessionDescriptionInit[] = [];
  addedIceCandidates: RTCIceCandidateInit[] = [];
  closed = false;

  constructor(config: RTCConfiguration) {
    this.config = config;
  }

  createDataChannel(label: string, init?: RTCDataChannelInit) {
    const dc = new FakeDataChannel(label, init);
    this.createdChannels.push(dc);
    return dc;
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return {
      type: 'offer',
      sdp: [
        'v=0',
        'o=- 1 2 IN IP4 127.0.0.1',
        's=-',
        't=0 0',
        `a=${HOST_CAND}`,
        `a=${SRFLX_CAND}`,
        `a=${RELAY_CAND}`,
        ''
      ].join('\r\n')
    };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return {
      type: 'answer',
      sdp: [
        'v=0',
        'o=- 2 2 IN IP4 127.0.0.1',
        's=-',
        't=0 0',
        `a=${HOST_CAND}`,
        `a=${RELAY_CAND}`,
        ''
      ].join('\r\n')
    };
  }

  async setLocalDescription(desc: RTCSessionDescriptionInit) {
    this.localDescriptions.push(desc);
  }

  async setRemoteDescription(desc: RTCSessionDescriptionInit) {
    this.remoteDescriptions.push(desc);
  }

  async addIceCandidate(candidate: RTCIceCandidateInit) {
    this.addedIceCandidates.push(candidate);
  }

  close() {
    this.closed = true;
    this.iceConnectionState = 'closed';
    this.connectionState = 'closed';
  }
}

test('privacy helpers strictly reject host/srflx/prflx candidates and strip stun URLs', () => {
  assert.equal(isRelayOnlyIceCandidate(RELAY_CAND), true);
  assert.equal(isRelayOnlyIceCandidate(HOST_CAND), false);
  assert.equal(isRelayOnlyIceCandidate(SRFLX_CAND), false);

  const filtered = filterRelayOnlyIceServers([
    {
      urls: [
        'stun:stun.cloudflare.com:3478',
        'turn:turn.cloudflare.com:3478?transport=udp'
      ],
      username: 'u',
      credential: 'p'
    }
  ]);
  assert.deepEqual(filtered[0].urls, ['turn:turn.cloudflare.com:3478?transport=udp']);

  const cleaned = stripNonRelaySdpCandidates(
    `v=0\r\na=${HOST_CAND}\r\na=${SRFLX_CAND}\r\na=${RELAY_CAND}\r\n`
  );
  assert.doesNotMatch(cleaned, /typ host|typ srflx|192\.168\.1\.9|203\.0\.113\.55/);
  assert.match(cleaned, /typ relay/);
  assert.match(cleaned, /raddr 0\.0\.0\.0 rport 0/);
});

test('RTC transport enforces iceTransportPolicy relay, unreliable UDP DC, dual-side candidate filtering, and datagram delivery', async () => {
  const pcsA: FakePeerConnection[] = [];
  const pcsB: FakePeerConnection[] = [];
  const signalsFromA: any[] = [];
  const signalsFromB: any[] = [];
  const datagramsA: any[] = [];
  const datagramsB: any[] = [];
  const transportEventsA: any[] = [];
  const transportEventsB: any[] = [];

  const turnResponse = {
    relayAvailable: true,
    transport: 'udp-relay' as const,
    iceTransportPolicy: 'relay' as const,
    iceServers: [
      {
        urls: [
          'stun:stun.cloudflare.com:3478',
          'turn:turn.cloudflare.com:3478?transport=udp'
        ],
        username: 'cf-user',
        credential: 'cf-pass'
      }
    ]
  };

  const mgrA = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => turnResponse,
    sendSignal: async (sig) => {
      signalsFromA.push(sig);
      await mgrB.handleRemoteSignal({
        buildId: 1340,
        signal: {
          fromSessionId: sig.sessionId,
          targetSessionId: sig.targetSessionId,
          signalType: sig.signalType,
          payload: sig.payload
        }
      });
    },
    onDatagram: (ev) => datagramsA.push(ev),
    onTransportChange: (ev) => transportEventsA.push(ev),
    isViewerLoggedIn: () => true,
    createPeerConnection: (cfg) => {
      const pc = new FakePeerConnection(cfg);
      pcsA.push(pc);
      return pc;
    }
  });

  const mgrB = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => turnResponse,
    sendSignal: async (sig) => {
      signalsFromB.push(sig);
      await mgrA.handleRemoteSignal({
        buildId: 1340,
        signal: {
          fromSessionId: sig.sessionId,
          targetSessionId: sig.targetSessionId,
          signalType: sig.signalType,
          payload: sig.payload
        }
      });
    },
    onDatagram: (ev) => datagramsB.push(ev),
    onTransportChange: (ev) => transportEventsB.push(ev),
    isViewerLoggedIn: () => true,
    createPeerConnection: (cfg) => {
      const pc = new FakePeerConnection(cfg);
      pcsB.push(pc);
      return pc;
    }
  });

  // Both peers explicitly opt into netcode before signaling ('aaa' < 'bbb' is offerer)
  await mgrB.connectPeer({ buildId: 1340, sessionId: 'bbb', peerId: 'aaa' });
  await mgrA.connectPeer({ buildId: 1340, sessionId: 'aaa', peerId: 'bbb' });

  assert.equal(pcsA.length, 1);
  assert.equal(pcsB.length, 1);
  // HARD PRIVACY INVARIANT: iceTransportPolicy === 'relay' and no stun: URLs!
  assert.equal(pcsA[0].config.iceTransportPolicy, 'relay');
  assert.equal(pcsB[0].config.iceTransportPolicy, 'relay');
  assert.deepEqual(pcsA[0].config.iceServers?.[0].urls, [
    'turn:turn.cloudflare.com:3478?transport=udp'
  ]);

  // Unreliable / unordered UDP DataChannel options
  const dcA = pcsA[0].createdChannels[0];
  assert.equal(dcA.label, BUILD_RUNTIME_RTC_DATA_CHANNEL_LABEL);
  assert.deepEqual(dcA.init, { ordered: false, maxRetransmits: 0 });

  // Verify SDP offers/answers stripped host & srflx candidates before signaling
  const offerSig = signalsFromA.find((s) => s.signalType === 'rtcOffer');
  assert.ok(offerSig);
  assert.doesNotMatch(offerSig.payload.sdp, /typ host|typ srflx|192\.168\.1\.9/);
  const answerSig = signalsFromB.find((s) => s.signalType === 'rtcAnswer');
  assert.ok(answerSig);
  assert.doesNotMatch(answerSig.payload.sdp, /typ host|192\.168\.1\.9/);

  // Defense-in-depth on SEND: host & srflx candidates must NEVER be signaled
  pcsA[0].onicecandidate?.({ candidate: { candidate: HOST_CAND, sdpMid: '0', sdpMLineIndex: 0 } });
  pcsA[0].onicecandidate?.({ candidate: { candidate: SRFLX_CAND, sdpMid: '0', sdpMLineIndex: 0 } });
  pcsA[0].onicecandidate?.({ candidate: { candidate: RELAY_CAND, sdpMid: '0', sdpMLineIndex: 0 } });
  await Promise.resolve();
  const iceSigsA = signalsFromA.filter((s) => s.signalType === 'rtcIceCandidate');
  assert.equal(iceSigsA.length, 1);
  assert.match(iceSigsA[0].payload.candidate, /typ relay/);
  assert.doesNotMatch(iceSigsA[0].payload.candidate, /192\.168\.1\.9/);

  // Defense-in-depth on RECEIVE: forged host/srflx signals must NEVER reach addIceCandidate
  const beforeCount = pcsB[0].addedIceCandidates.length;
  await mgrB.handleRemoteSignal({
    buildId: 1340,
    signal: {
      fromSessionId: 'aaa',
      targetSessionId: 'bbb',
      signalType: 'rtcIceCandidate',
      payload: { candidate: HOST_CAND, sdpMid: '0', sdpMLineIndex: 0 }
    }
  });
  await mgrB.handleRemoteSignal({
    buildId: 1340,
    signal: {
      fromSessionId: 'aaa',
      targetSessionId: 'bbb',
      signalType: 'rtcIceCandidate',
      payload: { candidate: SRFLX_CAND, sdpMid: '0', sdpMLineIndex: 0 }
    }
  });
  assert.equal(pcsB[0].addedIceCandidates.length, beforeCount);

  // Wire paired FakeDataChannels and open both -> upgrades to 'udp-relay'
  const dcB = new FakeDataChannel(BUILD_RUNTIME_RTC_DATA_CHANNEL_LABEL, {
    ordered: false,
    maxRetransmits: 0
  });
  dcA.peerChannel = dcB;
  dcB.peerChannel = dcA;
  pcsB[0].ondatachannel?.({ channel: dcB });
  dcA.open();
  dcB.open();

  assert.equal(mgrA.getTransport('aaa', 'bbb'), 'udp-relay');
  assert.equal(mgrB.getTransport('bbb', 'aaa'), 'udp-relay');
  assert.equal(transportEventsA.at(-1)?.transport, 'udp-relay');

  // Send compact GGPO packet over UDP DataChannel -> 'sent'
  const sendStatus = mgrA.sendDatagram({
    sessionId: 'aaa',
    peerId: 'bbb',
    packet: { k: 'i', s: 0, f: 10, d: [1, 2, 3] }
  });
  assert.equal(sendStatus, 'sent');
  assert.equal(datagramsB.length, 1);
  assert.deepEqual(datagramsB[0].packet, { k: 'i', s: 0, f: 10, d: [1, 2, 3] });

  // Oversized packet returns 'too-large' without tearing down or downgrading UDP!
  const oversizedStatus = mgrA.sendDatagram({
    sessionId: 'aaa',
    peerId: 'bbb',
    packet: { blob: 'x'.repeat(5000) }
  });
  assert.equal(oversizedStatus, 'too-large');
  assert.equal(mgrA.getTransport('aaa', 'bbb'), 'udp-relay');

  // Transient 'disconnected' followed by 'connected' preserves UDP relay, even
  // when the sibling state (connectionState) is still 'connected'.
  pcsA[0].connectionState = 'connected';
  pcsA[0].iceConnectionState = 'connected';
  pcsA[0].iceConnectionState = 'disconnected';
  pcsA[0].oniceconnectionstatechange?.();
  assert.equal(mgrA.getTransport('aaa', 'bbb'), 'udp-relay');
  pcsA[0].iceConnectionState = 'connected';
  pcsA[0].oniceconnectionstatechange?.();
  assert.equal(mgrA.getTransport('aaa', 'bbb'), 'udp-relay');

  // Terminal ICE failure MUST tear down even while connectionState is still 'connected'
  pcsA[0].connectionState = 'connected';
  pcsA[0].iceConnectionState = 'failed';
  pcsA[0].oniceconnectionstatechange?.();
  assert.equal(mgrA.getTransport('aaa', 'bbb'), 'websocket');
  assert.equal(transportEventsA.at(-1)?.transport, 'websocket');
  assert.equal(pcsA[0].closed, true);
  assert.equal(dcA.closed, true);
  assert.equal(
    mgrA.sendDatagram({ sessionId: 'aaa', peerId: 'bbb', packet: { k: 'i' } }),
    'not-open'
  );

  // Conversely, DTLS connectionState === 'failed' MUST tear down even while
  // iceConnectionState is still 'connected'
  pcsB[0].iceConnectionState = 'connected';
  pcsB[0].connectionState = 'failed';
  pcsB[0].onconnectionstatechange?.();
  assert.equal(mgrB.getTransport('bbb', 'aaa'), 'websocket');
  assert.equal(pcsB[0].closed, true);
  assert.equal(dcB.closed, true);

  mgrA.destroy();
  mgrB.destroy();
});

test('unsolicited rtcOffer does not mint TURN credentials, and pre-entry trickle relay candidates drain after async TURN fetch', async () => {
  let turnFetchCount = 0;
  let resolveTurnFetch!: (val: any) => void;
  const pcsB: FakePeerConnection[] = [];

  const mgrB = createBuildRuntimeRtcTransportManager({
    fetchIceServers: () => {
      turnFetchCount += 1;
      return new Promise((resolve) => {
        resolveTurnFetch = resolve;
      });
    },
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    createPeerConnection: (cfg) => {
      const pc = new FakePeerConnection(cfg);
      pcsB.push(pc);
      return pc;
    }
  });

  // Unsolicited rtcOffer before local netcode:connect must NOT fetch TURN or open PC!
  await mgrB.handleRemoteSignal({
    buildId: 1340,
    signal: {
      fromSessionId: 'aaa',
      targetSessionId: 'bbb',
      signalType: 'rtcOffer',
      payload: {
        type: 'offer',
        sdp: `v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\n`
      }
    }
  });
  assert.equal(turnFetchCount, 0);
  assert.equal(pcsB.length, 0);

  // Now local app opts in via connectPeer -> consumes pending offer & starts TURN fetch
  const connectPromise = mgrB.connectPeer({
    buildId: 1340,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  await Promise.resolve();
  assert.equal(turnFetchCount, 1);

  // Early trickle relay candidate arrives BEFORE TURN fetch resolves!
  await mgrB.handleRemoteSignal({
    buildId: 1340,
    signal: {
      fromSessionId: 'aaa',
      targetSessionId: 'bbb',
      signalType: 'rtcIceCandidate',
      payload: { candidate: RELAY_CAND, sdpMid: '0', sdpMLineIndex: 0 }
    }
  });

  // Resolve TURN fetch -> PeerConnection created and buffered relay candidate drained!
  resolveTurnFetch({
    relayAvailable: true,
    transport: 'udp-relay',
    iceTransportPolicy: 'relay',
    iceServers: [
      {
        urls: ['turn:turn.cloudflare.com:3478?transport=udp'],
        username: 'u',
        credential: 'c'
      }
    ]
  });
  await connectPromise;
  assert.equal(pcsB.length, 1);
  assert.equal(pcsB[0].addedIceCandidates.length, 1);
  assert.match(pcsB[0].addedIceCandidates[0].candidate || '', /typ relay/);
  // JSEP: localDescription stored unmodified (answer from createAnswer)
  assert.equal(pcsB[0].localDescriptions.length, 1);

  mgrB.destroy();
});

test('closing a session while TURN fetch is in flight aborts PC creation cleanly', async () => {
  let resolveTurn!: (val: any) => void;
  let pcCount = 0;
  let active = true;
  const mgr = createBuildRuntimeRtcTransportManager({
    fetchIceServers: () =>
      new Promise((resolve) => {
        resolveTurn = resolve;
      }),
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    isSessionActive: () => active,
    createPeerConnection: (cfg) => {
      pcCount += 1;
      return new FakePeerConnection(cfg);
    }
  });

  const pending = mgr.connectPeer({
    buildId: 1340,
    sessionId: 'aaa',
    peerId: 'bbb'
  });
  await Promise.resolve();
  active = false;
  mgr.closeSession('aaa', 'left');
  resolveTurn({
    relayAvailable: true,
    transport: 'udp-relay',
    iceServers: [
      {
        urls: ['turn:turn.cloudflare.com:3478?transport=udp'],
        username: 'u',
        credential: 'c'
      }
    ]
  });
  const res = await pending;
  assert.equal(res.relayAvailable, false);
  assert.equal(pcCount, 0);
  mgr.destroy();
});

test('missing Cloudflare TURN or guest viewer falls back cleanly to websocket with zero RTCPeerConnection created', async () => {
  let pcCreated = 0;
  const events: any[] = [];
  const mgr = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => ({
      relayAvailable: false,
      iceServers: [],
      transport: 'websocket',
      fallbackReason: 'turn-not-configured'
    }),
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: (ev) => events.push(ev),
    isViewerLoggedIn: () => true,
    createPeerConnection: () => {
      pcCreated += 1;
      throw new Error('should not construct RTCPeerConnection');
    }
  });

  const res = await mgr.connectPeer({
    buildId: 1340,
    sessionId: 'aaa',
    peerId: 'bbb'
  });
  assert.equal(res.relayAvailable, false);
  assert.equal(res.transport, 'websocket');
  assert.equal(pcCreated, 0);
  assert.equal(events.at(-1)?.transport, 'websocket');
  mgr.destroy();

  // Guest viewer never even fetches TURN endpoint
  let fetchCalled = 0;
  const guestMgr = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => {
      fetchCalled += 1;
      return { relayAvailable: true, iceServers: [], transport: 'udp-relay' };
    },
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => false
  });
  const guestRes = await guestMgr.connectPeer({
    buildId: 1340,
    sessionId: 'aaa',
    peerId: 'bbb'
  });
  assert.equal(guestRes.relayAvailable, false);
  assert.equal(guestRes.transport, 'websocket');
  assert.equal(fetchCalled, 0);
  guestMgr.destroy();
});
