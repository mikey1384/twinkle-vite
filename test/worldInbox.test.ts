import assert from 'node:assert/strict';
import test from 'node:test';
import {
  conversationLines,
  directHistory,
  directPartner
} from '../src/helpers/worldInbox';
import { bidPayload, plotLabel, validBid } from '../src/helpers/landTrade';
import { coinConfirmText } from '../src/components/Build/Coins/coinConfirmText';
import {
  reserveCoinBox,
  resetCoinBoxLimitsForTest
} from '../src/containers/Build/PreviewPanel/helpers/buildRuntimeCoins';

const channel = {
  id: 9,
  twoPeople: true,
  member1: 3,
  member2: 5,
  members: [
    { id: 5, username: 'Five' },
    { id: 3, username: 'Three' }
  ]
};
const line = { id: 2, channelId: 9, userId: 3, timeStamp: 100, content: 'ok' };
test('only the exact private conversation opens, even after revoked access or fallback to General', () => {
  assert.equal(directPartner(channel, 3)?.username, 'Five');
  assert.equal(directPartner(channel, 5)?.username, 'Three');
  assert.equal(directPartner(channel, 7), null);
  assert.equal(directPartner({ ...channel, twoPeople: false }, 3), null);
  const read = (c: unknown) =>
    directHistory({ channel: c, messages: [line] }, 9, 3, 5);
  assert.throws(() => read({ ...channel, id: 1 }));
  assert.throws(() => read({ ...channel, member2: 4 }));
  assert.deepEqual(read(channel), [line]);
});
test('merging pages drops foreign rows and duplicate or superseded messages', () => {
  assert.deepEqual(
    conversationLines(
      [
        line,
        { ...line, id: 1 },
        { ...line, channelId: 4, id: 3 },
        { ...line, content: 'new' }
      ],
      9
    ).map((r) => r.content),
    ['ok', 'new']
  );
});
test('each bid preserves the receipt, holder, exact price and inclusive or legacy dimensions', () => {
  const p = {
    key: 'mountains1:-9:2:2:4',
    value: '13000',
    priceId: 'plot',
    min: 10001,
    max: 200000,
    holderId: 5,
    receiptId: 42,
    owner: 'Five'
  };
  assert.deepEqual(bidPayload(p), {
    key: p.key,
    coins: 13000,
    priceId: 'plot',
    expected: { holderId: 5, receiptId: 42 }
  });
  for (const value of ['1e4', '13000.5', '', '10000', '200001'])
    assert.equal(validBid({ ...p, value }), false);
  assert.equal(plotLabel(p.key), 'Main · 12 × 3 at (-9, 2)');
  assert.equal(plotLabel('fw3:1:2'), 'Previous world · 16 × 16 at (1, 2)');
  const text = coinConfirmText({
    kind: 'land-offers',
    items: [
      { label: 'One', coins: 110 },
      { label: 'Two', coins: 120 }
    ],
    totalCoins: 230,
    balance: 500
  });
  assert.deepEqual(
    'batchSummary' in text && text.batchSummary?.items.map((i) => i.amount),
    ['110 Coins', '120 Coins']
  );
});
test('map and single purchases share one confirmation guard and cancellation delay', () => {
  resetCoinBoxLimitsForTest();
  let time = 200000;
  const open = () => reserveCoinBox('363', () => time);
  const end = open();
  assert.throws(open);
  end(false);
  assert.throws(open);
  time += 11000;
  const next = open();
  end(true);
  assert.throws(open);
  next(true);
  resetCoinBoxLimitsForTest();
});
