import {
  GRADING_DURATION_MULTIPLIER,
  MIN_GRADING_DURATION_MS,
  PROGRESS_MILESTONE_HOLD,
  PROGRESS_TICK_MS
} from '../constants';

export interface MutableRefLike<T> {
  current: T;
}

export interface ProgressTimerScheduler {
  now: () => number;
  setInterval: (
    callback: () => void,
    delayMs: number
  ) => ReturnType<typeof setInterval>;
  clearInterval: (timer: ReturnType<typeof setInterval>) => void;
}

const defaultScheduler: ProgressTimerScheduler = {
  now: () => Date.now(),
  setInterval: (callback, delayMs) => setInterval(callback, delayMs),
  clearInterval: (timer) => clearInterval(timer)
};

export interface AnimateProgressOptions {
  currentRef: MutableRefLike<number>;
  targetRef: MutableRefLike<number>;
  newTarget: number;
  setter: (value: number) => void;
  animationRef: MutableRefLike<ReturnType<typeof setInterval> | null>;
  duration?: number;
  shouldStop?: () => boolean;
  scheduler?: ProgressTimerScheduler;
}

export interface ApplyGradingProgressFloorOptions {
  nextProgress: number;
  progressRef: MutableRefLike<number>;
  targetRef: MutableRefLike<number>;
  animationRef: MutableRefLike<ReturnType<typeof setInterval> | null>;
  setProgress: (value: number) => void;
  scheduler?: Pick<ProgressTimerScheduler, 'clearInterval'>;
}

export interface ResetGradingProgressOptions {
  completeRef: MutableRefLike<boolean>;
  progressRef: MutableRefLike<number>;
  targetRef: MutableRefLike<number>;
  animationRef: MutableRefLike<ReturnType<typeof setInterval> | null>;
  setProgress: (value: number) => void;
  setMessage: (message: string) => void;
  initialMessage?: string;
  scheduler?: Pick<ProgressTimerScheduler, 'clearInterval'>;
}

export interface ApplyGradingProgressEventOptions {
  step: unknown;
  progress: unknown;
  durationMs?: number;
  isGradingScreen: () => boolean;
  completeRef: MutableRefLike<boolean>;
  progressRef: MutableRefLike<number>;
  targetRef: MutableRefLike<number>;
  animationRef: MutableRefLike<ReturnType<typeof setInterval> | null>;
  setProgress: (value: number) => void;
  setMessage: (message: string) => void;
  bumpStageVersion: () => void;
  scheduler?: ProgressTimerScheduler;
}

export function stopProgressAnimation(
  animationRef: MutableRefLike<ReturnType<typeof setInterval> | null>,
  scheduler: Pick<ProgressTimerScheduler, 'clearInterval'> = defaultScheduler
) {
  if (animationRef.current) {
    scheduler.clearInterval(animationRef.current);
    animationRef.current = null;
  }
}

export function computeGradingDurationMs(durationMs?: number): number {
  return typeof durationMs === 'number' &&
    Number.isFinite(durationMs) &&
    durationMs > 0
    ? Math.max(
        Math.round(durationMs * GRADING_DURATION_MULTIPLIER),
        MIN_GRADING_DURATION_MS
      )
    : MIN_GRADING_DURATION_MS;
}

export function applyGradingProgressFloor({
  nextProgress,
  progressRef,
  targetRef,
  animationRef,
  setProgress,
  scheduler = defaultScheduler
}: ApplyGradingProgressFloorOptions): number {
  stopProgressAnimation(animationRef, scheduler);
  const clamped = Number.isFinite(nextProgress)
    ? Math.max(progressRef.current, Math.min(100, Math.max(0, nextProgress)))
    : progressRef.current;
  progressRef.current = clamped;
  targetRef.current = Math.max(targetRef.current, clamped);
  setProgress(clamped);
  return clamped;
}

export function resetGradingProgressState({
  completeRef,
  progressRef,
  targetRef,
  animationRef,
  setProgress,
  setMessage,
  initialMessage = 'Submitting...',
  scheduler = defaultScheduler
}: ResetGradingProgressOptions) {
  stopProgressAnimation(animationRef, scheduler);
  completeRef.current = false;
  progressRef.current = 0;
  targetRef.current = 0;
  setProgress(0);
  setMessage(initialMessage);
}

export function animateProgress({
  currentRef,
  targetRef,
  newTarget,
  setter,
  animationRef,
  duration = 10000,
  shouldStop,
  scheduler = defaultScheduler
}: AnimateProgressOptions) {
  if (shouldStop?.()) {
    stopProgressAnimation(animationRef, scheduler);
    return;
  }

  if (
    !Number.isFinite(newTarget) ||
    newTarget <= currentRef.current ||
    newTarget < targetRef.current
  ) {
    return;
  }

  stopProgressAnimation(animationRef, scheduler);

  const startValue = currentRef.current;
  targetRef.current = Math.max(targetRef.current, newTarget);
  const effectiveTarget = Math.max(
    startValue,
    newTarget >= 100 ? 100 : newTarget - PROGRESS_MILESTONE_HOLD
  );
  if (effectiveTarget <= startValue) {
    return;
  }

  const startedAt = scheduler.now();

  animationRef.current = scheduler.setInterval(() => {
    if (shouldStop?.()) {
      stopProgressAnimation(animationRef, scheduler);
      return;
    }

    const elapsed = scheduler.now() - startedAt;
    const normalizedTime = Math.max(elapsed / duration, 0);
    const easedProgress = 1 - Math.exp(-4 * normalizedTime);
    const nextValue =
      startValue + (effectiveTarget - startValue) * easedProgress;
    const normalizedValue = Math.min(
      effectiveTarget,
      Math.max(currentRef.current, nextValue)
    );
    const displayValue = Math.round(normalizedValue * 10) / 10;

    if (displayValue > currentRef.current) {
      currentRef.current = displayValue;
      setter(displayValue);
    }

    if (
      elapsed >= duration * 1.5 ||
      effectiveTarget - normalizedValue <= 0.05
    ) {
      stopProgressAnimation(animationRef, scheduler);
      const settledValue = Math.max(
        currentRef.current,
        Math.round(effectiveTarget * 10) / 10
      );
      if (settledValue > currentRef.current) {
        currentRef.current = settledValue;
        setter(settledValue);
      }
    }
  }, PROGRESS_TICK_MS);
}

export function applyGradingProgressEvent({
  step,
  progress,
  durationMs,
  isGradingScreen,
  completeRef,
  progressRef,
  targetRef,
  animationRef,
  setProgress,
  setMessage,
  bumpStageVersion,
  scheduler = defaultScheduler
}: ApplyGradingProgressEventOptions): boolean {
  if (!isGradingScreen() || completeRef.current) {
    return false;
  }

  const numericProgress =
    typeof progress === 'number'
      ? progress
      : typeof progress === 'string' && progress.trim() !== ''
        ? Number(progress)
        : Number.NaN;
  if (!Number.isFinite(numericProgress)) {
    return false;
  }

  const clamped = Math.max(0, Math.min(100, numericProgress));
  if (clamped < progressRef.current || clamped < targetRef.current) {
    return false;
  }

  const normalizedStep = typeof step === 'string' ? step.trim() : '';
  if (normalizedStep) {
    setMessage(normalizedStep);
  }
  bumpStageVersion();

  if (clamped >= 100) {
    applyGradingProgressFloor({
      nextProgress: 100,
      progressRef,
      targetRef,
      animationRef,
      setProgress,
      scheduler
    });
    return true;
  }

  animateProgress({
    currentRef: progressRef,
    targetRef,
    newTarget: clamped,
    setter: setProgress,
    animationRef,
    duration: computeGradingDurationMs(durationMs),
    shouldStop: () => completeRef.current || !isGradingScreen(),
    scheduler
  });
  return true;
}
