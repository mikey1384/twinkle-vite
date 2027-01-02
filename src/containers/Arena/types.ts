import type { ReviewStep } from './explanationSteps';
export type ArenaDifficulty = 'easy' | 'normal' | 'hard';
export type ArenaCompanion = 'Zero' | 'Ciel' | 'solo';
export interface ArenaMasteryProgress {
  clears: number;
  required: number;
  completed: boolean;
  solo: boolean;
  pending: boolean;
  tiers?: { pass: boolean; perfect: boolean };
  rewardsComplete?: boolean;
  retry?: { clears: number; required: number };
}
export interface ArenaScoreRules { correct: number; incorrect: number; omitted: number }

export interface ArenaRewardOffer {
  xp: number;
  coins: number;
  baseXP: number;
  baseCoins: number;
  target: number;
  max: number;
  // the score that wins this exam (and, on a Full timed exam, counts for
  // the daily Arena goals); a separate line from the reward target
  winAt?: number | null;
  length?: 'short' | 'medium' | 'full';
  freshPoints?: number;
  totalPoints?: number;
  dailyRemaining?: number;
  pendingOverlapPoints?: number;
  markingRequired?: boolean;
  mastery?: ArenaMasteryProgress;
  masteryReward?: { target: number; xp: number; coins: number; maxXP: number; maxCoins: number;
    tiers?: { pass?: { target: number; xp: number; coins: number }; perfect?: { target: number; xp: number; coins: number } } };
  nextPaperAvailable?: boolean;
  requirements?: { id: string; label: string; target: number; max: number; earned?: number | null }[];
}

export type ArenaRewardStatus = 'pending' | 'below_target' | 'below_skill_target' | 'daily_limit' | 'already_rewarded' | 'awarded';

export type ArenaPrestigeTier =
  | 'entry'
  | 'mid'
  | 'prestige'
  | 'pinnacle'
  | 'crown';

export type ArenaSoloCatalystSlug =
  | 'solar_relic'
  | 'elite_prism'
  | 'rare_spark';

export interface ArenaSoloCatalystRateEntry {
  itemSlug: ArenaSoloCatalystSlug;
  name: string;
  rarity: 'legendary' | 'epic' | 'rare';
  chance: number;
}

export interface ArenaSoloCatalystDropOdds {
  tier: ArenaPrestigeTier;
  firstDefeat: boolean;
  assisted: boolean;
  dailyCapReached: boolean;
  repeatsUsedToday: number;
  repeatDailyLimit: number;
  solarChance: number;
  eliteChance: number;
  rareChance: number;
  drops: ArenaSoloCatalystRateEntry[];
}

export type ArenaBattlePreview =
  | { alreadyTaken: true; battleId: number; status: string; preview?: never }
  | {
      alreadyTaken?: false;
      preview: ArenaRewardOffer & {
        token: string;
        practiceReplacement?: boolean;
        soloCatalystDrops?: ArenaSoloCatalystDropOdds;
      };
    };

export interface ArenaExamSummary {
  key: string;
  ageLevel?: number;
  // not for this member's age: listed behind "More exams"
  more?: boolean;
  access?: { message: string; prerequisites: { key: string; name: string }[] } | null;
  mastery?: ArenaMasteryProgress;
  // boss codename, e.g. H3-3 with label 수능
  code: string;
  codeLabel: string | null;
  // the three modes and whether each has questions yet
  difficulties: {
    difficulty: ArenaDifficulty;
    ready: boolean;
    slain: boolean;
  }[];
  name: string;
  nameEn: string;
  language?: 'ko' | 'en';
  // has a listening section (the cover's rules mention it)
  listening?: boolean;
  // essay or spoken answers: its scores include AI estimates
  aiMarked?: boolean;
  scoreRules?: ArenaScoreRules;
  components?: { name: string; minutes: number; kind?: 'break' }[];
  lengths: {
    length: 'short' | 'medium' | 'full';
    items: number;
    minutes: number;
    rewards?: Record<ArenaDifficulty, ArenaRewardOffer>;
  }[];
}

export interface ArenaGradeEstimate {
  grade: number;
  low: number;
  high: number;
  probability: number;
}

export interface ArenaBossLootItem {
  itemSlug: string;
  name: string;
  category: string;
  rarity: string;
  iconKey: string;
  quantity: number;
  newBalance: number;
  tradable: boolean;
  flavorText: string;
}

export interface ArenaBossLootSummary {
  firstDefeat: boolean;
  bossTier: number;
  soloCatalystSlug?: ArenaSoloCatalystSlug | null;
  items: ArenaBossLootItem[];
}

export interface ArenaBattleSummary {
  id: number;
  masteryProgress?: ArenaMasteryProgress;
  companion?: ArenaCompanion;
  // Zero or Ciel helped (chosen at the start, or asked to explain one of
  // its questions; looking at the page doesn't count): same rewards, its own
  // assisted level, off Boss Records, shared as "with Zero" and the like
  assisted?: boolean;
  // that public label from the API (arenaAssistLabel falls back without it)
  assistLabel?: string | null;
  mastery?: { clearsBefore: number; required: number; solo: boolean; target: number; completed: boolean; clearedAt?: number;
    version?: number; rewardTier?: 'pass' | 'perfect'; qualification?: { clears: number; required: number; afterBattleId: number } };
  examKey: string;
  length: 'short' | 'medium' | 'full';
  difficulty: ArenaDifficulty;
  // a win (the exam's top-grade line on this paper) can be shared
  winAt: number | null;
  won: boolean;
  // the exam has essay or spoken answers: the score includes AI estimates
  aiMarked?: boolean;
  // its essay or spoken answers' marking (lists and the result)
  marking?: ArenaMarkingSummary;
  // a finished Full timed battle: what it means for the daily Arena goal
  dailyGoal?: { startedToday: boolean; masteryClearedToday?: boolean; examAgeLevel: number; memberAgeLevel: number | null };
  mode: 'battle' | 'untimed';
  status: 'open' | 'grading' | 'finished' | 'abandoned';
  rawPoints: number | null;
  maxPoints: number | null;
  grade: number | null;
  estimate: {
    theta: number;
    se: number;
    answers: number;
    calibratedAnswers: number;
    grade: ArenaGradeEstimate | null;
  } | null;
  startedAt: number;
  finishedAt: number | null;
  satchelLoot?: ArenaBossLootSummary | null;
  // true when a finished submission had zero answered items
  answerKeyWithheld?: boolean;
}

export interface ArenaMarkingSummary {
  total: number;
  marked: number;
  // points of the marks already in
  markedPoints: number;
  // the battle's rawPoints already include every mark
  settled?: boolean;
  pending: number;
  awaiting: number;
  failed: number;
  stalled: boolean;
}

// An AI mark on the exam's public scale: always an estimate
export interface ArenaMark {
  criteria: {
    id: string;
    name: string;
    nameKo: string;
    score: number;
    max: number;
    comment: string;
    commentKo?: string;
  }[];
  total: number;
  max: number;
  // how the exam reports it: "16/20", "Band 6.5", "7점 / 10점"
  scaleScore: string;
  points: number;
  maxPoints: number;
  feedback: string;
  feedbackKo?: string;
  estimate: true;
}

export interface ArenaState {
  exams: ArenaExamSummary[];
  recent: ArenaBattleSummary[];
  paidBattlesToday: number;
  paidBattlesPerDay: number;
}

// 'order': the choices are tiles placed into body's blanks (TOEFL iBT
// Build a Sentence), the answer their indices in blank order
export type TypedFormat = 'integer' | 'number' | 'text' | 'transformation' | 'order';

export interface ArenaPartialCredit {
  earned: number;
  max: number;
  reason: 'blank' | 'word-count' | 'keyword' | 'full-forms' | null;
  parts: { correct: boolean; accepted: string[] }[];
}

export interface C1ScaleReport {
  skills: {
    key: string;
    label: string;
    raw: number;
    max: number;
    pending: boolean;
    complete: boolean;
    range: { low: number; high: number } | null;
  }[];
  average: { low: number; high: number; skills: number } | null;
}

export interface ArenaItem {
  no: number;
  type: string;
  section: 'listening' | 'reading' | 'main';
  points: number;
  unscored?: boolean;
  written?: boolean;
  wrongPenalty?: number;
  heading?: { title: string; directions: string };
  passageFirst?: boolean;
  fullWidth?: boolean;
  passageId: number | null;
  set?: string;
  plays?: number;
  stem: string;
  body?: string;
  visual?: Record<string, unknown>;
  // [] for a typed answer
  choices: string[];
  // a typed answer (수학 단답형 etc.): digits only, or a word or phrase
  typed?: TypedFormat;
  keyword?: string;
  // the number the real paper prints when it restarts per section
  // (TOEFL Junior "L12", TOSEL "II-3"); `no` stays the unique key
  display?: string;
  // options heard, not printed (TOSEL): choices are bare letters
  spokenChoices?: boolean;
  // an essay or spoken answer, AI-marked after the battle
  marked?: 'essay' | 'spoken';
  // a spoken prompt that is heard, not read (TOEFL iBT Speaking): its
  // script stays hidden until the battle is over; promptAudio plays first
  heard?: boolean;
  promptAudio?: string;
  task?: {
    minWords?: number;
    maxWords?: number;
    minChars?: number;
    maxChars?: number;
    prepSeconds?: number;
    responseSeconds?: number;
  };
  // a spoken answer's recording (null: none yet)
  recording?: { seconds: number | null } | null;
  // after the battle: the rubric it was marked on and the mark so far
  rubric?: {
    scale: string;
    criteria: { id: string; name?: string; max?: number; descriptor: string }[];
    requirements?: string[];
  };
  marking?: {
    status: 'draft' | 'queued' | 'marking' | 'marked' | 'awaiting' | 'failed';
    failure?: string;
    mark?: ArenaMark;
    transcript?: string;
  };
  // a choice index, or the typed text
  answer: number | string | null;
  // the key: a choice index, or the accepted typed answer the review prints
  key?: number | string;
  correct?: boolean;
  partialCredit?: ArenaPartialCredit;
  // a submitted re-sit or rematch: how this question went the first time
  then?: { correct: boolean };
  // ko: the Korean review of an English exam
  review?: {
    explanation: string;
    evidence?: string;
    why?: string[];
    steps?: ReviewStep[];
    ko?: { explanation: string; why?: string[]; steps?: ReviewStep[] };
  };
}

export interface ArenaBattle {
  battle: ArenaBattleSummary & {
    exam: {
      key: string;
      // the exam's own language: reviews default to it
      language?: 'en' | 'ko';
      // 'all': every item prints its [n점] tag (수학, 한국사능력검정)
      pointTags?: 'all' | null;
      // (A)-(E) on English-language exams, ①-⑤ on Korean papers
      optionMarkers?: 'letters' | 'circled';
      // 'problem': 수학-style items (setup inline, then the question)
      layout?: 'problem' | null;
      code: string;
      codeLabel: string | null;
      name: string;
      nameEn: string;
      choices: number;
      aiMarked?: boolean;
      gradeLabels?: string[] | null;
      scoreRules?: ArenaScoreRules;
    };
    minutes: number | null;
    deadlineAt: number | null;
    serverNow: number;
    component?: {
      kind?: 'break';
      index: number;
      count: number;
      name: string;
      minutes: number;
      allowEarlyFinish?: boolean;
      startedAt: number | null;
      deadlineAt: number | null;
      state: 'ready' | 'running' | 'expired' | 'complete';
    };
    scaleReport?: C1ScaleReport | null;
    rewardOffer?: ArenaRewardOffer;
    reward?: {
      xpEarned: number;
      coinsEarned: number;
      rewardPending: boolean;
      markingPending: boolean;
      rewardStatus?: ArenaRewardStatus;
      baseXpEarned?: number;
      baseCoinsEarned?: number;
      scoreBonusXpEarned?: number;
      scoreBonusCoinsEarned?: number;
    } | null;
  };
  passages: Record<
    string,
    { kind: string; body: string; audioPath: string | null }
  >;
  items: ArenaItem[];
  // an untimed retake: when each question was answered last time (seconds)
  ghost?: { no: number; at: number }[] | null;
  // Train's re-sit or rematch of a finished paper (practice.ts on the API);
  // battle then describes the source paper and this run's status
  practice?: ArenaPracticeRun;
}

// A misses-only re-sit or a rematch (Mikey 11-01): never paid or ranked.
export interface ArenaPracticeRun {
  id: number;
  kind: 'resit' | 'rematch';
  timed: boolean;
  status: 'open' | 'grading' | 'finished' | 'abandoned';
  sourceBattleId: number;
  questions: number;
  // the first sitting's points on these same questions, and this run's
  then: { raw: number; max: number };
  now: { raw: number; max: number } | null;
  // the first sitting's whole score and when it finished
  source: { raw: number; max: number; finishedAt: number };
  // re-sits: the paper's misses and how many are fixed so far
  misses?: number;
  fixed?: number;
  // re-sit answers that were due deck reviews (the A goal's only route)
  deckReviews: number;
  // essays, spoken answers and unscored writing a run leaves out
  leftOut: number;
  // true when a finished run had zero answered items
  answerKeyWithheld?: boolean;
  // true when a legacy practice run came from a blank-submitted source battle
  sourceAnswerKeyWithheld?: boolean;
}

// One finished timed paper on Train's shelf (API loadTrainPapers)
export interface ArenaTrainPaper {
  battleId: number;
  examKey: string;
  examName: string;
  code: string;
  codeLabel: string | null;
  length: 'short' | 'medium' | 'full';
  difficulty: ArenaDifficulty;
  raw: number;
  max: number;
  perfect: boolean;
  // essay or spoken marks are AI estimates; markingPending: some still coming
  aiMarked?: boolean;
  markingPending?: boolean;
  finishedAt: number;
  cleared: boolean;
  answerKeyWithheld?: boolean;
  resit: { misses: number; fixed: number; open: { id: number; timed: boolean } | null } | null;
  rematch: {
    unlocksAt: number;
    unlocked: boolean;
    minutes: number | null;
    open: { id: number; timed: boolean } | null;
    played: number;
    best: { runId: number; raw: number; max: number; then: number; timed: boolean; finishedAt: number } | null;
  } | null;
  deckOpen: number;
  weakTypes: string[];
  share: { challengeId: number | null } | null;
}

export interface ArenaTrainPapers {
  now: number;
  rematchDays: number;
  papers: ArenaTrainPaper[];
}
