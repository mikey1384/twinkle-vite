import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  runXpSdkBridgeRequest,
  xpSdkDaysInput,
  xpSdkResultFromData,
  xpSdkResultFromError,
  xpSdkTimeInput
} from '../src/helpers/buildXpSdk';
import { isMutatingPreviewRequestType } from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

// Twinkle.xp (Build SDK 1.110.0): the host passes plain inputs on and the
// server decides who the viewer is (twinkle-api routes/xp.ts). The app can't
// name a member, and every answer is { ok: true, ... } or { ok: false, reason }.

function bridge(overrides: Record<string, any> = {}) {
  const calls: any[] = [];
  const run = (type: 'xp:get-mine' | 'xp:get-sprint-progress', payload: any) =>
    runXpSdkBridgeRequest({
      type,
      payload,
      buildId: 42,
      signedIn: overrides.signedIn ?? true,
      getMine: async (input) => {
        calls.push(['mine', input]);
        if (overrides.error) throw overrides.error;
        return overrides.result ?? { ok: true, totalXp: 1 };
      },
      getSprintProgress: async (input) => {
        calls.push(['sprint', input]);
        if (overrides.error) throw overrides.error;
        return overrides.result ?? { ok: true, xpGained: 2 };
      }
    });
  return { run, calls };
}

test('a guest is answered sign_in_required without asking the server', async () => {
  const { run, calls } = bridge({ signedIn: false });
  assert.deepEqual(await run('xp:get-mine', {}), { ok: false, reason: 'sign_in_required' });
  assert.deepEqual(await run('xp:get-sprint-progress', { since: 1 }), { ok: false, reason: 'sign_in_required' });
  assert.equal(calls.length, 0);
});

test('only plain inputs go on; a member named by the app never does', async () => {
  const { run, calls } = bridge();
  await run('xp:get-mine', { days: 5, userId: 8, username: 'other' });
  await run('xp:get-mine', { days: { evil: true } });
  const date = new Date(Date.UTC(2026, 11, 9));
  await run('xp:get-sprint-progress', { since: date, until: '2026-12-10', userId: 8 });
  await run('xp:get-sprint-progress', { since: ['1'], until: { $gt: 0 } });
  assert.deepEqual(calls, [
    ['mine', { buildId: 42, days: 5 }],
    ['mine', { buildId: 42, days: undefined }],
    ['sprint', { buildId: 42, since: date.getTime(), until: '2026-12-10' }],
    ['sprint', { buildId: 42, since: undefined, until: undefined }]
  ]);
});

test('inputs: numbers, short strings and Dates only', () => {
  assert.equal(xpSdkDaysInput(7), 7);
  assert.equal(xpSdkDaysInput('14'), 14);
  assert.equal(xpSdkDaysInput('14 days'), undefined);
  assert.equal(xpSdkDaysInput(NaN), undefined);
  assert.equal(xpSdkTimeInput(1796825841), 1796825841);
  assert.equal(xpSdkTimeInput(' 2026-12-09 '), '2026-12-09');
  assert.equal(xpSdkTimeInput('x'.repeat(65)), undefined);
  assert.equal(xpSdkTimeInput(new Date(NaN)), undefined);
  assert.equal(xpSdkTimeInput(Infinity), undefined);
});

test('failures resolve: the server reason when it gave one, else unavailable', async () => {
  const throttled = { response: { status: 429, data: { ok: false, reason: 'throttled', code: 'xp_throttled', retryAfterSeconds: 9.5 } } };
  assert.deepEqual(xpSdkResultFromError(throttled), { ok: false, reason: 'throttled', retryAfterSeconds: 10 });
  assert.deepEqual(
    xpSdkResultFromError({ response: { status: 500, data: { ok: false, reason: 'unavailable', error: 'Failed' } } }),
    { ok: false, reason: 'unavailable' }
  );
  assert.deepEqual(xpSdkResultFromError({ response: { status: 403, data: { error: 'nope', code: 'x' } } }), { ok: false, reason: 'unavailable' });
  assert.deepEqual(xpSdkResultFromError(new Error('network')), { ok: false, reason: 'unavailable' });
  assert.deepEqual(xpSdkResultFromError({ response: { data: { ok: false, reason: 'made_up' } } }), { ok: false, reason: 'unavailable' });
  const { run } = bridge({ error: new Error('boom') });
  assert.deepEqual(await run('xp:get-mine', {}), { ok: false, reason: 'unavailable' });
  // A server failure body never leaks its extra fields to the app.
  assert.deepEqual(xpSdkResultFromData({ ok: false, reason: 'invalid_since', error: 'x' }), { ok: false, reason: 'invalid_since' });
  assert.deepEqual(xpSdkResultFromData('<html>'), { ok: false, reason: 'unavailable' });
  assert.deepEqual(xpSdkResultFromData({ ok: true, totalXp: 3 }), { ok: true, totalXp: 3 });
});

test('wired: request helpers registered, refs exposed, bridge cases read-only and self-only', () => {
  const registry = readFileSync(new URL('../src/contexts/requestHelpers/index.ts', import.meta.url), 'utf8');
  assert.match(registry, /'getBuildXpMine',\s*'getBuildXpSprintProgress',/);
  const refs = readFileSync(new URL('../src/containers/Build/PreviewPanel/helpers/previewBridgeRequestRefs.ts', import.meta.url), 'utf8');
  assert.match(refs, /getBuildXpMineRef: AsyncRequestRef;\s*getBuildXpSprintProgressRef: AsyncRequestRef;/);
  const helpers = readFileSync(new URL('../src/contexts/requestHelpers/build.ts', import.meta.url), 'utf8');
  const xpHelpers = helpers.slice(helpers.indexOf('    async getBuildXpMine('), helpers.indexOf('    async getBuildTwinkleNewsEdition('));
  assert.match(xpHelpers, /`\$\{URL\}\/build\/\$\{buildId\}\/xp\/mine`/);
  assert.match(xpHelpers, /`\$\{URL\}\/build\/\$\{buildId\}\/xp\/sprint`/);
  assert.equal((xpHelpers.match(/\.\.\.getBuildRequestConfig\(\{ maxRetries: 0 \}\)/g) || []).length, 2);
  assert.doesNotMatch(xpHelpers, /userId|username/);
  const hostBridge = readFileSync(new URL('../src/containers/Build/PreviewPanel/hooks/useHostBridge.ts', import.meta.url), 'utf8');
  const start = hostBridge.indexOf("          case 'xp:get-mine':");
  const caseBody = hostBridge.slice(start, hostBridge.indexOf("          case 'content:ai-stories:list': {", start));
  assert.match(caseBody, /case 'xp:get-sprint-progress': \{/);
  assert.match(caseBody, /signedIn: Boolean\(previewAuth\.userIdRef\.current\)/);
  assert.doesNotMatch(caseBody, /payload\?\.userId|payload\?\.username/);
  assert.equal(isMutatingPreviewRequestType('xp:get-mine'), false);
  assert.equal(isMutatingPreviewRequestType('xp:get-sprint-progress'), false);
});
