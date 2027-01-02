import assert from 'node:assert/strict';
import test from 'node:test';
import {
  answerVerdict,
  applyEvent,
  BattleMeter,
  cardBanner,
  cardTier,
  computePromptRevealDelayMs,
  computeQuestionWindowMs,
  eventHoldMs,
  eventLine,
  formatRightAnswer,
  heartSlots,
  hpBand,
  pickMissedClaimReasons,
  revealHoldDurationMs,
  turnFlagText,
  huntTip,
  openingTip,
  heartsText,
  lastWordAftermath,
  lastWordDanger,
  survivorLines
} from '../src/containers/Chat/Body/Collect/Vocabulary/WordBattle/turns';

const meter: BattleMeter = {
  mhp: 8,
  mmax: 8,
  php: 6,
  pmax: 6,
  focus: 0,
  turn: 'player',
  questionsLeft: 5,
  maxQuestions: 5,
  firstBattle: false,
  plain: false
};
const card = (quality: string, level = 1) => ({ id: 1, word: 'swift', quality, level, imagePath: null });

test('hearts draw full, half and empty from half-hearts; the HP bar changes colour by share', () => {
  assert.deepEqual(heartSlots(6, 6), ['full', 'full', 'full']);
  assert.deepEqual(heartSlots(3, 6), ['full', 'half', 'empty']);
  assert.deepEqual(heartSlots(0, 6), ['empty', 'empty', 'empty']);
  assert.equal(hpBand(8, 8), 'high');
  assert.equal(hpBand(4, 8), 'mid');
  assert.equal(hpBand(2, 8), 'low');
});

test('events move the meters as they play: damage, parry/counter damage and hits', () => {
  let m = applyEvent(meter, { kind: 'attack', damage: 5, crit: false, endure: false, focusBonus: 0 });
  assert.equal(m.mhp, 3);
  m = applyEvent(m, { kind: 'card', job: 'defense', card: card('elite'), match: 'synonym', matchedWord: 'brisk', outcome: 'parry', damage: 2 });
  assert.equal(m.mhp, 1);
  m = applyEvent(m, { kind: 'hit', halfHearts: 3, softened: false });
  assert.equal(m.php, 3);
  assert.equal(applyEvent(m, { kind: 'dodge' }), m);
});

test('a card banner names what it did and why it showed up', () => {
  const block = cardBanner({ kind: 'card', job: 'defense', card: card('rare'), match: 'synonym', matchedWord: 'brisk', outcome: 'block' });
  assert.equal(block.title, 'Your SWIFT card blocks!');
  assert.equal(block.why, 'SWIFT ~ BRISK · synonym');
  const exact = cardBanner({ kind: 'card', job: 'attack', card: { ...card('common'), word: 'brisk' }, match: 'exact', matchedWord: 'brisk', outcome: 'boost' });
  assert.equal(exact.why, 'Same word as BRISK');
  assert.equal(cardTier(card('legendary')), 'elite');
  assert.equal(cardTier(card('common', 6)), 'black');
});

test('every event has a line; a card pop-up holds long enough for its animation', () => {
  const events: any[] = [
    { kind: 'attack', damage: 3, crit: true, endure: false, focusBonus: 0 },
    { kind: 'attack', damage: 3, crit: false, endure: true, focusBonus: 0 },
    { kind: 'glancing', damage: 2, endure: false },
    { kind: 'miss', timedOut: true },
    { kind: 'dodge' },
    { kind: 'hit', halfHearts: 1, softened: true },
    { kind: 'standing' },
    { kind: 'rest' },
    ...['boost', 'miss', 'block', 'parry', 'counter', 'fail'].map((outcome) => ({
      kind: 'card', job: 'defense', card: card('rare'), match: 'related', matchedWord: 'brisk', outcome
    }))
  ];
  for (const event of events) {
    const line = eventLine(event, { word: 'ubiquitous', attacker: 'brisk', focus: 1 });
    assert.ok(line && line.length > 5, JSON.stringify(event));
  }
  assert.match(eventLine(events[1], { word: 'ubiquitous', focus: 1 })!, /UBIQUITOUS endures/);
  assert.match(eventLine(events[5], { word: 'ubiquitous', attacker: 'brisk', focus: 0 })!, /BRISK hits you/);
  assert.ok(eventHoldMs(events[12]) >= 2400);
});

test('the turn flag fits a phone', () => {
  assert.equal(turnFlagText('player', 'ubiquitous'), 'YOUR TURN');
  assert.equal(turnFlagText('monster', 'brisk'), "BRISK'S TURN");
  assert.equal(turnFlagText('monster', 'incomprehensibilities'), 'ITS TURN');
});

// Defense rules 2 (11-24): the card's move depends on its match and your answer.
test('defense moves: parry, counter + stun, block (half or none) each say what happened', () => {
  const def = (outcome: string, extra: Record<string, unknown> = {}) =>
    ({ kind: 'card', job: 'defense', card: card('rare'), match: 'synonym', matchedWord: 'brisk', outcome, ...extra }) as any;
  const line = (event: any) => eventLine(event, { word: 'ubiquitous', attacker: 'brisk', focus: 1 })!;
  assert.match(line(def('parry', { damage: 2 })), /Parried! SWIFT turns the blow and strikes back/);
  assert.match(line(def('counter', { damage: 4, stun: true, match: 'exact' })), /Counter!/);
  assert.match(line(def('block', { reduced: true })), /catches part of the blow/);
  assert.match(line(def('block')), /Not a scratch/);
  assert.match(line({ kind: 'hit', halfHearts: 1, softened: false, blocked: true }), /half the hit/);
  assert.match(line({ kind: 'stun' }), /UBIQUITOUS is seeing stars! It loses its next turn/);
  assert.equal(cardBanner(def('block', { reduced: true })).title, 'Your SWIFT card softens the blow!');
  assert.equal(cardBanner(def('counter', { stun: true })).title, 'Your SWIFT card counters and stuns!');
  // The stun shows on the meter as it plays; the free strike has its flag.
  assert.equal(applyEvent(meter, { kind: 'stun' }).stunned, true);
  assert.equal(turnFlagText('player', 'ubiquitous', true), 'FREE STRIKE!');
  assert.equal(turnFlagText('player', 'ubiquitous'), 'YOUR TURN');
  assert.ok(eventHoldMs({ kind: 'stun' }) >= 1200);
});

test('an older API (no stun or reduced fields) still reads as before', () => {
  const old = { kind: 'card', job: 'defense', card: card('elite'), match: 'family', matchedWord: 'brisk', outcome: 'counter', damage: 4 } as any;
  assert.equal(eventLine(old, { word: 'ubiquitous', focus: 0 }), 'Its own attack, sent straight back!');
  assert.equal(cardBanner(old).title, 'Your SWIFT card counters!');
  assert.equal(applyEvent(meter, old).stunned, undefined);
});

test('a counter-KO has its own line', async () => {
  const { cardKoLine } = await import('../src/containers/Chat/Body/Collect/Vocabulary/WordBattle/turns');
  const ev = (outcome: string) => ({ kind: 'card', job: 'defense', card: card('rare'), match: 'exact', matchedWord: 'brisk', outcome, damage: 5 }) as any;
  assert.match(cardKoLine(ev('counter'), 'ubiquitous'), /Counter K\.O\.! UBIQUITOUS/);
  assert.match(cardKoLine(ev('parry'), 'ubiquitous'), /Parry K\.O\.!/);
});

test('answerVerdict shows concise rationale on miss, timeout lead, and stays quiet on correct', () => {
  const miss = answerVerdict({
    correct: false,
    rightAnswer: 'polish',
    rationale: 'Both mean rubbing a surface until it shines.',
    events: [{ kind: 'miss', timedOut: false }],
    side: 'player'
  });
  assert.equal(miss.text, '✗ Not this time. Answer: polish. So your attack missed.');
  assert.equal(miss.rationale, 'Both mean rubbing a surface until it shines.');

  const timeout = answerVerdict({
    correct: false,
    timedOut: true,
    rightAnswer: '',
    rationale: 'That’s what “buffoon” means, not “buff”.',
    events: [{ kind: 'miss', timedOut: true }],
    side: 'player'
  });
  assert.match(timeout.text, /^⏱ Time's up\./);
  assert.equal(timeout.rationale, 'That’s what “buffoon” means, not “buff”.');

  const hit = answerVerdict({
    correct: true,
    rightAnswer: 'polish',
    rationale: 'Should not show on correct.',
    events: [{ kind: 'attack', damage: 4, crit: false, endure: false, focusBonus: 0 }],
    side: 'player'
  });
  assert.equal(hit.rationale, undefined);
});

test('pickMissedClaimReasons surfaces only missed claims, caps mobile/desktop counts, and handles timeout and 1-claim defend', () => {
  const reasons = [
    'It’s true: “buff” can mean this.',
    'That’s what “buffoon” means, not “buff”.',
    'That’s what “lantern” means, not “buff”.'
  ];
  // Two missed claims: desktop caps at 2, mobile caps at 1.
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 3,
      claimPicks: [true, true, true],
      answers: [true, false, false],
      claimReasons: reasons,
      maxShown: 2
    }),
    { 1: reasons[1], 2: reasons[2] }
  );
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 3,
      claimPicks: [true, true, true],
      answers: [true, false, false],
      claimReasons: reasons,
      maxShown: 1
    }),
    { 1: reasons[1] }
  );
  // Timeout (all null picks): shows only the first available reason, not all three.
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 3,
      claimPicks: [null, null, null],
      answers: [true, false, false],
      claimReasons: reasons,
      maxShown: 2
    }),
    { 0: reasons[0] }
  );
  // Partial-pick timeout: Claim 0 was answered RIGHT, then time ran out before Claims 1-2.
  // Must show reasons ONLY for unpicked claims (1 / 2), NEVER Claim 0 which the player got right.
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 3,
      claimPicks: [true, null, null],
      answers: [true, false, false],
      claimReasons: reasons,
      maxShown: 2,
      timedOut: true
    }),
    { 1: reasons[1], 2: reasons[2] }
  );
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 3,
      claimPicks: [true, null, null],
      answers: [true, false, false],
      claimReasons: reasons,
      maxShown: 1,
      timedOut: true
    }),
    { 1: reasons[1] }
  );
  // 1-claim monster defend turn with stale 3-slot picks array loops only over claimCount (1).
  assert.deepEqual(
    pickMissedClaimReasons({
      claimCount: 1,
      claimPicks: [false, null, null],
      answers: [true],
      claimReasons: [reasons[0]],
      maxShown: 2
    }),
    { 0: reasons[0] }
  );
});

test('formatRightAnswer formats 1-claim truefalse, multi-claim truefalse, choices, and bee spellings', () => {
  assert.equal(formatRightAnswer({ choices: undefined }, { answers: [false] }), 'FALSE');
  assert.equal(formatRightAnswer({ choices: undefined }, { answers: [true] }), 'TRUE');
  assert.equal(
    formatRightAnswer({ choices: undefined }, { answers: [true, false, true] }),
    'TRUE · FALSE · TRUE'
  );
  assert.equal(
    formatRightAnswer({ choices: ['first', 'second', 'third', 'fourth'] }, { correctIndex: 2 }),
    'third'
  );
  assert.equal(formatRightAnswer({ choices: undefined }, { spelling: 'undigestible' }), 'undigestible');
  assert.equal(formatRightAnswer(null, null), '');
});

test('revealHoldDurationMs scales by text length, returns 0 on correct, and respects serverHoldMs cap', () => {
  assert.equal(revealHoldDurationMs({ correct: true, text: 'hello' }), 0);
  assert.equal(revealHoldDurationMs({ correct: false, text: '' }), 0);
  assert.equal(revealHoldDurationMs({ correct: false, text: 'short' }), 1800);
  assert.equal(revealHoldDurationMs({ correct: false, text: 'x'.repeat(100) }), 3200);
  assert.equal(revealHoldDurationMs({ correct: false, text: 'x'.repeat(100), serverHoldMs: 2400 }), 2400);
});

test('computeQuestionWindowMs anchors visible countdown to wall-clock delivery time', () => {
  const t0 = 1_700_000_000_000;
  // Normal visible intro within revealDelayMs + introAllowanceMs stays full 100%
  assert.equal(
    computeQuestionWindowMs({
      timeLimitMs: 15000,
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 2200,
      introAllowanceMs: 1000
    }),
    15000
  );
  // Tab hidden 10s during intro typing shrinks visible bar honestly
  assert.equal(
    computeQuestionWindowMs({
      timeLimitMs: 15000,
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 10500,
      introAllowanceMs: 1000
    }),
    7000
  );
  // Tab hidden past entire timeLimitMs drops to 0 (no fake 3000ms floor)
  assert.equal(
    computeQuestionWindowMs({
      timeLimitMs: 15000,
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 25000,
      introAllowanceMs: 1000
    }),
    0
  );
  // Resumed question (introAllowanceMs = 0) subtracts elapsed time past revealDelayMs
  assert.equal(
    computeQuestionWindowMs({
      timeLimitMs: 15000,
      revealDelayMs: 1500,
      deliveredAtMs: t0 - 5000,
      nowMs: t0 + 1000,
      introAllowanceMs: 0
    }),
    10500
  );
});

test('computePromptRevealDelayMs preserves prompt-first pause on Q0/telegraph and skips when wall-clock burned', () => {
  const t0 = 1_700_000_000_000;
  // Q0 visible after 3.8s of opening encounter + commandLine still gets full 1100ms prompt pause
  assert.equal(
    computePromptRevealDelayMs({
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 3800,
      introAllowanceMs: 4200,
      speed: 1
    }),
    1100
  );
  // Telegraph Q_{N+1} after 2.1s of warning line still gets full 1100ms prompt pause
  assert.equal(
    computePromptRevealDelayMs({
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 2100,
      introAllowanceMs: 2400,
      speed: 1
    }),
    1100
  );
  // Tab hidden 10s during intro typing skips redundant reveal wait (0ms)
  assert.equal(
    computePromptRevealDelayMs({
      revealDelayMs: 1500,
      deliveredAtMs: t0,
      nowMs: t0 + 10000,
      introAllowanceMs: 1600,
      speed: 1
    }),
    0
  );
  // Resumed question skips reveal wait immediately
  assert.equal(
    computePromptRevealDelayMs({
      revealDelayMs: 1500,
      deliveredAtMs: t0 - 2000,
      nowMs: t0 + 500,
      resumedAgoMs: 2000,
      introAllowanceMs: 0,
      speed: 1
    }),
    0
  );
});

test('held card feedback keeps the original attack effect and reports real prevention', () => {
  const context = { word: 'wave', focus: 0 };
  const line = eventLine({kind:'attack',damage:6,crit:true,focusBonus:0,endure:false,heldDamage:1},context);
  assert.match(line!,/critical/i);
  assert.match(line!,/\+1 damage/);
  assert.match(eventLine({kind:'hit',halfHearts:1,softened:false,heldGuard:true},context)!,/half a heart/);
});

test('a streak monster says why and by how much in one short line', () => {
  assert.equal(huntTip({ level: 'spark', hp: 2, time: 1 }), 'Win streak: +2 HP.');
  assert.equal(huntTip({ level: 'mythic', hp: 6, time: 0.5 }), 'Win streak: +6 HP, 50% less time.');
  assert.equal(huntTip({ level: 'fortune', hp: 5, time: 0.65, manyToday: true }), '30+ battles today: +5 HP, 35% less time.');
  assert.equal(huntTip({ level: 'spark', hp: 0, time: 1 }), '');
});

test('a parry moves both meters and says what happened', () => {
  const meter = { mhp: 5, mmax: 6, php: 6, pmax: 6, focus: 0 } as any;
  const hit = { kind: 'parry', correct: true, damage: 2 } as const;
  const miss = { kind: 'parry', correct: false, timedOut: true, halfHearts: 2, healed: 1 } as const;
  assert.equal(applyEvent(meter, hit).mhp, 3);
  assert.deepEqual([applyEvent(meter, miss).mhp, applyEvent(meter, miss).php], [6, 4]);
  assert.match(eventLine(hit, { word: 'wave', focus: 0 })!, /WAVE back for 2/);
  assert.match(eventLine(miss, { word: 'wave', focus: 0 })!, /Too slow!.*recovers 1 HP/);
});

test('a last word: right ends it, a miss is its desperation attack, and the danger is said first', () => {
  const meter = { mhp: 0, mmax: 8, php: 6, pmax: 6, focus: 0, lastWord: 'waiting' } as any;
  const right = { kind: 'last_word', correct: true } as const;
  const miss = { kind: 'last_word', correct: false, halfHearts: 5, healed: 2 } as const;
  assert.deepEqual([applyEvent(meter, right).mhp, applyEvent(meter, right).php], [0, 6]);
  assert.deepEqual([applyEvent(meter, miss).mhp, applyEvent(meter, miss).php, applyEvent(meter, miss).lastWord], [2, 1, 'missed']);
  assert.match(eventLine(miss, { word: 'wave', focus: 0, php: 1 })!, /DESPERATION ATTACK! WAVE leaves you on half a heart/);
  assert.match(eventLine(miss, { word: 'wave', focus: 0, php: 0 })!, /knocks you out/);
  assert.match(eventLine({ ...miss, shielded: true }, { word: 'wave', focus: 0, php: 4 })!, /Feather holds. You have 2 hearts left/);
  assert.match(lastWordDanger({ php: 6, questionsLeft: 1 }).line, /^Miss it and you drop to half a heart!$/);
  assert.match(lastWordDanger({ php: 6, questionsLeft: 0 }).line, /No questions are left, so it would get away/);
  assert.match(lastWordDanger({ php: 1, questionsLeft: 0 }).line, /knocked out/);
  assert.match(lastWordDanger({ php: 6, shielded: true }).line, /lose 1 heart/);
  assert.match(lastWordDanger({ php: 1, shielded: true }).line, /leaves you half a heart/);
  assert.match(lastWordAftermath({ php: 1, mhp: 2, questionsLeft: 1 }, 'wave'), /half a heart. WAVE has 2 HP. Finish it!/);
  assert.match(lastWordAftermath({ php: 1, mhp: 2, questionsLeft: 0 }, 'wave'), /no questions left. WAVE gets away/);
  // The server says it is over, whatever the count of questions says.
  assert.match(lastWordAftermath({ php: 1, mhp: 2, questionsLeft: 1, status: 'lost' }, 'wave'), /WAVE gets away/);
  assert.match(survivorLines({ php: 1 }).line, /won on half a heart/);
  assert.deepEqual([1, 2, 3, 4, 5].map(heartsText), ['half a heart', '1 heart', '1½ hearts', '2 hearts', '2½ hearts']);
  assert.match(openingTip(meter), /last word/);
  assert.equal(openingTip({ ...meter, lastWord: undefined }), '');
});
