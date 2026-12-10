import assert from 'node:assert/strict';
import test from 'node:test';

import {
  RUNTIME_FRAME_FOCUS_MAX_ATTEMPTS,
  isRuntimeFrameRendered,
  startRuntimeFrameFocusHandoff
} from '../src/containers/Build/PreviewPanel/helpers/runtimeFrameFocus';
import {
  BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES,
  createBuildRuntimeRtcTransportManager,
  type RtcDataChannelLike,
  type RtcPeerConnectionLike
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeRtcTransport';

// ---- runtime frame focus handoff --------------------------------------------

function createRafQueue() {
  let nextId = 1;
  const pending = new Map<number, () => void>();
  return {
    requestFrame: (callback: () => void) => {
      const id = nextId++;
      pending.set(id, callback);
      return id;
    },
    cancelFrame: (id: number) => {
      pending.delete(id);
    },
    tick() {
      const callbacks = Array.from(pending.values());
      pending.clear();
      callbacks.forEach((callback) => callback());
    },
    get size() {
      return pending.size;
    }
  };
}

// A fake iframe in a keep-alive layer. `.focus()` is a silent no-op while the
// layer is hidden, as in real browsers.
function createFakeDom() {
  const dom = {
    activeElement: null as any,
    layerVisible: false,
    focusCalls: 0
  };
  const frame: any = {
    isConnected: true,
    focus() {
      dom.focusCalls += 1;
      if (dom.layerVisible) dom.activeElement = frame;
    },
    checkVisibility() {
      return dom.layerVisible;
    }
  };
  return { dom, frame: frame as HTMLIFrameElement };
}

const fakeElement = (matches: string[]) => ({
  closest: (selector: string) =>
    selector
      .split(',')
      .map((part) => part.trim())
      .some((part) => matches.includes(part))
      ? {}
      : null
});

test('focus handoff waits for a hidden frame to be revealed, then focuses it once', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });

  // Layer still data-active="false" / visibility: hidden: no focus() call at
  // all (it would be a silent no-op), and the handoff keeps waiting.
  raf.tick();
  raf.tick();
  assert.equal(dom.focusCalls, 0);
  assert.equal(raf.size, 1);

  // Layer flips to visible: the next frame focuses, and the handoff ends.
  dom.layerVisible = true;
  raf.tick();
  assert.equal(dom.activeElement, frame);
  assert.equal(dom.focusCalls, 1);
  assert.equal(raf.size, 0);

  // Nothing more is scheduled: the member can click elsewhere freely.
  dom.activeElement = null;
  raf.tick();
  assert.equal(dom.focusCalls, 1);
});

test('focus handoff retries when focus() did not land, and is bounded', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  dom.layerVisible = true;
  (frame as any).focus = () => {
    dom.focusCalls += 1; // never lands
  };
  startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  for (let i = 0; i < RUNTIME_FRAME_FOCUS_MAX_ATTEMPTS + 5; i += 1) raf.tick();
  assert.equal(dom.focusCalls, RUNTIME_FRAME_FOCUS_MAX_ATTEMPTS);
  assert.equal(raf.size, 0);
});

test('focus handoff never takes focus from a field, modal, or drawer', () => {
  for (const blocker of [
    { active: fakeElement(['input']), modals: 0 },
    { active: fakeElement(['textarea']), modals: 0 },
    { active: fakeElement(['[role="dialog"]']), modals: 0 },
    { active: fakeElement(['[data-drawer]']), modals: 0 },
    { active: null, modals: 1 }
  ]) {
    const raf = createRafQueue();
    const { dom, frame } = createFakeDom();
    dom.layerVisible = true;
    dom.activeElement = blocker.active;
    startRuntimeFrameFocusHandoff({
      getFrame: () => frame,
      getActiveElement: () => dom.activeElement,
      getOpenModalCount: () => blocker.modals,
      requestFrame: raf.requestFrame,
      cancelFrame: raf.cancelFrame
    });
    raf.tick();
    assert.equal(dom.focusCalls, 0);
    // The handoff gives up for good instead of grabbing focus later.
    assert.equal(raf.size, 0);
  }
});

test('focus handoff: a member who starts typing during the reveal keeps focus', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  raf.tick(); // hidden: waiting
  dom.activeElement = fakeElement(['input']);
  dom.layerVisible = true;
  raf.tick();
  assert.equal(dom.focusCalls, 0);
  assert.equal(raf.size, 0);
});

test('focus handoff: cancel (effect cleanup) stops pending retries', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  const cancel = startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  raf.tick();
  cancel();
  assert.equal(raf.size, 0);
  dom.layerVisible = true;
  raf.tick();
  assert.equal(dom.focusCalls, 0);
});

test('focus handoff: an already-focused frame is left alone', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  dom.layerVisible = true;
  dom.activeElement = frame;
  startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  raf.tick();
  assert.equal(dom.focusCalls, 0);
  assert.equal(raf.size, 0);
});

test('isRuntimeFrameRendered reads visibility (not opacity) and detachment', () => {
  assert.equal(isRuntimeFrameRendered(null), false);
  const style = { visibility: 'visible', display: 'block', opacity: '0' };
  const frame: any = {
    isConnected: true,
    ownerDocument: { defaultView: { getComputedStyle: () => style } },
    getClientRects: () => [{}]
  };
  assert.equal(isRuntimeFrameRendered(frame), true);
  style.visibility = 'hidden';
  assert.equal(isRuntimeFrameRendered(frame), false);
  style.visibility = 'visible';
  style.display = 'none';
  assert.equal(isRuntimeFrameRendered(frame), false);
  style.display = 'block';
  frame.isConnected = false;
  assert.equal(isRuntimeFrameRendered(frame), false);
  frame.isConnected = true;
  frame.checkVisibility = (opts: any) =>
    opts?.visibilityProperty === true && style.visibility !== 'hidden';
  assert.equal(isRuntimeFrameRendered(frame), true);
  style.visibility = 'hidden';
  assert.equal(isRuntimeFrameRendered(frame), false);
});

// ---- early RTC ICE candidate buffering --------------------------------------

const relayCandidate = (n: number) =>
  `candidate:${n} 1 udp 16777295 198.51.100.11 ${50000 + n} typ relay raddr 192.168.1.9 rport 40000 generation 0`;

class FakePeerConnection implements RtcPeerConnectionLike {
  iceConnectionState = 'new';
  connectionState = 'new';
  onicecandidate: ((ev: { candidate: any }) => void) | null = null;
  oniceconnectionstatechange: ((ev?: any) => void) | null = null;
  onconnectionstatechange: ((ev?: any) => void) | null = null;
  ondatachannel: ((ev: { channel: RtcDataChannelLike }) => void) | null = null;
  remoteDescriptions: RTCSessionDescriptionInit[] = [];
  addedIceCandidates: RTCIceCandidateInit[] = [];
  candidatesAtRemoteDescription = -1;
  closed = false;

  createDataChannel(label: string): RtcDataChannelLike {
    return {
      label,
      readyState: 'connecting',
      onopen: null,
      onclose: null,
      onerror: null,
      onmessage: null,
      send() {},
      close() {}
    };
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    return { type: 'offer', sdp: 'v=0\r\n' };
  }

  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: 'answer', sdp: 'v=0\r\n' };
  }

  async setLocalDescription() {}

  async setRemoteDescription(desc: RTCSessionDescriptionInit) {
    this.candidatesAtRemoteDescription = this.addedIceCandidates.length;
    this.remoteDescriptions.push(desc);
  }

  async addIceCandidate(candidate: RTCIceCandidateInit) {
    if (this.remoteDescriptions.length === 0) {
      throw new Error('InvalidStateError: no remote description');
    }
    this.addedIceCandidates.push(candidate);
  }

  close() {
    this.closed = true;
  }
}

const TURN_OK = {
  relayAvailable: true,
  transport: 'udp-relay' as const,
  iceTransportPolicy: 'relay' as const,
  iceServers: [
    {
      urls: ['turn:turn.cloudflare.com:3478?transport=udp'],
      username: 'u',
      credential: 'c'
    }
  ]
};

function createAnswerer({ hostVisible = true } = {}) {
  const pcs: FakePeerConnection[] = [];
  let turnFetchCount = 0;
  const manager = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => {
      turnFetchCount += 1;
      return TURN_OK;
    },
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    isHostVisible: () => hostVisible,
    createPeerConnection: () => {
      const pc = new FakePeerConnection();
      pcs.push(pc);
      return pc;
    }
  });
  return {
    manager,
    pcs,
    get turnFetchCount() {
      return turnFetchCount;
    }
  };
}

// 'aaa' < 'bbb', so 'aaa' offers and 'bbb' (the manager under test) answers.
const candidateSignal = (n: number, from = 'aaa', to = 'bbb') => ({
  buildId: 7,
  signal: {
    fromSessionId: from,
    targetSessionId: to,
    signalType: 'rtcIceCandidate' as const,
    payload: { candidate: relayCandidate(n), sdpMid: '0', sdpMLineIndex: 0 }
  }
});
const offerSignal = (from = 'aaa', to = 'bbb') => ({
  buildId: 7,
  signal: {
    fromSessionId: from,
    targetSessionId: to,
    signalType: 'rtcOffer' as const,
    payload: { type: 'offer', sdp: 'v=0\r\n' }
  }
});

test('ICE candidates that overtake the offer, before opt-in, are kept and added after the remote description', async () => {
  const answerer = createAnswerer();
  // Candidates first, then the offer, and only then netcode:connect.
  await answerer.manager.handleRemoteSignal(candidateSignal(1));
  await answerer.manager.handleRemoteSignal(candidateSignal(2));
  await answerer.manager.handleRemoteSignal(offerSignal());
  await answerer.manager.handleRemoteSignal(candidateSignal(3));
  // Still no TURN mint or peer connection before opt-in.
  assert.equal(answerer.turnFetchCount, 0);
  assert.equal(answerer.pcs.length, 0);

  await answerer.manager.connectPeer({
    buildId: 7,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  assert.equal(answerer.pcs.length, 1);
  const pc = answerer.pcs[0];
  assert.equal(pc.remoteDescriptions.length, 1);
  // None were added before setRemoteDescription; all three after, in order.
  assert.equal(pc.candidatesAtRemoteDescription, 0);
  assert.deepEqual(
    pc.addedIceCandidates.map((c) => c.candidate?.split(' ')[0]),
    ['candidate:1', 'candidate:2', 'candidate:3']
  );
  // Scrubbed like any other received candidate.
  assert.match(pc.addedIceCandidates[0].candidate || '', /raddr 0\.0\.0\.0/);
  answerer.manager.destroy();
});

test('ICE candidates before the offer from an opted-in peer are flushed after the offer is answered', async () => {
  const answerer = createAnswerer();
  await answerer.manager.connectPeer({
    buildId: 7,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  assert.equal(answerer.pcs.length, 0); // answerer waits for the offer
  await answerer.manager.handleRemoteSignal(candidateSignal(1));
  await answerer.manager.handleRemoteSignal(offerSignal());
  assert.equal(answerer.pcs.length, 1);
  assert.equal(answerer.pcs[0].addedIceCandidates.length, 1);
  answerer.manager.destroy();
});

test('early candidate buffer is bounded per peer and per session', async () => {
  const answerer = createAnswerer();
  for (let i = 0; i < BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES + 10; i += 1) {
    await answerer.manager.handleRemoteSignal(candidateSignal(i));
  }
  await answerer.manager.handleRemoteSignal(offerSignal());
  await answerer.manager.connectPeer({
    buildId: 7,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  assert.equal(
    answerer.pcs[0].addedIceCandidates.length,
    BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES
  );
  answerer.manager.destroy();

  // Unsolicited peers per session are capped (same cap as pending offers).
  const capped = createAnswerer();
  const strangers = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
  for (const from of strangers) {
    await capped.manager.handleRemoteSignal(candidateSignal(1, from, 'zzz'));
  }
  for (const from of strangers) {
    await capped.manager.handleRemoteSignal(offerSignal(from, 'zzz'));
  }
  const added: number[] = [];
  for (const from of strangers.slice(0, 4)) {
    await capped.manager.connectPeer({
      buildId: 7,
      sessionId: 'zzz',
      peerId: from
    });
  }
  for (const pc of capped.pcs) added.push(pc.addedIceCandidates.length);
  assert.deepEqual(added, [1, 1, 1, 1]);
  // Peers past the cap had their early candidates dropped, not buffered.
  await capped.manager.connectPeer({
    buildId: 7,
    sessionId: 'zzz',
    peerId: 'a5'
  });
  // (its first offer also hit the pending-offer cap, so it offers again)
  await capped.manager.handleRemoteSignal(offerSignal('a5', 'zzz'));
  assert.equal(capped.pcs.length, 5);
  assert.equal(capped.pcs[4].addedIceCandidates.length, 0);
  capped.manager.destroy();
});

test('unsolicited early candidates are not buffered for a hidden host', async () => {
  const answerer = createAnswerer({ hostVisible: false });
  await answerer.manager.handleRemoteSignal(candidateSignal(1));
  await answerer.manager.connectPeer({
    buildId: 7,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  await answerer.manager.handleRemoteSignal(offerSignal());
  assert.equal(answerer.pcs.length, 1);
  assert.equal(answerer.pcs[0].addedIceCandidates.length, 0);
  answerer.manager.destroy();
});

test('teardown clears early candidate buffers (bye, closePeer, closeSession, TTL)', async () => {
  const connectAndCount = async (
    answerer: ReturnType<typeof createAnswerer>
  ) => {
    await answerer.manager.handleRemoteSignal(offerSignal());
    await answerer.manager.connectPeer({
      buildId: 7,
      sessionId: 'bbb',
      peerId: 'aaa'
    });
    return answerer.pcs[answerer.pcs.length - 1].addedIceCandidates.length;
  };

  const bye = createAnswerer();
  await bye.manager.handleRemoteSignal(candidateSignal(1));
  await bye.manager.handleRemoteSignal({
    buildId: 7,
    signal: {
      fromSessionId: 'aaa',
      targetSessionId: 'bbb',
      signalType: 'rtcBye',
      payload: { reason: 'left' }
    }
  });
  assert.equal(await connectAndCount(bye), 0);
  bye.manager.destroy();

  const closedPeer = createAnswerer();
  await closedPeer.manager.handleRemoteSignal(candidateSignal(1));
  closedPeer.manager.closePeer('bbb', 'aaa');
  assert.equal(await connectAndCount(closedPeer), 0);
  closedPeer.manager.destroy();

  const closedSession = createAnswerer();
  await closedSession.manager.handleRemoteSignal(candidateSignal(1));
  closedSession.manager.closeSession('bbb');
  assert.equal(await connectAndCount(closedSession), 0);
  closedSession.manager.destroy();

  // TTL: a stale early candidate (older than ~15 s) is not added.
  let nowMs = 1_000_000;
  const pcs: FakePeerConnection[] = [];
  const timed = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => TURN_OK,
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    now: () => nowMs,
    createPeerConnection: () => {
      const pc = new FakePeerConnection();
      pcs.push(pc);
      return pc;
    }
  });
  await timed.handleRemoteSignal(candidateSignal(1));
  nowMs += 16_000;
  await timed.handleRemoteSignal(offerSignal());
  await timed.connectPeer({ buildId: 7, sessionId: 'bbb', peerId: 'aaa' });
  assert.equal(pcs.length, 1);
  assert.equal(pcs[0].addedIceCandidates.length, 0);
  timed.destroy();
});

// ---- Gate 2 follow-ups -------------------------------------------------------

test('focus handoff: a focused frame in a hidden layer is not success; retries until revealed', () => {
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  // The hidden frame already is document.activeElement (keys go nowhere).
  dom.activeElement = frame;
  startRuntimeFrameFocusHandoff({
    getFrame: () => frame,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  raf.tick();
  raf.tick();
  assert.equal(dom.focusCalls, 0);
  assert.equal(raf.size, 1, 'still retrying while the layer is hidden');
  dom.layerVisible = true;
  raf.tick();
  // Revealed and still focused: done, without a redundant focus() call.
  assert.equal(dom.focusCalls, 0);
  assert.equal(raf.size, 0);

  // A rendered but transparent (opacity 0) focused frame counts as done.
  const raf2 = createRafQueue();
  const style = { visibility: 'visible', display: 'block', opacity: '0' };
  const transparent: any = {
    isConnected: true,
    ownerDocument: { defaultView: { getComputedStyle: () => style } },
    getClientRects: () => [{}],
    focus() {
      throw new Error('should not refocus');
    }
  };
  startRuntimeFrameFocusHandoff({
    getFrame: () => transparent,
    getActiveElement: () => transparent,
    requestFrame: raf2.requestFrame,
    cancelFrame: raf2.cancelFrame
  });
  raf2.tick();
  assert.equal(raf2.size, 0);
});

test('focus handoff: a blocker before the iframe ref attaches cancels the handoff for good', () => {
  for (const blocker of [
    { active: fakeElement(['input']), modals: 0 },
    { active: fakeElement(['[role="dialog"]']), modals: 0 },
    { active: null, modals: 1 }
  ]) {
    const raf = createRafQueue();
    const { dom, frame } = createFakeDom();
    dom.layerVisible = true;
    dom.activeElement = blocker.active;
    let modals = blocker.modals;
    let attached: HTMLIFrameElement | null = null;
    startRuntimeFrameFocusHandoff({
      getFrame: () => attached,
      getActiveElement: () => dom.activeElement,
      getOpenModalCount: () => modals,
      requestFrame: raf.requestFrame,
      cancelFrame: raf.cancelFrame
    });
    raf.tick(); // no frame yet, but a blocker: give up
    assert.equal(raf.size, 0);
    // The ref attaches and the blocker clears: still no focus steal.
    attached = frame;
    dom.activeElement = null;
    modals = 0;
    raf.tick();
    assert.equal(dom.focusCalls, 0);
  }

  // Without a blocker, a late-attaching frame still gets focus.
  const raf = createRafQueue();
  const { dom, frame } = createFakeDom();
  dom.layerVisible = true;
  let attached: HTMLIFrameElement | null = null;
  startRuntimeFrameFocusHandoff({
    getFrame: () => attached,
    getActiveElement: () => dom.activeElement,
    requestFrame: raf.requestFrame,
    cancelFrame: raf.cancelFrame
  });
  raf.tick();
  assert.equal(raf.size, 1);
  attached = frame;
  raf.tick();
  assert.equal(dom.activeElement, frame);
  assert.equal(raf.size, 0);
});

function createControlledAnswerer() {
  const state = { nowMs: 1_000_000, hostVisible: true };
  const pcs: FakePeerConnection[] = [];
  const manager = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => TURN_OK,
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    isHostVisible: () => state.hostVisible,
    now: () => state.nowMs,
    createPeerConnection: () => {
      const pc = new FakePeerConnection();
      pcs.push(pc);
      return pc;
    }
  });
  const connectWithOffer = async (sessionId = 'bbb', peerId = 'aaa') => {
    await manager.handleRemoteSignal(offerSignal(peerId, sessionId));
    await manager.connectPeer({ buildId: 7, sessionId, peerId });
    return pcs[pcs.length - 1];
  };
  return { state, pcs, manager, connectWithOffer };
}

const addedIds = (pc: FakePeerConnection) =>
  pc.addedIceCandidates.map((c) => c.candidate?.split(' ')[0]);

test('unsolicited early-candidate queues cannot starve opted-in peers of the 16 slots', async () => {
  const a = createControlledAnswerer();
  // Strangers, each to a different local session (dodges the per-session
  // cap): only a small share of the budget is theirs.
  for (let i = 1; i <= 8; i += 1) {
    await a.manager.handleRemoteSignal(candidateSignal(1, 'aaa', `s${i}`));
  }
  // 12 opted-in peers still get queues (4 unsolicited + 12 = 16).
  for (let i = 1; i <= 12; i += 1) {
    await a.manager.connectPeer({ buildId: 7, sessionId: `o${i}`, peerId: 'aaa' });
    await a.manager.handleRemoteSignal(candidateSignal(1, 'aaa', `o${i}`));
  }
  // A 13th opted-in peer evicts the oldest unsolicited queue (s1).
  await a.manager.connectPeer({ buildId: 7, sessionId: 'o13', peerId: 'aaa' });
  await a.manager.handleRemoteSignal(candidateSignal(1, 'aaa', 'o13'));

  await a.manager.handleRemoteSignal(offerSignal('aaa', 'o13'));
  assert.equal(addedIds(a.pcs[a.pcs.length - 1]).length, 1);
  await a.manager.handleRemoteSignal(offerSignal('aaa', 'o1'));
  assert.equal(addedIds(a.pcs[a.pcs.length - 1]).length, 1);
  // s1 was evicted; s2 still has its candidate; s5..s8 were never queued.
  assert.equal((await a.connectWithOffer('s1', 'aaa')).addedIceCandidates.length, 0);
  assert.equal((await a.connectWithOffer('s2', 'aaa')).addedIceCandidates.length, 1);
  assert.equal((await a.connectWithOffer('s5', 'aaa')).addedIceCandidates.length, 0);
  a.manager.destroy();
});

test('a full or unsolicited early-candidate queue keeps its creation TTL; opted-in refresh is capped', async () => {
  // Full unsolicited queue: drops do not renew the expiry.
  const full = createControlledAnswerer();
  for (let i = 0; i < BUILD_RUNTIME_RTC_MAX_PENDING_CANDIDATES; i += 1) {
    await full.manager.handleRemoteSignal(candidateSignal(i));
  }
  full.state.nowMs += 10_000;
  for (let i = 0; i < 5; i += 1) {
    await full.manager.handleRemoteSignal(candidateSignal(100 + i));
  }
  full.state.nowMs += 6_000; // 16 s after creation
  assert.equal((await full.connectWithOffer()).addedIceCandidates.length, 0);
  full.manager.destroy();

  // Unsolicited queue with room: appends do not slide the expiry either.
  const sliding = createControlledAnswerer();
  await sliding.manager.handleRemoteSignal(candidateSignal(1));
  sliding.state.nowMs += 10_000;
  await sliding.manager.handleRemoteSignal(candidateSignal(2));
  sliding.state.nowMs += 6_000;
  assert.equal((await sliding.connectWithOffer()).addedIceCandidates.length, 0);
  sliding.manager.destroy();

  // Opted-in peer: appends refresh, but never past 30 s from creation.
  const run = async (finalOffsetMs: number) => {
    const o = createControlledAnswerer();
    const start = o.state.nowMs;
    await o.manager.connectPeer({ buildId: 7, sessionId: 'bbb', peerId: 'aaa' });
    for (const [n, at] of [
      [1, 0],
      [2, 10_000],
      [3, 20_000],
      [4, 28_000]
    ]) {
      o.state.nowMs = start + at;
      await o.manager.handleRemoteSignal(candidateSignal(n));
    }
    o.state.nowMs = start + finalOffsetMs;
    await o.manager.handleRemoteSignal(offerSignal());
    const count = o.pcs[0]?.addedIceCandidates.length ?? -1;
    o.manager.destroy();
    return count;
  };
  assert.equal(await run(29_000), 4);
  assert.equal(await run(31_000), 0);
});

test('a hidden host never appends to or extends an unsolicited queue', async () => {
  const a = createControlledAnswerer();
  await a.manager.handleRemoteSignal(candidateSignal(1));
  a.state.hostVisible = false;
  await a.manager.handleRemoteSignal(candidateSignal(2));
  await a.manager.handleRemoteSignal(candidateSignal(3));
  a.state.hostVisible = true;
  assert.deepEqual(addedIds(await a.connectWithOffer()), ['candidate:1']);
  a.manager.destroy();

  // An opted-in peer is not gated by visibility.
  const o = createControlledAnswerer();
  o.state.hostVisible = false;
  await o.manager.connectPeer({ buildId: 7, sessionId: 'bbb', peerId: 'aaa' });
  await o.manager.handleRemoteSignal(candidateSignal(1));
  await o.manager.handleRemoteSignal(offerSignal());
  assert.deepEqual(addedIds(o.pcs[0]), ['candidate:1']);
  o.manager.destroy();
});

test('live candidates never overtake queued candidates while they drain', async () => {
  let releaseFirst: () => void = () => {};
  let firstAddStarted: () => void = () => {};
  const firstAddSeen = new Promise<void>((resolve) => {
    firstAddStarted = resolve;
  });
  class GatedPeerConnection extends FakePeerConnection {
    calls = 0;
    async addIceCandidate(candidate: RTCIceCandidateInit) {
      this.calls += 1;
      if (this.calls === 1) {
        firstAddStarted();
        await new Promise<void>((resolve) => {
          releaseFirst = resolve;
        });
      }
      await super.addIceCandidate(candidate);
    }
  }
  const pcs: GatedPeerConnection[] = [];
  const manager = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => TURN_OK,
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: () => {},
    isViewerLoggedIn: () => true,
    createPeerConnection: () => {
      const pc = new GatedPeerConnection();
      pcs.push(pc);
      return pc;
    }
  });
  await manager.handleRemoteSignal(candidateSignal(1));
  await manager.handleRemoteSignal(candidateSignal(2));
  await manager.handleRemoteSignal(offerSignal());
  const connecting = manager.connectPeer({
    buildId: 7,
    sessionId: 'bbb',
    peerId: 'aaa'
  });
  await firstAddSeen; // drain is stuck on candidate:1
  const live = [
    manager.handleRemoteSignal(candidateSignal(3)),
    manager.handleRemoteSignal(candidateSignal(4))
  ];
  await Promise.resolve();
  assert.deepEqual(addedIds(pcs[0]), [], 'live arrivals waited in the queue');
  releaseFirst();
  await Promise.all([connecting, ...live]);
  assert.deepEqual(addedIds(pcs[0]), [
    'candidate:1',
    'candidate:2',
    'candidate:3',
    'candidate:4'
  ]);

  // After the drain, a live candidate is added at once.
  await manager.handleRemoteSignal(candidateSignal(5));
  assert.equal(addedIds(pcs[0])[4], 'candidate:5');
  manager.destroy();
});
