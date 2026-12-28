import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  clearDailyQuestionLoadingProgress,
  DAILY_QUESTION_MAX_PENDING_PROGRESS,
  getCurrentDailyQuestionDayIndex,
  readDailyQuestionLoadingProgress,
  recordDailyQuestionLoadingProgress,
  resetDailyQuestionLoadingProgressStore
} from '../src/components/Modals/DailyQuestionModal/DailyQuestionPanel/helpers/loadingProgressStore';

test('loadingProgressStore retains monotonic progress across unmount/remount, caps pending progress at 98, and isolates mode/user/day', () => {
  resetDailyQuestionLoadingProgressStore();
  const t0 = Date.UTC(2026, 11, 7, 23, 58, 0); // 2 minutes before UTC midnight
  const day0 = getCurrentDailyQuestionDayIndex(t0);

  const first = recordDailyQuestionLoadingProgress({
    userId: 19109,
    mode: 'classic',
    step: 'Remembering who you are...',
    progress: 15,
    now: t0
  });
  assert.equal(first.didAdvance, true);
  assert.deepEqual(readDailyQuestionLoadingProgress(19109, 'classic', t0 + 500), {
    step: 'Remembering who you are...',
    progress: 15,
    dayIndex: day0,
    updatedAt: t0
  });

  // Classic and Training progress stay isolated for the same user
  assert.equal(readDailyQuestionLoadingProgress(19109, 'training', t0 + 500), null);
  assert.equal(readDailyQuestionLoadingProgress(99999, 'classic', t0 + 500), null);

  // Pending progress is capped at 98 so Try again is never locked out before payload arrives
  const capped = recordDailyQuestionLoadingProgress({
    userId: 19109,
    mode: 'classic',
    step: "Today's question is ready!",
    progress: 100,
    now: t0 + 1000
  });
  assert.equal(capped.didAdvance, true);
  assert.equal(capped.snapshot?.progress, DAILY_QUESTION_MAX_PENDING_PROGRESS);

  // Out-of-order / regressive progress never moves the bar backward unless allowRegress is set
  const regressed = recordDailyQuestionLoadingProgress({
    userId: 19109,
    mode: 'classic',
    step: 'Remembering who you are...',
    progress: 15,
    now: t0 + 2000
  });
  assert.equal(regressed.didAdvance, false);
  assert.equal(regressed.snapshot?.progress, DAILY_QUESTION_MAX_PENDING_PROGRESS);

  const canonicalReset = recordDailyQuestionLoadingProgress({
    userId: 19109,
    mode: 'classic',
    step: 'Thinking of an angle for today...',
    progress: 35,
    now: t0 + 2500,
    allowRegress: true
  });
  assert.equal(canonicalReset.didAdvance, true);
  assert.equal(canonicalReset.snapshot?.progress, 35);

  // UTC day rollover isolates yesterday's progress even within the 5-minute TTL
  const afterMidnight = t0 + 3 * 60 * 1000;
  assert.equal(getCurrentDailyQuestionDayIndex(afterMidnight), day0 + 1);
  assert.equal(
    readDailyQuestionLoadingProgress(19109, 'classic', afterMidnight),
    null
  );

  // Clearing removes only the targeted (userId, mode) entry across days
  recordDailyQuestionLoadingProgress({
    userId: 19109,
    mode: 'training',
    step: "Crafting today's question...",
    progress: 75,
    now: afterMidnight
  });
  clearDailyQuestionLoadingProgress(19109, 'classic');
  assert.equal(
    readDailyQuestionLoadingProgress(19109, 'training', afterMidnight + 1000)
      ?.progress,
    75
  );

  // Entries expire automatically after TTL
  assert.equal(
    readDailyQuestionLoadingProgress(
      19109,
      'training',
      afterMidnight + 6 * 60 * 1000
    ),
    null
  );
});

test('Daily Reflection client disables collapseGet, aborts stale loads, guards socket/day rollover, and keeps translator-safe retry UI', () => {
  const root = process.cwd();
  const contentHelpers = readFileSync(
    join(root, 'src/contexts/requestHelpers/content.ts'),
    'utf8'
  );
  const helperRegistry = readFileSync(
    join(root, 'src/contexts/requestHelpers/index.ts'),
    'utf8'
  );
  const panelSource = readFileSync(
    join(
      root,
      'src/components/Modals/DailyQuestionModal/DailyQuestionPanel/index.tsx'
    ),
    'utf8'
  );
  const progressScreenSource = readFileSync(
    join(
      root,
      'src/components/Modals/DailyQuestionModal/DailyQuestionPanel/ProgressScreen.tsx'
    ),
    'utf8'
  );
  const pageSource = readFileSync(
    join(root, 'src/containers/DailyReflection/index.tsx'),
    'utf8'
  );

  assert.match(helperRegistry, /'getDailyQuestionGenerationStatus'/);
  assert.match(contentHelpers, /async getDailyQuestionGenerationStatus\(/);
  assert.match(
    contentHelpers,
    /\/content\/daily-question\/generation-status\?mode=/
  );
  // getDailyQuestion, getDailyTrainingQuestion, and getDailyQuestionGenerationStatus
  // all set collapseKey: null and forward AbortSignal.
  assert.match(contentHelpers, /collapseKey: null/);

  // Panel caps pending progress at 98, ignores socket progress off the loading
  // screen, aborts on unmount/retry, clears store on catch & manual retry,
  // guards dayIndex rollover, and exposes Try again on both slow loads and errors.
  assert.match(panelSource, /screenRef\.current !== 'loading'/);
  assert.match(panelSource, /DAILY_QUESTION_MAX_PENDING_PROGRESS/);
  assert.match(panelSource, /new AbortController\(\)/);
  assert.match(panelSource, /abortController\.abort\(\)/);
  assert.match(panelSource, /pollAbortController\.abort\(\)/);
  assert.match(panelSource, /DAILY_QUESTION_READY_MIN_WAIT_BEFORE_RECOVERY_MS/);
  assert.match(panelSource, /getDailyQuestionGenerationStatusRef\.current/);
  assert.match(panelSource, /status\.status === 'ready'/);
  assert.match(panelSource, /onSlowAction=\{handleRetryLoad\}/);
  assert.match(panelSource, /onAction=\{unsent\?\.closed \? undefined : handleUnsentAction\}/);
  assert.match(panelSource, /clearPendingSubmission\(\);\s*handleRetryLoad\(\);/);

  // DailyReflectionPage handles loadDailyReflectionModes rejections cleanly.
  assert.match(pageSource, /try \{\s*const data = await loadDailyReflectionModes\(\)/);
  assert.match(pageSource, /initialLoadingDayIndex=\{modes\?\.dayIndex \?\? null\}/);

  // ProgressScreen wraps dynamic text in span elements for translator safety
  // and exposes slow-load recovery action cleanly.
  assert.match(
    progressScreenSource,
    /<p className=\{titleCls\}>\s*<span>\{text\}<\/span>\s*<\/p>/
  );
  assert.match(progressScreenSource, /slowActionVisible\?: boolean/);
  assert.match(progressScreenSource, /onClick=\{onSlowAction\}/);
});
