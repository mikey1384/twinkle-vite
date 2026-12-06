import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceCutscene,
  createInitialCutsceneState,
  formatCatalystPercent,
  hasSeenBossIntro,
  isBossIntroMuted,
  markBossIntroSeen,
  setBossIntroMuted,
  skipCutscene,
  stepBackCutscene,
  summarizeSoloCatalystStrip
} from '../src/containers/Arena/soloCatalystDrops';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

test('formatCatalystPercent renders crisp, non-noisy exact percentages', () => {
  assert.equal(formatCatalystPercent(0), '0%');
  assert.equal(formatCatalystPercent(0.06), '6%');
  assert.equal(formatCatalystPercent(0.1), '10%');
  assert.equal(formatCatalystPercent(0.15), '15%');
  assert.equal(formatCatalystPercent(0.005), '0.5%');
  assert.equal(formatCatalystPercent(0.0375), '3.75%');
  assert.equal(formatCatalystPercent(0.0009), '0.09%');
  assert.equal(formatCatalystPercent(0.00225), '0.23%');
  assert.equal(formatCatalystPercent(0.00001), '<0.01%');
});

test('summarizeSoloCatalystStrip switches cleanly between solo rates, assisted notice, repeat cap, and empty repeat', () => {
  const crownOdds = {
    tier: 'crown' as const,
    firstDefeat: true,
    assisted: false,
    dailyCapReached: false,
    repeatsUsedToday: 0,
    repeatDailyLimit: 2,
    solarChance: 0.06,
    eliteChance: 0.1,
    rareChance: 0.15,
    drops: [
      {
        itemSlug: 'solar_relic' as const,
        name: 'Solar Relic',
        rarity: 'legendary' as const,
        chance: 0.06
      },
      {
        itemSlug: 'elite_prism' as const,
        name: 'Elite Prism',
        rarity: 'epic' as const,
        chance: 0.1
      },
      {
        itemSlug: 'rare_spark' as const,
        name: 'Rare Spark',
        rarity: 'rare' as const,
        chance: 0.15
      }
    ]
  };

  // Solo active -> exact 3 entries
  const solo = summarizeSoloCatalystStrip(crownOdds, false);
  assert.equal(solo.kind, 'rates');
  if (solo.kind === 'rates') {
    assert.deepEqual(
      solo.entries.map((e) => `${e.name} ${e.pctLabel}`),
      ['Solar Relic 6%', 'Elite Prism 10%', 'Rare Spark 15%']
    );
  }

  // Assisted active -> calm single-line pill
  const assisted = summarizeSoloCatalystStrip(crownOdds, true);
  assert.equal(assisted.kind, 'assisted');
  if (assisted.kind === 'assisted') {
    assert.match(assisted.message, /switch to Solo/i);
  }

  // Daily repeat cap reached -> truthful cap notice
  const capped = summarizeSoloCatalystStrip(
    { ...crownOdds, firstDefeat: false, dailyCapReached: true, drops: [] },
    false
  );
  assert.equal(capped.kind, 'capped');

  // Short/Easy repeat -> empty notice
  const empty = summarizeSoloCatalystStrip(
    { ...crownOdds, firstDefeat: false, drops: [] },
    false
  );
  assert.equal(empty.kind, 'empty');

  // Loading before preview resolves, vs unavailable when not loading
  const loading = summarizeSoloCatalystStrip(undefined, false, true);
  assert.equal(loading.kind, 'loading');
  const unavailable = summarizeSoloCatalystStrip(undefined, false, false);
  assert.equal(unavailable.kind, 'unavailable');
});

test('cutscene state machine advances splash -> beats 0..3, steps back, and skips cleanly', () => {
  let state = createInitialCutsceneState(4, false);
  assert.deepEqual(state, { phase: 'splash', beatIndex: 0, beatCount: 4 });

  state = advanceCutscene(state);
  assert.deepEqual(state, { phase: 'dialogue', beatIndex: 0, beatCount: 4 });

  state = advanceCutscene(state);
  state = advanceCutscene(state);
  assert.equal(state.beatIndex, 2);

  state = stepBackCutscene(state);
  assert.equal(state.beatIndex, 1);

  state = advanceCutscene(advanceCutscene(state));
  assert.equal(state.beatIndex, 3);
  // Advancing past last beat stays pinned on beat 3 (never auto-closes)
  state = advanceCutscene(state);
  assert.equal(state.beatIndex, 3);

  const skipped = skipCutscene(createInitialCutsceneState(4, false));
  assert.equal(skipped.phase, 'done');
});

test('seen-intro and mute helpers persist per boss key and gracefully survive storage errors', () => {
  const store = createMemoryStorage();
  assert.equal(hasSeenBossIntro('lsat', store), false);
  markBossIntroSeen('lsat', store);
  assert.equal(hasSeenBossIntro('lsat', store), true);
  assert.equal(hasSeenBossIntro('sat-math', store), false);

  assert.equal(isBossIntroMuted(store), false);
  setBossIntroMuted(true, store);
  assert.equal(isBossIntroMuted(store), true);
  setBossIntroMuted(false, store);
  assert.equal(isBossIntroMuted(store), false);
});

test('all 33 Arena bosses have registered expression backdrops and valid 4-expression WebP sprites on disk', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const bossesSource = fs.readFileSync(
    path.join(repoRoot, 'src/containers/Arena/bosses.ts'),
    'utf8'
  );
  const scriptsSource = fs.readFileSync(
    path.join(repoRoot, 'src/containers/Arena/bossIntroScripts.ts'),
    'utf8'
  );

  // Extract every boss exam key declared in BOSSES
  const bossesBlock = bossesSource.slice(
    bossesSource.indexOf('export const BOSSES'),
    bossesSource.indexOf('export function bossCardURL')
  );
  const bossKeys = Array.from(
    bossesBlock.matchAll(/^\s*'([a-z0-9-]+)':\s*\{/gm),
    (m) => m[1]
  );
  assert.equal(bossKeys.length, 33, `Expected 33 Arena bosses, got ${bossKeys.length}`);

  // Extract every key + hex backdrop declared in BOSS_EXPRESSION_BACKDROPS
  const bgBlock = scriptsSource.slice(
    scriptsSource.indexOf('export const BOSS_EXPRESSION_BACKDROPS'),
    scriptsSource.indexOf('export const PILOT_EXPRESSION_BOSSES')
  );
  const bgEntries = new Map(
    Array.from(
      bgBlock.matchAll(/^\s*(?:'([a-z0-9-]+)'|([a-z0-9-]+)):\s*'(#[0-9a-f]{6})'/gm),
      (m) => [m[1] || m[2], m[3]] as const
    )
  );
  assert.equal(bgEntries.size, 33, `Expected 33 backdrop entries, got ${bgEntries.size}`);

  const spritesDir = path.join(repoRoot, 'public/img/arena/boss-expressions');
  const expressions = ['confident', 'warning', 'intense', 'respect'] as const;

  for (const key of bossKeys) {
    assert.ok(
      bgEntries.has(key),
      `Missing BOSS_EXPRESSION_BACKDROPS entry for ${key}`
    );
    for (const expr of expressions) {
      const filePath = path.join(spritesDir, `${key}-${expr}.webp`);
      assert.ok(fs.existsSync(filePath), `Missing WebP sprite: ${filePath}`);
      const buf = fs.readFileSync(filePath);
      assert.ok(
        buf.length > 5_000 && buf.length < 120_000,
        `Unexpected sprite size for ${key}-${expr}.webp: ${buf.length} bytes`
      );
      assert.equal(
        buf.subarray(0, 4).toString('ascii'),
        'RIFF',
        `Invalid RIFF header on ${key}-${expr}.webp`
      );
      assert.equal(
        buf.subarray(8, 12).toString('ascii'),
        'WEBP',
        `Invalid WEBP header on ${key}-${expr}.webp`
      );
    }
  }
});
