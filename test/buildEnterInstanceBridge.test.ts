import test from 'node:test';
import assert from 'node:assert/strict';

import { buildPreviewFrameWindowName } from '../src/helpers/buildPreviewOriginHelpers';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';
import {
  appendInstanceParamsToPreviewSrc,
  claimGlobalInstanceSlot,
  createInstanceGate,
  INSTANCE_FAILED_ATTEMPT_COOLDOWN_MS,
  INSTANCE_STALE_ACTIVATION_WINDOW_MS,
  isGlobalInstanceActive,
  releaseGlobalInstanceSlot,
  resetGlobalInstanceCooldownForTests,
  runEnterInstanceBridgeRequest,
  runExitInstanceBridgeRequest,
  runInstanceEscapeBridgeRequest,
  sanitizeInstanceBuildId,
  sanitizeInstanceParams,
  sanitizeInstancePayload,
  sanitizeInstanceTitle
} from '../src/containers/Build/PreviewPanel/helpers/buildInstanceBridge';

test('buildPreviewFrameWindowName encodes nonce, audio mute, and instance flags', () => {
  assert.equal(
    buildPreviewFrameWindowName('n1', false, false),
    'twinkle-build-preview:n1'
  );
  assert.equal(
    buildPreviewFrameWindowName('n1', true, false),
    'twinkle-build-preview:n1:audio-muted'
  );
  assert.equal(
    buildPreviewFrameWindowName('n1', false, true),
    'twinkle-build-preview:n1:instance'
  );
  assert.equal(
    buildPreviewFrameWindowName('n1', true, true),
    'twinkle-build-preview:n1:audio-muted:instance'
  );
});

test('param, title, and payload sanitizers strip XSS/bidi/reserved/prototype keys and enforce bounds', () => {
  assert.equal(sanitizeInstanceBuildId(2610), 2610);
  assert.equal(sanitizeInstanceBuildId('2610'), 2610);
  assert.equal(sanitizeInstanceBuildId(0), null);
  assert.equal(sanitizeInstanceBuildId(-1), null);
  assert.equal(sanitizeInstanceBuildId('2610;drop'), null);

  assert.equal(
    sanitizeInstanceTitle('  The\u202e Dark\r\n  Citadel\x07  '),
    'The Dark Citadel'
  );
  assert.equal(sanitizeInstanceTitle('x'.repeat(200)).length, 80);

  const params = sanitizeInstanceParams({
    enter: 'dark-citadel',
    level: 4,
    hardcore: true,
    buildApiToken: 'evil',
    previewRev: 'evil',
    appMcpSession: 'evil',
    twinkleBridgeLoadId: 'evil',
    __proto__: 'evil',
    'bad key': 'evil',
    nested: { a: 1 },
    ctrl: 'a\x00b\x1fc'
  });
  assert.deepEqual(params, {
    enter: 'dark-citadel',
    level: '4',
    hardcore: 'true',
    ctrl: 'abc'
  });

  const url = appendInstanceParamsToPreviewSrc(
    'https://b2610.preview.lumine.app/build/preview/build/2610/version/99',
    params
  );
  const parsed = new URL(url);
  assert.equal(parsed.searchParams.get('enter'), 'dark-citadel');
  assert.equal(parsed.searchParams.get('level'), '4');
  assert.equal(parsed.searchParams.get('buildApiToken'), null);

  const payload = sanitizeInstancePayload(
    JSON.parse(
      '{"cleared":true,"loot":["sword",null],"__proto__":{"p":1},"nested":{"constructor":"x","ok":7}}'
    )
  );
  assert.deepEqual(payload, {
    cleared: true,
    loot: ['sword', null],
    nested: { ok: 7 }
  });
  assert.equal(({} as any).p, undefined);

  // Oversized (> 16 KB) payload is dropped cleanly.
  const huge: Record<string, string> = {};
  for (let i = 0; i < 10; i += 1) huge[`k${i}`] = 'z'.repeat(2500);
  assert.equal(sanitizeInstancePayload(huge), undefined);

  // Cyclic object & exponential DAG bomb are rejected in O(1) bounded work.
  const cyclic: any = { ok: true };
  cyclic.loop = cyclic;
  assert.equal(sanitizeInstancePayload(cyclic), undefined);

  let dag: any = { leaf: 'x' };
  for (let depth = 0; depth < 8; depth += 1) {
    const next: Record<string, unknown> = {};
    for (let k = 0; k < 20; k += 1) next[`k${k}`] = dag;
    dag = next;
  }
  const startedAt = Date.now();
  assert.equal(sanitizeInstancePayload(dag), undefined);
  assert.ok(Date.now() - startedAt < 250);
});

test('enterInstance bridge enforces nesting depth=1, user-gesture gate, self-reentry, and lite-host fallback', async () => {
  let enterCalls = 0;
  const host = {
    enter: async () => {
      enterCalls += 1;
      return { ok: true as const, returned: true as const, reason: 'exit' as const };
    }
  };

  // Max nesting depth = 1
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: true,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      userActivationActive: true,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'nested_limit' }
  );

  // Standalone *.lumine.app / custom domain returns open_on_twinkle
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'lite',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      userActivationActive: true,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'open_on_twinkle' }
  );

  // Missing user gesture (blocks screen hijacking!)
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      userActivationActive: false,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Self-reentry blocked (prevents same-build Twinkle.world session supersession)
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 363 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      userActivationActive: true,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Agent-controlled / capture blocked
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: true,
      capture: false,
      userActivationActive: true,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Backgrounded / hidden kept-alive host blocked (blocks cross-route hijacking)
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      hostVisible: false,
      userActivationActive: true,
      gate: createInstanceGate(),
      instanceHost: host
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Open host modal (Sign-in, Coins, AppLink, etc.) blocks instance entry
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      hostVisible: true,
      modalOpenCount: 1,
      userActivationActive: true,
      lastHostInputAt: 0,
      gate: createInstanceGate(),
      instanceHost: host,
      now: () => 10_000
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Another sibling iframe holding focus is blocked (blocks cross-iframe activation theft)
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      hostVisible: true,
      otherFrameActive: true,
      userActivationActive: true,
      lastHostInputAt: 1_000,
      gate: createInstanceGate(),
      instanceHost: host,
      now: () => 10_000
    }),
    { ok: false, reason: 'not_allowed' }
  );

  // Any recent trusted host-document input (Home card / Mute / Comment / scrollbar
  // release / Return pill) unconditionally blocks for 5.5s so an iframe can NEVER
  // hijack host user activation via <input autofocus> / input.focus() + raw postMessage.
  assert.deepEqual(
    await runEnterInstanceBridgeRequest({
      payload: { buildId: 2610 },
      isInstance: false,
      host: 'website',
      currentBuildId: 363,
      agentControlled: false,
      capture: false,
      hostVisible: true,
      otherFrameActive: false,
      userActivationActive: true,
      lastHostInputAt: 9_000,
      gate: createInstanceGate(),
      instanceHost: host,
      now: () => 10_000
    }),
    { ok: false, reason: 'not_allowed' }
  );

  assert.equal(enterCalls, 0);

  // Once >5.5s have elapsed since any host input and no sibling iframe owns focus,
  // genuine in-iframe user activation succeeds (including 3D canvases calling preventDefault()).
  const canvasClickAfterWindow = await runEnterInstanceBridgeRequest({
    payload: { buildId: 2610 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    otherFrameActive: false,
    userActivationActive: true,
    lastHostInputAt: 1_000,
    gate: createInstanceGate(),
    instanceHost: host,
    now: () => 10_000
  });
  assert.equal(canvasClickAfterWindow.ok, true);
});

test('anti-hijack gate enforces 1s failed-probe backoff on 404 and full 5.5s tab-global cooldown after shown overlay', async () => {
  resetGlobalInstanceCooldownForTests();
  const gate = createInstanceGate();
  let now = 20_000;
  let pointerLockReleased = 0;
  let receivedRequest: any = null;
  let nextOutcome: any = { ok: false, reason: 'not_found', shown: false };

  const instanceHost = {
    enter: async (req: any) => {
      receivedRequest = req;
      now += 200;
      return nextOutcome;
    }
  };

  // A 404 (shown: false) returns not_found cleanly and does NOT release pointer lock.
  const missing = await runEnterInstanceBridgeRequest({
    payload: { buildId: 999999 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate,
    instanceHost,
    releasePointerLock: () => {
      pointerLockReleased += 1;
    },
    now: () => now
  });
  assert.deepEqual(missing, { ok: false, reason: 'not_found' });
  assert.equal(pointerLockReleased, 0);

  // Rapid probing right after 404 is blocked by 1000ms failed-attempt backoff.
  now += INSTANCE_FAILED_ATTEMPT_COOLDOWN_MS - 100;
  const rapidProbe = await runEnterInstanceBridgeRequest({
    payload: { buildId: 999998 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate,
    instanceHost,
    now: () => now
  });
  assert.deepEqual(rapidProbe, { ok: false, reason: 'not_allowed' });

  // After the 1000ms failed-attempt backoff, entering a valid published build succeeds.
  now += 200;
  nextOutcome = {
    ok: true as const,
    returned: true as const,
    reason: 'completed' as const,
    payload: JSON.parse('{"cleared":true,"__proto__":{"hacked":true}}'),
    shown: true
  };
  const first = await runEnterInstanceBridgeRequest({
    payload: {
      buildId: 2610,
      params: { enter: 'dark-citadel', buildApiToken: 'strip-me' },
      title: 'The Dark Citadel'
    },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate,
    instanceHost,
    releasePointerLock: () => {
      pointerLockReleased += 1;
    },
    now: () => now
  });

  assert.equal(pointerLockReleased, 1);
  assert.deepEqual(receivedRequest, {
    buildId: 2610,
    params: { enter: 'dark-citadel' },
    title: 'The Dark Citadel'
  });
  assert.deepEqual(first, {
    ok: true,
    returned: true,
    reason: 'completed',
    payload: { cleared: true }
  });
  assert.equal(({} as any).hacked, undefined);

  // Inside full post-exit stale-activation cooldown (5500ms): unconditionally blocked!
  now += INSTANCE_STALE_ACTIVATION_WINDOW_MS - 100;
  const tooFast = await runEnterInstanceBridgeRequest({
    payload: { buildId: 2610 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate,
    instanceHost,
    now: () => now
  });
  assert.deepEqual(tooFast, { ok: false, reason: 'not_allowed' });

  // Even a brand-new remounted gate is blocked by the tab-global 5.5s cooldown!
  const remountedGate = createInstanceGate();
  const remountedTooFast = await runEnterInstanceBridgeRequest({
    payload: { buildId: 2610 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate: remountedGate,
    instanceHost,
    now: () => now
  });
  assert.deepEqual(remountedTooFast, { ok: false, reason: 'not_allowed' });

  // Past full post-exit cooldown (5500ms+): allowed with fresh gesture.
  now += 200;
  const afterWindow = await runEnterInstanceBridgeRequest({
    payload: { buildId: 2610 },
    isInstance: false,
    host: 'website',
    currentBuildId: 363,
    agentControlled: false,
    capture: false,
    hostVisible: true,
    userActivationActive: true,
    lastHostInputAt: 0,
    gate,
    instanceHost,
    now: () => now
  });
  assert.equal(afterWindow.ok, true);
});

test('exitInstance and instance-escape bridges enforce isInstance and modalStack gating (without requiring userActivation on Escape)', () => {
  let exitedWith: any = 'not-called';
  assert.deepEqual(
    runExitInstanceBridgeRequest({
      payload: { payload: { won: true } },
      isInstance: false,
      onExitInstance: (p) => {
        exitedWith = p;
      }
    }),
    { ok: false, reason: 'not_instance' }
  );
  assert.equal(exitedWith, 'not-called');

  assert.deepEqual(
    runExitInstanceBridgeRequest({
      payload: {
        payload: JSON.parse('{"won":true,"__proto__":{"evil":1}}')
      },
      isInstance: true,
      onExitInstance: (p) => {
        exitedWith = p;
      }
    }),
    { ok: true }
  );
  assert.deepEqual(exitedWith, { won: true });
  assert.equal(({} as any).evil, undefined);

  let escapeCalls = 0;
  assert.deepEqual(
    runInstanceEscapeBridgeRequest({
      isInstance: false,
      modalOpenCount: 0,
      onEscapeInstance: () => {
        escapeCalls += 1;
      }
    }),
    { ok: false, reason: 'not_instance' }
  );
  assert.deepEqual(
    runInstanceEscapeBridgeRequest({
      isInstance: true,
      modalOpenCount: 1,
      onEscapeInstance: () => {
        escapeCalls += 1;
      }
    }),
    { ok: false, reason: 'modal_open' }
  );
  assert.deepEqual(
    runInstanceEscapeBridgeRequest({
      isInstance: true,
      modalOpenCount: 0,
      onEscapeInstance: () => {
        escapeCalls += 1;
      }
    }),
    { ok: true }
  );
  assert.equal(escapeCalls, 1);

  assert.equal(isMutatingPreviewRequestType('app:enter-instance'), true);
  assert.equal(isMutatingPreviewRequestType('app:exit-instance'), true);
  assert.equal(isMutatingPreviewRequestType('app:instance-escape'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('auth:sign-in'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('files:save-as'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('files:delete'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('ai:chat'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('ai:get-usage-policy'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('coins:charge'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('coins:record-blocks'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('chat:send-message'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('content:comment:create'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('rewards:claim'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('social:accept'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('world:edit'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('minecraft:chat-send'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('minecraft:set-role'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('rewards:bank-report'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('future:unknown-mutation'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('craft:merge'), true);
  assert.equal(
    isForegroundOnlyPreviewRequestType('content:word-master:generate-entry'),
    true
  );
  assert.equal(isForegroundOnlyPreviewRequestType('rewards:bank-generate'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('replay:join'), true);
  assert.equal(isForegroundOnlyPreviewRequestType('lifecycle:snapshot'), false);
  assert.equal(isForegroundOnlyPreviewRequestType('world:leave'), false);
  assert.equal(isForegroundOnlyPreviewRequestType('world:heartbeat'), false);
  assert.equal(isForegroundOnlyPreviewRequestType('live:stop'), false);
  assert.equal(isForegroundOnlyPreviewRequestType('coins:balance'), false);
});

test('global active-instance mutex allows at most one active overlay per tab and strips twinkleInstance param', () => {
  assert.equal(isGlobalInstanceActive(), false);
  assert.equal(claimGlobalInstanceSlot('inst:1'), true);
  assert.equal(isGlobalInstanceActive(), true);
  assert.equal(claimGlobalInstanceSlot('inst:2'), false);
  releaseGlobalInstanceSlot('inst:2');
  assert.equal(isGlobalInstanceActive(), true);
  releaseGlobalInstanceSlot('inst:1');
  assert.equal(isGlobalInstanceActive(), false);

  const sanitized = sanitizeInstanceParams({
    twinkleInstance: '1',
    enter: 'citadel'
  });
  assert.deepEqual(sanitized, { enter: 'citadel' });
});
