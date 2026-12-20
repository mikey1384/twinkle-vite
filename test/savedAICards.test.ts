import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearAICardOffersOnLogout,
  getViewerAICardOffer
} from '../src/helpers/aiCardCanonicalUpdates';
import {
  createSavedAICards,
  type SavedAICard
} from '../src/contexts/Explore/savedAICards';

const card = {
  id: 42,
  ownerId: 10,
  isListed: true,
  askPrice: 600
} as SavedAICard;
const missing = { id: 56, unavailable: true } as const;
const ignore = () => {};

test('only the signed-in bidder sees their HTTP or socket offer, even from a retained card', () => {
  const fromHttp = { id: 98, userId: 7, price: 1326 };
  const fromSocket = { id: 98, user: { id: 7 }, price: 1326 };
  for (const offer of [fromHttp, fromSocket]) {
    assert.equal(getViewerAICardOffer(offer, 7), offer);
    assert.equal(getViewerAICardOffer(offer, 8), null);
    assert.equal(getViewerAICardOffer(offer, null), null);
  }
  assert.equal(getViewerAICardOffer({ ...fromHttp, user: { id: 8 } }, 7), null);
  const cached = { 42: { ...card, myOffer: fromHttp }, 45: { id: 45 } };
  const reset = clearAICardOffersOnLogout(cached);
  assert.equal(reset[42].myOffer, null);
  assert.equal(reset[42].askPrice, 600);
  assert.equal(reset[45], cached[45]);
  assert.equal(cached[42].myOffer, fromHttp);
});

test('a rapid second tap or reopened modal waits for one canonical save', async () => {
  const store = createSavedAICards(7);
  await store.load(
    async () => ({ userId: 7, cards: [], nextCursor: null }),
    ignore
  );
  await store.checkOrChange(
    async (userId, cardId) => ({ userId, cardId, saved: false }),
    card
  );
  let calls = 0;
  let confirm!: () => void;
  const wait = new Promise<void>((resolve) => {
    confirm = resolve;
  });
  const write = async (userId: number, cardId: number) => {
    calls++;
    await wait;
    return { userId, cardId, saved: true };
  };
  const saving = store.checkOrChange(write, card, true);
  await store.checkOrChange(write, card, true);
  await store.checkOrChange(write, card);
  assert.equal(calls, 1);
  assert.equal(store.getSnapshot().status[42].pending, true);
  assert.equal(store.getSnapshot().status[42].saved, false);
  assert.deepEqual(store.getSnapshot().cards, []);
  confirm();
  await saving;
  assert.deepEqual(store.getSnapshot().cards, [card]);

  // Never infer success from the requested value.
  await store.checkOrChange(
    async (userId, cardId) => ({ userId, cardId, saved: true }),
    card,
    false
  );
  assert.equal(store.getSnapshot().status[42].saved, true);
  assert.deepEqual(store.getSnapshot().cards, [card]);
});

test('errors clear busy state and preserve the last confirmed save', async () => {
  const store = createSavedAICards(7);
  const offline = async () => {
    throw new Error('offline');
  };
  await store.checkOrChange(offline, card);
  assert.equal(store.getSnapshot().status[42].saved, undefined);
  assert.equal(store.getSnapshot().status[42].pending, false);
  await store.checkOrChange(
    async (userId, cardId) => ({ userId, cardId, saved: true }),
    card
  );
  await store.checkOrChange(offline, card, false);
  assert.deepEqual(store.getSnapshot().status[42], {
    pending: false,
    error: true,
    saved: true
  });
});

test('another viewer cannot receive saved rows, private flags or stale hydration', async () => {
  const store = createSavedAICards(7);
  let hydrated = false;
  await store.load(
    async () => ({ userId: 8, cards: [card], nextCursor: null }),
    () => {
      hydrated = true;
    }
  );
  await store.checkOrChange(
    async () => ({ userId: 8, cardId: 42, saved: true }),
    card
  );
  assert.equal(hydrated, false);
  assert.equal(store.getSnapshot().cards, null);
  assert.equal(store.getSnapshot().status[42].saved, undefined);
  assert.equal(store.getSnapshot().loadError, 'first');
  const guest = createSavedAICards(0);
  let calls = 0;
  const request = async () => {
    calls++;
    throw new Error();
  };
  await guest.load(request, ignore);
  await guest.checkOrChange(request, card, true);
  assert.equal(calls, 0);
});

test('Back refreshes all loaded pages with current market data and keeps unavailable rows out of Chat', async () => {
  const store = createSavedAICards(7);
  const cursors: (string | undefined)[] = [];
  let current = card;
  const load = async (userId: number, before?: string) => {
    cursors.push(before);
    return before
      ? { userId, cards: [missing], nextCursor: null }
      : { userId, cards: [current], nextCursor: '20-42' };
  };
  const hydrated: number[] = [];
  const hydrate = (cards: { id: number }[]) =>
    hydrated.push(...cards.map((c) => c.id));
  await store.load(load, hydrate);
  const fail = async () => {
    throw new Error('offline');
  };
  await store.load(fail, hydrate);
  assert.equal(store.getSnapshot().loadError, 'first');
  assert.equal(store.getSnapshot().nextCursor, '20-42');
  await store.load(fail, hydrate, true);
  assert.equal(store.getSnapshot().loadError, 'more');
  await store.load(load, hydrate, true);
  current = {
    ...card,
    ownerId: 7,
    isListed: false,
    askPrice: 0
  } as SavedAICard;
  await store.load(load, hydrate);
  assert.deepEqual(cursors, [undefined, '20-42', undefined, '20-42']);
  assert.deepEqual(hydrated, [42, 42]);
  assert.deepEqual(store.getSnapshot().cards, [current, missing]);
});

test('a late list response cannot resurrect an unavailable card removed during the read', async () => {
  const store = createSavedAICards(7);
  const first = { userId: 7, cards: [missing], nextCursor: null };
  await store.load(async () => first, ignore);
  let release!: () => void;
  let calls = 0;
  const refreshing = store.load(async () => {
    if (++calls > 1) return { ...first, cards: [] };
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    return first;
  }, ignore);
  await store.checkOrChange(
    async (userId, cardId) => ({ userId, cardId, saved: false }),
    missing,
    false
  );
  release();
  await refreshing;
  assert.deepEqual(store.getSnapshot().cards, []);
  assert.equal(store.getSnapshot().loading, null);
});
