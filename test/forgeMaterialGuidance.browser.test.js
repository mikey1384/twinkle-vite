import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// The Forge for someone short of materials, rendered for real against an
// in-page fake server: tapping a material they own none of opens that material
// (also with an empty Satchel), and the bench says where to get it.
// FORGE_SHOTS=<dir> saves screenshots.

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ||
  path.join(homedir(), '.npm-packages/lib/node_modules/playwright'));
const repo = fileURLToPath(new URL('..', import.meta.url));
const shots = process.env.FORGE_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

// Made-up holdings. The "Found in" lines are the API's own output
// (helpers/inventory/dropSources.ts, 2026-12-26).
const NAMES = {
  ink_dust: ['Ink Dust', 'common', 'reagent'],
  parchment_essence: ['Parchment Essence', 'common', 'reagent'],
  bound_ink_ingot: ['Bound Ink Ingot', 'uncommon', 'catalyst'],
  silent_letter_fossil: ['Silent-Letter Fossil', 'uncommon', 'shard'],
  root_word_amber: ['Root-Word Amber', 'uncommon', 'shard'],
  boss_lexicon_core: ['Boss Lexicon Core', 'epic', 'core']
};
const FOUND_IN = {
  parchment_essence: [
    { key: 'word_battle', label: 'Word Battles', detail: 'Lv1 45% · Lv2 40% · Lv3 30% · Lv4 18% · Lv5 12%' },
    { key: 'ai_card_distill', label: 'Distilling', detail: 'Blue Rare ×1 · Pink Superior ×1, Rare ×4 · Orange Superior ×2 · Magenta Common ×1, Superior ×3 · Gold Common ×3 · Black Common ×3' },
    { key: 'vocab_roulette', label: 'Bonus Chance Roulette', detail: '2.5% per spin · ×2' }
  ],
  ink_dust: [
    { key: 'word_battle', label: 'Word Battles', detail: 'Every win · Lv1 2–3 · Lv2 2–4 · Lv3 3–5 · Lv4 4–6 · Lv5 6–9' },
    { key: 'arena_boss', label: 'Arena Bosses', detail: 'Every Arena Boss defeat' },
    { key: 'ai_card_distill', label: 'Distilling', detail: 'Blue Common ×3, Superior ×6, Rare ×18 · Pink Common ×8, Superior ×16, Rare ×55 · Orange Common ×12, Superior ×24, Elite ×30 · Magenta Common ×18, Superior ×35, Rare ×45 · Gold Common ×40, Superior ×15 · Black Common ×35, Rare ×40' },
    { key: 'disenchant', label: 'Disenchanting', detail: 'Break down any of 13 Satchel items' },
    { key: 'vocab_roulette', label: 'Bonus Chance Roulette', detail: '16% per spin · ×12–20' }
  ],
  silent_letter_fossil: [
    { key: 'word_battle', label: 'Word Battles', detail: 'Lv1 15% · Lv2 24% · Lv3 28% · Lv4 22% · Lv5 18%' },
    { key: 'arena_boss', label: 'Arena Bosses', detail: 'Every Arena Boss defeat' }
  ]
};
const RECIPES = [
  ['forge_wb_black_common', 'Common Word Battle Black Card', 'black_ai_card', 'common', { ink_dust: 100, parchment_essence: 8 }],
  ['forge_wb_black_superior', 'Superior Word Battle Black Card', 'black_ai_card', 'uncommon', { bound_ink_ingot: 2, silent_letter_fossil: 15, root_word_amber: 12 }],
  ['craft_bound_ink_ingot', 'Bound Ink Ingot', 'catalyst_transmute', 'uncommon', { ink_dust: 60, parchment_essence: 6 }]
];

const contexts = `
import { useSyncExternalStore } from 'react';
const { NAMES, FOUND_IN, RECIPES } = window.catalog;
const s = window.server;
const item = (slug) => ({ itemSlug: slug, name: NAMES[slug][0], rarity: NAMES[slug][1], category: NAMES[slug][2], iconKey: slug, tradable: true });
const uses = (slug) => RECIPES.filter((r) => r[4][slug]).map((r) => ({ recipeSlug: r[0], recipeName: r[1], category: r[2], rarity: r[3], outputType: 'x', requiredQty: r[4][slug] }));
const facts = (slug) => ({ flavorText: NAMES[slug][0] + ' flavor.', usedInRecipes: uses(slug), dropSources: FOUND_IN[slug] || [], disenchantIntoSlug: slug === 'ink_dust' ? null : 'ink_dust', disenchantIntoName: 'Ink Dust', disenchantQty: slug === 'ink_dust' ? 0 : 3 });
const lockedOf = (slug) => s.listed[slug] || 0;
const stamps = s.stamps && { cost: { ...item('boss_lexicon_core'), required: 1, owned: s.owned.boss_lexicon_core || 0, available: s.owned.boss_lexicon_core || 0, locked: 0, missing: s.owned.boss_lexicon_core ? 0 : 1 },
  directors: [{ examKey: 'sat-math', name: 'The Math Tutor', looks: { easy: 'a calculator' }, gold: false, stamps: [{ level: 'easy', state: 'ready' }] }] };
const forge = () => ({
  directorStamps: stamps || undefined,
  recentJobs: s.jobs, conqueredWords: [],
  satchel: {
    items: Object.entries(s.owned).map(([slug, quantity]) => ({ ...item(slug), ...facts(slug), stackCap: null, tags: [], sourceTags: [], visualMeta: null, quantity, lockedQuantity: lockedOf(slug), availableQuantity: quantity - lockedOf(slug) })),
    totalStacks: Object.keys(s.owned).length, totalEscrowed: 0, inkDustBalance: s.owned.ink_dust || 0
  },
  recipes: RECIPES.map(([slug, name, category, rarity, needs], sortOrder) => {
    const ingredientsDetailed = Object.entries(needs).map(([ing, required]) => { const owned = s.owned[ing] || 0; const available = owned - lockedOf(ing); return { ...item(ing), required, owned, available, locked: lockedOf(ing), missing: Math.max(0, required - available) }; });
    const craftable = ingredientsDetailed.every((i) => !i.missing);
    const card = category === 'black_ai_card';
    return { slug, name, category, rarity, sortOrder, description: card ? 'A genuine Black AI Card.' : 'A sturdy ingot.', outputType: card ? 'word_battle_black_card' : 'satchel_item',
      outputConfig: card ? { quality: slug.split('_').pop() } : { itemSlug: 'bound_ink_ingot', quantity: 1 }, ingredientsDetailed, craftable,
      blockedReason: craftable ? null : 'Gather or trade for the remaining materials to forge this recipe.' };
  })
});
const market = () => ({ recipes: [], feeRatePercent: 0, listingDurationHours: 168, updatedAt: 1, commodities: Object.keys(NAMES).map((slug) => ({ ...item(slug), ...facts(slug), ...(s.noRecipesInMarket ? { usedInRecipes: [] } : {}),
  lowestUnitPrice: s.forSale[slug] ? 20 : null, totalAvailable: s.forSale[slug] || 0, priceLevels: [], marketLowestUnitPrice: null, marketTotalAvailable: (s.forSale[slug] || 0) + lockedOf(slug), myListedQuantity: lockedOf(slug), myAvailableQuantity: s.owned[slug] || 0 })) });
const requestHelpers = {
  loadForgeState: async () => { const reply = s.forgeDown ? null : forge(); await s.forgeHeld; if (!reply) throw new Error('down'); return reply; },
  forgeRecipe: async () => {
    await s.craftHeld;
    if (s.craft === 'lost') throw { isTransportError: true, message: 'No answer.' };
    if (s.craft === 'refunded') throw { status: 409, code: 'FORGE_MINT_FAILED_REFUNDED', message: 'All of your materials were safely returned to your Satchel.' };
    return { card: { id: 5, word: 'owl', style: 'word battle' } };
  },
  loadAuctionHouseCommodities: async () => { s.marketReads++; const reply = s.marketDown ? null : market(); await s.marketHeld; if (!reply) throw new Error('down'); return reply; },
  loadMyAuctionHouseActivity: async () => ({ activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [], buyOrders: [] }),
  loadMarketPriceHistory: async () => null
};
const app = { user: { actions: {} }, requestHelpers };
export const useAppContext = (f) => f(app);
const watchers = new Set();
window.signInAs = (userId) => { s.userId = userId; watchers.forEach((w) => w()); };
const useUserId = () => useSyncExternalStore((w) => { watchers.add(w); return () => watchers.delete(w); }, () => s.userId);
export const useKeyContext = (f) => f({ myState: { userId: useUserId(), username: 'kid', twinkleCoins: 5000 } });
const blank = (f) => f({ state: { cardObj: {} }, actions: {} });
export { blank as useChatContext, blank as useViewContext, blank as useNotiContext, blank as useHomeContext, blank as useInputContext, blank as useContentContext, blank as useProfileContext, blank as useMissionContext, blank as useExploreContext, blank as useManagementContext, blank as useBuildContext, blank as useChessContext, blank as useInteractiveContext };
export const KeyContext = {};
`;

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faBolt, faBriefcase, faCoins, faExchangeAlt, faHammer, faLock, faShoppingBag, faSpinner, faTag, faWandMagicSparkles } from '@fortawesome/pro-solid-svg-icons';
import { requestSatchelReload } from '~/helpers/satchelSnapshot';
import { socket } from '~/constants/sockets/api';
import TwinkleTradeWorkspace from './src/components/Satchel/TwinkleTradeWorkspace';
library.add(faBolt, faBriefcase, faCoins, faExchangeAlt, faHammer, faLock, faShoppingBag, faSpinner, faTag, faWandMagicSparkles);
window.reloadSatchel = requestSatchelReload;
window.satchelUpdated = (userId) => socket.listeners('satchel_inventory_updated').forEach((told) => told({ userId }));
const root = createRoot(document.getElementById('root'));
const render = (isActive) => root.render(<MemoryRouter><TwinkleTradeWorkspace mode="page" isActive={isActive} initialTab="forge" onNavigateExternal={(to) => { window.wentTo = to; }} /></MemoryRouter>);
window.setTradeOpen = render;
render(true);
`;

async function compile() {
  const stubs = {
    '~/contexts': contexts,
    '~/theme/hooks/useRoleColor': 'export const useRoleColor = () => ({ color: "#418ceb", colorKey: "logoBlue", themeName: "logoBlue", getColor: () => "#418ceb" });',
    '~/components/AICard': 'export default () => null;',
    '~/components/Modals/AICardModal': 'export default () => null;',
    '~/helpers/analytics': 'export const trackEvent = () => {};'
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform',
    alias: { 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'forge-fixture',
      setup(b) {
        b.onResolve({ filter: /\?(url|worker|raw)$/ }, (a) => ({ path: a.path, namespace: 'asset' }));
        b.onLoad({ filter: /.*/, namespace: 'asset' }, () => ({ contents: 'export default ""' }));
        b.onResolve({ filter: /^~\// }, (a) => a.path in stubs
          ? { path: a.path, namespace: 'fixture' }
          : b.resolve(path.join(repo, 'src', a.path.slice(2)), { resolveDir: repo, kind: a.kind }));
        b.onLoad({ filter: /.*/, namespace: 'fixture' }, (a) => ({ contents: stubs[a.path], loader: 'jsx', resolveDir: repo }));
      }
    }]
  });
  return result.outputFiles[0].text;
}

let browser, bundle;
test.before(async () => {
  bundle = await compile();
  browser = await chromium.launch({ headless: true, args: ['--mute-audio'] });
});
test.after(() => browser?.close());

async function openForge({ owned = {}, forSale = {}, listed = {}, marketDown = false, marketHeld = false, stamps = false, noRecipesInMarket = false, jobs = [], brokenStorage = '', again = null, width = 1280 } = {}) {
  // `again` is the same browser loading the page anew.
  const page = again || await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 } });
  if (!again) {
    page.setDefaultTimeout(5000);
    page.errors = [];
    page.on('pageerror', (e) => page.errors.push(e.message));
    await page.route('**/*', (route) => route.request().isNavigationRequest()
      ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div><div id="outer-layer"></div>' })
      : route.abort());
  }
  await page.goto('http://forge.test/');
  if (brokenStorage) await page.evaluate((how) => {
    const fail = () => { throw new DOMException(how); };
    if (how === 'full') Storage.prototype.setItem = fail;
    else Object.defineProperty(window, 'localStorage', { get: fail });
  }, brokenStorage);
  await page.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px;--px: 1px}body{margin:0;padding:12px;background:#f5f7fa;font-family:-apple-system,Arial,sans-serif}' });
  await page.evaluate(([server, catalog]) => { window.server = server; window.catalog = catalog; if (server.marketHeld) holdMarket(); function holdMarket() { server.marketHeld = new Promise((done) => { window.releaseMarket = done; }); } },
    [{ userId: 7, owned, forSale, listed, marketDown, marketHeld, stamps, noRecipesInMarket, jobs, marketReads: 0 }, { NAMES, FOUND_IN, RECIPES }]);
  await page.addScriptTag({ content: bundle });
  await page.getByText('Required Materials').waitFor();
  await page.waitForFunction(() => window.server.marketReads > 0);
  await page.waitForTimeout(50);
  return page;
}

const row = (page, name) => page.getByRole('button', { name: new RegExp(`${name} .*\\(\\d+ of \\d+ available\\)`) });
const shoot = async (page, name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`), fullPage: true });
const SOME = { ink_dust: 31, silent_letter_fossil: 4, boss_lexicon_core: 1 };

// The inspector's own heading, not any mention of the name on the page.
async function assertOpened(page, name, held) {
  assert.equal(await page.locator('.insp-titles h4').innerText(), name);
  assert.match(await page.locator('.insp-counts').innerText(), new RegExp(`Held:\\s*${held}\\b`));
}

for (const width of [1280, 390]) {
  test(`${width}px: a material you own none of opens itself at 0, with where to get it`, async () => {
    const page = await openForge({ owned: SOME, width });
    await shoot(page, `forge-${width}`);
    await row(page, 'Parchment Essence').click();
    await page.waitForTimeout(500);
    await shoot(page, `tap-unowned-${width}`);
    await assertOpened(page, 'Parchment Essence', 0);
    assert.match(await page.locator('#trade-panel-satchel').innerText(), /Found in[\s\S]*Word Battles · Lv1 45%/i);
    assert.equal(await page.getByLabel('Quantity to disenchant').count(), 0);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    // The bag itself still opens on something they own.
    await page.getByRole('tab', { name: 'My Bag' }).click();
    assert.notEqual(await page.locator('.insp-titles h4').innerText(), 'Parchment Essence');
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test(`${width}px: it also opens with an empty Satchel`, async () => {
    const page = await openForge({ width });
    await row(page, 'Parchment Essence').click();
    await page.waitForTimeout(500);
    await shoot(page, `tap-empty-satchel-${width}`);
    await assertOpened(page, 'Parchment Essence', 0);
    await page.getByRole('tab', { name: 'My Bag' }).click();
    await page.getByText('Your Satchel is ready for adventure').waitFor();
    await page.close();
  });
}

test('an owned material still opens itself, and a bag tap replaces an unowned one', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Ink Dust').click();
  await assertOpened(page, 'Ink Dust', 31);
  await page.getByRole('tab', { name: /Forge Bench/ }).click();
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await page.getByRole('button', { name: /^Silent-Letter Fossil, quantity 4/ }).click();
  await assertOpened(page, 'Silent-Letter Fossil', 4);
  await page.close();
});

test('without market data the material still opens by name', async () => {
  const page = await openForge({ marketDown: true });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  assert.equal(await page.getByRole('button', { name: 'Buy in Trade' }).count(), 1);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('the bench says where missing Parchment and Dust come from, and that distilling uses the card up', async () => {
  const page = await openForge({ owned: SOME });
  assert.match(await row(page, 'Parchment Essence').innerText(), /Word Battles, Distilling, Bonus Chance Roulette · none for sale/);
  assert.match(await row(page, 'Ink Dust').innerText(), /Word Battles, Arena Bosses, Distilling · none for sale/);
  const tip = page.locator('.distill-callout');
  assert.equal(await tip.count(), 1);
  assert.match(await tip.innerText(), /Need Parchment Essence and Ink Dust\? Distill a Common Gold AI Card \(3 Parchment Essence \+ 40 Ink Dust\) or a Superior Magenta one \(3 Parchment Essence \+ 35 Ink Dust\)\. Distilling uses up the card \(0 Coins, no Burn XP\)\./);
  assert.equal(await page.getByRole('button', { name: 'Buy in Trade' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Post buy order' }).count(), 2);
  await page.getByRole('button', { name: 'My AI Cards →' }).click();
  assert.equal(await page.evaluate(() => window.wentTo), '/ai-cards?search[owner]=kid');
  assert.equal(await page.evaluate(() => window.server.marketReads), 1, 'no request added for this');
  await page.close();
});

test('with stock for sale it offers to buy; with nothing missing it says nothing', async () => {
  const page = await openForge({ owned: { ink_dust: 100 }, forSale: { parchment_essence: 9 } });
  assert.match(await row(page, 'Parchment Essence').innerText(), /Bonus Chance Roulette, or Trade/);
  assert.equal(await page.getByRole('button', { name: 'Buy in Trade' }).count(), 1);
  assert.match(await page.locator('.distill-callout').innerText(), /^Need Parchment Essence\?/);
  assert.doesNotMatch(await row(page, 'Ink Dust').innerText(), /Word Battles/);
  await page.close();
  const full = await openForge({ owned: { ink_dust: 100, parchment_essence: 8 } });
  assert.equal(await full.locator('.distill-callout').count(), 0);
  await full.close();
});

const change = async (page, next) => {
  await page.evaluate((next) => { Object.assign(window.server, next); window.reloadSatchel(); }, next);
  await page.waitForTimeout(100);
};
const mainTab = (page, name) => page.getByRole('tab', { name }).click();
const holdMarket = (page) => page.evaluate(() => { window.server.marketHeld = new Promise((done) => { window.releaseMarket = done; }); });
const buyButton = (page) => page.locator('.insp-counts ~ div button', { hasText: /Buy in Trade|Post buy order/ });
const parchmentRow = async (page) => (await row(page, 'Parchment Essence').innerText()).replace(/\s+/g, ' ');

test('your own listings are not "none for sale"', async () => {
  const page = await openForge({ owned: { ink_dust: 31, parchment_essence: 8 }, listed: { parchment_essence: 8 } });
  assert.match(await parchmentRow(page), /Roulette · only your 8 listed/);
  assert.doesNotMatch(await parchmentRow(page), /none for sale/i);
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 8);
  assert.match(await buyButton(page).innerText(), /^only your 8 listed · Post buy order$/i);
  await page.close();
});

test('while the market loads or fails, the bench never says none are for sale', async () => {
  const page = await openForge({ owned: SOME, marketHeld: true });
  const unknown = async () => {
    assert.equal(await page.getByRole('button', { name: 'Buy in Trade' }).count(), 2);
    assert.doesNotMatch(await page.locator('#trade-panel-satchel').innerText(), /none for sale|Post buy order/i);
  };
  await unknown();
  await page.evaluate(() => window.releaseMarket());
  await page.getByRole('button', { name: 'Post buy order' }).first().waitFor();

  // Back from another tab, the old counts are not facts: neither while the
  // new read is on its way nor after it fails.
  await holdMarket(page);
  await page.evaluate(() => { window.server.marketDown = true; });
  await mainTab(page, /My Trades/);
  await mainTab(page, /^Satchel/);
  await page.getByText('Required Materials').waitFor();
  await unknown();
  // Where it drops is not market news, so that stays.
  assert.match(await parchmentRow(page), /Word Battles, Distilling, Bonus Chance Roulette, or Trade/);
  await page.evaluate(() => window.releaseMarket());
  await page.waitForTimeout(100);
  await unknown();
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('another member signing in does not inherit the last one\'s market', async () => {
  const page = await openForge({ owned: SOME });
  await page.getByRole('button', { name: 'Post buy order' }).first().waitFor();
  await holdMarket(page);
  await page.evaluate(() => window.signInAs(8));
  await page.getByText('Required Materials').waitFor();
  await page.waitForTimeout(100);
  assert.equal(await page.getByRole('button', { name: 'Post buy order' }).count(), 0);
  await page.evaluate(() => window.releaseMarket());
  await page.getByRole('button', { name: 'Post buy order' }).first().waitFor();
  await page.close();
});

test('an opened unowned material is gone after another main tab', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await mainTab(page, /My Trades/);
  await mainTab(page, /^Satchel/);
  await assertOpened(page, 'Ink Dust', 31);
  await page.close();
});

test('it is gone after a jump to a recipe', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await page.locator('#trade-panel-satchel').getByText('Common Word Battle Black Card').click();
  await page.getByText('Required Materials').waitFor();
  await page.getByRole('tab', { name: 'My Bag' }).click();
  await assertOpened(page, 'Ink Dust', 31);
  await page.close();
});

test('once acquired it is an ordinary item, and does not return at 0 when used up', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await change(page, { owned: { ...SOME, parchment_essence: 2 } });
  await assertOpened(page, 'Parchment Essence', 2);
  await change(page, { owned: SOME });
  await assertOpened(page, 'Ink Dust', 31);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('390px: beside Sell on Market the buy button keeps to one line', async () => {
  const page = await openForge({ owned: SOME, width: 390 });
  await row(page, 'Ink Dust').click();
  await page.waitForTimeout(500);
  await shoot(page, 'tap-owned-390');
  await assertOpened(page, 'Ink Dust', 31);
  assert.equal(await page.getByRole('button', { name: 'Sell on Market' }).count(), 1);
  assert.equal(await buyButton(page).innerText(), 'Post buy order');
  const lines = await buyButton(page).locator('span').last().evaluate((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).fontSize));
  assert.ok(lines < 2, `label is ${lines} font sizes tall`);
  await page.close();
});

test('recipes missing from the market come from the Forge, and nothing leaves an empty heading', async () => {
  const page = await openForge({ owned: { ink_dust: 5 }, noRecipesInMarket: true, stamps: true });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  assert.match(await page.locator('.insp-recipes').innerText(), /Used to craft[\s\S]*Bound Ink Ingot/);
  await page.getByRole('tab', { name: /Forge Bench/ }).click();
  await page.getByRole('button', { name: /The Math Tutor/ }).click();
  await row(page, 'Boss Lexicon Core').click();
  await assertOpened(page, 'Boss Lexicon Core', 0);
  assert.equal(await page.getByText('Crafting & Collection').count(), 0);
  await page.close();
});

test('the older hints follow the market too', async () => {
  const page = await openForge({ owned: SOME });
  await page.getByRole('button', { name: /Superior Word Battle Black Card/ }).first().click();
  const ingot = page.getByRole('button', { name: /Open Forge recipe for Bound Ink Ingot/ });
  assert.match(await ingot.innerText(), /craft it here · none for sale/);
  assert.doesNotMatch(await page.locator('.slots-list').innerText(), /or Trade|buy in Trade/);
  await page.close();
});

test('"Post buy order" opens that material\'s order form', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').locator('xpath=..').getByRole('button', { name: 'Post buy order' }).click();
  await page.getByLabel('Post a buy order for Parchment Essence').waitFor();
  assert.deepEqual(page.errors, []);
  await page.close();
});

const signIn = async (page, userId, next = {}) => {
  await page.evaluate(([userId, next]) => { Object.assign(window.server, next); window.signInAs(userId); }, [userId, next]);
  await page.waitForTimeout(150);
};
// Lets a held reply land, and gives the page time to (wrongly) use it.
const land = async (page, release) => {
  await page.evaluate((release) => window[release](), release);
  await page.waitForTimeout(150);
};
const assertMarketUnknown = async (page) => {
  assert.equal(await page.getByRole('button', { name: 'Post buy order' }).count(), 0);
  assert.equal(await page.getByRole('button', { name: 'Buy in Trade' }).count(), 2);
};

test('a selection goes with the member who made it', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await signIn(page, 8);
  await assertOpened(page, 'Ink Dust', 31);
  // An owned item too, even one the next member also owns.
  await page.getByRole('button', { name: /^Silent-Letter Fossil, quantity 4/ }).click();
  await assertOpened(page, 'Silent-Letter Fossil', 4);
  await signIn(page, 9);
  await assertOpened(page, 'Ink Dust', 31);
  await page.close();
});

test('the next member with an empty Satchel sees their own empty bag', async () => {
  const page = await openForge({ owned: SOME });
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  await signIn(page, 8, { owned: {} });
  await page.getByText('Your Satchel is ready for adventure').waitFor();
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('a late market reply from an earlier visit is ignored', async () => {
  const page = await openForge({ owned: SOME, marketHeld: true });
  await page.evaluate(() => { window.releaseEarlier = window.releaseMarket; });
  await mainTab(page, /My Trades/);
  await page.evaluate(() => { Object.assign(window.server, { marketHeld: null, marketDown: true }); });
  await mainTab(page, /^Satchel/);
  await page.getByText('Required Materials').waitFor();
  await assertMarketUnknown(page);
  await land(page, 'releaseEarlier');
  await assertMarketUnknown(page);
  await page.close();
});

test('a late market reply for the previous member is ignored', async () => {
  const page = await openForge({ owned: SOME, marketHeld: true });
  await page.evaluate(() => { window.releaseEarlier = window.releaseMarket; });
  await signIn(page, 8, { marketHeld: null, marketDown: true });
  await page.getByText('Required Materials').waitFor();
  await assertMarketUnknown(page);
  await land(page, 'releaseEarlier');
  await assertMarketUnknown(page);
  await page.close();
});

test('a material you have enough of reads the same in the Forge and the bag', async () => {
  const page = await openForge({ owned: { ink_dust: 100, boss_lexicon_core: 1 }, stamps: true });
  await page.getByRole('button', { name: /The Math Tutor/ }).click();
  const core = await row(page, 'Boss Lexicon Core').innerText();
  assert.match(core, /1 \/ 1/);
  assert.match(core, /Arena Bosses · none for sale/);
  assert.doesNotMatch(core, /Trade/);
  // An ordinary one still has no hint.
  assert.equal(await row(page, 'Ink Dust').locator('.slot-hint').count(), 0);
  await row(page, 'Boss Lexicon Core').click();
  await assertOpened(page, 'Boss Lexicon Core', 1);
  assert.equal(await buyButton(page).innerText(), 'Post buy order');
  await page.close();
});

test('once their listings may have changed, the old count is not shown', async () => {
  const page = await openForge({ owned: { ink_dust: 31, parchment_essence: 8 }, listed: { parchment_essence: 8 } });
  assert.match(await parchmentRow(page), /only your 8 listed/);
  // Someone else's update changes nothing.
  await page.evaluate(() => window.satchelUpdated(8));
  assert.match(await parchmentRow(page), /only your 8 listed/);
  await page.evaluate(() => { Object.assign(window.server, { owned: { ink_dust: 31 }, listed: {} }); window.satchelUpdated(7); });
  await page.waitForTimeout(150);
  await assertMarketUnknown(page);
  assert.match(await parchmentRow(page), /Roulette, or Trade/);
  await row(page, 'Parchment Essence').click();
  await assertOpened(page, 'Parchment Essence', 0);
  assert.equal(await buyButton(page).innerText(), 'Buy in Trade');
  assert.equal(await page.evaluate(() => window.server.marketReads), 1, 'no request added for this');
  await page.close();
});

test('a market read overtaken by a Satchel change gives sources, not stock', async () => {
  const page = await openForge({ owned: { ink_dust: 31, parchment_essence: 8 }, listed: { parchment_essence: 8 }, marketHeld: true });
  await page.evaluate(() => { Object.assign(window.server, { owned: { ink_dust: 31 }, listed: {} }); window.satchelUpdated(7); });
  await land(page, 'releaseMarket');
  assert.match(await parchmentRow(page), /Roulette, or Trade/);
  await assertMarketUnknown(page);
  await page.close();
});

test('a shortage shows even where no source is known', async () => {
  const page = await openForge({ owned: SOME });
  await page.getByRole('button', { name: /Superior Word Battle Black Card/ }).first().click();
  assert.match(await row(page, 'Root-Word Amber').innerText(), /none for sale/i);
  await page.close();
});

// ---- A Black Card forge the server cut short and refunded ----

const HOUR = 3600;
const blackCard = (over = {}, hoursAgo = 1) => {
  const at = Math.floor(Date.now() / 1000) - hoursAgo * HOUR;
  return { id: 40, recipeSlug: 'forge_wb_black_common', status: 'refunded', outputType: 'word_battle_black_card', outputRefId: null,
    outputPayload: { refunded: true, reasonNote: 'forge_interrupted' }, createdAt: at - 1200, completedAt: at, ...over };
};
const ENOUGH = { ink_dust: 100, parchment_essence: 8 };
const REFUNDED = 'Your last Black Card forge was interrupted. Everything it used was returned to you.';
const closeNotice = (page) => page.getByRole('button', { name: 'Close refund notice' });
async function assertNotice(page, shown) {
  assert.equal(await page.getByText(REFUNDED, { exact: true }).count(), shown ? 1 : 0);
  assert.equal(await closeNotice(page).count(), shown ? 1 : 0);
}
const settle = (page) => page.waitForTimeout(150);
const benchTab = (page) => page.getByRole('tab', { name: /Forge Bench/ }).click();

for (const width of [1280, 390]) {
  test(`refund notice, ${width}px: up for the visit, then not again`, async () => {
    // A later ingot craft is not a Black Card, so it hides nothing.
    const jobs = [blackCard({ id: 41, outputType: 'satchel_item', status: 'completed', outputPayload: null }), blackCard()];
    const page = await openForge({ owned: ENOUGH, jobs, width });
    await shoot(page, `refund-notice-${width}`);
    await assertNotice(page, true);
    const button = await closeNotice(page).boundingBox();
    assert.ok(button.width >= 44 && button.height >= 44, 'comfortable to tap');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
    // Looking around, and a reload of the Satchel, are the same visit.
    await page.getByRole('tab', { name: 'My Bag' }).click();
    await benchTab(page);
    await assertNotice(page, true);
    await page.evaluate(() => window.reloadSatchel());
    await settle(page);
    await assertNotice(page, true);
    // Closing Twinkle Trade ends it, and so does loading the page again.
    await page.evaluate(() => window.setTradeOpen(false));
    await settle(page);
    await page.evaluate(() => window.setTradeOpen(true));
    await settle(page);
    await assertNotice(page, false);
    await openForge({ owned: ENOUGH, jobs, again: page });
    await assertNotice(page, false);
    // The next interrupted forge is news again.
    await openForge({ owned: ENOUGH, jobs: [blackCard({ id: 50 }), ...jobs], again: page });
    await assertNotice(page, true);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
}

test('refund notice: the × closes it for good', async () => {
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard()] });
  await closeNotice(page).click();
  await assertNotice(page, false);
  await page.getByRole('tab', { name: 'My Bag' }).click();
  await benchTab(page);
  await assertNotice(page, false);
  await page.close();
});

test('refund notice: only for the last day', async () => {
  const old = await openForge({ owned: ENOUGH, jobs: [blackCard({}, 24.1)] });
  await assertNotice(old, false);
  await old.close();
  const recent = await openForge({ owned: ENOUGH, jobs: [blackCard({}, 23.9)] });
  await assertNotice(recent, true);
  await recent.close();
});

test('refund notice: not for a forge that failed in the ordinary way', async () => {
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard({ outputPayload: { refunded: true, reasonNote: 'model down' } })] });
  await assertNotice(page, false);
  await page.close();
});

test('refund notice: a newer Black Card craft takes its place', async () => {
  const made = blackCard({ id: 42, status: 'completed', outputRefId: 5, outputPayload: {} }, 0);
  const before = await openForge({ owned: ENOUGH, jobs: [made, blackCard()] });
  await assertNotice(before, false);
  await before.close();
  // Made here, while the notice is up.
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard()] });
  await assertNotice(page, true);
  await page.evaluate((jobs) => { window.server.jobs = jobs; }, [made, blackCard()]);
  await page.getByRole('button', { name: 'Forge Common Black Card' }).click();
  await page.getByText('FORGE COMPLETE').waitFor();
  await settle(page);
  // The banner would hide the notice by itself.
  await page.getByRole('button', { name: 'Dismiss forge result' }).click();
  await assertNotice(page, false);
  await page.close();
});

test('refund notice: never shown to the next member, nor marked seen for them', async () => {
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard()] });
  await assertNotice(page, true);
  // Watch every change on the page, so even a flash is caught.
  await page.evaluate((text) => {
    window.flashed = false;
    new MutationObserver(() => { if (window.server.userId === 8 && document.body.innerText.includes(text)) window.flashed = true; })
      .observe(document.body, { childList: true, subtree: true, characterData: true });
  }, REFUNDED);
  // Their own state fails to load, then is slow: the bench has old data only.
  await signIn(page, 8, { forgeDown: true, jobs: [] });
  await assertNotice(page, false);
  await page.evaluate(() => { Object.assign(window.server, { forgeDown: false, forgeHeld: new Promise((done) => { window.releaseForge = done; }) }); });
  await page.getByRole('button', { name: 'Retry' }).click();
  await settle(page);
  await assertNotice(page, false);
  await page.evaluate(() => window.releaseForge());
  await settle(page);
  await assertNotice(page, false);
  assert.equal(await page.evaluate(() => window.flashed), false);
  assert.equal(await page.evaluate(() => localStorage.getItem('forge-refund-seen:8')), null);
  // Their own refund is theirs, though its id is lower than the last member's.
  await signIn(page, 9, { forgeHeld: null, jobs: [blackCard({ id: 12 })] });
  await assertNotice(page, true);
  assert.deepEqual(page.errors, []);
  await page.close();
});

for (const brokenStorage of ['unavailable', 'full']) {
  test(`refund notice: storage ${brokenStorage}, still shown once in this tab`, async () => {
    const page = await openForge({ owned: ENOUGH, jobs: [blackCard()], brokenStorage });
    await assertNotice(page, true);
    await page.evaluate(() => window.setTradeOpen(false));
    await settle(page);
    await page.evaluate(() => window.setTradeOpen(true));
    await settle(page);
    await page.getByText('Required Materials').waitFor();
    await assertNotice(page, false);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
}

// A craft whose answer was lost, now retried; the retry is answered "refunded"
// when released.
async function retryLostCraft() {
  const page = await openForge({ owned: ENOUGH });
  await page.evaluate((jobs) => { Object.assign(window.server, { craft: 'lost', jobs }); }, [blackCard()]);
  await page.getByRole('button', { name: 'Forge Common Black Card' }).click();
  await page.getByRole('button', { name: 'Retry last craft' }).waitFor();
  await settle(page);
  await assertNotice(page, false);
  await page.evaluate(() => { Object.assign(window.server, { craft: 'refunded', craftHeld: new Promise((done) => { window.releaseCraft = done; }) }); });
  await page.getByRole('button', { name: 'Retry last craft' }).click();
  await settle(page);
  await assertNotice(page, false);
  return page;
}
async function assertToldOnce(page) {
  await assertNotice(page, true);
  await openForge({ owned: ENOUGH, jobs: [blackCard()], again: page });
  await assertNotice(page, false);
  assert.deepEqual(page.errors, []);
  await page.close();
}

test('refund notice: not beside "Retry last craft", once after the retry was refunded', async () => {
  const page = await retryLostCraft();
  await land(page, 'releaseCraft');
  await page.getByText('All of your materials were safely returned to your Satchel.').waitFor();
  assert.equal(await page.getByRole('button', { name: 'Retry last craft' }).count(), 0);
  await assertToldOnce(page);
});

test('refund notice: once, though they left the bench before the retry was refunded', async () => {
  const page = await retryLostCraft();
  await page.getByRole('tab', { name: 'My Bag' }).click();
  await land(page, 'releaseCraft');
  await benchTab(page);
  await assertToldOnce(page);
});

test('refund notice: once, though Twinkle Trade closed before the retry was refunded', async () => {
  const page = await retryLostCraft();
  await page.evaluate(() => window.setTradeOpen(false));
  await land(page, 'releaseCraft');
  await assertNotice(page, false);
  await page.evaluate(() => window.setTradeOpen(true));
  await settle(page);
  await assertToldOnce(page);
});

test('refund notice: once, though the reload after the refunded retry failed', async () => {
  const page = await retryLostCraft();
  await page.evaluate(() => { window.server.forgeDown = true; });
  await land(page, 'releaseCraft');
  await page.evaluate(() => { window.server.forgeDown = false; });
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await settle(page);
  await assertToldOnce(page);
});

test('refund notice: an older one stays away until a new craft has settled, whatever recipe is open', async () => {
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard()] });
  await assertNotice(page, true);
  const made = blackCard({ id: 42, status: 'completed', outputRefId: 5, outputPayload: {} }, 0);
  await page.evaluate((jobs) => { Object.assign(window.server, { jobs, forgeHeld: new Promise((done) => { window.releaseForge = done; }) }); }, [made, blackCard()]);
  await page.getByRole('button', { name: 'Forge Common Black Card' }).click();
  await page.getByText('FORGE COMPLETE').waitFor();
  await page.getByRole('button', { name: /Bound Ink Ingot/ }).first().click();
  await page.getByRole('button', { name: 'Dismiss forge result' }).click();
  await settle(page);
  await assertNotice(page, false);
  await land(page, 'releaseForge');
  await assertNotice(page, false);
  await page.close();
});

test('refund notice: an unconfirmed craft it never heard back from only delays it', async () => {
  const page = await openForge({ owned: ENOUGH });
  await page.evaluate((jobs) => { Object.assign(window.server, { craft: 'lost', jobs }); }, [blackCard()]);
  await page.getByRole('button', { name: 'Forge Common Black Card' }).click();
  await page.getByRole('button', { name: 'Retry last craft' }).waitFor();
  await settle(page);
  // Never shown, so not marked seen: a fresh page has no craft to retry.
  await openForge({ owned: ENOUGH, jobs: [blackCard()], again: page });
  await assertNotice(page, true);
  await page.close();
});

test('refund notice: a load that lands after Twinkle Trade closed does not use it up', async () => {
  const page = await openForge({ owned: ENOUGH });
  await page.evaluate((jobs) => { Object.assign(window.server, { jobs, forgeHeld: new Promise((done) => { window.releaseForge = done; }) }); window.reloadSatchel(); }, [blackCard()]);
  // The pop-up stays mounted while it fades out.
  await page.evaluate(() => window.setTradeOpen(false));
  await land(page, 'releaseForge');
  await assertNotice(page, false);
  assert.equal(await page.evaluate(() => localStorage.getItem('forge-refund-seen:7')), null);
  await page.evaluate(() => window.setTradeOpen(true));
  await settle(page);
  await assertNotice(page, true);
  await page.close();
});

test('refund notice: signing out ends it, also for the same member signing back in', async () => {
  const page = await openForge({ owned: ENOUGH, jobs: [blackCard()] });
  await assertNotice(page, true);
  await signIn(page, null);
  await page.getByText('Sign in to open Twinkle Trade').waitFor();
  await signIn(page, 7);
  await page.getByText('Required Materials').waitFor();
  await assertNotice(page, false);
  await page.close();
});

test('refund notice, 390px: a jump from the bag to a recipe lands on it', async () => {
  const page = await openForge({ owned: ENOUGH, width: 390 });
  await page.getByRole('tab', { name: 'My Bag' }).click();
  await page.evaluate((jobs) => { window.server.jobs = jobs; window.reloadSatchel(); }, [blackCard()]);
  await settle(page);
  const jump = async () => {
    await page.locator('.insp-recipes').getByText('Common Word Battle Black Card').click();
    await page.getByText('Required Materials').waitFor();
    await page.waitForTimeout(1000);
  };
  const inView = (locator) => locator.evaluate((el) => { const box = el.getBoundingClientRect(); return box.top >= 0 && box.bottom <= innerHeight; });
  await jump();
  await assertNotice(page, true);
  assert.ok(await inView(closeNotice(page)), 'the notice is on screen');
  // Without it, the jump goes to the recipe as before.
  await closeNotice(page).click();
  await page.getByRole('tab', { name: 'My Bag' }).click();
  await jump();
  assert.ok(await inView(page.locator('.anvil-desc')), 'the recipe is on screen');
  await page.close();
});
