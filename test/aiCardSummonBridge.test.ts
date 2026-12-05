import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AI_CARD_SUMMON_BOX_COOLDOWN_MS,
  AI_CARD_SUMMON_READ_ATTEMPTS,
  aiCardSummonErrorReason,
  createAiCardSummonGate,
  runAiCardSummonBridgeRequest,
  toAiCardSummonSdkCard
} from '../src/containers/Build/PreviewPanel/helpers/aiCardSummonBridge';
import { isMutatingPreviewRequestType } from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

// Twinkle.aiCards.summon (museum-sdk-request.md): the app only asks; the
// website's own armed box decides, and only the member's tap there sends the
// canonical chat summon request with the member's own session.

function setup(overrides: Record<string, any> = {}) {
  const calls: string[] = [];
  let clock = 1_000_000;
  const policies: any[] = [];
  const host = {
    confirm: async (request: { appTitle: string }) => {
      calls.push(`confirm:${request.appTitle}`);
      return overrides.confirmed ?? true;
    },
    summon: async () => {
      calls.push('summon');
      if (overrides.summonError) throw overrides.summonError;
      return (
        overrides.summonResult ?? {
          card: { id: 77, word: 'secret-word', quality: 'legendary', prompt: 'leak' },
          aiUsagePolicy: { energyPercent: 40 }
        }
      );
    }
  };
  const args = {
    signedIn: true,
    viewerUsername: 'player1',
    host: 'website' as const,
    agentControlled: false,
    userActivationActive: true,
    gate: overrides.gate ?? createAiCardSummonGate(),
    appTitle: 'Castle Museum',
    summonHost: 'summonHost' in overrides ? overrides.summonHost : host,
    readCard: async (cardId: number) => {
      calls.push(`read:${cardId}`);
      if (overrides.readCard) return overrides.readCard(cardId);
      return {
        card: {
          id: cardId,
          word: 'lantern',
          quality: 'rare',
          imageUrl: 'https://cdn.example/card.png',
          exampleText: 'A lantern glows.',
          username: 'player1',
          ownerId: 5,
          creatorId: 5
        }
      };
    },
    onAiUsagePolicy: (policy: any) => policies.push(policy),
    now: () => clock,
    wait: async () => undefined,
    ...overrides.args
  };
  return {
    calls,
    policies,
    args,
    advance: (ms: number) => {
      clock += ms;
    }
  };
}

test('a confirmed summon runs the canonical request once and returns the public card read', async () => {
  const { calls, policies, args } = setup();
  const result = await runAiCardSummonBridgeRequest(args);
  assert.deepEqual(calls, ['confirm:Castle Museum', 'summon', 'read:77']);
  assert.deepEqual(result, {
    ok: true,
    card: {
      id: 77,
      name: 'lantern',
      rarity: 'rare',
      imageUrl: 'https://cdn.example/card.png',
      description: 'A lantern glows.',
      ownerUsername: 'player1'
    }
  });
  // Only documented fields: nothing from the raw summon response leaks.
  assert.deepEqual(Object.keys((result as any).card).sort(), [
    'description',
    'id',
    'imageUrl',
    'name',
    'ownerUsername',
    'rarity'
  ]);
  assert.deepEqual(policies, [{ energyPercent: 40 }]);
});

test('guests, agent-controlled tabs and the lite host never see a box or a summon', async () => {
  for (const [args, reason] of [
    [{ signedIn: false }, 'sign_in_required'],
    [{ agentControlled: true }, 'unavailable'],
    [{ host: 'lite' }, 'open_on_twinkle'],
    // A guest on the app's own address is sent to Twinkle, not to sign in.
    [{ host: 'lite', signedIn: false }, 'open_on_twinkle']
  ] as const) {
    const { calls, args: base } = setup({ args });
    assert.deepEqual(await runAiCardSummonBridgeRequest(base), { ok: false, reason });
    assert.deepEqual(calls, []);
  }
  const missingHost = setup({ summonHost: null });
  assert.deepEqual(await runAiCardSummonBridgeRequest(missingHost.args), {
    ok: false,
    reason: 'unavailable'
  });
});

test('no tap in the app: no box', async () => {
  const { calls, args } = setup({ args: { userActivationActive: false } });
  assert.deepEqual(await runAiCardSummonBridgeRequest(args), {
    ok: false,
    reason: 'needs_user_action'
  });
  assert.deepEqual(calls, []);
});

test('cancel summons nothing, and a quick retry is refused without a new box', async () => {
  const gate = createAiCardSummonGate();
  const first = setup({ gate, confirmed: false });
  assert.deepEqual(await runAiCardSummonBridgeRequest(first.args), {
    ok: false,
    reason: 'cancelled'
  });
  assert.deepEqual(first.calls, ['confirm:Castle Museum']);
  const again = setup({ gate });
  assert.deepEqual(await runAiCardSummonBridgeRequest(again.args), {
    ok: false,
    reason: 'cancelled'
  });
  assert.deepEqual(again.calls, []);
  // After the pause the viewer can be asked again.
  const later = setup({
    gate,
    args: { now: () => 1_000_000 + AI_CARD_SUMMON_BOX_COOLDOWN_MS + 1 }
  });
  assert.equal((await runAiCardSummonBridgeRequest(later.args)).ok, true);
});

test("a confirmed box's own tap can never open the next box", async () => {
  const gate = createAiCardSummonGate();
  const first = setup({ gate });
  assert.equal((await runAiCardSummonBridgeRequest(first.args)).ok, true);
  // The app asks again the moment the card comes back: the Summon tap is
  // still a live user activation on the host, but no box opens.
  const again = setup({ gate });
  assert.deepEqual(await runAiCardSummonBridgeRequest(again.args), {
    ok: false,
    reason: 'busy'
  });
  assert.deepEqual(again.calls, []);
  assert.ok(AI_CARD_SUMMON_BOX_COOLDOWN_MS > 5000);
  const later = setup({
    gate,
    args: { now: () => 1_000_000 + AI_CARD_SUMMON_BOX_COOLDOWN_MS + 1 }
  });
  assert.equal((await runAiCardSummonBridgeRequest(later.args)).ok, true);
  // A request refused before any box (no tap) starts no cooldown.
  const fresh = createAiCardSummonGate();
  const noTap = setup({ gate: fresh, args: { userActivationActive: false } });
  assert.equal((await runAiCardSummonBridgeRequest(noTap.args)).ok, false);
  assert.equal((await runAiCardSummonBridgeRequest(setup({ gate: fresh }).args)).ok, true);
});

test('only one box or summon at a time', async () => {
  const gate = createAiCardSummonGate();
  let release: (value: boolean) => void = () => undefined;
  const slow = setup({ gate });
  slow.args.summonHost = {
    confirm: () =>
      new Promise<boolean>((resolve) => {
        release = resolve;
      }),
    summon: async () => ({ card: { id: 9 } })
  };
  const pending = runAiCardSummonBridgeRequest(slow.args);
  const second = setup({ gate });
  assert.deepEqual(await runAiCardSummonBridgeRequest(second.args), {
    ok: false,
    reason: 'busy'
  });
  assert.deepEqual(second.calls, []);
  release(true);
  assert.equal((await pending).ok, true);
});

test('server refusals become reasons; the server stays the judge of energy, license and limits', async () => {
  const cases: Array<[any, string]> = [
    [{ status: 403, message: 'ai_card_license_required' }, 'license_required'],
    [{ status: 403, message: 'not authorized' }, 'restricted'],
    [{ status: 402, aiUsagePolicy: { energyRemaining: 0 } }, 'energy_depleted'],
    [{ status: 409, message: 'Card generation already in progress' }, 'busy'],
    [{ status: 409, code: 'ai_card_summon_day_changed', retryable: true }, 'busy'],
    [{ status: 503, message: 'AI is off' }, 'unavailable'],
    [{ status: 500, message: 'image_generation_failed' }, 'failed']
  ];
  for (const [error, reason] of cases) {
    assert.equal(aiCardSummonErrorReason(error), reason);
    const { args, calls, policies } = setup({ summonError: error });
    assert.deepEqual(await runAiCardSummonBridgeRequest(args), { ok: false, reason });
    assert.deepEqual(calls, ['confirm:Castle Museum', 'summon']);
    if (error.aiUsagePolicy) assert.deepEqual(policies, [error.aiUsagePolicy]);
  }
  const maxed = setup({ summonResult: { isMaxReached: true } });
  assert.deepEqual(await runAiCardSummonBridgeRequest(maxed.args), {
    ok: false,
    reason: 'daily_limit'
  });
  assert.deepEqual(maxed.calls, ['confirm:Castle Museum', 'summon']);
});

test('a card the read replica has not seen yet is retried, then reported by id only', async () => {
  let reads = 0;
  const lagging = setup({
    readCard: async () => {
      reads += 1;
      return reads < 3 ? { card: null } : { card: { id: 77, word: 'late', quality: 'common' } };
    }
  });
  const result: any = await runAiCardSummonBridgeRequest(lagging.args);
  assert.equal(result.ok, true);
  assert.equal(result.card.name, 'late');
  const missing = setup({ readCard: async () => { throw new Error('404'); } });
  const fallback: any = await runAiCardSummonBridgeRequest(missing.args);
  assert.deepEqual(fallback, {
    ok: true,
    card: { id: 77, name: '', rarity: null, imageUrl: null, description: '', ownerUsername: 'player1' }
  });
  assert.equal(
    missing.calls.filter((call) => call.startsWith('read:')).length,
    AI_CARD_SUMMON_READ_ATTEMPTS
  );
});

test('the SDK card keeps a mystery card hidden and drops non-https pictures', () => {
  assert.deepEqual(
    toAiCardSummonSdkCard(
      { id: 3, word: '•••', quality: '???', exampleText: '???', imageUrl: 'javascript:alert(1)', username: 'a' },
      { id: 3, ownerUsername: 'b' }
    ),
    { id: 3, name: '•••', rarity: '???', imageUrl: null, description: '???', ownerUsername: 'a' }
  );
});

test('host wiring: twin-kle.com gives the bridge a summon host, the lite host does not, and app hints are never forwarded', () => {
  const read = (path: string) =>
    readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8');
  const bridge = read('containers/Build/PreviewPanel/hooks/useHostBridge.ts');
  const caseStart = bridge.indexOf("          case 'aiCards:summon': {");
  const caseBody = bridge.slice(caseStart, bridge.indexOf("          case 'feed:list-home': {", caseStart));
  assert.ok(caseStart > 0);
  assert.doesNotMatch(caseBody, /payload\?*\.(theme|prompt)/);
  assert.match(caseBody, /navigator\.userActivation\?\.isActive === true/);
  assert.match(caseBody, /summonHost: aiCardSummonHostRef\?\.current/);
  // A guest gets sign_in_required back, never a thrown guest_restricted.
  assert.doesNotMatch(caseBody, /triggerGuestRestriction\(/);
  assert.match(caseBody, /previewAuth\.setGuestRestrictionBannerVisible\(true\)/);
  assert.match(caseBody, /gate: aiCardSummonGate,/);
  // The gate outlives bridge re-runs.
  assert.match(bridge, /const aiCardSummonGateRef = useRef<AiCardSummonGate \| null>\(null\);/);
  const panel = read('containers/Build/PreviewPanel/index.tsx');
  assert.equal((panel.match(/aiCardSummonHostRef,/g) || []).length, 2);
  const lite = read('liteHost/react/LiteHost.tsx');
  assert.doesNotMatch(lite, /aiCardSummonHostRef/);
  const confirmations = read('containers/Build/PreviewPanel/hooks/useHostConfirmations.tsx');
  assert.match(confirmations, /useAiCardSummonConfirm\(\{ frameRootRef: previewRootRef \}\)/);
  assert.match(confirmations, /summon: \(\) => generateAICardRef\.current\(\)/);
  // The member-session chat route is not a shared bridge request ref, so the
  // lite host's app pass never needs (or gets) the chat routes.
  const refs = read('containers/Build/PreviewPanel/helpers/previewBridgeRequestRefs.ts');
  assert.doesNotMatch(refs, /generateAICard/);
  assert.equal(isMutatingPreviewRequestType('aiCards:summon'), true);
  assert.equal(isMutatingPreviewRequestType('feed:list-home'), false);
});

test('the summon box is armed like the Coins box: inert frame, no fullscreen, trusted armed press only', () => {
  const box = readFileSync(
    new URL('../src/components/Build/AiCardSummon/useAiCardSummonConfirm.tsx', import.meta.url),
    'utf8'
  );
  assert.match(box, /createCoinConfirmArming\(/);
  assert.match(box, /makeInert\(frameRootRef\?\.current \|\| null\)/);
  assert.match(box, /leaveFullscreenAndPointerLock\(doc\)/);
  assert.match(box, /if \(!armingRef\.current\?\.canConfirm\(\{ detail: event\.detail, trusted \}, performance\.now\(\)\)\) return;/);
  assert.match(box, /aria-disabled=\{!armed\}/);
  assert.doesNotMatch(box, /[^-]disabled=\{!armed\}/);
  assert.match(box, /cancelRef\.current\.focus\(/);
  // The box gives up (as a cancel) well before the SDK request's 10 minutes.
  assert.match(box, /AI_CARD_SUMMON_BOX_MAX_MS = 5 \* 60 \* 1000;/);
  assert.match(box, /window\.setTimeout\(\s*\(\) => cancelSessionRef\.current\(\),\s*AI_CARD_SUMMON_BOX_MAX_MS\s*\)/);
  // Twinkle styling rules: no gradients, no left-border stripes.
  assert.doesNotMatch(box, /gradient/i);
  assert.doesNotMatch(box, /border-left/i);
  // Only Twinkle's own words and the app's name from Twinkle's records.
  assert.doesNotMatch(box, /theme|prompt/);
});
