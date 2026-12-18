import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyUserPlaceEvent,
  createUserPlaceRegistry,
  normalizePublicPresencePlace,
  resolveRoutePlace,
  type PublicPresencePlace,
  type ResolveRoutePlaceContext
} from '../src/helpers/userPlace';
import { applyPresenceSnapshot } from '../src/contexts/Chat/presenceSnapshot';
import {
  buildSitePresenceList,
  createSitePresenceStore,
  isOfficialTwinkleWorldBuild
} from '../src/helpers/sitePresenceFeed';

const CHAT_BASE = 100_000;
const GENERAL_ID = 2;
const ZERO_USER_ID = 700;
const CIEL_USER_ID = 701;
const ZERO_CHANNEL_ID = 50;
const CIEL_CHANNEL_ID = 51;
const GROUP_CHANNEL_ID = 60;
const DM_CHANNEL_ID = 70;
const MY_USER_ID = 42;

const chatContext: ResolveRoutePlaceContext = {
  userId: MY_USER_ID,
  generalChatId: GENERAL_ID,
  zeroUserId: ZERO_USER_ID,
  cielUserId: CIEL_USER_ID,
  zeroChannelId: ZERO_CHANNEL_ID,
  cielChannelId: CIEL_CHANNEL_ID,
  chatIdBaseNumber: CHAT_BASE,
  parseChannelPath: (pathId) => Number(pathId) - CHAT_BASE,
  channelsObj: {
    [GENERAL_ID]: { id: GENERAL_ID, twoPeople: false, members: [] },
    [ZERO_CHANNEL_ID]: {
      id: ZERO_CHANNEL_ID,
      twoPeople: true,
      members: [{ id: MY_USER_ID }, { id: ZERO_USER_ID }]
    },
    [CIEL_CHANNEL_ID]: {
      id: CIEL_CHANNEL_ID,
      twoPeople: true,
      members: [{ id: MY_USER_ID }, { id: CIEL_USER_ID }]
    },
    [GROUP_CHANNEL_ID]: {
      id: GROUP_CHANNEL_ID,
      twoPeople: false,
      members: [{ id: MY_USER_ID }, { id: 88 }, { id: 99 }]
    },
    [DM_CHANNEL_ID]: {
      id: DM_CHANNEL_ID,
      twoPeople: true,
      members: [{ id: MY_USER_ID }, { id: 88 }]
    }
  }
};

test('resolveRoutePlace maps every Twinkle route cleanly without leaking unpublished builds or private DMs', () => {
  const cases: Array<[string, string, PublicPresencePlace, ResolveRoutePlaceContext?]> = [
    // Build studio (never leaks buildId!)
    ['/build/new', '', { kind: 'build-studio', state: 'active' }],
    ['/build/my', '', { kind: 'build-studio', state: 'active' }],
    ['/build/98765', '', { kind: 'build-studio', state: 'active' }],
    ['/build/98765/3', '', { kind: 'build-studio', state: 'active' }],
    ['/build/98765/domain', '', { kind: 'build-studio', state: 'active' }],
    ['/app/98765', '?runtimeSource=workspace', { kind: 'build-studio', state: 'active' }],

    // Build arcade & library
    ['/build', '', { kind: 'build-arcade', state: 'browsing' }],
    ['/build/community', '', { kind: 'build-arcade', state: 'browsing' }],
    ['/build/community/top', '', { kind: 'build-arcade', state: 'browsing' }],
    ['/build/open-source', '', { kind: 'build-arcade', state: 'browsing' }],
    ['/build/team', '', { kind: 'build-arcade', state: 'browsing' }],
    ['/build/cli-guide', '', { kind: 'build-library', state: 'browsing' }],
    ['/prompts', '', { kind: 'build-library', state: 'browsing' }],
    ['/shared-prompts/42', '', { kind: 'build-library', state: 'browsing' }],

    // Published app runtime
    ['/app/363', '', { kind: 'app', targetId: '363', state: 'active' }],
    ['/app/363/explore/plaza', '', { kind: 'app', targetId: '363', state: 'active' }],

    // Media & learning routes
    ['/videos', '', { kind: 'videos', state: 'active' }],
    ['/videos/1234', '', { kind: 'videos', state: 'active' }],
    ['/playlists/77', '', { kind: 'videos', state: 'active' }],
    ['/arena', '', { kind: 'arena-train', state: 'browsing' }],
    ['/arena/battle/9', '', { kind: 'arena-train', state: 'browsing' }],
    ['/exam-report', '', { kind: 'arena-train', state: 'browsing' }],
    ['/grammarbles', '', { kind: 'grammarbles', state: 'browsing' }],
    ['/missions', '', { kind: 'missions', state: 'browsing' }],
    ['/missions/essay', '', { kind: 'missions', state: 'browsing' }],
    ['/bounties/12', '', { kind: 'missions', state: 'browsing' }],
    ['/explore', '', { kind: 'explore', state: 'browsing' }],
    ['/explore/reflections', '', { kind: 'reflections', state: 'active' }],
    ['/my-classes', '', { kind: 'classrooms', state: 'browsing' }],
    ['/teachers/classes', '', { kind: 'classrooms', state: 'browsing' }],
    ['/join/ABCD12', '', { kind: 'classrooms', state: 'browsing' }],
    ['/daily-reflection', '', { kind: 'reflections', state: 'active' }],
    ['/reflections', '', { kind: 'reflections', state: 'active' }],
    ['/daily-reflections/55', '', { kind: 'reflections', state: 'active' }],
    ['/subjects/101', '', { kind: 'subjects', state: 'browsing' }],
    ['/links/202', '', { kind: 'subjects', state: 'browsing' }],
    ['/magazine/1', '', { kind: 'magazine', state: 'browsing' }],
    ['/showcase', '', { kind: 'magazine', state: 'browsing' }],
    ['/achievements/bridge-builder', '', { kind: 'achievements', state: 'browsing' }],
    ['/bridge-builder/crew/3', '', { kind: 'achievements', state: 'browsing' }],

    // Store & AI Cards & Council
    ['/earn', '', { kind: 'store', state: 'browsing' }],
    ['/settings', '', { kind: 'store', state: 'browsing' }],
    ['/lumine-pass', '', { kind: 'store', state: 'browsing' }],
    ['/pass', '', { kind: 'store', state: 'browsing' }],
    ['/term-pass', '', { kind: 'store', state: 'browsing' }],
    ['/domains/manage', '', { kind: 'store', state: 'browsing' }],
    ['/ai-cards', '', { kind: 'ai-cards', state: 'browsing' }],
    ['/wand/123', '', { kind: 'ai-cards', state: 'browsing' }],
    ['/ai-card-summons/8', '', { kind: 'ai-cards', state: 'browsing' }],
    ['/apprentice', '', { kind: 'council', state: 'browsing' }],
    ['/management/build-worlds', '', { kind: 'council', state: 'browsing' }],

    // Chat routes
    ['/chat/vocabulary', '', { kind: 'word-master', state: 'active' }, chatContext],
    ['/chat/ai-cards', '', { kind: 'ai-cards', state: 'active' }, chatContext],
    [
      `/chat/${CHAT_BASE + GENERAL_ID}`,
      '',
      { kind: 'chat-general', state: 'active' },
      chatContext
    ],
    [
      `/chat/${CHAT_BASE + ZERO_CHANNEL_ID}`,
      '',
      { kind: 'chat-companion', targetId: 'zero', state: 'active' },
      chatContext
    ],
    [
      `/chat/${CHAT_BASE + CIEL_CHANNEL_ID}`,
      '',
      { kind: 'chat-companion', targetId: 'ciel', state: 'active' },
      chatContext
    ],
    [
      `/chat/${CHAT_BASE + GROUP_CHANNEL_ID}`,
      '',
      { kind: 'chat-group', state: 'active' },
      chatContext
    ],
    // Private 1:1 DM -> ZERO leakage, maps to home browsing
    [
      `/chat/${CHAT_BASE + DM_CHANNEL_ID}`,
      '',
      { kind: 'home', state: 'browsing' },
      chatContext
    ],
    // Unloaded unknown channel -> fail-safe privacy default (home browsing)
    [
      `/chat/${CHAT_BASE + 999}`,
      '',
      { kind: 'home', state: 'browsing' },
      chatContext
    ],

    // Home & private/account fallbacks
    ['/', '', { kind: 'home', state: 'browsing' }],
    ['/users/mikey', '', { kind: 'home', state: 'browsing' }],
    ['/friends', '', { kind: 'home', state: 'browsing' }],
    ['/groups', '', { kind: 'home', state: 'browsing' }],
    ['/billing/manage', '', { kind: 'home', state: 'browsing' }],
    ['/parent', '', { kind: 'home', state: 'browsing' }],
    ['/cli', '', { kind: 'home', state: 'browsing' }],
    ['/mcp/authorize', '', { kind: 'home', state: 'browsing' }],
    ['/unknown-route', '', { kind: 'home', state: 'browsing' }]
  ];

  for (const [pathname, search, expected, ctx] of cases) {
    const actual = resolveRoutePlace(pathname, search, ctx || {});
    assert.deepEqual(
      actual,
      expected,
      `resolveRoutePlace(${pathname}${search}) mismatch`
    );
  }

  // Companion chat detected from members even when zeroChannelId/cielChannelId omitted
  assert.deepEqual(
    resolveRoutePlace(`/chat/${CHAT_BASE + ZERO_CHANNEL_ID}`, '', {
      ...chatContext,
      zeroChannelId: null,
      cielChannelId: null
    }),
    { kind: 'chat-companion', targetId: 'zero', state: 'active' }
  );
});

test('userPlaceRegistry enforces priority stacking: route (0) < sub-view (5) < modal (10)', () => {
  const registry = createUserPlaceRegistry();
  const routeKey = {};
  const subViewKey = {};
  const modalKey = {};
  const secondModalKey = {};
  let notifications = 0;
  const unsub = registry.subscribe(() => {
    notifications += 1;
  });

  // Priority 0: route fallback
  registry.set(routeKey, 7, { kind: 'arena-train', state: 'browsing' }, 0);
  assert.deepEqual(registry.get(7), { kind: 'arena-train', state: 'browsing' });

  // Priority 5: sub-view overrides route
  registry.set(subViewKey, 7, { kind: 'arena-battle', state: 'active' }, 5);
  assert.deepEqual(registry.get(7), { kind: 'arena-battle', state: 'active' });

  // Priority 10: modal/dock overrides sub-view
  registry.set(modalKey, 7, { kind: 'market', state: 'active' }, 10);
  assert.deepEqual(registry.get(7), { kind: 'market', state: 'active' });

  // Newer priority-10 modal wins tie-break
  registry.set(
    secondModalKey,
    7,
    { kind: 'chat-companion', targetId: 'ciel', state: 'active' },
    10
  );
  assert.deepEqual(registry.get(7), {
    kind: 'chat-companion',
    targetId: 'ciel',
    state: 'active'
  });

  // Closing top modal restores previous modal, then sub-view, then route
  registry.remove(secondModalKey);
  assert.deepEqual(registry.get(7), { kind: 'market', state: 'active' });
  registry.remove(modalKey);
  assert.deepEqual(registry.get(7), { kind: 'arena-battle', state: 'active' });
  registry.remove(subViewKey);
  assert.deepEqual(registry.get(7), { kind: 'arena-train', state: 'browsing' });

  // Isolated by userId
  registry.set({}, 8, { kind: 'chess', state: 'active' }, 10);
  assert.deepEqual(registry.get(7), { kind: 'arena-train', state: 'browsing' });
  assert.deepEqual(registry.get(8), { kind: 'chess', state: 'active' });

  assert.ok(notifications >= 7);
  unsub();
  const countBefore = notifications;
  registry.remove(routeKey);
  assert.equal(registry.get(7), null);
  assert.equal(notifications, countBefore);
});

test('normalizePublicPresencePlace rejects unknown kinds and trims valid fields', () => {
  assert.equal(normalizePublicPresencePlace(null), null);
  assert.equal(normalizePublicPresencePlace({ kind: 'not-a-place' }), null);
  assert.deepEqual(
    normalizePublicPresencePlace({
      kind: 'app',
      targetId: '  363  ',
      state: 'active'
    }),
    { kind: 'app', targetId: '363', state: 'active' }
  );
  assert.deepEqual(
    normalizePublicPresencePlace({
      kind: 'forge',
      targetId: '   ',
      state: 'invalid' as any
    }),
    { kind: 'forge' }
  );
});

test('ChatContext presence snapshot & live user_place_changed events merge and reconcile cleanly', () => {
  const worldPlace: PublicPresencePlace = {
    kind: 'app',
    targetId: '363',
    state: 'active'
  };
  const forgePlace: PublicPresencePlace = { kind: 'forge', state: 'active' };

  // Live event without observedAt still applies
  const liveNoTs = applyUserPlaceEvent(
    { id: 7, isOnline: true },
    { place: forgePlace },
    1050
  );
  assert.deepEqual(liveNoTs.place, forgePlace);

  // Live event with observedAt rejects older out-of-order observations
  const liveWithTs = applyUserPlaceEvent(
    liveNoTs,
    { place: worldPlace, observedAt: 200 },
    1100
  );
  assert.deepEqual(liveWithTs.place, worldPlace);
  assert.equal(
    applyUserPlaceEvent(liveWithTs, { place: forgePlace, observedAt: 150 }, 1150),
    liveWithTs
  );

  // Snapshot requested BEFORE live event cannot overwrite fresher live place
  const afterOlderSnapshot = applyPresenceSnapshot({
    chatStatus: { 7: liveWithTs },
    onlineUsers: {
      7: {
        id: 7,
        username: 'Alex',
        place: { kind: 'home', state: 'browsing' },
        placeObservedAt: 100
      }
    },
    requestedAt: 1000,
    reconcileOffline: true
  });
  assert.deepEqual(afterOlderSnapshot[7].place, worldPlace);
  assert.equal(afterOlderSnapshot[7].username, 'Alex');

  // Newer snapshot hydrates place and complete offline reconciliation clears place
  const afterNewerSnapshot = applyPresenceSnapshot({
    chatStatus: {},
    onlineUsers: {
      9: { id: 9, username: 'Sam', place: forgePlace, placeObservedAt: 300 }
    },
    requestedAt: 2000,
    reconcileOffline: true
  });
  assert.deepEqual(afterNewerSnapshot[9].place, forgePlace);

  const afterOffline = applyPresenceSnapshot({
    chatStatus: afterNewerSnapshot,
    onlineUsers: {},
    requestedAt: 3000,
    reconcileOffline: true
  });
  assert.equal(afterOffline[9].isOnline, false);
  assert.equal(afterOffline[9].place, null);
});

test('sitePresenceFeed gates official Twinkle World builds and applies online, bot, and silent block filters', () => {
  assert.equal(isOfficialTwinkleWorldBuild({ id: 363, userId: 5 }), true);
  assert.equal(
    isOfficialTwinkleWorldBuild({ id: 999, userId: 1 }, { adminUserId: 1 }),
    true
  );
  assert.equal(
    isOfficialTwinkleWorldBuild({ id: 999, userId: 55 }, { adminUserId: 1 }),
    false
  );
  assert.equal(isOfficialTwinkleWorldBuild(null, { adminUserId: 1 }), false);

  const chatStatus = {
    700: {
      id: 700,
      username: 'Zero',
      isOnline: true,
      place: { kind: 'home', state: 'browsing' }
    },
    701: {
      id: 701,
      username: 'Ciel',
      isOnline: true,
      place: { kind: 'home', state: 'browsing' }
    },
    12: {
      id: 12,
      username: 'BlockedMember',
      isOnline: true,
      place: { kind: 'videos', state: 'active' }
    },
    15: {
      id: 15,
      username: 'OfflineMember',
      isOnline: false,
      place: { kind: 'home', state: 'browsing' }
    },
    20: {
      id: 20,
      username: 'Mina',
      profilePicUrl: '/profile/mina.png',
      isOnline: true,
      isAway: false,
      place: { kind: 'app', targetId: '363', state: 'active' },
      activity: { kind: 'app', id: 363, title: 'Twinkle World' }
    },
    10: {
      id: 10,
      username: 'Noah',
      profilePicUrl: 'https://cdn.example.com/noah.jpg',
      isOnline: true,
      isAway: true,
      place: { kind: 'forge', state: 'active' },
      activity: null
    }
  };

  const members = buildSitePresenceList({
    chatStatus,
    hiddenUserIds: [700, 701],
    blockedUserIds: new Set([12]),
    assetOrigin: 'https://d123.cloudfront.net'
  });

  assert.deepEqual(members, [
    {
      memberId: 10,
      username: 'Noah',
      profilePicUrl: 'https://cdn.example.com/noah.jpg',
      isAway: true,
      place: { kind: 'forge', state: 'active' },
      activityKind: null,
      activityTitle: null
    },
    {
      memberId: 20,
      username: 'Mina',
      profilePicUrl: 'https://d123.cloudfront.net/profile/mina.png',
      isAway: false,
      place: { kind: 'app', targetId: '363', state: 'active' },
      activityKind: 'app',
      activityTitle: 'Twinkle World'
    }
  ]);

  // Zero-cost store: no notifications when unsubscribed
  const store = createSitePresenceStore();
  let calls = 0;
  store.setChatStatus(chatStatus);
  assert.equal(store.subscriberCount(), 0);
  const unsub = store.subscribe(() => {
    calls += 1;
  });
  assert.equal(store.subscriberCount(), 1);
  store.setChatStatus({ ...chatStatus });
  assert.equal(calls, 1);
  unsub();
  assert.equal(store.subscriberCount(), 0);
  store.setChatStatus({});
  assert.equal(calls, 1);
});
