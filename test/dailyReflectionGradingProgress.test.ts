import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  animateProgress,
  applyGradingProgressEvent,
  applyGradingProgressFloor,
  resetGradingProgressState,
  type ProgressTimerScheduler
} from '../src/components/Modals/DailyQuestionModal/DailyQuestionPanel/helpers/gradingProgress';

interface ScheduledInterval {
  id: number;
  callback: () => void;
  delayMs: number;
  nextRunAt: number;
  cleared: boolean;
}

function createFakeScheduler(initialNow = 1_000_000) {
  let now = initialNow;
  let nextId = 1;
  const intervals = new Map<number, ScheduledInterval>();
  const allCreated: ScheduledInterval[] = [];

  const scheduler: ProgressTimerScheduler = {
    now: () => now,
    setInterval: (callback, delayMs) => {
      const id = nextId++;
      const entry: ScheduledInterval = {
        id,
        callback,
        delayMs,
        nextRunAt: now + delayMs,
        cleared: false
      };
      intervals.set(id, entry);
      allCreated.push(entry);
      return id as unknown as ReturnType<typeof setInterval>;
    },
    clearInterval: (timer) => {
      const id = timer as unknown as number;
      const entry = intervals.get(id);
      if (entry) {
        entry.cleared = true;
        intervals.delete(id);
      }
    }
  };

  function advanceBy(ms: number) {
    const target = now + ms;
    while (true) {
      let earliest: ScheduledInterval | null = null;
      for (const entry of intervals.values()) {
        if (entry.nextRunAt <= target) {
          if (!earliest || entry.nextRunAt < earliest.nextRunAt) {
            earliest = entry;
          }
        }
      }
      if (!earliest) {
        break;
      }
      now = earliest.nextRunAt;
      earliest.nextRunAt += earliest.delayMs;
      earliest.callback();
    }
    now = target;
  }

  return {
    scheduler,
    advanceBy,
    activeCount: () => intervals.size,
    getLastCreated: () => allCreated[allCreated.length - 1] ?? null
  };
}

function createHarness() {
  const clock = createFakeScheduler();
  let screen: 'loading' | 'start' | 'writing' | 'grading' | 'result' = 'grading';
  let progress = 0;
  let message = '';
  let stageVersion = 0;
  const progressHistory: number[] = [];

  const completeRef = { current: false };
  const progressRef = { current: 0 };
  const targetRef = { current: 0 };
  const animationRef: { current: ReturnType<typeof setInterval> | null } = {
    current: null
  };

  const setProgress = (value: number) => {
    progress = value;
    progressHistory.push(value);
  };
  const setMessage = (value: string) => {
    message = value;
  };
  const bumpStageVersion = () => {
    stageVersion += 1;
  };

  return {
    clock,
    completeRef,
    progressRef,
    targetRef,
    animationRef,
    progressHistory,
    getScreen: () => screen,
    setScreen: (next: typeof screen) => {
      screen = next;
    },
    getProgress: () => progress,
    getMessage: () => message,
    getStageVersion: () => stageVersion,
    reset: () =>
      resetGradingProgressState({
        completeRef,
        progressRef,
        targetRef,
        animationRef,
        setProgress,
        setMessage,
        scheduler: clock.scheduler
      }),
    setFloor: (nextProgress: number) =>
      applyGradingProgressFloor({
        nextProgress,
        progressRef,
        targetRef,
        animationRef,
        setProgress,
        scheduler: clock.scheduler
      }),
    emitProgress: (step: unknown, nextProgress: unknown, durationMs?: number) =>
      applyGradingProgressEvent({
        step,
        progress: nextProgress,
        durationMs,
        isGradingScreen: () => screen === 'grading',
        completeRef,
        progressRef,
        targetRef,
        animationRef,
        setProgress,
        setMessage,
        bumpStageVersion,
        scheduler: clock.scheduler
      }),
    setProgress
  };
}

function assertMonotonic(values: number[]) {
  for (let i = 1; i < values.length; i++) {
    assert.ok(
      values[i] >= values[i - 1],
      `Expected monotonic progress, but retracted from ${values[i - 1]} to ${values[i]} at index ${i}`
    );
  }
}

test('completion arriving mid-interval stops animation, pins 100%, and never retracts', () => {
  const h = createHarness();
  h.reset();

  const accepted = h.emitProgress('Saving your reflection...', 90, 4000);
  assert.equal(accepted, true);
  assert.equal(h.clock.activeCount(), 1);

  h.clock.advanceBy(1200);
  const midProgress = h.getProgress();
  assert.ok(midProgress > 0 && midProgress < 89.2);

  const staleInterval = h.clock.getLastCreated();
  assert.ok(staleInterval);

  // HTTP completion arrives while the 90% interval is still running.
  h.completeRef.current = true;
  h.setFloor(100);
  h.clock.advanceBy(0);

  assert.equal(h.clock.activeCount(), 0);
  assert.equal(h.animationRef.current, null);
  assert.equal(h.getProgress(), 100);
  assert.equal(h.progressRef.current, 100);
  assert.equal(h.targetRef.current, 100);

  // Even a stray callback invocation after completion bails out cleanly.
  staleInterval.callback();
  assert.equal(h.getProgress(), 100);
  assert.equal(h.progressRef.current, 100);

  // Late socket events after completion are ignored completely.
  assert.equal(h.emitProgress('Saving your reflection...', 90, 4000), false);
  assert.equal(h.emitProgress('All set!', 100, 4000), false);
  assert.equal(h.getProgress(), 100);

  assertMonotonic(h.progressHistory);
});

test('All set! (100) commits immediately to 100 without crawling toward 99.2', () => {
  const h = createHarness();
  h.reset();

  assert.equal(h.emitProgress('Checking your ideas...', 70, 5000), true);
  h.clock.advanceBy(1000);
  assert.ok(h.getProgress() > 0 && h.getProgress() < 70);
  assert.equal(h.clock.activeCount(), 1);

  const stageBefore = h.getStageVersion();
  assert.equal(h.emitProgress('All set!', 100, 12000), true);

  assert.equal(h.clock.activeCount(), 0);
  assert.equal(h.animationRef.current, null);
  assert.equal(h.getProgress(), 100);
  assert.equal(h.progressRef.current, 100);
  assert.equal(h.targetRef.current, 100);
  assert.equal(h.getMessage(), 'All set!');
  assert.equal(h.getStageVersion(), stageBefore + 1);

  h.clock.advanceBy(5000);
  assert.equal(h.getProgress(), 100);
  assertMonotonic(h.progressHistory);
});

test('out-of-order lower, non-finite, and off-screen grading progress events are ignored', () => {
  const h = createHarness();
  h.reset();

  assert.equal(h.emitProgress('Polishing feedback...', 80, 5000), true);
  h.clock.advanceBy(800);
  const progressAfter80 = h.getProgress();
  const stageAfter80 = h.getStageVersion();
  assert.ok(progressAfter80 > 0 && progressAfter80 < 79.2);

  // Lower than gradingTargetRef (80), even if above current displayed progress.
  assert.equal(h.emitProgress('Reading your reflection...', 50, 5000), false);
  assert.equal(h.getMessage(), 'Polishing feedback...');
  assert.equal(h.getStageVersion(), stageAfter80);
  assert.equal(h.targetRef.current, 80);

  // Lower than both displayed progress and target.
  assert.equal(h.emitProgress('Starting...', 5, 5000), false);
  assert.equal(h.getMessage(), 'Polishing feedback...');
  assert.equal(h.getStageVersion(), stageAfter80);

  // Non-finite progress values are rejected.
  assert.equal(h.emitProgress('Bad 1', Number.NaN), false);
  assert.equal(h.emitProgress('Bad 2', Number.POSITIVE_INFINITY), false);
  assert.equal(h.emitProgress('Bad 3', null), false);
  assert.equal(h.emitProgress('Bad 4', ''), false);
  assert.equal(h.getMessage(), 'Polishing feedback...');
  assert.equal(h.getStageVersion(), stageAfter80);

  // Existing interval continues smoothly to settle at 79.2.
  h.clock.advanceBy(30_000);
  assert.equal(h.clock.activeCount(), 0);
  assert.equal(h.getProgress(), 79.2);
  assert.equal(h.progressRef.current, 79.2);

  // Events off the grading screen are ignored.
  h.setScreen('start');
  assert.equal(h.emitProgress('All set!', 100), false);
  assert.equal(h.getProgress(), 79.2);

  assertMonotonic(h.progressHistory);
});

test('recovery floor 95 stops active animation and prevents subsequent rollback', () => {
  const h = createHarness();
  h.reset();

  assert.equal(h.emitProgress('Evaluating...', 60, 6000), true);
  h.clock.advanceBy(1000);
  assert.ok(h.getProgress() > 0 && h.getProgress() < 60);
  assert.equal(h.clock.activeCount(), 1);

  // Recovery sets floor to 95.
  h.setFloor(95);
  assert.equal(h.clock.activeCount(), 0);
  assert.equal(h.animationRef.current, null);
  assert.equal(h.getProgress(), 95);
  assert.equal(h.progressRef.current, 95);
  assert.equal(h.targetRef.current, 95);

  // Stale socket event lower than 95 is ignored.
  assert.equal(h.emitProgress('Reading your reflection...', 80), false);
  assert.equal(h.getProgress(), 95);

  // Target just above 95 whose hold (95.5 - 0.8 = 94.7) would fall below 95 never retracts.
  assert.equal(h.emitProgress('Almost there...', 95.5), true);
  h.clock.advanceBy(20_000);
  assert.equal(h.getProgress(), 95);
  assert.equal(h.progressRef.current, 95);

  // Direct animateProgress call with a lower target is a strict no-op.
  animateProgress({
    currentRef: h.progressRef,
    targetRef: h.targetRef,
    newTarget: 40,
    setter: h.setProgress,
    animationRef: h.animationRef,
    duration: 5000,
    scheduler: h.clock.scheduler
  });
  assert.equal(h.clock.activeCount(), 0);
  assert.equal(h.getProgress(), 95);
  assert.equal(h.progressRef.current, 95);
  assert.equal(h.targetRef.current, 95.5);

  // Completion still advances cleanly from 95 to 100.
  assert.equal(h.emitProgress('All set!', 100), true);
  assert.equal(h.getProgress(), 100);
  assertMonotonic(h.progressHistory);
});

test('DailyQuestionPanel centralizes grading progress mutations behind monotonic helpers', () => {
  const root = process.cwd();
  const panelSource = readFileSync(
    join(
      root,
      'src/components/Modals/DailyQuestionModal/DailyQuestionPanel/index.tsx'
    ),
    'utf8'
  );

  assert.match(panelSource, /const stopGradingAnimation = useCallback/);
  assert.match(panelSource, /const setGradingProgressFloor = useCallback/);
  assert.match(panelSource, /const resetGradingProgress = useCallback/);
  assert.match(panelSource, /applyGradingProgressEvent\(/);
  assert.match(
    panelSource,
    /gradingCompleteRef\.current = true;\s*setGradingProgressFloor\(100\);\s*setGradingMessage\('All set!'\);/
  );
  // All 4 recovery sites use setGradingProgressFloor(95).
  const floor95Matches = panelSource.match(/setGradingProgressFloor\(95\)/g) ?? [];
  assert.equal(floor95Matches.length, 4);
  // No raw setGradingProgress(...) calls bypass the monotonic helpers.
  assert.doesNotMatch(panelSource, /\bsetGradingProgress\(/);
});
