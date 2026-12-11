import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import {
  FEATURE_HEALTH_DETAIL_MAX,
  FEATURE_HEALTH_META_MAX_BYTES,
  buildFeatureHealthPayload,
  createFeatureHealthBeacon,
  featureHealthErrorCode,
  hasFeatureHealthAuth,
  isAllowedFeatureHealthEvent,
  postClientFeatureHealth,
  reportFeatureHealth,
  resetFeatureHealthBeaconForTests,
  sanitizeFeatureHealthDetail,
  sanitizeFeatureHealthMeta,
  setFeatureHealthTransport,
  type ClientFeatureHealthPayload
} from '../src/helpers/featureHealthBeacon';
import {
  BUILD_RUNTIME_RTC_FALLBACK_REASONS,
  createBuildRuntimeRtcTransportManager,
  rtcFallbackReasonCode,
  type RtcDataChannelLike,
  type RtcPeerConnectionLike
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeRtcTransport';

const read = (relative: string) =>
  readFileSync(join(process.cwd(), relative), 'utf8');

// Feature Health Telemetry (2.7.74): the client beacon layer.

test('only the locked (feature, outcome) pairs are allowed', () => {
  assert.equal(isAllowedFeatureHealthEvent('word_battle_screen', 'sync_error'), true);
  assert.equal(isAllowedFeatureHealthEvent('netcode_runtime', 'focus_handoff_failed'), true);
  assert.equal(isAllowedFeatureHealthEvent('guided_tour', 'target_missing'), true);
  assert.equal(isAllowedFeatureHealthEvent('spotlight_helpful', 'error'), true);
  assert.equal(isAllowedFeatureHealthEvent('ai_polish_ui', 'undone'), true);
  assert.equal(isAllowedFeatureHealthEvent('watch_challenge', 'spectate_started'), true);
  // a real outcome under the wrong feature, unknown names, prototype keys
  assert.equal(isAllowedFeatureHealthEvent('spotlight_helpful', 'applied'), false);
  assert.equal(isAllowedFeatureHealthEvent('made_up', 'error'), false);
  assert.equal(isAllowedFeatureHealthEvent('constructor', 'error'), false);
  assert.equal(isAllowedFeatureHealthEvent('__proto__', 'error'), false);
  assert.equal(isAllowedFeatureHealthEvent(null, 'error'), false);
  assert.equal(buildFeatureHealthPayload({ feature: 'made_up', outcome: 'x' }), null);
  assert.equal(buildFeatureHealthPayload(null), null);
});

test('detail is a lowercase [a-z0-9_:-] token of at most 48 characters', () => {
  assert.equal(sanitizeFeatureHealthDetail('Rehunt:Answer:http_500'), 'rehunt:answer:http_500');
  assert.equal(
    sanitizeFeatureHealthDetail('  Hello, World! <script>  '),
    'hello_world_script'
  );
  assert.equal(sanitizeFeatureHealthDetail('ai-cards-my-cards:2'), 'ai-cards-my-cards:2');
  assert.equal(sanitizeFeatureHealthDetail('___a___b___'), 'a_b');
  assert.equal(sanitizeFeatureHealthDetail(404), '404');
  assert.equal(sanitizeFeatureHealthDetail(undefined), '');
  assert.equal(sanitizeFeatureHealthDetail({ raw: 'x' }), '');
  const long = sanitizeFeatureHealthDetail('a'.repeat(47) + '_bcdef');
  assert.ok(long.length <= FEATURE_HEALTH_DETAIL_MAX);
  assert.match(long, /^[a-z0-9_:-]{0,48}$/);
  assert.ok(!long.endsWith('_'), 'a cut never leaves a dangling separator');
  // An empty detail is left off the payload entirely.
  assert.deepEqual(
    buildFeatureHealthPayload({ feature: 'spotlight_helpful', outcome: 'error', detail: '!!!' }),
    { feature: 'spotlight_helpful', outcome: 'error' }
  );
});

test('meta keeps a flat object of primitives, with strings reduced to tokens', () => {
  assert.deepEqual(
    sanitizeFeatureHealthMeta({
      'Build ID': 42,
      tour: 'AI Cards My Cards',
      ok: true,
      none: null,
      nested: { a: 1 },
      list: [1, 2],
      inf: Infinity,
      nan: Number.NaN,
      fn: () => 1
    }),
    { build_id: 42, tour: 'ai_cards_my_cards', ok: true, none: null }
  );
  assert.equal(sanitizeFeatureHealthMeta({ nested: { a: 1 } }), undefined);
  assert.equal(sanitizeFeatureHealthMeta(['a']), undefined);
  assert.equal(sanitizeFeatureHealthMeta('text'), undefined);
  const wide = Object.fromEntries(
    Array.from({ length: 20 }, (_, i) => [`k${i}`, i])
  );
  assert.equal(Object.keys(sanitizeFeatureHealthMeta(wide) || {}).length, 8);
});

test('error codes are short tokens, never message text', () => {
  assert.equal(featureHealthErrorCode({ response: { status: 500, data: { error: 'Something broke badly!' } } }), 'http_500');
  // a token-like code outside the closed list is reduced to its status
  assert.equal(featureHealthErrorCode({ response: { status: 409, data: { code: 'BATTLE_STALE' } } }), 'http_409');
  assert.equal(featureHealthErrorCode({ response: { status: 402, data: { code: 'INSUFFICIENT_COINS' } } }), 'insufficient_coins');
  assert.equal(featureHealthErrorCode({ response: { status: 400, data: { error: 'rate_limited' } } }), 'http_400');
  assert.equal(featureHealthErrorCode({ request: {} }), 'network');
  assert.equal(featureHealthErrorCode({ request: {}, code: 'ECONNABORTED' }), 'timeout');
  assert.equal(featureHealthErrorCode({ code: 'ERR_NETWORK' }), 'network');
  assert.equal(featureHealthErrorCode(new Error('boom')), '');
  assert.equal(featureHealthErrorCode(undefined), '');
});

test('normalized handleError errors map to http_<status>, network, or a known code', () => {
  // AppContext handleError: { status, message, code } for a server answer
  assert.equal(featureHealthErrorCode({ status: 404, message: 'Not here, kid' }), 'http_404');
  assert.equal(featureHealthErrorCode({ status: 429, message: 'x', code: 'rate_limited' }), 'rate_limited');
  assert.equal(featureHealthErrorCode({ status: 503, message: 'x', code: 'Some prose code!' }), 'http_503');
  // { status: 500, isTransportError: true } never got an HTTP answer
  assert.equal(featureHealthErrorCode({ status: 500, message: 'Network Error', isTransportError: true }), 'network');
  // never a bogus or non-integer status, never the message
  assert.equal(featureHealthErrorCode({ status: 9999, message: 'x' }), '');
  assert.equal(featureHealthErrorCode({ status: '500', message: 'x' }), '');
  assert.equal(featureHealthErrorCode({ message: 'battle_prepare_timeout' }), '');
});

test('serialized meta never exceeds 512 bytes', () => {
  const wide = Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [`k${i}_${'x'.repeat(28)}`, 'y'.repeat(60)])
  );
  const clean = sanitizeFeatureHealthMeta(wide);
  assert.ok(clean);
  assert.ok(JSON.stringify(clean).length <= FEATURE_HEALTH_META_MAX_BYTES);
  assert.ok(Object.keys(clean).length < 8, 'keys past the cap are dropped');
  const payload = buildFeatureHealthPayload({
    feature: 'guided_tour',
    outcome: 'started',
    meta: wide
  });
  assert.ok(JSON.stringify(payload?.meta).length <= FEATURE_HEALTH_META_MAX_BYTES);
});

test('a logged-out viewer never uses up a cooldown key or the session budget', () => {
  let authed = false;
  let count = 0;
  const beacon = createFeatureHealthBeacon({
    getSender: () => () => {
      count += 1;
    },
    isAuthorized: () => authed,
    maxPerSession: 3
  });
  const event = { feature: 'spotlight_helpful', outcome: 'error', detail: 'mark' } as const;
  for (let i = 0; i < 10; i += 1) assert.equal(beacon.report(event), false);
  assert.equal(count, 0);
  authed = true;
  // the same key is not on cooldown, and the budget is untouched
  assert.equal(beacon.report(event), true);
  assert.equal(beacon.report({ ...event, detail: 'unmark' }), true);
  assert.equal(beacon.report({ ...event, detail: 'x' }), true);
  assert.equal(beacon.report({ ...event, detail: 'y' }), false);
  assert.equal(count, 3);
});

test('attemptKey dedupes once per attempt, not by the 60 s cooldown, under the session cap', () => {
  let count = 0;
  const beacon = createFeatureHealthBeacon({
    getSender: () => () => {
      count += 1;
    },
    now: () => 0,
    maxPerSession: 4
  });
  const fallback = {
    feature: 'netcode_runtime',
    outcome: 'ws_fallback',
    detail: 'ice_timeout'
  } as const;
  assert.equal(beacon.report({ ...fallback, attemptKey: 'a|b|1' }), true);
  assert.equal(beacon.report({ ...fallback, attemptKey: 'a|b|1' }), false);
  // a distinct match within the same second still counts
  assert.equal(beacon.report({ ...fallback, attemptKey: 'a|c|2' }), true);
  // without an attemptKey the identical key is on cooldown as before
  assert.equal(beacon.report(fallback), true);
  assert.equal(beacon.report(fallback), false);
  assert.equal(beacon.report({ ...fallback, attemptKey: 'a|d|3' }), true);
  // the hard cap still holds
  assert.equal(beacon.report({ ...fallback, attemptKey: 'a|e|4' }), false);
  assert.equal(count, 4);
  // the attempt key is local: never on the wire
  assert.equal(
    'attemptKey' in (buildFeatureHealthPayload({ ...fallback, attemptKey: 'x' }) || {}),
    false
  );
});

test('reportFeatureHealth posts directly through the registered transport, auth read at dispatch', async () => {
  resetFeatureHealthBeaconForTests();
  let token: string | null = null;
  const calls: Array<{ url: string; init: any }> = [];
  setFeatureHealthTransport({
    url: 'https://api.test/telemetry/client-event',
    auth: () => ({ headers: { authorization: token, 'x-twinkle-device-id': 'd1' } }),
    fetchImpl: (async (url: string, init: any) => {
      calls.push({ url, init });
      return { ok: true };
    }) as unknown as typeof fetch
  });
  try {
    assert.equal(hasFeatureHealthAuth(), false);
    for (let i = 0; i < 80; i += 1) {
      reportFeatureHealth({ feature: 'ai_polish_ui', outcome: 'error', detail: `subject:${i}` });
    }
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(calls.length, 0, 'logged out: no request, nothing queued');
    token = 'token-1';
    assert.equal(hasFeatureHealthAuth(), true);
    reportFeatureHealth({ feature: 'ai_polish_ui', outcome: 'error', detail: 'subject:0' });
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(calls.length, 1, 'logged-out events never leak into the later login');
    assert.equal(calls[0].url, 'https://api.test/telemetry/client-event');
    assert.equal(calls[0].init.keepalive, true);
    assert.equal(calls[0].init.headers.authorization, 'token-1');
    assert.deepEqual(JSON.parse(calls[0].init.body), {
      feature: 'ai_polish_ui',
      outcome: 'error',
      detail: 'subject:0'
    });
  } finally {
    setFeatureHealthTransport(null);
    resetFeatureHealthBeaconForTests();
  }
});

test('the beacon never goes through a lazy helper chunk (no importWithRecovery reload)', () => {
  const beacon = read('src/helpers/featureHealthBeacon.ts');
  assert.doesNotMatch(beacon, /^import /m, 'the beacon module imports nothing');
  assert.doesNotMatch(beacon, /importWithRecovery\(|lazyImportHelpers'|import\(/);
  const index = read('src/contexts/requestHelpers/index.ts');
  assert.match(index, /setFeatureHealthTransport\(\{ url: `\$\{URL\}\/telemetry\/client-event`, auth \}\)/);
  assert.doesNotMatch(index, /getLazyHelper\('recordClientFeatureHealth'\)/);
  assert.doesNotMatch(index, /setFeatureHealthSender/);
  // still registered, so requestHelperRegistry stays satisfied
  assert.match(index, /'recordClientFeatureHealth'/);
  const user = read('src/contexts/requestHelpers/user.ts');
  assert.match(user, /async recordClientFeatureHealth\([\s\S]*?postClientFeatureHealth\(/);
});

test('the beacon dedupes per feature/outcome/detail within the cooldown', () => {
  let clock = 1_000;
  const sent: ClientFeatureHealthPayload[] = [];
  const beacon = createFeatureHealthBeacon({
    getSender: () => (payload) => {
      sent.push(payload);
    },
    now: () => clock,
    cooldownMs: 60_000
  });
  const event = {
    feature: 'word_battle_screen',
    outcome: 'sync_error',
    detail: 'battle:continue'
  } as const;
  assert.equal(beacon.report(event), true);
  assert.equal(beacon.report(event), false);
  // a different detail is a different key
  assert.equal(beacon.report({ ...event, detail: 'rehunt:continue' }), true);
  clock += 59_999;
  assert.equal(beacon.report(event), false);
  clock += 1;
  assert.equal(beacon.report(event), true);
  assert.equal(sent.length, 3);
  assert.deepEqual(sent[0], {
    feature: 'word_battle_screen',
    outcome: 'sync_error',
    detail: 'battle:continue'
  });
  // disallowed events never reach the sender or use up the cooldown
  assert.equal(
    beacon.report({ feature: 'ai_polish_ui', outcome: 'nope' } as any),
    false
  );
  assert.equal(sent.length, 3);
});

test('the beacon has a per-session ceiling so nothing can spam the endpoint', () => {
  let clock = 0;
  let count = 0;
  const beacon = createFeatureHealthBeacon({
    getSender: () => () => {
      count += 1;
    },
    now: () => clock,
    cooldownMs: 1,
    maxPerSession: 5
  });
  for (let i = 0; i < 50; i += 1) {
    clock += 10;
    beacon.report({ feature: 'netcode_runtime', outcome: 'stall_detected' });
  }
  assert.equal(count, 5);
});

test('the beacon is silent with no sender, a throwing sender, or a rejecting one', async () => {
  const none = createFeatureHealthBeacon({ getSender: () => null });
  assert.equal(none.report({ feature: 'spotlight_helpful', outcome: 'error' }), false);

  const throwing = createFeatureHealthBeacon({
    getSender: () => () => {
      throw new Error('sender exploded');
    }
  });
  assert.doesNotThrow(() =>
    throwing.report({ feature: 'spotlight_helpful', outcome: 'error' })
  );

  let unhandled = 0;
  const onUnhandled = () => {
    unhandled += 1;
  };
  process.on('unhandledRejection', onUnhandled);
  try {
    const rejecting = createFeatureHealthBeacon({
      getSender: () => () => Promise.reject(new Error('404'))
    });
    assert.equal(
      rejecting.report({ feature: 'ai_polish_ui', outcome: 'error', detail: 'subject' }),
      true
    );
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.equal(unhandled, 0);
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

function fakeFetch(respond: () => Promise<any>) {
  const calls: Array<{ url: string; init: any }> = [];
  const impl = ((url: string, init: any) => {
    calls.push({ url, init });
    return respond();
  }) as unknown as typeof fetch;
  return { calls, impl };
}

const payload = {
  feature: 'guided_tour',
  outcome: 'step_viewed',
  detail: 'forge-recipes:3',
  meta: { step: 3, steps: 4 }
};

test('logged-out viewers make no network call at all', async () => {
  for (const auth of [
    () => ({ headers: { authorization: null } }),
    () => ({ headers: { authorization: '' } }),
    () => ({ headers: {} }),
    () => ({}),
    () => null
  ]) {
    const { calls, impl } = fakeFetch(async () => ({ ok: true }));
    const result = await postClientFeatureHealth({
      auth: auth as any,
      url: 'https://api.test/telemetry/client-event',
      payload,
      fetchImpl: impl
    });
    assert.equal(result, false);
    assert.equal(calls.length, 0);
  }
});

test('a signed-in viewer posts the sanitized payload once with auth headers', async () => {
  const { calls, impl } = fakeFetch(async () => ({ ok: true }));
  const result = await postClientFeatureHealth({
    auth: () => ({
      headers: {
        authorization: 'token-1',
        'x-twinkle-device-id': 'device-1',
        'x-twinkle-client-version': '2.7.74'
      }
    }),
    url: 'https://api.test/telemetry/client-event',
    payload: { ...payload, detail: 'Forge Recipes:3' },
    fetchImpl: impl
  });
  assert.equal(result, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.test/telemetry/client-event');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.keepalive, true);
  assert.equal(calls[0].init.headers.authorization, 'token-1');
  assert.equal(calls[0].init.headers['x-twinkle-device-id'], 'device-1');
  assert.deepEqual(JSON.parse(calls[0].init.body), {
    feature: 'guided_tour',
    outcome: 'step_viewed',
    detail: 'forge_recipes:3',
    meta: { step: 3, steps: 4 }
  });
});

test('failures are swallowed: 404 mid-deploy, network errors, a throwing auth', async () => {
  const auth = () => ({ headers: { authorization: 'token-1' } });
  const url = 'https://api.test/telemetry/client-event';

  const notFound = fakeFetch(async () => ({ ok: false, status: 404 }));
  assert.equal(
    await postClientFeatureHealth({ auth, url, payload, fetchImpl: notFound.impl }),
    false
  );
  assert.equal(notFound.calls.length, 1, 'no retry on 404');

  const offline = fakeFetch(() => Promise.reject(new TypeError('Failed to fetch')));
  assert.equal(
    await postClientFeatureHealth({ auth, url, payload, fetchImpl: offline.impl }),
    false
  );

  const syncThrow = (() => {
    throw new Error('sync boom');
  }) as unknown as typeof fetch;
  assert.equal(
    await postClientFeatureHealth({ auth, url, payload, fetchImpl: syncThrow }),
    false
  );

  assert.equal(
    await postClientFeatureHealth({
      auth: () => {
        throw new Error('storage blocked');
      },
      url,
      payload,
      fetchImpl: offline.impl
    }),
    false
  );

  // a payload outside the allowlist is never sent
  const bad = fakeFetch(async () => ({ ok: true }));
  assert.equal(
    await postClientFeatureHealth({
      auth,
      url,
      payload: { feature: 'spotlight_helpful', outcome: 'applied' },
      fetchImpl: bad.impl
    }),
    false
  );
  assert.equal(bad.calls.length, 0);
});

// ---- netcode_runtime: RTC fallback health ----------------------------------

class HealthDataChannel implements RtcDataChannelLike {
  label: string;
  readyState = 'connecting';
  onopen: ((ev?: any) => void) | null = null;
  onclose: ((ev?: any) => void) | null = null;
  onerror: ((ev?: any) => void) | null = null;
  onmessage: ((ev: { data: any }) => void) | null = null;
  constructor(label: string) {
    this.label = label;
  }
  send() {}
  close() {
    this.readyState = 'closed';
  }
}

class HealthPeerConnection implements RtcPeerConnectionLike {
  iceConnectionState = 'new';
  connectionState = 'new';
  onicecandidate: ((ev: { candidate: any }) => void) | null = null;
  oniceconnectionstatechange: ((ev?: any) => void) | null = null;
  onconnectionstatechange: ((ev?: any) => void) | null = null;
  ondatachannel: ((ev: { channel: RtcDataChannelLike }) => void) | null = null;
  channels: HealthDataChannel[] = [];
  constructor(private failOffer = false) {}
  createDataChannel(label: string) {
    const dc = new HealthDataChannel(label);
    this.channels.push(dc);
    return dc;
  }
  async createOffer(): Promise<RTCSessionDescriptionInit> {
    if (this.failOffer) throw new Error('raw error text from the browser');
    return { type: 'offer', sdp: 'v=0\r\n' };
  }
  async createAnswer(): Promise<RTCSessionDescriptionInit> {
    return { type: 'answer', sdp: 'v=0\r\n' };
  }
  async setLocalDescription() {}
  async setRemoteDescription() {}
  async addIceCandidate() {}
  setIce(state: string) {
    this.iceConnectionState = state;
    this.oniceconnectionstatechange?.();
  }
  close() {}
}

const HEALTH_TURN = {
  relayAvailable: true,
  transport: 'udp-relay' as const,
  iceTransportPolicy: 'relay' as const,
  iceServers: [
    { urls: ['turn:turn.cloudflare.com:3478?transport=udp'], username: 'u', credential: 'c' }
  ]
};

function createHealthManager({
  failOffer = false,
  turn = HEALTH_TURN as any,
  loggedIn = true,
  active = () => true
}: {
  failOffer?: boolean;
  turn?: any;
  loggedIn?: boolean;
  active?: (sessionId: string) => boolean;
} = {}) {
  const health: Array<{ event: string; reason?: string; attemptId: number; peerId: string }> = [];
  const transports: Array<{ transport: string; reason: string }> = [];
  const pcs: HealthPeerConnection[] = [];
  const manager = createBuildRuntimeRtcTransportManager({
    fetchIceServers: async () => turn,
    sendSignal: async () => {},
    onDatagram: () => {},
    onTransportChange: ({ transport, reason }) => transports.push({ transport, reason }),
    onLinkHealth: ({ event, reason, attemptId, peerId }) =>
      health.push({ event, ...(reason ? { reason } : {}), attemptId, peerId }),
    isViewerLoggedIn: () => loggedIn,
    isSessionActive: active,
    handshakeTimeoutMs: 5,
    createPeerConnection: () => {
      const pc = new HealthPeerConnection(failOffer);
      pcs.push(pc);
      return pc;
    }
  });
  return { manager, health, transports, pcs };
}

const fallbacks = (health: Array<{ event: string }>) =>
  health.filter((h) => h.event === 'ws_fallback');

test('fallback reasons are a closed allowlist; peer or arbitrary text maps to nothing', () => {
  assert.equal(rtcFallbackReasonCode('ice-handshake-timeout'), 'ice_timeout');
  assert.equal(rtcFallbackReasonCode('offer-failed'), 'offer_failed');
  assert.equal(rtcFallbackReasonCode('ice-failed'), 'ice_failed');
  assert.equal(rtcFallbackReasonCode('conn-failed'), 'ice_failed');
  assert.equal(rtcFallbackReasonCode('relay-unavailable'), 'relay_unavailable');
  assert.equal(rtcFallbackReasonCode('datachannel-error'), 'channel_error');
  assert.equal(rtcFallbackReasonCode('ice-disconnected-timeout'), 'peer_timeout');
  for (const normal of [
    'datachannel-closed',
    'ice-closed',
    'conn-closed',
    'peer-bye',
    'client-disconnect',
    'frame-retired',
    'sessions-left',
    'session-closed',
    'manager-destroyed',
    'replaced-by-offer',
    'guest-viewer',
    'my name is <script>',
    undefined
  ]) {
    assert.equal(rtcFallbackReasonCode(normal), null, String(normal));
  }
  for (const code of BUILD_RUNTIME_RTC_FALLBACK_REASONS) {
    assert.match(code, /^[a-z_]{1,24}$/);
  }
});

test('an ICE handshake timeout before the channel opens reports ws_fallback once, websocket to websocket', async () => {
  const { manager, health, transports } = createHealthManager();
  await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.deepEqual(
    fallbacks(health).map((h) => h.reason),
    ['ice_timeout']
  );
  // the SDK notification is unchanged: no websocket -> websocket transport event
  assert.deepEqual(transports, []);
  manager.destroy();
});

test('an offer that fails reports offer_failed with a local code, never the error text', async () => {
  const { manager, health } = createHealthManager({ failOffer: true });
  const result = await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  assert.equal(result.fallbackReason, 'offer-failed');
  assert.deepEqual(fallbacks(health).map((h) => h.reason), ['offer_failed']);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(fallbacks(health).length, 1, 'once per connection attempt');
  manager.destroy();
});

test('relay unavailable reports relay_unavailable; a guest viewer reports nothing', async () => {
  const noRelay = createHealthManager({
    turn: { relayAvailable: false, iceServers: [], fallbackReason: 'peer said <b>hi</b>' }
  });
  await noRelay.manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  // the server's own fallbackReason never goes out, only the closed code
  assert.deepEqual(fallbacks(noRelay.health), [
    { event: 'ws_fallback', reason: 'relay_unavailable', attemptId: 1, peerId: 'bbb' }
  ]);
  const unavailable = createHealthManager({ turn: { relayAvailable: false, iceServers: [] } });
  await unavailable.manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  assert.deepEqual(fallbacks(unavailable.health).map((h) => h.reason), ['relay_unavailable']);
  const guest = createHealthManager({ loggedIn: false });
  await guest.manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  assert.deepEqual(fallbacks(guest.health), []);
});

test('normal teardown never reports ws_fallback: bye, close, client disconnect, frame retired, unmount', async () => {
  for (const end of [
    'datachannel-closed',
    'peer-bye',
    'client-disconnect',
    'frame-retired',
    'unmount'
  ] as const) {
    const { manager, health, pcs, transports } = createHealthManager();
    await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
    const pc = pcs[0];
    pc.setIce('connected');
    pc.channels[0].readyState = 'open';
    pc.channels[0].onopen?.();
    if (end === 'datachannel-closed') pc.channels[0].onclose?.();
    if (end === 'peer-bye') {
      await manager.handleRemoteSignal({
        buildId: 7,
        signal: {
          fromSessionId: 'bbb',
          targetSessionId: 'aaa',
          signalType: 'rtcBye',
          // a peer-supplied reason that LOOKS like a failure is never trusted
          payload: { reason: 'ice-handshake-timeout' }
        }
      });
    }
    if (end === 'client-disconnect') manager.closePeer('aaa', 'bbb', 'client-disconnect');
    if (end === 'frame-retired') manager.closeSession('aaa', 'frame-retired');
    if (end === 'unmount') {
      // useHostBridge unmount: leaveAllWorldSessions() then destroy()
      manager.closeSession('aaa', 'sessions-left');
      manager.destroy();
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(fallbacks(health), [], end);
    assert.deepEqual(
      health.map((h) => h.event),
      ['rtc_connected', 'turn_relay_connected'],
      end
    );
    // SDK transport notifications are unchanged (open, then back to websocket)
    assert.equal(transports[0].transport, 'udp-relay', end);
    if (end !== 'unmount') assert.equal(transports.at(-1)?.transport, 'websocket', end);
  }
});

test('ICE failing during an active match reports ice_failed once for that attempt', async () => {
  const { manager, health, pcs } = createHealthManager();
  await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  const pc = pcs[0];
  pc.setIce('connected');
  pc.channels[0].readyState = 'open';
  pc.channels[0].onopen?.();
  pc.setIce('failed');
  pc.channels[0].onerror?.();
  assert.deepEqual(fallbacks(health).map((h) => h.reason), ['ice_failed']);
  manager.destroy();
});

test('a session that is no longer active never reports a fallback', async () => {
  let active = true;
  const { manager, health, pcs } = createHealthManager({ active: () => active });
  await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  active = false;
  pcs[0].setIce('failed');
  assert.deepEqual(fallbacks(health), []);
  manager.destroy();
});

test('each connection attempt has its own id, so distinct matches all count', async () => {
  const { manager, health } = createHealthManager({ failOffer: true });
  await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  await manager.connectPeer({ buildId: 7, sessionId: 'aaa', peerId: 'bbb' });
  const ids = fallbacks(health).map((h) => h.attemptId);
  assert.equal(ids.length, 2);
  assert.notEqual(ids[0], ids[1]);
  manager.destroy();
});

test('the host reports ws_fallback only from onLinkHealth, never from onTransportChange', () => {
  const source = read('src/containers/Build/PreviewPanel/hooks/useHostBridge.ts');
  const transportBlock = source.slice(
    source.indexOf('onTransportChange: ({ sessionId, peerId, transport, reason })'),
    source.indexOf("type: 'netcode:transport'")
  );
  assert.ok(transportBlock.length > 0);
  assert.doesNotMatch(transportBlock, /reportFeatureHealth/);
  assert.match(source, /attemptKey: perAttempt \? `\$\{sessionId\}\|\$\{peerId\}\|\$\{attemptId\}` : null/);
});

// ---- UI call sites ----------------------------------------------------------

test('watch_challenge counts real Watch and Challenge actions only', () => {
  const source = read('src/helpers/hooks/useSocialWalkups.ts');
  assert.match(source, /let isChallenge = intent !== 'watch' && args\.verb === 'challenge';/);
  assert.match(source, /if \(isChallenge\) reportChallengeClicked\(healthDetail\);/);
  // a Watch whose host is gone is never a challenge_error
  assert.match(source, /if \(challengeHealthDetail\) \{\s*reportChallengeError\(challengeHealthDetail, notice\.kind\);/);
  // a failed in-place challenge
  assert.match(source, /challengeHealthDetail && result\.outcome !== 'later'/);
  // spectate_started only right before the watch navigation
  assert.match(
    source,
    /if \(intent === 'watch' && canTarget && visit\.status === 'watch'\) \{\s*reportFeatureHealth\(\{\s*feature: 'watch_challenge',\s*outcome: 'spectate_started',[\s\S]{0,80}\}\);\s*\}\s*navigate\(`\/app\/\$\{buildId\}`/
  );
  assert.match(read('src/components/Notification/TodayStats/LiveNow.tsx'), /verb: action\.verb/);
  assert.match(read('src/components/SocialJoinActions.tsx'), /primaryJoinAction\(joinable\)\?\.verb/);
});

test('guided_tour reports a terminal outcome at most once, only after started', () => {
  const source = read('src/containers/App/WebsiteAgentSpotlight.tsx');
  assert.match(
    source,
    /if \(tour\.started && !tour\.closed && !tour\.healthEnded\) \{\s*tour\.healthEnded = true;\s*reportGuideTour\(tour, outcome, detail\);/
  );
  // a replaced visible tour ends as dismissed:replaced
  assert.match(source, /endGuideTour\(\s*replaced,\s*'dismissed',[\s\S]{0,120}:replaced`/);
  // every terminal report goes through endGuideTour
  assert.equal(source.match(/reportGuideTour\(tour, '(completed|dismissed)'/g), null);
});

test('error beacons never fire after the battle or composer closed', () => {
  const battle = read('src/containers/Chat/Body/Collect/Vocabulary/WordBattle/BattleScreen.tsx');
  assert.match(
    battle,
    /console\.error\(error\);\s*\/\/ Closed while the answer was in flight[^\n]*\n\s*if \(!mounted\.current\) return;\s*setErrorText\('The connection fizzled/
  );
  const provenance = read('src/helpers/hooks/useWritingProvenance.ts');
  assert.match(provenance, /useEffect\(\s*\(\) => \(\) => \{\s*generation\.current\+\+;\s*\},\s*\[\]\s*\)/);
  // both subject composers report polish health
  for (const file of [
    'src/components/Subjects/SubjectInputForm.tsx',
    'src/containers/Home/TopMenu/InputPanel/InputModal/SubjectInput/index.tsx'
  ]) {
    assert.match(read(file), /healthDetail: 'subject'/, file);
  }
});
