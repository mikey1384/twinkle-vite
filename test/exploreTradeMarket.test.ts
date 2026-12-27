import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  EXPLORE_TABS,
  getExploreSubpage,
  isExploreCategoryPath
} from '../src/helpers/exploreNav';
import { analyticsRoute } from '../src/helpers/analyticsRoutes';
import { validateEvent } from '../src/helpers/analyticsEvents';
import { getBasePageTitle } from '../src/helpers/pageTitles';
import {
  buildTradeSearchParams,
  parseTradeSearchParams,
  tradeTargetPath
} from '../src/containers/Explore/Trade/queryParams';
import { topBidFromOthers } from '../src/components/Satchel/auctionHouseMarket';
import { shouldSyncExternalTradeProps } from '../src/components/Satchel/tradeRouteSync';
import { SATCHEL_ICONS } from '../src/components/Satchel/itemArt';
import {
  loadDiscoverShelves,
  initialDiscoverState
} from '../src/contexts/Explore/discoverSnapshot';
import DiscoverMarketReport from '../src/containers/Explore/Discover/DiscoverMarketReport';
import type { TradeMarketSummaryPayload } from '../src/components/Satchel/types';

const SRC_ROOT = path.resolve(process.cwd(), 'src');

test('Explore Trade tab is placed right beside AI Cards and resolves /trade cleanly', () => {
  const keys = EXPLORE_TABS.map((t) => t.key);
  const aiCardsIdx = keys.indexOf('ai-cards');
  const tradeIdx = keys.indexOf('trade');
  assert.ok(aiCardsIdx >= 0, 'AI Cards tab exists');
  assert.equal(tradeIdx, aiCardsIdx + 1, 'Trade tab sits directly beside AI Cards');

  assert.equal(isExploreCategoryPath('/trade'), true);
  assert.equal(isExploreCategoryPath('/trade?category=project_shares'), true);
  assert.equal(getExploreSubpage('/trade')?.key, 'trade');
  assert.equal(getExploreSubpage('/trade?category=ai_cards')?.label, 'Trade');

  const routeMeta = analyticsRoute('/trade', 'https://www.twin-kle.com');
  assert.equal(routeMeta.content_group, 'explore');
  assert.equal(routeMeta.page_path, '/explore/trade');
  assert.equal(routeMeta.quiet, false);
  assert.match(getBasePageTitle('/trade'), /Twinkle Trade/);
});

test('Trade query params parse and serialize deep-links cleanly', () => {
  // A bare /trade is the feed; naming a category or item is the Auction House.
  assert.deepEqual(parseTradeSearchParams(''), {
    tab: 'feed',
    category: 'materials'
  });
  assert.equal(parseTradeSearchParams('?category=materials').tab, 'auction');
  assert.equal(
    buildTradeSearchParams({ tab: 'feed', category: 'ai_cards' }).toString(),
    ''
  );
  assert.deepEqual(parseTradeSearchParams('?category=project_shares'), {
    tab: 'auction',
    category: 'project_shares'
  });
  assert.deepEqual(parseTradeSearchParams('?category=ai_cards'), {
    tab: 'auction',
    category: 'ai_cards'
  });
  assert.deepEqual(parseTradeSearchParams('?tab=satchel'), {
    tab: 'satchel',
    category: 'materials'
  });
  assert.deepEqual(parseTradeSearchParams('?tab=my_trades'), {
    tab: 'my_trades',
    category: 'materials'
  });

  assert.equal(
    buildTradeSearchParams({ tab: 'auction', category: 'materials' }).toString(),
    'tab=auction'
  );
  assert.equal(
    buildTradeSearchParams({
      tab: 'auction',
      category: 'project_shares'
    }).toString(),
    'category=project_shares'
  );
  assert.equal(
    buildTradeSearchParams({
      tab: 'my_trades',
      category: 'project_shares'
    }).toString(),
    'tab=my_trades'
  );
});

test('an open material round-trips through the URL, only in Materials, and never as junk', () => {
  const open = { tab: 'auction', category: 'materials', item: 'ink_dust' } as const;
  assert.deepEqual(parseTradeSearchParams(buildTradeSearchParams(open)), open);
  assert.equal(
    buildTradeSearchParams({ ...open, category: 'ai_cards' }).toString(),
    'category=ai_cards'
  );
  assert.equal(parseTradeSearchParams('?tab=satchel&item=ink_dust').item, undefined);
  assert.equal(parseTradeSearchParams('?item=../x').item, undefined);
});

test('the offer to beat is never your own', () => {
  const level = (unitPrice: number, quantity: number, hasMine: boolean) => ({
    unitPrice, quantity, orderCount: 1, hasMine
  });
  const book = {
    highestBuyOrderPrice: 100,
    buyOrderLevels: [level(100, 2000, true), level(32, 7, false)]
  };
  const mine = (qtyRemaining: number) => [{ unitPrice: 100, qtyRemaining }];
  assert.equal(topBidFromOthers(book, mine(2000)), 32);
  assert.equal(topBidFromOthers(book, mine(1000)), 100, 'someone else shares the level');
  assert.equal(topBidFromOthers(book, null), 32);
  assert.equal(
    topBidFromOthers({ ...book, buyOrderLevels: [level(100, 5, true)] }, mine(5)),
    null
  );
});

test('SatchelModal reuses shared TwinkleTradeWorkspace (zero code duplication) and /trade wires page mode', () => {
  const modalSource = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/SatchelModal.tsx'),
    'utf8'
  );
  const workspaceSource = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/TwinkleTradeWorkspace.tsx'),
    'utf8'
  );
  const tradePageSource = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Explore/Trade/index.tsx'),
    'utf8'
  );
  const appSource = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/App/index.tsx'),
    'utf8'
  );
  const discoverSource = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Explore/Discover/index.tsx'),
    'utf8'
  );

  assert.match(modalSource, /<TwinkleTradeWorkspace[\s\S]*mode="modal"/);
  assert.doesNotMatch(modalSource, /<AuctionHousePanel/);
  assert.match(workspaceSource, /mode === 'page'/);
  assert.match(tradePageSource, /<TwinkleTradeWorkspace[\s\S]*mode="page"/);
  assert.match(tradePageSource, /onRouteStateChange=\{handleRouteStateChange\}/);
  assert.match(tradePageSource, /feature:\s*'explore_engagement'/);
  assert.match(appSource, /path="\/trade"[\s\S]*category="trade"/);

  // P2-4: modal mode does not wrap activePanelContent in an extra unstyled div
  assert.match(
    workspaceSource,
    /mode === 'page' \? \([\s\S]*<div className=\{pageInnerBodyCls\}>\{activePanelContent\}<\/div>[\s\S]*\) : \([\s\S]*\{primaryTabs\}[\s\S]*\{activePanelContent\}/
  );

  // Market Report sits directly below DiscoverNewspaperHero on Discover
  const heroIdx = discoverSource.indexOf('<DiscoverNewspaperHero');
  const reportIdx = discoverSource.indexOf('<DiscoverMarketReport');
  const showcaseIdx = discoverSource.indexOf('discover-showcase-band');
  assert.ok(heroIdx > 0 && reportIdx > heroIdx && reportIdx < showcaseIdx);
});

test('DiscoverMarketReport renders live 3-market snapshot, delta badges, deep-links, and quiet fallback', () => {
  const nowSec = Math.floor(Date.now() / 1000);
  const activeSummary: TradeMarketSummaryPayload = {
    generatedAt: nowSec,
    pulse24h: {
      activeListings: 14,
      trades24h: 6,
      coinVolume24h: 4850,
      activeBids: 9
    },
    projectShares: {
      activeMarkets: 2,
      activeListings: 3,
      activeBids: 4,
      activeOrders: 7,
      trades24h: 2,
      coinVolume24h: 2500,
      topMovers: [
        {
          buildId: 1499,
          title: 'Infinity Craft',
          founderUsername: 'builderA',
          thumbnailUrl: null,
          priceCoins: 125,
          priceSource: 'last_trade',
          deltaPct: 18.5,
          trades24h: 2,
          coinVolume24h: 2500,
          openListings: 2,
          sharesForSale: 30,
          bestBidCoins: 115
        }
      ]
    },
    aiCards: {
      activeListings: 5,
      activeBids: 3,
      floorPrice: 250,
      trades24h: 2,
      coinVolume24h: 1750,
      biggestSale24h: {
        cardId: 555,
        label: 'Phoenix',
        quality: 'legendary',
        level: 6,
        priceCoins: 1200,
        createdAt: nowSec - 120
      },
      hotListings: [
        {
          cardId: 501,
          label: 'Dragon',
          quality: 'elite',
          level: 4,
          priceCoins: 250
        }
      ]
    },
    materials: {
      activeListings: 6,
      activeBids: 2,
      floorPrice: 45,
      trades24h: 2,
      coinVolume24h: 600,
      trendingItems: [
        {
          itemSlug: 'starlight_dust',
          name: 'Starlight Dust',
          rarity: 'rare',
          iconKey: 'starlight_dust',
          floorPrice: 45,
          lastTradePrice: 50,
          deltaPct: -5.0,
          activeListings: 4,
          totalQty: 22,
          trades24h: 2,
          coinVolume24h: 600
        }
      ]
    },
    recentTape: [
      {
        kind: 'trade',
        category: 'ai_cards',
        label: 'Phoenix',
        sublabel: 'Legendary · Lv.6',
        priceCoins: 1200,
        deltaPct: null,
        createdAt: nowSec - 120,
        targetId: 555
      },
      {
        kind: 'trade',
        category: 'project_shares',
        label: 'Infinity Craft',
        sublabel: '10 shares @ 125',
        priceCoins: 1250,
        deltaPct: 18.5,
        createdAt: nowSec - 300,
        targetId: 1499
      }
    ]
  };

  const activeHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/explore'] },
      React.createElement(DiscoverMarketReport, {
        summary: activeSummary,
        status: 'ready'
      })
    )
  );

  assert.match(activeHtml, /Market Report/);
  assert.match(activeHtml, /href="\/trade"/);
  assert.match(activeHtml, /href="\/trade\?category=project_shares"/);
  assert.match(activeHtml, /href="\/trade\?category=ai_cards"/);
  assert.match(activeHtml, /href="\/trade\?category=materials"/);
  assert.match(activeHtml, /Infinity Craft/);
  assert.match(activeHtml, /\+18\.5%/);
  assert.match(activeHtml, /Phoenix/);
  assert.match(activeHtml, /Starlight Dust/);
  assert.match(activeHtml, /-5\.0%/);
  const aiPanel = activeHtml
    .split('data-testid="market-card-ai-cards"')[1]
    .split('</a>')[0];
  assert.match(aiPanel, /Top sale[\s\S]*Phoenix[\s\S]*legendary[\s\S]*black/);
  assert.match(aiPanel, /Sold for 1,200 Coins/);
  assert.match(aiPanel, /For sale[\s\S]*Dragon[\s\S]*elite[\s\S]*magenta/);
  assert.match(aiPanel, /Asking 250 Coins/);
  assert.doesNotMatch(aiPanel, /Lv\.|Level |[0-9] XP/);
  const materials = activeHtml
    .split('data-testid="market-card-materials"')[1]
    .split('</a>')[0];
  assert.match(materials, /Starlight Dust[\s\S]*Rare[\s\S]*45 Coins/);
  assert.match(activeHtml, /Recent sales/);

  const listingHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/explore'] },
      React.createElement(DiscoverMarketReport, {
        status: 'ready',
        summary: {
          ...activeSummary,
          recentTape: [{
            kind: 'listing',
            category: 'materials',
            material: {
              itemSlug: 'curio_silent_k_lint',
              iconKey: 'curio_lint',
              rarity: 'poor',
              quantity: 4
            },
            label: 'Silent-K Pocket Lint',
            sublabel: '4 listed',
            priceCoins: 125,
            deltaPct: null,
            createdAt: nowSec
          }]
        }
      })
    )
  );
  const listings = listingHtml.split('For sale now')[1];
  assert.match(listings, /Silent-K Pocket Lint[\s\S]*125 Coins/);
  assert.ok(listings.includes(`src="${SATCHEL_ICONS.curio_lint}"`));

  // Quiet market: zero fake stats, honest quiet fallback
  const quietSummary: TradeMarketSummaryPayload = {
    generatedAt: nowSec,
    pulse24h: { activeListings: 0, trades24h: 0, coinVolume24h: 0, activeBids: 0 },
    projectShares: {
      activeMarkets: 0,
      activeListings: 0,
      activeBids: 0,
      activeOrders: 0,
      trades24h: 0,
      coinVolume24h: 0,
      topMovers: []
    },
    aiCards: {
      activeListings: 0,
      activeBids: 0,
      floorPrice: null,
      trades24h: 0,
      coinVolume24h: 0,
      biggestSale24h: null,
      hotListings: []
    },
    materials: {
      activeListings: 0,
      activeBids: 0,
      floorPrice: null,
      trades24h: 0,
      coinVolume24h: 0,
      trendingItems: []
    },
    recentTape: []
  };

  const quietHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/explore'] },
      React.createElement(DiscoverMarketReport, {
        summary: quietSummary,
        status: 'ready'
      })
    )
  );

  assert.match(quietHtml, /Quiet market right now/);
});

test('P1-1: self-emitted cross-tab jumps preserve local intents while external deep-links and modal reopens sync', () => {
  // Reopening a modal (wasActive=false -> isActive=true) always syncs
  assert.deepEqual(
    shouldSyncExternalTradeProps({
      wasActive: false,
      isActive: true,
      incoming: { tab: 'auction', category: 'materials' },
      lastEmitted: { tab: 'auction', category: 'materials' }
    }),
    { shouldSync: true, consumeEmitted: true }
  );

  // Self-emitted jumpToSellOnAH / jumpToBuyOnAH reflected back via URL preserves ahSellSlug / ahFocusSlug
  assert.deepEqual(
    shouldSyncExternalTradeProps({
      wasActive: true,
      isActive: true,
      incoming: { tab: 'auction', category: 'materials' },
      lastEmitted: { tab: 'auction', category: 'materials' }
    }),
    { shouldSync: false, consumeEmitted: true }
  );

  // Self-emitted jumpToRecipe reflected back via URL preserves forgeRecipeSlug
  assert.deepEqual(
    shouldSyncExternalTradeProps({
      wasActive: true,
      isActive: true,
      incoming: { tab: 'forge', category: 'project_shares' },
      lastEmitted: { tab: 'forge', category: 'materials' }
    }),
    { shouldSync: false, consumeEmitted: true }
  );

  // External deep-link or browser Back/Forward diverges from lastEmitted => syncs cleanly
  assert.deepEqual(
    shouldSyncExternalTradeProps({
      wasActive: true,
      isActive: true,
      incoming: { tab: 'auction', category: 'project_shares' },
      lastEmitted: { tab: 'auction', category: 'materials' }
    }),
    { shouldSync: true, consumeEmitted: true }
  );
  assert.deepEqual(
    shouldSyncExternalTradeProps({
      wasActive: true,
      isActive: true,
      incoming: { tab: 'satchel', category: 'materials' },
      lastEmitted: null
    }),
    { shouldSync: true, consumeEmitted: true }
  );
});

test('discoverSnapshot loads tradeMarketSummary alongside newspaper, rejects malformed payloads, and analytics schemas accept trade telemetry', async () => {
  const patches: any[] = [];
  await loadDiscoverShelves(
    {
      getNewspaperCurrent: async () => null,
      loadTradeMarketSummary: async () => ({
        generatedAt: 1,
        pulse24h: { activeListings: 2, trades24h: 1, coinVolume24h: 100, activeBids: 0 }
      }),
      loadAICards: async () => ({ cards: [] }),
      loadFilteredAICards: async () => ({ cards: [] }),
      loadFeaturedSubjects: async () => [],
      loadByUserUploads: async () => ({ results: [] }),
      loadRecommendedUploads: async () => ({ results: [] }),
      loadFeeds: async () => ({ feeds: [] })
    },
    {
      isCancelled: () => false,
      onShelf: (p) => patches.push(p)
    }
  );

  const marketPatch = patches.find((p) => p.tradeMarketSummaryStatus === 'ready');
  assert.ok(marketPatch);
  assert.equal(marketPatch.tradeMarketSummary.pulse24h.activeListings, 2);
  assert.equal(initialDiscoverState.tradeMarketSummaryStatus, 'loading');

  // P2-4: malformed payload without pulse24h marks status unavailable instead of ready
  const malformedPatches: any[] = [];
  await loadDiscoverShelves(
    {
      getNewspaperCurrent: async () => null,
      loadTradeMarketSummary: async () => ({ error: 'temporarily unavailable' }),
      loadAICards: async () => ({ cards: [] }),
      loadFilteredAICards: async () => ({ cards: [] }),
      loadFeaturedSubjects: async () => [],
      loadByUserUploads: async () => ({ results: [] }),
      loadRecommendedUploads: async () => ({ results: [] }),
      loadFeeds: async () => ({ feeds: [] })
    },
    {
      isCancelled: () => false,
      onShelf: (p) => malformedPatches.push(p)
    }
  );
  const badPatch = malformedPatches.find(
    (p) => p.tradeMarketSummaryStatus === 'unavailable'
  );
  assert.ok(badPatch);
  assert.equal(badPatch.tradeMarketSummary, null);

  assert.deepEqual(
    validateEvent('discover_select', {
      shelf: 'trade_market_report',
      action: 'open',
      tab: 'project_shares',
      content_type: 'trade'
    }),
    {
      shelf: 'trade_market_report',
      action: 'open',
      tab: 'project_shares',
      content_type: 'trade'
    }
  );
  assert.deepEqual(
    validateEvent('explore_navigate', {
      tab: 'trade',
      entry_surface: 'market_report'
    }),
    {
      tab: 'trade',
      entry_surface: 'market_report'
    }
  );
});

test('a sale on Discover opens the thing that was sold', () => {
  const item = tradeTargetPath({ category: 'materials', targetId: 'ink_dust' });
  assert.equal(parseTradeSearchParams(item.split('?')[1]).item, 'ink_dust');
  assert.equal(
    tradeTargetPath({ category: 'ai_cards', targetId: 42 }),
    '/ai-cards/?cardId=42'
  );
  const shares = tradeTargetPath({ category: 'project_shares', targetId: 9 });
  assert.deepEqual(parseTradeSearchParams(shares.split('?')[1]), {
    tab: 'auction',
    category: 'project_shares',
    project: 9
  });
  assert.equal(
    tradeTargetPath({ category: 'ai_cards' }),
    '/trade?category=ai_cards'
  );
  assert.equal(
    parseTradeSearchParams('category=project_shares&project=x').project,
    undefined
  );
});
