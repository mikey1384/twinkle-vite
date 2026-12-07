import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  createPreviewBootWatchdog,
  PREVIEW_BRIDGE_CONFIRMED_LOAD_FALLBACK_MS,
  PREVIEW_BRIDGE_NO_LOAD_TIMEOUT_MS,
  PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS,
  type PreviewBootWatchdogTimeoutEvent
} from '../src/containers/Build/PreviewPanel/helpers/previewBootWatchdog';
import {
  shouldKeepInactiveRuntimeSession,
  shouldResetReturningRuntimeSession
} from '../src/containers/Build/Runtime/helpers/keepAliveSessionHealth';
import {
  createPreviewLoadFailureReporter,
  detectPreviewBrowserFamily,
  extractPreviewHost
} from '../src/helpers/previewLoadTelemetryCore';

function createFakeClock() {
  let now = 10_000;
  let nextId = 1;
  const timers = new Map<number, { fireAt: number; callback: () => void }>();

  return {
    now: () => now,
    scheduleTimer(callback: () => void, ms: number) {
      const id = nextId++;
      timers.set(id, { fireAt: now + ms, callback });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
    cancelTimer(handle: ReturnType<typeof setTimeout>) {
      timers.delete(handle as unknown as number);
    },
    advance(ms: number) {
      const target = now + ms;
      while (true) {
        let earliestId: number | null = null;
        let earliestFireAt = Infinity;
        for (const [id, entry] of timers.entries()) {
          if (entry.fireAt <= target && entry.fireAt < earliestFireAt) {
            earliestFireAt = entry.fireAt;
            earliestId = id;
          }
        }
        if (earliestId === null) break;
        const entry = timers.get(earliestId);
        timers.delete(earliestId);
        now = earliestFireAt;
        entry?.callback();
      }
      now = target;
    },
    pendingCount() {
      return timers.size;
    }
  };
}

test('watchdog happy path: bridge confirmation before onLoad reveals immediately on load with zero retries', () => {
  const clock = createFakeClock();
  const autoRetries: PreviewBootWatchdogTimeoutEvent[] = [];
  const failures: PreviewBootWatchdogTimeoutEvent[] = [];
  const fallbackReveals: string[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: (_frame, src) => fallbackReveals.push(src),
    onAutoRetry: (event) => autoRetries.push(event),
    onFinalFailure: (event) => failures.push(event)
  });

  const src = 'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src, attempt: 1 });
  clock.advance(80);
  const confirmed = watchdog.noteBridgeConfirmed('primary');
  assert.equal(confirmed.shouldReveal, false);
  clock.advance(120);
  const loaded = watchdog.noteFrameLoad('primary', src);
  assert.equal(loaded.shouldReveal, true);
  assert.equal(clock.pendingCount(), 0);

  clock.advance(30_000);
  assert.equal(autoRetries.length, 0);
  assert.equal(failures.length, 0);
  assert.equal(fallbackReveals.length, 0);
});

test('watchdog happy path: onLoad before bridge confirmation waits calmly then reveals on confirmation', () => {
  const clock = createFakeClock();
  const autoRetries: PreviewBootWatchdogTimeoutEvent[] = [];
  const failures: PreviewBootWatchdogTimeoutEvent[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: () => {},
    onAutoRetry: (event) => autoRetries.push(event),
    onFinalFailure: (event) => failures.push(event)
  });

  const src = 'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src, attempt: 1 });
  clock.advance(150);
  // Bare onLoad must NOT reveal yet (could be chrome-error://chromewebdata/).
  assert.equal(watchdog.noteFrameLoad('primary', src).shouldReveal, false);

  clock.advance(180);
  const confirmed = watchdog.noteBridgeConfirmed('primary');
  assert.equal(confirmed.shouldReveal, true);
  assert.equal(confirmed.src, src);
  assert.equal(clock.pendingCount(), 0);

  clock.advance(30_000);
  assert.equal(autoRetries.length, 0);
  assert.equal(failures.length, 0);
});

test('watchdog reveals a confirmed live app via fallback if a slow subresource stalls onLoad', () => {
  const clock = createFakeClock();
  const reveals: Array<{ frame: string; src: string }> = [];
  const failures: PreviewBootWatchdogTimeoutEvent[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: (frame, src) => reveals.push({ frame, src }),
    onAutoRetry: () => {
      throw new Error('must not retry after bridge confirmed');
    },
    onFinalFailure: (event) => failures.push(event)
  });

  const src = 'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src, attempt: 1 });
  clock.advance(100);
  assert.equal(watchdog.noteBridgeConfirmed('primary').shouldReveal, false);
  clock.advance(PREVIEW_BRIDGE_CONFIRMED_LOAD_FALLBACK_MS - 1);
  assert.equal(reveals.length, 0);
  clock.advance(1);
  assert.deepEqual(reveals, [{ frame: 'primary', src }]);
  assert.equal(failures.length, 0);
});

test('silent onLoad without bridge (chrome-error://) triggers 1 transparent auto-retry, then final failure', () => {
  const clock = createFakeClock();
  const autoRetries: PreviewBootWatchdogTimeoutEvent[] = [];
  const failures: PreviewBootWatchdogTimeoutEvent[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: () => {
      throw new Error('dead frame must never reveal');
    },
    onAutoRetry: (event) => autoRetries.push(event),
    onFinalFailure: (event) => failures.push(event)
  });

  const src1 =
    'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src: src1, attempt: 1 });
  clock.advance(120);
  assert.equal(watchdog.noteFrameLoad('primary', src1).shouldReveal, false);

  clock.advance(PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS - 1);
  assert.equal(autoRetries.length, 0);
  assert.equal(failures.length, 0);

  clock.advance(1);
  assert.equal(autoRetries.length, 1);
  assert.equal(autoRetries[0].attempt, 1);
  assert.equal(autoRetries[0].nextAttempt, 2);
  assert.equal(autoRetries[0].hadOnLoad, true);
  assert.equal(autoRetries[0].elapsedMs, 120 + PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS);
  assert.equal(failures.length, 0);

  // Attempt 2 also hits silent onLoad without bridge -> final failure -> recovery UI.
  const src2 = `${src1}?previewRetry=2-abc12345`;
  watchdog.startAttempt({ frame: 'primary', src: src2, attempt: 2 });
  clock.advance(90);
  assert.equal(watchdog.noteFrameLoad('primary', src2).shouldReveal, false);
  clock.advance(PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS);

  assert.equal(autoRetries.length, 1);
  assert.equal(failures.length, 1);
  assert.equal(failures[0].attempt, 2);
  assert.equal(failures[0].hadOnLoad, true);
  assert.equal(failures[0].elapsedMs, 90 + PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS);
});

test('stalled frame with no onLoad waits full 18s slow-network window, auto-retries once, and heals cleanly when retry confirms', () => {
  const clock = createFakeClock();
  const autoRetries: PreviewBootWatchdogTimeoutEvent[] = [];
  const failures: PreviewBootWatchdogTimeoutEvent[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: () => {},
    onAutoRetry: (event) => autoRetries.push(event),
    onFinalFailure: (event) => failures.push(event)
  });

  const src1 =
    'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src: src1, attempt: 1 });
  // Must NOT falsely abort a slow 3G / low-end Chromebook load at 12s.
  clock.advance(12_000);
  assert.equal(autoRetries.length, 0, 'must wait full 18s no-load timeout');

  clock.advance(PREVIEW_BRIDGE_NO_LOAD_TIMEOUT_MS - 12_000);
  assert.equal(autoRetries.length, 1);
  assert.equal(autoRetries[0].hadOnLoad, false);
  assert.equal(autoRetries[0].elapsedMs, PREVIEW_BRIDGE_NO_LOAD_TIMEOUT_MS);

  // Transparent auto-retry succeeds (e.g. after EC2 withdraw-primary blip).
  const src2 = `${src1}?previewRetry=2-heal1234`;
  watchdog.startAttempt({ frame: 'primary', src: src2, attempt: 2 });
  clock.advance(200);
  assert.equal(watchdog.noteBridgeConfirmed('primary').shouldReveal, false);
  clock.advance(50);
  assert.equal(watchdog.noteFrameLoad('primary', src2).shouldReveal, true);

  clock.advance(30_000);
  assert.equal(failures.length, 0);
});

test('watchdog pauses while hidden, resumes with remaining phase budget, and cleans up all timers on dispose', () => {
  const clock = createFakeClock();
  const autoRetries: PreviewBootWatchdogTimeoutEvent[] = [];

  const watchdog = createPreviewBootWatchdog({
    now: clock.now,
    scheduleTimer: clock.scheduleTimer,
    cancelTimer: clock.cancelTimer,
    onReveal: () => {},
    onAutoRetry: (event) => autoRetries.push(event),
    onFinalFailure: () => {}
  });

  const src =
    'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993';
  watchdog.startAttempt({ frame: 'primary', src, attempt: 1 });
  clock.advance(500);
  watchdog.noteFrameLoad('primary', src);
  // Let 1500ms of the 4000ms post-load window elapse before pausing.
  clock.advance(1_500);
  watchdog.setActive(false);
  assert.equal(clock.pendingCount(), 0);

  // Hidden for a full minute -> must NOT falsely time out.
  clock.advance(60_000);
  assert.equal(autoRetries.length, 0);

  // Resuming must only wait the remaining 2500ms, NOT reset to a full 4000ms.
  watchdog.setActive(true);
  clock.advance(PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS - 1_500 - 1);
  assert.equal(autoRetries.length, 0);
  clock.advance(1);
  assert.equal(autoRetries.length, 1);
  assert.equal(
    autoRetries[0].elapsedMs,
    500 + PREVIEW_BRIDGE_POST_LOAD_TIMEOUT_MS
  );

  // Start another attempt then dispose (unmount) -> timers cancelled immediately.
  watchdog.startAttempt({ frame: 'primary', src: `${src}?previewRetry=2-x`, attempt: 2 });
  assert.equal(clock.pendingCount(), 1);
  watchdog.dispose();
  assert.equal(clock.pendingCount(), 0);
  clock.advance(30_000);
  assert.equal(autoRetries.length, 1);
});

test('KeepAliveHost session health never pins loading or failed preview frames across tab switches', () => {
  assert.equal(
    shouldKeepInactiveRuntimeSession({
      loaded: true,
      previewBootStatus: 'ready'
    }),
    true
  );
  assert.equal(
    shouldKeepInactiveRuntimeSession({
      loaded: true,
      previewBootStatus: 'unreported'
    }),
    true
  );
  assert.equal(
    shouldKeepInactiveRuntimeSession({
      loaded: true,
      previewBootStatus: 'loading'
    }),
    false,
    'unconfirmed loading iframe must not be pinned in background'
  );
  assert.equal(
    shouldKeepInactiveRuntimeSession({
      loaded: true,
      previewBootStatus: 'failed'
    }),
    false,
    'failed iframe must not be pinned across tab switches'
  );
  assert.equal(
    shouldKeepInactiveRuntimeSession({
      loaded: false,
      previewBootStatus: 'ready'
    }),
    false
  );
  assert.equal(
    shouldResetReturningRuntimeSession({
      loaded: true,
      previewBootStatus: 'failed'
    }),
    true
  );
  assert.equal(
    shouldResetReturningRuntimeSession({
      loaded: true,
      previewBootStatus: 'ready'
    }),
    false
  );
});

test('parent-side failure telemetry extracts host without tokens, classifies browsers, and dedupes per attempt', () => {
  const reporter = createPreviewLoadFailureReporter();
  assert.equal(
    extractPreviewHost(
      'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993?buildApiToken=SECRET_JWT'
    ),
    'b-3213.preview.lumine.app'
  );
  assert.equal(
    detectPreviewBrowserFamily(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 KAKAOTALK 11.0'
    ),
    'webview'
  );
  assert.equal(
    detectPreviewBrowserFamily(
      'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36'
    ),
    'chrome'
  );
  assert.equal(
    detectPreviewBrowserFamily(
      'Mozilla/5.0 (iPad; CPU OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1'
    ),
    'safari'
  );

  const sent: Array<{ url: string; body: any; keepalive: boolean }> = [];
  const fakeFetch = ((url: string, init?: RequestInit) => {
    sent.push({
      url,
      body: JSON.parse(String(init?.body || '{}')),
      keepalive: Boolean(init?.keepalive)
    });
    return Promise.resolve(new Response(null, { status: 204 }));
  }) as unknown as typeof fetch;

  const baseInput = {
    buildId: 3213,
    previewSrc:
      'https://b-3213.preview.lumine.app/build/preview/build/3213/version/18993?buildApiToken=SECRET_JWT',
    variant: 'runtime' as const,
    stage: 'initial_timeout' as const,
    hadOnLoad: true,
    attempt: 1,
    elapsedMs: 4020,
    hasPublicAddress: true,
    sessionKey: 'session-a'
  };
  const env = {
    apiUrl: 'https://api.twinkle.network',
    clientVersion: '2.7.44',
    fetchImpl: fakeFetch,
    locationHref: 'https://www.twin-kle.com/app/3213',
    locationOrigin: 'https://www.twin-kle.com',
    userAgent:
      'Mozilla/5.0 (X11; CrOS x86_64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
    viewportWidth: 1366,
    isMobile: false
  };

  assert.equal(reporter.report(baseInput, env), true);
  // Duplicate for same session/stage/attempt is suppressed.
  assert.equal(reporter.report(baseInput, env), false);
  // Final failure in same session is emitted.
  assert.equal(
    reporter.report(
      { ...baseInput, stage: 'final_failure', attempt: 2 },
      env
    ),
    true
  );
  // Manual retry starts a new sessionKey and can emit again if it fails.
  assert.equal(
    reporter.report({ ...baseInput, sessionKey: 'session-b' }, env),
    true
  );

  assert.equal(sent.length, 3);
  assert.equal(sent[0].url, 'https://api.twinkle.network/build/preview/load-failure');
  assert.equal(sent[0].keepalive, true);
  assert.equal(sent[0].body.previewHost, 'b-3213.preview.lumine.app');
  assert.equal(sent[0].body.browserFamily, 'chrome');
  assert.doesNotMatch(JSON.stringify(sent), /SECRET_JWT/);
});

test('PreviewStage renders calm plain-language recovery UI with Try again and Open directly', () => {
  const stageSource = readFileSync(
    new URL('../src/containers/Build/PreviewPanel/PreviewStage.tsx', import.meta.url),
    'utf8'
  );
  assert.match(stageSource, /Couldn’t load this app right now/);
  assert.match(stageSource, /Try again/);
  assert.match(stageSource, /Open directly/);
  assert.match(stageSource, /rel="noopener noreferrer"/);
  assert.doesNotMatch(
    stageSource,
    /border-left:\s*[3-9]px/,
    'recovery card must not use thick border-left stripes'
  );
});
