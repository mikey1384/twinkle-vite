import assert from 'node:assert/strict';
import test from 'node:test';
import {
  mergePinPage,
  chatPinPreview,
  mergePinHistoryPage,
  pinHistoryReconnectAction,
  reloadPinHistoryWindow,
  type ChatPinHistory,
  type ChatPinSnapshot
} from '../src/helpers/chatPins';

function snapshot(revision: number, ids: number[], all = ids): ChatPinSnapshot {
  return {
    channelId: 20,
    subchannelId: 0,
    topicId: 0,
    revision,
    canManage: true,
    pins: ids.map((id) => ({ id, messageId: id, content: 'hello' }) as any),
    pinnedMessageIds: all,
    total: all.length,
    nextCursor: null
  };
}

test('a delayed pin response cannot resurrect a message unpinned by the other participant', () => {
  const unpinned = snapshot(3, []);
  assert.equal(mergePinPage(unpinned, snapshot(2, [5])), unpinned);
});

test('pages deduplicate pins and honor the latest canonical membership', () => {
  const result = mergePinPage(
    snapshot(3, [5, 4], [5, 4, 3]),
    snapshot(3, [4, 3], [5, 3]),
    true
  );
  assert.deepEqual(
    result.pins.map((pin) => pin.messageId),
    [5, 3]
  );
});

test('a new pin revision replaces previously loaded pages instead of mixing generations', () => {
  const result = mergePinPage(snapshot(3, [5, 4]), snapshot(4, [8]), true);
  assert.deepEqual(
    result.pins.map((pin) => pin.messageId),
    [8]
  );
});

test('attachment-only pins have readable previews and text remains unmodified', () => {
  assert.equal(
    chatPinPreview({ content: '', fileName: 'Plan.pdf' }),
    'Attachment: Plan.pdf'
  );
  assert.equal(chatPinPreview({ content: 'hello\nworld' }), 'hello\nworld');
});

function rows(from: number, to: number) {
  const result = [];
  for (let id = to; id >= from; id--) result.push({ id, content: `m${id}` });
  return result;
}

function detached(overrides: Partial<ChatPinHistory> = {}): ChatPinHistory {
  return {
    jumpKey: 7,
    messageId: 100,
    messages: rows(90, 110),
    hasOlder: true,
    hasNewer: true,
    ...overrides
  };
}

// A fake /chat/pins/context endpoint over a channel holding ids 1..400 minus
// `missing`. Records every request so tests can prove no anchor re-jump.
function fakeServer(missing: number[] = []) {
  const requests: any[] = [];
  const all = rows(1, 400).filter((row) => !missing.includes(row.id));
  return {
    requests,
    loadPage: async (input: { cursor: number; direction: 'older' }) => {
      requests.push(input);
      const older = all.filter((row) => row.id < input.cursor);
      return {
        messages: older.slice(0, 20),
        hasOlder: older.length > 20,
        hasNewer: true
      };
    }
  };
}

test('loading newer pin history that reaches the latest messages exits detached mode', () => {
  const history = detached();
  assert.equal(
    mergePinHistoryPage(
      history,
      { messages: rows(111, 115), hasOlder: false, hasNewer: false },
      'newer'
    ),
    null
  );
});

test('loading newer pin history with more to come stays detached and merges in order', () => {
  const next = mergePinHistoryPage(
    detached(),
    { messages: rows(111, 130), hasOlder: false, hasNewer: true },
    'newer'
  );
  assert.ok(next);
  assert.equal(next.jumpKey, 7);
  assert.equal(next.hasNewer, true);
  assert.equal(next.hasOlder, true);
  assert.equal(next.messages[0].id, 130);
  assert.equal(next.messages[next.messages.length - 1].id, 90);
});

test('older pages never exit detached mode, even with hasNewer false in the page', () => {
  const next = mergePinHistoryPage(
    detached(),
    { messages: rows(70, 89), hasOlder: true, hasNewer: false },
    'older'
  );
  assert.ok(next);
  assert.equal(next.hasNewer, true);
  assert.equal(next.messages.length, 41);
});

test('a socket reconnect returns to live chat when the window already reaches the latest', () => {
  assert.equal(pinHistoryReconnectAction(detached({ hasNewer: false })), 'exit');
  assert.equal(pinHistoryReconnectAction(detached()), 'refresh');
  assert.equal(pinHistoryReconnectAction(null), 'none');
});

test('a socket reconnect refreshes the displayed window in place without re-jumping to the anchor', async () => {
  // The user jumped to pin 100 then scrolled far back through older pages.
  const history = detached({ messages: rows(20, 110) });
  const server = fakeServer([55, 100 - 1]);
  const next = await reloadPinHistoryWindow({
    history,
    loadPage: server.loadPage
  });
  assert.ok(next);
  // Same jumpKey => DisplayedMessages never scrolls back to the old anchor.
  assert.equal(next.jumpKey, history.jumpKey);
  assert.equal(next.messageId, history.messageId);
  assert.equal(next.hasNewer, true);
  // Every request is a cursor page; an anchor-only context read (a re-jump
  // that re-centers on the pin and discards scrolled pages) never happens.
  assert.ok(server.requests.length > 0);
  for (const request of server.requests) {
    assert.equal(request.direction, 'older');
    assert.equal(typeof request.cursor, 'number');
  }
  assert.equal(server.requests[0].cursor, 111);
  // The scrolled-through range is kept; deleted/hidden messages drop out.
  const ids = next.messages.map((message) => message.id);
  assert.equal(ids[0], 110);
  assert.equal(ids[ids.length - 1], 20);
  assert.ok(!ids.includes(55));
  assert.ok(!ids.includes(99));
  assert.equal(ids.length, 91 - 2);
  assert.equal(next.hasOlder, true);
});

test('an in-place refresh reports no older history when the window reaches the start', async () => {
  const history = detached({ messages: rows(1, 30), hasOlder: true });
  const next = await reloadPinHistoryWindow({
    history,
    loadPage: fakeServer().loadPage
  });
  assert.ok(next);
  assert.equal(next.hasOlder, false);
  assert.equal(next.messages.length, 30);
});

test('an in-place refresh drops unverified rows when the page budget is exhausted', async () => {
  const history = detached({ messages: rows(20, 110) });
  const server = fakeServer([105, 30]);
  const next = await reloadPinHistoryWindow({
    history,
    loadPage: server.loadPage,
    maxPages: 1
  });
  assert.ok(next);
  assert.equal(server.requests.length, 1);
  const ids = next.messages.map((message) => message.id);
  assert.ok(!ids.includes(105));
  // 30 was below the re-read range: it was never verified, so it is dropped
  // (a deleted row must not survive) and the reader can page back to it.
  assert.ok(!ids.includes(30));
  assert.equal(ids[ids.length - 1], 90);
  assert.equal(next.hasOlder, true);
});

test('an in-place refresh abandoned by a newer request returns null', async () => {
  const next = await reloadPinHistoryWindow({
    history: detached(),
    loadPage: async () => null
  });
  assert.equal(next, null);
});

test('usePins reconnect handler never re-jumps or bumps jumpKey', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(
    new URL('../src/containers/Chat/Pins/usePins.ts', import.meta.url),
    'utf8'
  );
  const start = source.indexOf('function reconnect()');
  const body = source.slice(start, source.indexOf('function focus()', start));
  assert.ok(start > 0 && body.length > 0);
  assert.doesNotMatch(body.replace(/\/\/.*$/gm, ''), /\bjump\(|jumpKey/);
  assert.match(body, /pinHistoryReconnectAction/);
  // The in-place refresh writes back the window's existing jumpKey.
  const refresh = source.slice(
    source.indexOf('async function refreshHistoryWindow()'),
    source.indexOf('async function readHistoryContext(')
  );
  assert.match(refresh, /jumpKey: latest\.jumpKey/);
  assert.doesNotMatch(refresh, /jumpKey: version/);
});
