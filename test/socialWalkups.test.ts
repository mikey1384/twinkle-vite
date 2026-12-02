import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applySocialWalkupEvent,
  arrivalText,
  createSocialJoinableStore,
  createSocialWalkupStore,
  EMPTY_SOCIAL_STATE,
  bestJoinAction,
  JOIN_VERB_LABELS,
  joinActions,
  joinNotice,
  primaryJoinAction,
  joinableBadge,
  queueChipText,
  readJoinable,
  readOwnJoinable,
  settledSocialLaunchTarget,
  shouldDeferChallengeAutoJoin,
  socialLaunchTarget,
  visitLine,
  visitorBannerText,
  withJoinable,
  type SocialVisit
} from '../src/helpers/socialWalkups';
import { groupLiveNowApps } from '../src/helpers/liveNow';
import {
  FIRST_CHAT_NOTE,
  forgetSocialTogetherCards,
  newestKnownSocialTogetherCard,
  newestSocialTogetherCard,
  rememberSocialTogetherCard,
  socialCardActionLabel,
  socialCardBanner,
  socialCardLines,
  socialCardPreview,
  withNewestSocialTogetherCard
} from '../src/helpers/socialTogetherCard';
import { updateChannelMessageSettings } from '../src/helpers/chatReplyTargetSettings';

// "Meet people in apps" on the website: what Live now and the profile popup
// offer, what the page shows the host and the visitor, and the card's words.

const open = { state: 'open', label: 'Looking for a game', mode: '1v1' } as const;
const watchable = { state: 'busy-watchable', label: '', mode: '1v1' } as const;
const kengo = { id: 10, username: 'KenGo', profilePicUrl: '/k.png' };
const visitor = (id: number, username: string, extra: any = {}) => ({
  id: `w${id}`,
  user: { id, username, profilePicUrl: null },
  queuePosition: 1,
  expiresAt: 9_999_999,
  ...extra
});

test('joinable state is read only from an app activity and never trusted blindly', () => {
  assert.deepEqual(readJoinable({ kind: 'app', id: 1, joinable: open }), open);
  assert.equal(readJoinable({ kind: 'app', id: 1 }), null);
  assert.equal(readJoinable({ kind: 'game', id: 'chess', joinable: open }), null);
  assert.equal(readJoinable({ kind: 'app', id: 1, joinable: { state: 'closed' } }), null);
  assert.equal(readJoinable({ kind: 'app', id: 1, joinable: 'open' }), null);
  assert.deepEqual(readJoinable({ kind: 'app', id: 1, joinable: { state: 'busy', label: 5 } }), {
    state: 'busy',
    label: '',
    mode: ''
  });
  assert.equal(readJoinable(null), null);
});

test('the badge uses the app’s own words, with a plain default per state', () => {
  assert.equal(joinableBadge(open), 'Looking for a game');
  assert.equal(joinableBadge({ state: 'open', label: '', mode: '1v1' }), 'Looking for a game');
  assert.equal(joinableBadge({ state: 'open', label: '', mode: 'room' }), 'Come join');
  assert.equal(joinableBadge(watchable), 'In a game, come watch');
  assert.equal(joinableBadge({ state: 'busy-watchable', label: '', mode: 'coop' }), 'Busy, come watch');
  assert.equal(joinableBadge({ state: 'busy', label: '', mode: '1v1' }), 'In a game');
  assert.equal(
    joinableBadge({ state: 'busy-watchable', label: 'Drawing, come watch', mode: 'watch' }),
    'Drawing, come watch'
  );
});

test('Play or Join when they are ready; Watch and "next" when they are busy', () => {
  const labels = (joinable: any, appTitle = 'Baduk') =>
    joinActions({ joinable, appTitle, username: 'KenGo' }).map((a) => [a.intent, a.label]);
  // a head-to-head game (mode 1v1) is a challenge the member answers
  assert.deepEqual(labels(open), [['play', 'Challenge KenGo to Baduk']]);
  assert.deepEqual(labels({ state: 'open', label: '', mode: 'room', dropIn: true }, 'Sketch Town'), [
    ['play', 'Join KenGo in Sketch Town']
  ]);
  // A keyless mode:'room' (dropIn absent) never offers a broken Join button.
  assert.deepEqual(labels({ state: 'open', label: '', mode: 'room' }, 'Sketch Town'), []);
  assert.deepEqual(labels(watchable), [
    ['watch', 'Watch'],
    ['next', 'Play next']
  ]);
  assert.deepEqual(labels({ state: 'busy', label: '', mode: 'coop' }), [['next', 'Play next']]);
  assert.deepEqual(labels({ state: 'open', label: '', mode: 'coop' }, 'Sketch Town'), [
    ['play', 'Play Sketch Town with KenGo']
  ]);
  // a watch-only member is only ever watched: never "next", never Play
  assert.deepEqual(labels({ state: 'busy-watchable', label: '', mode: 'watch' }), [['watch', 'Watch KenGo']]);
  assert.deepEqual(labels({ state: 'open', label: '', mode: 'watch' }), []);
  assert.deepEqual(labels({ state: 'busy', label: '', mode: 'watch' }), []);
});

test('the verb word: Challenge for a 1v1 member, Play for other queue modes', () => {
  const word = (joinable: any) => {
    const action = primaryJoinAction(joinable);
    return action ? JOIN_VERB_LABELS[action.verb] : null;
  };
  assert.equal(word(open), 'Challenge');
  assert.equal(word({ state: 'open', label: '', mode: 'coop' }), 'Play');
  assert.equal(word({ state: 'open', label: '', mode: 'versus' }), 'Play');
  assert.equal(word({ state: 'open', label: '', mode: '' }), 'Play');
  assert.equal(word({ state: 'open', label: '', mode: 'room', dropIn: true }), 'Join');
  assert.equal(word({ state: 'open', label: '', mode: 'room' }), null);
  assert.equal(word(watchable), 'Watch');
  assert.equal(word({ state: 'busy', label: '', mode: '1v1' }), null);
});

test('the row verb is derived from state and mode: Join a room, Play a queue, Watch anything watchable', () => {
  const verb = (joinable: any) => {
    const action = primaryJoinAction(joinable);
    return action ? `${action.verb}/${action.intent}` : null;
  };
  assert.equal(verb({ state: 'open', label: '', mode: 'room', dropIn: true }), 'join/play');
  assert.equal(verb({ state: 'open', label: '', mode: 'room' }), null);
  assert.equal(verb(open), 'challenge/play');
  assert.equal(verb({ state: 'open', label: '', mode: 'coop' }), 'play/play');
  assert.equal(verb({ state: 'open', label: '', mode: '' }), 'play/play');
  assert.equal(verb(watchable), 'watch/watch');
  assert.equal(verb({ state: 'busy-watchable', label: '', mode: 'room', dropIn: true }), 'watch/watch');
  assert.equal(verb({ state: 'busy-watchable', label: '', mode: 'watch' }), 'watch/watch');
  assert.equal(verb({ state: 'busy', label: '', mode: '1v1' }), null);
  assert.equal(verb({ state: 'busy', label: '', mode: 'room', dropIn: true }), null);
  assert.equal(verb({ state: 'open', label: '', mode: 'watch' }), null);
  assert.equal(verb(null), null);

  // several members: the best action anyone offers, from the first offering it
  const m = (id: number, joinable?: any) => ({ id, ...(joinable ? { joinable } : {}) });
  const best = (members: any[]) => {
    const action = bestJoinAction(members);
    return action ? [action.verb, action.member.id] : null;
  };
  assert.deepEqual(best([m(1, watchable), m(2, open), m(3, open)]), ['challenge', 2]);
  assert.deepEqual(best([m(1, open), m(2, { state: 'open', label: '', mode: 'room', dropIn: true })]), ['join', 2]);
  assert.deepEqual(best([m(1), m(2, { state: 'busy', label: '', mode: '1v1' }), m(3, watchable)]), ['watch', 3]);
  assert.equal(best([m(1), m(2, { state: 'busy', label: '', mode: '1v1' })]), null);
  assert.equal(best([]), null);
});

test('Live now carries each member’s joinable state and puts joinable faces first', () => {
  const entry = (id: number, joinable?: any, extra: any = {}) => ({
    id,
    username: `user${id}`,
    profilePicUrl: '',
    isOnline: true,
    isAway: false,
    activity: { kind: 'app', id: 5, title: 'Baduk', thumbnailUrl: null, multiplayer: true, joinable },
    ...extra
  });
  const chatStatus = {
    11: entry(11),
    12: entry(12),
    13: entry(13, watchable),
    14: entry(14, open),
    15: entry(15),
    // Zero/Ciel-style hidden presence: shown as playing, never joinable
    900: entry(900, open)
  };
  const [app] = groupLiveNowApps({ chatStatus, myId: 7, hiddenUserIds: [900] });
  assert.equal(app.count, 6);
  assert.deepEqual(
    app.members.map((member) => [member.id, member.joinable?.state]),
    [
      [14, 'open'],
      [13, 'busy-watchable'],
      [11, undefined]
    ]
  );
  assert.equal(app.joinable, 2);
  // an app that has not adopted this looks exactly as before
  const [plain] = groupLiveNowApps({
    chatStatus: { 11: entry(11), 12: entry(12) },
    myId: 7,
    hiddenUserIds: []
  });
  assert.equal(plain.joinable, 0);
  assert.ok(plain.members.every((member) => !('joinable' in member)));
  // a blocked member is never offered
  const [blocked] = groupLiveNowApps({
    chatStatus,
    myId: 7,
    hiddenUserIds: [900],
    blockedUserIds: new Set([14])
  });
  assert.ok(!blocked.members.some((member) => member.id === 14));
});

test('the page sends the app’s joinable state with its activity, unless walk-ups are off', () => {
  const store = createSocialJoinableStore();
  let notified = 0;
  store.subscribe(() => notified++);
  store.set(5, open);
  store.set(5, { ...open });
  assert.equal(notified, 1);
  assert.deepEqual(withJoinable({ kind: 'app', id: 5 }, { walkupsAllowed: true, store }), {
    kind: 'app',
    id: 5,
    joinable: open
  });
  // "Don't let people walk up while I play"
  assert.deepEqual(withJoinable({ kind: 'app', id: 5 }, { walkupsAllowed: false, store }), {
    kind: 'app',
    id: 5
  });
  // another app, a site game, nothing at all
  assert.deepEqual(withJoinable({ kind: 'app', id: 6 }, { walkupsAllowed: true, store }), {
    kind: 'app',
    id: 6
  });
  assert.deepEqual(withJoinable({ kind: 'game', id: 'chess' }, { walkupsAllowed: true, store }), {
    kind: 'game',
    id: 'chess'
  });
  assert.equal(withJoinable(null, { walkupsAllowed: true, store }), null);
  store.set(5, null);
  assert.equal(notified, 2);
  assert.equal(store.get(5), null);
});

test('host side: an arrival raises the banner; the banner follows its visitor', () => {
  let state = applySocialWalkupEvent(
    EMPTY_SOCIAL_STATE,
    { type: 'queue', buildId: 5, waiting: [visitor(21, 'mikey')], arrived: visitor(21, 'mikey') },
    1000
  );
  assert.equal(state.waiting.length, 1);
  assert.equal(state.banner?.user.username, 'mikey');
  assert.equal(state.banner?.shownAt, 1000);
  // someone else's queue change keeps the banner
  state = applySocialWalkupEvent(
    state,
    { type: 'queue', waiting: [visitor(21, 'mikey'), visitor(22, 'ana')], arrived: null },
    2000
  );
  assert.equal(state.banner?.id, 'w21');
  assert.equal(state.waiting.length, 2);
  // the visitor left (or was let in): the banner goes with them
  state = applySocialWalkupEvent(state, { type: 'queue', waiting: [visitor(22, 'ana')], arrived: null });
  assert.equal(state.banner, null);
  // malformed entries never reach the UI
  state = applySocialWalkupEvent(state, { type: 'queue', waiting: [{ id: 5 }, null], arrived: {} });
  assert.deepEqual(state.waiting, []);
  assert.equal(state.banner, null);
  assert.equal(applySocialWalkupEvent(state, null), state);
  assert.equal(applySocialWalkupEvent(state, { type: 'unknown' }), state);
});

test('visitor side: match ready and "they left" update the visit; nothing ever reads as a rejection', () => {
  const waiting: SocialVisit = { host: kengo, status: 'waiting', walkupId: 'w21', joinable: watchable };
  let state = { ...EMPTY_SOCIAL_STATE, visit: waiting };
  // someone else's walk-up being released is not ours
  assert.equal(applySocialWalkupEvent(state, { type: 'released', walkupId: 'w99' }), state);
  const released = applySocialWalkupEvent(state, { type: 'released', walkupId: 'w21' });
  assert.equal(released.visit?.status, 'released');
  // the host's accept ended the walk-up without letting them in
  const missed = applySocialWalkupEvent(state, { type: 'released', walkupId: 'w21', missed: true });
  assert.equal(missed.visit?.status, 'missed');
  // the host's app declined the challenge (Twinkle.social.decline)
  const declined = applySocialWalkupEvent(state, { type: 'released', walkupId: 'w21', declined: true });
  assert.equal(declined.visit?.status, 'declined');
  assert.equal(applySocialWalkupEvent(state, { type: 'released', walkupId: 'w99', declined: true }), state);
  // a 45s direct challenge timed out unanswered
  const timedOut = applySocialWalkupEvent(state, { type: 'released', walkupId: 'w21', timedOut: true });
  assert.equal(timedOut.visit?.status, 'timed_out');
  // host-side symmetric matchReady stores match without creating a visitor toast for the host
  const hostMatched = applySocialWalkupEvent(
    EMPTY_SOCIAL_STATE,
    { type: 'matchReady', matchKey: 'meet-hh', mode: '1v1', role: 'host', host: kengo, visitor: { id: 21, username: 'mikey', profilePicUrl: null } },
    4000
  );
  assert.equal(hostMatched.visit, null);
  assert.equal(hostMatched.match?.role, 'host');
  assert.equal(hostMatched.match?.opponent?.username, 'mikey');
  state = applySocialWalkupEvent(
    state,
    { type: 'matchReady', matchKey: 'meet-aa', mode: '1v1', host: kengo },
    5000
  );
  assert.equal(state.visit?.status, 'matched');
  assert.deepEqual(state.match, {
    matchKey: 'meet-aa',
    mode: '1v1',
    role: 'challenger',
    host: kengo,
    opponent: kengo,
    at: 5000
  });

  const line = (status: SocialVisit['status'], joinable: any = watchable) =>
    visitLine({ host: kengo, status, walkupId: null, joinable });
  assert.equal(line('waiting'), "You're next · KenGo is finishing up");
  assert.equal(line('waiting', open), 'Waiting for KenGo…');
  assert.equal(line('waiting', { state: 'open', label: '', mode: 'coop' }), 'Waiting for KenGo…');
  assert.equal(line('timed_out', open), "KenGo didn't answer — might have stepped away");
  assert.equal(line('cancelled', open), 'KenGo had to go');
  assert.equal(line('later'), "KenGo's still in a game. Play on your own while you wait?");
  assert.equal(
    line('later', { state: 'busy', label: '', mode: 'room' }),
    "KenGo's busy right now. Look around while you wait?"
  );
  assert.equal(line('watch'), 'Watching KenGo');
  assert.equal(line('unavailable', null), "KenGo isn't here right now");
  assert.equal(line('released'), "KenGo isn't here right now");
  assert.equal(line('missed'), "KenGo couldn't let you in this time. Try again later.");
  assert.equal(line('matched'), 'KenGo accepted!');
  // a decline is said gently, the same for a game or anything else
  assert.equal(line('declined'), "KenGo can't play right now. Maybe later!");
  assert.equal(line('declined', open), "KenGo can't play right now. Maybe later!");
  for (const status of ['waiting', 'later', 'watch', 'unavailable', 'released', 'missed', 'matched', 'declined', 'timed_out', 'cancelled'] as const) {
    assert.doesNotMatch(line(status), /declin|reject|refus|denied|block/i);
  }
});

test('a walk-up that ended stops the app\'s launch target saying waiting', () => {
  const launch = {
    source: 'social',
    buildId: 5,
    target: { kind: 'social', hostUserId: kengo.id, hostUsername: 'KenGo', status: 'waiting', hostJoinable: watchable }
  };
  const visit = (status: SocialVisit['status'], host = kengo): SocialVisit =>
    ({ host, status, walkupId: 'w21', joinable: watchable });
  // still waiting, matched, or no visit: the same object back
  for (const current of [visit('waiting'), visit('matched'), visit('later'), null])
    assert.equal(settledSocialLaunchTarget(launch, current), launch);
  // the host left, or their accept could not let the visitor in
  for (const status of ['released', 'missed'] as const) {
    const settled = settledSocialLaunchTarget(launch, visit(status));
    assert.deepEqual(settled, { ...launch, target: { ...launch.target, status: 'unavailable' } });
    assert.equal(launch.target.status, 'waiting');
  }
  // the host's app declined it: the app can tell (status 'declined')
  assert.deepEqual(settledSocialLaunchTarget(launch, visit('declined')), {
    ...launch,
    target: { ...launch.target, status: 'declined' }
  });
  // another host's visit, a non-social target, a target already settled
  assert.equal(
    settledSocialLaunchTarget(launch, visit('missed', { ...kengo, id: kengo.id + 1 })),
    launch
  );
  const deepLink = { source: 'deepLink', target: { path: 'x' } };
  assert.equal(settledSocialLaunchTarget(deepLink, visit('missed')), deepLink);
  assert.equal(settledSocialLaunchTarget(null, visit('missed')), null);
  const watching = { ...launch, target: { ...launch.target, status: 'watch' } };
  assert.equal(settledSocialLaunchTarget(watching, visit('missed')), watching);
});

test('the banner and the queue chip say it clearly', () => {
  assert.equal(visitorBannerText({ username: 'mikey', joinable: watchable }), 'mikey walked up · next game?');
  assert.equal(visitorBannerText({ username: 'mikey', joinable: open }), 'mikey wants to play!');
  assert.equal(
    visitorBannerText({ username: 'mikey', joinable: { state: 'open', label: '', mode: 'versus' } }),
    'mikey walked up · play?'
  );
  assert.equal(
    visitorBannerText({ username: 'mikey', joinable: { state: 'open', label: '', mode: 'room' } }),
    'mikey walked in'
  );
  assert.equal(
    visitorBannerText({ username: 'mikey', joinable: { state: 'busy', label: '', mode: 'coop' } }),
    'mikey wants to join next'
  );
  assert.equal(queueChipText(1), '1 person wants next');
  assert.equal(queueChipText(2), '2 people want next');
});

test('the page store keeps each app apart and passes "Play now" on to the app', () => {
  const store = createSocialWalkupStore({ now: () => 777 });
  let changes = 0;
  store.subscribe(() => changes++);
  store.apply({ type: 'queue', buildId: 5, waiting: [visitor(21, 'mikey')], arrived: visitor(21, 'mikey') });
  store.apply({ type: 'queue', waiting: [] }); // no buildId: ignored
  assert.equal(changes, 1);
  assert.equal(store.get(5).banner?.shownAt, 777);
  assert.equal(store.get(6), EMPTY_SOCIAL_STATE);
  const chosen: any[] = [];
  const stop = store.onPlayNow((buildId, entry) => chosen.push([buildId, entry.id]));
  store.playNow(5, 'w21');
  store.playNow(5, 'wnobody');
  assert.deepEqual(chosen, [[5, 'w21']]);
  // choosing someone puts the banner away; they stay in the queue until the
  // app accepts them
  assert.equal(store.get(5).banner, null);
  assert.equal(store.get(5).waiting.length, 1);
  stop();
  store.playNow(5, 'w21');
  assert.equal(chosen.length, 1);
  // a visit set from the walk-up answer; leaving clears everything
  store.setVisit(9, { host: kengo, status: 'waiting', walkupId: 'w1', joinable: open });
  assert.equal(store.get(9).visit?.status, 'waiting');
  store.clear(9);
  assert.equal(store.get(9), EMPTY_SOCIAL_STATE);
});

test('the notice shows only Twinkle\'s words, from each member\'s side, and no reply chips', () => {
  const card: any = {
    lines: {
      7: { headline: 'You and KenGo played Baduk together', detail: 'KenGo won' },
      10: { headline: 'You and viewer played Baduk together', detail: 'You won' }
    },
    appAvailable: true,
    action: 'play'
  };
  assert.deepEqual(socialCardLines(card, 7), card.lines[7]);
  assert.equal(socialCardLines(card, 99), null);
  // an old-shaped card (with app text) renders nothing rather than app words
  assert.equal(socialCardLines({ text: 'add me on discord' } as any, 7), null);
  assert.equal(socialCardActionLabel(card), 'Play again');
  assert.equal(socialCardActionLabel({ ...card, action: 'join' }), 'Join again');
  assert.equal(socialCardActionLabel({ ...card, appAvailable: false }), null);
  assert.equal(socialCardBanner('played'), 'Played together');
  assert.equal(socialCardBanner('made'), 'Made something together');
  // the chat list line, from Twinkle's stored plain line
  assert.equal(socialCardPreview('and KenGo played Baduk together'), 'You played Baduk together');
  assert.equal(socialCardPreview('and ana drew together in Sketch Town'), 'You drew together in Sketch Town');
  assert.equal(socialCardPreview('and ana met in Sketch Town'), 'You did something together in an app');
  // one line, not a wall of rules
  assert.ok(FIRST_CHAT_NOTE.length < 80);
  assert.doesNotMatch(FIRST_CHAT_NOTE, /\n/);
});

test('notice updates merge by revision: an older one never replaces a newer one', () => {
  const rev = (revision: number, detail: string, id = 31): any => ({
    id,
    revision,
    lines: { 7: { headline: 'You and KenGo played Baduk together', detail } }
  });
  assert.equal(newestSocialTogetherCard(rev(2, ''), rev(1, 'KenGo won')).revision, 2);
  assert.equal(newestSocialTogetherCard(rev(1, 'KenGo won'), rev(2, '')).revision, 2);
  // another notice is never compared
  assert.equal(newestSocialTogetherCard(rev(5, '', 99), rev(1, 'x')).id, 31);

  // a loaded row: revision 2 applies, a late revision 1 is ignored
  const channel = {
    messageIds: [500],
    messagesObj: {
      500: { id: 500, rootType: 'socialTogether', settings: { socialTogether: rev(1, 'KenGo won') } }
    }
  };
  const updated = updateChannelMessageSettings(channel, 500, { socialTogether: rev(2, '') });
  assert.equal(updated.messagesObj[500].settings.socialTogether.revision, 2);
  const stale = updateChannelMessageSettings(updated, 500, { socialTogether: rev(1, 'KenGo won') });
  assert.equal(stale.messagesObj[500].settings.socialTogether.revision, 2);
  assert.equal(stale.messagesObj[500].settings.socialTogether.lines[7].detail, '');
});

test('an update that arrives before its notice row is kept, so the newest revision wins', () => {
  forgetSocialTogetherCards();
  const rev = (revision: number, detail: string): any => ({
    id: 41,
    revision,
    lines: { 7: { headline: 'You and KenGo played Baduk together', detail } }
  });
  // revision 2 (the two apps disagreed, so the result was removed) arrives
  // while the creation relay still holds revision 1
  rememberSocialTogetherCard(rev(2, ''));
  const row = {
    id: 600,
    rootType: 'socialTogether',
    settings: JSON.stringify({ socialTogether: rev(1, 'KenGo won'), other: 1 })
  };
  const arrived: any = withNewestSocialTogetherCard(row);
  assert.equal(arrived.settings.socialTogether.revision, 2);
  assert.equal(arrived.settings.socialTogether.lines[7].detail, '');
  assert.equal(arrived.settings.other, 1);
  // a page loaded later with an older copy (a lagging read) renders the newest
  assert.equal(newestKnownSocialTogetherCard(rev(1, 'KenGo won')).revision, 2);
  // a newer row than anything buffered is left as it is, and remembered
  const newer = { id: 601, rootType: 'socialTogether', settings: { socialTogether: rev(3, 'x') } };
  assert.equal(withNewestSocialTogetherCard(newer), newer);
  assert.equal(newestKnownSocialTogetherCard(rev(2, '')).revision, 3);
  // other messages pass through untouched
  const plain = { id: 602, rootType: 'chat', settings: null };
  assert.equal(withNewestSocialTogetherCard(plain), plain);
  forgetSocialTogetherCards();
});

// ---- watch rooms (11-24): a private roomKey for spectators -------------------

test('watch rooms: the page keeps its own watch key; only a watch visit puts it on the launch target', () => {
  const watching = { state: 'busy-watchable', label: 'Playing World 3-2', mode: 'watch' };
  assert.deepEqual(readOwnJoinable({ ...watching, roomKey: 'w-Zq81kP0x' }), { ...watching, roomKey: 'w-Zq81kP0x' });
  assert.equal(readOwnJoinable({ state: 'busy-watchable', mode: '1v1', roomKey: 'g-7f3a' })?.roomKey, 'g-7f3a');
  assert.equal(readOwnJoinable({ state: 'busy', mode: '1v1', roomKey: 'g-7f3a' })?.roomKey, undefined);
  assert.equal(readOwnJoinable({ ...watching, roomKey: 'bad key' })?.roomKey, undefined);
  // someone else's presence never yields a key
  assert.equal('roomKey' in (readJoinable({ kind: 'app', id: 2, joinable: { ...watching, roomKey: 'w-X' } }) as any), false);
  const host = { id: 10, username: 'Lemon', profilePicUrl: '' };
  const visit = (status: SocialVisit['status'], roomKey?: string): SocialVisit => ({
    host, status, walkupId: null, joinable: watching as any, ...(roomKey ? { roomKey } : {})
  });
  assert.deepEqual(socialLaunchTarget(2, visit('watch', 'w-Zq81kP0x')).target, {
    kind: 'social', hostUserId: 10, hostUsername: 'Lemon', status: 'watch', hostJoinable: watching, roomKey: 'w-Zq81kP0x'
  });
  // no key from the server (an older app): exactly the old target
  assert.equal('roomKey' in socialLaunchTarget(2, visit('watch')).target, false);
  // never on any other status
  assert.equal('roomKey' in socialLaunchTarget(2, visit('waiting', 'w-Zq81kP0x')).target, false);
});

// ---- drop-in rooms (projects/drop-in/BRIEF.md) ------------------------------

const room = { state: 'open', label: 'Waiting for crews', mode: 'room', dropIn: true } as const;

test('drop-in: presence says only dropIn; the page keeps its own roomKey for the report', () => {
  assert.deepEqual(readJoinable({ kind: 'app', id: 2809, joinable: room }), room);
  // a key in someone else's presence is never read
  assert.equal(
    'roomKey' in (readJoinable({ kind: 'app', id: 2809, joinable: { ...room, roomKey: 'room-X' } }) as any),
    false
  );
  // the page's own app: the key, checked, only with mode room; never dropIn
  assert.deepEqual(
    readOwnJoinable({ state: 'open', label: 'Waiting for crews', mode: 'room', roomKey: 'room-ABCD', dropIn: true }),
    { state: 'open', label: 'Waiting for crews', mode: 'room', roomKey: 'room-ABCD' }
  );
  assert.equal(readOwnJoinable({ state: 'open', mode: '1v1', roomKey: 'room-ABCD' })?.roomKey, undefined);
  assert.equal(readOwnJoinable({ state: 'open', mode: 'room', roomKey: 'a b' })?.roomKey, undefined);
  // a new room key alone is a change the activity report must send
  const store = createSocialJoinableStore();
  let changes = 0;
  store.subscribe(() => (changes += 1));
  store.set(2809, readOwnJoinable({ state: 'open', mode: 'room', roomKey: 'room-A' }));
  store.set(2809, readOwnJoinable({ state: 'open', mode: 'room', roomKey: 'room-B' }));
  assert.equal(changes, 2);
  assert.equal(
    (withJoinable({ kind: 'app', id: 2809 }, { walkupsAllowed: true, store }) as any).joinable.roomKey,
    'room-B'
  );
});

test('drop-in: Join while the room is open; no "Join next" for a room in a match or full', () => {
  assert.deepEqual(
    joinActions({ joinable: room, appTitle: 'Among Us', username: 'dew' }),
    [{ intent: 'play', label: 'Join dew in Among Us' }]
  );
  assert.deepEqual(
    joinActions({ joinable: { ...room, state: 'busy', label: 'In a match' }, appTitle: 'Among Us', username: 'dew' }),
    []
  );
  assert.deepEqual(
    joinActions({ joinable: { ...room, state: 'busy-watchable' }, appTitle: 'Among Us', username: 'dew' }),
    [{ intent: 'watch', label: 'Watch' }]
  );
  // rooms never use the queue: a busy room as presence carries it with no
  // key and no dropIn flag (the app went busy without repeating its key)
  // shows busy with nothing to tap, never "Join next"
  for (const state of ['busy', 'busy-watchable'] as const) {
    const joinable = readJoinable({ kind: 'app', joinable: { state, label: 'In a round', mode: 'room' } })!;
    const actions = joinActions({ joinable, appTitle: 'Among Us', username: 'dew' });
    assert.equal(actions.some((action) => action.intent === 'next' || action.intent === 'play'), false);
    assert.equal(actions.some((action) => /next/i.test(action.label)), false);
  }
  assert.deepEqual(
    joinActions({ joinable: { state: 'busy', label: '', mode: 'room' }, appTitle: 'Among Us', username: 'dew' }),
    []
  );
  // an open room without a server-verified key (dropIn absent): never show a broken Join button
  assert.deepEqual(
    joinActions({ joinable: { state: 'open', label: '', mode: 'room' }, appTitle: 'Among Us', username: 'dew' }),
    []
  );
});

test('drop-in: the visitor lands with no note; the host gets a passing toast and no banner', () => {
  const visitorSide = applySocialWalkupEvent(
    { ...EMPTY_SOCIAL_STATE, visit: { host: kengo, status: 'waiting', walkupId: 'w1', joinable: open } },
    { type: 'matchReady', matchKey: 'meet-1', mode: 'room', host: kengo, dropIn: true, roomKey: 'room-A' },
    100
  );
  assert.equal(visitorSide.visit, null);
  assert.deepEqual(visitorSide.match, {
    matchKey: 'meet-1', mode: 'room', role: 'challenger', host: kengo, opponent: kengo, at: 100, dropIn: true, roomKey: 'room-A'
  });
  const hostSide = applySocialWalkupEvent(
    EMPTY_SOCIAL_STATE,
    { type: 'dropIn', matchKey: 'meet-1', mode: 'room', visitor: { id: 21, username: 'mikey' } },
    200
  );
  assert.equal(hostSide.banner, null);
  assert.deepEqual(hostSide.waiting, []);
  assert.deepEqual(hostSide.arrival, {
    matchKey: 'meet-1', user: { id: 21, username: 'mikey', profilePicUrl: null }, shownAt: 200
  });
  assert.equal(arrivalText('mikey'), 'mikey joined from Live now');
  // a page-learned drop-in is applied and handed to a running app frame
  const store = createSocialWalkupStore({ now: () => 300 });
  const forwarded: any[] = [];
  store.onEvent((event) => forwarded.push(event));
  store.deliver({ type: 'matchReady', buildId: 2809, matchKey: 'meet-2', mode: 'room', host: kengo, dropIn: true, roomKey: 'room-B' });
  assert.equal(store.get(2809).match?.roomKey, 'room-B');
  assert.equal(forwarded.length, 1);
  store.dismissArrival(2809);
});

// INCIDENT 2026-11-22: a Join that cannot put the member in the room says so
// instead of opening the app into a solo or saved game.
test('join notice: retry and gone are said plainly; everything else opens the app as before', () => {
  assert.deepEqual(joinNotice('retry', 'dew'), {
    kind: 'retry',
    message: "Couldn't join dew right now. Tap to try again."
  });
  assert.deepEqual(joinNotice('gone', 'dew'), {
    kind: 'gone',
    message: "dew isn't in there anymore. Tap to open the app anyway."
  });
  // neutral refusals, outcomes that land in the app, and unknown statuses
  for (const status of ['unavailable', 'drop-in', 'waiting', 'later', 'watch', 'not-room', undefined, 'something-new'])
    assert.equal(joinNotice(status, 'dew'), null);
});

test('accepted challenge auto-joins on passive pages and defers during games or apps', () => {
  for (const pathname of ['/', '/chat', '/users/mikey', '/explore', '/earn', '/settings']) {
    assert.equal(
      shouldDeferChallengeAutoJoin({ pathname, activeActivity: null }),
      false,
      pathname
    );
  }
  for (const pathname of ['/grammarbles', '/arena', '/app/99', '/build/12']) {
    assert.equal(
      shouldDeferChallengeAutoJoin({ pathname, activeActivity: null }),
      true,
      pathname
    );
  }
  assert.equal(
    shouldDeferChallengeAutoJoin({
      pathname: '/',
      activeActivity: { kind: 'game', id: 'grammarbles' }
    }),
    true
  );
  assert.equal(
    shouldDeferChallengeAutoJoin({
      pathname: '/chat',
      activeActivity: null,
      gameModalOpen: true
    }),
    true
  );
  assert.equal(
    shouldDeferChallengeAutoJoin({
      pathname: '/',
      activeActivity: null,
      focusSurfaceCount: 1
    }),
    true
  );
});

test('host busy waiting clears on matchJoined and sets gentle hostNote on matchCancelled', () => {
  const store = createSocialWalkupStore({ now: () => 1000 });
  store.apply({
    type: 'matchReady',
    buildId: 42,
    matchKey: 'meet-busy-1',
    mode: '1v1',
    role: 'host',
    host: kengo,
    opponent: { id: 21, username: 'mikey', profilePicUrl: null },
    challengerBusy: true
  });
  assert.equal(store.get(42).match?.challengerBusy, true);
  store.apply({ type: 'matchJoined', buildId: 42, matchKey: 'meet-busy-1' });
  assert.equal(store.get(42).match?.challengerBusy, false);
  assert.equal(store.get(42).match?.joined, true);

  store.apply({
    type: 'matchReady',
    buildId: 43,
    matchKey: 'meet-busy-2',
    mode: '1v1',
    role: 'host',
    host: kengo,
    opponent: { id: 21, username: 'mikey', profilePicUrl: null },
    challengerBusy: true
  });
  store.apply({ type: 'matchCancelled', buildId: 43, matchKey: 'meet-busy-2', byUserId: 21 });
  assert.equal(store.get(43).match, null);
  assert.equal(store.get(43).hostNote?.text, 'mikey had to go');

  const release = store.registerInlineChallengeHost(42);
  assert.equal(store.hasInlineChallengeHost(42), true);
  release();
  assert.equal(store.hasInlineChallengeHost(42), false);
});
