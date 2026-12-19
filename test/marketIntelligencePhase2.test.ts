import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import MarketPriceChart from '../src/components/Market/MarketPriceChart';
import MarketPriceGuide, {
  isOverAskPrice
} from '../src/components/Market/MarketPriceGuide';
import MarketSparkline from '../src/components/Market/MarketSparkline';
import type { MarketPriceHistoryPayload } from '../src/components/Market/types';
import DiscoverMarketReport from '../src/containers/Explore/Discover/DiscoverMarketReport';
import type { TradeMarketSummaryPayload } from '../src/components/Satchel/types';

const SRC_ROOT = path.resolve(process.cwd(), 'src');
const DAY = 86_400;
const BASE_DAY = Math.floor(1_760_000_000 / DAY) * DAY;

test('MarketPriceChart renders custom SVG without recharts and shows honest quiet-market fallback for < 2 days', () => {
  const chartSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Market/MarketPriceChart.tsx'),
    'utf8'
  );
  assert.doesNotMatch(chartSrc, /from\s+['"]recharts['"]/);

  const activeHtml = renderToStaticMarkup(
    React.createElement(MarketPriceChart, {
      series: [
        {
          dayStart: BASE_DAY - 4 * DAY,
          medianPrice: 10000,
          minPrice: 9000,
          maxPrice: 11500,
          volumeCoins: 30000,
          tradeCount: 3,
          totalQty: 3
        },
        {
          dayStart: BASE_DAY - 2 * DAY,
          medianPrice: 12000,
          minPrice: 10500,
          maxPrice: 14000,
          volumeCoins: 60000,
          tradeCount: 5,
          totalQty: 5
        },
        {
          dayStart: BASE_DAY,
          medianPrice: 13500,
          minPrice: 12000,
          maxPrice: 15000,
          volumeCoins: 54000,
          tradeCount: 4,
          totalQty: 4
        }
      ],
      window: '30d',
      onWindowChange: () => {},
      title: 'Elite price history'
    })
  );

  assert.match(activeHtml, /<svg/);
  assert.match(activeHtml, /<polyline/);
  assert.match(activeHtml, /Elite price history/);
  assert.match(activeHtml, />7d</);
  assert.match(activeHtml, />30d</);
  assert.match(activeHtml, />90d</);
  assert.doesNotMatch(activeHtml, /Not enough completed sales/);

  const quietHtml = renderToStaticMarkup(
    React.createElement(MarketPriceChart, {
      series: [],
      window: '7d',
      onWindowChange: () => {},
      title: 'Quiet market'
    })
  );
  assert.match(quietHtml, /Not enough completed sales in this window yet/);
  assert.doesNotMatch(quietHtml, /<polyline/);

  // MarketSparkline returns null for < 2 points and renders SVG for >= 2 points
  const emptySpark = renderToStaticMarkup(
    React.createElement(MarketSparkline, { points: [100] })
  );
  assert.equal(emptySpark, '');

  const liveSpark = renderToStaticMarkup(
    React.createElement(MarketSparkline, { points: [100, 120, 115, 140] })
  );
  assert.match(liveSpark, /<svg/);
  assert.match(liveSpark, /<polyline/);
});

test('MarketPriceGuide renders typical sale, Use ~median button, >= 2x over-ask hint, and honest low-sample + burn floor', () => {
  assert.equal(isOverAskPrice(24000, 12000), true);
  assert.equal(isOverAskPrice(23999, 12000), false);
  assert.equal(isOverAskPrice(999_999_999, 12000), true);
  assert.equal(isOverAskPrice(5000, null), false);

  const eliteData: MarketPriceHistoryPayload = {
    assetType: 'ai_card',
    scope: 'quality',
    requestedWindow: '30d',
    effectiveWindow: '30d',
    expandedWindow: false,
    lowSample: false,
    subject: { label: 'Elite', quality: 'elite' },
    medianPrice: 12000,
    latestPrice: 12500,
    p25Price: 9000,
    p75Price: 16000,
    minPrice: 7500,
    maxPrice: 22000,
    saleCount: 24,
    totalQty: 24,
    totalVolumeCoins: 288000,
    deltaPct: 8.5,
    series: [],
    recentSales: [],
    generatedAt: BASE_DAY
  };

  let usedMedian: number | null = null;
  const html = renderToStaticMarkup(
    React.createElement(MarketPriceGuide, {
      data: eliteData,
      askPrice: 999_999_999,
      onUseMedian: (p) => {
        usedMedian = p;
      }
    })
  );

  assert.match(html, /Typical Elite sale:/);
  assert.match(html, /~12,000 Coins/);
  assert.match(html, /9,000–16k/);
  assert.match(html, /24 recent sales/);
  assert.match(html, /Use ~12,000/);
  assert.match(html, /Listed above typical sales — you can also make an offer/);
  assert.equal(usedMedian, null);

  // Normal ask (< 2x median) does NOT show over-ask hint
  const fairHtml = renderToStaticMarkup(
    React.createElement(MarketPriceGuide, {
      data: eliteData,
      askPrice: 15000
    })
  );
  assert.doesNotMatch(fairHtml, /Listed above typical sales/);

  // Low sample (< 3 sales) displays honest limited-sales copy + burn floor XP
  const lowSampleData: MarketPriceHistoryPayload = {
    ...eliteData,
    saleCount: 2,
    lowSample: true
  };
  const lowHtml = renderToStaticMarkup(
    React.createElement(MarketPriceGuide, {
      data: lowSampleData,
      burnXP: 2500
    })
  );
  assert.match(lowHtml, /Limited Elite sales:/);
  assert.match(lowHtml, /Burn value:/);
  assert.match(lowHtml, /2,500 XP/);
});

test('DiscoverMarketReport renders sparklines and AI Card quality sold medians', () => {
  const summary: TradeMarketSummaryPayload = {
    generatedAt: BASE_DAY,
    pulse24h: {
      activeListings: 12,
      trades24h: 8,
      coinVolume24h: 48000,
      activeBids: 5
    },
    projectShares: {
      activeMarkets: 1,
      activeListings: 2,
      activeBids: 1,
      activeOrders: 3,
      trades24h: 3,
      coinVolume24h: 3600,
      topMovers: [
        {
          buildId: 1499,
          title: 'Infinity Craft',
          founderUsername: 'builderA',
          thumbnailUrl: null,
          priceCoins: 125,
          priceSource: 'last_trade',
          deltaPct: 12.5,
          trades24h: 3,
          coinVolume24h: 3600,
          openListings: 2,
          sharesForSale: 20,
          bestBidCoins: 110,
          sparkline: [100, 110, 125]
        }
      ]
    },
    aiCards: {
      activeListings: 4,
      activeBids: 2,
      floorPrice: 999_999_999,
      trades24h: 3,
      coinVolume24h: 40000,
      biggestSale24h: null,
      hotListings: [],
      qualityBenchmarks: {
        common: { quality: 'common', medianPrice: 400, p25Price: 300, p75Price: 500, minPrice: 200, maxPrice: 700, saleCount: 15, effectiveWindow: '30d', lowSample: false, sparkline: [350, 400] },
        superior: { quality: 'superior', medianPrice: 1200, p25Price: 900, p75Price: 1500, minPrice: 700, maxPrice: 2000, saleCount: 10, effectiveWindow: '30d', lowSample: false, sparkline: [1100, 1200] },
        rare: { quality: 'rare', medianPrice: 3500, p25Price: 2800, p75Price: 4200, minPrice: 2000, maxPrice: 5000, saleCount: 12, effectiveWindow: '30d', lowSample: false, sparkline: [3200, 3500] },
        elite: { quality: 'elite', medianPrice: 12000, p25Price: 9000, p75Price: 16000, minPrice: 7500, maxPrice: 20000, saleCount: 24, effectiveWindow: '30d', lowSample: false, sparkline: [10500, 11800, 12000] },
        legendary: { quality: 'legendary', medianPrice: 48000, p25Price: 39000, p75Price: 58000, minPrice: 30000, maxPrice: 70000, saleCount: 6, effectiveWindow: '30d', lowSample: false, sparkline: [42000, 48000] }
      }
    },
    materials: {
      activeListings: 6,
      activeBids: 2,
      floorPrice: 50,
      trades24h: 2,
      coinVolume24h: 4400,
      trendingItems: [
        {
          itemSlug: 'starlight_dust',
          name: 'Starlight Dust',
          rarity: 'rare',
          iconKey: 'starlight_dust',
          floorPrice: 50,
          lastTradePrice: 52,
          deltaPct: 4.0,
          activeListings: 4,
          totalQty: 25,
          trades24h: 2,
          coinVolume24h: 4400,
          sparkline: [46, 48, 52]
        }
      ]
    },
    recentTape: []
  };

  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: ['/explore'] },
      React.createElement(DiscoverMarketReport, {
        summary,
        status: 'ready'
      })
    )
  );

  assert.match(html, /data-testid="market-report-ai-benchmarks"/);
  assert.match(html, /Rare[\s\S]*~3,500/);
  assert.match(html, /Elite[\s\S]*~12\.0k/);
  assert.match(html, /Legendary[\s\S]*~48\.0k/);
  assert.match(html, /data-testid="market-sparkline"/);
});

test('Chat Word Master | Trade | AI Cards renders full-size TwinkleTradeWorkspace natively and all 4 surfaces wire Price Guide & Chart', () => {
  const chatTradeSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Body/Collect/Trade/index.tsx'),
    'utf8'
  );
  const chatCollectSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Body/Collect/index.tsx'),
    'utf8'
  );
  const chatMainSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Main.tsx'),
    'utf8'
  );
  const chatAICardsSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Body/Collect/AICards/index.tsx'),
    'utf8'
  );
  const chatVocabSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Body/Collect/Vocabulary/index.tsx'),
    'utf8'
  );
  const exploreAICardsSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Explore/AICards/index.tsx'),
    'utf8'
  );
  const offerModalSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Modals/AICardModal/OfferModal.tsx'),
    'utf8'
  );
  const sellModalSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Modals/AICardModal/SellModal.tsx'),
    'utf8'
  );
  const nonOwnerMenuSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Modals/AICardModal/ListedMenu/NonOwnerMenu.tsx'),
    'utf8'
  );
  const aiCardModalSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Modals/AICardModal/index.tsx'),
    'utf8'
  );
  const ahPanelSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/AuctionHousePanel.tsx'),
    'utf8'
  );
  const sharesTabSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/ProjectSharesAuctionTab.tsx'),
    'utf8'
  );

  // Full-size Chat Trade container
  assert.match(chatTradeSrc, /<TwinkleTradeWorkspace[\s\S]*mode="page"/);
  assert.match(chatTradeSrc, />\s*Word Master\s*</);
  assert.match(chatTradeSrc, />\s*Trade\s*</);
  assert.match(chatTradeSrc, />\s*AI Cards\s*</);
  assert.match(chatCollectSrc, /chatType === TRADE_CHAT_TYPE[\s\S]*<Trade \/>/);
  assert.match(chatMainSrc, /chatType !== TRADE_CHAT_TYPE && \(\s*<RightMenu/);
  assert.doesNotMatch(chatAICardsSrc, /<SatchelModal/);
  assert.doesNotMatch(chatVocabSrc, /<SatchelModal/);
  assert.match(chatAICardsSrc, /navigate\(`\/chat\/\$\{TRADE_CHAT_TYPE\}/);
  assert.match(chatVocabSrc, /navigate\(`\/chat\/\$\{TRADE_CHAT_TYPE\}/);

  // SatchelModal stays intact on Explore -> AI Cards
  assert.match(exploreAICardsSrc, /<SatchelModal/);
  assert.match(exploreAICardsSrc, /<AICardsMarketBanner/);

  // Shared Auction House & Project Shares surfaces
  assert.match(ahPanelSrc, /<MarketPriceGuide/);
  assert.match(ahPanelSrc, /<MarketPriceChart/);
  assert.match(sharesTabSrc, /<MarketSparkline/);
  assert.match(sharesTabSrc, /<MarketPriceChart/);

  // Offer, Sell, ListedMenu/NonOwnerMenu, and AICardModal wiring
  assert.match(offerModalSrc, /<MarketPriceGuide/);
  assert.match(offerModalSrc, /onUseMedian=/);
  assert.match(sellModalSrc, /<MarketPriceGuide/);
  assert.match(sellModalSrc, /onUseMedian=/);
  assert.match(nonOwnerMenuSrc, /isOverAskPrice/);
  assert.match(nonOwnerMenuSrc, /Listed above typical sales — you can also make an offer/);
  assert.match(aiCardModalSrc, /<MarketPriceChart/);
  // P2-5: AICardModal passes askPrice={null} so over-ask hint only renders in NonOwnerMenu & OfferModal
  assert.match(aiCardModalSrc, /<MarketPriceGuide[\s\S]*askPrice=\{null\}/);

  // P2-6: ProjectSharesAuctionTab keys expanded history by lot.id
  assert.match(sharesTabSrc, /expandedHistoryListingId/);
  assert.match(sharesTabSrc, /project-share-history-panel-\$\{lot\.id\}/);
});

test('P1-2 & P2-4: Chat INIT_CHAT preserves TRADE_CHAT_TYPE on reconnect and useMarketPriceHistory resets stale state + one-shot refresh', () => {
  const reducerSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'contexts/Chat/reducer.ts'),
    'utf8'
  );
  const hookSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Market/useMarketPriceHistory.ts'),
    'utf8'
  );
  const messagesSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Chat/Body/MessagesContainer/index.tsx'),
    'utf8'
  );

  // P1-2: same-user INIT_CHAT preserves TRADE_CHAT_TYPE instead of hijacking back to vocabulary/ai-cards
  assert.match(
    reducerSrc,
    /isSameLoadedUser\s*&&\s*\(\s*state\.chatType === TRADE_CHAT_TYPE\s*\|\|\s*!state\.chatType\s*\|\|\s*!action\.data\.chatType\s*\)/
  );
  // MessagesContainer guards TRADE_CHAT_TYPE alongside VOCAB_CHAT_TYPE & AI_CARD_CHAT_TYPE
  assert.match(messagesSrc, /currentPathId !== TRADE_CHAT_TYPE/);
  assert.match(messagesSrc, /currentPathId === TRADE_CHAT_TYPE/);

  // P2-4: one-shot refresh via lastReloadTickRef + clear stale data on item-key cache miss
  assert.match(hookSrc, /lastReloadTickRef/);
  assert.match(hookSrc, /const isManualRefresh = reloadTick !== lastReloadTickRef\.current/);
  assert.match(hookSrc, /if \(keyChanged\) \{\s*setData\(null\);/);
});

test('Action-first Trade detail layout: Buy/Sell above Market Data, 1-line empty history without dashed box, merged info footer, and Use ~median + 7d|30d|90d intact', () => {
  const ahPanelSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/AuctionHousePanel.tsx'),
    'utf8'
  );
  const chartSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Market/MarketPriceChart.tsx'),
    'utf8'
  );
  const sharesTabSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Satchel/ProjectSharesAuctionTab.tsx'),
    'utf8'
  );
  const aiCardModalSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'components/Modals/AICardModal/index.tsx'),
    'utf8'
  );
  const bannerSrc = fs.readFileSync(
    path.join(SRC_ROOT, 'containers/Explore/AICards/AICardsMarketBanner.tsx'),
    'utf8'
  );

  // 1. Strict 4-section top-to-bottom ordering in Materials detail pane:
  //    Header + 1-line snapshot -> Buy/Sell Action Card -> Market Data (Price History -> Live Orders) -> Merged Footer
  const headerIdx = ahPanelSrc.indexOf('data-testid="ah-detail-header"');
  const snapshotIdx = ahPanelSrc.indexOf('data-testid="ah-market-snapshot"');
  const jumpIdx = ahPanelSrc.indexOf('data-testid="ah-market-data-jump"');
  const actionIdx = ahPanelSrc.indexOf('data-testid="ah-action-card"');
  const buyCtaIdx = ahPanelSrc.indexOf('data-testid="ah-primary-buy-cta"');
  const marketDataIdx = ahPanelSrc.indexOf('data-testid="ah-market-data-section"');
  const priceHistoryIdx = ahPanelSrc.indexOf('data-testid="ah-material-price-history"');
  const liveOrdersIdx = ahPanelSrc.indexOf('data-testid="ah-live-orders"');
  const footerIdx = ahPanelSrc.indexOf('data-testid="ah-item-info-footer"');

  assert.ok(headerIdx > 0, 'Header section present');
  assert.ok(snapshotIdx > headerIdx, '1-line snapshot follows header');
  assert.ok(jumpIdx > snapshotIdx, 'Market data jump link inside snapshot');
  assert.ok(actionIdx > jumpIdx, 'Buy/Sell Action Card follows snapshot');
  assert.ok(buyCtaIdx > actionIdx, 'Primary Buy CTA inside Action Card');
  assert.ok(
    marketDataIdx > buyCtaIdx,
    'Market Data renders cleanly BELOW Buy/Sell Action Card'
  );
  assert.ok(
    priceHistoryIdx > marketDataIdx && liveOrdersIdx > priceHistoryIdx,
    'Price History precedes Live Orders inside Market Data'
  );
  assert.ok(
    footerIdx > liveOrdersIdx,
    'Merged Item Info Footer sits at the bottom below Market Data'
  );

  // 2. Segmented Buy/Sell sub-modes + Use ~median + 7d|30d|90d preserved
  assert.match(ahPanelSrc, />\s*Buy now\s*</);
  assert.match(ahPanelSrc, />\s*Post buy order\s*</);
  assert.match(ahPanelSrc, />\s*Sell now\s*</);
  assert.match(ahPanelSrc, />\s*List for sale\s*</);
  assert.match(ahPanelSrc, /label:\s*`Use ~\$\{addCommasToNumber\(\s*materialMedianPrice\s*\)\}`/);
  assert.match(ahPanelSrc, /setSellUnitPrice\(\s*String\(materialMedianPrice\)\s*\)/);
  assert.match(ahPanelSrc, /data-testid="ah-history-use-median"/);
  assert.match(ahPanelSrc, /\['7d', '30d', '90d'\]/);

  // 3. No duplicate "How to earn" strip above the form and no giant dashed chart placeholder
  assert.doesNotMatch(ahPanelSrc, /const sourceHintCls/);
  assert.doesNotMatch(ahPanelSrc, /<MaterialFacts/);
  assert.doesNotMatch(chartSrc, /border:\s*1px\s+dashed/);
  assert.match(
    ahPanelSrc,
    /dropSources\.length > 0 \? \([\s\S]*Found in:[\s\S]*\) : selectedCommodity\.sourceHint \? \([\s\S]*How to earn:/
  );

  // 4. Empty MarketPriceGuide collapses to a compact 1-line note with 7d|30d|90d pills and no chart toggle button
  const emptyMaterialData: MarketPriceHistoryPayload = {
    assetType: 'material',
    scope: 'material',
    requestedWindow: '30d',
    effectiveWindow: '30d',
    expandedWindow: false,
    lowSample: true,
    subject: { label: 'Bent Quotation Mark', itemSlug: 'bent_quotation_mark' },
    medianPrice: null,
    latestPrice: null,
    p25Price: null,
    p75Price: null,
    minPrice: null,
    maxPrice: null,
    saleCount: 0,
    totalQty: 0,
    totalVolumeCoins: 0,
    deltaPct: null,
    series: [],
    recentSales: [],
    generatedAt: BASE_DAY
  };
  const emptyGuideHtml = renderToStaticMarkup(
    React.createElement(MarketPriceGuide, {
      data: emptyMaterialData,
      onToggleChart: () => {},
      window: '30d',
      onWindowChange: () => {}
    })
  );
  assert.match(
    emptyGuideHtml,
    /No completed Bent Quotation Mark sales in the last 30d yet — prices are set directly by members\./
  );
  assert.doesNotMatch(emptyGuideHtml, /market-price-guide-toggle-chart/);
  assert.match(emptyGuideHtml, />7d</);
  assert.match(emptyGuideHtml, />30d</);
  assert.match(emptyGuideHtml, />90d</);

  // 5. Sibling Trade views only render MarketPriceChart when >= 2 days of series exist
  assert.match(sharesTabSrc, /const shareHasChart =[\s\S]*>= 2/);
  assert.match(aiCardModalSrc, /const cardHasChart =[\s\S]*>= 2/);
  assert.match(bannerSrc, /const hasClassChart =[\s\S]*>= 2/);
  assert.match(ahPanelSrc, /const aiCardHasChart =[\s\S]*>= 2/);
});
