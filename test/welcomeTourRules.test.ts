import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clampWelcomeStopIndex,
  composeMakeIdea,
  isWelcomeBlockedSurface,
  makeTitleFor,
  orderWelcomeStops,
  resolveWelcomeStopIndex,
  stopMarks,
  topicTourData,
  topicTourIndex,
  missionGuideStops,
  missionStopReached,
  nextMissionStop,
  tourPanelPlace,
  welcomeBannerReady,
  welcomeGreetingLine,
  isBuildEditorPath,
  lumineStopFor,
  newerWelcomeTourState,
  projectOpenPrompt,
  welcomeTourButton,
  welcomeTourResumeKey,
  type WelcomeTourStop,
  letterCount,
  letterHint
} from '../src/containers/App/WelcomeTour/rules';
import { resolveWandActions } from '../src/components/SponsoredHelp/wandActions';
import { confirmOpenState, projectOpenNavState } from '../src/helpers/sponsoredHelp';
import {
  enterWelcomeFocusSurface,
  isWelcomeTourStarter,
  welcomeFocusSurfaces
} from '../src/containers/App/WelcomeTour/store';

// The welcome greeter's show/hide rules (Mikey 11-25): it never covers a
// running game or app, the Build editor, an Arena sitting or an open modal,
// and on an XP video page it never interrupts a playing video.
const clear = { modalOpen: false, focusSurfaces: 0, appRuntimeVisible: false };

test('hidden over running apps, the Build editor, sittings and modals; shown elsewhere', () => {
  for (const pathname of ['/', '/users/mina', '/videos/12', '/chat', '/build', '/build/new', '/arena', '/earn']) {
    assert.equal(isWelcomeBlockedSurface({ ...clear, pathname }), false, pathname);
  }
  for (const pathname of ['/app/2460', '/app/12/play', '/app-capture/5', '/build/123', '/build/preview/9']) {
    assert.equal(isWelcomeBlockedSurface({ ...clear, pathname }), true, pathname);
  }
  assert.equal(isWelcomeBlockedSurface({ ...clear, pathname: '/', modalOpen: true }), true);
  assert.equal(isWelcomeBlockedSurface({ ...clear, pathname: '/arena', focusSurfaces: 1 }), true);
  assert.equal(isWelcomeBlockedSurface({ ...clear, pathname: '/', appRuntimeVisible: true }), true);
});

test('an Arena sitting or a Grammarbles round registers itself while it runs', () => {
  const leave = enterWelcomeFocusSurface();
  assert.equal(welcomeFocusSurfaces.get(), 1);
  leave();
  leave();
  assert.equal(welcomeFocusSurfaces.get(), 0);
});

test('timing: a short beat on most pages; on an XP video never while it plays', () => {
  assert.equal(welcomeBannerReady({ pathname: '/', media: 'idle', msSinceLoad: 1000, msSinceMediaChange: 0 }), false);
  assert.equal(welcomeBannerReady({ pathname: '/', media: 'idle', msSinceLoad: 4500, msSinceMediaChange: 0 }), true);
  const video = (media: any, msSinceLoad: number, msSinceMediaChange = 0) =>
    welcomeBannerReady({ pathname: '/videos/77', media, msSinceLoad, msSinceMediaChange });
  assert.equal(video('playing', 600_000), false);
  assert.equal(video('ended', 100), true);
  assert.equal(video('paused', 60_000, 1000), false);
  assert.equal(video('paused', 60_000, 3500), true);
  assert.equal(video('idle', 10_000), false);
  assert.equal(video('idle', 21_000), true);
});

test('after a video the greeting acknowledges it', () => {
  const greeting = { line: 'Welcome!', afterVideoLine: 'Nice, video done.' };
  assert.equal(welcomeGreetingLine(greeting, { pathname: '/videos/3', media: 'ended' }), 'Nice, video done.');
  assert.equal(welcomeGreetingLine(greeting, { pathname: '/', media: 'ended' }), 'Welcome!');
});

const stop = (key: string): WelcomeTourStop => ({
  key,
  title: key,
  short: key,
  path: `/${key}`,
  target: key,
  lines: { zero: 'z', ciel: 'c' }
});
const stops = ['chat', 'lumine', 'apps', 'arena'].map(stop);

test('Chat comes first, unless the tour started on Chat: then it is last', () => {
  assert.deepEqual(orderWelcomeStops(stops, '/').map((s) => s.key), ['chat', 'lumine', 'apps', 'arena']);
  assert.deepEqual(orderWelcomeStops(stops, '/chat/12').map((s) => s.key), ['lumine', 'apps', 'arena', 'chat']);
  // the welcome card sits in a chat, but its tour keeps the tour's own order
  assert.deepEqual(
    orderWelcomeStops(stops, '/chat/12', { keepOrder: true }).map((s) => s.key),
    ['chat', 'lumine', 'apps', 'arena']
  );
});

test('the welcome card’s one button starts the tour, or continues it where they left off', () => {
  assert.equal(welcomeTourResumeKey({ status: 'started', stopKey: 'apps' }), 'apps');
  // Skip tour keeps the stop; a finished tour starts over
  assert.equal(welcomeTourResumeKey({ status: 'declined', stopKey: 'apps' }), 'apps');
  assert.equal(welcomeTourResumeKey({ status: 'finished', stopKey: 'arena' }), '');
  assert.equal(welcomeTourResumeKey(null), '');
  assert.deepEqual(welcomeTourButton({ guideName: 'Zero', stops, resumeKey: '' }), {
    label: 'Start the tour with Zero',
    progress: ''
  });
  // still on the first stop: nothing to continue yet
  assert.equal(welcomeTourButton({ guideName: 'Ciel', stops, resumeKey: 'chat' }).label, 'Start the tour with Ciel');
  assert.deepEqual(welcomeTourButton({ guideName: 'Ciel', stops, resumeKey: 'apps' }), {
    label: 'Continue the tour with Ciel',
    progress: '3 of 4'
  });
  // a stop this tour doesn't have (an older stop key): start
  assert.equal(welcomeTourButton({ guideName: 'Zero', stops, resumeKey: 'videos' }).progress, '');
});

test('the strip marks done, skipped, current and upcoming; a replay keeps its done mark elsewhere', () => {
  assert.deepEqual(stopMarks({ stops, index: 1, done: ['chat'], skipped: ['apps'] }), [
    'done',
    'current',
    'skipped',
    'upcoming'
  ]);
  // jumped back to Chat (done): it is the current one now
  assert.deepEqual(stopMarks({ stops, index: 0, done: ['chat', 'lumine'], skipped: [] }), [
    'current',
    'done',
    'upcoming',
    'upcoming'
  ]);
});

test('"What do you want to make?" turns the choices into Lumine’s idea, never empty', () => {
  assert.equal(composeMakeIdea({ ideas: ['a game', 'a puzzle game'], own: '', extra: '' }), 'Make a puzzle game.');
  assert.equal(
    composeMakeIdea({ ideas: ['a game'], own: 'a cat that runs on rooftops', extra: 'With rain.' }),
    'Make a cat that runs on rooftops. With rain.'
  );
  assert.equal(composeMakeIdea({ ideas: [], own: 'Build a flashcard app', extra: '' }), 'Build a flashcard app.');
  assert.equal(composeMakeIdea({ ideas: [], own: '', extra: '' }), '');
  assert.equal(makeTitleFor({ labels: ['Game', 'Puzzle'], own: '' }), 'My first game');
  assert.equal(makeTitleFor({ labels: [], own: 'a cat that runs on rooftops at night' }), 'a cat that runs on');
});

test('the "Show me around Twinkle" chip opens the scripted tour', () => {
  assert.equal(isWelcomeTourStarter('Show me around Twinkle'), true);
  assert.equal(isWelcomeTourStarter(' show me around twinkle '), true);
  assert.equal(isWelcomeTourStarter('Find me a fun app'), false);
});

test('resume (#4): a finished run starts over; a skipped or open run continues at its stop', () => {
  assert.equal(welcomeTourResumeKey({ status: 'finished', runStatus: 'skipped', stopKey: 'apps' }), 'apps');
  assert.equal(welcomeTourResumeKey({ status: 'declined', runStatus: 'finished', stopKey: 'arena' }), '');
  assert.equal(welcomeTourResumeKey({ status: 'started', runStatus: 'active', stopKey: 'words' }), 'words');
});

test('progress (#3): the newer confirmed state wins, and only for its own account', () => {
  const server = { status: 'started', stopKey: 'words', runId: 2, runSeq: 3 };
  // this tab's confirmed answer is older (a lagging step): the server's wins
  assert.equal(newerWelcomeTourState(server, { ...server, stopKey: 'chat', runSeq: 1, userId: 7 }, 7)!.stopKey, 'words');
  // progress made on another device reached the server: it wins
  assert.equal(newerWelcomeTourState({ ...server, runSeq: 9, stopKey: 'arena' }, { ...server, userId: 7 }, 7)!.stopKey, 'arena');
  // a later run beats any step of an earlier one
  assert.equal(newerWelcomeTourState(server, { status: 'started', stopKey: 'chat', runId: 3, runSeq: 0, userId: 7 }, 7)!.runId, 3);
  // another account signed in on this tab never resumes from it
  assert.equal(newerWelcomeTourState(server, { ...server, runSeq: 99, stopKey: 'arena', userId: 8 }, 7), server);
});

test('money (#2): opening a project sends Lumine the idea only on Twinkle’s unused free run', () => {
  assert.equal(projectOpenPrompt({ idea: 'Make a game.', autoStart: true }), 'Make a game.');
  assert.equal(projectOpenPrompt({ idea: 'Make a game.', lumineRunSponsored: true }), 'Make a game.');
  // the free claim failed or the run is used: open without starting anything
  assert.equal(projectOpenPrompt({ idea: 'Make a game.', autoStart: false }), '');
  assert.equal(projectOpenPrompt({ idea: 'Make a game.' }), '');
  assert.equal(projectOpenPrompt(null), '');
});

test('first project (#1): the Lumine stop follows the server; an older API never offers a build', () => {
  const project = { buildId: 4, title: 'My First Game', idea: 'Make a game.', autoStart: true };
  assert.deepEqual(lumineStopFor({ lumineStop: { kind: 'card_waiting', requestId: 3 } }, null), {
    kind: 'card_waiting',
    requestId: 3
  });
  // older API: the card's project, never auto-starting; otherwise nothing to press
  assert.deepEqual(lumineStopFor({}, project), { kind: 'project', project: { ...project, autoStart: false } });
  assert.deepEqual(lumineStopFor({}, null), { kind: 'readonly' });
  assert.equal(isBuildEditorPath('/build/12'), true);
  assert.equal(isBuildEditorPath('/build'), false);
});

test('wand actions: the main button always; chapters and backup only when configured', () => {
  const fallback = { mainAction: { label: 'Do all of these', runs: 'all' as const } };
  assert.deepEqual(resolveWandActions(undefined, fallback), fallback);
  // one chapter is no chapters; an empty backup takes no room
  assert.deepEqual(
    resolveWandActions({ mainAction: { label: 'Go', runs: 'all' }, chapters: [{ id: 'a', label: 'A' }], backup: { label: ' ', action: 'decline' } }, fallback),
    { mainAction: { label: 'Go', runs: 'all' } }
  );
  const full = resolveWandActions(
    {
      mainAction: { label: 'Start the tour with Zero', runs: 'all' },
      chaptersTitle: 'Take the tour with Zero:',
      chapters: [{ id: 'chat', label: 'Chat' }, { id: 'lumine', label: 'Make it with Lumine' }],
      backup: { label: 'Maybe later', action: 'decline' }
    },
    fallback
  );
  assert.equal(full.chapters!.length, 2);
  assert.equal(full.backup!.label, 'Maybe later');
});

test('money: an idea not sent waits unsent in the box, with the server’s plain line when given', () => {
  assert.deepEqual(projectOpenNavState({ idea: 'Make a game.', autoStart: true }), { initialPrompt: 'Make a game.' });
  assert.deepEqual(projectOpenNavState({ idea: 'Make a game.' }), { initialDraft: 'Make a game.' });
  assert.equal(projectOpenNavState({}), undefined);
  // Confirm on a welcome build that turned out not to be free
  assert.deepEqual(confirmOpenState({ initialPrompt: '', draft: 'Make a game.', notice: 'Not free.' }), {
    initialDraft: 'Make a game.',
    initialNotice: 'Not free.'
  });
  assert.deepEqual(confirmOpenState({ initialPrompt: 'Make a game.' }), { initialPrompt: 'Make a game.' });
});

test('3-stop tours: out-of-range legacy indices and removed stop keys clamp cleanly onto Stop 3', () => {
  const studentStops = ['chat', 'lumine', 'play'].map(stop);
  const teacherStops = ['my_classes', 'class_game', 'practice'].map(stop);

  // Starting on /chat still moves Chat to the end of the 3-stop student tour
  assert.deepEqual(
    orderWelcomeStops(studentStops, '/chat/12').map((s) => s.key),
    ['lumine', 'play', 'chat']
  );
  // Teacher tour has no Chat stop, so its 3-stop order stays unchanged on /chat
  assert.deepEqual(
    orderWelcomeStops(teacherStops, '/chat/12').map((s) => s.key),
    ['my_classes', 'class_game', 'practice']
  );

  // Out-of-range numeric indices (e.g. >= 3 from old 6-9 stop tours) clamp to [0, length - 1]
  assert.equal(clampWelcomeStopIndex(3, 3), 2);
  assert.equal(clampWelcomeStopIndex(5, 3), 2);
  assert.equal(clampWelcomeStopIndex(8, 3), 2);
  assert.equal(clampWelcomeStopIndex(-2, 3), 0);
  assert.equal(clampWelcomeStopIndex(Number.NaN, 3), 0);
  assert.equal(clampWelcomeStopIndex(4, 0), 0);

  // stopMarks clamps an out-of-range index onto the last stop cleanly
  assert.deepEqual(stopMarks({ stops: studentStops, index: 5, done: ['chat', 'lumine'], skipped: [] }), [
    'done',
    'done',
    'current'
  ]);

  // Legacy student stop keys clamp cleanly onto Stop 3 ('play'), even when reordered on /chat
  for (const legacy of ['apps', 'words', 'grammarbles', 'arena']) {
    assert.equal(resolveWelcomeStopIndex(studentStops, legacy), 2, legacy);
    assert.deepEqual(welcomeTourButton({ guideName: 'Ciel', stops: studentStops, resumeKey: legacy }), {
      label: 'Continue the tour with Ciel',
      progress: '3 of 3'
    });
  }
  const reorderedStudent = orderWelcomeStops(studentStops, '/chat/12');
  assert.equal(resolveWelcomeStopIndex(reorderedStudent, 'arena'), 1);

  // Legacy teacher stop keys clamp cleanly onto Stop 3 ('practice')
  for (const legacy of ['chat', 'words', 'grammarbles', 'arena', 'apps', 'rewards', 'videos']) {
    assert.equal(resolveWelcomeStopIndex(teacherStops, legacy), 2, legacy);
    assert.deepEqual(welcomeTourButton({ guideName: 'Zero', stops: teacherStops, resumeKey: legacy }), {
      label: 'Continue the tour with Zero',
      progress: '3 of 3'
    });
  }

  // Cross-variant / unknown keys stay unresolved so the button cleanly offers Start
  assert.equal(resolveWelcomeStopIndex(studentStops, 'videos'), -1);
  assert.equal(resolveWelcomeStopIndex(studentStops, 'my_classes'), -1);
  assert.equal(resolveWelcomeStopIndex(teacherStops, 'lumine'), -1);
  assert.equal(resolveWelcomeStopIndex(studentStops, 'bogus'), -1);
  assert.deepEqual(welcomeTourButton({ guideName: 'Zero', stops: studentStops, resumeKey: 'videos' }), {
    label: 'Start the tour with Zero',
    progress: ''
  });
});

test('a topic tour moves on with what the member does, and its questions are not free', () => {
  const lines = { zero: 'z', ciel: 'c' };
  const stops = [
    { key: 'a', title: 'A', short: 'A', path: '/x', target: 'box', lines, doneWhen: 'monster' },
    { key: 'b', title: 'B', short: 'B', path: '/x', target: 'monster', lines, doneWhen: 'battle' }
  ] as WelcomeTourStop[];
  const showing = (...targets: string[]) => (target: string) => targets.includes(target);
  assert.equal(topicTourIndex(stops, 0, showing()), 0);
  assert.equal(topicTourIndex(stops, 0, showing('monster')), 1);
  assert.equal(topicTourIndex(stops, 1, showing('monster')), 1);
  // a newly discovered word can go straight into its battle
  assert.equal(topicTourIndex(stops, 0, showing('battle')), 2);
  const topic = { greeting: { line: 'hi', finishTitle: 'Done!', finishLine: lines }, stops };
  const data = { free: { build: true, card: true, talk: 'free' }, tour: { greeting: { line: 'welcome' }, stops: [] } } as any;
  const shown = topicTourData(data, topic, true);
  assert.equal(shown.free.talk, 'none');
  assert.equal(shown.tour.greeting.finishTitle, 'Done!');
  assert.equal(topicTourData(data, topic, false).tour.greeting.finishTitle, 'That’s the tour!');
  assert.equal(data.free.talk, 'free');
});

test('a mission guide starts at the pressed task, and only the server ends a task', () => {
  const stop = (key: string, task: string, doneWhen?: string) => ({ key, task, doneWhen }) as unknown as WelcomeTourStop;
  const all = [stop('find', 'comment', 'box'), stop('write', 'comment', 'gone'), stop('own', 'subject'), stop('later', 'new')];
  const tasks = [
    { key: 'comment', count: 1, goal: 1 },
    { key: 'subject', count: 0, goal: 1 }
  ];
  const mine = missionGuideStops(all, tasks, 'subject');
  assert.deepEqual([mine.stops.map((one) => one.key), mine.startAt, mine.done], [['find', 'write', 'own'], 2, ['comment']]);
  // a task the guide has no words for just opens its page
  assert.equal(missionGuideStops(all, tasks, 'other').startAt, -1);
  assert.equal(missionStopReached(all, 0, () => false), 0);
  assert.equal(missionStopReached(all, 0, (target) => target === 'box'), 1);
  // the page alone never leaves the task
  assert.equal(missionStopReached(all, 0, () => true), 1);
  assert.equal(missionStopReached(all, 1, () => true), 1);
  assert.equal(nextMissionStop(mine.stops, ['comment']), 2);
  assert.equal(nextMissionStop(mine.stops, ['subject']), 0);
  assert.equal(nextMissionStop(mine.stops, ['comment', 'subject']), -1);
});

test('the letter bar counts like the server, and says what is left', () => {
  assert.equal(letterCount('  hi there \n'), 8);
  assert.equal(letterCount('👍👍'), 2);
  assert.equal(letterHint(0, 20), '20 letters or more');
  assert.equal(letterHint(12, 20), '8 more letters');
  assert.equal(letterHint(19, 20), '1 more letter');
  assert.equal(letterHint(20, 20), 'Ready to post!');
});

test('the tour panel leaves what it points at, and slims over a question when moving would not uncover it', () => {
  const box = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom });
  const usual = box(24, 60, 464, 321);
  const other = box(24, 516, 464, 776);
  assert.equal(tourPanelPlace(box(190, 145, 710, 433), usual, other, true), 'other');
  assert.equal(tourPanelPlace(box(600, 189, 868, 253), usual, other, false), 'usual');
  // a phone on its side: neither place is clear
  const sideways = [box(162, 60, 578, 317), box(8, 8, 732, 194), box(8, 172, 732, 367)] as const;
  assert.equal(tourPanelPlace(...sideways, false), 'usual');
  assert.equal(tourPanelPlace(...sideways, true), 'slim');
});
