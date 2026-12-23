import assert from 'node:assert/strict';
import fs from 'node:fs';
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

const {
  isPlayerHistoryAccessError,
  loadPlayerHistorySlice,
  mergeHeadPlayerHistoryRefresh,
  mergePlayerHistoryPages,
  playerHistoryPage,
  reloadPlayerHistoryCursors,
  shouldRevealFocus,
  toChronologicalHistory
} = loadModule('src/contexts/Chat/playerHistory.ts');

const {
  buildPlayerPlayHref,
  collectAtlasRegionOptions,
  countCanonicalPlayerRowOnline,
  filterUnjoinedPlayerRooms,
  FIRESTAR_REGION_OPTIONS,
  firestarRegionKeyFromLandmark,
  formatPlayerRoomName,
  getActivePlayerWorld,
  getPlayerChannelInfo,
  isPlayerRoomJoined,
  isSameGamePlace,
  matchesPlayerRegionFilter,
  newestGameMessages,
  PLAYER_WORLD_LABELS,
  playerRegionLabel,
  sanitizePlayerThumbUrl
} = loadModule('src/contexts/Chat/playerRooms.ts');

const { PLAYER_CHAT_TOKENS } = loadModule(
  'src/containers/Chat/PlayerChannel/tokens.ts'
);

const validFrameUrl = (id: number) =>
  `https://d3jvoamd2k4p0s.cloudfront.net/thumbs/world-chat/${id}/${'a'.repeat(32)}.jpg`;

function makeRawHistoryMessage({
  id,
  kind = 'general',
  userId = 9,
  username = 'Nova',
  content = `msg-${id}`,
  timeStamp = 1000 + id,
  landmarkId = 'firestar.main',
  profilePicUrl,
  frame
}: {
  id: number | string;
  kind?: 'general' | 'runtime';
  userId?: number;
  username?: string;
  content?: string;
  timeStamp?: number;
  landmarkId?: string;
  profilePicUrl?: string;
  frame?: { url: string; width: number; height: number };
}) {
  const sourceId = String(id);
  const namespace = kind === 'general' ? 2 : 363;
  return {
    key: `${kind}:${namespace}:${sourceId}`,
    kind,
    sourceId,
    userId,
    username,
    ...(profilePicUrl ? { profilePicUrl } : {}),
    content,
    timeStamp,
    landmarkId,
    ...(frame ? { frame } : {})
  };
}

test('formatPlayerRoomName strips redundant Player Chat suffixes concisely and getActivePlayerWorld is strictly server-bound', () => {
  assert.equal(
    formatPlayerRoomName('firestar', "Firestar's World · Player Chat"),
    "Firestar's World"
  );
  assert.equal(
    formatPlayerRoomName('atlas', 'Twinkle World 3D · Player Chat'),
    'Twinkle World 3D'
  );
  assert.equal(
    formatPlayerRoomName('firestar', ''),
    PLAYER_WORLD_LABELS.firestar
  );
  assert.equal(formatPlayerRoomName('atlas', null), PLAYER_WORLD_LABELS.atlas);
  assert.equal(
    formatPlayerRoomName(undefined, "Firestar's World · Player Chat"),
    "Firestar's World · Player Chat"
  );

  // Detection relies strictly on server-bound playerWorld / playerChannel.worldKey, never channelName.
  assert.equal(
    getActivePlayerWorld(
      {
        id: 71,
        channelName: "Firestar's World",
        isPublic: true,
        twoPeople: false,
        playerWorld: 'firestar'
      },
      71
    ),
    'firestar'
  );
  assert.equal(
    getActivePlayerWorld(
      {
        id: 71,
        channelName: "Firestar's World · Player Chat",
        isPublic: true,
        twoPeople: false
      },
      71
    ),
    null
  );
  // General chat, DMs, private rooms, and mismatched selectedChannelId are never treated as Player Chat.
  assert.equal(
    getActivePlayerWorld(
      { id: 2, isPublic: true, twoPeople: false, playerWorld: 'firestar' },
      2
    ),
    null
  );
  assert.equal(
    getActivePlayerWorld(
      { id: 71, isPublic: true, twoPeople: true, playerWorld: 'firestar' },
      71
    ),
    null
  );
  assert.equal(
    getActivePlayerWorld(
      { id: 71, isPublic: false, twoPeople: false, playerWorld: 'firestar' },
      71
    ),
    null
  );
  assert.equal(
    getActivePlayerWorld(
      { id: 71, isPublic: true, twoPeople: false, playerWorld: 'firestar' },
      72
    ),
    null
  );
});

test('getPlayerChannelInfo and region helpers power PlayerWorldStrip region filtering and Play URLs', () => {
  const firestarInfo = getPlayerChannelInfo(
    {
      id: 71,
      channelName: "Firestar's World · Player Chat",
      isPublic: true,
      twoPeople: false,
      playerWorld: 'firestar',
      playerChannel: {
        buildId: 363,
        buildTitle: 'Twinkle Explorers',
        buildThumbnailUrl: 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/363.jpg',
        worldKey: 'firestar',
        displayName: "Firestar's World",
        playUrl: '/app/363?world=firestar',
        capabilities: {
          regionFilter: true,
          landMarket: true,
          summonTrade: true
        }
      }
    },
    71
  );
  assert.deepEqual(firestarInfo, {
    buildId: 363,
    buildTitle: 'Twinkle Explorers',
    buildThumbnailUrl: 'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/363.jpg',
    worldKey: 'firestar',
    displayName: "Firestar's World",
    playUrl: '/app/363?world=firestar',
    capabilities: {
      regionFilter: true,
      landMarket: true,
      summonTrade: true
    }
  });

  // Fallback for older API payloads carrying only playerWorld.
  const atlasFallback = getPlayerChannelInfo(
    {
      id: 72,
      channelName: 'Twinkle World 3D · Player Chat',
      isPublic: true,
      twoPeople: false,
      playerWorld: 'atlas'
    },
    72
  );
  assert.equal(atlasFallback.displayName, 'Twinkle World 3D');
  assert.equal(atlasFallback.playUrl, '/app/363?world=twinkle');
  assert.deepEqual(atlasFallback.capabilities, {
    regionFilter: true,
    landMarket: false,
    summonTrade: false
  });

  // Region filtering & Play CTA href generation.
  assert.equal(FIRESTAR_REGION_OPTIONS.length, 12);
  assert.equal(firestarRegionKeyFromLandmark('firestar.cave-world'), 'cave-world');
  assert.equal(firestarRegionKeyFromLandmark(''), 'main');
  assert.equal(
    buildPlayerPlayHref('firestar', '/app/363?world=firestar', ''),
    '/app/363?world=firestar'
  );
  assert.equal(
    buildPlayerPlayHref(
      'firestar',
      '/app/363?world=firestar',
      'firestar.tnt-world'
    ),
    '/app/363?world=firestar&worldKey=tnt-world'
  );
  assert.equal(
    buildPlayerPlayHref(
      'atlas',
      '/app/363?world=twinkle',
      'commons.central-square'
    ),
    '/app/363?world=twinkle&joinLandmark=commons.central-square'
  );
  assert.equal(matchesPlayerRegionFilter('firestar.cave-world', ''), true);
  assert.equal(
    matchesPlayerRegionFilter('firestar.cave-world', 'firestar.cave-world'),
    true
  );
  assert.equal(
    matchesPlayerRegionFilter('firestar.main', 'firestar.cave-world'),
    false
  );
  assert.equal(
    playerRegionLabel('firestar', 'firestar.snow-mountain'),
    'Snow Mountain'
  );
  assert.deepEqual(
    collectAtlasRegionOptions([
      { landmarkId: 'commons.central-square' },
      { landmarkId: 'commons.star-arch-plaza', landmarkLabel: 'Star Arch Plaza' },
      { landmarkId: 'firestar.main', landmarkLabel: "Firestar's World" }
    ]),
    [
      { id: 'commons.central-square', label: 'Central Square' },
      { id: 'commons.star-arch-plaza', label: 'Star Arch Plaza' }
    ]
  );
});

test('filterUnjoinedPlayerRooms live-syncs joined/left status against ChatContext and eliminates sidebar duplication', () => {
  const serverRooms = [
    {
      world: 'firestar' as const,
      channelId: 71,
      pathId: 10071,
      name: "Firestar's World · Player Chat",
      isMember: false
    },
    {
      world: 'atlas' as const,
      channelId: 72,
      pathId: 10072,
      name: 'Twinkle World 3D · Player Chat',
      isMember: false
    }
  ];

  // Neither joined -> both shown with concise names.
  const initial = filterUnjoinedPlayerRooms({
    rooms: serverRooms,
    userId: 5,
    homeChannelIds: [2],
    favoriteChannelIds: [],
    channelsObj: {}
  });
  assert.deepEqual(
    initial.map((r: any) => [r.world, r.name]),
    [
      ['firestar', "Firestar's World"],
      ['atlas', 'Twinkle World 3D']
    ]
  );

  // User joins Firestar -> homeChannelIds immediately hides Firestar even before loadPlayerRooms re-resolves.
  const afterJoinFirestar = filterUnjoinedPlayerRooms({
    rooms: serverRooms,
    userId: 5,
    homeChannelIds: [71, 2],
    favoriteChannelIds: [],
    channelsObj: { 71: { id: 71, loaded: true, allMemberIds: [5] } }
  });
  assert.deepEqual(
    afterJoinFirestar.map((r: any) => r.world),
    ['atlas']
  );

  // User joins both -> empty list (PlayerRooms renders null, zero duplication).
  const afterJoinBoth = filterUnjoinedPlayerRooms({
    rooms: serverRooms,
    userId: 5,
    homeChannelIds: [72, 71, 2],
    favoriteChannelIds: [],
    channelsObj: {
      71: { id: 71, loaded: true, allMemberIds: [5] },
      72: { id: 72, loaded: true, allMemberIds: [5] }
    }
  });
  assert.deepEqual(afterJoinBoth, []);

  // User leaves Firestar (LEAVE_CHANNEL removes from homeChannelIds, sets loaded: false & strips userId).
  const serverStillSaysMember = serverRooms.map((r) => ({ ...r, isMember: true }));
  const afterLeaveFirestar = filterUnjoinedPlayerRooms({
    rooms: serverStillSaysMember,
    userId: 5,
    homeChannelIds: [72, 2],
    favoriteChannelIds: [],
    channelsObj: {
      71: { id: 71, loaded: false, allMemberIds: [9] },
      72: { id: 72, loaded: true, allMemberIds: [5, 9] }
    }
  });
  assert.deepEqual(
    afterLeaveFirestar.map((r: any) => [r.world, r.name]),
    [['firestar', "Firestar's World"]]
  );

  // Already-joined room paged off homeChannelIds stays hidden via server room.isMember.
  assert.equal(
    isPlayerRoomJoined({
      room: { ...serverRooms[0], isMember: true },
      userId: 5,
      homeChannelIds: [2],
      favoriteChannelIds: [],
      channelsObj: {}
    }),
    true
  );
});

test('inline Player Chat history skips empty pages, orders chronologically, honors edits/deletions/blocks, and classifies 403/404 access revocation', async () => {
  const room = { world: 'firestar' as const, channelId: 71, isMember: true };
  const frame20 = { url: validFrameUrl(20), width: 320, height: 180 };

  const pagesByCursor = new Map<string | undefined, any>([
    [
      undefined,
      {
        room,
        messages: [makeRawHistoryMessage({ id: 30, userId: 8, username: 'Blocked' })],
        before: 'c1'
      }
    ],
    [
      'c1',
      {
        room,
        messages: [
          makeRawHistoryMessage({
            id: 20,
            kind: 'general',
            userId: 9,
            username: 'Nova',
            profilePicUrl: '/avatars/9.jpg',
            content: 'Original message',
            timeStamp: 2000,
            frame: frame20
          }),
          makeRawHistoryMessage({
            id: 19,
            kind: 'runtime',
            userId: 10,
            username: 'Kai',
            content: 'Earlier runtime message',
            timeStamp: 1900
          })
        ],
        before: 'c2'
      }
    ],
    [
      'c2',
      {
        room,
        messages: [
          makeRawHistoryMessage({
            id: 10,
            kind: 'general',
            userId: 9,
            username: 'Nova',
            content: 'Oldest message',
            timeStamp: 1000
          })
        ],
        before: null
      }
    ]
  ]);

  const loadPage = async (before?: string) => pagesByCursor.get(before);

  const firstSlice = await loadPlayerHistorySlice({
    loadPage,
    world: 'firestar',
    channelId: 71,
    blocked: new Set([8])
  });
  assert.deepEqual(
    firstSlice.messages.map((m: any) => [
      m.sourceId,
      m.profilePicUrl,
      Boolean(m.frame)
    ]),
    [
      ['20', '/avatars/9.jpg', true],
      ['19', undefined, false]
    ]
  );
  assert.equal(firstSlice.nextCursor, 'c2');
  assert.equal(firstSlice.cursorsUsed.length, 2);

  const secondSlice = await loadPlayerHistorySlice({
    loadPage,
    startCursor: firstSlice.nextCursor!,
    world: 'firestar',
    channelId: 71,
    blocked: new Set([8])
  });
  assert.equal(secondSlice.nextCursor, null);
  const merged = mergePlayerHistoryPages(
    [firstSlice.messages, secondSlice.messages],
    new Set([8])
  );
  assert.deepEqual(
    toChronologicalHistory(merged).map((m: any) => m.sourceId),
    ['10', '19', '20']
  );

  // Live edit + hidden attachment + deletion on reload are honored canonically.
  pagesByCursor.set('c1', {
    room,
    messages: [
      makeRawHistoryMessage({
        id: 20,
        kind: 'general',
        userId: 9,
        username: 'Nova',
        profilePicUrl: '/avatars/9.jpg',
        content: 'Edited text',
        timeStamp: 2000
      })
    ],
    before: 'c2'
  });
  const reloaded = await reloadPlayerHistoryCursors({
    loadPage,
    pageCount: 3,
    world: 'firestar',
    channelId: 71,
    blocked: new Set([8])
  });
  assert.deepEqual(
    toChronologicalHistory(reloaded.messages).map((m: any) => [
      m.sourceId,
      m.content,
      Boolean(m.frame)
    ]),
    [
      ['10', 'Oldest message', false],
      ['20', 'Edited text', false]
    ]
  );

  // Gate 2 P1-2: 403/404 and 'Chat unavailable' clear stale messages; transient 503/network do not.
  assert.equal(isPlayerHistoryAccessError({ status: 403 }), true);
  assert.equal(isPlayerHistoryAccessError({ status: 404 }), true);
  assert.equal(isPlayerHistoryAccessError({ response: { status: 403 } }), true);
  assert.equal(isPlayerHistoryAccessError({ response: { status: 404 } }), true);
  assert.equal(isPlayerHistoryAccessError(new Error('Chat unavailable')), true);
  assert.equal(isPlayerHistoryAccessError({ status: 503 }), false);
  assert.equal(isPlayerHistoryAccessError({ response: { status: 500 } }), false);
  assert.equal(isPlayerHistoryAccessError(new Error('Network Error')), false);

  // Duplicate cursor cannot infinite-loop.
  let loops = 0;
  const stuck = await loadPlayerHistorySlice({
    loadPage: async () => {
      loops++;
      return { room, messages: [], before: 'same-cursor' };
    },
    world: 'firestar',
    channelId: 71,
    blocked: new Set()
  });
  assert.equal(loops, 2);
  assert.equal(stuck.nextCursor, null);

  // Direct playerHistoryPage preserves profilePicUrl when present and drops blank values.
  const validated = playerHistoryPage(
    {
      room,
      before: null,
      messages: [
        makeRawHistoryMessage({ id: 50, profilePicUrl: '  /avatars/50.png  ' }),
        makeRawHistoryMessage({ id: 51, profilePicUrl: '   ' })
      ]
    },
    'firestar',
    71,
    new Set()
  );
  assert.equal(validated.messages[0].profilePicUrl, '/avatars/50.png');
  assert.equal(validated.messages[1].profilePicUrl, undefined);
});

test('Gate 2 P1: headOnly background refresh handles skipped/empty page 0 and shifted page boundaries without dropping rows', async () => {
  const room = { world: 'firestar' as const, channelId: 71, isMember: true };
  const blocked = new Set([8]);

  // (a) Skipped/empty page 0 (all blocked) + page 1 (20, 19) + older loaded page 2 (10)
  const pages = new Map<string | undefined, any>([
    [
      undefined,
      {
        room,
        messages: [makeRawHistoryMessage({ id: 30, userId: 8, username: 'Blocked' })],
        before: 'c1'
      }
    ],
    [
      'c1',
      {
        room,
        messages: [
          makeRawHistoryMessage({ id: 20, content: 'v1', timeStamp: 2000 }),
          makeRawHistoryMessage({ id: 19, content: 'keep-or-delete', timeStamp: 1900 })
        ],
        before: 'c2'
      }
    ],
    [
      'c2',
      {
        room,
        messages: [makeRawHistoryMessage({ id: 10, content: 'older', timeStamp: 1000 })],
        before: null
      }
    ]
  ]);
  const loadPage = async (before?: string) => pages.get(before);

  const initialSlice = await loadPlayerHistorySlice({
    loadPage,
    world: 'firestar',
    channelId: 71,
    blocked
  });
  const initialSlicePages = initialSlice.cursorsUsed.length;
  assert.equal(initialSlicePages, 2);
  let headKeys = new Set<string>(initialSlice.messages.map((m: any) => m.key));
  let headNextCursor: string | null = initialSlice.nextCursor;

  const olderSlice = await loadPlayerHistorySlice({
    loadPage,
    startCursor: initialSlice.nextCursor!,
    world: 'firestar',
    channelId: 71,
    blocked
  });
  let allMessages = mergePlayerHistoryPages(
    [initialSlice.messages, olderSlice.messages],
    blocked
  );
  assert.deepEqual(
    allMessages.map((m: any) => m.sourceId),
    ['20', '19', '10']
  );

  // Simulate edit of 20 and deletion of 19 on page 1 while cursor boundary c2 is unchanged.
  pages.set('c1', {
    room,
    messages: [makeRawHistoryMessage({ id: 20, content: 'v2-edited', timeStamp: 2000 })],
    before: 'c2'
  });
  const headReloadSameBoundary = await reloadPlayerHistoryCursors({
    loadPage,
    pageCount: initialSlicePages,
    world: 'firestar',
    channelId: 71,
    blocked
  });
  const mergedSame = mergeHeadPlayerHistoryRefresh({
    prevMessages: allMessages,
    prevHeadKeys: headKeys,
    prevHeadNextCursor: headNextCursor,
    headMessages: headReloadSameBoundary.messages,
    headNextCursor: headReloadSameBoundary.nextCursor,
    blocked
  });
  allMessages = mergedSame.messages;
  headKeys = mergedSame.nextHeadKeys;
  headNextCursor = mergedSame.nextHeadNextCursor;
  // Deleted 19 is gone, edited 20 updated, older 10 preserved!
  assert.deepEqual(
    allMessages.map((m: any) => [m.sourceId, m.content]),
    [
      ['20', 'v2-edited'],
      ['10', 'older']
    ]
  );

  // (b) New row 25 arrives at head, shifting boundary cursor from c2 -> c1b so 20 falls past head!
  pages.set('c1', {
    room,
    messages: [makeRawHistoryMessage({ id: 25, content: 'brand-new', timeStamp: 2500 })],
    before: 'c1b'
  });
  const headReloadShifted = await reloadPlayerHistoryCursors({
    loadPage,
    pageCount: initialSlicePages,
    world: 'firestar',
    channelId: 71,
    blocked
  });
  const mergedShifted = mergeHeadPlayerHistoryRefresh({
    prevMessages: allMessages,
    prevHeadKeys: headKeys,
    prevHeadNextCursor: headNextCursor,
    headMessages: headReloadShifted.messages,
    headNextCursor: headReloadShifted.nextCursor,
    blocked
  });
  // Shifted boundary row 20 is NOT dropped, new 25 is prepended, older 10 preserved!
  assert.deepEqual(
    mergedShifted.messages.map((m: any) => [m.sourceId, m.content]),
    [
      ['25', 'brand-new'],
      ['20', 'v2-edited'],
      ['10', 'older']
    ]
  );
  assert.equal(mergedShifted.nextHeadNextCursor, 'c1b');
});

test('Gate 2 P2 & Gate 1 P1/P2: thumbnail URL validation, CSS quoting, onOpenMenu, coarse specificity, and focus/font polish', () => {
  assert.equal(sanitizePlayerThumbUrl('javascript:alert(1)'), null);
  assert.equal(sanitizePlayerThumbUrl('http://example.com/a.png'), null);
  assert.equal(sanitizePlayerThumbUrl('https://example.com/a"b.png'), null);
  assert.equal(sanitizePlayerThumbUrl('https://example.com/a)b.png'), null);
  assert.equal(sanitizePlayerThumbUrl('https://example.com/a b.png'), null);
  assert.equal(
    sanitizePlayerThumbUrl('https://d3jvoamd2k4p0s.cloudfront.net/thumbs/ok.png'),
    'https://d3jvoamd2k4p0s.cloudfront.net/thumbs/ok.png'
  );
  const unsafeInfo = getPlayerChannelInfo(
    {
      id: 71,
      isPublic: true,
      twoPeople: false,
      playerWorld: 'firestar',
      playerChannel: {
        buildId: 363,
        buildTitle: 'Worlds',
        buildThumbnailUrl: 'https://evil.test/x") ; background:red',
        worldKey: 'firestar',
        displayName: "Firestar's World",
        playUrl: '/app/363?world=firestar',
        capabilities: { regionFilter: true, landMarket: true, summonTrade: true }
      }
    },
    71
  );
  assert.equal(unsafeInfo.buildThumbnailUrl, null);

  const root = path.resolve(import.meta.dirname, '..');
  const worldOriginBanner = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Message/MessageBody/WorldOriginBanner.tsx'
    ),
    'utf8'
  );
  const channelDetails = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/RightMenu/ChatInfo/ChannelDetails.tsx'
    ),
    'utf8'
  );
  const playerWorldStrip = fs.readFileSync(
    path.join(root, 'src/containers/Chat/PlayerChannel/PlayerWorldStrip.tsx'),
    'utf8'
  );
  const channelHeader = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Body/MessagesContainer/ChannelHeader/index.tsx'
    ),
    'utf8'
  );
  const timeline = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Body/MessagesContainer/PlayerHistoryTimeline.tsx'
    ),
    'utf8'
  );

  // The place line's targets end with the line, so they never cover the
  // sender's name above or a reply or a file below.
  assert.match(worldOriginBanner, /&::after \{\s*content: '';\s*position: absolute;\s*inset: 0 -3px;\s*\}/);
  // Gate 2 P2: ChannelDetails safely quotes url("...").
  assert.ok(channelDetails.includes('url("${cssThumbUrl}")'));
  // Gate 2 P2: PlayerWorldStrip onOpenMenu refreshes desktop notification status.
  assert.ok(playerWorldStrip.includes('onOpenMenu?: () => void'));
  assert.ok(channelHeader.includes('onOpenMenu={() => handleMenuButtonClick(true)}'));
  // Gate 1 P2: Single crisp search focus ring and mobile font-size floors.
  assert.ok(playerWorldStrip.includes('box-shadow: 0 0 0 1px ${Color.logoBlue()}'));
  assert.ok(timeline.includes('font-size: max(12px, 1.2rem)'));
  assert.ok(timeline.includes('font-size: max(13px, 1.3rem)'));
});

test('PlayerWorldStrip, ChannelHeader early-return, FirestarMarket tabs, sidebar row, and Gate 2 recovery fixes are wired cleanly', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const channelHeader = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Body/MessagesContainer/ChannelHeader/index.tsx'
    ),
    'utf8'
  );
  const playerWorldStrip = fs.readFileSync(
    path.join(root, 'src/containers/Chat/PlayerChannel/PlayerWorldStrip.tsx'),
    'utf8'
  );
  const firestarMarket = fs.readFileSync(
    path.join(root, 'src/containers/Chat/FirestarMarket/index.tsx'),
    'utf8'
  );
  const timeline = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Body/MessagesContainer/PlayerHistoryTimeline.tsx'
    ),
    'utf8'
  );
  const leftMenu = fs.readFileSync(
    path.join(root, 'src/containers/Chat/LeftMenu/index.tsx'),
    'utf8'
  );
  const channelRow = fs.readFileSync(
    path.join(root, 'src/containers/Chat/LeftMenu/Channels/Channel.tsx'),
    'utf8'
  );
  const displayedMessages = fs.readFileSync(
    path.join(
      root,
      'src/containers/Chat/Body/MessagesContainer/DisplayedMessages.tsx'
    ),
    'utf8'
  );

  // ChannelHeader early-returns PlayerWorldStrip + FirestarMarketHost cleanly without generic ChatFilter or PlayerHistoryModal.
  assert.ok(channelHeader.includes('if (playerChannelInfo && !isLegacyTopicShown)'));
  assert.ok(channelHeader.includes('<PlayerWorldStrip'));
  assert.ok(channelHeader.includes('<FirestarMarketHost'));
  assert.ok(channelHeader.includes('buildConsolidatedNativeMenuItems'));
  assert.equal(channelHeader.includes('PlayerHistoryModal'), false);
  assert.equal(channelHeader.includes('Earlier messages'), false);
  assert.equal(
    fs.existsSync(
      path.join(root, 'src/containers/Chat/Modals/PlayerHistoryModal.tsx')
    ),
    false
  );

  // PlayerWorldStrip has Band 1 (Play + unified bars menu) and Band 2 (Region filter, Land, Trade, inline Search).
  assert.ok(playerWorldStrip.includes('data-testid="player-world-strip"'));
  assert.ok(playerWorldStrip.includes('data-testid="player-region-select"'));
  assert.ok(playerWorldStrip.includes('data-testid="player-land-btn"'));
  assert.ok(playerWorldStrip.includes('data-testid="player-trade-btn"'));
  assert.ok(playerWorldStrip.includes('data-testid="player-strip-play-link"'));
  assert.ok(playerWorldStrip.includes('min-height: 44px'));

  // FirestarMarket honors initialTab ('land' | 'trade').
  assert.ok(firestarMarket.includes("initialTab = 'land'"));
  assert.ok(firestarMarket.includes("setSummons(initialTab === 'trade')"));

  // Gate 2 P1-1, P1-2, P2-1 fixes in PlayerHistoryTimeline.
  assert.ok(timeline.includes('loadMoreRequestIdRef'));
  assert.ok(timeline.includes('resetInFlightLoadMore()'));
  assert.ok(timeline.includes('isPlayerHistoryAccessError(error)'));
  assert.ok(timeline.includes('BACKGROUND_POLL_INTERVAL_MS = 120_000'));
  assert.ok(timeline.includes('overflow-anchor: none'));

  // LeftMenu collapses empty "In this chat" column; Channel row has emerald Player channel styling, ▶ Player pill, and canonical live dot.
  assert.ok(leftMenu.includes('isPlayerChatRoom'));
  assert.ok(channelRow.includes('data-player-channel-row'));
  assert.ok(channelRow.includes('data-player-online-dot="true"'));
  assert.ok(channelRow.includes('<span>Player</span>'));
  assert.ok(channelRow.includes('icon="play"'));

  // DisplayedMessages filters by selectedPlayerRegion and renders PlayerHistoryTimeline inline.
  assert.ok(displayedMessages.includes('<PlayerHistoryTimeline'));
  assert.ok(displayedMessages.includes('matchesPlayerRegionFilter'));

  // Picking a region leaves an opened older message, or the pick shows nothing.
  assert.match(
    channelHeader,
    /onSelectRegion=\{\(regionId\) => \{\s*pins\?\.leaveHistory\(\);\s*onSelectPlayerRegion\?\.\(regionId\);/
  );
  // An opened older message shows even while a search is open.
  // Join now is worked out from the live room, before a region hides anything.
  assert.match(displayedMessages, /isSearchActive \|\|\s*subchannel\?\.id \|\|\s*selectedTab !== 'all'\s*\? \[\]\s*: messages\b/);
  // A message that is gone returns to the live chat.
  assert.ok(displayedMessages.includes('onFocusMissing={pins?.leaveHistory}'));
  assert.match(displayedMessages, /\(playerFocus \|\|\s*\(!pins\?\.history &&\s*!isSearchActive/);
});

test('Join now goes to the newest sent game message, not to one typed on the website or still sending', () => {
  const game = (landmarkId?: string) => ({
    worldOrigin: { buildId: 363, ...(landmarkId ? { landmarkId } : {}) }
  });
  const { messageIds, senderIds } = newestGameMessages([
    { id: 'temp-1', userId: 12, settings: game('firestar.main') },
    { userId: 12, settings: game('firestar.main') },
    { id: 9, userId: 12, settings: {} },
    { id: 8, userId: 12, settings: JSON.stringify(game('firestar.main')) },
    { id: 7, userId: 12, settings: game('firestar.main') },
    { id: 6, userId: 13, settings: { worldOrigin: { buildId: 1 } } },
    { id: 5, userId: 14, settings: game('firestar.ocean-world') }
  ]);
  assert.deepEqual([...messageIds], [8, 5]);
  assert.deepEqual([...senderIds], [12, 14]);
});

test('a place is left out only when the message above named the same one', () => {
  const at = (landmarkId?: string, buildId = 363) => ({
    worldOrigin: { buildId, ...(landmarkId ? { landmarkId } : {}) }
  });
  assert.equal(isSameGamePlace(at('firestar.main'), at('firestar.main')), true);
  assert.equal(isSameGamePlace(at('firestar.main'), at('firestar.maze')), false);
  assert.equal(isSameGamePlace(at(), at()), true);
  assert.equal(isSameGamePlace(at(), {}), false, 'a website message names no place');
  assert.equal(isSameGamePlace(at(), at(undefined, 1)), false);
  assert.equal(isSameGamePlace({}, {}), false);
});

test('a failed load keeps the request to reveal a message until a retry works', () => {
  const focus = { key: 3 };
  assert.equal(shouldRevealFocus(focus, 0, 'loading'), false);
  assert.equal(shouldRevealFocus(focus, 0, 'error'), false);
  assert.equal(shouldRevealFocus(focus, 0, 'ready'), true);
  assert.equal(shouldRevealFocus(focus, 3, 'ready'), false);
  assert.equal(shouldRevealFocus(null, 0, 'ready'), false);
});

test('Emerald PLAYER_CHAT_TOKENS and canonical-only live presence dot distinguish Player from Studio without guessing', () => {
  assert.equal(PLAYER_CHAT_TOKENS.accent, 'rgba(34,160,107,1)');
  assert.equal(PLAYER_CHAT_TOKENS.rowTint, 'rgba(236, 253, 245, 0.6)');
  assert.equal(PLAYER_CHAT_TOKENS.rowHoverTint, 'rgba(209, 250, 229, 0.72)');
  assert.equal(PLAYER_CHAT_TOKENS.rowSelectedTint, '#d1fae5');
  assert.equal(PLAYER_CHAT_TOKENS.thumbBorder, 'rgba(34,160,107,0.28)');
  assert.equal(PLAYER_CHAT_TOKENS.pillBg, '#ecfdf5');
  assert.equal(PLAYER_CHAT_TOKENS.pillBorder, '#a7f3d0');
  assert.equal(PLAYER_CHAT_TOKENS.pillText, '#047857');

  // Unloaded summary (empty allMemberIds) never fakes online presence.
  assert.equal(
    countCanonicalPlayerRowOnline({
      channel: { allMemberIds: [] },
      chatStatus: { '9': { id: 9, isOnline: true } },
      viewerId: 5
    }),
    0
  );
  // Viewer alone does not light the live dot.
  assert.equal(
    countCanonicalPlayerRowOnline({
      channel: { allMemberIds: [5, 9] },
      chatStatus: { '5': { id: 5, isOnline: true }, '9': { id: 9, isOnline: false } },
      viewerId: 5
    }),
    0
  );
  // Canonical online member in allMemberIds lights the live dot.
  assert.equal(
    countCanonicalPlayerRowOnline({
      channel: { allMemberIds: [5, 9, 10] },
      chatStatus: {
        '5': { id: 5, isOnline: true },
        '9': { id: 9, isOnline: true },
        '10': { id: 10, isOnline: true }
      },
      viewerId: 5
    }),
    2
  );
  // Canonical server-provided onlineCount is honored directly when present.
  assert.equal(
    countCanonicalPlayerRowOnline({
      channel: { allMemberIds: [], playerChannel: { onlineCount: 3 } },
      chatStatus: {},
      viewerId: 5
    }),
    3
  );
  assert.equal(
    countCanonicalPlayerRowOnline({
      channel: { allMemberIds: [9], playerChannel: { onlineCount: 0 } },
      chatStatus: { '9': { id: 9, isOnline: true } },
      viewerId: 5
    }),
    0
  );
});
