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
