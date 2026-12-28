import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { compile, open } from './tradeIntent.fixture.js';

// 12-28 (Mikey): the spoils said "Forge Ready!" because one material was
// covered, and the Forge then opened on a card that could not be made while
// the recipes that could be were out of sight below it.
const { chromium } = createRequire(import.meta.url)('/Users/mikey/.npm-packages/lib/node_modules/playwright');
const repo = process.env.TRADE_SRC || fileURLToPath(new URL('..', import.meta.url));
const shots = process.env.FORGE_SHOTS;
const CARD = 'Common Word Battle Black Card';

let browser;
test.before(async () => {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
});
test.after(() => browser?.close());

let lootBundle;
async function spoils(recipeHint, width = 390) {
  lootBundle ||= (await build({
    stdin: {
      contents: `
        import React from 'react';
        import { createRoot } from 'react-dom/client';
        import LootWindow from '~/containers/Chat/Body/Collect/Vocabulary/WordBattle/LootWindow';
        window.show = (summary) => createRoot(document.getElementById('root')).render(<LootWindow won instant summary={summary} onRevealed={() => {}} />);`,
      resolveDir: repo, loader: 'tsx'
    },
    bundle: true, write: false, format: 'iife', platform: 'browser', logLevel: 'error',
    alias: { '~': path.join(repo, 'src') },
    loader: { '.png': 'dataurl', '.svg': 'dataurl', '.mp3': 'dataurl', '.wav': 'dataurl' },
    define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"development"' },
    plugins: [{
      name: 'spoils',
      setup(b) {
        b.onResolve({ filter: /SatchelModal$/ }, () => ({ path: 'satchel', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export default (p) => { window.opened = [p.initialTab, p.initialRecipeSlug]; return null; }', loader: 'js' }));
      }
    }]
  })).outputFiles[0].text;
  const page = await browser.newPage({ viewport: { width, height: 480 } });
  await page.setContent('<!doctype html><style>*{box-sizing:border-box}html{font-size:10px}body{margin:0;padding:12px;background:#0d0a1a;font-family:Arial,sans-serif}</style><div id="root"></div>');
  await page.addScriptTag({ content: lootBundle });
  await page.evaluate((hint) => window.show({
    basePoints: 4, xp: 5600, coins: 560,
    drops: [{ kind: 'satchel_item', itemSlug: 'ink_dust', name: 'Ink Dust', category: 'reagent', rarity: 'common', iconKey: 'ink_dust', quantity: 6, tradable: true, flavorText: 'Dust', newBalance: 2083, recipeHint: hint }]
  }), recipeHint);
  await page.getByTestId('battle-loot-window').waitFor();
  return page;
}

// The rewards slide in one by one: wait until they have settled.
async function shoot(page, name) {
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
}

test('the spoils name what is short, and only promise what can be made', async () => {
  const short = await spoils({ recipeSlug: 'forge_wb_black_common', recipeName: CARD, owned: 4, required: 8, ready: false, needs: 'Parchment Essence' });
  await short.getByRole('button', { name: `Parchment Essence 4/8 for ${CARD}` }).waitFor();
  assert.equal(await short.getByText(/Ready/).count(), 0);
  assert.ok(await short.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (shots) await shoot(short, 'spoils-short');
  // Not aimed at the card: the Forge opens on something they can make.
  await short.getByRole('button', { name: 'Forge Bench' }).click();
  assert.deepEqual(await short.evaluate(() => window.opened), ['forge', null]);
  await short.close();

  const ready = await spoils({ recipeSlug: 'craft_ink_vial', recipeName: 'Ink Vial', owned: 2083, required: 15, ready: true });
  await ready.getByRole('button', { name: 'Ready to make: Ink Vial' }).waitFor();
  if (shots) await shoot(ready, 'spoils-ready');
  await ready.getByRole('button', { name: 'Forge Ready!' }).click();
  assert.deepEqual(await ready.evaluate(() => window.opened), ['forge', 'craft_ink_vial']);
  await ready.close();
});

for (const width of [1280, 390]) {
  test(`${width}px: what can be made now comes first in the Forge`, async () => {
    const page = await open(browser, await compile(), {
      width, startAt: '/trade?tab=forge',
      owned: { ink_dust: 2083, parchment_essence: 4, silent_letter_fossil: 20, elite_prism: 10 },
      recipes: [
        ['forge_wb_black_common', CARD, { ink_dust: 100, parchment_essence: 8 }],
        ['craft_syntax_crystal', 'Syntax Crystal', { elite_prism: 9 }],
        ['craft_bound_ink_ingot', 'Bound Ink Ingot', { ink_dust: 60, parchment_essence: 6 }],
        ['craft_elite_prism', 'Elite Prism', { ink_dust: 10, silent_letter_fossil: 5 }]
      ]
    });
    const now = page.getByRole('group', { name: 'Ready to make now' }).getByRole('button');
    await now.first().waitFor();
    assert.deepEqual((await now.allInnerTexts()).map((t) => t.replace(/READY|\s+/g, ' ').trim()), ['Syntax Crystal', 'Elite Prism']);
    await page.locator('.anvil-title').getByText('Syntax Crystal').waitFor();
    await now.nth(1).click();
    await page.locator('.anvil-title').getByText('Elite Prism').waitFor();
    assert.equal(await page.locator('.anvil-cta button').isEnabled(), true);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (shots) {
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(700);
      await page.screenshot({ path: path.join(shots, `forge-now-${width}.png`) });
    }
    assert.deepEqual(page.errors, []);
    await page.close();
  });
}
