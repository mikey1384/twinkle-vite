import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { buildSync } from 'esbuild';

function loadModule(rel: string) {
  const entryPoint = path.resolve(rel);
  const output = buildSync({
    bundle: true,
    define: { 'import.meta.env': JSON.stringify({}) },
    entryPoints: [entryPoint],
    format: 'cjs',
    platform: 'node',
    write: false
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  new Function('require', 'module', 'exports', output)(
    createRequire(entryPoint),
    mod,
    mod.exports
  );
  return mod.exports;
}

const { mergeTimeline, newestGameMessages, toGameEntry, toRoomEntry } =
  loadModule('src/contexts/Chat/playerTimeline.ts');
const { createPlayerHistoryFeed } = loadModule(
  'src/contexts/Chat/playerHistoryFeed.ts'
);

const gameRow = (id: number, timeStamp: number, x: any = {}) => ({
  key: `runtime:363:${id}`,
  kind: 'runtime',
  sourceId: String(id),
  userId: 9,
  username: 'Nova',
  content: `game ${id}`,
  timeStamp,
  landmarkId: 'firestar.main',
  ...x
});
// Both helpers take [id, time] pairs, newest first.
const room = (pairs: any[], hasOlder = false) => ({
  entries: pairs.map(([id, timeStamp]) => toRoomEntry({ id, timeStamp, userId: 5 })),
  hasOlder
});
const game = (pairs: any[], hasOlder = false) => ({
  entries: pairs.map(([id, at]) => toGameEntry(gameRow(id, at), 'firestar', 71)),
  hasOlder
});
const list = (r: any, g: any) => {
  const { entries, behind } = mergeTimeline(r, g, new Set());
  return [
    entries.map((e: any) => (e.row ? 'g' : 'r') + e.message.id).join(' '),
    [behind.room && 'room', behind.game && 'game'].filter(Boolean).join(' ')
  ];
};

test('two complete sources become one list by time, newest first', () => {
  assert.deepEqual(
    list(room([[3, 90], [2, 60], [1, 20]]), game([[8, 95], [7, 70], [6, 65], [5, 10]])),
    ['g8 r3 g7 g6 r2 r1 g5', '']
  );
  assert.deepEqual(list(room([[2, 60], [1, 20]]), game([])), ['r2 r1', '']);
  assert.deepEqual(list(room([]), game([[5, 10]])), ['g5', '']);
  assert.deepEqual(list(room([]), game([])), ['', '']);
});

test('nothing shows above a part that is not loaded yet, in either source', () => {
  // The room is only loaded down to 60, so the game's 50 and 40 wait.
  const olderGame: any[] = [[9, 80], [8, 50], [7, 40]];
  assert.deepEqual(list(room([[3, 90], [2, 60]], true), game(olderGame, true)), [
    'r3 g9 r2',
    'room'
  ]);
  // The page that was missing arrives. The same rule now stops at the game.
  assert.deepEqual(
    list(room([[3, 90], [2, 60], [1, 45], [4, 5]], true), game(olderGame, true)),
    ['r3 g9 r2 g8 r1 g7', 'game']
  );
  // The other way round: the game is only loaded down to 80.
  assert.deepEqual(list(room([[3, 90], [2, 60]]), game([[9, 80]], true)), [
    'r3 g9',
    'game'
  ]);
  // Before the first game page nothing is certain.
  assert.deepEqual(list(room([[3, 90]]), game([], true)), ['', 'game']);
  // Both end at once: loading one of them alone would show nothing new.
  assert.deepEqual(list(room([], true), game([], true)), ['', 'room game']);
});

test('at the same second the room comes after the game, also at an unloaded edge', () => {
  assert.deepEqual(list(room([[2, 50], [1, 50]]), game([[9, 50], [8, 50]])), [
    'r2 r1 g9 g8',
    ''
  ]);
  // The room may still hold more of second 50, and those go below g9.
  assert.deepEqual(list(room([[2, 50]], true), game([[9, 50]])), ['r2', 'room']);
  assert.deepEqual(list(room([[2, 50]]), game([[9, 50]], true)), ['r2 g9', 'game']);
});

test('live arrivals land by time, and a message still sending stays newest', () => {
  const g = game([[9, 80], [8, 50]]);
  assert.deepEqual(list(room([[4, 99], [3, 60]]), g), ['r4 g9 r3 g8', '']);
  // It was typed at 70 and only read now, after a newer website message.
  assert.deepEqual(list(room([[4, 99], [3, 60]]), game([[9, 80], [10, 70], [8, 50]])), [
    'r4 g9 g10 r3 g8',
    ''
  ]);
  const sending = {
    entries: [
      toRoomEntry({ id: 'temp-1', userId: 5, timeStamp: 10 }),
      toRoomEntry({ tempMessageId: 'temp-2', userId: 5 }),
      ...room([[3, 60]]).entries
    ],
    hasOlder: true
  };
  assert.equal(mergeTimeline(sending, g).entries.map((e: any) => e.key)[0], 'room:temp-1');
  assert.equal(mergeTimeline(sending, g).entries.length, 4);
  // Even before the game's first page, what you just sent is on screen.
  assert.equal(mergeTimeline(sending, game([], true)).entries.length, 2);
});

test('a message listed twice shows once, and equal numbers in both sources are two messages', () => {
  assert.deepEqual(list(room([[7, 90], [7, 90]]), game([[7, 80], [7, 80]])), ['r7 g7', '']);
});

test('Join now goes to the newest sent game message across both sources', () => {
  const at = { worldOrigin: { buildId: 363, landmarkId: 'firestar.main' } };
  const say = (id: any, userId: number, timeStamp: number, settings: any = at) =>
    toRoomEntry({ id, userId, timeStamp, settings });
  const typed = (id: number, userId: number, timeStamp: number) =>
    toGameEntry(gameRow(id, timeStamp, { userId }), 'firestar', 71);
  const { entries } = mergeTimeline(
    {
      entries: [
        say('temp-1', 12, 100),
        say(9, 12, 95, {}),
        say(8, 12, 60, JSON.stringify(at)),
        say(7, 14, 50),
        say(6, 13, 40, { worldOrigin: { buildId: 1 } })
      ],
      hasOlder: false
    },
    { entries: [typed(1, 12, 70), typed(2, 14, 30), typed(3, 15, 20)], hasOlder: false }
  );
  assert.deepEqual(
    [...newestGameMessages(entries)],
    ['runtime:363:1', 'room:7', 'runtime:363:3']
  );
});

function manualFeed() {
  const calls: { before?: string; reply: (rows: any[], before?: string | null) => Promise<void>; fail: (e: any) => Promise<void> }[] = [];
  const states: any[] = [];
  const settle = () => new Promise<void>((done) => setTimeout(done, 0));
  const feed = createPlayerHistoryFeed({
    world: 'firestar',
    channelId: 71,
    getBlocked: () => new Set(),
    onChange: (state: any) => states.push(state),
    loadPage: (before?: string) =>
      new Promise((resolve, reject) =>
        calls.push({
          before,
          reply: (messages, next = null) => {
            resolve({
              room: { world: 'firestar', channelId: 71, isMember: true },
              messages,
              before: next
            });
            return settle();
          },
          fail: (error) => {
            reject(error);
            return settle();
          }
        })
      )
  });
  return {
    feed,
    calls,
    states,
    now: () => {
      const { status, messages, nextCursor, loadingMore, loadMoreError } = states[states.length - 1];
      return [status, messages.map((m: any) => m.sourceId).join(' '), nextCursor, loadingMore, loadMoreError];
    }
  };
}

test('an older page asked for during a refresh is kept, and the refresh runs again after it', async () => {
  const { feed, calls, now } = manualFeed();
  feed.refresh('newest');
  await calls[0].reply([gameRow(5, 50), gameRow(4, 40)], 'c4');
  assert.deepEqual(now(), ['ready', '5 4', 'c4', false, false]);

  feed.refresh('newest');
  feed.loadEarlier();
  assert.deepEqual(calls.map((c) => c.before), [undefined, undefined, 'c4']);
  // The slow refresh comes back first and must not undo anything.
  await calls[1].reply([gameRow(6, 60)], 'c6');
  assert.deepEqual(now(), ['ready', '5 4', 'c4', true, false]);
  await calls[2].reply([gameRow(3, 30)], null);
  assert.deepEqual(now(), ['ready', '5 4 3', null, false, false]);
  await calls[3].reply([gameRow(6, 60), gameRow(5, 50)], 'c5');
  assert.deepEqual(now(), ['ready', '6 5 4 3', null, false, false]);
  assert.equal(calls.length, 4);
});

test('a message deleted while a page is on its way does not come back', async () => {
  const { feed, calls, now } = manualFeed();
  feed.refresh('newest');
  feed.refresh('oldest');
  await calls[0].reply([gameRow(5, 50), gameRow(4, 40)], null);
  await calls[1].reply([gameRow(4, 40)], null);
  assert.deepEqual(now(), ['ready', '4', null, false, false]);
});

test('blocked players are hidden without cutting the list short', () => {
  const blocked = new Set([8]);
  const theirs = [50, 40, 30].map((at) =>
    toGameEntry(gameRow(at, at, { userId: 8 }), 'firestar', 71)
  );
  const merged = mergeTimeline(
    room([[1, 45], [2, 35], [3, 20]], false),
    { entries: theirs, hasOlder: true },
    blocked
  );
  assert.deepEqual(merged.entries.map((e: any) => e.key), ['room:1', 'room:2']);
  assert.deepEqual(merged.behind, { room: false, game: true });
});

test('an edit reads again only what holds the message, and a failure waits for coming back', async () => {
  const { feed, calls, now } = manualFeed();
  feed.refresh('newest');
  feed.reread('runtime:363:99');
  await calls[0].reply([gameRow(5, 50)], null);
  feed.reread('runtime:363:99');
  assert.equal(calls.length, 1);
  feed.refresh('newest');
  feed.reread('runtime:363:6');
  await calls[1].reply([gameRow(6, 60), gameRow(5, 50)], null);
  assert.equal(calls.length, 3);
  await calls[2].fail({ status: 403 });
  assert.equal(now()[0], 'error');
  feed.refresh('newest');
  assert.equal(calls.length, 3);
  feed.refresh('oldest');
  assert.equal(calls.length, 4);
});

test('a reply after the chat or the account changed is dropped', async () => {
  const { feed, calls, states } = manualFeed();
  feed.refresh('newest');
  feed.stop();
  await calls[0].reply([gameRow(5, 50)], null);
  feed.refresh('newest');
  assert.equal(states.length, 0);
  assert.equal(calls.length, 1);
});

test('failures: a first page can be retried, an older page keeps the list, lost access clears it', async () => {
  const { feed, calls, now } = manualFeed();
  feed.refresh('newest');
  await calls[0].fail(new Error('Network Error'));
  assert.deepEqual(now(), ['error', '', null, false, false]);
  feed.retry();
  assert.deepEqual(now(), ['error', '', null, true, false]);
  await calls[1].reply([gameRow(5, 50)], 'c5');
  feed.loadEarlier();
  await calls[2].fail({ status: 503 });
  assert.deepEqual(now(), ['ready', '5', 'c5', false, true]);
  feed.refresh('newest');
  await calls[3].fail({ status: 503 });
  assert.deepEqual(now(), ['ready', '5', 'c5', false, false]);
  feed.refresh('newest');
  await calls[4].fail({ status: 403 });
  assert.deepEqual(now(), ['error', '', null, false, false]);
});
