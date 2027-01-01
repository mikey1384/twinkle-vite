import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

// All of Trade, rendered for real against an in-page fake server that moves
// materials, Coins and shares. TRADE_SRC=<repo> renders another copy of the
// website, for before and after pictures.

const require = createRequire(import.meta.url);
export const { chromium } = require(process.env.PLAYWRIGHT_MODULE ||
  path.join(homedir(), '.npm-packages/lib/node_modules/playwright'));
const repo = process.env.TRADE_SRC || fileURLToPath(new URL('..', import.meta.url));

const contexts = `
import { useSyncExternalStore } from 'react';
const s = window.server;
const listeners = new Set(); let version = 0;
const wait = () => new Promise((r) => setTimeout(r, 40));
const copy = (v) => JSON.parse(JSON.stringify(v));
const item = (slug) => ({ itemSlug: slug, tradable: true, iconKey: slug, ...s.items[slug] });
const facts = (slug) => ({ flavorText: '', usedInRecipes: [], dropSources: [], disenchantIntoSlug: slug === 'ink_dust' ? null : 'ink_dust', disenchantIntoName: 'Ink Dust', disenchantQty: slug === 'ink_dust' ? 0 : 3 });
const ORDER = ['legendary', 'epic', 'rare', 'uncommon', 'common'];
const satchel = () => ({ totalEscrowed: 0, inkDustBalance: s.owned.ink_dust || 0, items: Object.entries(s.owned).filter(([, q]) => q > 0)
  .map(([slug, quantity]) => ({ ...item(slug), ...facts(slug), stackCap: null, tags: [], sourceTags: [], visualMeta: null, quantity, lockedQuantity: 0, availableQuantity: quantity }))
  .sort((a, b) => ORDER.indexOf(a.rarity) - ORDER.indexOf(b.rarity)) });
const book = () => Object.keys(s.items).map((slug) => {
  const asks = (s.asks[slug] || []).filter((l) => l.quantity > 0).sort((a, b) => a.unitPriceCoins - b.unitPriceCoins);
  const bids = s.bids[slug] || [];
  const total = asks.reduce((n, l) => n + l.quantity, 0);
  return { ...item(slug), ...facts(slug), lowestUnitPrice: asks[0]?.unitPriceCoins ?? null, marketLowestUnitPrice: asks[0]?.unitPriceCoins ?? null, totalAvailable: total, marketTotalAvailable: total,
    priceLevels: asks, myListedQuantity: 0, myAvailableQuantity: s.owned[slug] || 0, highestBuyOrderPrice: bids[0]?.unitPrice ?? null, totalBuyOrderQty: bids.reduce((n, b) => n + b.quantity, 0),
    buyOrderLevels: bids, executableBuyOrderLevels: bids, lastSoldPrice: 15 };
});
const past = (role, slug, quantity, price) => s.trades.unshift({ id: s.trades.length + 1, listingId: 1, buyOrderId: null, role, ...item(slug), itemName: s.items[slug].name, quantity, unitPriceCoins: price, grossCoins: quantity * price, feeCoins: 0, sellerNetCoins: quantity * price, counterpartyUserId: 9, counterpartyUsername: 'maple', createdAt: 1798000000 });
const requestHelpers = {
  loadCoins: async () => s.coins,
  loadTradeFeed: async () => copy(s.feed),
  loadTradeMarketSummary: async () => ({}),
  loadMarketPriceHistory: async () => ({ series: [], medianPrice: 15, saleCount: 3, effectiveWindow: '30d' }),
  loadForgeState: async () => ({ recentJobs: [], conqueredWords: s.words, satchel: satchel(), recipes: s.recipes.map(([slug, name, needs], sortOrder) => {
    const ingredientsDetailed = Object.entries(needs).map(([ing, required]) => { const owned = s.owned[ing] || 0; return { ...item(ing), required, owned, available: owned, locked: 0, missing: Math.max(0, required - owned) }; });
    const name_ = slug === 'forge_name_seal' ? s.nameSeal : null;
    const craftable = ingredientsDetailed.every((i) => !i.missing) && !name_?.blockedReason; const card = slug.startsWith('forge_');
    return { slug, name, category: card ? 'black_ai_card' : 'catalyst_transmute', rarity: 'uncommon', sortOrder, description: name_ ? 'Spell your username with Word Battle monsters you have beaten, then forge one Black AI Card of your own name.' : 'Made at the Forge.', outputType: name_ ? 'name_black_card' : card ? 'word_battle_black_card' : 'satchel_item', ...(name_ && { nameSeal: name_ }), outputConfig: card ? { quality: name_ ? 'superior' : 'common' } : { itemSlug: slug.slice(6), quantity: 1 }, ingredientsDetailed, craftable, blockedReason: craftable ? null : name_?.blockedReason || 'Gather or trade for the rest.' };
  }) }),
  forgeRecipe: async ({ recipeSlug, memberName, stamp }) => { s.forged++; await wait(); if (recipeSlug === 'forge_name_seal') { s.sentName = memberName; s.nameSeal = { ...s.nameSeal, made: true, blockedReason: 'You already made the card for ' + memberName + '.' }; return { card: { word: memberName, style: 'name seal', quality: 'superior', level: 6, prompt: memberName + ' found a hidden door.', imagePath: '' } }; } const [, name, needs] = s.recipes.find((r) => r[0] === recipeSlug); for (const [k, n] of Object.entries(needs)) s.owned[k] -= n; const slug = recipeSlug.slice(6); s.owned[slug] = (s.owned[slug] || 0) + 1; return { grantedItem: { itemSlug: slug, name, quantity: 1, balanceAfter: s.owned[slug] } }; },
  disenchantMaterial: async ({ itemSlug, quantity }) => { await wait(); s.owned[itemSlug] -= quantity; s.owned.ink_dust = (s.owned.ink_dust || 0) + 3 * quantity; return { burnedQuantity: quantity, yieldedQuantity: 3 * quantity, yieldedItemName: 'Ink Dust' }; },
  loadListedAICards: async () => ({ cards: [] }), loadMyListedAICards: async () => ({ cards: [] }), getMyAICardOffers: async () => ({ offers: [] }), getIncomingCardOffers: async () => ({ offers: [] }),
  loadAuctionHouseCommodities: async () => { await wait(); return copy({ commodities: book(), recipes: [], feeRatePercent: 0, listingDurationHours: 48, updatedAt: 1 }); },
  loadMyAuctionHouseActivity: async () => { await wait(); return copy({ activeListings: [], pastListings: [], recentTrades: s.trades, reclaimedItems: [], buyOrders: [] }); },
  reclaimAuctionHouseBuyOrders: async () => ({}),
  buyAuctionHouseCommodity: async ({ itemSlug, quantity }) => { await wait(); let left = quantity, paid = 0; for (const l of s.asks[itemSlug]) { const n = Math.min(left, l.quantity); l.quantity -= n; left -= n; paid += n * l.unitPriceCoins; } s.coins -= paid; s.owned[itemSlug] = (s.owned[itemSlug] || 0) + quantity; past('buy', itemSlug, quantity, 1); return { coins: s.coins, quantityBought: quantity, itemName: s.items[itemSlug].name, totalCoinsPaid: paid }; },
  instantSellAuctionHouseItem: async ({ itemSlug, quantity }) => { await wait(); const earned = quantity * s.bids[itemSlug][0].unitPrice; s.coins += earned; s.owned[itemSlug] -= quantity; past('sell', itemSlug, quantity, s.bids[itemSlug][0].unitPrice); return { coins: s.coins, filledQty: quantity, totalCoinsEarned: earned, satchel: satchel() }; },
  loadAuctionHouseProjectShares: async () => { await wait(); return copy({ myCoins: s.coins, minDistinctPlayers: 5, listings: s.lots, myListings: [], myBids: [], myHoldings: s.holdings }); }
};
const actions = { onSetUserState: ({ newState }) => { window.coins = newState.twinkleCoins; version++; listeners.forEach((l) => l()); } };
const app = { user: { actions, state: { userObj: {} } }, requestHelpers };
export const useAppContext = (f) => f(app);
export const useKeyContext = (f) => { useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => version); return f({ myState: { userId: 7, username: 'kid', twinkleCoins: window.coins } }); };
const blank = (f) => f({ state: { cardObj: {} }, actions: {} });
export { blank as useChatContext, blank as useViewContext, blank as useNotiContext, blank as useHomeContext, blank as useInputContext, blank as useContentContext, blank as useProfileContext, blank as useMissionContext, blank as useExploreContext, blank as useManagementContext, blank as useBuildContext, blank as useChessContext, blank as useInteractiveContext };
export const KeyContext = {};
`;

const page = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { library } from '@fortawesome/fontawesome-svg-core';
import * as icons from '@fortawesome/pro-solid-svg-icons';
import TwinkleTradeWorkspace from './src/components/Satchel/TwinkleTradeWorkspace';
import { parseTradeSearchParams } from './src/containers/Explore/Trade/queryParams';
import { useTradeItemRoute } from './src/containers/Explore/Trade/useTradeItemRoute';
library.add(...['faArrowsRotate','faBolt','faBriefcase','faChartLine','faChartPie','faCheck','faChevronDown','faChevronLeft','faChevronUp','faCircleCheck','faCoins','faExchangeAlt','faHammer','faHandshake','faLock','faShoppingBag','faSparkles','faSpinner','faTag','faWandMagicSparkles'].map((n) => icons[n]).filter(Boolean));
function Page() {
  const { onTradeRouteChange, ...route } = useTradeItemRoute();
  const navigate = useNavigate();
  window.goBack = () => navigate(-1);
  window.search = useLocation().search;
  const { tab, category, project } = parseTradeSearchParams(window.search);
  return <TwinkleTradeWorkspace mode="page" isActive initialTab={tab} initialAuctionCategory={category} initialProjectId={project} onRouteStateChange={onTradeRouteChange} {...route} />;
}
createRoot(document.getElementById('root')).render(<MemoryRouter initialEntries={[window.startAt]}><Page /></MemoryRouter>);
`;

export async function compile() {
  const stubs = {
    '~/contexts': contexts,
    '~/theme/hooks/useRoleColor': 'export const useRoleColor = () => ({ color: "#418ceb", colorKey: "logoBlue", themeName: "logoBlue", getColor: () => "#418ceb" });',
    '~/components/AICard': 'export default () => null;',
    '~/components/Modals/AICardModal': 'export default () => null;',
    '~/helpers/analytics': 'export const trackEvent = () => {};'
  };
  const result = await build({
    stdin: { contents: page, resolveDir: repo, loader: 'tsx' },
    bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'transform', logLevel: 'error',
    alias: { 'react-sanitized-html': path.join(repo, 'src/shims/react-sanitized-html.tsx') },
    loader: { '.gif': 'dataurl', '.png': 'dataurl', '.svg': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.ttf': 'dataurl', '.mp3': 'dataurl' },
    define: { 'process.env.NODE_ENV': '"development"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'trade-intent-fixture',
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

const ITEMS = Object.fromEntries([
  ['ink_dust', 'Ink Dust', 'common'], ['parchment_essence', 'Parchment Essence', 'common'],
  ['bound_ink_ingot', 'Bound Ink Ingot', 'uncommon'], ['silent_letter_fossil', 'Silent-Letter Fossil', 'uncommon'],
  ['syntax_crystal', 'Syntax Crystal', 'rare'], ['arcane_lexicon_seal', 'Arcane Lexicon Seal', 'rare'], ['elite_prism', 'Elite Prism', 'epic'],
  ['prismatic_lexicon_heart', 'Prismatic Lexicon Heart', 'legendary']
].map(([slug, name, rarity]) => [slug, { name, rarity, category: 'reagent' }]));

const lot = (id, buildId, title, price) => ({ id, buildId, title, founderUserId: 50, founderPct: 80, sellerUserId: 50, sellerUsername: 'maker', sellerRoleLabel: 'founder', sharesTotal: 10, sharesRemaining: 10, ownershipPct: 1, unitPriceCoins: price, totalPriceCoins: price * 10, distinctPlayers: 20, payoutPer10Shares30d: 4, bestBidUnitPriceCoins: null, expiresAt: 1999999999, isMine: false });
const holding = (buildId, title, bid) => ({ buildId, title, isFounder: false, founderFloorShares: 0, shares: 40, escrowedShares: 0, availableShares: 40, roleLabel: 'backer', distinctPlayers: 20, eligibleToList: true, ineligibleReasons: [], bestBidUnitPriceCoins: bid, bestBidShares: bid ? 5 : 0 });
const shareRow = (id, buildId, label) => ({ id, kind: 'listing', category: 'project_shares', member: { id: 50, username: 'maker' }, partner: null, createdAt: 1798000000, count: 1, items: [{ label, quantity: 10, priceCoins: 90, buildId }] });

export async function open(browser, bundle, { width = 390, startAt = '/trade?tab=auction', ...server } = {}) {
  const view = await browser.newPage({ viewport: { width, height: width < 600 ? 760 : 900 } });
  view.setDefaultTimeout(5000);
  view.errors = [];
  view.on('pageerror', (e) => view.errors.push(e.message));
  await view.route('**/*', (route) => route.request().url() === 'http://trade.test/'
    ? route.fulfill({ contentType: 'text/html', body: '<!doctype html><div id="root"></div><div id="modal"></div><div id="outer-layer"></div>' })
    : route.abort());
  await view.goto('http://trade.test/');
  await view.addStyleTag({ content: '*{box-sizing:border-box}html{font-size:10px;--px: 1px}body{margin:0;padding:12px;background:#f5f7fa;font-family:-apple-system,Arial,sans-serif}' });
  await view.evaluate(([s, at]) => { localStorage.setItem('userId', '7'); window.server = s; window.coins = s.coins; window.startAt = at; }, [{
    coins: 3200, items: ITEMS, trades: [], words: [], forged: 0,
    owned: { ink_dust: 69, silent_letter_fossil: 1, prismatic_lexicon_heart: 1 },
    bids: { silent_letter_fossil: [{ unitPrice: 1200, quantity: 7 }], ink_dust: [{ unitPrice: 30, quantity: 50 }], prismatic_lexicon_heart: [{ unitPrice: 900, quantity: 2 }] },
    asks: { parchment_essence: [{ unitPriceCoins: 100, quantity: 4 }, { unitPriceCoins: 500, quantity: 20 }] },
    recipes: [['craft_syntax_crystal', 'Syntax Crystal', { elite_prism: 9 }], ['craft_bound_ink_ingot', 'Bound Ink Ingot', { ink_dust: 60, parchment_essence: 6 }], ['craft_elite_prism', 'Elite Prism', { ink_dust: 10, syntax_crystal: 5 }]],
    lots: [lot(1, 11, 'Sky Garden', 90), lot(2, 12, 'Moon Racer', 200), lot(3, 12, 'Moon Racer', 150)],
    holdings: [holding(11, 'Sky Garden', 500), holding(12, 'Moon Racer', null)],
    feed: { rows: [shareRow('a', 12, 'Moon Racer'), shareRow('b', 13, 'Paper Town')], nextCursor: null },
    ...server
  }, startAt]);
  await view.addScriptTag({ content: bundle });
  return view;
}
