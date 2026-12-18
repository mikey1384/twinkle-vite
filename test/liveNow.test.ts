import assert from 'node:assert/strict';
import test from 'node:test';
import {
  groupLiveNowApps,
  liveNowRowChoice,
  liveNowSurfaceTapChoice,
  liveNowTapChoice,
  pickerArrowTarget,
  readLiveNowPickerSignature,
  rowVerb,
  LIVE_NOW_MAX_APPS,
  LIVE_NOW_MAX_CHOICES,
  LIVE_NOW_MAX_FACES,
  LIVE_NOW_GONE_NOTES,
  LIVE_NOW_PICKER_TITLES
} from '../src/helpers/liveNow';

const ME = 7;
const ZERO = 900;
const app = (id: number, extra: Record<string, unknown> = {}) => ({
  kind: 'app',
  id,
  title: `App ${id}`,
  thumbnailUrl: `/thumb/${id}.png`,
  ...extra
});
const member = (
  id: number,
  activity: any,
  extra: Record<string, unknown> = {}
) => ({
  id,
  username: `user${id}`,
  profilePicUrl: `/pic/${id}.png`,
  isOnline: true,
  isAway: false,
  activity,
  ...extra
});
function statusOf(...entries: any[]) {
  return Object.fromEntries(entries.map((entry) => [entry.id, entry]));
}
const group = (chatStatus: any) =>
  groupLiveNowApps({ chatStatus, myId: ME, hiddenUserIds: [ZERO] });

test('groups people by app, multiplayer first, then by head count', () => {
  const minecraft = app(5, {
    title: 'Twinkle Minecraft World',
    multiplayer: true
  });
  const apps = group(
    statusOf(
      member(11, app(1)),
      member(12, app(1)),
      member(13, app(1)),
      member(14, minecraft),
      member(15, app(2)),
      member(16, app(2))
    )
  );
  assert.deepEqual(
    apps.map((entry) => [entry.appId, entry.count, entry.multiplayer]),
    [
      [5, 1, true],
      [1, 3, false],
      [2, 2, false]
    ]
  );
  assert.equal(apps[0].title, 'Twinkle Minecraft World');
  assert.deepEqual(
    apps[1].members.map((entry) => entry.id),
    [11, 12, 13]
  );
});

test('apps with something to tap (Join, Play with someone, Watch) come before ones that only open', () => {
  const breadface = app(1, { title: 'Breadface', multiplayer: true });
  const cr7 = app(2, { title: 'CR7', multiplayer: true });
  const busy = app(4, { title: 'Busy duel', multiplayer: true, joinable: { state: 'busy', mode: '1v1' } });
  const redSquare = app(3, {
    title: 'The Adventure of a Red Square',
    joinable: { state: 'busy-watchable', mode: 'watch', label: 'Playing World 2-C' }
  });
  const apps = group(
    statusOf(
      member(11, breadface),
      member(12, breadface),
      member(13, cr7),
      member(14, busy),
      member(15, redSquare)
    )
  );
  // Red Square's Watch first; busy (nothing to tap) sorts with the plain
  // rows, by head count then title.
  assert.deepEqual(
    apps.map((entry) => entry.appId),
    [3, 1, 4, 2]
  );
});

test('shows only what avatar badges show: online, apps only, never the viewer', () => {
  const apps = group(
    statusOf(
      member(ME, app(1)),
      // Away (a hidden page within its grace) still shows: the server sends
      // an activity only while it counts.
      member(11, app(1), { isAway: true }),
      member(12, app(1), { isOnline: false }),
      member(13, {
        kind: 'game',
        id: 'chess',
        title: 'Chess',
        thumbnailUrl: null
      }),
      member(14, {
        kind: 'arena',
        id: 'c1-advanced',
        title: 'C1',
        thumbnailUrl: null
      }),
      member(15, null),
      member(16, app(-3)),
      member(17, app(1), { username: '' }),
      // Zero/Ciel: their app shows on their avatar even when "away", as badges do.
      member(ZERO, app(2), { isAway: true })
    )
  );
  assert.deepEqual(
    apps.map((entry) => [entry.appId, entry.members.map((m) => m.id)]),
    [
      [1, [11]],
      [2, [ZERO]]
    ]
  );
  // Only the viewer in an app: nothing to join, so the row stays absent.
  assert.deepEqual(group(statusOf(member(ME, app(1)))), []);
  assert.deepEqual(group({}), []);
  assert.deepEqual(group(undefined), []);
  assert.deepEqual(group({ 3: undefined }), []);
});

test('bounded output with stable faces', () => {
  const entries = [];
  for (let id = 100; id < 100 + LIVE_NOW_MAX_APPS + 5; id++) {
    entries.push(member(id, app(id)));
  }
  for (const id of [60, 52, 58, 51, 59]) entries.push(member(id, app(100)));
  const apps = group(statusOf(...entries));
  assert.equal(apps.length, LIVE_NOW_MAX_APPS);
  assert.equal(apps[0].appId, 100);
  assert.equal(apps[0].count, 6);
  assert.equal(apps[0].members.length, LIVE_NOW_MAX_FACES);
  assert.deepEqual(
    apps[0].members.map((entry) => entry.id),
    [51, 52, 58]
  );
});

test('"Live now shown" fires the first time, then at most once per 10 minutes per tab', async () => {
  const { createLiveNowShownTracker, LIVE_NOW_SHOWN_INTERVAL_MS } =
    await import('../src/helpers/liveNow');
  let clock = 1_000_000;
  const shouldTrack = createLiveNowShownTracker({ now: () => clock });
  const apps = [{ appId: 1 }];
  assert.equal(shouldTrack([]), false, 'nothing live: nothing to report');
  assert.equal(shouldTrack(apps), true, 'first appearance');
  clock += 60_000;
  assert.equal(
    shouldTrack([{ appId: 2 }]),
    false,
    'a new set inside the window still waits'
  );
  assert.equal(
    shouldTrack(apps),
    false,
    'remounts inside the window are quiet'
  );
  clock += LIVE_NOW_SHOWN_INTERVAL_MS;
  assert.equal(
    shouldTrack(apps),
    true,
    'no hard cap: a later appearance counts again'
  );
  for (let i = 0; i < 30; i++) {
    clock += LIVE_NOW_SHOWN_INTERVAL_MS;
    assert.equal(shouldTrack(apps), true);
  }
});

test('the selector reader groups a chatStatus object once per block list; unrelated dispatches do no work', async () => {
  const { createLiveNowSignatureReader, groupLiveNowApps } =
    await import('../src/helpers/liveNow');
  let calls = 0;
  const read = createLiveNowSignatureReader({
    hiddenUserIds: [ZERO],
    group: (args) => {
      calls++;
      return groupLiveNowApps(args);
    }
  });
  const status = statusOf(member(11, app(1)), member(12, app(1)));
  const first = read(status, ME);
  for (let i = 0; i < 50; i++) assert.equal(read(status, ME), first);
  assert.equal(calls, 1, 'same chatStatus object: grouped once');
  assert.equal(JSON.parse(first)[0].count, 2);
  read({ ...status }, ME);
  assert.equal(calls, 2, 'a new chatStatus object is grouped again');
  const blocked = new Set([12]);
  const withBlock = JSON.parse(read(status, ME, blocked));
  assert.equal(calls, 3, 'a new block list is a new key');
  assert.deepEqual(
    withBlock[0].members.map((m: any) => m.id),
    [11]
  );
  assert.equal(withBlock[0].count, 1);
  read(status, ME, blocked);
  assert.equal(calls, 3);
  assert.equal(read(status, 0), '[]');
});

test('blocked members are never a face or a count; their app stays if others are in it', () => {
  const apps = groupLiveNowApps({
    chatStatus: statusOf(
      member(11, app(1)),
      member(12, app(1)),
      member(13, app(2))
    ),
    myId: ME,
    hiddenUserIds: [],
    blockedUserIds: new Set([12, 13])
  });
  assert.deepEqual(
    apps.map((entry) => [
      entry.appId,
      entry.count,
      entry.members.map((m) => m.id)
    ]),
    [[1, 1, [11]]]
  );
});

// ---- "Who do you want to watch?" ------------------------------------------

const watching = (label = '') => ({ state: 'busy-watchable', label, mode: 'watch' });
const queueOpen = { state: 'open', label: 'Looking for a game', mode: '1v1' };
const roomOpen = { state: 'open', label: 'Waiting for crews', mode: 'room', dropIn: true };
const inApp = (joinable?: any) => app(1, joinable ? { joinable } : {});

test('choices: everyone actionable, past the face cap, best verb first then stable; busy and plain members left out', () => {
  const apps = group(
    statusOf(
      member(31, inApp(watching('Level 3'))),
      member(22, inApp(watching('Level 12'))),
      member(40, inApp(queueOpen)),
      member(12, inApp({ state: 'busy', label: 'In a game', mode: '1v1' })),
      member(11, inApp()),
      member(50, inApp(roomOpen)),
      member(25, inApp(watching()))
    )
  );
  assert.equal(apps[0].members.length, LIVE_NOW_MAX_FACES);
  assert.deepEqual(
    apps[0].choices.map((entry) => entry.id),
    [50, 40, 22, 25, 31]
  );
});

test('choices are bounded apart from the faces', () => {
  const entries = [];
  for (let id = 100; id < 100 + LIVE_NOW_MAX_CHOICES + 4; id++)
    entries.push(member(id, inApp(watching())));
  const [only] = group(statusOf(...entries));
  assert.equal(only.count, LIVE_NOW_MAX_CHOICES + 4);
  assert.equal(only.members.length, LIVE_NOW_MAX_FACES);
  assert.equal(only.choices.length, LIVE_NOW_MAX_CHOICES);
  assert.deepEqual(
    only.choices.map((entry) => entry.id),
    Array.from({ length: LIVE_NOW_MAX_CHOICES }, (_, i) => 100 + i)
  );
});

test('row choice: nobody to join (the default Play) opens the app and never shows the picker', () => {
  assert.deepEqual(liveNowRowChoice({ choices: [] }), { kind: 'open' });
  // Several people in the app, none offering anything (plain, busy, or a
  // watch-only member who is not watchable): still just opens the app.
  const [plain] = group(
    statusOf(
      member(11, inApp()),
      member(12, inApp()),
      member(13, inApp({ state: 'busy', label: '', mode: '1v1' })),
      member(14, inApp({ state: 'open', label: '', mode: 'watch' }))
    )
  );
  assert.equal(plain.count, 4);
  assert.deepEqual(plain.choices, []);
  assert.deepEqual(liveNowRowChoice(plain), { kind: 'open' });
});

test('row choice: one actionable person walks up directly', () => {
  const [one] = group(
    statusOf(member(11, inApp()), member(12, inApp(watching('Level 4'))))
  );
  const choice = liveNowRowChoice(one);
  assert.equal(choice.kind, 'walk');
  assert.ok(choice.kind === 'walk');
  assert.equal(choice.member.id, 12);
  assert.equal(choice.verb, 'watch');
  assert.equal(choice.intent, 'watch');
});

test('row choice: two or more offering the row verb open the picker with everyone actionable', () => {
  const [two] = group(
    statusOf(
      member(21, inApp(watching('Level 12'))),
      member(22, inApp(watching('Level 3'))),
      member(23, inApp())
    )
  );
  const choice = liveNowRowChoice(two);
  assert.equal(choice.kind, 'pick');
  assert.ok(choice.kind === 'pick');
  assert.equal(choice.verb, 'watch');
  assert.deepEqual(choice.members.map((entry) => entry.id), [21, 22]);
});

test('row choice with mixed verbs: the best verb decides; one of it walks, two of it pick (listing the others too)', () => {
  // One open room and two watchable: the row says Join and one tap joins.
  const [oneRoom] = group(
    statusOf(
      member(31, inApp(watching())),
      member(32, inApp(watching())),
      member(33, inApp(roomOpen))
    )
  );
  const walk = liveNowRowChoice(oneRoom);
  assert.ok(walk.kind === 'walk');
  assert.equal(walk.verb, 'join');
  assert.equal(walk.member.id, 33);
  // Two people ready for a head-to-head game and one watchable: Challenge,
  // picker lists all three, Challenge lines first.
  const [twoReady] = group(
    statusOf(
      member(41, inApp(watching())),
      member(43, inApp(queueOpen)),
      member(42, inApp(queueOpen))
    )
  );
  const pick = liveNowRowChoice(twoReady);
  assert.ok(pick.kind === 'pick');
  assert.equal(pick.verb, 'challenge');
  assert.deepEqual(pick.members.map((entry) => entry.id), [42, 43, 41]);
});

test('row choice: blocked and hidden-presence members are never offered', () => {
  const apps = groupLiveNowApps({
    chatStatus: statusOf(
      member(51, inApp(watching())),
      member(52, inApp(watching())),
      member(ZERO, inApp(watching()))
    ),
    myId: ME,
    hiddenUserIds: [ZERO],
    blockedUserIds: new Set([52])
  });
  // Zero is hidden from presence altogether; ana (52) is blocked.
  const choice = liveNowRowChoice(apps[0]);
  assert.ok(choice.kind === 'walk');
  assert.equal(choice.member.id, 51);
  assert.deepEqual(apps[0].choices.map((entry) => entry.id), [51]);
});

test('a tap does what the button said: a held Play opens the app even if people became watchable', () => {
  const [now] = group(
    statusOf(member(61, inApp(watching())), member(62, inApp(watching())))
  );
  assert.deepEqual(liveNowTapChoice(null, now), { kind: 'open' });
});

test('a tap does what the button said: a held Watch whose people all left is gone, never another verb', () => {
  // Everyone left the app.
  assert.deepEqual(liveNowTapChoice('watch', null), { kind: 'gone', verb: 'watch' });
  // Still there, but now only someone ready to play: not a Challenge picker or walk.
  const [now] = group(
    statusOf(member(71, inApp(queueOpen)), member(72, inApp(queueOpen)), member(73, inApp()))
  );
  assert.equal(rowVerb(now), 'challenge');
  assert.deepEqual(liveNowTapChoice('watch', now), { kind: 'gone', verb: 'watch' });
});

test('a tap does what the button said: a held Watch with one or two watchers left walks or picks', () => {
  const [one] = group(
    statusOf(member(81, inApp(watching())), member(82, inApp(roomOpen)))
  );
  // The button was frozen on Watch; a room opened since. Watch still walks
  // up to the one watcher (it does not become Join).
  const walk = liveNowTapChoice('watch', one);
  assert.ok(walk.kind === 'walk');
  assert.equal(walk.member.id, 81);
  assert.equal(walk.intent, 'watch');
  const [two] = group(
    statusOf(member(83, inApp(watching())), member(84, inApp(watching())))
  );
  const pick = liveNowTapChoice('watch', two);
  assert.ok(pick.kind === 'pick');
  assert.equal(pick.verb, 'watch');
  assert.deepEqual(pick.members.map((entry) => entry.id), [83, 84]);
});

test('picker live state comes from presence, not the capped choices: someone past the cap stays available', () => {
  const entries = [];
  for (let id = 100; id < 100 + LIVE_NOW_MAX_CHOICES; id++)
    entries.push(member(id, inApp(watching())));
  // A room opens: choices fill with [room, watchers 100..108]; watcher 109
  // drops off the capped list but is still watchable.
  entries.push(member(99, inApp(roomOpen)));
  const chatStatus = statusOf(...entries);
  const [now] = group(chatStatus);
  assert.equal(now.choices.some((entry) => entry.id === 109), false);
  const live = JSON.parse(
    readLiveNowPickerSignature({
      chatStatus,
      appId: 1,
      ids: [109, 100],
      myId: ME,
      hiddenUserIds: [ZERO]
    })
  );
  assert.equal(live[109].joinable.state, 'busy-watchable');
  assert.equal(live[100].id, 100);
});

test('picker live state: someone who left the app, went offline or was blocked reads null', () => {
  const chatStatus = statusOf(
    member(91, app(2, { joinable: watching() })),
    member(92, inApp(watching()), { isOnline: false }),
    member(93, inApp(watching())),
    member(94, inApp(watching()))
  );
  const live = JSON.parse(
    readLiveNowPickerSignature({
      chatStatus,
      appId: 1,
      ids: [91, 92, 93, 94, 95],
      myId: ME,
      hiddenUserIds: [ZERO],
      blockedUserIds: new Set([93])
    })
  );
  assert.deepEqual(
    Object.fromEntries(Object.entries(live).map(([id, value]) => [id, value ? 'here' : null])),
    { 91: null, 92: null, 93: null, 94: 'here', 95: null }
  );
});

test('a member ready for a head-to-head game (mode 1v1) is challenged; other queue modes stay Play', () => {
  const coopOpen = { state: 'open', label: 'Come build', mode: 'coop' };
  const [one] = group(statusOf(member(91, inApp(queueOpen))));
  assert.equal(rowVerb(one), 'challenge');
  const walk = liveNowRowChoice(one);
  assert.ok(walk.kind === 'walk');
  assert.equal(walk.verb, 'challenge');
  assert.equal(walk.intent, 'play'); // still a walk-up: the app shows the invitation
  const [two] = group(statusOf(member(92, inApp(queueOpen)), member(93, inApp(queueOpen))));
  const pick = liveNowRowChoice(two);
  assert.ok(pick.kind === 'pick');
  assert.equal(LIVE_NOW_PICKER_TITLES[pick.verb], 'Who do you want to challenge?');
  assert.equal(LIVE_NOW_GONE_NOTES.challenge, "Nobody's ready for a challenge right now");
  const [coop] = group(statusOf(member(94, inApp(coopOpen)), member(95, inApp(coopOpen))));
  const coopPick = liveNowRowChoice(coop);
  assert.ok(coopPick.kind === 'pick');
  assert.equal(coopPick.verb, 'play');
  assert.equal(LIVE_NOW_PICKER_TITLES[coopPick.verb], 'Who do you want to play with?');
});

test('"Live now shown" suppresses hidden and unattended idle tabs and resumes on foreground interaction', async () => {
  const { createLiveNowShownTracker, LIVE_NOW_SHOWN_INTERVAL_MS } =
    await import('../src/helpers/liveNow');
  const {
    ANALYTICS_USER_ACTIVITY_WINDOW_MS,
    createAnalyticsActivityTracker
  } = await import('../src/helpers/analyticsActivity');

  let clock = 1_000_000;
  const winListeners = new Map<string, Set<(event: any) => void>>();
  const docListeners = new Map<string, Set<(event: any) => void>>();
  const win = {
    addEventListener(type: string, listener: (event: any) => void) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: any) => void) {
      winListeners.get(type)?.delete(listener);
    }
  };
  const doc = {
    visibilityState: 'visible',
    addEventListener(type: string, listener: (event: any) => void) {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: any) => void) {
      docListeners.get(type)?.delete(listener);
    }
  };
  const dispatchWin = (type: string, event: Record<string, unknown> = {}) => {
    for (const listener of [...(winListeners.get(type) || [])]) {
      listener({ type, isTrusted: true, ...event });
    }
  };
  const setVisibility = (state: 'visible' | 'hidden') => {
    doc.visibilityState = state;
    for (const listener of [...(docListeners.get('visibilitychange') || [])]) {
      listener({ type: 'visibilitychange' });
    }
  };

  const activity = createAnalyticsActivityTracker({
    now: () => clock,
    win,
    doc
  });
  let resumeNotifications = 0;
  activity.subscribe(() => {
    resumeNotifications++;
  });
  const shouldTrack = createLiveNowShownTracker({
    now: () => clock,
    isVisible: activity.isVisible,
    isRecentlyActive: activity.isRecentlyActive
  });
  const apps = [{ appId: 1 }];

  // Initial visible load counts immediately.
  assert.equal(shouldTrack(apps), true, 'visible active initial load');

  // Hidden tab: suppresses emissions across 10-minute intervals without wasting cooldown.
  setVisibility('hidden');
  clock += LIVE_NOW_SHOWN_INTERVAL_MS;
  assert.equal(shouldTrack(apps), false, 'suppressed while tab is hidden');

  // Returning to the tab while still inside the 20-min activity window notifies and emits.
  const resumesBeforeReturn = resumeNotifications;
  setVisibility('visible');
  assert.equal(
    resumeNotifications,
    resumesBeforeReturn + 1,
    'visibility return notifies foreground subscribers'
  );
  assert.equal(shouldTrack(apps), true, 'emits upon returning while recently active');

  // Unattended visible tab past the 20-minute activity window never emits ghost impressions.
  clock += ANALYTICS_USER_ACTIVITY_WINDOW_MS;
  assert.equal(activity.isRecentlyActive(), false);
  for (let i = 0; i < 6; i++) {
    clock += LIVE_NOW_SHOWN_INTERVAL_MS;
    assert.equal(
      shouldTrack(apps),
      false,
      `unattended tab tick ${i + 1} stays silent`
    );
  }

  // Synthetic events and tiny optical-mouse jitter do not wake an idle tab.
  dispatchWin('click', { isTrusted: false });
  dispatchWin('pointermove', { clientX: 200, clientY: 200 });
  dispatchWin('pointermove', { clientX: 205, clientY: 202 });
  assert.equal(activity.isRecentlyActive(), false);
  assert.equal(shouldTrack(apps), false);

  // Returning and interacting wakes activity, notifies subscribers once, and emits.
  const resumesBeforeClick = resumeNotifications;
  dispatchWin('pointerdown');
  assert.equal(resumeNotifications, resumesBeforeClick + 1);
  assert.equal(activity.isRecentlyActive(), true);
  assert.equal(shouldTrack(apps), true, 'emits after real interaction resumes tab');

  // Active browsing inside the 20-min window continues tracking at 10-min intervals.
  clock += 5 * 60 * 1000;
  dispatchWin('wheel');
  clock += 5 * 60 * 1000;
  assert.equal(shouldTrack(apps), true, 'normal active browsing keeps tracking');

  // A tab loaded in the background stays inactive until visible and interacted with.
  doc.visibilityState = 'hidden';
  const bgActivity = createAnalyticsActivityTracker({
    now: () => clock,
    win,
    doc
  });
  const bgShouldTrack = createLiveNowShownTracker({
    now: () => clock,
    isVisible: bgActivity.isVisible,
    isRecentlyActive: bgActivity.isRecentlyActive
  });
  assert.equal(bgShouldTrack(apps), false, 'background-loaded tab starts silent');
  setVisibility('visible');
  assert.equal(
    bgShouldTrack(apps),
    false,
    'becoming visible without interaction yet still waits for human input'
  );
  bgActivity.noteActivity();
  assert.equal(bgShouldTrack(apps), true, 'emits once visible and interacted with');

  activity.dispose();
  bgActivity.dispose();
});

test('tapping the app surface always opens directly while tapping Join still joins or opens Which room?', () => {
  const [oneRoom] = group(statusOf(member(81, inApp(roomOpen))));
  const [twoRooms] = group(
    statusOf(member(81, inApp(roomOpen)), member(82, inApp(roomOpen)))
  );

  // Tapping the app (thumbnail/title/body) never forces a room walk-up or picker.
  assert.deepEqual(liveNowSurfaceTapChoice('app', rowVerb(oneRoom), oneRoom), {
    kind: 'open'
  });
  assert.deepEqual(liveNowSurfaceTapChoice('app', rowVerb(twoRooms), twoRooms), {
    kind: 'open'
  });

  // Tapping the Join button keeps joining directly for 1 room and opening
  // "Which room?" for 2+ rooms.
  const singleJoin = liveNowSurfaceTapChoice('join', rowVerb(oneRoom), oneRoom);
  assert.equal(singleJoin.kind, 'walk');
  assert.ok(singleJoin.kind === 'walk');
  assert.equal(singleJoin.verb, 'join');
  assert.equal(singleJoin.member.id, 81);

  const multiJoin = liveNowSurfaceTapChoice('join', rowVerb(twoRooms), twoRooms);
  assert.equal(multiJoin.kind, 'pick');
  assert.ok(multiJoin.kind === 'pick');
  assert.equal(multiJoin.verb, 'join');
  assert.equal(LIVE_NOW_PICKER_TITLES[multiJoin.verb], 'Which room?');
  assert.deepEqual(
    multiJoin.members.map((entry) => entry.id),
    [81, 82]
  );

  // Picker keyboard arrow navigation reaches the direct-open footer row after rooms.
  const rows = [['join-81'], ['join-82'], ['open-app']];
  assert.equal(pickerArrowTarget({ rows, active: 'join-82', step: 1 }), 'open-app');
  assert.equal(pickerArrowTarget({ rows, active: 'open-app', step: -1 }), 'join-82');
});
