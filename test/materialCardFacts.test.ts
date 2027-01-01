import test from 'node:test';
import assert from 'node:assert/strict';
import {
  describeMaterialPrice,
  describeOwned
} from '../src/components/Satchel/materialCardFacts';

const sales = (patch: object) =>
  ({ effectiveWindow: '30d', lowSample: false, saleCount: 17, ...patch }) as any;
const ask = { loading: false, failed: false, tradable: true };

test('a material’s price comes from real sales, and says when it is a guess', () => {
  const wide = describeMaterialPrice({ ...ask, history: sales({ medianPrice: 18, p25Price: 10, p75Price: 20 }), lowest: 50 });
  assert.deepEqual([wide.label, wide.coins, wide.sub, wide.now], ['Usual price', 18, 'Most sell for 10–20', [{ label: 'Cheapest now', coins: 50 }]]);
  const narrow = describeMaterialPrice({ ...ask, history: sales({ medianPrice: 3001, p25Price: 3000, p75Price: 3003 }) });
  assert.equal(narrow.sub, '17 sales in 30 days');
  const few = describeMaterialPrice({ ...ask, history: sales({ medianPrice: 1000000, saleCount: 1, lowSample: true }) });
  assert.deepEqual([few.label, few.sub], ['Estimated price', 'From only 1 sale']);
});

test('with no sales it shows the market, and never calls that what yours is worth', () => {
  const none = describeMaterialPrice({ ...ask, history: sales({ medianPrice: null, saleCount: 0 }), lowest: 900, topOffer: 500 });
  assert.deepEqual([none.label, none.coins, none.sub, none.worthEach], ['Cheapest now', 900, 'No recent sales', null]);
  assert.deepEqual(none.now, [{ label: 'Best offer', coins: 500 }]);
  const failed = describeMaterialPrice({ ...ask, failed: true, history: null });
  assert.deepEqual([failed.coins, failed.sub], [null, 'Usual price didn’t load']);
  assert.equal(describeMaterialPrice({ ...ask, tradable: false, history: null }).sub, 'Can’t be traded');
  assert.equal(describeMaterialPrice({ ...ask, loading: true, history: null }).loading, true);
});

test('what you own says what is held, worn or worth', () => {
  assert.deepEqual(describeOwned({ available: 0, unitPrice: 18 }), { count: 0, sub: 'None yet' });
  assert.equal(describeOwned({ available: 7, unitPrice: 3001 }).sub, 'Worth about 21k');
  assert.deepEqual(describeOwned({ available: 5, item: { quantity: 8, lockedQuantity: 3 }, unitPrice: 18 }), { count: 8, sub: '3 held in trades' });
  assert.equal(describeOwned({ available: 0, item: { quantity: 1, lockedQuantity: 1, worn: true }, unitPrice: 18 }).sub, 'You’re wearing it');
});
