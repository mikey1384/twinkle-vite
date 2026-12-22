import test from 'node:test';
import assert from 'node:assert/strict';
import { coinConfirmText } from '../src/components/Build/Coins/coinConfirmText';

test('variable-size flexible parcel batch summary renders cleanly without null multiplication', () => {
  const text = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Twinkle Explorers',
    itemCount: 5,
    totalCoins: 38281,
    priceCoins: 38281,
    destination: 'removed',
    builders: [],
    balance: 100000,
    summaryGroups: [
      {
        priceId: 'plot',
        title: '5 land parcels (980 blocks)',
        count: 5,
        unitCoins: null,
        subtotalCoins: 38281,
        totalBlocks: 980,
        variableSize: true
      }
    ]
  });

  assert.equal(text.title, 'Buy 5 land plots?');
  assert.equal(text.confirmLabel, 'Buy for 38,281 Coins');
  assert.ok('batchSummary' in text && text.batchSummary);
  assert.deepEqual(text.batchSummary.items, [
    {
      label: '5 land parcels (980 blocks)',
      amount: '38,281 Coins'
    }
  ]);
  for (const item of text.batchSummary.items) {
    assert.doesNotMatch(item.label, /null/i);
    assert.doesNotMatch(item.label, /×/);
  }
});

test('mixed starter + variable-size parcels + builder payouts keep starter and variable rows distinct', () => {
  const text = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Twinkle Explorers',
    itemCount: 4,
    totalCoins: 4650,
    priceCoins: 4500,
    destination: 'removed',
    builders: [{ userId: 7, username: 'Cloudstar', units: 30, coins: 150 }],
    balance: 10000,
    summaryGroups: [
      {
        priceId: 'starter',
        title: 'Free starter plot',
        count: 1,
        unitCoins: 0,
        subtotalCoins: 0
      },
      {
        priceId: 'plot',
        title: '3 land parcels (115 blocks)',
        count: 3,
        unitCoins: null,
        subtotalCoins: 4500,
        totalBlocks: 115,
        variableSize: true
      }
    ]
  });

  assert.ok('batchSummary' in text && text.batchSummary);
  assert.deepEqual(text.batchSummary.items, [
    { label: '1 Free starter plot', amount: '0 Coins' },
    { label: '3 land parcels (115 blocks)', amount: '4,500 Coins' },
    { label: 'Paid to 1 builder (listed below)', amount: '150 Coins' }
  ]);
  assert.equal(
    text.batchSummary.balanceLine,
    'Your balance: 10,000 Coins (after: 5,350 Coins)'
  );
});

test('unitCoins null without title falls back to readable parcel + block label while fixed-price batches stay unchanged', () => {
  const fallback = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Twinkle Explorers',
    itemCount: 3,
    totalCoins: 12000,
    priceCoins: 12000,
    destination: 'removed',
    builders: [],
    balance: 20000,
    summaryGroups: [
      {
        priceId: 'plot',
        title: '',
        count: 3,
        unitCoins: null,
        subtotalCoins: 12000,
        totalBlocks: 320,
        variableSize: true
      }
    ]
  });
  assert.ok('batchSummary' in fallback && fallback.batchSummary);
  assert.deepEqual(fallback.batchSummary.items, [
    { label: '3 land parcels (320 blocks)', amount: '12,000 Coins' }
  ]);

  const fixed = coinConfirmText({
    kind: 'purchase-batch',
    appTitle: 'Twinkle Explorers',
    itemCount: 3,
    totalCoins: 30000,
    priceCoins: 30000,
    destination: 'removed',
    builders: [],
    balance: 50000,
    summaryGroups: [
      {
        priceId: 'plot',
        title: 'Extra land plot',
        count: 3,
        unitCoins: 10000,
        subtotalCoins: 30000
      }
    ]
  });
  assert.ok('batchSummary' in fixed && fixed.batchSummary);
  assert.deepEqual(fixed.batchSummary.items, [
    { label: '3 Extra land plots × 10,000 Coins', amount: '30,000 Coins' }
  ]);
});
