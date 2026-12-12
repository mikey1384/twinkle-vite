import type { ReviewRuleCard } from '../Review/RuleCard';
import type { SavedChallengeReview } from '../Review/challengeReviews';

export interface QuestSkill {
  code: string;
  nameEn: string;
  nameKo: string | null;
}

export interface QuestNode {
  id: string;
  kind: 'stop' | 'fort' | 'castle';
  index: number;
  name: string;
  unlocked: boolean;
  cleared: boolean;
  bestScore: number | null;
  // the best run's letter, Classic's S–F; null until played
  grade: 'S' | 'A' | 'B' | 'C' | 'D' | 'F' | null;
  // an upheld challenge on this boss earned a rematch that pays in full
  freeRematch?: boolean;
  // today's goals count only the newest stops and bosses (Mikey 10-08)
  countsForGoals?: boolean;
  // the stop's twist, and the question type a teach stop introduces
  modifier?: 'example' | 'combo' | 'fog' | 'chaser';
  teaches?: QuestFormat;
  skills?: QuestSkill[];
}

export interface QuestWorld {
  id: number;
  key: string;
  name: string;
  tier: string;
  unlocked: boolean;
  sMarbles: number;
  nodeCount: number;
  nodes: QuestNode[];
  mastery?: QuestWorldMastery;
}

export interface QuestWorldMastery {
  xp: number;
  coins: number;
  claimed: boolean;
  eligible: boolean;
  awardedAt?: number;
}

export interface QuestState {
  worlds: QuestWorld[];
  nemesis: { skill: string; nameEn: string; misses: number; due: boolean }[];
  // A finished review whose topics can be practiced without rewards.
  reviewPracticeRunId?: number | null;
  ruleBook: { seen: number; total: number };
  rewardedRunsLeft: number;
  // replays of cleared stops and bosses pay in full only once the final castle falls
  replaysPay?: boolean;
  openRun: { runId: number; nodeId: string } | null;
}

// The ways an obstacle asks its question (Mikey 10-10): fill the gap, pick
// the right road, spot the crack, fix the jammed lock.
export type QuestFormat =
  'blank' | 'which' | 'crack' | 'fix' | 'stomp' | 'momentum' | 'build';

export interface QuestQuestion {
  position: number;
  // practice stops: how this obstacle asks it (absent = blank)
  format?: QuestFormat;
  // blank/which: the prompt; crack/fix: the sentence with the mistake in it
  question: string;
  // blank: four words; which: two whole sentences; fix: three replacements;
  // crack: none (tap a word instead)
  choices: string[];
  // crack: the sentence's words to tap
  tokens?: string[];
  // build: the end mark shown fixed after the slots (the pieces don't carry it)
  end?: string;
  // fix: the sentence around the wrong part
  parts?: { before: string; wrong: string; after: string };
  // Legacy Stomp only: how many sentences are wrong.
  targets?: number;
  // New Stomp: independent sentences, hidden count, explicit submission.
  manualSubmit?: boolean;
  skill: string;
  skillName: string;
  skillLabel?: string;
  // Fixed task context; never one of the words to tap or pieces to move.
  instruction?: string | null;
  retryOf?: number; // practice: a missed question asked again
  paceMs?: number; // Chaser: reading and decision time before it gains
  baseTimeMs?: number; // boss: this question's time limit
  graceMs?: number; // boss: its reading allowance, inside the limit, not graded
  revealDelayMs?: number; // boss: the telegraph plus Classic's reading pause
  // boss (Mikey 10-10): the attack this hit is (its name shows for
  // telegraphMs first), or a counter: one try on a short clock, no harm
  attack?: 'strike' | 'jab' | 'slam' | 'trap' | 'swarm' | 'barrage' | 'climb';
  telegraphMs?: number;
  counter?: boolean;
}

export interface QuestAnswer {
  position: number;
  isCorrect: boolean;
  // the tap graded (a counter's one try; -1: its clock ran out)
  selectedIndex: number;
  // a boss keeps the key hidden until the right pick
  correctIndex: number | null;
  combo?: number;
  ruleCard?: ReviewRuleCard | null;
  sentences?: QuestSentenceFeedback[];
  // a miss (or a boss hit that took wrong clicks) can challenge its question
  // with Classic's Challenge; checked = already reviewed by one
  // upheld (client only): the challenge fixed the key and forgave the miss
  challenge?: {
    questionId: number;
    checked: boolean;
    review?: SavedChallengeReview | null;
    upheld?: boolean;
  } | null;
  presentation?: QuestQuestion;
  reviewSourceIndex?: number;
  questionText?: string; // added on the client for the result's challenge list
  // a miss (or a boss hit that took wrong clicks): how long its explanation
  // holds Continue before the run moves on
  readMs?: number;
  reviewPending?: boolean;
  // practice
  rights?: number;
  goal?: number;
  retry?: QuestQuestion;
  // practice: the next question, already in the next obstacle's type
  next?: QuestQuestion;
  // practice: this miss was queued to be asked again later in the run
  requeued?: boolean;
  // a chaser stop: how far behind it is now, and caught (the stop is over)
  chaser?: { gap: number; start: number };
  caught?: boolean;
  // crack: every word of the mistake (correctIndex is the first)
  correct?: number[];
  // a miss: the wrong choice the rule card explains
  pickedText?: string;
  // crack / fix / build: the bank's own sentence (for a challenge)
  prompt?: string;
  // boss: the click limit settled the hit as an F
  settled?: boolean;
  // boss
  grade?: 'S' | 'A' | 'B' | 'C' | 'D' | 'F' | null;
  gained?: number;
  points?: number;
  passPoints?: number;
  wrong?: number;
  // boss: the health left after this answer; a counter's outcome
  hp?: number;
  counter?: boolean;
  counterCredited?: boolean; // a forgiven, timely counter grants its bonus
  damage?: number;
  late?: boolean; // a counter answered right after its window closed
  // a miss later ruled the question's fault (a check or someone's upheld
  // challenge): a stop's doesn't count, a boss's earned a free rematch
  forgiven?: boolean;
}

export interface QuestSentenceFeedback {
  index: number;
  text: string;
  isWrong: boolean;
  correctText: string;
  prompt: string;
  pickedText?: string;
  ruleCard: ReviewRuleCard | null;
  challenge: QuestAnswer['challenge'];
}

// A point's lesson, written for the point before any question is asked:
// a short title, one plain rule (its Korean note secondary), right/wrong
// pairs, and one worked question shown with its blank, its four choices,
// the key and each wrong choice's trap (null when the stop's pinned
// question changed since the lesson was written)
export interface QuestLesson {
  skillCode: string;
  title: string;
  rule: string;
  ruleKo: string | null;
  pairs: { right: string; wrong: string }[];
  question: null | {
    text: string;
    choices: string[];
    key: number;
    notes: (string | null)[];
  };
}

export type QuestRules =
  | {
      mode: 'practice';
      goal: number;
      slots?: QuestFormat[];
      // the stop's twist (Mikey 10-10): a worked example first, a combo
      // meter, fog or a chaser
      modifier?: 'example' | 'combo' | 'fog' | 'chaser';
      example?: {
        sentence: string;
        question: string;
        answer: string;
        card: ReviewRuleCard;
      };
      // a rule-first stop with approved lessons gets these instead of
      // `example` (Mikey 10-11): one page per point the stop teaches
      lessons?: QuestLesson[];
      chaser?: { gap: number; start: number };
      chaserTiming?: { lossPerSecond: number; maxSlowLoss: number };
    }
  | {
      mode: 'boss';
      hits: number;
      passPoints: number;
      timeScale: number;
      hp?: number;
      counterDamage?: number;
    }
  | { mode: 'nemesis'; practiceOnly?: boolean };

export interface QuestRun {
  runId: number;
  nodeId: string;
  kind: 'stop' | 'fort' | 'castle' | 'nemesis';
  worldId: number;
  rules: QuestRules;
  questions: QuestQuestion[];
  answers?: QuestAnswer[];
  combo?: number;
  rights?: number;
  points?: number;
  wrongPicks?: number[]; // boss resume: choices already clicked wrong on the current hit
  usedMs?: number; // boss resume: time this hit's clock already ran
  reviewPosition?: number; // settled marble whose explanation is awaiting Resume
  hp?: number; // boss resume: its health left
}

export interface QuestResult {
  runId: number;
  practiceOnly?: boolean;
  score: number | null;
  grade?: 'S' | 'A' | 'B' | 'C' | 'D' | 'F' | null;
  cleared: boolean;
  perfect?: boolean;
  rights?: number;
  misses?: number;
  points?: number;
  forgivenHits?: number;
  forgivenQuestions?: number;
  passPoints?: number;
  counterHits?: number; // boss: counters landed (bonus damage and XP)
  caught?: boolean; // a chaser stop: the chaser caught up
  counterDamage?: number;
  firstTryCorrect: number;
  size: number;
  xp: number;
  coins: number;
  // a stop's or ghost run's best streak and the part of xp it earned (sent
  // by newer servers; streakXp is left out when it can't be told)
  bestCombo?: number;
  streakXp?: number;
  newXp?: number;
  newCoins?: number;
  masteryBonus?: { worldId: number; xp: number; coins: number; awardedAt: number };
  rewardedRunsLeft?: number;
  replayCut?: boolean; // an early replay: half XP, no Coins
  freeRematch?: boolean; // a full-pay rematch earned by an upheld challenge
  countsForGoals?: boolean; // false: this node is too far back for today's goals
  // the run's answers as finished (a miss since ruled the question's fault
  // carries forgiven)
  answers?: Pick<QuestAnswer, 'position' | 'forgiven'>[];
  dailyTaskStatus?: any;
}
