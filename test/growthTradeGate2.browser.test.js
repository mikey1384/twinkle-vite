import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ||
  path.join(homedir(), '.npm-packages/lib/node_modules/playwright'));
const repo = fileURLToPath(new URL('..', import.meta.url));

async function panelBundle() {
  const stubs = {
    '~/contexts': `
      export const useAppContext = select => select({
        requestHelpers: window.requests, user: { actions: { onSetUserState() {} } }
      });
      export const useKeyContext = select => select({ myState: { userId: 7, twinkleCoins: 500 } });
      export const useChatContext = select => select({ state: { cardObj: {} } });
    `,
    '~/helpers/analytics': 'export function trackEvent() {}',
    '~/helpers/stringHelpers': 'export const addCommasToNumber = n => Number(n).toLocaleString("en-US");',
    '~/theme/hooks/useRoleColor': 'export const useRoleColor = () => ({ themeName: "logoBlue" });',
    '~/components/AICard': 'export default () => null;',
    '~/components/Buttons/LoadMoreButton': 'export default () => null;',
    '~/components/FilterBar': 'export default ({children}) => children;',
    '~/components/Loading': 'export default ({text}) => text;',
    '~/components/Icon': 'export default () => null;',
    // Not on screen here, and it pulls in most of the site.
    './ProjectSharesAuctionTab': 'export default () => null;',
    './MaterialRecipeInspector': 'export default () => null; export const MaterialFacts = () => null;',
    './MaterialRecipePopover': 'export default ({children}) => children;'
  };
  const bundle = await build({
    stdin: {
      resolveDir: repo,
      loader: 'jsx',
      contents: `
        import React from 'react';
        import {createRoot} from 'react-dom/client';
        import {MemoryRouter} from 'react-router-dom';
        import AuctionHousePanel from './src/components/Satchel/AuctionHousePanel';
        import ShareAnalyticsPanel from './src/containers/Home/Store/KarmaStatus/ShareAnalyticsPanel';
        const root = createRoot(document.querySelector('main'));
        window.showPanel = (view) => root.render(view === 'market'
          ? <AuctionHousePanel category="materials" satchelItems={[]} onMutated={async () => {}} />
          : view === 'analytics' ? <MemoryRouter><ShareAnalyticsPanel viewerId={7} /></MemoryRouter> : null);
      `
    },
    bundle: true, write: false, format: 'iife',
    define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env': '{}' },
    plugins: [{
      name: 'panel-dependencies',
      setup(builder) {
        builder.onResolve({ filter: /.*/ }, ({ path: name }) =>
          Object.hasOwn(stubs, name) ? { path: name, namespace: 'fixture' } : undefined);
        builder.onLoad({ filter: /.*/, namespace: 'fixture' }, ({ path: name }) => ({
          contents: stubs[name], loader: 'js', resolveDir: repo
        }));
      }
    }]
  });
  return bundle.outputFiles[0].text;
}

test('trade panel retries, quote lifetimes, receipts and campaign card layout', async (t) => {
  const bundle = await panelBundle();
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 900, height: 800 } });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (error) => t.diagnostic(error.message));
  await page.setContent('<style>html{font-size:10px;--px: 1px}</style><main></main>');
  await page.addScriptTag({ content: bundle });
  await page.evaluate(() => {
    const items = ['Ink', 'Stone'].map((name) => ({
      itemSlug: name.toLowerCase(), name, iconKey: 'ink_dust', rarity: 'common',
      myAvailableQuantity: 1, myListedQuantity: 0, totalAvailable: 0, priceLevels: [],
      highestBuyOrderPrice: 10, executableBuyOrderLevels: [{ quantity: 1, unitPrice: 10 }]
    }));
    window.bids = [];
    window.book = { commodities: items, recipes: [] };
    window.requests = {
      loadMarketPriceHistory: async () => null,
      loadMyAuctionHouseActivity: async () => ({ activeListings: [], pastListings: [], recentTrades: [], reclaimedItems: [], buyOrders: [] }),
      loadAuctionHouseCommodities: async () => {
        if (!window.delayBook) return structuredClone(window.book);
        return new Promise((resolve, reject) => {
          window.finishBook = (ok) => ok ? resolve(structuredClone(window.book)) : reject(new Error('Book unavailable'));
        });
      },
      createAuctionHouseBuyOrder: (bid) => {
        window.bids.push(bid);
        return new Promise((_resolve, reject) => {
          window.failBid = (quote) => reject(quote ? {
            status: 409, code: 'ASK_AVAILABLE',
            details: { itemSlug: bid.itemSlug, quantity: 1, unitPriceCoins: 5, maxTotalCoins: 5 }
          } : new Error('Lost response'));
        });
      },
      buyAuctionHouseCommodity: async (buy) => {
        window.buy = buy;
        window.delayBook = true;
        return { itemName: 'Ink', quantityBought: 1, totalCoinsPaid: 5, coins: 495 };
      },
      instantSellAuctionHouseItem: async () => {
        items[0].myAvailableQuantity = 0;
        return { filledQty: 1, totalCoinsEarned: 10, coins: 505 };
      }
    };
    window.showPanel('market');
  });

  const post = page.getByRole('button', { name: /^Post buy order/ });
  const offer = page.getByRole('button', { name: /Buy 1× Ink for 5 Coins/ });
  const select = (name) => page.getByRole('button', { name: new RegExp('^' + name + ', top buy offer') }).click();
  await t.test('remounts replay ambiguous bids and invalidate delayed quotes, including returning to the same item', async () => {
    await post.click();
    await page.evaluate(() => window.failBid(false));
    await page.getByText('Lost response').waitFor();
    await page.evaluate(() => window.showPanel(null));
    await post.waitFor({ state: 'detached' });
    await page.evaluate(() => window.showPanel('market'));
    await post.click();
    const ids = await page.evaluate(() => window.bids.map((b) => b.clientRequestId));
    assert.equal(ids.length, 2);
    assert.equal(ids[0], ids[1]);
    await select('Stone');
    await select('Ink');
    await page.evaluate(() => window.failBid(true));
    await post.waitFor();
    assert.equal(await page.getByText('Cheaper listing available').count(), 0);
    assert.equal(await page.evaluate(() => window.buy), undefined);
  });

  await t.test('the named quote buys its material and the remainder waits through refresh failure and retry', async () => {
    await page.locator('#ah-bid-qty').fill('3');
    await post.click();
    await page.evaluate(() => window.failBid(true));
    await offer.click();
    // The receipt takes the form's place while the old prices reload.
    await page.getByRole('status').getByText(/Bought 1× Ink for 5 Coins/).waitFor();
    assert.equal(await post.count(), 0);
    const buy = await page.evaluate(() => window.buy);
    assert.deepEqual([buy.itemSlug, buy.quantity, buy.maxTotalCoins], ['ink', 1, 5]);
    await page.evaluate(() => window.finishBook(false));
    await page.getByRole('button', { name: 'Retry' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    assert.equal(await post.isEnabled(), false, 'failed book stays unavailable during retry');
    await page.evaluate(() => {
      window.delayBook = false;
      window.finishBook(true);
    });
    await post.waitFor();
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some((b) => /^Post buy order ·/.test(b.innerText) && !b.disabled));
    assert.equal(await page.locator('#ah-bid-qty').inputValue(), '2');
  });

  await t.test('selling the last unit keeps its canonical receipt in Buy mode', async () => {
    await page.getByRole('tab', { name: /^Sell/ }).click();
    await page.getByRole('button', { name: /^Instant Sell/ }).click();
    await page.locator('[role="tab"][aria-disabled="true"]').filter({ hasText: 'Sell' }).waitFor();
    assert.equal(await page.getByRole('tab', { name: /^Buy/ }).getAttribute('aria-selected'), 'true');
    assert.match(await page.getByTestId('ah-receipt').innerText(), /Sold 1× Ink instantly for 10 Coins/);
  });

  await t.test('paged campaign cards preserve ranking and wrap 60-character labels and titles on a phone', async () => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.evaluate(() => {
      const labels = ['W'.repeat(60), 'Second', 'Third'];
      const links = labels.map((label, index) => ({
        id: index + 1, label, appTitle: index === 0 ? 'M'.repeat(60) : label,
        isArchived: index !== 1, kpEarned: 50 - index, host: 'demo.lumine.app',
        url: 'https://demo.lumine.app', code: 'Abc123', outsideVisits: 0, avgDwellSec: 0, signupsJoined: 0
      }));
      window.requests.loadKarmaShareAnalytics = async ({ cursor }) => ({
        links: cursor ? links.slice(1) : links.slice(0, 1), nextCursor: cursor ? null : 'page2',
        dailySeries: [], summary: {}, featuredAppsToShare: []
      });
      window.showPanel('analytics');
    });
    await page.getByRole('button', { name: 'Show more links' }).click();
    await page.getByText('Third', { exact: true }).first().waitFor();
    const cards = page.getByRole('listitem');
    assert.deepEqual(await cards.locator('.link-label').allTextContents(), ['W'.repeat(60), 'Second', 'Third']);
    assert.equal(await cards.first().getByText('Top link').isVisible(), true);
    for (const selector of ['.link-app', '.link-label']) {
      const fits = await cards.first().locator(selector).evaluate((element) => {
        const text = document.createRange();
        text.selectNodeContents(element);
        const box = element.closest('.link-copy').getBoundingClientRect();
        const lines = [...text.getClientRects()];
        return lines.length > 1 && lines.every((line) => line.left >= box.left - 1 && line.right <= box.right + 1);
      });
      assert.equal(fits, true, selector);
    }
  });
});
