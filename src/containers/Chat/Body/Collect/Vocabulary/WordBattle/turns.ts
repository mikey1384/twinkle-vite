// Word battles v2 (twinkle-api helpers/wordBattle/engine.ts, Mikey 11-24): the
// turn-based battle as the server reports it. The browser never decides
// anything: every roll (crit, block, a card showing up) happened on the
// server, and each answer returns the events to play in order. This file
// turns those events into battle lines and timings; BattleScreen plays them.
// Older API servers send no `engine`: the screen then plays engine 1.
import { pick } from './lines';
import { BattleFlowMeter } from './battleFlow';

export interface BattleCardView {
  id: number;
  word: string;
  quality: string;
  level: number;
  imagePath: string | null;
}

export type CardMatch = 'exact' | 'family' | 'synonym' | 'related' | 'kindred';
export type AttackTier = 'escaped' | 'beaten' | 'seen' | 'site';

export type BattleEvent =
  | {
      kind: 'card';
      job: 'attack' | 'defense';
      card: BattleCardView;
      match: CardMatch;
      matchedWord: string;
      outcome: 'boost' | 'miss' | 'block' | 'parry' | 'counter' | 'fail';
      damage?: number;
      // Defense rules 2 (11-24): an exact card's counter also stunned the
      // monster; a block that only halved the hit (a 'hit' event follows).
      stun?: boolean;
      reduced?: boolean;
    }
  | {
      kind: 'attack';
      damage: number;
      crit: boolean;
      endure: boolean;
      focusBonus: number;
      heldDamage?: number;
      overdrive?: boolean;
      momentumBonus?: number;
      staggered?: boolean;
      swift?: boolean;
      weaknessHit?: boolean;
    }
  | { kind: 'glancing'; damage: number; endure: boolean }
  | { kind: 'miss'; timedOut: boolean }
  | { kind: 'dodge'; swift?: boolean }
  // blocked: a card's block took half of this hit.
  | {
      kind: 'hit';
      halfHearts: number;
      softened: boolean;
      heldGuard?: boolean;
      blocked?: boolean;
      telegraphed?: boolean;
      moveName?: string;
    }
  | { kind: 'guard_break'; weakHit: boolean; focusGained: boolean }
  | { kind: 'counter_break'; moveName: string; damage: number; swift?: boolean }
  // A surprise parry: right hits back; a miss costs a heart and heals it.
  // A regular's last word: right ends it; a miss is its desperation attack
  // (shielded: an Aegis Feather took most of it).
  | { kind: 'last_word'; correct: boolean; timedOut?: boolean; halfHearts?: number; healed?: number; shielded?: boolean }
  | { kind: 'parry'; correct: boolean; timedOut?: boolean; damage?: number; halfHearts?: number; healed?: number }
  // The monster is dazed: its next turn is your free strike.
  | { kind: 'stun' }
  | { kind: 'standing' }
  | { kind: 'rest' };

export interface BattleMeter {
  mhp: number;
  mmax: number;
  php: number;
  pmax: number;
  focus: number;
  turn: 'player' | 'monster' | null;
  questionsLeft: number;
  maxQuestions: number;
  firstBattle: boolean;
  plain: boolean;
  // Defense rules 2: the monster is dazed (older servers leave it out).
  stunned?: boolean;
  // A win streak's harder monster (absent on a normal one).
  hunt?: { level: string; hp: number; time: number; manyToday?: boolean };
  // A regular's monster has a last word at 0 HP ('missed': its desperation
  // attack landed).
  lastWord?: 'waiting' | 'said' | 'missed';
  // Battle Flow Big Wins: server-tracked Momentum, Boss Guard & Stagger state.
  flow?: BattleFlowMeter;
}

export const FOCUS_CAP = 2;

// The source tag on the DEFEND window: where the monster's word came from.
export const TIER_TAGS: Record<AttackTier, string> = {
  escaped: 'ESCAPED · YOUR DEN',
  beaten: 'BEATEN · YOUR DEN',
  seen: 'A WORD YOU MET',
  site: 'A COMMON WORD'
};

export const MATCH_LABELS: Record<CardMatch, string> = {
  exact: 'same word',
  family: 'word family',
  synonym: 'synonym',
  related: 'related',
  kindred: 'kindred word'
};

export type CardTier = 'common' | 'elite' | 'black';
export function cardTier(card: { quality?: string; level?: number }): CardTier {
  if (Number(card.level) === 6) return 'black';
  if (card.quality === 'elite' || card.quality === 'legendary') return 'elite';
  return 'common';
}

// The banner under a card: what it did, and why it showed up (the match
// teaches: SWIFT ~ BRISK · synonym; the pixel font has no ≈).
export function cardBanner(event: Extract<BattleEvent, { kind: 'card' }>) {
  const C = event.card.word.toUpperCase();
  const M = event.matchedWord.toUpperCase();
  const verb: Record<typeof event.outcome, string> = {
    boost: 'powers up your strike!',
    miss: 'glows... but the strike misses.',
    block: event.reduced ? 'softens the blow!' : 'blocks!',
    parry: 'parries!',
    counter: event.stun ? 'counters and stuns!' : 'counters!',
    fail: 'tries to block...'
  };
  return {
    title: `Your ${C} card ${verb[event.outcome]}`,
    why: event.match === 'exact' || C === M ? `Same word as ${M}` : `${C} ~ ${M} · ${MATCH_LABELS[event.match]}`
  };
}

// Hearts as the HUD draws them: full, half or empty, from half-hearts.
export function heartSlots(php: number, pmax: number): Array<'full' | 'half' | 'empty'> {
  return Array.from({ length: Math.ceil(pmax / 2) }, (_, i) => {
    const left = php - i * 2;
    return left >= 2 ? 'full' : left === 1 ? 'half' : 'empty';
  });
}

// The HP bar's colour band.
export function hpBand(mhp: number, mmax: number): 'high' | 'mid' | 'low' {
  const ratio = mmax > 0 ? mhp / mmax : 0;
  return ratio <= 0.25 ? 'low' : ratio <= 0.5 ? 'mid' : 'high';
}

// The line the text window types for each event. W: the monster's word;
// A: the word it attacked with (its turn).
export function eventLine(
  event: BattleEvent,
  { word, attacker, focus, php }: { word: string; attacker?: string; focus: number; php?: number }
): string | null {
  if (event.kind === 'attack' && event.heldDamage) {
    const line = eventLine({ ...event, heldDamage: undefined }, { word, attacker, focus });
    return `${line} Held card: +${event.heldDamage} damage!`;
  }
  const W = word.toUpperCase();
  const A = (attacker || word).toUpperCase();
  switch (event.kind) {
    case 'attack':
      if (event.overdrive && event.staggered) {
        return `OVERDRIVE BREAK! A blazing amplified strike hits ${W} for ${event.damage}!`;
      }
      if (event.overdrive) {
        return `OVERDRIVE STRIKE! Full momentum slams ${W} for ${event.damage}!`;
      }
      if (event.staggered) {
        return `BREAK STRIKE! ${W} takes ${event.damage} amplified damage!`;
      }
      if (event.crit) return pick(['A critical hit! Right where it hurts.', 'Critical hit! That one rattled it.'], word);
      if (event.endure) return `${W} endures the hit!`;
      if (event.weaknessHit) return `Weakness hit! ${W}'s guard cracks!`;
      if (event.swift) return 'Lightning fast! Momentum surges!';
      return focus >= 2 ? 'Direct hit! Your focus is sharp.' : focus === 1 ? 'Direct hit! Your focus is building.' : 'Direct hit!';
    case 'glancing':
      return event.endure ? `A glancing blow! ${W} endures it.` : 'Two out of three: a glancing blow!';
    case 'miss':
      return event.timedOut
        ? pick([`Too slow! ${W} sidesteps.`, `You hesitate... ${W} grins.`], word)
        : pick([`Miss! ${W} shrugs it off.`, `Whiff! ${W} is unbothered.`], word);
    case 'dodge':
      if (event.swift) return 'Lightning dodge! Momentum surges!';
      return focus >= FOCUS_CAP ? 'You saw it coming. Focus is full!' : 'You saw it coming. Focus +1.';
    case 'hit':
      if (event.heldGuard) return `${A} hits! Your held card saves half a heart.`;
      if (event.blocked) return `Your card took the edge off. Only half the hit gets through.`;
      if (event.telegraphed && event.moveName) {
        return `${W} unleashes ${event.moveName}! Heavy hit!`;
      }
      return event.softened ? `${A} hits you... gently. It's going easy, this time.` : pick([`Ouch! ${A} lands a hit.`, `${A} strikes! That stung.`], attacker || word);
    case 'guard_break':
      return event.focusGained
        ? `WEAKNESS BREAK! ${W} is staggered — next hit deals 1.5× damage and Focus +1!`
        : `WEAKNESS BREAK! ${W} is staggered — next hit deals 1.5× damage!`;
    case 'counter_break':
      return event.damage > 0
        ? `COUNTER BREAK! You shattered ${event.moveName} and struck ${W} back for ${event.damage}!`
        : `COUNTER BREAK! You canceled ${event.moveName}!`;
    case 'parry':
      if (event.correct) return `Parried! You strike ${W} back for ${event.damage || 0}!`;
      return `${event.timedOut ? 'Too slow!' : 'Missed!'} ${W} hits you${event.healed ? ` and recovers ${event.healed} HP` : ''}.`;
    case 'last_word':
      if (event.correct) return `${W} has nothing left to say!`;
      if (event.shielded) return `DESPERATION ATTACK! Your Aegis Feather holds. You have ${heartsText(php ?? 1)} left.`;
      if (php === 0) return `DESPERATION ATTACK! ${W} knocks you out!`;
      return `DESPERATION ATTACK! ${W} leaves you on half a heart!`;
    case 'stun':
      return `${W} is seeing stars! It loses its next turn.`;
    case 'card': {
      const C = event.card.word.toUpperCase();
      switch (event.outcome) {
        case 'boost':
          return `Your ${C} card powers up the strike!`;
        case 'miss':
          return `Your ${C} card glows... but the strike misses.`;
        case 'block':
          return event.reduced ? `Your ${C} card catches part of the blow!` : `Your ${C} card blocks the attack! Not a scratch.`;
        case 'parry':
          return `Parried! ${C} turns the blow and strikes back.`;
        case 'counter':
          return event.stun ? `Counter! ${C} sends it straight back, hard.` : 'Its own attack, sent straight back!';
        case 'fail':
          return `Your ${C} card tries to block...`;
      }
      return null;
    }
    case 'standing':
      return "It's barely standing!";
    case 'rest':
      return `${W} catches its breath.`;
  }
}

export function monsterTurnLine(word: string, attacker: string) {
  return `${word.toUpperCase()} calls on ${attacker.toUpperCase()}!`;
}

// A card's strike-back that finishes the monster (a counter-KO).
export function cardKoLine(event: Extract<BattleEvent, { kind: 'card' }>, word: string) {
  const W = word.toUpperCase();
  return event.outcome === 'counter'
    ? `Counter K.O.! ${W} is knocked out by its own attack!`
    : `Parry K.O.! One clean strike back finishes ${W}!`;
}

// A stun's free strike: the dazed monster's turn is yours.
export function freeStrikeLine(word: string) {
  return `${word.toUpperCase()} is still dazed. Free strike!`;
}

// The gentle first v2 battle's tip, shown under the encounter line.
export const FIRST_BATTLE_TIP = 'Tip: answer right to attack. On its turn, answer right to dodge!';

// A win streak's harder monster says so under the encounter line.
export function heartsText(halfHearts: number) {
  if (halfHearts <= 1) return 'half a heart';
  const whole = Math.floor(halfHearts / 2);
  return `${whole}${halfHearts % 2 ? '½' : ''} ${halfHearts > 2 ? 'hearts' : 'heart'}`;
}

// What a missed last word would do right now, said before the member answers.
export function lastWordDanger({
  php,
  questionsLeft,
  shielded
}: {
  php: number;
  questionsLeft?: number;
  shielded?: boolean;
}) {
  const over = questionsLeft === 0 ? ' No questions are left, so it would get away.' : '';
  if (shielded) {
    return php > 2
      ? { tag: 'MISS: LOSE 1 HEART', line: `Miss it and you lose 1 heart. Your Aegis Feather blocks the rest.${over}` }
      : { tag: 'MISS: HALF A HEART', line: `Miss it and your Aegis Feather leaves you half a heart.${over}` };
  }
  if (php <= 1) return { tag: 'MISS: KNOCKED OUT', line: 'Miss it and you’re knocked out!' };
  return { tag: 'MISS: HALF A HEART', line: `Miss it and you drop to half a heart!${over}` };
}

// Where a missed last word left things.
export function lastWordAftermath(
  { php, mhp, questionsLeft, status }: { php: number; mhp: number; questionsLeft?: number; status?: string },
  word: string
) {
  const W = word.toUpperCase();
  if (php <= 0) return `${W} knocked you out.`;
  const left = `You’re still standing on ${heartsText(php)}`;
  return questionsLeft === 0 || status === 'lost'
    ? `${left}, but you have no questions left. ${W} gets away.`
    : `${left}. ${W} has ${mhp} HP. Finish it!`;
}

// A win after taking a desperation attack.
export function survivorLines({ php }: { php: number }) {
  return php <= 1
    ? { title: 'WON ON HALF A HEART!', line: 'It gave you everything it had. You won on half a heart!' }
    : { title: 'YOU TOOK IT AND WON!', line: 'You took its desperation attack and still won!' };
}

export function openingTip(meter: BattleMeter) {
  return [
    meter.hunt ? huntTip(meter.hunt) : '',
    meter.lastWord === 'waiting' ? 'At 0 HP it gets a last word. Miss that and you drop to half a heart!' : ''
  ]
    .filter(Boolean)
    .join(' ');
}

export function huntTip(hunt: NonNullable<BattleMeter['hunt']>) {
  const parts = [
    hunt.hp > 0 ? `+${hunt.hp} HP` : '',
    hunt.time < 1 ? `${Math.round((1 - hunt.time) * 100)}% less time` : ''
  ].filter(Boolean);
  if (!parts.length) return '';
  return `${hunt.manyToday ? '30+ battles today' : 'Win streak'}: ${parts.join(', ')}.`;
}

export function koLines(word: string) {
  return ["You're out of hearts!", `${word.toUpperCase()} ran off while you caught your breath.`];
}

// How long an event holds the screen (before speed and reduced motion):
// a card pop-up runs about 2.6 s (the server allows 5 s before the next
// question's window).
export function eventHoldMs(event: BattleEvent) {
  if (event.kind === 'card') return event.outcome === 'counter' || event.outcome === 'parry' ? 2600 : 2200;
  if (event.kind === 'guard_break' || event.kind === 'counter_break') return 1150;
  if (event.kind === 'stun') return 1300;
  if (event.kind === 'last_word') return 300;
  if (event.kind === 'parry') return event.correct ? 1150 : 300;
  if (event.kind === 'attack' && (event.crit || event.overdrive || event.staggered)) return 950;
  return 650;
}

// The meters after one event (HP and hearts only; focus comes from the
// server's final state), so the bars move as each event plays.
export function applyEvent(meter: BattleMeter, event: BattleEvent): BattleMeter {
  switch (event.kind) {
    case 'attack':
    case 'glancing':
      return { ...meter, mhp: Math.max(0, meter.mhp - event.damage) };
    case 'card':
      return event.damage ? { ...meter, mhp: Math.max(0, meter.mhp - event.damage) } : meter;
    case 'counter_break':
      return event.damage ? { ...meter, mhp: Math.max(0, meter.mhp - event.damage) } : meter;
    case 'guard_break':
      return meter.flow
        ? { ...meter, flow: { ...meter.flow, guard: 0, staggered: true } }
        : meter;
    case 'parry':
      return {
        ...meter,
        mhp: Math.min(meter.mmax, Math.max(0, meter.mhp - (event.damage || 0) + (event.healed || 0))),
        php: Math.max(0, meter.php - (event.halfHearts || 0))
      };
    case 'last_word':
      return {
        ...meter,
        mhp: event.correct ? 0 : event.healed || 0,
        php: Math.max(0, meter.php - (event.halfHearts || 0)),
        lastWord: event.correct ? 'said' : 'missed'
      };
    case 'hit':
      return { ...meter, php: Math.max(0, meter.php - event.halfHearts) };
    case 'stun':
      return { ...meter, stunned: true };
    default:
      return meter;
  }
}

// The turn flag: a long name would not fit on a phone.
export function turnFlagText(turn: 'player' | 'monster', word: string, free = false) {
  if (turn === 'player') return free ? 'FREE STRIKE!' : 'YOUR TURN';
  return word.length <= 12 ? `${word.toUpperCase()}'S TURN` : 'ITS TURN';
}

// Formats the canonical right answer for the wrong-answer verdict banner across
// every question type (multiple-choice, spelling bee, 1-claim and multi-claim
// true/false).
export function formatRightAnswer(
  q: { choices?: string[] } | null | undefined,
  answered?: { spelling?: string; correctIndex?: number; answers?: boolean[] } | null
): string {
  if (!answered) return '';
  if (answered.spelling) return answered.spelling;
  if (typeof answered.correctIndex === 'number') {
    return q?.choices?.[answered.correctIndex] || '';
  }
  if (Array.isArray(answered.answers) && answered.answers.length > 0) {
    return answered.answers.map((v) => (v ? 'TRUE' : 'FALSE')).join(' · ');
  }
  return '';
}

// The verdict under the question once the answer is in (Mikey 11-25, like
// Grammar Quest): say plainly whether the pick was right, show the right
// answer when it wasn't, tie it to what happens next, and carry a crisp
// 1-line rationale on misses.
export function answerVerdict({
  correct,
  timedOut = false,
  rightAnswer,
  rationale,
  events,
  side
}: {
  correct: boolean;
  timedOut?: boolean;
  rightAnswer: string;
  rationale?: string;
  events: BattleEvent[];
  side?: 'player' | 'monster';
}): { correct: boolean; text: string; rationale?: string } {
  const card = events.find((e) => e.kind === 'card') as Extract<BattleEvent, { kind: 'card' }> | undefined;
  const cardName = card ? `${card.card.word.toUpperCase()} card` : '';
  let tail = '';
  if (card && card.job === 'defense') {
    if (card.outcome === 'counter') tail = `Your ${cardName} countered!`;
    else if (card.outcome === 'parry') tail = `Your ${cardName} parried!`;
    else if (card.outcome === 'block') tail = card.reduced ? `Your ${cardName} took half the hit.` : `Your ${cardName} blocked it.`;
  } else if (card && card.job === 'attack' && card.outcome === 'boost') {
    tail = `Your ${cardName} powered it up!`;
  }
  if (!tail) {
    const first = events.find((e) =>
      ['counter_break', 'dodge', 'attack', 'glancing', 'miss', 'hit'].includes(e.kind)
    );
    if (first?.kind === 'counter_break') {
      tail = first.damage > 0 ? `COUNTER BREAK for ${first.damage}!` : 'COUNTER BREAK!';
    } else if (first?.kind === 'dodge') tail = 'So you dodged!';
    else if (first?.kind === 'attack') {
      tail = first.overdrive
        ? `OVERDRIVE hit for ${first.damage}!`
        : first.staggered
          ? `BREAK strike for ${first.damage}!`
          : `So you hit for ${first.damage}!`;
    } else if (first?.kind === 'glancing') tail = 'Only a glancing hit.';
    else if (first?.kind === 'miss') tail = side === 'player' ? 'So your attack missed.' : '';
    else if (first?.kind === 'hit') {
      tail = first.telegraphed && first.moveName ? `${first.moveName} landed!` : 'So it hit you.';
    }
  }
  if (correct) return { correct, text: `✓ Right! ${tail}`.trim() };
  const lead = timedOut ? "⏱ Time's up." : '✗ Not this time.';
  const answerPart = rightAnswer ? ` Answer: ${rightAnswer}.` : '';
  const cleanRationale = typeof rationale === 'string' ? rationale.trim() : '';
  return {
    correct,
    text: `${lead}${answerPart} ${tail}`.trim(),
    ...(cleanRationale ? { rationale: cleanRationale } : {})
  };
}

// Picks inline claim reasons strictly for missed true/false claims (never
// flooding the screen with reasons on claims the player got right). Handles
// full timeouts (no picks), partial-pick timeouts (picked some right then ran
// out of time), and 1-claim monster defend turns cleanly.
export function pickMissedClaimReasons({
  claimCount,
  claimPicks,
  answers,
  claimReasons,
  maxShown,
  timedOut = false
}: {
  claimCount: number;
  claimPicks: Array<boolean | null>;
  answers?: boolean[];
  claimReasons?: string[];
  maxShown: number;
  timedOut?: boolean;
}): Record<number, string> {
  const out: Record<number, string> = {};
  if (claimCount <= 0 || maxShown <= 0 || !Array.isArray(claimReasons) || !Array.isArray(answers)) {
    return out;
  }
  let shown = 0;
  let pickedAny = false;
  for (let i = 0; i < claimCount; i++) {
    const pick = claimPicks[i];
    if (typeof pick === 'boolean') pickedAny = true;
    const expected = answers[i];
    const reason = typeof claimReasons[i] === 'string' ? claimReasons[i].trim() : '';
    if (typeof pick === 'boolean' && typeof expected === 'boolean' && pick !== expected && reason) {
      out[i] = reason;
      shown++;
      if (shown >= maxShown) return out;
    }
  }
  // Timeout with no picks: surface the first available reason instead of
  // marking every unpicked row as missed.
  if (!pickedAny) {
    for (let i = 0; i < claimCount; i++) {
      const reason = typeof claimReasons[i] === 'string' ? claimReasons[i].trim() : '';
      if (reason) {
        out[i] = reason;
        break;
      }
    }
    return out;
  }
  // Partial-pick timeout (player got picked claims right, timed out before
  // answering the remaining claims): surface reasons only for the unpicked
  // claims, never for a claim the player already got right.
  if (shown === 0 && timedOut) {
    for (let i = 0; i < claimCount; i++) {
      if (typeof claimPicks[i] === 'boolean') continue;
      const reason = typeof claimReasons[i] === 'string' ? claimReasons[i].trim() : '';
      if (reason) {
        out[i] = reason;
        shown++;
        if (shown >= maxShown) break;
      }
    }
  }
  return out;
}

// Readable hold on missed answers with a rationale, scaled by text length and
// capped at the server's granted revealHoldMs so the next question's timer
// never shrinks.
export function revealHoldDurationMs({
  correct,
  text,
  serverHoldMs
}: {
  correct: boolean;
  text?: string;
  serverHoldMs?: number;
}): number {
  if (correct) return 0;
  const len = String(text || '').trim().length;
  if (!len) return 0;
  const computed = Math.max(1800, Math.min(3200, 1600 + len * 30));
  if (typeof serverHoldMs === 'number' && serverHoldMs > 0) {
    return Math.min(computed, serverHoldMs);
  }
  return computed;
}

// Keeps the prompt-before-choices reading pause intact on normal visible turns
// (including Q0's opening lines and telegraph / bee intros) while skipping
// redundant delay once wall-clock time has burned past the pre-reveal budget.
export function computePromptRevealDelayMs({
  revealDelayMs,
  deliveredAtMs,
  nowMs,
  resumedAgoMs = 0,
  introAllowanceMs = 0,
  speed = 1
}: {
  revealDelayMs: number;
  deliveredAtMs: number;
  nowMs: number;
  resumedAgoMs?: number;
  introAllowanceMs?: number;
  speed?: number;
}): number {
  if (resumedAgoMs > 0) return 0;
  const safeReveal = Math.max(0, Number(revealDelayMs) || 0);
  const rawPromptPauseMs = Math.max(0, safeReveal - 400);
  if (rawPromptPauseMs <= 0) return 0;
  const preRevealBudgetMs = safeReveal + Math.max(0, Number(introAllowanceMs) || 0);
  const elapsedMs = Math.max(0, nowMs - deliveredAtMs);
  const remainingPreRevealMs = Math.max(0, preRevealBudgetMs - elapsedMs);
  return Math.min(rawPromptPauseMs, remainingPreRevealMs) / Math.max(0.01, Number(speed) || 1);
}

// Anchors the visible question countdown to wall-clock delivery time once a
// question has been served, accounting for revealDelayMs + any server-granted
// intro allowance so backgrounding the tab after delivery never draws a false
// 100% timer bar.
export function computeQuestionWindowMs({
  timeLimitMs,
  revealDelayMs,
  deliveredAtMs,
  nowMs,
  introAllowanceMs = 0
}: {
  timeLimitMs: number;
  revealDelayMs: number;
  deliveredAtMs: number;
  nowMs: number;
  introAllowanceMs?: number;
}): number {
  const safeLimit = Math.max(0, Number(timeLimitMs) || 0);
  const wallElapsedMs = Math.max(0, nowMs - deliveredAtMs);
  const allowedBeforeClockMs =
    Math.max(0, Number(revealDelayMs) || 0) + Math.max(0, Number(introAllowanceMs) || 0);
  const burnedAfterRevealMs = Math.max(0, wallElapsedMs - allowedBeforeClockMs);
  return Math.max(0, Math.min(safeLimit, safeLimit - burnedAfterRevealMs));
}
