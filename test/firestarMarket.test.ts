import assert from 'node:assert/strict';
import test from 'node:test';
import {
  anchored,
  ownedCard,
  pageBox,
  purchase,
  purchaseIntent,
  purchaseLimit,
  selectRange,
  tiles,
  type Market,
  type Region
} from '../src/containers/Chat/FirestarMarket/market';
import { resetCoinBoxLimitsForTest } from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeCoins';

const region: Region = {
  id: 'mountains1',
  location: 'main',
  name: 'Main',
  starter: true
};
const market: Market = {
  regions: [region],
  version: 9,
  reviewId: 66,
  plotSize: 16,
  plotCoins: 10000,
  offerLimit: 100,
  maxCoordinate: 1000000,
  batchMaxItems: 100,
  extra: 100
};
const origin = { x: 0, z: 0 };

test('reverse and tap selection skip blocked, own, partial and overlapping land, deduplicating offers', () => {
  const box = pageBox(origin, region.id, market);
  assert.equal(box.x0, -128);
  assert.equal(box.z1, 127);
  const plots = [
    {
      key: 'mountains1:-2:0:2:1',
      area: { region: region.id, x0: -2, z0: 0, x1: 2, z1: 1 },
      owner: 'Nova',
      mine: false,
      offers: true,
      name: null
    },
    {
      key: 'mountains1:16:0',
      area: { region: region.id, x0: 16, z0: 0, x1: 31, z1: 15 },
      owner: 'Me',
      mine: true,
      offers: true,
      name: null
    }
  ];
  const cells = tiles(
    { box, plots, blocked: { 'mountains1:32:0': 'Reserved' } },
    16
  );
  const start = { x: 3, z: 0 },
    end = { x: -2, z: 0 };
  const chosen = selectRange([], cells, 'buy', start, end);
  assert.deepEqual(chosen, ['mountains1:-32:0', 'mountains1:48:0']);
  assert.deepEqual(selectRange(chosen, cells, 'buy', start, start), [
    'mountains1:-32:0'
  ]);
  assert.deepEqual(selectRange([], cells, 'offer', end, start), [plots[0].key]);
  assert.deepEqual(selectRange(chosen, cells, 'buy', end, start), []);
});
test('wheel and moving pinch midpoint preserve the anchored plot at negative coordinates', () => {
  const view = { x: -2.75, z: 3.5, scale: 22 };
  const p = { x: 55, z: -104 };
  for (const target of [p, { x: 92, z: -77 }]) {
    const after = anchored(view, p, target, 55);
    for (const axis of ['x', 'z'] as const)
      assert.ok(
        Math.abs(
          view[axis] +
            p[axis] / view.scale -
            after[axis] -
            target[axis] / after.scale
        ) < 1e-8
      );
  }
});
test('price IDs follow remaining server allowance, 100 vs 101 and spent starters', () => {
  const keys = Array.from(
    { length: 101 },
    (_, i) => region.id + ':' + i * 16 + ':0'
  );
  const intent = purchaseIntent(
    keys.slice(0, 100),
    market,
    region,
    'request-1'
  );
  assert.equal(intent.items.filter((i) => i.priceId === 'starter').length, 1);
  assert.equal(purchaseLimit({ ...market, extra: 4 }, region), 5);
  assert.equal(purchaseLimit({ ...market, batchMaxItems: 16 }, region), 16);
  assert.equal(
    purchaseIntent(
      keys.slice(0, 1),
      market,
      { ...region, starter: false },
      'request-1'
    ).items[0].priceId,
    'plot'
  );
  assert.throws(() => purchaseIntent(keys, market, region, 'request-1'));
  assert.throws(() =>
    purchaseIntent(['mc-world:0:0'], market, region, 'request-1')
  );
});
const intent = purchaseIntent(
  ['mountains1:0:0'],
  market,
  region,
  'request-1234'
);
const quote = {
  mode: 'live',
  available: true,
  canAfford: true,
  appTitle: 'Explorers',
  itemCount: 1,
  balance: 1000,
  destination: 'removed',
  priceCoins: 0,
  totalCoins: 200,
  builders: [{ userId: 12, coins: 200, units: 4, username: 'Nova' }],
  summaryGroups: [
    {
      title: 'Starter',
      priceId: 'starter',
      unitCoins: 0,
      subtotalCoins: 0,
      count: 1
    }
  ]
};
const settled = {
  mode: 'live',
  balances: { coins: 800 },
  totalCoins: 200,
  receipts: [
    {
      id: 18,
      ...intent.items[0],
      kind: 'purchase',
      buyer: { id: 10 },
      holds: true,
      status: 'active'
    }
  ]
};

test('trusted purchase confirmation includes builder compensation and no second write on replay', async () => {
  resetCoinBoxLimitsForTest();
  const calls: string[] = [];
  let paid = false;
  const request = async (op: string, params: any) => {
    assert.equal(params.requestId, intent.requestId);
    calls.push(op);
    if (op === 'quote-batch')
      return paid ? { alreadyCharged: true, ...settled } : quote;
    assert.deepEqual(params.expected.builders, [{ userId: 12, coins: 200 }]);
    assert.equal(params.expected.coins, 200);
    paid = true;
    throw new Error('lost reply');
  };
  await assert.rejects(
    purchase(intent, 10, request, async (q: any) => {
      assert.equal(q.totalCoins, 200);
      assert.equal(q.builders[0].username, 'Nova');
      assert.equal(q.kind, 'purchase-batch');
      return true;
    }),
    /lost reply/
  );
  assert.deepEqual(
    await purchase(intent, 10, request, async () => assert.fail()),
    { coins: 800, total: 200 }
  );
  assert.deepEqual(calls, ['quote-batch', 'purchase-batch', 'quote-batch']);
});
test('fail closed on preview, stale price, held plot, insufficient funds, cancellation and mismatched receipts', async () => {
  resetCoinBoxLimitsForTest();
  for (const response of [
    { ...quote, mode: 'preview' },
    { ...quote, available: false },
    { ...quote, canAfford: false },
    { ...settled, alreadyCharged: true, receipts: [] }
  ]) {
    await assert.rejects(
      purchase(
        intent,
        10,
        async (op) => {
          assert.equal(op, 'quote-batch');
          return response;
        },
        async () => assert.fail()
      )
    );
  }
  await assert.rejects(
    purchase(
      intent,
      10,
      async (op) => {
        if (op === 'quote-batch') return quote;
        throw new Error('Price changed');
      },
      async () => true
    ),
    /Price changed/
  );
  await assert.rejects(
    purchase(
      intent,
      10,
      async (op) => {
        assert.equal(op, 'quote-batch');
        return quote;
      },
      async () => false
    ),
    /did not confirm/
  );
});
test('summon handoff refuses a missing, sold, burned or unavailable source card', () => {
  const card = { id: 9, ownerId: 4, isLive: 1, isBurned: 0 };
  assert.ok(ownedCard(card, 4, 9));
  for (const stale of [
    null,
    { ...card, id: 10 },
    { ...card, ownerId: 8 },
    { ...card, isLive: 0 },
    { ...card, isBurned: 1 }
  ])
    assert.equal(ownedCard(stale, 4, 9), false);
});
