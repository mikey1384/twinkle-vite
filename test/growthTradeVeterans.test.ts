import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  computeBuyOrderEscrow,
  computeInstantSellQuote,
  beginTradeRequest,
  instantSellLevelsFor,
  filterCommodities,
  readAskAvailable,
  sortCommoditiesForMarket
} from '../src/components/Satchel/auctionHouseMarket';
import { formatTimeRemaining } from '../src/components/Satchel/auctionHouseMath';
import type { AuctionHouseCommodity } from '../src/components/Satchel/types';
import { withErrorDetails } from '../src/helpers/requestErrorDetails';
import MemberTenureBadge, {
  getMemberTenure
} from '../src/components/MemberTenureBadge';
import {
  appendLiteHostShareCodeParam,
  applyLiteHostShareDecision,
  getAcceptedLiteHostShareCode,
  normalizeShareCode,
  readLiteHostShareCandidates
} from '../src/liteHost/shareCode';
import { createLiteHostTelemetry } from '../src/liteHost/telemetry';
import { loadSettledTradeActivity, buyOrderQuantityLabel } from '../src/components/Satchel/auctionHouseActivity';
import { readAppPass, saveAppPass, removeAppPass } from '../src/containers/LumineAppSignIn/appSignupPass';
import { createSessionStore, type LiteHostConfig } from '../src/liteHost/session';
import type { ShareAnalyticsReport } from '../src/containers/Home/Store/KarmaStatus/shareAnalytics';
import usernameText from './helpers/usernameText.cjs';

usernameText.stubUsernameText();
const { default: ShareAnalyticsView } = await import(
  '../src/containers/Home/Store/KarmaStatus/ShareAnalyticsView'
);

function commodity(
  over: Partial<AuctionHouseCommodity> & { itemSlug: string }
): AuctionHouseCommodity {
  return {
    name: over.itemSlug,
    category: 'reagent',
    rarity: 'common',
    iconKey: over.itemSlug,
    flavorText: '',
    lowestUnitPrice: null,
    totalAvailable: 0,
    priceLevels: [],
    marketLowestUnitPrice: null,
    marketTotalAvailable: 0,
    myListedQuantity: 0,
    myAvailableQuantity: 0,
    ...over
  } as AuctionHouseCommodity;
}

test('Auction House floats active markets first (stable) and filters In My Bag', () => {
  const list = [
    commodity({ itemSlug: 'solar_relic', rarity: 'legendary', hasActiveMarket: false }),
    commodity({ itemSlug: 'ink_dust', hasActiveMarket: true, myAvailableQuantity: 4 }),
    commodity({ itemSlug: 'elite_prism', rarity: 'epic', hasActiveMarket: false, myAvailableQuantity: 1 }),
    // older payloads without the flag: bids alone make a market
    commodity({ itemSlug: 'boss_lexicon_core', totalBuyOrderQty: 3 })
  ];
  const sorted = sortCommoditiesForMarket(list).map((c) => c.itemSlug);
  assert.deepEqual(sorted, ['ink_dust', 'boss_lexicon_core', 'solar_relic', 'elite_prism']);

  const inBag = filterCommodities(list, { filter: 'in_bag', search: '' });
  assert.deepEqual(inBag.map((c) => c.itemSlug), ['ink_dust', 'elite_prism']);
  const epic = filterCommodities(list, { filter: 'epic', search: '' });
  assert.deepEqual(epic.map((c) => c.itemSlug), ['elite_prism']);
  assert.equal(filterCommodities(list, { filter: 'all', search: 'PRISM' }).length, 1);
});

test('Buy order escrow previews match server limits', () => {
  assert.deepEqual(computeBuyOrderEscrow(3, 120), {
    quantity: 3,
    unitPrice: 120,
    totalCoins: 360,
    problem: null
  });
  assert.equal(computeBuyOrderEscrow(0, 10).problem, 'missing');
  assert.equal(computeBuyOrderEscrow(10_000, 1).problem, 'qty');
  assert.equal(computeBuyOrderEscrow(1, 10_000_001).problem, 'price');
  assert.equal(computeBuyOrderEscrow(9999, 10_000_000).problem, 'total');
});

test('Instant Sell quote never counts the viewer’s own bids and passes the lowest reached price as slippage floor', () => {
  const levels = [
    { unitPrice: 90, quantity: 2, orderCount: 1, hasMine: true },
    { unitPrice: 80, quantity: 3, orderCount: 2, hasMine: false },
    { unitPrice: 70, quantity: 5, orderCount: 1, hasMine: false }
  ];
  const two = computeInstantSellQuote(levels, 2);
  assert.equal(two.topUnitPrice, 80);
  assert.equal(two.fillableQuantity, 2);
  assert.equal(two.totalCoins, 160);
  assert.equal(two.minUnitPrice, 80);
  assert.equal(two.sellableTotal, 8);

  const five = computeInstantSellQuote(levels, 5);
  assert.equal(five.totalCoins, 3 * 80 + 2 * 70);
  assert.equal(five.minUnitPrice, 70);

  const tooMany = computeInstantSellQuote(levels, 20);
  assert.equal(tooMany.fillableQuantity, 8);

  const onlyMine = computeInstantSellQuote([levels[0]], 1);
  assert.equal(onlyMine.topUnitPrice, null);
  assert.equal(onlyMine.fillableQuantity, 0);

  // the server's executable levels win over the public book when present
  const executable = instantSellLevelsFor({
    buyOrderLevels: levels,
    executableBuyOrderLevels: [{ unitPrice: 85, quantity: 1 }]
  });
  const quote = computeInstantSellQuote(executable, 1);
  assert.equal(quote.topUnitPrice, 85);
  assert.equal(quote.minUnitPrice, 85);
  assert.equal(computeInstantSellQuote(instantSellLevelsFor({ buyOrderLevels: levels, executableBuyOrderLevels: [] }), 1).fillableQuantity, 0);
});

test('ASK_AVAILABLE keeps its details through the shared error handler and becomes a buy confirmation', async () => {
  const axiosError = {
    response: {
      status: 409,
      data: {
        error: 'A cheaper listing is available',
        code: 'ASK_AVAILABLE',
        details: { itemSlug: 'ink_dust', unitPriceCoins: 40, quantity: 3, maxTotalCoins: 120 }
      }
    }
  };
  const handleError = async (error: any): Promise<never> =>
    Promise.reject({
      status: error.response.status,
      message: error.response.data.error,
      code: error.response.data.code
    });
  const rejected = await withErrorDetails(axiosError, handleError).catch((e) => e);
  assert.equal(rejected.status, 409);
  assert.equal(rejected.code, 'ASK_AVAILABLE');
  assert.deepEqual(readAskAvailable(rejected), {
    itemSlug: 'ink_dust',
    unitPriceCoins: 40,
    quantity: 3,
    maxTotalCoins: 120
  });
  assert.equal(readAskAvailable({ code: 'NO_MATCHING_BIDS' }), null);
  assert.equal(readAskAvailable({ code: 'ASK_AVAILABLE', details: { itemSlug: 'x' } }), null);
});

test('unresolved trades survive panel lifetimes and settle only the matching member, action, parameters and ID', () => {
  const bid = () => beginTradeRequest(1, 'ahbid', 'ink_dust', 3, 40);
  const first = bid();
  first.reject({ status: 503 });
  for (const other of [
    beginTradeRequest(2, 'ahbid', 'ink_dust', 3, 40),
    beginTradeRequest(1, 'ahlist', 'ink_dust', 3, 40),
    beginTradeRequest(1, 'ahbid', 'elite_prism', 3, 40),
    beginTradeRequest(1, 'ahbid', 'ink_dust', 4, 40),
    beginTradeRequest(1, 'ahbid', 'ink_dust', 3, 41)
  ]) {
    assert.notEqual(other.id, first.id);
    other.settle();
  }
  const retry = bid();
  assert.equal(retry.id, first.id);
  retry.settle();
  const next = bid();
  assert.notEqual(next.id, first.id);
  first.settle();
  assert.equal(bid().id, next.id, 'late completion cannot forget a newer request');
  next.reject({ status: 409 });
  assert.notEqual(bid().id, next.id);
  bid().settle();
});

test('seven-day asks and bids read in days', () => {
  const now = 1_800_000_000;
  assert.equal(formatTimeRemaining(now + 7 * 86400 - 60, now), '6d 23h left');
  assert.equal(formatTimeRemaining(now + 4 * 86400, now), '4d left');
  assert.equal(formatTimeRemaining(now + 47 * 3600 + 12 * 60, now), '47h 12m left');
});

test('MemberTenureBadge tiers: 8y+ heirloom, 5–7 veteran, 3–4 established, 1–2 cover only, under 1y hidden', () => {
  const now = Date.UTC(2026, 11, 9, 12);
  const at = (y: number, m = 5, d = 15) => Date.UTC(y, m, d, 12) / 1000;

  const founder = getMemberTenure(at(2016, 2, 5), now)!;
  assert.equal(founder.tier, 'heirloom');
  assert.equal(founder.label, 'Since 2016');
  assert.equal(founder.years, 10);
  assert.equal(founder.tooltip, 'Joined Mar 5, 2016 · 10-Year Founder');
  assert.match(getMemberTenure(at(2018), now)!.tooltip, /8-Year OG$/);
  assert.equal(getMemberTenure(at(2019), now)!.tier, 'veteran');
  assert.match(getMemberTenure(at(2021), now)!.tooltip, /5-Year Veteran$/);
  assert.equal(getMemberTenure(at(2022), now)!.tier, 'established');
  assert.equal(getMemberTenure(at(2023), now)!.tier, 'established');
  assert.equal(getMemberTenure(at(2024), now)!.tier, 'newer');
  assert.equal(getMemberTenure(at(2025, 10), now)!.years, 1);
  assert.equal(getMemberTenure(at(2026, 1), now), null);
  assert.equal(getMemberTenure(0, now), null);
  assert.equal(getMemberTenure(-5, now), null);

  const render = (joinDate: number, variant: 'cover' | 'panel' | 'popup') =>
    renderToStaticMarkup(React.createElement(MemberTenureBadge, { joinDate, variant }));
  const twoYearsAgo = Date.now() / 1000 - 2.2 * 365.25 * 86400;
  assert.match(render(twoYearsAgo, 'cover'), /Since \d{4}/);
  assert.equal(render(twoYearsAgo, 'panel'), '');
  assert.equal(render(twoYearsAgo, 'popup'), '');
  const nineYearsAgo = Date.now() / 1000 - 9.1 * 365.25 * 86400;
  for (const variant of ['cover', 'panel', 'popup'] as const) {
    assert.match(render(nineYearsAgo, variant), /data-tier="heirloom"/);
  }
  assert.equal(render(Date.now() / 1000 - 30 * 86400, 'cover'), '');
  assert.equal(render(0, 'cover'), '');
});

function fakeStorage(initial: Record<string, string> = {}, { throws = false } = {}) {
  const map = new Map(Object.entries(initial));
  const guard = () => {
    if (throws) throw new Error('SecurityError');
  };
  return {
    map,
    getItem(key: string) {
      guard();
      return map.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      guard();
      map.set(key, value);
    },
    removeItem(key: string) {
      guard();
      map.delete(key);
    }
  };
}

test('standalone shareCode: saved accepted code first, URL fallback, only the server-accepted code is kept and forwarded', () => {
  assert.equal(normalizeShareCode('Ab12Cd34'), 'Ab12Cd34');
  assert.equal(normalizeShareCode('abc'), '');
  assert.equal(normalizeShareCode('has-dash1'), '');

  // older shell, first visit: the URL code is both candidates
  const storage = fakeStorage();
  const win: any = { location: { search: '?r=Legacy99' }, sessionStorage: storage };
  const first = readLiteHostShareCandidates(7, win);
  assert.deepEqual(first, { shareCode: 'Legacy99', fallbackShareCode: 'Legacy99' });
  assert.equal(getAcceptedLiteHostShareCode(7, win), '', 'nothing is forwarded before the server decides');
  assert.equal(storage.map.size, 0, 'candidates are never persisted');

  applyLiteHostShareDecision(7, 'Legacy99', first, win);
  assert.equal(storage.map.get('lumine:share:accepted:7'), 'Legacy99');
  const url = new URL('https://www.twin-kle.com/lumine-app/signin?app=7');
  appendLiteHostShareCodeParam(url, 7, win);
  assert.equal(url.searchParams.get('r'), 'Legacy99');

  // later visit in the same tab with a new link: saved accepted code first, URL as fallback
  const later: any = { location: { search: '?ref=NewLink22' }, sessionStorage: storage };
  assert.deepEqual(readLiteHostShareCandidates(7, later), { shareCode: 'Legacy99', fallbackShareCode: 'NewLink22' });

  // a code the server never offered is ignored; explicit null clears; undefined decides nothing
  applyLiteHostShareDecision(7, 'Intruder1', readLiteHostShareCandidates(7, later), later);
  assert.equal(storage.map.get('lumine:share:accepted:7'), 'Legacy99');
  applyLiteHostShareDecision(7, undefined, readLiteHostShareCandidates(7, later), later);
  assert.equal(storage.map.get('lumine:share:accepted:7'), 'Legacy99');
  applyLiteHostShareDecision(7, null, readLiteHostShareCandidates(7, later), later);
  assert.equal(storage.map.has('lumine:share:accepted:7'), false);
  assert.equal(getAcceptedLiteHostShareCode(7, later), '');

  // new bootstrap: its accept function owns persistence
  const accepted: Array<string | null> = [];
  const boot: any = {
    location: { search: '?r=BootCode1' },
    __lumineShareCode: 'BootCode1',
    __lumineFallbackShareCode: 'BootCode1',
    __lumineAcceptShareCode: (code: string | null) => accepted.push(code)
  };
  applyLiteHostShareDecision(7, 'BootCode1', readLiteHostShareCandidates(7, boot), boot);
  assert.deepEqual(accepted, ['BootCode1']);
  assert.equal(getAcceptedLiteHostShareCode(7, boot), 'BootCode1');

  // disabled storage is tolerated
  const locked: any = { location: { search: '?r=Private1' }, sessionStorage: fakeStorage({}, { throws: true }) };
  const lockedCandidates = readLiteHostShareCandidates(7, locked);
  assert.equal(lockedCandidates.shareCode, 'Private1');
  applyLiteHostShareDecision(7, 'Private1', lockedCandidates, locked);
  assert.equal(getAcceptedLiteHostShareCode(7, locked), 'Private1');
  assert.equal(readLiteHostShareCandidates(7, { location: { search: '?r=bad!' } }).shareCode, '');
});

test('site-telemetry: start sends both candidates and persists the accepted code; pulses report trusted interaction only', async () => {
  const listeners = new Map<string, Set<(e: any) => void>>();
  const target = {
    addEventListener(type: string, fn: (e: any) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: (e: any) => void) {
      listeners.get(type)?.delete(fn);
    }
  };
  const fire = (type: string, event: any) => listeners.get(type)?.forEach((fn) => fn(event));
  const storage = fakeStorage({ 'lumine:share:accepted:7': 'Saved0001' });
  const win: any = {
    ...target,
    location: { hostname: 'my-app.lumine.app', pathname: '/', search: '?r=Camp4ign' },
    sessionStorage: storage
  };
  const doc: any = { addEventListener() {}, removeEventListener() {}, visibilityState: 'visible', referrer: '' };
  const calls: Array<{ url: string; init: any }> = [];
  const telemetry = createLiteHostTelemetry({
    config: { buildId: 7, versionId: 3, apiOrigin: 'https://api.example', root: 'lumine.app' },
    getAccessToken: async () => null,
    deps: {
      fetchImpl: (async (url: string, init: any) => {
        calls.push({ url, init });
        if (url.endsWith('/start')) {
          return { ok: true, status: 200, json: async () => ({ token: 'visit-token', acceptedShareCode: 'Camp4ign' }) };
        }
        return { ok: true, status: 204, json: async () => ({}) };
      }) as any,
      sendBeaconImpl: () => false,
      win,
      doc,
      nav: { webdriver: false } as any
    }
  });
  telemetry.start();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(calls[0].url, 'https://api.example/build/7/site-telemetry/start');
  const body = JSON.parse(calls[0].init.body);
  assert.equal(body.shareCode, 'Saved0001');
  assert.equal(body.fallbackShareCode, 'Camp4ign');
  assert.equal(body.host, 'my-app.lumine.app');
  assert.equal(body.webdriver, false);
  assert.equal(storage.map.get('lumine:share:accepted:7'), 'Camp4ign', 'only the accepted code is kept');

  telemetry.flush('pulse');
  assert.equal(JSON.parse(calls[1].init.body).interacted, false);
  fire('wheel', { isTrusted: false });
  telemetry.flush('pulse');
  assert.equal(JSON.parse(calls[2].init.body).interacted, false, 'synthetic input never counts');
  fire('pointerdown', { isTrusted: true });
  telemetry.flush('pulse');
  assert.equal(JSON.parse(calls[3].init.body).interacted, true);
  telemetry.destroy();
});

test('sign-in popup forwards ?r= and the signup pass carries { origin, shareCode }', () => {
  const read = (p: string) => fs.readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
  assert.match(read('src/liteHost/session.ts'), /appendLiteHostShareCodeParam\(url, config\.buildId\)/);
  assert.match(read('src/containers/LumineAppSignIn/index.tsx'), /normalizeShareCode\(params\.get\('r'\)\)/);
  assert.match(read('src/contexts/requestHelpers/build.ts'), /signup-pass`, \{ origin, \.\.\.\(shareCode \? \{ shareCode \} : \{\}\) \}/);
  assert.match(read('src/containers/LumineAppSignIn/AppSignUp.tsx'), /loadAppSignupPass\(\{ buildId, origin, shareCode/);
  // signup reads only the campaign signed into the pass
  assert.ok(!/shareCode/.test(read('src/containers/LumineAppSignIn/AppSignUp.tsx').split('signupFromApp({')[1].split('});')[0]));
});

const report: ShareAnalyticsReport = {
  nextCursor: 'opaque-cursor',
  summary: {
    outsideVisits: 42,
    engagedOutsideVisits: 30,
    engagedRate: 0.714,
    avgDwellSec: 37,
    memberVisits: 5,
    signupsJoined: 3,
    signupsActivated: 1,
    totalKpEarned: 1420,
    cpcKpEarned: 420,
    cpaKpEarned: 800,
    royaltyKpEarned: 200,
    todayOutsideVisits: 3,
    dailyOutsideCap: 20,
    todayMemberVisits: 1,
    dailyMemberCap: 10
  },
  dailySeries: Array.from({ length: 14 }, (_, i) => ({
    date: new Date(Date.UTC(2026, 10, 26 + i)).toISOString().slice(0, 10),
    outsideVisits: i === 13 ? 6 : i % 3,
    engagedVisits: i === 13 ? 4 : 0,
    memberVisits: 0,
    signups: i === 13 ? 1 : 0,
    kpEarned: i === 13 ? 260 : 0
  })),
  links: [
    {
      id: 11, code: 'Abc123XYZ', buildId: 7, appTitle: 'Math Lab', appThumbUrl: null,
      isOwnApp: true, label: 'Class KakaoTalk', url: 'https://themathlab.app/?r=Abc123XYZ',
      host: 'themathlab.app', isCustomDomain: true, showCustomDomainTip: false, isArchived: false,
      clicks: 50, outsideVisits: 40, engagedOutsideVisits: 29, avgDwellSec: 41, memberVisits: 2,
      signupsJoined: 3, signupsActivated: 1, kpEarned: 1200, createdAt: 1
    },
    {
      id: 12, code: 'Def456UVW', buildId: 9, appTitle: 'Red Square', appThumbUrl: null,
      isOwnApp: false, label: 'Discord', url: 'https://red-square.lumine.app/?r=Def456UVW',
      host: 'red-square.lumine.app', isCustomDomain: false, showCustomDomainTip: true, isArchived: false,
      clicks: 3, outsideVisits: 2, engagedOutsideVisits: 1, avgDwellSec: 12, memberVisits: 0,
      signupsJoined: 0, signupsActivated: 0, kpEarned: 20, createdAt: 2
    }
  ],
  featuredAppsToShare: [
    { buildId: 7, appTitle: 'Math Lab', appThumbUrl: null, isOwnApp: true, standaloneUrl: 'https://themathlab.app/', host: 'themathlab.app', isCustomDomain: true },
    { buildId: 9, appTitle: 'Red Square', appThumbUrl: null, isOwnApp: false, standaloneUrl: 'https://red-square.lumine.app/', host: 'red-square.lumine.app', isCustomDomain: false }
  ]
};

test('Mini GA panel renders KPIs, 14 bars, per-link cards and only standalone URLs', () => {
  const html = renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, {
      report,
      onCreate() {},
      onCopy() {},
      onArchive() {},
      onLoadMore() {},
      onRetry() {},
      onOpenBuild() {}
    })
  );
  for (const text of [
    'Outside Visitors',
    'Today: 3/20 paid',
    'Engaged Visits',
    '71% · avg 37s',
    'New Learners Joined',
    '1 active / 3 joined',
    '+1,420 KP',
    'Top link',
    'Class KakaoTalk',
    'themathlab.app',
    'Your apps',
    'Popular community apps',
    'Create &amp; Copy Link',
    'Where are you sharing? e.g. Class KakaoTalk, Discord',
    'Show more links'
  ]) {
    assert.ok(html.includes(text), `missing: ${text}`);
  }
  assert.equal((html.match(/class="bar-col"/g) || []).length, 14);
  // the domain nudge points at the app's Build page, once (only link 12 asks)
  assert.equal((html.match(/href="\/build\/9"/g) || []).length, 1);
  assert.ok(html.includes('get a custom .com domain'));
  assert.ok(!/refBuild/.test(html));
  assert.ok(!/twin-kle\.com\/app\//.test(html));

  const karmaSource = fs.readFileSync(
    new URL('../src/containers/Home/Store/KarmaStatus/index.tsx', import.meta.url),
    'utf8'
  );
  assert.ok(!/refBuild/.test(karmaSource));
  assert.ok(!/\/app\/\$\{/.test(karmaSource));
});

test('all refund continuations drain, including fresh expirations on the final read', async () => {
  let reads = 0;
  let batches = 0;
  const balances: number[] = [];
  const result = await loadSettledTradeActivity({
    readActivity: async () => ({
      activeListings: [], pastListings: [], recentTrades: [], maxActiveListings: 25,
      feeRatePercent: 0, listingDurationHours: 168, updatedAt: 0,
      reclaimedItems: reads === 0 ? [{ listingId: 1, itemSlug: 'ink', itemName: 'Ink', quantity: 1 }] : [],
      refundedCoins: 0, coins: 100 + batches, hasMoreExpiredBuyOrders: ++reads <= 2
    }),
    reclaim: async () => ({
      refundedCoins: 1, coins: 100 + ++batches, hasMoreExpiredBuyOrders: batches < 12
    }),
    applyCoins: (coins) => balances.push(coins),
    isCurrent: () => true
  });
  assert.equal(batches, 13);
  assert.equal(reads, 3);
  assert.equal(result?.refundedCoins, 13);
  assert.equal(result?.reclaimedItems[0].listingId, 1);
  assert.equal(balances.at(-1), 113);
});

test('a successful retry reconciles a committed refund even when it returns zero newly refunded coins', async () => {
  let balance = 0;
  let firstRead = true;
  const load = () => loadSettledTradeActivity({
    readActivity: async () => ({
      activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [],
      maxActiveListings: 25, feeRatePercent: 0, listingDurationHours: 168, updatedAt: 0,
      coins: firstRead ? 120 : 150, refundedCoins: firstRead ? 20 : 0,
      hasMoreExpiredBuyOrders: firstRead
    }),
    reclaim: async () => { throw new Error('lost response'); },
    isCurrent: () => true,
    applyCoins: (coins) => { balance = coins; }
  });
  await assert.rejects(load(), /lost response/);
  assert.equal(balance, 120);
  firstRead = false;
  assert.equal((await load())?.refundedCoins, 0);
  assert.equal(balance, 150);
});

test('closed buy order quantities reflect the API closure status', () => {
  const order = { qtyTotal: 5, qtyRemaining: 0 };
  for (const status of ['cancelled', 'expired'] as const) {
    assert.equal(buyOrderQuantityLabel({ ...order, status }), '5 originally requested');
  }
  assert.equal(buyOrderQuantityLabel({ ...order, status: 'filled' }), '5 filled');
  assert.equal(buyOrderQuantityLabel({ ...order, qtyRemaining: 2, status: 'active' }), '2 of 5 still wanted');
});

test('signup pass reuse matches campaign and normalized origin and preserves token-bound guardian consent', () => {
  const storage = fakeStorage();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    const origin = 'https://math.lumine.app';
    const custom = 'https://math.example';
    const pass = { token: 'pass-a', expiresAt: Date.now() / 1000 + 3600, shareCode: 'CampaignA' };
    saveAppPass(7, origin, pass);
    assert.deepEqual(readAppPass(7, origin.toUpperCase(), 'CampaignA'), pass);
    assert.equal(readAppPass(7, origin, 'CampaignB'), null);
    assert.equal(readAppPass(7, origin, ''), null);
    assert.equal(readAppPass(7, custom, 'CampaignA'), null);
    assert.equal(readAppPass(8, origin, 'CampaignA'), null);
    storage.setItem('twinkle-signup-guardian-consent', JSON.stringify({
      consentId: 1, inviteToken: pass.token, secret: 'guardian-secret'
    }));
    assert.deepEqual(readAppPass(7, origin, 'CampaignB'), pass);
    assert.equal(readAppPass(7, custom, ''), null);
    storage.removeItem('twinkle-signup-guardian-consent');
    saveAppPass(7, origin, { ...pass, token: 'pass-b', shareCode: 'CampaignB' });
    removeAppPass(7, origin, pass.token);
    assert.equal(readAppPass(7, origin, 'CampaignB')?.token, 'pass-b');
    storage.setItem('twinkle-app-signup-pass:7', JSON.stringify(pass));
    assert.equal(readAppPass(7, custom, 'CampaignA'), null, 'unbound legacy origin is unknown');
    storage.setItem('twinkle-signup-guardian-consent', JSON.stringify({
      consentId: 1, inviteToken: pass.token, secret: 'guardian-secret'
    }));
    assert.deepEqual(readAppPass(7, custom, ''), pass, 'legacy guardian request can resume');
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('fast sign-in reserves the popup synchronously and navigates with the telemetry decision or a bounded fallback', async () => {
  const config = { buildId: 7, versionId: 3, root: 'lumine.app', apiOrigin: 'https://api.example',
    siteOrigin: 'https://www.twin-kle.com' } as LiteHostConfig;
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'window');
  try {
    for (const mode of ['accepted', 'blocked', 'failed', 'timeout'] as const) {
      const origin = 'https://math.lumine.app';
      let opened = '';
      let redirect = '';
      const popup = { closed: false, location: { href: '' } };
      let closeListener: (() => void) | undefined;
      const win: any = {
        location: { origin, hostname: 'math.lumine.app', href: origin + '/?r=Camp4ign', search: '?r=Camp4ign',
          assign: (url: string) => { redirect = url; } },
        sessionStorage: fakeStorage(), localStorage: fakeStorage(),
        open: (url: string) => { opened = url; return mode === 'blocked' ? null : popup; },
        addEventListener() {}, removeEventListener() {}, clearInterval() {},
        setInterval: (fn: () => void) => { closeListener = fn; return 1; }
      };
      Object.defineProperty(globalThis, 'window', { value: win, configurable: true });
      let decide!: (response: Response) => void;
      const response = new Promise<Response>((resolve) => { decide = resolve; });
      const telemetry = createLiteHostTelemetry({
        config, getAccessToken: async () => null,
        deps: { win, fetchImpl: async () => response }
      });
      telemetry.start();
      const session = createSessionStore(config, {
        waitForShareDecision: () => telemetry.waitForShareDecision(mode === 'timeout' ? 5 : 2500)
      });
      const signingIn = session.signIn();
      assert.equal(opened, 'about:blank');
      assert.equal(popup.location.href, '');
      if (mode !== 'timeout') {
        decide(mode === 'failed' ? new Response(null, { status: 503 })
          : Response.json({ acceptedShareCode: 'Camp4ign' }));
      }
      // Wait until either navigation path has its final sign-in URL.
      for (let i = 0; !popup.location.href && !redirect && i < 100; i++) {
        await new Promise((resolve) => setTimeout(resolve, 5));
      }
      const url = new URL(popup.location.href || redirect);
      assert.equal(url.origin, config.siteOrigin);
      assert.equal(url.searchParams.get('r'), ['accepted', 'blocked'].includes(mode) ? 'Camp4ign' : null);
      popup.closed = true;
      closeListener?.();
      await signingIn;
      decide(new Response(null, { status: 204 }));
      telemetry.destroy();
    }
  } finally {
    if (prior) Object.defineProperty(globalThis, 'window', prior);
    else Reflect.deleteProperty(globalThis, 'window');
  }
});
