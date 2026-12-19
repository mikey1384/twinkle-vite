import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLiteHostOutboundUrl,
  createLiteHostTelemetry,
  detectLiteHostSurface,
  LITE_HOST_FUNNEL_BITS,
  LITE_HOST_MILESTONE_SHIFT,
  sanitizeReferrerOrigin,
  sanitizeTelemetryMessage,
  sanitizeTelemetryPathname,
  sanitizeTelemetrySource
} from '../src/liteHost/telemetry';
import { USER_ACTIVITY_INPUT_EVENT } from '../src/helpers/userActivity';

class FakeEventTarget {
  private listeners = new Map<string, Set<(...args: any[]) => void>>();

  addEventListener(type: string, fn: (...args: any[]) => void) {
    let set = this.listeners.get(type);
    if (!set) {
      set = new Set();
      this.listeners.set(type, set);
    }
    set.add(fn);
  }

  removeEventListener(type: string, fn: (...args: any[]) => void) {
    this.listeners.get(type)?.delete(fn);
  }

  dispatch(type: string, event: any = {}) {
    for (const fn of this.listeners.get(type) || []) {
      fn(event);
    }
  }
}

test('LiteHost outbound URL appends non-PII attribution params for custom domains vs lumine subdomains', () => {
  assert.equal(detectLiteHostSurface('redsquareadventure.com', 'lumine.app'), 'custom_domain');
  assert.equal(detectLiteHostSurface('math-lab.lumine.app', 'lumine.app'), 'lumine_subdomain');
  assert.equal(
    buildLiteHostOutboundUrl(
      'https://www.twin-kle.com/app/2',
      { buildId: 2, root: 'lumine.app' },
      'redsquareadventure.com'
    ),
    'https://www.twin-kle.com/app/2?from=lumine_host&build=2&surface=custom_domain'
  );
  assert.equal(
    buildLiteHostOutboundUrl(
      'https://www.twin-kle.com/build',
      { buildId: 2460, root: 'lumine.app' },
      'math-lab.lumine.app'
    ),
    'https://www.twin-kle.com/build?from=lumine_host&build=2460&surface=lumine_subdomain'
  );
});

test('telemetry sanitizers strip paths/queries/tokens/emails before leaving browser', () => {
  assert.equal(
    sanitizeReferrerOrigin('https://www.google.com/search?q=private+query'),
    'https://www.google.com'
  );
  assert.equal(sanitizeReferrerOrigin('javascript:alert(1)'), '');
  const msg = sanitizeTelemetryMessage(
    'Boom at https://example.com/secret?token=abc bearer secret1234567890 kid@example.com'
  );
  assert.ok(!msg.includes('example.com'));
  assert.ok(!msg.includes('secret1234567890'));
  assert.ok(!msg.includes('kid@example.com'));
  assert.equal(sanitizeTelemetrySource('https://b2.run.lumine.app/v3/main.js?foo=1', 88), 'main.js:88');
  assert.equal(sanitizeTelemetryPathname('/level-2/boss/?secret=1#top'), '/level-2/boss');
  assert.equal(
    sanitizeTelemetryPathname('/room/550e8400-e29b-41d4-a716-446655440000/play'),
    '/room/:id/play'
  );
  assert.equal(
    sanitizeTelemetryPathname('/session/deadbeef0123456789abcdef'),
    '/session/:id'
  );
  assert.equal(
    sanitizeTelemetryPathname('/users/kid%40example.com/play%3Fsecret=1%23hash'),
    '/users/:email/play'
  );
  const emojiBoundary = `/${'g'.repeat(62)}🚀extra`;
  const cappedEmoji = sanitizeTelemetryPathname(emojiBoundary);
  assert.equal(Array.from(cappedEmoji).length, 64);
  assert.ok(cappedEmoji.endsWith('🚀'));
  assert.equal(cappedEmoji, cappedEmoji.toWellFormed());
  assert.equal(sanitizeTelemetryPathname('/hello/\uD83Dworld'), '/hello/world');
  assert.ok(
    sanitizeTelemetryPathname('/' + 'a'.repeat(120)).length <= 64
  );
});

test('LiteHost telemetry lifecycle: memory-only visitToken, zero-preflight text/plain pulses, SDK activity/health/errors, and pagehide end', async () => {
  let currentNow = 1_700_000_000_000;
  let currentPerf = 420;
  const winTarget = new FakeEventTarget();
  const docTarget = new FakeEventTarget();

  const fakeWin: any = Object.assign(winTarget, {
    location: {
      hostname: 'redsquareadventure.com',
      pathname: '/level-2/boss',
      search: '?utm_source=Kakao_Share'
    }
  });
  const fakeDoc: any = Object.assign(docTarget, {
    visibilityState: 'visible',
    referrer: 'https://m.search.naver.com/search.naver?query=red+square'
  });
  const fakeNav: any = { webdriver: false };

  const fetchCalls: Array<{ url: string; init: RequestInit }> = [];
  const beaconCalls: Array<{ url: string; body: string }> = [];
  const fakeFetch: any = async (url: string, init: RequestInit = {}) => {
    fetchCalls.push({ url, init });
    if (url.endsWith('/site-telemetry/start')) {
      return {
        ok: true,
        status: 200,
        json: async () => ({ token: 'signed-visit-token-abc' })
      };
    }
    return { ok: true, status: 204, json: async () => ({}) };
  };
  const fakeSendBeacon = (url: string, data?: BodyInit | null) => {
    beaconCalls.push({ url, body: data instanceof Blob ? 'blob' : String(data || '') });
    return true;
  };

  const telemetry = createLiteHostTelemetry({
    config: {
      buildId: 2,
      versionId: 9,
      apiOrigin: 'https://api.twinkle.network',
      root: 'lumine.app'
    },
    getAccessToken: async () => 'jwt-app-pass',
    deps: {
      fetchImpl: fakeFetch,
      sendBeaconImpl: fakeSendBeacon,
      nowMs: () => currentNow,
      perfNowMs: () => currentPerf,
      win: fakeWin,
      doc: fakeDoc,
      nav: fakeNav
    }
  });

  telemetry.start();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(fetchCalls.length, 1);
  assert.equal(fetchCalls[0].url, 'https://api.twinkle.network/build/2/site-telemetry/start');
  assert.equal((fetchCalls[0].init.headers as any).authorization, 'jwt-app-pass');
  const startBody = JSON.parse(String(fetchCalls[0].init.body));
  assert.equal(startBody.host, 'redsquareadventure.com');
  assert.equal(startBody.versionId, 9);
  assert.equal(startBody.referrer, 'https://m.search.naver.com'); // query stripped!
  assert.equal(startBody.utmSource, 'Kakao_Share');
  assert.equal(startBody.pathname, '/level-2/boss');
  assert.equal(startBody.pathDepth, 2);
  assert.equal(startBody.webdriver, false);

  // Runtime observation: booted + 1 JS error (deduped)
  telemetry.recordRuntimeObservation({
    buildId: 2,
    codeSignature: null,
    updatedAt: currentNow,
    health: {
      booted: true,
      meaningfulRender: true,
      gameLike: true,
      headingCount: 1,
      buttonCount: 2,
      formCount: 0,
      viewportOverflowY: 0,
      viewportOverflowX: 0,
      visibleTextSample: null,
      interactionStatus: 'idle',
      interactionTargetLabel: null,
      interactionSteps: [],
      gameplayTelemetry: null,
      observedAt: currentNow
    },
    issues: [
      {
        kind: 'error',
        message: 'Uncaught ReferenceError: score is not defined',
        stack: null,
        filename: 'https://b2.run.lumine.app/v9/game.js',
        lineNumber: 77,
        columnNumber: 5,
        createdAt: currentNow,
        previewNonce: null
      }
    ]
  });

  // Advance 12s and fire SDK iframe input -> immediate first-engagement pulse!
  currentNow += 12_000;
  winTarget.dispatch(USER_ACTIVITY_INPUT_EVENT);

  assert.equal(fetchCalls.length, 2);
  assert.equal(fetchCalls[1].url, 'https://api.twinkle.network/build/2/site-telemetry/pulse');
  assert.equal(fetchCalls[1].init.keepalive, true);
  assert.equal((fetchCalls[1].init.headers as any)['content-type'], 'text/plain');
  assert.equal((fetchCalls[1].init.headers as any).authorization, undefined);
  const pulse1 = JSON.parse(String(fetchCalls[1].init.body));
  assert.equal(pulse1.token, 'signed-visit-token-abc');
  assert.equal(pulse1.activeSeconds, 12);
  assert.equal(pulse1.engaged, true);
  assert.equal(pulse1.booted, true);
  assert.equal(pulse1.bootMs, 420);
  assert.equal(pulse1.errors.length, 1);
  assert.equal(pulse1.errors[0].sourceSample, 'game.js:77');

  // Track badge open + outbound click -> outbound triggers immediate pulse
  telemetry.trackFunnel('badge_open');
  telemetry.trackFunnel('click_open_on_twinkle');
  assert.equal(fetchCalls.length, 3);
  const pulse2 = JSON.parse(String(fetchCalls[2].init.body));
  assert.equal(
    pulse2.funnelFlags,
    LITE_HOST_FUNNEL_BITS.badge_open | LITE_HOST_FUNNEL_BITS.click_open_on_twinkle
  );
  assert.equal(pulse2.errors, undefined); // already flushed

  // Advance 30s, hide tab -> pauses dwell & pulses; advance 60s while hidden -> not counted; pagehide -> synchronous sendBeacon end
  currentNow += 30_000;
  fakeDoc.visibilityState = 'hidden';
  docTarget.dispatch('visibilitychange');
  const hiddenPulse = fetchCalls[fetchCalls.length - 1];
  assert.equal(hiddenPulse.url, 'https://api.twinkle.network/build/2/site-telemetry/pulse');
  assert.equal(JSON.parse(String(hiddenPulse.init.body)).activeSeconds, 42);

  currentNow += 60_000;
  winTarget.dispatch('pagehide');
  assert.equal(beaconCalls.length, 1);
  assert.equal(beaconCalls[0].url, 'https://api.twinkle.network/build/2/site-telemetry/end');

  // Duplicate pagehide does not re-send end
  winTarget.dispatch('pagehide');
  assert.equal(beaconCalls.length, 1);

  telemetry.destroy();
});

test('embedded Showcase reports one rendered, foreground runtime interaction', () => {
  const messages: unknown[] = [];
  const win = Object.assign(new FakeEventTarget(), {
    parent: {postMessage: (...args: unknown[]) => messages.push(args)}, location:{hostname:'game.example',pathname:'/',search:''}
  });
  const doc = Object.assign(new FakeEventTarget(), {referrer:'https://www.twinkle.network/showcase',visibilityState:'visible'});
  const telemetry = createLiteHostTelemetry({
    config:{buildId:1,versionId:1,apiOrigin:'https://api.example',root:'lumine.app'},
    getAccessToken: async ()=>'',
    deps:{win:win as unknown as Window,doc:doc as unknown as Document,fetchImpl:async()=>new Response(null,{status:204})}
  });
  telemetry.start();
  try {
    win.dispatch(USER_ACTIVITY_INPUT_EVENT);
    telemetry.recordRuntimeObservation({health:{meaningfulRender:true}} as any);
    assert.deepEqual(messages,[]);
    doc.visibilityState='hidden';
    win.dispatch(USER_ACTIVITY_INPUT_EVENT);
    assert.deepEqual(messages,[]);
    doc.visibilityState='visible';
    win.dispatch(USER_ACTIVITY_INPUT_EVENT);
    win.dispatch(USER_ACTIVITY_INPUT_EVENT);
    assert.deepEqual(messages,[['twinkle:showcase-play-engaged','https://www.twinkle.network']]);
  } finally {
    telemetry.destroy();
  }
});

test('trackMilestone encodes anonymous slots 0..7 in high funnelFlags bits, ignores invalid slots, and flushes cleanly', async () => {
  const win = Object.assign(new FakeEventTarget(), {
    location: { hostname: 'alzebra.app', pathname: '/', search: '' }
  });
  const doc = Object.assign(new FakeEventTarget(), {
    referrer: '',
    visibilityState: 'visible'
  });
  const calls: Array<{ url: string; body: any }> = [];
  const fetchImpl: any = async (url: string, init: RequestInit = {}) => {
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : null });
    if (url.endsWith('/start')) {
      return { ok: true, status: 200, json: async () => ({ token: 'tok-milestone-1' }) };
    }
    return { ok: true, status: 204, json: async () => ({}) };
  };
  const telemetry = createLiteHostTelemetry({
    config: { buildId: 2813, versionId: 19140, apiOrigin: 'https://api.twinkle.network', root: 'lumine.app' },
    getAccessToken: async () => null,
    deps: { win: win as any, doc: doc as any, fetchImpl }
  });
  telemetry.start();
  await new Promise((r) => setTimeout(r, 10));

  telemetry.trackMilestone(-1);
  telemetry.trackMilestone(8);
  telemetry.trackMilestone(1.5);
  telemetry.trackMilestone(0);
  telemetry.trackMilestone(2);
  telemetry.trackMilestone(2); // duplicate
  telemetry.flush('pulse');

  const pulse = calls.find((c) => c.url.endsWith('/pulse'));
  assert.ok(pulse);
  assert.equal(
    pulse.body.funnelFlags,
    (1 << (LITE_HOST_MILESTONE_SHIFT + 0)) | (1 << (LITE_HOST_MILESTONE_SHIFT + 2))
  );
  assert.equal(pulse.body.interacted, false); // milestones never forge share-visit interaction
  telemetry.destroy();
});
