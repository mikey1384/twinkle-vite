import assert from 'node:assert/strict';
import test from 'node:test';
import { createRequire } from 'node:module';
import path from 'node:path';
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

const {
  buildGeneralChatTabs,
  buildWorldOrigin,
  worldMessageDestination,
  createGeneralChatFeedStore,
  getMessageWorldOrigin,
  isValidGeneralChatSubchannelId,
  normalizeGeneralChatMessage,
  normalizeGeneralChatMessages,
  WORLD_ORIGIN_BUILD_ID
} = loadModule('src/helpers/generalChatFeed.ts');

const { playerHistoryPage } = loadModule('src/contexts/Chat/playerHistory.ts');

test('earlier Player Chat pages use original identities and only show matching General frames', () => {
  const frame = {
    url: 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/world-chat/12/' + 'a'.repeat(32) + '.jpg',
    width: 320, height: 180
  };
  const room = { world: 'firestar', channelId: 71, isMember: true };
  const general = {
    key: 'general:2:12', kind: 'general', sourceId: '12', timeStamp: 50, userId: 9,
    username: 'Blue', content: 'At the cave', landmarkId: 'firestar.cave-world', frame,
    targetMessage: { content: 'private' }, settings: { unrelated: true }
  };
  const sourceId = '9007199254740997';
  const runtime = { ...general, key: 'runtime:363:' + sourceId, kind: 'runtime', sourceId };
  const messages = [
    general, general, runtime, { ...general, sourceId: '13', key: 'general:2:13' },
    { ...general, key: 'general:99:12' },
    { ...general, userId: 8, sourceId: '14', key: 'general:2:14' },
    { ...general, landmarkId: 'commons.star-arch-plaza', sourceId: '15', key: 'general:2:15' },
    { ...general, landmarkId: 'firestar.unknown', sourceId: '16', key: 'general:2:16' },
    { ...general, landmarkId: '', sourceId: '17', key: 'general:2:17' }
  ];
  const data = { room, messages, before: 'opaque-cursor' };
  const page = playerHistoryPage(data, room.world, room.channelId, new Set([8]));
  assert.equal(page.messages.length, 3);
  assert.deepEqual(page.messages[0].frame, frame);
  assert.equal(page.messages[0].landmarkLabel, 'Cave World');
  assert.equal(page.messages[0].targetMessage, undefined);
  assert.equal(page.messages[0].settings, undefined);
  assert.equal(page.messages[1].sourceId, sourceId);
  assert.equal(page.messages[1].frame, undefined);
  assert.equal(page.messages[2].frame, undefined);
  assert.deepEqual(playerHistoryPage(data, room.world, 71, new Set([8, 9])), {
    messages: [], before: 'opaque-cursor'
  });
  assert.throws(() => playerHistoryPage(data, 'atlas', 71, new Set()));
  assert.throws(() => playerHistoryPage(data, 'firestar', 72, new Set()));
  assert.throws(() => playerHistoryPage(
    { ...data, room: { ...room, isMember: false } }, 'firestar', 71, new Set()
  ));
});

test('Atlas history preserves the registered Visit destination and rejects Firestar and runtime entries', () => {
  const atlas = {
    key: 'general:2:30', kind: 'general', sourceId: '30', timeStamp: 70, userId: 8,
    username: 'Green', content: 'Meet here', landmarkId: 'commons.central-square'
  };
  const page = playerHistoryPage({
    room: { world: 'atlas', channelId: 72, isMember: true }, before: null,
    messages: [
      atlas,
      { ...atlas, sourceId: '31', key: 'general:2:31', landmarkId: 'firestar.main' },
      { ...atlas, kind: 'runtime', key: 'runtime:363:30' }
    ]
  }, 'atlas', 72, new Set());
  assert.equal(page.messages.length, 1);
  assert.equal(worldMessageDestination({ ...page.messages[0], buildId: WORLD_ORIGIN_BUILD_ID }).href,
    '/app/363?world=twinkle&joinLandmark=commons.central-square');
});

test('normalizeGeneralChatMessage handles normal text, replies, attachments, reactions, and worldOrigin', () => {
  const msg = normalizeGeneralChatMessage(
    {
      id: 101,
      channelId: 2,
      subchannelId: 0,
      userId: 42,
      username: 'skylar',
      profilePicUrl: '/avatars/42.png',
      timeStamp: 1700000000,
      content: 'Meet me at the fountain!',
      fileName: 'snapshot.png',
      filePath: 'chat/snapshot.png',
      thumbUrl: '/thumbs/snapshot.png',
      targetMessage: {
        id: 99,
        userId: 7,
        username: 'alex',
        content: 'Where is everyone?'
      },
      reactions: [
        { type: 'heart', userId: 7 },
        { type: 'heart', userId: 8 },
        { type: 'thumbsup', userId: 7 }
      ],
      settings: JSON.stringify({
        worldOrigin: {
          buildId: 363,
          landmarkId: 'central.fountain',
          landmarkLabel: 'Central Fountain'
        }
      })
    },
    {
      myId: 8,
      isAdmin: false,
      blockedIds: new Set<number>(),
      assetOrigin: 'https://cdn.twin-kle.com'
    }
  );

  assert.equal(msg.id, 101);
  assert.equal(msg.scope, 0);
  assert.equal(msg.kind, 'message');
  assert.equal(msg.content, 'Meet me at the fountain!');
  assert.equal(msg.summary, null);
  assert.equal(msg.profilePicUrl, 'https://cdn.twin-kle.com/avatars/42.png');
  assert.equal(msg.isBlockedAuthor, false);
  assert.equal(msg.isNotification, false);
  assert.deepEqual(msg.replyTo, {
    id: 99,
    userId: 7,
    username: 'alex',
    content: 'Where is everyone?'
  });
  assert.deepEqual(msg.attachment, {
    fileName: 'snapshot.png',
    filePath: 'chat/snapshot.png',
    thumbUrl: 'https://cdn.twin-kle.com/thumbs/snapshot.png',
    kind: 'image'
  });
  assert.deepEqual(msg.reactions, [
    { type: 'heart', count: 2, reactedByMe: true },
    { type: 'thumbsup', count: 1, reactedByMe: false }
  ]);
  assert.deepEqual(msg.worldOrigin, {
    buildId: 363,
    landmarkId: 'central.fountain',
    landmarkLabel: 'Central Fountain'
  });
});

test('normalizeGeneralChatMessage formats Wordle solved, tried, JACKPOT, and strict bonus variants', () => {
  // Epic solved in 2/6 -> gold + UNBELIEVABLE
  const epicSolved = normalizeGeneralChatMessage(
    {
      id: 201,
      userId: 12,
      username: 'mina',
      timeStamp: 1700000100,
      wordleResult: {
        isSolved: true,
        isStrict: false,
        numGuesses: 2,
        solution: 'quartz',
        wordLevel: 5,
        xpRewardAmount: 2400
      }
    },
    { myId: 8 }
  );
  assert.equal(epicSolved.kind, 'wordleResult');
  assert.deepEqual(epicSolved.summary, {
    text: 'solved an epic Wordle (QUARTZ) in 2/6 · +2,400 XP',
    tone: 'gold',
    badge: 'UNBELIEVABLE'
  });
  assert.equal(epicSolved.wordle?.bonusLabel, null);

  // Basic tried (!isSolved) -> amber, no badge
  const basicTried = normalizeGeneralChatMessage(
    {
      id: 202,
      userId: 13,
      username: 'leo',
      timeStamp: 1700000200,
      wordleResult: {
        isSolved: false,
        isStrict: false,
        numGuesses: 6,
        solution: 'apple',
        wordLevel: 1,
        xpRewardAmount: 100
      }
    },
    { myId: 8 }
  );
  assert.deepEqual(basicTried.summary, {
    text: 'tried a basic Wordle (APPLE) · +100 XP',
    tone: 'amber'
  });

  // 1-guess JACKPOT (strict under 3 guesses does NOT grant double reward bonus)
  const jackpot = normalizeGeneralChatMessage(
    {
      id: 203,
      userId: 14,
      username: 'kai',
      timeStamp: 1700000300,
      wordleResult: {
        isSolved: true,
        isStrict: true,
        numGuesses: 1,
        solution: 'jazzy',
        wordLevel: 4,
        xpRewardAmount: 5000
      }
    },
    { myId: 8 }
  );
  assert.deepEqual(jackpot.summary, {
    text: 'solved an advanced Wordle (JAZZY) in 1/6 · +5,000 XP',
    tone: 'gold',
    badge: 'JACKPOT'
  });
  assert.equal(jackpot.wordle?.bonusLabel, null);

  // Strict bonus at 3 guesses -> BRILLIANT + 2x strict
  const strict3 = normalizeGeneralChatMessage(
    {
      id: 204,
      userId: 15,
      username: 'noah',
      timeStamp: 1700000400,
      wordleResult: {
        isSolved: true,
        isStrict: true,
        numGuesses: 3,
        solution: 'crane',
        wordLevel: 3,
        xpRewardAmount: 1200
      }
    },
    { myId: 8 }
  );
  assert.deepEqual(strict3.summary, {
    text: 'solved an intermediate Wordle (CRANE) in 3/6 · +1,200 XP · 2× strict',
    tone: 'green',
    badge: 'BRILLIANT'
  });
  assert.equal(strict3.wordle?.bonusLabel, 'double reward bonus');

  // Strict bonus at 5 guesses (no guess reaction) -> 2× STRICT badge
  const strict5 = normalizeGeneralChatMessage(
    {
      id: 205,
      userId: 16,
      username: 'zoe',
      timeStamp: 1700000500,
      wordleResult: {
        isSolved: true,
        isStrict: true,
        numGuesses: 5,
        solution: 'apple',
        wordLevel: 1,
        xpRewardAmount: 600
      }
    },
    { myId: 8 }
  );
  assert.deepEqual(strict5.summary, {
    text: 'solved a basic Wordle (APPLE) in 5/6 · +600 XP · 2× strict',
    tone: 'green',
    badge: '2× STRICT'
  });
});

test('blocked authors are filtered out except system notifications', () => {
  const blockedIds = new Set<number>([55]);
  const rawList = [
    { id: 1, userId: 55, username: 'mutedUser', content: 'Hidden message', isNotification: false },
    { id: 2, userId: 55, username: 'mutedUser', content: 'joined the channel', isNotification: true },
    { id: 3, userId: 77, username: 'friend', content: 'Hello world!', isNotification: false }
  ];

  const singleBlocked = normalizeGeneralChatMessage(rawList[0], {
    myId: 8,
    blockedIds
  });
  assert.equal(singleBlocked.isBlockedAuthor, true);

  const visible = normalizeGeneralChatMessages(rawList, {
    myId: 8,
    blockedIds
  });
  assert.deepEqual(
    visible.map((m: any) => m.id),
    [2, 3]
  );
  assert.equal(visible[0].isNotification, true);
  assert.equal(visible[0].isBlockedAuthor, false);
});

test('buildGeneralChatTabs enforces restricted Announcements canSend for admin vs non-admin and chat ban', () => {
  const subchannelIds = [30, 10];
  const subchannelObj = {
    30: { id: 30, path: 'announcements', label: 'Announcements', isRestricted: true },
    10: { id: 10, path: 'general', label: 'General', isRestricted: false }
  };

  const memberTabs = buildGeneralChatTabs({
    subchannelIds,
    subchannelObj,
    isLoggedIn: true,
    isChatBanned: false,
    isAdmin: false
  });
  assert.deepEqual(memberTabs, [
    { id: 0, key: 'main', label: 'Main', isRestricted: false, canSend: true },
    { id: 10, key: 'general', label: 'General', isRestricted: false, canSend: true },
    {
      id: 30,
      key: 'announcements',
      label: 'Announcements',
      isRestricted: true,
      canSend: false
    }
  ]);

  const adminTabs = buildGeneralChatTabs({
    subchannelIds,
    subchannelObj,
    isLoggedIn: true,
    isChatBanned: false,
    isAdmin: true
  });
  assert.equal(adminTabs[2].canSend, true);

  const bannedAdminTabs = buildGeneralChatTabs({
    subchannelIds,
    subchannelObj,
    isLoggedIn: true,
    isChatBanned: true,
    isAdmin: true
  });
  assert.equal(bannedAdminTabs.every((t: any) => t.canSend === false), true);

  const guestTabs = buildGeneralChatTabs({
    subchannelIds,
    subchannelObj,
    isLoggedIn: false,
    isChatBanned: false,
    isAdmin: false
  });
  assert.equal(guestTabs.every((t: any) => t.canSend === false), true);
});

test('generalChatFeedStore deduplicates metadata updates and validates subchannel ids', () => {
  const store = createGeneralChatFeedStore();
  const events: any[] = [];
  const unsub = store.subscribe((ev: any) => events.push(ev));

  store.setChannelMetadata({
    subchannelIds: [10, 30],
    subchannelObj: {
      10: { id: 10, path: 'general', label: 'General', isRestricted: false },
      30: { id: 30, path: 'announcements', label: 'Announcements', isRestricted: true }
    },
    loaded: true
  });
  // Identical metadata should not emit a duplicate tabs event
  store.setChannelMetadata({
    subchannelIds: [30, 10],
    subchannelObj: {
      10: { id: 10, path: 'general', label: 'General', isRestricted: false },
      30: { id: 30, path: 'announcements', label: 'Announcements', isRestricted: true }
    },
    loaded: true
  });

  assert.equal(events.length, 1);
  assert.equal(events[0].type, 'tabs');

  const meta = store.getChannelMetadata();
  assert.equal(isValidGeneralChatSubchannelId(0, meta), true);
  assert.equal(isValidGeneralChatSubchannelId(10, meta), true);
  assert.equal(isValidGeneralChatSubchannelId(30, meta), true);
  assert.equal(isValidGeneralChatSubchannelId(999, meta), false);

  unsub();
  store.resetForTest();
});

test('buildWorldOrigin and getMessageWorldOrigin sanitize landmark fields safely', () => {
  const origin = buildWorldOrigin({
    landmarkId: 'market.plaza_1',
    landmarkLabel: '  Market\nPlaza\tSquare  '
  });
  assert.deepEqual(origin, {
    buildId: WORLD_ORIGIN_BUILD_ID,
    landmarkId: 'market.plaza_1',
    landmarkLabel: 'Market Plaza Square'
  });

  const unsafeOrigin = buildWorldOrigin({
    landmarkId: '../evil/path?x=1',
    landmarkLabel: ''
  });
  assert.deepEqual(unsafeOrigin, { buildId: WORLD_ORIGIN_BUILD_ID });

  assert.deepEqual(
    getMessageWorldOrigin({ worldOrigin: { buildId: 363, landmarkId: 'hub-1' } }),
    { buildId: 363, landmarkId: 'hub-1' }
  );
  assert.equal(getMessageWorldOrigin({ worldOrigin: { buildId: 0 } }), null);
});

const { getWorldFrame, receiveWorldFrame } = loadModule(
  'src/contexts/Chat/worldFrame.ts'
);

test('a world frame arriving before text or temp-ID confirmation matches only its own General Chat message', () => {
  const frame = {
    url: 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/world-chat/42/0123456789abcdef0123456789abcdef.jpg',
    width: 640,
    height: 360
  };
  const update = { frame, channelId: 2, subchannelId: 4, messageId: 42 };
  const original = {};
  assert.equal(receiveWorldFrame(original, { ...update, channelId: 99 }), original);
  assert.equal(receiveWorldFrame(original, { ...update, messageId: 43 }), original);
  const state = receiveWorldFrame(original, update);
  assert.equal(receiveWorldFrame(state, update), state);
  const settings = { worldOrigin: { buildId: 363 } };
  assert.equal(getWorldFrame(settings, 42, 0, state.worldFrames[42]), null);
  assert.deepEqual(getWorldFrame(settings, 42, 4, state.worldFrames[42]), frame);
  const loaded = JSON.stringify({ worldOrigin: { ...settings.worldOrigin, frame } });
  assert.deepEqual(getWorldFrame(loaded, 42, 4), frame);
  assert.equal(getWorldFrame(loaded, 43, 4), null);
  for (const invalid of [
    { width: 641 },
    { height: 0 },
    { url: frame.url.replace('.net/', '.net.example.org/') },
    { url: frame.url + '?other=1' }
  ]) {
    assert.equal(
      receiveWorldFrame(original, { ...update, frame: { ...frame, ...invalid } }),
      original
    );
  }
});

test('Visit uses the message room across Firestar and Atlas, including older messages', () => {
  const { parseBuildRuntimeDeepLinkSearch } = loadModule(
    'src/containers/Build/Runtime/helpers/deepLinkQuery.ts'
  );
  function destination(landmarkId?: string, landmarkLabel?: string) {
    const worldOrigin = buildWorldOrigin({ buildId: 363, landmarkId, landmarkLabel });
    const visit = worldMessageDestination(getMessageWorldOrigin({ worldOrigin }));
    const url = new URL(visit.href, 'https://example.test');
    assert.equal(url.pathname, '/app/363');
    return { ...visit, target: parseBuildRuntimeDeepLinkSearch(url.search).target };
  }
  const main = destination('firestar.main', "Firestar's World");
  assert.equal(main.title, "Visit Firestar's World");
  assert.deepEqual(main.target, { world: 'firestar', worldKey: 'main' });
  const cave = destination('firestar.cave-world', 'Cave World');
  assert.equal(cave.title, "Visit Cave World in Firestar's World");
  assert.deepEqual(cave.target, { world: 'firestar', worldKey: 'cave-world' });
  assert.deepEqual(destination('commons.home', 'Home').target, {
    world: 'twinkle', joinLandmark: 'commons.home'
  });
  assert.deepEqual(destination().target, {
    world: 'twinkle', joinLandmark: 'commons.star-arch-plaza'
  });
});

test('shared API frame contract and player scope reject mismatched or private overlays', () => {
  const { readFrame } = loadModule('src/contexts/Chat/worldFrame.ts');
  const fixture = createRequire(import.meta.url)('./fixtures/worldFrame.json');
  const { messageId, url } = fixture;
  const frame = { url, width: 640, height: 360 };
  for (const value of fixture.invalid) {
    assert.equal(readFrame({ ...frame, url: value }, messageId), null);
  }
  for (const [width, height, allowed] of fixture.dimensions) {
    assert.equal(Boolean(readFrame({ url, width, height }, messageId)), allowed);
  }
  for (const [playerWorld, landmarkId] of [
    ['atlas', 'twinkle-keep'], ['firestar', 'firestar.main']
  ]) {
    const settings = { worldOrigin: { buildId: WORLD_ORIGIN_BUILD_ID, landmarkId } };
    const update = { channelId: 71, messageId, playerWorld, landmarkId, frame };
    const state = receiveWorldFrame({}, update);
    const entry = state.worldFrames[messageId];
    assert.deepEqual(getWorldFrame(settings, messageId, 0, entry, 71, playerWorld), frame);
    for (const [id, sub, channel, world] of [
      [43, 0, 71, playerWorld], [42, 1, 71, playerWorld], [42, 0, 72, playerWorld],
      [42, 0, 71, undefined], [42, 0, 2, undefined]
    ]) {
      assert.equal(getWorldFrame(settings, id, sub, entry, channel, world), null);
    }
    const changed = { ...entry, landmarkId: landmarkId + 'x' };
    assert.equal(getWorldFrame(settings, messageId, 0, changed, 71, playerWorld), null);
    const loaded = { worldOrigin: { ...settings.worldOrigin, frame } };
    assert.deepEqual(getWorldFrame(loaded, messageId, 0, undefined, 71, playerWorld), frame);
    assert.equal(getWorldFrame(loaded, messageId, 0, undefined, 71), null);
  }
});

test('game sends require the current viewer and a canonical receipt to arm an image', async () => {
  const { requestPlayerRoom, matchesFrameReceipt } = loadModule(
    'src/containers/Build/PreviewPanel/helpers/playerChat.ts'
  );
  const pending = new Map();
  const relays: any[] = [];
  const calls: any[] = [];
  let active = true;
  const options = {
    type: 'world:player-chat:send',
    viewer: 17, nonce: 'one', pending,
    socket: { emit: (...args: any[]) => relays.push(args) },
    actions: {
      requestPlayerChat: async (input: any) => {
        calls.push(input);
        return {
          channelId: 71, messageId: calls.length,
          landmarkId: input.body.worldOrigin?.landmarkId, timeStamp: 812
        };
      }
    },
    active: () => active,
    getToken: async () => 'scope'
  };
  const payload = {
    world: 'firestar', clientMessageId: 'run_123456789', content: 'hello',
    landmarkId: 'firestar.main', withFrame: true, channelId: 2
  };
  const sent = await requestPlayerRoom({ ...options, payload });
  assert.equal(sent.messageId, 1);
  assert.equal(calls[0].body.channelId, undefined);
  assert.equal(relays[0][1].message.channelId, 71);
  const receipt = pending.get(1);
  const saved = {
    channelId: 71, subchannelId: 0, playerWorld: 'firestar', messageId: 1,
    landmarkId: 'firestar.main', frame: {}
  };
  assert.equal(matchesFrameReceipt(receipt, saved, 1), true);
  for (const override of [
    { playerWorld: 'atlas' }, { channelId: 2 }, { subchannelId: 1 },
    { messageId: 2 }, { landmarkId: 'firestar.cave-world' }
  ]) assert.equal(matchesFrameReceipt(receipt, { ...saved, ...override }, 1), false);
  await requestPlayerRoom({ ...options, payload: { ...payload, landmarkId: undefined } });
  assert.equal(pending.has(2), false);
  await assert.rejects(requestPlayerRoom({ ...options, payload: { ...payload, world: 'classic' } }));
  await assert.rejects(requestPlayerRoom({
    ...options, payload, getToken: async () => { active = false; return 'old'; }
  }));
  assert.equal(calls.length, 2);
});

test('a line typed in the game arms a picture only for the one message the server names', () => {
  const { rememberGameMessage, matchesFrameReceipt } = loadModule(
    'src/containers/Build/PreviewPanel/helpers/playerChat.ts'
  );
  const armed = (saved: any, viewer = 17) => {
    const pending = new Map();
    rememberGameMessage(pending, saved, { viewer, nonce: 'one' });
    return pending;
  };
  const playerMessage = { messageId: 900, channelId: 71, landmarkId: 'firestar.cliff-world' };
  const receipt = armed({ created: true, playerMessage }).get(900);
  assert.equal(receipt.skipRepeats, true);
  assert.equal(matchesFrameReceipt(receipt, {
    channelId: 71, subchannelId: 0, playerWorld: 'firestar', messageId: 900,
    landmarkId: 'firestar.cliff-world', frame: {}
  }, 900), true);
  for (const saved of [undefined, null, {}, { created: true }, { created: false, playerMessage },
    { created: true, playerMessage: { ...playerMessage, channelId: 2 } },
    { created: true, playerMessage: { ...playerMessage, landmarkId: 'ship' } },
    { created: true, playerMessage: { ...playerMessage, messageId: '900' } }
  ]) assert.equal(armed(saved).size, 0);
  assert.equal(armed({ created: true, playerMessage }, 0).size, 0);
});

test('Player Chat reads original messages only for the authorized room, without relaying or arming frames', async () => {
  const { requestPlayerRoom } = loadModule(
    'src/containers/Build/PreviewPanel/helpers/playerChat.ts'
  );
  for (const world of ['firestar', 'atlas']) {
    const calls: any[] = [];
    const frame = {
      url: 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/world-chat/29/' + 'b'.repeat(32) + '.jpg',
      width: 640, height: 360
    };
    const original = {
      key: 'general:2:29', kind: 'general', sourceId: '29', userId: 42,
      username: 'Sky', content: 'original', timeStamp: 700,
      landmarkId: world === 'firestar' ? 'firestar.main' : 'ship',
      settings: { private: true }, replyTo: { content: 'unavailable' }, frame
    };
    const room = { isMember: true, channelId: 83, world };
    const source: any = {
      room, before: 'more_A2', messages: [
        original,
        { ...original, sourceId: '30', key: 'general:2:30', userId: 43 },
        { ...original, sourceId: '31', key: 'general:2:31', landmarkId: world === 'atlas' ? 'firestar.main' : 'ship' },
        { ...original, key: 'runtime:363:9007199254740993', kind: 'runtime', sourceId: '9007199254740993' }
      ]
    };
    const pending = new Map();
    const options = {
      type: 'world:player-chat:list', viewer: 17, nonce: 'test', pending,
      active: () => true, getBlocked: () => new Set([43]),
      getToken: async (scope: string) => {
        assert.equal(scope, 'chat:read');
        return 'read-scope';
      },
      actions: {
        requestPlayerChat: async (input: any) => { calls.push(input); return source; }
      }
    };
    const payload = { world, history: true, beforeId: 123, channelId: 1 };
    const page = await requestPlayerRoom({ ...options, payload });
    assert.deepEqual(calls[0].body, { history: true });
    assert.equal(page.history, true);
    assert.equal(page.messages.length, world === 'atlas' ? 1 : 2);
    const first = page.messages[0];
    assert.equal(first.content, original.content);
    assert.deepEqual(first.frame, frame);
    for (const field of ['sourceId', 'id', 'key', 'settings', 'replyTo'])
      assert.equal(field in first, false);
    if (world === 'firestar') assert.equal(page.messages[1].frame, undefined);
    const next = { ...payload, before: page.before };
    source.messages = [];
    const empty = await requestPlayerRoom({ ...options, payload: next });
    assert.deepEqual(calls[1].body, { history: true, before: 'more_A2' });
    assert.equal(empty.before, source.before);
    assert.deepEqual(empty.messages, []);
    assert.equal(pending.size, 0);
    for (const before of [123, 'invalid!', 'x'.repeat(121)]) {
      await assert.rejects(requestPlayerRoom({ ...options, payload: { ...payload, before } }));
    }
    assert.equal(calls.length, 2);
    for (const override of [{ isMember: false }, { world: 'classic' }, { channelId: 2 }]) {
      source.room = { ...room, ...override };
      await assert.rejects(requestPlayerRoom({ ...options, payload }));
    }
  }
});
