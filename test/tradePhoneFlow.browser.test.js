import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { mkdirSync } from 'node:fs';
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
  loadAuctionHouseCommodities: async () => { s.reads++; await wait(); if (s.failReads) throw new Error('Could not reach the market.'); return { commodities: book(), recipes: [], feeRatePercent: 0, listingDurationHours: 48, updatedAt: 1 }; },
  loadMyAuctionHouseActivity: async () => { await wait(); return { activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [], buyOrders: structuredClone(s.orders) }; },
  reclaimAuctionHouseBuyOrders: async () => ({}),
  createAuctionHouseBuyOrder: async (a) => {
    s.bids.push(a); await wait();
    if (s.failBid) throw Object.assign(new Error('Market is busy. Try again.'), { status: 429 });
    s.coins -= a.quantity * a.unitPrice;
    const order = { id: s.orders.length + 1, itemSlug: a.itemSlug, unitPrice: a.unitPrice, qtyTotal: a.quantity, qtyRemaining: a.quantity, escrowedCoins: a.quantity * a.unitPrice, status: 'active', expiresAt: Math.floor(Date.now() / 1000) + 604800 };
    s.orders.push(order); return { coins: s.coins, order };
  },
  cancelAuctionHouseBuyOrder: async (id) => { await wait(); const o = s.orders.find((x) => x.id === id); o.status = 'cancelled'; s.coins += o.escrowedCoins; return { coins: s.coins, refundedCoins: o.escrowedCoins }; },
  loadMarketPriceHistory: async (p) => { const day = 86400; const start = 1797000000; return { assetType: 'material', scope: 'material', requestedWindow: p.window, effectiveWindow: p.window, medianPrice: 15, p25Price: 10, p75Price: 20, saleCount: 106, totalVolumeCoins: 25600, lowSample: false, series: [8, 13, 18, 11, 30, 31].map((m, i) => ({ dayStart: start + i * day * 2, medianPrice: m, minPrice: 5, maxPrice: m + 5, tradeCount: 5, totalQty: 9, volumeCoins: 90 })), recentSales: [], generatedAt: start }; }
};
const actions = { onSetUserState: ({ newState }) => { window.coins = newState.twinkleCoins; bump(); } };
export const useAppContext = (f) => f({ user: { actions }, requestHelpers });
export const useKeyContext = (f) => { useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version); return f({ myState: { userId: 7, username: 'kid', twinkleCoins: window.coins } }); };
const blank = (f) => f({ state: { cardObj: {} }, actions: {} });
export { blank as useChatContext, blank as useViewContext, blank as useNotiContext, blank as useHomeContext, blank as useInputContext, blank as useContentContext, blank as useProfileContext, blank as useMissionContext, blank as useExploreContext, blank as useManagementContext, blank as useBuildContext, blank as useChessContext, blank as useInteractiveContext };
export const KeyContext = {};
`;

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import { faArrowsRotate, faBolt, faChartLine, faCheck, faChevronDown, faChevronLeft, faChevronUp, faCircleCheck, faCubes, faHandshake, faSpinner, faTag } from '@fortawesome/pro-solid-svg-icons';
import AuctionHousePanel from './src/components/Satchel/AuctionHousePanel';
import { useTradeItemRoute } from './src/containers/Explore/Trade/useTradeItemRoute';
library.add(faArrowsRotate, faBolt, faChartLine, faCheck, faChevronDown, faChevronLeft, faChevronUp, faCircleCheck, faCubes, faHandshake, faSpinner, faTag);
const noop = () => {};
const done = async () => {};
function Page() {
  const route = useTradeItemRoute();
  const navigate = useNavigate();
  window.goBack = () => navigate(-1);
  window.search = useLocation().search;
  return <AuctionHousePanel category="materials" onChangeCategory={noop} satchelItems={[]} onMutated={done}
    onOpenMyTrades={noop} onInspectCard={noop} onNavigateExternal={noop} {...route} />;
}
createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={['/trade']}><Page /></MemoryRouter>);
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
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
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

async function open(browser, bundle, width, height) {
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
      delay: 60, coins: 24741965, reads: 0, bids: [], orders: [], owned: { ink_dust: 69 },
      rivals: { ink_dust: [{ unitPrice: 32, quantity: 7 }, { unitPrice: 30, quantity: 1 }] },
      items: names.map((name) => ({ itemSlug: name.toLowerCase().replace(/[ -]/g, '_'), name, category: 'reagent', rarity: 'common', iconKey: 'ink_dust' }))
    };
  });
  await page.addScriptTag({ content: bundle });
  await page.getByRole('button', { name: /^Ink Dust,/ }).waitFor();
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
  assert.equal(await page.evaluate(() => window.search), '');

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
  assert.equal(await wide.evaluate(() => window.search), '');
  await shot(wide, '4-desktop');
});
