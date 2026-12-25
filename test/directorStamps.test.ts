import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { addStampCost, getStampState, parseStamp } from '../src/components/Satchel/directorStamps';
import { claimForgeRequest, getPendingForgeRequest, resetPendingGrantRequestsForTest, resolveForgeRequest } from '../src/helpers/pendingGrantRequests';

afterEach(resetPendingGrantRequestsForTest);

const core = (required: number, available: number) =>
  ({ itemSlug: 'boss_lexicon_core', required, available, missing: Math.max(0, required - available) }) as any;
const director = (gold: boolean) => ({
  examKey: 'sat-math', name: 'The Math Tutor', looks: {}, gold,
  stamps: [{ level: 'easy', state: 'ready' as const }, { level: 'normal', state: 'used' as const }, { level: 'hard', state: 'locked' as const }]
});

test('a stamp adds one core, on its own row or on the recipe’s own', () => {
  const recipe = (rows: any[]) => ({ ingredientsDetailed: rows }) as any;
  assert.deepEqual(addStampCost(recipe([]), core(1, 2)), [core(1, 2)]);
  assert.deepEqual(addStampCost(recipe([core(25, 25)]), core(1, 25)), [core(26, 25)]);
});

test('stamp states; mastery opens every look', () => {
  assert.deepEqual((['easy', 'normal', 'hard', 'gold'] as const).map((level) => getStampState(director(false), level)), ['ready', 'used', 'locked', 'locked']);
  assert.ok((['easy', 'normal', 'hard', 'gold'] as const).every((level) => getStampState(director(true), level) === 'ready'));
  const stamps = { cost: core(1, 1), directors: [director(false)] };
  assert.equal(parseStamp('sat-math:gold', stamps)?.label, 'Gold');
  for (const bad of ['', 'sat-math', 'toeic:easy', 'sat-math:epic']) assert.equal(parseStamp(bad, stamps), null);
  assert.equal(parseStamp('sat-math:gold', undefined), null);
});

test('a craft whose answer was lost keeps its stamp for the retry', () => {
  const key = { userId: 1, recipeSlug: 'forge_wb_black_rare' };
  const first = claimForgeRequest({ ...key, stamp: 'sat-math:easy' });
  resolveForgeRequest({ ...key, error: { status: 502 } });
  const retry = claimForgeRequest({ ...key, stamp: undefined });
  assert.equal(retry.clientRequestId, first.clientRequestId);
  assert.equal(retry.stamp, 'sat-math:easy');
  resolveForgeRequest(key);
  assert.equal(getPendingForgeRequest(key), null);
});
