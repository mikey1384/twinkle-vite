import type { ArenaSoloCatalystDropOdds } from './types';

export type BossExpression = 'confident' | 'warning' | 'intense' | 'respect';

export const BOSS_INTRO_SEEN_STORAGE_KEY = 'twinkle.arena.bossIntroSeen.v1';
export const BOSS_INTRO_MUTE_STORAGE_KEY = 'twinkle.arena.bossIntroMuted.v1';

export type CutscenePhase = 'splash' | 'dialogue' | 'done';

export interface CutsceneState {
  phase: CutscenePhase;
  beatIndex: number;
  beatCount: number;
}

export function createInitialCutsceneState(
  beatCount: number,
  skipIntro = false
): CutsceneState {
  const safeCount = Math.max(1, Math.floor(beatCount));
  if (skipIntro) {
    return { phase: 'done', beatIndex: safeCount - 1, beatCount: safeCount };
  }
  return { phase: 'splash', beatIndex: 0, beatCount: safeCount };
}

export function advanceCutscene(state: CutsceneState): CutsceneState {
  if (state.phase === 'splash') {
    return { ...state, phase: 'dialogue', beatIndex: 0 };
  }
  if (state.phase === 'dialogue') {
    if (state.beatIndex + 1 < state.beatCount) {
      return { ...state, beatIndex: state.beatIndex + 1 };
    }
    return state;
  }
  return state;
}

export function stepBackCutscene(state: CutsceneState): CutsceneState {
  if (state.phase === 'dialogue' && state.beatIndex > 0) {
    return { ...state, beatIndex: state.beatIndex - 1 };
  }
  return state;
}

export function skipCutscene(state: CutsceneState): CutsceneState {
  return {
    ...state,
    phase: 'done',
    beatIndex: Math.max(0, state.beatCount - 1)
  };
}

// Formats a canonical probability (0..1) into a crisp human percentage label
// without noisy trailing zeros: 0.06 -> "6%", 0.005 -> "0.5%", 0.0375 -> "3.75%", 0.0009 -> "0.09%".
export function formatCatalystPercent(chance: number): string {
  if (!Number.isFinite(chance) || chance <= 0) return '0%';
  const pct = chance * 100;
  if (pct >= 10) {
    const rounded = Math.round((pct + 1e-12) * 10) / 10;
    return `${rounded}%`;
  }
  const rounded = Math.round((pct + 1e-12) * 100) / 100;
  return `${rounded < 0.01 ? '<0.01' : rounded}%`;
}

export function summarizeSoloCatalystStrip(
  odds: ArenaSoloCatalystDropOdds | null | undefined,
  assisted: boolean,
  loading = true
):
  | { kind: 'loading' }
  | { kind: 'unavailable'; message: string }
  | { kind: 'assisted'; message: string }
  | { kind: 'capped'; message: string }
  | { kind: 'empty'; message: string }
  | {
      kind: 'rates';
      firstDefeat: boolean;
      entries: {
        itemSlug: 'solar_relic' | 'elite_prism' | 'rare_spark';
        name: string;
        rarity: 'legendary' | 'epic' | 'rare';
        chance: number;
        pctLabel: string;
      }[];
    } {
  if (assisted) {
    return {
      kind: 'assisted',
      message: 'Assisted run — switch to Solo for rare catalyst drops.'
    };
  }
  if (!odds) {
    if (loading) return { kind: 'loading' };
    return {
      kind: 'unavailable',
      message: 'Solo catalyst drop odds are unavailable right now.'
    };
  }
  if (odds.dailyCapReached) {
    return {
      kind: 'capped',
      message: `Daily repeat boss loot cap (${odds.repeatDailyLimit}/day) reached — resets 9:00 AM KST.`
    };
  }
  const nonZero = (odds.drops || []).filter(
    (entry) => Number.isFinite(entry.chance) && entry.chance > 0
  );
  if (!nonZero.length) {
    return {
      kind: 'empty',
      message:
        'No rare catalyst drops on this repeat — try Normal or Hard (Medium/Full) Solo.'
    };
  }
  return {
    kind: 'rates',
    firstDefeat: odds.firstDefeat,
    entries: nonZero.map((entry) => ({
      ...entry,
      pctLabel: formatCatalystPercent(entry.chance)
    }))
  };
}

export function hasSeenBossIntro(
  examKey: string,
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store || !examKey) return false;
  try {
    const raw = store.getItem(BOSS_INTRO_SEEN_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.[examKey] === true;
  } catch {
    return false;
  }
}

export function markBossIntroSeen(
  examKey: string,
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store || !examKey) return;
  try {
    const raw = store.getItem(BOSS_INTRO_SEEN_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    const next =
      parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? { ...parsed, [examKey]: true }
        : { [examKey]: true };
    store.setItem(BOSS_INTRO_SEEN_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore private-browsing / storage quota errors
  }
}

export function isBossIntroMuted(
  storage?: Pick<Storage, 'getItem'> | null
): boolean {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return false;
  try {
    return store.getItem(BOSS_INTRO_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setBossIntroMuted(
  muted: boolean,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const store =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!store) return;
  try {
    store.setItem(BOSS_INTRO_MUTE_STORAGE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}
