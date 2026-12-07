import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';
import type { Card } from '../src/types';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '../src');

function loadTsModule(relPath: string) {
  const entry = path.resolve(srcDir, relPath);
  const output = esbuild.buildSync({
    bundle: true,
    entryPoints: [entry],
    format: 'cjs',
    platform: 'node',
    write: false,
    alias: { '~': srcDir },
    define: { 'import.meta.env': '{}' }
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  const localRequire = createRequire(entry);
  const compiled = new Function('require', 'module', 'exports', output);
  compiled(localRequire, mod, mod.exports);
  return mod.exports;
}

const { getAICardQualityLayers, isEdition2AICard } = loadTsModule(
  'helpers/aiCardQualityLayers.ts'
);
const {
  clearAICardDistillInFlight,
  markAICardDistillInFlight,
  queueCanonicalAICardBurnTransition
} = loadTsModule('helpers/aiCardBurnTransition.ts');

test('isEdition2AICard cleanly separates Classic (edition 1 / legacy) from Edition 2+', () => {
  assert.equal(isEdition2AICard(undefined), false);
  assert.equal(isEdition2AICard({}), false);
  assert.equal(isEdition2AICard({ edition: null }), false);
  assert.equal(isEdition2AICard({ edition: 1 }), false);
  assert.equal(isEdition2AICard({ edition: '1' }), false);
  assert.equal(isEdition2AICard({ edition: 2 }), true);
  assert.equal(isEdition2AICard({ edition: '2' }), true);
  assert.equal(isEdition2AICard({ edition: 3 }), true);
});

test('quality layers are strictly additive and common has zero shiny layers', () => {
  const common = getAICardQualityLayers({ edition: 2, level: 1, quality: 'common', isBurned: false });
  assert.deepEqual(common, {
    isEdition2: true,
    isBlackCard: false,
    isGlowy: false,
    isGlossy: false,
    isGrad: false,
    isSparky: false,
    isPrism: false,
    isTotalMystery: false
  });

  const superior = getAICardQualityLayers({ edition: 2, level: 2, quality: 'superior', isBurned: false });
  assert.deepEqual(superior, {
    isEdition2: true,
    isBlackCard: false,
    isGlowy: true,
    isGlossy: false,
    isGrad: false,
    isSparky: false,
    isPrism: false,
    isTotalMystery: false
  });

  const rare = getAICardQualityLayers({ edition: 2, level: 3, quality: 'rare', isBurned: false });
  assert.deepEqual(rare, {
    isEdition2: true,
    isBlackCard: false,
    isGlowy: true,
    isGlossy: true,
    isGrad: false,
    isSparky: false,
    isPrism: false,
    isTotalMystery: false
  });

  const elite = getAICardQualityLayers({ edition: 2, level: 4, quality: 'elite', isBurned: false });
  assert.deepEqual(elite, {
    isEdition2: true,
    isBlackCard: false,
    isGlowy: true,
    isGlossy: true,
    isGrad: true,
    isSparky: false,
    isPrism: false,
    isTotalMystery: false
  });

  const legendary = getAICardQualityLayers({ edition: 2, level: 5, quality: 'legendary', isBurned: false });
  assert.deepEqual(legendary, {
    isEdition2: true,
    isBlackCard: false,
    isGlowy: true,
    isGlossy: true,
    isGrad: true,
    isSparky: true,
    isPrism: true,
    isTotalMystery: false
  });

  const classicRare = getAICardQualityLayers({ edition: 1, level: 3, quality: 'rare', isBurned: false });
  assert.equal(classicRare.isEdition2, false);

  const blackCommon = getAICardQualityLayers({ level: 6, quality: 'common', isBurned: false });
  assert.equal(blackCommon.isBlackCard, true);
  assert.equal(blackCommon.isGlowy, false);
  assert.equal(blackCommon.isGlossy, false);

  const blackElite = getAICardQualityLayers({ level: 6, quality: 'elite', isBurned: false });
  assert.equal(blackElite.isBlackCard, true);
  assert.equal(blackElite.isGlowy, true);
  assert.equal(blackElite.isGlossy, true);
  assert.equal(blackElite.isGrad, true);
  assert.equal(blackElite.isPrism, false);

  const mystery = getAICardQualityLayers({ level: 4, quality: '???', isBurned: false });
  assert.equal(mystery.isTotalMystery, true);
  assert.equal(mystery.isGlowy, false);
  assert.equal(mystery.isGlossy, false);

  const burnedLegendary = getAICardQualityLayers({
    level: 5,
    quality: 'legendary',
    isBurned: true
  });
  assert.equal(burnedLegendary.isGlowy, false);
  assert.equal(burnedLegendary.isPrism, false);
});

test('distill ritual handles socket-vs-HTTP race and derives distill ritual for other viewers', () => {
  const scheduled: Array<{ fn: () => void; delay: number }> = [];
  const origSetTimeout = globalThis.setTimeout;
  const origClearTimeout = globalThis.clearTimeout;
  let clearedCount = 0;

  (globalThis as any).setTimeout = (fn: () => void, delay: number) => {
    const id = scheduled.length + 1;
    scheduled.push({ fn, delay });
    return id;
  };
  (globalThis as any).clearTimeout = () => {
    clearedCount++;
  };

  try {
    const updates: Array<{ cardId: number; newState: Record<string, unknown> }> = [];
    const distillCard = {
      id: 76563,
      level: 5,
      quality: 'legendary',
      isBurned: true,
      isDistilled: true,
      word: 'luminescent',
      style: 'storybook',
      imagePath: '/ai-arts/76563.png',
      owner: { id: 5, username: 'mikey' },
      ownerId: 5,
      askPrice: 0,
      timeStamp: 1700000000
    } as unknown as Card;

    markAICardDistillInFlight(76563);
    queueCanonicalAICardBurnTransition({
      cardId: 76563,
      card: distillCard,
      onUpdateAICard: (u: any) => updates.push(u)
    });
    assert.equal(updates.length, 0);
    assert.equal(scheduled.length, 1);

    queueCanonicalAICardBurnTransition({
      cardId: 76563,
      card: distillCard,
      onUpdateAICard: (u: any) => updates.push(u),
      ritual: {
        kind: 'distill',
        essenceSlug: 'solar_relic',
        essenceName: 'Solar Relic',
        quantity: 2,
        iconKey: 'solar_relic'
      }
    });
    clearAICardDistillInFlight(76563);

    assert.equal(clearedCount, 1);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].newState.isBurning, true);
    assert.deepEqual(updates[0].newState.burnRitual, {
      kind: 'distill',
      essenceSlug: 'solar_relic',
      essenceName: 'Solar Relic',
      quantity: 2,
      iconKey: 'solar_relic'
    });

    scheduled[1].fn();
    assert.equal(updates.length, 2);
    assert.equal(updates[1].newState.isBurning, false);
    assert.equal(updates[1].newState.isDistilled, true);
    assert.equal((updates[1].newState.lastRitualResult as any)?.kind, 'distill');

    const viewerUpdates: Array<{ cardId: number; newState: Record<string, unknown> }> = [];
    const viewerCard = { ...distillCard, id: 76564 } as Card;
    queueCanonicalAICardBurnTransition({
      cardId: 76564,
      card: viewerCard,
      onUpdateAICard: (u: any) => viewerUpdates.push(u)
    });
    assert.equal((viewerUpdates[0].newState.burnRitual as any)?.kind, 'distill');
    assert.equal((viewerUpdates[0].newState.burnRitual as any)?.essenceSlug, 'solar_relic');
  } finally {
    globalThis.setTimeout = origSetTimeout;
    globalThis.clearTimeout = origClearTimeout;
  }
});
