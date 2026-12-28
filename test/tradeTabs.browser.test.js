import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// Project Shares, AI Cards and My Trades on a phone, rendered for real against
// an in-page fake server that recognises a repeated request, like the real one.

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ||
  path.join(homedir(), '.npm-packages/lib/node_modules/playwright'));
const repo = fileURLToPath(new URL('..', import.meta.url));

const contexts = `
import { useSyncExternalStore } from 'react';
const listeners = new Set(); let version = 0;
const s = window.server;
const wait = () => new Promise((r) => setTimeout(r, 60));
const later = () => Math.floor(Date.now() / 1000) + 400000;
const known = (error, status) => Object.assign(new Error(error), { status });
const requestHelpers = {
  loadCoins: async () => s.coins,
  loadTradeMarketSummary: async () => ({}), loadMarketPriceHistory: async () => ({ series: [], medianPrice: 15, saleCount: 3, effectiveWindow: '30d' }),
  loadAuctionHouseCommodities: async () => ({ commodities: [], recipes: [] }), reclaimAuctionHouseBuyOrders: async () => ({}),
  loadListedAICards: async (q) => { s.cardQueries.push(q); await wait(); return { cards: s.cards.filter((c) => !q.color || c.color === q.color) }; },
  loadMyListedAICards: async () => ({ cards: s.cards }), getMyAICardOffers: async () => ({ offers: [] }),
  getIncomingCardOffers: async () => ({ offers: [{ id: 1, cardId: 1, price: 1500, card: { word: 'lantern' } }] }),
  loadMyAuctionHouseActivity: async () => { await wait(); return { activeListings: [], recentTrades: s.trades, reclaimedItems: [], buyOrders: s.orders }; },
  cancelAuctionHouseBuyOrder: async (id) => { s.cancels.push(id); await wait(); s.orders = s.orders.filter((o) => o.id !== id); return { coins: s.coins, refundedCoins: 1000 }; },
  loadAuctionHouseProjectShares: async () => { const myCoins = s.coins; await wait(); if (s.slowLoad) await new Promise((r) => setTimeout(r, s.slowLoad)); return JSON.parse(JSON.stringify({ myCoins, minDistinctPlayers: 5, listings: [...s.lots, ...(s.staleLots || [])], myListings: [], myBids: s.bids, myHoldings: s.holdings })); },
  buyAuctionHouseProjectShares: async (a) => { s.buys.push(a); await wait(); if (s.soldFirst) { s.lots = s.lots.filter((x) => x.id !== a.listingId); throw known('Someone else just bought these shares.', 409); } const l = s.lots.find((x) => x.id === a.listingId); s.lots = s.lots.filter((x) => x !== l); s.coins -= l.totalPriceCoins; return { buyerCoins: s.coins }; },
  listAuctionHouseProjectShares: async () => { await new Promise((r) => setTimeout(r, 600)); return {}; },
  createAuctionHouseProjectShareBid: async (a) => {
    s.bidRequests.push(a); await wait();
    if (s.holdOffer) await new Promise((r) => { s.answerOffer = r; });
    if (s.refuse) throw known('That offer is not allowed.', 400);
    const duplicate = s.seen.includes(a.clientRequestId);
    if (!duplicate) {
      s.seen.push(a.clientRequestId);
      s.coins -= a.shares * a.unitPriceCoins;
      s.bids.push({ id: s.bids.length + 1, requestId: a.clientRequestId, buildId: a.buildId, title: 'Sky Garden', sharesTotal: a.shares, sharesRemaining: a.shares, unitPriceCoins: a.unitPriceCoins, escrowedCoins: a.shares * a.unitPriceCoins, expiresAt: later() });
    }
    if (s.dropReply) throw known('Network error.');
    return { duplicate, buyerCoins: s.coins };
  },
  cancelAuctionHouseProjectShareBid: async (id) => { await wait(); const b = s.bids.find((x) => x.id === id); s.bids = s.bids.filter((x) => x !== b); s.coins += b.escrowedCoins; return { buyerCoins: s.coins }; }
};
const actions = { onSetUserState: ({ newState }) => { window.coins = newState.twinkleCoins; version++; listeners.forEach((l) => l()); } };
window.setCoins = (c) => { window.server.coins = c; actions.onSetUserState({ newState: { twinkleCoins: c } }); };
export const useAppContext = (f) => f({ user: { actions }, requestHelpers });
export const useKeyContext = (f) => { useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version); return f({ myState: { userId: 7, username: 'kid', twinkleCoins: window.coins } }); };
const blank = (f) => f({ state: {}, actions: {} });
export { blank as useChatContext, blank as useViewContext, blank as useNotiContext, blank as useHomeContext, blank as useInputContext, blank as useContentContext, blank as useProfileContext, blank as useMissionContext, blank as useExploreContext, blank as useManagementContext, blank as useBuildContext, blank as useChessContext, blank as useInteractiveContext };
export const KeyContext = {};
`;

const fixture = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import AuctionHousePanel from './src/components/Satchel/AuctionHousePanel';
import MyTradesPanel from './src/components/Satchel/MyTradesPanel';
const noop = () => {}; const done = async () => {};
createRoot(document.getElementById('root')).render(<MemoryRouter>{window.view === 'mine'
  ? <MyTradesPanel onMutated={done} onGoSellMaterial={noop} onInspectCard={(id) => window.inspected.push(id)} />
  : <AuctionHousePanel category={window.view} onChangeCategory={noop} satchelItems={[]} onMutated={done} onOpenMyTrades={noop} onInspectCard={noop} onNavigateExternal={noop} />}</MemoryRouter>);
`;

let bundle;
async function compile() {
  const stubs = {
    '~/contexts': contexts,
    '~/theme/hooks/useRoleColor': 'export const useRoleColor = () => ({ color: "#418ceb", colorKey: "logoBlue", themeName: "logoBlue", getColor: () => "#418ceb" });',
    '~/components/AICard': 'export default () => null;',
    '~/components/Texts/UsernameText': 'export default ({ user, children }) => children || user.username;',
    '~/helpers/analytics': 'export const trackEvent = () => {};'
  };
  const result = await build({
    stdin: { contents: fixture, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform', logLevel: 'error',
    alias: { 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'trade-tabs-fixture',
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

async function open(t, view) {
  bundle ??= await compile();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 760 } });
  page.setDefaultTimeout(5000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  // A real origin, so the signed-in member can be read from localStorage.
  await page.route('**/*', (route) => route.request().url() === 'http://trade.test/'
    ? route.fulfill({ contentType: 'text/html', body: '<div id="root"></div><div id="modal"></div><div id="outer-layer"></div>' })
    : route.abort());
  await page.goto('http://trade.test/');
  await page.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px;--px: 1px}body{margin:0;padding:12px;font-family:Arial}' });
  await page.evaluate((v) => {
    localStorage.setItem('userId', '7');
    const lot = (id, title, price) => ({ id, buildId: id, title, founderUserId: 50, founderPct: 80, sellerUserId: 50, sellerUsername: 'maker', sellerRoleLabel: 'founder', sharesTotal: 10, sharesRemaining: 10, ownershipPct: 1, unitPriceCoins: price, totalPriceCoins: price * 10, distinctPlayers: 20, payoutPer10Shares30d: 4, bestBidUnitPriceCoins: null, expiresAt: 1999999999, isMine: false });
    window.view = v;
    window.inspected = [];
    window.coins = 3200;
    window.server = {
      coins: 3200, bids: [], holdings: [], seen: [], bidRequests: [], buys: [], cancels: [], cardQueries: [],
      lots: [lot(1, 'Sky Garden', 20), lot(2, 'Robot Racers', 30), lot(3, 'Star Bakery', 9000)],
      cards: ['lantern', 'curious', 'whisper', 'voyage', 'meadow', 'puzzle', 'harvest'].map((word, i) => ({ id: i + 1, word, color: i % 2 ? 'pink' : 'blue', quality: 'common', askPrice: 100 })),
      orders: [{ id: 9, itemSlug: 'ink_dust', unitPrice: 100, qtyTotal: 10, qtyRemaining: 10, escrowedCoins: 1000, status: 'active', expiresAt: 1999999999 }],
      trades: [{ id: 1, listingId: 1, role: 'buy', itemSlug: 'ink_dust', itemName: 'Ink Dust', rarity: 'common', iconKey: 'ink_dust', quantity: 4, unitPriceCoins: 15, grossCoins: 60, feeCoins: 0, sellerNetCoins: 60, counterpartyUsername: 'trader', createdAt: 1797000000 }]
    };
  }, view);
  await page.addScriptTag({ content: bundle });
  return page;
}
const button = (page, name) => page.getByRole('button', { name });
const server = (page) => page.evaluate(() => JSON.parse(JSON.stringify(window.server)));

test('Project Shares: retrying an offer whose reply was lost never posts it twice', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await button(page, /^Sky Garden/).click();
  await button(page, 'Make an offer').click();
  await page.evaluate(() => { window.server.dropReply = true; });
  await button(page, 'Post offer').click();
  await page.getByText(/We can’t tell if it went through/).waitFor();
  await page.getByText('Your balance: 3,100 Coins').waitFor(); // the refresh shows the Coins that moved
  await page.evaluate(() => { window.server.dropReply = false; });
  await button(page, 'Post offer').click();
  await page.getByTestId('ah-receipt').getByText('Already went through').waitFor();
  let s = await server(page);
  assert.equal(s.bidRequests.length, 2, 'both tries reached the server');
  assert.equal(s.bidRequests[0].clientRequestId, s.bidRequests[1].clientRequestId);
  assert.equal(s.bids.length, 1, 'but only one offer exists');
  assert.equal(s.coins, 3100, 'and Coins were set aside once');
  await page.getByTestId('ah-receipt').getByText('Your balance: 3,100 Coins').waitFor();
  assert.equal(await button(page, 'Post offer').count(), 0, 'the receipt replaces the form');
  await button(page, 'Done').click();
  await page.getByText('Buying 10 shares of Sky Garden').waitFor();

  // Once answered, asking again on purpose is a new offer.
  await button(page, 'Make an offer').click();
  await button(page, 'Post offer').click();
  await page.getByTestId('ah-receipt').getByText('Offer posted').waitFor();
  s = await server(page);
  assert.equal(s.bids.length, 2);

  // A clear refusal says why, without the "can't tell" warning.
  await button(page, 'Done').click();
  await button(page, 'Make an offer').click();
  await page.evaluate(() => { window.server.refuse = true; });
  await button(page, 'Post offer').click();
  await page.getByText('That offer is not allowed.', { exact: true }).waitFor();
  assert.deepEqual(page.errors, []);
});

test('Project Shares: a double tap buys once and the receipt keeps the lot’s place', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await button(page, /^Star Bakery/).click();
  assert.equal(await button(page, /^Buy 10 shares/).isEnabled(), false);
  await page.getByText('You need 86,800 more Coins.').waitFor();
  await button(page, /^Robot Racers/).click();
  await button(page, /^Buy 10 shares/).evaluate((b) => { b.click(); b.click(); });
  const receipt = page.getByTestId('ah-receipt');
  await receipt.getByText('Bought 10 shares of Robot Racers for 300 Coins.').waitFor();
  await button(page, /^Robot Racers/).waitFor({ state: 'detached' });
  assert.equal((await server(page)).buys.length, 1);
  await receipt.getByText('Your balance: 2,900 Coins').waitFor();
  await page.waitForTimeout(500);
  const y = async (l) => (await l.boundingBox()).y;
  assert.ok(await y(button(page, /^Sky Garden/)) < await y(receipt) && await y(receipt) < await y(button(page, /^Star Bakery/)));
  assert.deepEqual(page.errors, []);
});

test('Project Shares: an answer is never hidden by closing the form or the lot', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await button(page, /^Sky Garden/).click();
  await button(page, 'Make an offer').click();
  // The answer waits for this check, however slow the machine is.
  await page.evaluate(() => { window.server.holdOffer = true; });
  await button(page, 'Post offer').click();
  await page.waitForFunction(() => window.server.answerOffer);
  assert.equal(await button(page, 'Cancel').last().isEnabled(), false);
  await page.evaluate(() => { window.server.holdOffer = false; window.server.answerOffer(); });
  await page.getByTestId('ah-receipt').getByText('Offer posted').waitFor();
  // Done works at once, even while the market is still refreshing.
  await button(page, 'Done').click();
  await button(page, 'Post offer').waitFor({ state: 'detached' });
  await page.getByTestId('ah-receipt').waitFor({ state: 'detached' });

  // The lot is closed while the purchase runs, and someone else got there first.
  await page.evaluate(() => { window.server.soldFirst = true; });
  await button(page, /^Buy 10 shares/).click();
  await button(page, /^Sky Garden/).click();
  await page.getByText('Someone else just bought these shares.').waitFor();
  await button(page, /^Sky Garden/).waitFor({ state: 'detached' });
  assert.ok(await page.getByText('Someone else just bought these shares.').isVisible());
  assert.deepEqual(page.errors, []);
});

test('Project Shares: selling follows the newest offer, not the one from when the form opened', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await page.evaluate(() => { window.server.holdings = [{ buildId: 4, title: 'Fish Shop', shares: 5, isFounder: false, founderFloorShares: 0, escrowedShares: 0, availableShares: 5, eligibleToList: true, ineligibleReasons: [], bestBidUnitPriceCoins: 9, bestBidShares: 5 }]; });
  await button(page, 'Refresh').click();
  await button(page, 'Sell my shares').click();
  assert.equal(await page.getByLabel('Shares to list').inputValue(), '5');
  await button(page, 'Cancel').last().click();
  await button(page, /^Someone wants your shares/).click();
  await page.evaluate(() => { window.server.holdings[0].bestBidUnitPriceCoins = null; window.server.holdings[0].bestBidShares = 0; });
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^(Refresh|Up to date)$/.test(b.textContent.trim()) && !b.disabled));
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^(Refresh|Up to date)$/.test(b.textContent.trim())).click());
  await page.getByText('No one is asking for these shares right now.').waitFor();
  assert.equal(await button(page, 'Sell now').last().isEnabled(), false);
  assert.deepEqual(page.errors, []);
});

test('Project Shares: Sell now says why it is blocked, offers the other app, and locks the picker mid-trade', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await page.evaluate(() => {
    const app = (buildId, title, price) => ({ buildId, title, shares: 5, isFounder: false, founderFloorShares: 0, escrowedShares: 0, availableShares: 5, eligibleToList: true, ineligibleReasons: [], bestBidUnitPriceCoins: price, bestBidShares: 5 });
    window.server.holdings = [app(4, 'Fish Shop', 9), app(5, 'Moon Base', 7)];
  });
  await button(page, 'Refresh').click();
  await button(page, /^Someone wants your shares/).click();
  await page.evaluate(() => { window.server.holdings[0].availableShares = 0; });
  await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^(Refresh|Up to date)$/.test(b.textContent.trim()) && !b.disabled));
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^(Refresh|Up to date)$/.test(b.textContent.trim())).click());
  await page.getByText('You have no shares of this app free to sell right now.').waitFor();
  await button(page, 'Fish Shop').click();
  await page.getByText('Moon Base').last().click();
  const sell = button(page, 'Sell now').last();
  await page.getByText('Sell now · Moon Base').waitFor();
  assert.equal(await sell.isEnabled(), true);

  // While a trade is being answered, the app can't be changed.
  await button(page, 'Cancel').last().click();
  await page.evaluate(() => { window.server.holdings[0].availableShares = 5; });
  await button(page, /^(Refresh|Up to date)$/).click();
  await button(page, /^Someone wants your shares.*Fish Shop/).waitFor();
  await button(page, 'Sell my shares').click();
  const picker = page.getByRole('group', { name: 'Project' }).getByRole('button');
  assert.equal(await picker.isEnabled(), true);
  await button(page, 'Put up for sale').click();
  await page.waitForFunction(() => document.querySelector('[role=group][aria-label=Project] button')?.disabled);
  await page.getByTestId('ah-receipt').getByText('Up for sale').waitFor();
  assert.deepEqual(page.errors, []);
});

test('Project Shares: a slow refresh never puts back old Coins or a bought lot', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'project_shares');
  await button(page, /^Sky Garden/).waitFor();
  await page.evaluate(() => { window.server.slowLoad = 400; });
  await button(page, 'Refresh').click();
  await page.evaluate(() => window.setCoins(2700));
  await button(page, 'Up to date').waitFor();
  assert.equal(await page.evaluate(() => window.coins), 2700);

  // The list can lag behind the purchase; the receipt still stands, once.
  await page.evaluate(() => { window.server.slowLoad = 0; window.server.staleLots = [window.server.lots[0]]; });
  await button(page, /^Sky Garden/).click();
  await button(page, /^Buy 10 shares/).click();
  const receipt = page.getByTestId('ah-receipt');
  await receipt.waitFor();
  await receipt.evaluate((el) => { el.dataset.first = 'yes'; });
  await button(page, 'Refresh').waitFor();
  assert.equal(await receipt.getAttribute('data-first'), 'yes');
  assert.equal(await button(page, /^Sky Garden/).count(), 0);
  await button(page, 'Done').click();
  await receipt.waitFor({ state: 'detached' });
  assert.equal(await button(page, /^Sky Garden/).count(), 0, 'nor after Done');
  assert.deepEqual(page.errors, []);
});

test('AI Cards: filters stay out of the way, still work, and say when they are on', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'ai_cards');
  await button(page, /^lantern/).waitFor();
  assert.equal(await button(page, 'Blue').isVisible(), false);
  await button(page, 'Filters').click();
  await button(page, 'Pink').click();
  await button(page, 'Filters').click();
  await button(page, /^lantern/).waitFor({ state: 'detached' });
  await page.getByText('Showing Pink').waitFor();
  assert.equal((await server(page)).cardQueries.at(-1).color, 'pink');
  await button(page, 'Clear').click();
  await button(page, /^lantern/).waitFor();
  await button(page, /^Price history/).click();
  await page.getByTestId('ah-ai-cards-price-history').waitFor();
  assert.deepEqual(page.errors, []);
});

test('My Trades: open orders first, one cancel per tap, every card reachable, history folded', { timeout: 40000 }, async (t) => {
  const page = await open(t, 'mine');
  const cancel = button(page, 'Cancel buying');
  await cancel.evaluate((b) => { b.click(); b.click(); });
  await page.getByText(/refunded 1,000 Coins/).waitFor();
  assert.deepEqual((await server(page)).cancels, [9]);
  await button(page, /^Offer for you/).click();
  assert.deepEqual(await page.evaluate(() => window.inspected), [1]);
  assert.equal(await button(page, /harvest/).count(), 0);
  await button(page, 'Show all 8').click();
  await button(page, /harvest/).waitFor();
  assert.equal(await page.getByText('from trader').count(), 0);
  await button(page, /^Past trades/).click();
  await page.getByText('from trader').waitFor();
  assert.deepEqual(page.errors, []);
});
