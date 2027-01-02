export type WordBattleLogMode = 'battle' | 'rehunt' | 'practice';

export type WordBattleChallengeOutcome = 'accepted' | 'rejected' | 'broken';
export type WordBattleChallengeAdminStatus = 'resolved' | 'needs_review';

export interface SavedWordBattleChallengeReview {
  id: number;
  outcome: WordBattleChallengeOutcome;
  adminStatus: WordBattleChallengeAdminStatus;
  explanation: string;
  appliedFixSummary: string | null;
  rewardCoins: number;
  createdAt: number;
}

export interface WordBattleChallengeResult {
  challengeId: number;
  justified: boolean;
  updated: boolean;
  outcome: WordBattleChallengeOutcome;
  adminStatus: WordBattleChallengeAdminStatus;
  explanation: string;
  appliedFixSummary: string | null;
  rewardCoins: number;
  rehuntCooldownWaived?: boolean;
  newBalance?: number;
  challengeReview?: SavedWordBattleChallengeReview;
}

export type WordBattleChallengeState =
  | { status: 'pending'; thought: string }
  | { status: 'complete'; result: WordBattleChallengeResult }
  | {
      status: 'error';
      message: string;
      canRetry: boolean;
      savedReview?: SavedWordBattleChallengeReview;
      rewritten?: boolean;
    };

export interface BattleLogAnswerRecord {
  recorded: boolean;
  submitted: number | Array<boolean | null> | string | null;
  correct: boolean;
  timedOut: boolean;
  abandoned?: boolean;
  effectiveMs?: number;
}

export interface BattleLogTurn {
  questionIndex: number;
  side: 'player' | 'monster';
  type: 'meaning' | 'gap' | 'use' | 'truefalse' | 'bee' | 'mirror';
  attacker: { wordId: number; word: string; tier: string } | null;
  targetWordId: number;
  targetWord: string;
  prompt: string;
  choices?: string[];
  answerIndex?: number;
  claims?: string[];
  answers?: boolean[];
  spellings?: string[];
  hint?: string | null;
  rationale?: string;
  claimReasons?: string[];
  itemKey: string;
  claimKeys?: string[];
  isPlain: boolean;
  itemRewritten: boolean;
  claimRewritten?: boolean[];
  answerRecord: BattleLogAnswerRecord;
  challengeReview: SavedWordBattleChallengeReview | null;
  claimReviews?: Array<SavedWordBattleChallengeReview | null>;
}

// The monster's last word, if it came to that.
export interface BattleLogLastWord {
  questionIndex: number;
  // The ticked definitions: 0 both, 1 only the first, 2 only the second, 3 neither.
  picked: number | null;
  correctIndex: number;
  correct: boolean;
  timedOut: boolean;
  words: Array<{ word: string; shown: string; right: boolean }>;
  // Half-hearts a miss cost and left.
  halfHearts?: number;
  left?: number;
}

export interface BattleLogSession {
  mode: WordBattleLogMode;
  playId: number;
  status: 'won' | 'lost';
  engine: number;
  wordId: number;
  word: string;
  wordLevel: number;
  hearts: number;
  updatedAt: number;
  turns: BattleLogTurn[];
  lastWord?: BattleLogLastWord;
}

export interface BattleLogPayload {
  wordId: number;
  word: string;
  wordLevel: number;
  wordStatus: string;
  rehuntReadyAt?: number;
  canRehuntNow?: boolean;
  sessions: BattleLogSession[];
}

export function buildWordBattleChallengeKey({
  mode,
  playId,
  questionIndex,
  claimIndex
}: {
  mode: WordBattleLogMode;
  playId: number;
  questionIndex: number;
  claimIndex?: number | null;
}) {
  return `${mode}:${playId}:${questionIndex}${
    typeof claimIndex === 'number' && claimIndex >= 0 ? `:${claimIndex}` : ''
  }`;
}

export function isWordBattleChallengeSettled(
  review?: WordBattleChallengeState,
  savedReview?: SavedWordBattleChallengeReview | null,
  rewritten?: boolean
) {
  return Boolean(
    savedReview ||
      rewritten ||
      review?.status === 'complete' ||
      (review?.status === 'error' && (review.savedReview || review.rewritten))
  );
}

export function wordBattleChallengeButtonLabel(
  review?: WordBattleChallengeState,
  savedReview?: SavedWordBattleChallengeReview | null,
  rewritten?: boolean
) {
  const effectiveSaved =
    savedReview || (review?.status === 'error' ? review.savedReview : null);
  const outcome =
    review?.status === 'complete'
      ? review.result.outcome
      : effectiveSaved?.outcome;
  if (outcome === 'accepted') return 'Challenge accepted';
  if (outcome === 'broken') return 'Disabled · Review';
  if (outcome === 'rejected') return 'Challenge rejected';
  if (effectiveSaved) return 'Already reviewed';
  if (review?.status === 'pending') return 'View progress';
  if (rewritten || (review?.status === 'error' && review.rewritten)) {
    return 'Updated since';
  }
  if (review?.status === 'error') return 'Review status';
  return 'Challenge';
}

type ReviewMap = Readonly<Record<string, WordBattleChallengeState>>;
const EMPTY: ReviewMap = Object.freeze({});

// Tab-local cache of in-flight and completed Word Battle challenge reviews
// keyed by (userId, challengeKey), mirroring Grammarbles' challengeReviews.ts.
export function createWordBattleChallengeStore() {
  const byUser = new Map<number, ReviewMap>();
  const listeners = new Set<() => void>();

  function get(userId: number): ReviewMap {
    return byUser.get(userId) || EMPTY;
  }

  function publish(
    userId: number,
    challengeKey: string,
    review: WordBattleChallengeState
  ) {
    byUser.set(userId, { ...get(userId), [challengeKey]: review });
    listeners.forEach((notify) => notify());
  }

  return {
    get,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    async start(
      userId: number,
      challengeKey: string,
      request: (
        onThought: (text: string, isDelta?: boolean) => void
      ) => Promise<WordBattleChallengeResult>
    ) {
      const existing = get(userId)[challengeKey];
      if (
        !userId ||
        !challengeKey ||
        existing?.status === 'pending' ||
        existing?.status === 'complete' ||
        (existing?.status === 'error' && !existing.canRetry)
      ) {
        return null;
      }
      publish(userId, challengeKey, { status: 'pending', thought: '' });
      try {
        const result = await request((text, isDelta) => {
          const current = get(userId)[challengeKey];
          if (current?.status !== 'pending') return;
          publish(userId, challengeKey, {
            status: 'pending',
            thought: isDelta ? current.thought + text : text
          });
        });
        if (typeof result?.justified !== 'boolean') {
          throw new Error('The review result did not reach us.');
        }
        publish(userId, challengeKey, { status: 'complete', result });
        return result;
      } catch (error: any) {
        publish(userId, challengeKey, {
          status: 'error',
          message: error?.message || 'The review result did not reach us.',
          canRetry:
            error?.status !== 401 &&
            !error?.challengeReview &&
            !error?.rewritten,
          ...(error?.challengeReview
            ? { savedReview: error.challengeReview }
            : {}),
          ...(error?.rewritten ? { rewritten: true } : {})
        });
        return null;
      }
    }
  };
}
