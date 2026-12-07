import type { DailyReflectionMode } from './storage';

export interface DailyQuestionLoadingProgressSnapshot {
  step: string;
  progress: number;
  dayIndex: number;
  updatedAt: number;
}

const DAILY_QUESTION_DAY_EPOCH_MS = Date.UTC(2022, 0, 1, 0, 0, 0);
const DAILY_QUESTION_MS_IN_DAY = 86_400_000;
const DAILY_QUESTION_LOADING_PROGRESS_TTL_MS = 5 * 60 * 1000;
export const DAILY_QUESTION_MAX_PENDING_PROGRESS = 98;

const progressByKey = new Map<string, DailyQuestionLoadingProgressSnapshot>();

export function getCurrentDailyQuestionDayIndex(now = Date.now()): number {
  return Math.floor((now - DAILY_QUESTION_DAY_EPOCH_MS) / DAILY_QUESTION_MS_IN_DAY);
}

function makeKey(userId: number, mode: DailyReflectionMode, dayIndex: number) {
  return `${userId}:${mode}:${dayIndex}`;
}

function normalizeSnapshot(
  step: unknown,
  progress: unknown
): { step: string; progress: number } | null {
  const normalizedStep = typeof step === 'string' ? step.trim() : '';
  const numericProgress = Number(progress);
  if (!normalizedStep || !Number.isFinite(numericProgress)) {
    return null;
  }
  return {
    step: normalizedStep,
    progress: Math.max(
      0,
      Math.min(DAILY_QUESTION_MAX_PENDING_PROGRESS, numericProgress)
    )
  };
}

export function readDailyQuestionLoadingProgress(
  userId: number | null | undefined,
  mode: DailyReflectionMode,
  now = Date.now(),
  dayIndex = getCurrentDailyQuestionDayIndex(now)
): DailyQuestionLoadingProgressSnapshot | null {
  if (!userId) return null;
  const key = makeKey(userId, mode, dayIndex);
  const existing = progressByKey.get(key);
  if (!existing) return null;
  if (now - existing.updatedAt > DAILY_QUESTION_LOADING_PROGRESS_TTL_MS) {
    progressByKey.delete(key);
    return null;
  }
  return { ...existing };
}

export function recordDailyQuestionLoadingProgress({
  userId,
  mode,
  step,
  progress,
  now = Date.now(),
  dayIndex = getCurrentDailyQuestionDayIndex(now),
  allowRegress = false
}: {
  userId: number | null | undefined;
  mode: DailyReflectionMode;
  step: unknown;
  progress: unknown;
  now?: number;
  dayIndex?: number;
  allowRegress?: boolean;
}): {
  snapshot: DailyQuestionLoadingProgressSnapshot | null;
  didAdvance: boolean;
} {
  if (!userId) {
    return { snapshot: null, didAdvance: false };
  }
  const normalized = normalizeSnapshot(step, progress);
  if (!normalized) {
    return {
      snapshot: readDailyQuestionLoadingProgress(userId, mode, now, dayIndex),
      didAdvance: false
    };
  }
  const key = makeKey(userId, mode, dayIndex);
  const existing = readDailyQuestionLoadingProgress(userId, mode, now, dayIndex);
  if (!allowRegress && existing && normalized.progress < existing.progress) {
    return { snapshot: existing, didAdvance: false };
  }
  const nextProgress =
    allowRegress || !existing
      ? normalized.progress
      : Math.max(existing.progress, normalized.progress);
  const didAdvance =
    !existing ||
    nextProgress !== existing.progress ||
    normalized.step !== existing.step;
  const nextSnapshot: DailyQuestionLoadingProgressSnapshot = {
    step: normalized.step,
    progress: nextProgress,
    dayIndex,
    updatedAt: now
  };
  progressByKey.set(key, nextSnapshot);
  return { snapshot: nextSnapshot, didAdvance };
}

export function clearDailyQuestionLoadingProgress(
  userId: number | null | undefined,
  mode: DailyReflectionMode
) {
  if (!userId) return;
  const prefix = `${userId}:${mode}:`;
  for (const key of progressByKey.keys()) {
    if (key.startsWith(prefix)) {
      progressByKey.delete(key);
    }
  }
}

export function resetDailyQuestionLoadingProgressStore() {
  progressByKey.clear();
}
