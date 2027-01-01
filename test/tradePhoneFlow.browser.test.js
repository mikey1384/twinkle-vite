import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Trading on a phone, rendered for real against an in-page fake server:
// feedback must land on screen where the tap happened, the same order must not
// be one more tap away, and Back must return to the list.
// TRADE_SHOTS=<dir> saves screenshots.

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ||
  path.join(homedir(), '.npm-packages/lib/node_modules/playwright'));
const repo = fileURLToPath(new URL('..', import.meta.url));

const contexts = `
import { useSyncExternalStore } from 'react';
const listeners = new Set();
let version = 0;
const s = window.server;
const bump = () => { version++; listeners.forEach((l) => l()); };
const wait = () => new Promise((r) => setTimeout(r, s.delay));
function book() {
  return s.items.map((it) => {
    const mine = s.orders.filter((o) => o.itemSlug === it.itemSlug && o.status === 'active');
    const levels = new Map();
    for (const b of [...(s.rivals[it.itemSlug] || []).map((b) => ({ ...b })), ...mine.map((o) => ({ unitPrice: o.unitPrice, quantity: o.qtyRemaining, mine: true }))]) {
      const l = levels.get(b.unitPrice) || { unitPrice: b.unitPrice, quantity: 0, orderCount: 0, hasMine: false };
      l.quantity += b.quantity; l.orderCount++; l.hasMine ||= !!b.mine; levels.set(b.unitPrice, l);
    }
    const buyOrderLevels = [...levels.values()].sort((a, b) => b.unitPrice - a.unitPrice);
    return { ...it, flavorText: '', lowestUnitPrice: null, totalAvailable: 0, priceLevels: [], marketLowestUnitPrice: null,
      marketTotalAvailable: 0, myListedQuantity: 0, myAvailableQuantity: s.owned[it.itemSlug] || 0, usedInRecipes: [],
      highestBuyOrderPrice: buyOrderLevels[0]?.unitPrice ?? null, totalBuyOrderQty: buyOrderLevels.reduce((n, l) => n + l.quantity, 0),
      buyOrderLevels, executableBuyOrderLevels: s.rivals[it.itemSlug] || [], lastSoldPrice: 15 };
  });
}
const requestHelpers = {
  loadTradeFeed: async (a) => { s.feedReads.push(a); await wait(); if (s.failFeed) throw new Error('down'); return structuredClone(a.cursor ? s.feedMore : s.feed); },
  loadForgeState: async () => ({ satchel: { items: s.bag || [], inkDustBalance: 0, recipeViews: s.recipeViews }, recipes: [] }),
  loadMyListedAICards: async () => ({ cards: [] }), getMyAICardOffers: async () => ({ offers: [] }), getIncomingCardOffers: async () => ({ offers: [] }),
  loadAuctionHouseCommodities: async () => { s.reads++; s.reading++; await wait(); s.reading--; if (s.failReads) throw new Error('Could not reach the market.'); return { commodities: book(), recipes: [], feeRatePercent: 0, listingDurationHours: 48, updatedAt: 1 }; },
  loadMyAuctionHouseActivity: async () => { const uid = window.userId || 7; await wait(); if (s.slowOrders) await new Promise((r) => setTimeout(r, s.slowOrders)); if (uid !== 7) return { activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [], buyOrders: [] }; return { ...(s.refund ? { coins: s.refund } : {}), activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [], buyOrders: structuredClone(s.orders) }; },
  reclaimAuctionHouseBuyOrders: async () => ({}),
  createAuctionHouseBuyOrder: async (a) => {
    s.bids.push(a); await wait();
    if (s.refuse) throw Object.assign(new Error('Cheaper listing.'), { status: 409, code: 'ASK_AVAILABLE', details: { itemSlug: a.itemSlug, quantity: 1, unitPriceCoins: 5, maxTotalCoins: 5 } });
    if (s.failBid) throw Object.assign(new Error('Market is busy. Try again.'), { status: 429 });
    s.coins -= a.quantity * a.unitPrice;
    const order = { id: s.orders.length + 1, itemSlug: a.itemSlug, unitPrice: a.unitPrice, qtyTotal: a.quantity, qtyRemaining: a.quantity, escrowedCoins: a.quantity * a.unitPrice, status: 'active', expiresAt: Math.floor(Date.now() / 1000) + 604800 };
    s.orders.push(order); return { coins: s.coins, order };
  },
  instantSellAuctionHouseItem: async (a) => { const duplicate = s.sells.some((x) => x.clientRequestId === a.clientRequestId); s.sells.push(a); await wait(); if (s.dropReply) throw new Error('Network error.'); return { duplicate, coins: s.coins, filledQty: a.quantity, totalCoinsEarned: 32 }; },
  cancelAuctionHouseBuyOrder: async (id) => { s.cancels.push(id); await wait(); const o = s.orders.find((x) => x.id === id); o.status = 'cancelled'; s.coins += o.escrowedCoins; return { coins: s.coins, refundedCoins: o.escrowedCoins }; },
  loadMarketPriceHistory: async (p) => { const day = 86400; const start = 1797000000; return { assetType: 'material', scope: 'material', requestedWindow: p.window, effectiveWindow: p.window, medianPrice: 15, p25Price: 10, p75Price: 20, saleCount: 106, totalVolumeCoins: 25600, lowSample: false, series: [8, 13, 18, 11, 30, 31].map((m, i) => ({ dayStart: start + i * day * 2, medianPrice: m, minPrice: 5, maxPrice: m + 5, tradeCount: 5, totalQty: 9, volumeCoins: 90 })), recentSales: [], generatedAt: start, ...(s.prices?.[p.itemSlug] || {}) }; }
};
window.switchUser = (id) => { window.userId = id; bump(); };
const actions = { onSetUserState: ({ userId, newState }) => { if (userId !== (window.userId || 7)) return; window.coins = newState.twinkleCoins; bump(); } };
export const useAppContext = (f) => f({ user: { actions, state: { userObj: {} } }, requestHelpers });
export const useKeyContext = (f) => { useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version); return f({ myState: { userId: window.userId || 7, username: 'kid', twinkleCoins: window.coins }, theme: { xpNumber: { color: 'logoGreen' } } }); };
const blank = (f) => f({ state: { cardObj: {} }, actions: {} });
export { blank as useChatContext, blank as useViewContext, blank as useNotiContext, blank as useHomeContext, blank as useInputContext, blank as useContentContext, blank as useProfileContext, blank as useMissionContext, blank as useExploreContext, blank as useManagementContext, blank as useBuildContext, blank as useChessContext, blank as useInteractiveContext };
export const KeyContext = {};
`;

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faArrowsRotate, faArrowUp, faBackpack, faGavel, faBolt, faBriefcase, faChartLine, faChartPie, faCheck, faChevronDown, faChevronLeft, faChevronUp, faCircleCheck, faCoins, faCubes, faExchangeAlt, faHandshake, faShoppingBag, faSpinner, faTag } from '@fortawesome/pro-solid-svg-icons';
import AuctionHousePanel from './src/components/Satchel/AuctionHousePanel';
import TwinkleTradeWorkspace from './src/components/Satchel/TwinkleTradeWorkspace';
import { parseTradeSearchParams } from './src/containers/Explore/Trade/queryParams';
import { useTradeItemRoute } from './src/containers/Explore/Trade/useTradeItemRoute';
library.add(faArrowsRotate, faArrowUp, faBackpack, faGavel, faBolt, faBriefcase, faChartLine, faChartPie, faCheck, faChevronDown, faChevronLeft, faChevronUp, faCircleCheck, faCoins, faCubes, faExchangeAlt, faHandshake, faShoppingBag, faSpinner, faTag);
const noop = () => {};
const done = async () => {};
function Page() {
  const { onTradeRouteChange, ...route } = useTradeItemRoute();
  const navigate = useNavigate();
  window.goBack = () => navigate(-1);
  window.search = useLocation().search;
  if (window.wholePage) {
    const { tab, category } = parseTradeSearchParams(window.search);
    return <TwinkleTradeWorkspace mode="page" isActive initialTab={tab} initialAuctionCategory={category} onRouteStateChange={onTradeRouteChange} {...route} />;
  }
  return <AuctionHousePanel category="materials" onChangeCategory={noop} satchelItems={[]} onMutated={done}
    onOpenMyTrades={noop} onInspectCard={noop} onNavigateExternal={noop} {...route} />;
}
createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[window.startAt || '/trade?tab=auction']}><Page /></MemoryRouter>);
`;

async function compile() {
  const stubs = {
    '~/contexts': contexts,
    '~/theme/hooks/useRoleColor': 'export const useRoleColor = () => ({ color: "#418ceb", colorKey: "logoBlue", themeName: "logoBlue", getColor: () => "#418ceb" });',
    '~/components/AICard': 'export default () => null;',
    '~/helpers/analytics': 'export const trackEvent = () => {};'
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform',
    alias: { 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.ttf': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'trade-fixture',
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

async function open(browser, bundle, width, height, wholePage = false, setup = null) {
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  await page.route('**/*', (route) => route.abort());
  await page.setContent('<div id="root"></div><div id="outer-layer"></div>');
  await page.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px;--px: 1px}body{margin:0;padding:12px;background:#f5f7fa;font-family:-apple-system,Arial,sans-serif}' });
  await page.evaluate(() => {
    const names = ['Ink Dust', 'Parchment Essence', 'Bound Ink Ingot', 'Root-Word Amber', 'Syntax Crystal', 'Rare Spark', 'Elite Prism', 'Solar Relic', 'Boss Lexicon Core', 'Prismatic Lexicon Heart'];
    window.coins = 24741965;
    window.server = {
      delay: 60, coins: 24741965, reads: 0, reading: 0, bids: [], sells: [], cancels: [], orders: [], feedReads: [], owned: { ink_dust: 69 },
      rivals: { ink_dust: [{ unitPrice: 32, quantity: 7 }, { unitPrice: 30, quantity: 1 }] },
      items: names.map((name) => ({ itemSlug: name.toLowerCase().replace(/[ -]/g, '_'), name, category: 'reagent', rarity: 'common', iconKey: 'ink_dust' }))
    };
  });
  await page.evaluate((v) => { window.wholePage = v; }, wholePage);
  if (setup) await page.evaluate(setup);
  await page.addScriptTag({ content: bundle });
  if (!setup) await page.getByRole('button', { name: /^Ink Dust,/ }).waitFor();
  return page;
}

async function onScreen(page, locator) {
  await page.waitForTimeout(500); // smooth scroll
  const box = await locator.boundingBox();
  const { height } = page.viewportSize();
  return !!box && box.y >= 0 && box.y + box.height <= height;
}

test('phone trading: one view at a time, answers where you tapped, no accidental repeat, Back works', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const shots = process.env.TRADE_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const shot = (page, name) => shots && page.screenshot({ path: path.join(shots, `${name}.png`) });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await open(browser, bundle, 390, 760);
  const row = page.getByRole('button', { name: /^Ink Dust,/ });
  const post = page.getByRole('button', { name: /^Post buy order/ });
  const receipt = page.getByTestId('ah-receipt');
  const refresh = page.getByRole('button', { name: /^(Refresh|Refreshing|Up to date)$/ });
  await shot(page, '1-list');

  // List only; opening a material replaces it and adds a history entry.
  assert.equal(await post.isVisible(), false);
  await row.click();
  await post.waitFor();
  assert.equal(await row.isVisible(), false);
  assert.equal(await page.evaluate(() => window.search), '?item=ink_dust');
  await page.getByRole('button', { name: 'Match top offer (32)' }).waitFor();
  await page.getByText('Usual price').waitFor();
  assert.equal(await page.getByTestId('ah-high-bid-warning').count(), 0, 'our own suggested price never warns');

  // The advanced parts start as closed lines, and each still opens.
  assert.equal(await page.getByTestId('ah-live-orders').count(), 0);
  assert.equal(await page.getByTestId('ah-material-price-history').count(), 0);
  await page.getByRole('button', { name: /^Buyers and sellers/ }).click();
  await page.getByTestId('ah-live-orders').getByText('7 wanted').waitFor();
  await page.getByRole('button', { name: /^Buyers and sellers/ }).click();
  await page.getByRole('button', { name: /^Price history/ }).click();
  await page.getByTestId('ah-material-price-history').getByText('106 sales').waitFor();
  await page.getByRole('button', { name: /^Price history/ }).click();

  // A price far above usual says so before any Coins move.
  await page.locator('#ah-bid-price').fill('100');
  await page.locator('#ah-bid-qty').fill('1000');
  await page.getByText('That’s about 7× the usual price').waitFor();
  await post.scrollIntoViewIfNeeded();
  await shot(page, '2-form');

  // A failed post reports next to the button and keeps the form.
  await page.evaluate(() => { window.server.failBid = true; });
  await post.click();
  const error = page.getByRole('alert');
  await error.waitFor();
  assert.equal(await onScreen(page, error), true, 'error is on screen');
  assert.equal(await page.locator('#ah-bid-qty').inputValue(), '1000');
  await page.evaluate(() => { window.server.failBid = false; });

  // A confirmed post is on screen without scrolling, and Post is gone.
  await post.click();
  await receipt.waitFor();
  assert.equal(await onScreen(page, receipt), true, 'receipt is on screen');
  assert.equal(await post.count(), 0, 'the same order is not one tap away');
  assert.match(await receipt.innerText(), /1,000× Ink Dust at 100 Coins each/);
  assert.match(await receipt.innerText(), /24,641,965 Coins/);
  const orders = page.getByTestId('ah-my-item-orders');
  await orders.getByText('Buying 1,000 at 100 Coins each').waitFor();
  await page.getByText('(yours)').waitFor();
  await shot(page, '3-receipt');

  // Afterwards the suggested offers are someone else's, not our own 100.
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Outbid (33)' }).waitFor();
  assert.equal(await page.getByRole('button', { name: /\(10[01]\)/ }).count(), 0);
  assert.equal(await page.locator('#ah-bid-qty').inputValue(), '1');

  // Undo from the same place.
  await orders.getByRole('button', { name: /^Cancel/ }).click();
  await page.getByText('100,000 Coins are back in your balance.').waitFor();
  assert.equal(await onScreen(page, receipt), true);
  await orders.waitFor({ state: 'detached' });

  // Refresh visibly works, finishes, and admits failure without wiping the page.
  await page.evaluate(() => { window.server.delay = 300; });
  const reads = await page.evaluate(() => window.server.reads);
  await refresh.click();
  await page.getByRole('button', { name: 'Refreshing' }).waitFor();
  await page.getByRole('button', { name: 'Up to date' }).waitFor();
  assert.equal(await page.evaluate(() => window.server.reads), reads + 1);
  await page.getByRole('button', { name: 'Refresh', exact: true }).waitFor();
  await page.evaluate(() => { window.server.failReads = true; });
  await refresh.click();
  await page.getByText('Could not reach the market.').locator('visible=true').waitFor();
  await page.evaluate(() => { window.server.failReads = false; window.server.delay = 20; });
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.getByText('Could not reach the market.').first().waitFor({ state: 'detached' });

  // Browser Back and the on-page button both return to the list.
  await page.evaluate(() => window.goBack());
  await row.waitFor();
  await row.click();
  await page.getByRole('button', { name: 'All materials' }).click();
  await row.waitFor();
  assert.equal(await page.evaluate(() => window.search), '?tab=auction');

  await row.click();
  await post.waitFor();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 760 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `fits ${width}px`);
  }
  assert.deepEqual(page.errors, []);

  // Desktop keeps the list beside the material.
  const wide = await open(browser, bundle, 1280, 900);
  await wide.getByRole('button', { name: /^Ink Dust,/ }).click();
  assert.equal(await wide.getByRole('button', { name: /^Ink Dust,/ }).isVisible(), true);
  assert.equal(await wide.getByRole('button', { name: /^Post buy order/ }).isVisible(), true);
  assert.equal(await wide.getByRole('button', { name: 'All materials' }).count(), 0);
  assert.equal(await wide.evaluate(() => window.search), '?tab=auction');
  await shot(wide, '4-desktop');
});

test('slow answers, double taps, old prices and account switches never cause or hide a trade', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await open(browser, bundle, 390, 760);
  const server = (patch) => page.evaluate((p) => Object.assign(window.server, p), patch);
  const calls = (key) => page.evaluate((k) => window.server[k].length, key);
  const row = page.getByRole('button', { name: /^Ink Dust,/ });
  const post = page.getByRole('button', { name: /^Post buy order/ });
  const receipt = page.getByTestId('ah-receipt');
  const back = page.getByRole('button', { name: 'All materials' });

  // Leaving before the answer arrives: the result still shows, on the list.
  await row.click();
  await page.getByRole('button', { name: 'Match top offer (32)' }).waitFor();
  await server({ delay: 400 });
  await post.click();
  await page.evaluate(() => window.goBack());
  const away = page.getByText(/^Buy order posted: 1× Ink Dust/);
  await away.waitFor();
  assert.equal(await onScreen(page, away), true);
  assert.equal(await calls('bids'), 1);

  // The answer for one material never lands on another.
  await row.click();
  await post.click();
  await back.click();
  await page.getByRole('button', { name: /^Parchment Essence,/ }).click();
  await page.waitForTimeout(1000);
  assert.equal(await receipt.count(), 0);
  await back.click();

  // Two fast taps on Cancel send one request.
  await server({ delay: 200 });
  await row.click();
  const cancel = page.getByTestId('ah-my-item-orders').getByRole('button', { name: /^Cancel/ }).first();
  await cancel.waitFor();
  await cancel.evaluate((b) => { b.click(); b.click(); });
  await receipt.getByText('Buy order cancelled').waitFor();
  assert.match(await receipt.innerText(), /33 Coins are back|32 Coins are back/);
  assert.equal(await calls('cancels'), 1);
  await page.getByRole('button', { name: 'Done' }).click();

  // While prices could not be refreshed, nothing can be bought or sold.
  const sell = page.getByRole('button', { name: /^Instant Sell/ });
  await server({ failReads: true, delay: 20 });
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.getByText('Could not reach the market.').locator('visible=true').waitFor();
  assert.equal(await post.isEnabled(), false);
  await page.getByRole('tab', { name: /^Sell/ }).first().click();
  assert.equal(await sell.isEnabled(), false);
  await server({ failReads: false });
  await page.getByRole('button', { name: 'Retry' }).click();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Instant Sell/.test(b.innerText.trim()) && !b.disabled));

  // No reply is not a "no": say so, and a retry reuses the same request.
  await server({ dropReply: true });
  await sell.click();
  await page.getByText(/We can’t tell if it went through/).waitFor();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Instant Sell/.test(b.innerText.trim()) && !b.disabled));
  await server({ dropReply: false });
  await sell.click();
  // It says the first try worked, instead of claiming a second sale.
  await receipt.getByText('Already went through', { exact: true }).waitFor();
  const ids = await page.evaluate(() => window.server.sells.map((x) => x.clientRequestId));
  assert.equal(ids.length, 2);
  assert.equal(ids[0], ids[1]);

  // A slow reply for the last account can't touch the new one.
  await page.getByRole('button', { name: 'Done' }).click();
  await server({ delay: 300, refund: 999 });
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  await page.evaluate(() => { window.coins = 50; window.switchUser(8); });
  await page.waitForTimeout(1200);
  assert.equal(await page.evaluate(() => window.coins), 50);
  assert.equal(await page.getByTestId('ah-my-item-orders').count(), 0);
  assert.deepEqual(page.errors, []);
});

test('Back retraces Trade one step at a time, with no dead presses', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await open(browser, bundle, 390, 760, true);
  const row = page.getByRole('button', { name: /^Ink Dust,/ });
  const post = page.getByRole('button', { name: /^Post buy order/ });
  const tab = (name) => page.getByRole('tab', { name }).first();
  const at = (search) => page.waitForFunction((v) => window.search === v, search);

  await row.click();
  await at('?item=ink_dust');
  await tab(/My Trades/).click();
  await at('?tab=my_trades');
  await page.waitForTimeout(300);
  assert.deepEqual(page.errors, []);
  await tab(/Auction/).click();
  await at('?tab=auction');
  await row.waitFor();

  // Each press changes what is on screen.
  await page.evaluate(() => window.goBack());
  await at('?item=ink_dust');
  await post.waitFor();
  await page.evaluate(() => window.goBack());
  await at('?tab=auction');
  await row.waitFor();

  // Back from My Trades returns to the material it was opened from.
  await row.click();
  await tab(/My Trades/).click();
  await at('?tab=my_trades');
  await page.evaluate(() => window.goBack());
  await at('?item=ink_dust');
  await post.waitFor();

  // The Auction House tab on an open material is the way back to the list.
  await tab(/Auction/).click();
  await at('?tab=auction');
  await row.waitFor();
  assert.deepEqual(page.errors, []);
});

test('a refused order is reported after leaving, trading waits for the newest prices, typing keeps focus', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await open(browser, bundle, 390, 760);
  const server = (patch) => page.evaluate((p) => Object.assign(window.server, p), patch);
  const row = page.getByRole('button', { name: /^Ink Dust,/ });
  const post = page.getByRole('button', { name: /^Post buy order/ });

  await row.click();
  await page.getByRole('button', { name: 'Match top offer (32)' }).waitFor();
  await server({ refuse: true, delay: 300 });
  await post.click();
  await page.evaluate(() => window.goBack());
  const refused = page.getByText(/Your buy order wasn’t posted/);
  await refused.waitFor();
  assert.equal(await onScreen(page, refused), true);
  await page.getByRole('button', { name: 'OK', exact: true }).click();
  await refused.waitFor({ state: 'detached' });
  await server({ refuse: false, delay: 60 });

  // Refresh pressed while a trade's own refresh is still running.
  await row.click();
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Post buy order ·/.test(b.innerText.trim()) && !b.disabled));
  await server({ delay: 300 });
  await post.click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.waitForTimeout(100);
  await page.getByRole('button', { name: 'Refresh', exact: true }).click();
  const early = await page.evaluate(async () => {
    let bad = 0;
    for (const end = performance.now() + 900; performance.now() < end; await new Promise(requestAnimationFrame)) {
      const b = [...document.querySelectorAll('button')].find((x) => /^Post(ing)? buy order/.test(x.innerText.trim()));
      if (window.server.reading > 0 && b && !b.disabled) bad++;
    }
    return bad;
  });
  assert.equal(early, 0, 'no trade can start before the newest prices arrive');
  assert.equal(await post.isEnabled(), true, 'and trading opens again afterwards');

  // A price typed for one material never follows to another, even while our
  // own orders (needed to suggest a price on Ink Dust) are still loading.
  const other = await open(browser, bundle, 1280, 900);
  await other.evaluate(() => {
    window.server.orders.push({ id: 1, itemSlug: 'ink_dust', unitPrice: 40, qtyRemaining: 1, qtyTotal: 1, escrowedCoins: 40, status: 'active', expiresAt: 1999999999 });
    window.server.slowOrders = 1500;
  });
  await other.getByRole('button', { name: 'Refresh', exact: true }).click();
  await other.getByRole('button', { name: /^Parchment Essence,/ }).click();
  const before = await other.locator('#ah-bid-price').inputValue();
  await other.getByRole('button', { name: /^Ink Dust,/ }).click();
  await other.locator('#ah-bid-price').fill('50000');
  await other.getByRole('button', { name: /^Parchment Essence,/ }).click();
  assert.equal(await other.locator('#ah-bid-price').inputValue(), before);

  // Desktop: a receipt never pulls the cursor out of the search box.
  const wide = await open(browser, bundle, 1280, 900);
  await wide.getByRole('button', { name: /^Ink Dust,/ }).click();
  await wide.getByRole('button', { name: 'Match top offer (32)' }).waitFor();
  await wide.evaluate(() => { window.server.delay = 300; });
  await wide.getByRole('button', { name: /^Post buy order/ }).click();
  const search = wide.getByRole('searchbox');
  await search.focus();
  await wide.getByTestId('ah-receipt').waitFor();
  await wide.keyboard.type('Parch');
  assert.equal(await search.inputValue(), 'Parch');
  assert.deepEqual([...page.errors, ...wide.errors], []);
});

// Runs in the page: Trade opened with no particular item in mind.
function feedPage() {
  const ago = (s) => Math.floor(Date.now() / 1000) - s;
  const m = (id, username) => ({ id, username });
  const mat = (label, quantity, priceCoins) => ({ label, quantity, priceCoins, itemSlug: label.toLowerCase().replace(/[ -]/g, '_'), iconKey: 'ink_dust', rarity: 'common' });
  const card = (cardId, label, priceCoins) => ({ label, quantity: 1, priceCoins, aiCard: { cardId, label, priceCoins, quality: 'rare', level: 3, edition: 1, imagePath: null } });
  const row = (id, kind, category, member, partner, seconds, items, count = items.length) => ({ id, kind, category, member, partner, createdAt: ago(seconds), count, items });
  window.wholePage = true;
  window.startAt = window.startAt || '/trade';
  Object.assign(window.server, {
    bag: [{ itemSlug: 'elite_prism', name: 'Elite Prism', tradable: true, quantity: 4, availableQuantity: 4, lockedQuantity: 0, category: 'reagent', rarity: 'rare', iconKey: 'elite_prism' }],
    feed: { nextCursor: '1.2', rows: [
      row('mw-1', 'wanted', 'materials', m(11, 'sunny_builder'), null, 60, [mat('Elite Prism', 5, 60)]),
      row('mw-2', 'wanted', 'materials', m(12, 'a_really_long_member_name_here'), null, 400, [mat('Prismatic Lexicon Heart', 1, 1250000)]),
      row('cs-1', 'sale', 'ai_cards', m(13, 'minji'), m(14, 'leo'), 900, [card(9, 'today', 300)]),
      row('cw-1', 'wanted', 'ai_cards', m(15, 'haru'), m(7, 'kid'), 1900, [card(10, 'explain', 600)]),
      row('sl-1', 'listing', 'project_shares', m(16, 'gadget'), null, 7300, [{ label: 'Bread City Run and the very long name', quantity: 20, priceCoins: 40, buildId: 5, thumbnailUrl: null }]),
      row('ml-1', 'listing', 'materials', m(17, 'yoony'), null, 8000, [mat('Rare Spark', 12, 50), mat('Boss Lexicon Core', 1, 900), mat('Syntax Crystal', 3, 75), mat('Prismatic Lexicon Heart', 1, 1250000)], 30),
      row('mw-3', 'wanted', 'materials', m(7, 'kid'), null, 90000, [mat('Ink Dust', 9, 32)])
    ] },
    feedMore: { nextCursor: null, rows: [row('ms-1', 'sale', 'materials', m(18, 'nari'), m(19, 'joon'), 200000, [mat('Ink Dust', 69, 32)])] }
  });
}

test('the site really exposes the feed request', () => {
  // The page above runs on stand-in requests; the real ones must be listed too.
  const index = readFileSync(path.join(repo, 'src/contexts/requestHelpers/index.ts'), 'utf8');
  const block = index.split("registerMethods('inventory'")[1].split(');')[0];
  assert.match(block, /'loadTradeFeed'/);
});

test('Trade opens on the feed, and every row leads somewhere', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const shots = process.env.TRADE_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());

  await Promise.all([320, 360, 390, 768, 1280, 1920].map(async (width) => {
    const page = await open(browser, bundle, width, 800, true, feedPage);
    await page.getByText('sunny_builder').waitFor();
    await page.getByRole('button', { name: 'Sell yours' }).waitFor();
    const box = await page.evaluate(() => ({
      wide: document.documentElement.scrollWidth - innerWidth,
      cut: [...document.querySelectorAll('[role=tablist] button, [data-testid=trade-feed] button, [data-testid=trade-feed] nav')]
        .filter((b) => b.scrollWidth > b.clientWidth + 1 && !b.closest('.items')).map((b) => b.textContent),
      small: [...document.querySelectorAll('[data-testid=trade-feed] li button')].filter((b) => b.getBoundingClientRect().height < 40).length
    }));
    if (shots) await page.screenshot({ path: path.join(shots, `feed-${width}.png`), fullPage: true });
    assert.deepEqual(box, { wide: 0, cut: [], small: 0 }, `layout at ${width}`);
    assert.deepEqual(page.errors, []);
    await page.close();
  }));

  const page = await open(browser, bundle, 390, 760, true, feedPage);
  const feed = page.getByTestId('trade-feed');
  await feed.getByText('sunny_builder').waitFor();
  assert.equal(await page.evaluate(() => window.search), '');
  await feed.getByText('You want').waitFor();
  await feed.getByText('and 26 more').waitFor();

  // Older rows join the end.
  await feed.getByRole('button', { name: 'Show more' }).click();
  await feed.getByText('nari').waitFor();
  assert.equal(await feed.getByRole('button', { name: 'Show more' }).count(), 0);

  // A wanted post for something I own opens its Sell form; Back returns here.
  await feed.getByRole('button', { name: 'Sell yours' }).click();
  await page.waitForFunction(() => window.search === '?item=elite_prism');
  await page.evaluate(() => window.goBack());
  await feed.getByText('nari').waitFor();
  assert.equal(await page.evaluate(() => window.search), '');

  // Over to the Auction House and back by its tab leaves nothing extra to undo:
  // the next Back leaves Trade's feed entry, not a copy of it.
  await page.getByRole('tab', { name: /Auction/ }).click();
  await page.waitForFunction(() => window.search === '?tab=auction');
  await page.getByRole('tab', { name: 'Feed' }).click();
  await feed.getByText('nari').waitFor();
  assert.equal(await page.evaluate(() => window.search), '');

  // A filter asks the server for that market only.
  await feed.getByRole('tab', { name: 'Shares' }).click();
  await page.waitForFunction(() => window.server.feedReads.at(-1).category === 'project_shares');
  await feed.getByRole('button', { name: 'See shares' }).waitFor();
  assert.deepEqual(page.errors, []);

  // A failed load says so and can be retried.
  await page.evaluate(() => { window.server.failFeed = true; });
  await feed.getByRole('tab', { name: 'AI Cards' }).click();
  await feed.getByRole('alert').getByText('Couldn’t load the Trade feed.').waitFor();
  await page.evaluate(() => { window.server.failFeed = false; });
  await feed.getByRole('button', { name: 'Try again' }).click();
  await feed.getByText('sunny_builder').waitFor();
});

test('In My Bag opens items ready to sell, and leaving it goes back to buying', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());

  await Promise.all([1280, 390].map(async (width) => {
    const phone = width < 861;
    const page = await open(browser, bundle, width, 900);
    await page.evaluate(() => { window.server.owned = { ink_dust: 69, rare_spark: 3, solar_relic: 2 }; });
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await page.waitForFunction(() => window.server.reads >= 2 && !window.server.reading);
    const row = (name) => page.getByRole('button', { name: new RegExp(`^${name},`) });
    const chip = (name) => page.getByRole('button', { name, exact: true });
    const sides = page.getByTestId('ah-action-card').locator('nav');
    const side = (name) => sides.and(page.locator('[aria-selected=true]')).filter({ hasText: new RegExp(`^${name}`) });
    const look = async (name) => { if (phone) await page.getByRole('button', { name: 'All materials' }).click(); await row(name).click(); };

    await row('Elite Prism').click(); // not owned
    await side('Buy').waitFor();
    if (phone) await page.getByRole('button', { name: 'All materials' }).click();
    await chip('In My Bag').click();
    if (phone) await row('Rare Spark').click();
    await side('Sell').waitFor();
    await look('Solar Relic');
    await side('Sell').waitFor();

    // Choosing Buy holds for the rest of the bag.
    await sides.filter({ hasText: /^Buy/ }).click();
    await side('Buy').waitFor();
    await look('Ink Dust');
    await side('Buy').waitFor();

    // Leaving resets it; coming back starts on Sell again.
    if (phone) await page.getByRole('button', { name: 'All materials' }).click();
    await chip('All').click();
    await row('Rare Spark').click();
    await side('Buy').waitFor();
    if (phone) await page.getByRole('button', { name: 'All materials' }).click();
    await chip('In My Bag').click();
    if (phone) await row('Rare Spark').click();
    await side('Sell').waitFor();
    if (process.env.TRADE_SHOTS) {
      await page.waitForTimeout(500); // colours settle
      await page.screenshot({ path: path.join(process.env.TRADE_SHOTS, `bag-${width}.png`) });
    }
    assert.deepEqual(page.errors, []);
  }));
});

// Runs in the page after feedPage(): prices, recipes and facts for the cards.
function cardFacts() {
  const s = window.server;
  const ing = (name, quantity) => ({ itemSlug: name.toLowerCase().replace(/[ -]/g, '_'), name, rarity: 'common', iconKey: name.toLowerCase().replace(/[ -]/g, '_'), quantity });
  const recipe = (slug, name, rarity, sortOrder, ingredients, outputItemSlug = null) => ({ slug, name, category: 'x', rarity, outputType: outputItemSlug ? 'satchel_item' : 'word_battle_black_card', outputItemSlug, description: '', sortOrder, ingredients });
  s.recipeViews = [
    recipe('common', 'Common Word Battle Black Card', 'common', 1, [ing('Ink Dust', 100), ing('Parchment Essence', 8)]),
    recipe('elite', 'Elite Word Battle Black Card', 'epic', 2, [ing('Elite Prism', 3), ing('Boss Lexicon Core', 25)]),
    recipe('ingot', 'Bound Ink Ingot', 'uncommon', 3, [ing('Ink Dust', 60), ing('Parchment Essence', 6)], 'bound_ink_ingot'),
    recipe('dew', 'Hourglass Dew', 'uncommon', 4, [ing('Ink Dust', 8)], 'hourglass_dew'),
    recipe('lens', 'Scholar’s Lens', 'rare', 5, [ing('Ink Dust', 12)], 'scholars_lens')
  ];
  for (const item of s.items) Object.assign(item, { iconKey: item.itemSlug, dropSources: [{ key: 'word_battle', label: 'Word Battles', detail: 'Lv4 and up' }] });
  s.bag.push({ itemSlug: 'ink_dust', name: 'Ink Dust', tradable: true, quantity: 69, availableQuantity: 69, lockedQuantity: 0, category: 'reagent', rarity: 'common', iconKey: 'ink_dust', flavorText: 'Fine dust left behind by beaten words.' });
  const rarity = { elite_prism: 'epic', prismatic_lexicon_heart: 'legendary', rare_spark: 'rare', syntax_crystal: 'rare', boss_lexicon_core: 'epic' };
  for (const item of s.items) item.rarity = rarity[item.itemSlug] || 'common';
  for (const row of s.feed.rows) for (const item of row.items) if (item.itemSlug) Object.assign(item, { iconKey: item.itemSlug, rarity: rarity[item.itemSlug] || 'common' });
  s.prices = {
    ink_dust: { medianPrice: 18, p25Price: 10, p75Price: 20, saleCount: 126 },
    elite_prism: { medianPrice: 250000, p25Price: 250000, p75Price: 250000, saleCount: 2, lowSample: true },
    prismatic_lexicon_heart: { medianPrice: null, p25Price: null, p75Price: null, saleCount: 0, lowSample: true }
  };
}

test('a material in the feed opens its card: price, how many I own, what it makes', { timeout: 60000 }, async (t) => {
  const bundle = await compile();
  const shots = process.env.TRADE_SHOTS;
  if (shots) mkdirSync(shots, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const setup = `(${feedPage})(); (${cardFacts})();`;
  const fits = async (page, card) => {
    await page.waitForTimeout(200); // the card has settled
    const box = await card.boundingBox();
    const view = page.viewportSize();
    return box.x >= 0 && box.y >= 0 && box.x + box.width <= view.width && box.y + box.height <= view.height;
  };

  const page = await open(browser, bundle, 1280, 800, true, setup);
  const feed = page.getByTestId('trade-feed');
  const card = (name) => page.getByRole('dialog', { name: `About ${name}` });
  const prism = feed.getByRole('button', { name: 'Elite Prism details' }).last();
  await prism.waitFor();
  assert.equal(await page.evaluate(() => window.server.reads), 0, 'nothing is read before anyone asks');

  // A pointer passing over opens nothing and asks for nothing.
  await prism.hover();
  await page.mouse.move(1270, 790);
  await page.waitForTimeout(700);
  assert.equal(await card('Elite Prism').count(), 0);
  assert.equal(await page.evaluate(() => window.server.reads), 0);

  // Few sales: an estimate, and it says so.
  await prism.hover();
  await card('Elite Prism').getByText('Estimated price').waitFor();
  await card('Elite Prism').getByText('From only 2 sales').waitFor();
  assert.match(await card('Elite Prism').innerText(), /You own\s+4\s+Worth about 1M/);
  assert.match(await card('Elite Prism').innerText(), /Elite Word Battle Black Card\s+Still needs 25 Boss Lexicon Core\s+4 \/ 3/);
  assert.equal(await fits(page, card('Elite Prism')), true);
  if (shots) await page.screenshot({ path: path.join(shots, 'card-prism-1280.png') });

  // The pointer can move onto the card, and leaving closes it.
  await card('Elite Prism').hover();
  await page.waitForTimeout(400);
  assert.equal(await card('Elite Prism').count(), 1);
  await page.mouse.move(1270, 790);
  await card('Elite Prism').waitFor({ state: 'detached' });

  // Never sold, never owned: no invented price.
  await feed.getByRole('button', { name: 'Prismatic Lexicon Heart details' }).last().hover();
  await card('Prismatic Lexicon Heart').getByText('No recent sales').waitFor();
  assert.match(await card('Prismatic Lexicon Heart').innerText(), /You own\s+0\s+None yet/);
  await page.mouse.move(1270, 790);
  await card('Prismatic Lexicon Heart').waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.server.reads), 1, 'one read serves every card');

  // Plenty of sales. The ready recipe comes first; the rest are one press away.
  await feed.getByRole('button', { name: 'Ink Dust details' }).last().hover();
  const dust = card('Ink Dust');
  await dust.getByText('Most sell for 10–20').waitFor();
  await dust.getByText('Best offer').waitFor();
  assert.equal(await fits(page, dust), true);
  if (shots) await page.screenshot({ path: path.join(shots, 'card-dust-1280.png') });
  // The card grew while it loaded, right above a pointer that never moved.
  await page.waitForTimeout(700);
  assert.equal(await dust.isVisible(), true, 'stays open under a still pointer');
  assert.equal(await dust.getByText('Common Word Battle Black Card').count(), 1);
  await dust.getByRole('button', { name: 'Show all 4' }).click();
  await dust.getByText('Bound Ink Ingot').waitFor();
  await dust.getByText('Hourglass Dew').waitFor();
  assert.equal(await fits(page, dust), true);
  await page.keyboard.press('Escape');
  await dust.waitFor({ state: 'detached' });

  // By keyboard, Escape gives the focus back.
  await prism.focus();
  await page.keyboard.press('Enter');
  await card('Elite Prism').waitFor();
  await page.keyboard.press('Escape');
  await card('Elite Prism').waitFor({ state: 'detached' });
  assert.equal(await prism.evaluate((el) => el === document.activeElement), true);

  // In a grouped post, hover opens the card and a press still opens the item.
  const pill = feed.getByRole('button', { name: /^12 Rare Spark/ });
  await page.mouse.move(1270, 5);
  await pill.hover();
  await card('Rare Spark').waitFor();
  await pill.click();
  await page.waitForFunction(() => window.search.includes('tab=auction') || window.search.includes('item=rare_spark'));
  assert.equal(await card('Rare Spark').count(), 0);
  assert.deepEqual(page.errors, []);
  await page.close();

  await Promise.all([320, 390].map(async (width) => {
    const phone = await open(browser, bundle, width, 760, true, setup);
    const name = phone.getByRole('button', { name: 'Elite Prism details' }).last();
    await name.click();
    const shown = phone.getByRole('dialog', { name: 'About Elite Prism' });
    await shown.getByText('Estimated price').waitFor();
    await shown.getByText('Found in').waitFor();
    assert.equal(await fits(phone, shown), true, `fits ${width}px`);
    if (shots) await phone.screenshot({ path: path.join(shots, `card-${width}.png`) });
    await phone.mouse.click(width - 4, 4);
    await shown.waitFor({ state: 'detached' });
    assert.equal(await phone.evaluate(() => window.search), '', 'a tap on the name goes nowhere');
    assert.deepEqual(phone.errors, []);
    await phone.close();
  }));
});
