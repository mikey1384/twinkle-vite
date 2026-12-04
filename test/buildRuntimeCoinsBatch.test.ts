import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runBuildRuntimeCoinRequest } from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeCoins';
import { coinConfirmText } from '../src/components/Build/Coins/coinConfirmText';
import { isMutatingPreviewRequestType } from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

const batchQuote = {
  mode: 'live',
  available: true,
  selfPayment: false,
  canAfford: true,
  balance: 45000,
  itemCount: 4,
  totalCoins: 30000,
  priceCoins: 30000,
  destination: 'removed',
  recipient: null,
  appTitle: 'Firestar World',
  builders: [],
  summaryGroups: [
    { priceId: 'starter', title: 'Free land plot', count: 1, unitCoins: 0, subtotalCoins: 0 },
    { priceId: 'land-plot', title: 'Extra land plot', count: 3, unitCoins: 10000, subtotalCoins: 30000 }
  ]
};

let batchAppCounter = 0;
const nextApp = () => `batch-app-${++batchAppCounter}`;

function makeDeps(overrides: { answer?: boolean; quote?: any; purchaseResult?: any } = {}) {
  const calls: Array<[string, any]> = [];
  const asked: any[] = [];
  return {
    calls,
    asked,
    deps: {
      live: true,
      appKey: nextApp(),
      newRequestId: () => 'batch-req-1',
      confirm: async (request: any) => {
        asked.push(request);
        return overrides.answer ?? true;
      },
      request: async (operation: string, body: any) => {
        calls.push([operation, body]);
        if (operation === 'quote-batch') return overrides.quote ?? batchQuote;
        return overrides.purchaseResult ?? {
          mode: 'live',
          receipts: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }],
          totalCoins: 30000,
          balances: { coins: 15000 }
        };
      }
    }
  };
}

test('coins:purchase-batch opens one consolidated modal and commits once with canonical expected snapshot', async () => {
  const { calls, asked, deps } = makeDeps();
  const result = await runBuildRuntimeCoinRequest(
    'coins:purchase-batch',
    {
      items: [
        { priceId: 'starter', key: 'mc-world:10:20', coins: 0 },
        { priceId: 'land-plot', key: 'mc-world:11:20', coins: 1 },
        { priceId: 'land-plot', key: 'mc-world:12:20' },
        { priceId: 'land-plot', key: 'mc-world:13:20' }
      ],
      expected: { coins: 1 }
    },
    deps
  );

  assert.equal(result.receipts.length, 4);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].kind, 'purchase-batch');
  assert.equal(asked[0].totalCoins, 30000);
  assert.equal(asked[0].itemCount, 4);

  assert.deepEqual(calls.map(([op]) => op), ['quote-batch', 'purchase-batch']);
  const [, quoteBody] = calls[0];
  assert.equal('coins' in quoteBody.items[0], false);
  const [, commitBody] = calls[1];
  assert.equal(commitBody.requestId, 'batch-req-1');
  assert.deepEqual(commitBody.expected, {
    coins: 30000,
    destination: 'removed',
    recipientId: null,
    builders: []
  });

  const text = coinConfirmText(asked[0]);
  assert.equal(text.title, 'Buy 4 land plots?');
  assert.equal(text.lines[0], 'You are about to buy 4 land plots in the app “Firestar World”.');
  assert.equal(text.confirmLabel, 'Buy for 30,000 Coins');
  assert.ok('batchSummary' in text && text.batchSummary);
  assert.deepEqual(text.batchSummary.items, [
    { label: '1 Free land plot', amount: '0 Coins' },
    { label: '3 Extra land plots × 10,000 Coins', amount: '30,000 Coins' }
  ]);
  assert.equal(text.batchSummary.totalValue, '30,000 Coins');
  assert.equal(text.batchSummary.balanceLine, 'Your balance: 45,000 Coins (after: 15,000 Coins)');
  assert.match(text.batchSummary.destinationLine, /The Coins are removed, so nobody gets them\./);
});

test('coins:purchase-batch cancellation sends no commit and rejects build_coin_cancelled', async () => {
  const { calls, asked, deps } = makeDeps({ answer: false });
  await assert.rejects(
    runBuildRuntimeCoinRequest(
      'coins:purchase-batch',
      { items: [{ priceId: 'land-plot', key: 'mc-world:1:1' }] },
      deps
    ),
    (err: any) => err.code === 'build_coin_cancelled'
  );
  assert.equal(asked.length, 1);
  assert.deepEqual(calls.map(([op]) => op), ['quote-batch']);
});

test('coins:purchase-batch idempotent replay returns receipts without reopening modal', async () => {
  const { calls, asked, deps } = makeDeps({
    quote: {
      mode: 'live',
      alreadyCharged: true,
      receipts: [{ id: 10 }, { id: 11 }],
      totalCoins: 20000
    }
  });
  const result = await runBuildRuntimeCoinRequest(
    'coins:purchase-batch',
    {
      items: [
        { priceId: 'land-plot', key: 'mc-world:1:1' },
        { priceId: 'land-plot', key: 'mc-world:1:2' }
      ],
      requestId: 'retry-batch-1'
    },
    deps
  );
  assert.equal(result.receipts.length, 2);
  assert.equal(asked.length, 0);
  assert.deepEqual(calls.map(([op]) => op), ['quote-batch']);
  assert.equal(calls[0][1].requestId, 'retry-batch-1');
});

test('coins:purchase-batch rejects empty or >16 items locally and insufficient balance without opening modal', async () => {
  const { calls, asked, deps } = makeDeps();
  await assert.rejects(
    runBuildRuntimeCoinRequest('coins:purchase-batch', { items: [] }, deps),
    (err: any) => err.code === 'build_coin_batch_invalid'
  );
  const tooMany = Array.from({ length: 17 }, (_, i) => ({ priceId: 'land-plot', key: `mc-world:${i}:0` }));
  await assert.rejects(
    runBuildRuntimeCoinRequest('coins:purchase-batch', { items: tooMany }, deps),
    (err: any) => err.code === 'build_coin_batch_invalid'
  );
  assert.equal(calls.length, 0);
  assert.equal(asked.length, 0);

  const short = makeDeps({ quote: { ...batchQuote, canAfford: false } });
  await assert.rejects(
    runBuildRuntimeCoinRequest(
      'coins:purchase-batch',
      { items: [{ priceId: 'land-plot', key: 'mc-world:1:1' }] },
      short.deps
    ),
    (err: any) => err.code === 'build_coin_insufficient'
  );
  assert.equal(short.asked.length, 0);
});

test('coins:purchase-batch formats free-only batch, builder payouts, punctuation titles, and preview clearly', () => {
  const freeText = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Firestar World',
    itemCount: 1,
    totalCoins: 0,
    priceCoins: 0,
    destination: 'removed',
    builders: [],
    balance: 100,
    summaryGroups: [
      { priceId: 'starter', title: 'Free land plot', count: 1, unitCoins: 0, subtotalCoins: 0 }
    ]
  });
  assert.equal(freeText.title, 'Get 1 land plot?');
  assert.equal(freeText.lines[0], 'You are about to get 1 land plot in the app “Firestar World”.');
  assert.equal(freeText.confirmLabel, 'Get it');
  assert.ok('batchSummary' in freeText && freeText.batchSummary);
  assert.equal(freeText.batchSummary.destinationLine, 'It is free.');

  const withBuilders = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Firestar World',
    itemCount: 2,
    totalCoins: 20050,
    priceCoins: 20000,
    destination: 'removed',
    builders: [
      { userId: 7, username: 'Cloudstar', units: 20, coins: 35 },
      { userId: 8, username: 'Relativity', units: 5, coins: 15 }
    ],
    balance: 30000,
    preview: true,
    summaryGroups: [
      { priceId: 'land-plot', title: 'Plot (Gold)', count: 2, unitCoins: 10000, subtotalCoins: 20000 }
    ]
  });
  assert.equal('builderList' in withBuilders && withBuilders.builderList?.heading, 'Paid to builders:');
  assert.deepEqual('builderList' in withBuilders && withBuilders.builderList?.rows, [
    'Cloudstar: 35 Coins',
    'Relativity: 15 Coins'
  ]);
  assert.ok('batchSummary' in withBuilders && withBuilders.batchSummary);
  assert.equal(withBuilders.batchSummary.totalLabel, 'Total (preview)');
  assert.equal('previewNotice' in withBuilders && withBuilders.previewNotice, 'Preview: nothing will be charged.');
  assert.deepEqual(withBuilders.batchSummary.items, [
    { label: '2 × Plot (Gold) × 10,000 Coins', amount: '20,000 Coins' },
    { label: 'Paid to 2 builders (listed below)', amount: '50 Coins' }
  ]);
  assert.equal(
    withBuilders.batchSummary.destinationLine,
    '20,000 Coins are removed, so nobody gets them, and 50 go to the 2 builders listed below, for blocks they placed here.'
  );
});

test('coins:purchase-batch is classified as mutating and enabled in liteHost', () => {
  assert.equal(isMutatingPreviewRequestType('coins:purchase-batch'), true);
  const liteSource = readFileSync(new URL('../src/liteHost/react/liteCoins.ts', import.meta.url), 'utf8');
  assert.match(liteSource, /'purchase-batch'/);
});
