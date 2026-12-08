import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCommodityBuyQuote,
  computeSellerProceeds,
  DEFAULT_AH_FEE_RATE_PERCENT,
  formatTimeRemaining
} from '../src/components/Satchel/auctionHouseMath';

test('computeCommodityBuyQuote walks FIFO price levels accurately and reports shortfalls', () => {
  const levels = [
    { unitPriceCoins: 40, quantity: 5, listingCount: 2 },
    { unitPriceCoins: 55, quantity: 4, listingCount: 1 },
    { unitPriceCoins: 70, quantity: 10, listingCount: 2 }
  ];

  const singleTier = computeCommodityBuyQuote(levels, 3);
  assert.equal(singleTier.filledQuantity, 3);
  assert.equal(singleTier.shortfall, 0);
  assert.equal(singleTier.totalCoins, 120);
  assert.deepEqual(singleTier.tierBreakdown, [
    { unitPriceCoins: 40, quantity: 3, subtotalCoins: 120 }
  ]);

  const multiTier = computeCommodityBuyQuote(levels, 11);
  assert.equal(multiTier.filledQuantity, 11);
  assert.equal(multiTier.shortfall, 0);
  assert.equal(multiTier.totalCoins, 5 * 40 + 4 * 55 + 2 * 70);
  assert.deepEqual(multiTier.tierBreakdown, [
    { unitPriceCoins: 40, quantity: 5, subtotalCoins: 200 },
    { unitPriceCoins: 55, quantity: 4, subtotalCoins: 220 },
    { unitPriceCoins: 70, quantity: 2, subtotalCoins: 140 }
  ]);

  const partialShortfall = computeCommodityBuyQuote(levels, 25);
  assert.equal(partialShortfall.filledQuantity, 19);
  assert.equal(partialShortfall.shortfall, 6);
  assert.equal(partialShortfall.totalCoins, 5 * 40 + 4 * 55 + 10 * 70);

  const zeroQty = computeCommodityBuyQuote(levels, 0);
  assert.equal(zeroQty.filledQuantity, 0);
  assert.equal(zeroQty.totalCoins, 0);
});

test('computeSellerProceeds pays sellers 100% at the live 0% fee', () => {
  assert.equal(DEFAULT_AH_FEE_RATE_PERCENT, 0);
  // 3 × 179 = 537 → the seller receives all 537 Coins.
  assert.deepEqual(computeSellerProceeds(3, 179), {
    grossCoins: 537,
    feeCoins: 0,
    netCoins: 537
  });
  assert.deepEqual(computeSellerProceeds(3, 179, 0), {
    grossCoins: 537,
    feeCoins: 0,
    netCoins: 537
  });
  assert.deepEqual(computeSellerProceeds(0, 179), {
    grossCoins: 0,
    feeCoins: 0,
    netCoins: 0
  });
});

test('computeSellerProceeds still mirrors the server integer cut if a fee is set again', () => {
  assert.deepEqual(computeSellerProceeds(1, 19, 5), {
    grossCoins: 19,
    feeCoins: 0,
    netCoins: 19
  });
  assert.deepEqual(computeSellerProceeds(1, 20, 5), {
    grossCoins: 20,
    feeCoins: 1,
    netCoins: 19
  });
  assert.deepEqual(computeSellerProceeds(10, 50, 5), {
    grossCoins: 500,
    feeCoins: 25,
    netCoins: 475
  });
  assert.deepEqual(computeSellerProceeds(3, 55, 5), {
    grossCoins: 165,
    feeCoins: 8,
    netCoins: 157
  });
});

test('formatTimeRemaining handles hours, minutes, sub-minute, and expired cleanly', () => {
  const now = 1_780_000_000;
  assert.equal(formatTimeRemaining(now - 1, now), 'Expired');
  assert.equal(formatTimeRemaining(now, now), 'Expired');
  assert.equal(formatTimeRemaining(now + 45, now), '<1m left');
  assert.equal(formatTimeRemaining(now + 15 * 60, now), '15m left');
  assert.equal(formatTimeRemaining(now + 47 * 3600 + 12 * 60, now), '47h 12m left');
});
