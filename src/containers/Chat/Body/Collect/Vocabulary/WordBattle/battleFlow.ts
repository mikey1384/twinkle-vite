// Word Battle Flow "Big Wins" (2026-12-03): client types, compact HUD labels,
// and narration helpers driven strictly by canonical server battle state.
import { QuestionType } from './lines';

export type MomentumMultiplier = 1 | 2 | 3;
export type HuntStreakTier = 'none' | 'spark' | 'warm' | 'fortune' | 'mythic';

export interface BattleFlowMeter {
  momentum: number;
  momentumMax: number;
  momentumMultiplier: MomentumMultiplier;
  fever: boolean;
  guard: number;
  guardMax: number;
  weakType: QuestionType | null;
  staggered: boolean;
}

export interface BossTelegraphView {
  moveName: string;
  // A special attack: an exam-level word.
  exam?: 'toefl' | 'sat';
}

export interface HuntStreakView {
  count: number;
  tier: HuntStreakTier;
  escalated?: boolean;
}

export const WEAKNESS_SHORT_LABELS: Record<QuestionType, string> = {
  meaning: 'FIGHT',
  gap: 'SPELL',
  use: 'CHARM',
  truefalse: 'COMBO',
  bee: 'INCANT',
  mirror: 'MIRROR'
};

export interface HuntStreakBadgeMeta {
  tier: Exclude<HuntStreakTier, 'none'>;
  icon: string;
  label: string;
  shortLabel: string;
}

export function huntStreakMeta(streak?: HuntStreakView | null): HuntStreakBadgeMeta | null {
  if (!streak || streak.count < 2 || streak.tier === 'none') return null;
  switch (streak.tier) {
    case 'mythic':
      return {
        tier: 'mythic',
        icon: '👑',
        label: `MYTHIC BOUNTY · ${streak.count}`,
        shortLabel: `MYTHIC · ${streak.count}`
      };
    case 'fortune':
      return {
        tier: 'fortune',
        icon: '⚡',
        label: `HUNTER'S FORTUNE · ${streak.count}`,
        shortLabel: `FORTUNE · ${streak.count}`
      };
    case 'warm':
      return {
        tier: 'warm',
        icon: '🔥',
        label: `WARM TRAIL · ${streak.count}`,
        shortLabel: `WARM · ${streak.count}`
      };
    case 'spark':
      return {
        tier: 'spark',
        icon: '✦',
        label: `${streak.count} WIN STREAK`,
        shortLabel: `${streak.count} STREAK`
      };
    default:
      return null;
  }
}

export function momentumBadgeText(flow: BattleFlowMeter): string {
  if (flow.fever) return 'FEVER ×3';
  if (flow.momentumMultiplier === 2) return '×2';
  return '×1';
}

export function telegraphTurnLine(word: string, moveName: string, attacker?: string) {
  const W = word.toUpperCase();
  const suffix = attacker ? ` (${attacker.toUpperCase()})` : '';
  return `${W} charges ${moveName}! Answer cleanly to COUNTER BREAK!${suffix}`;
}

export const EXAM_LABELS = { toefl: 'TOEFL WORD', sat: 'SAT+ WORD' } as const;

export function examTurnLine(word: string, exam: 'toefl' | 'sat', attacker?: string) {
  const level = exam === 'sat' ? 'an SAT-level' : 'a TOEFL-level';
  return `${word.toUpperCase()} hurls ${level} word${attacker ? `: ${attacker.toUpperCase()}` : ''}!`;
}

export function streakEscalationLine(streak?: HuntStreakView | null): string | null {
  if (!streak?.escalated) return null;
  switch (streak.tier) {
    case 'mythic':
      return `MYTHIC BOUNTY (${streak.count} in a row)! Your hunt aura blazes gold!`;
    case 'fortune':
      return `HUNTER'S FORTUNE (${streak.count} in a row)! The trail glows bright!`;
    case 'warm':
      return `WARM TRAIL (${streak.count} in a row)! You're heating up!`;
    case 'spark':
      return `${streak.count} wins in a row! Keep the streak alive!`;
    default:
      return null;
  }
}
