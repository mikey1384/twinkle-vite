export interface WorldBridgeReport {
  buildId?: number | null;
  worldKey?: unknown;
  roomKey?: unknown;
  instanceId?: unknown;
  outcome: string;
  stage: string;
  messageType?: string;
  errorCode?: string | null;
  message?: string;
  hadNonce?: boolean;
}

// One game can fail the same way many times a second. Sending each failure on
// its own used up the member's socket allowance (30 events a second, shared
// with chat) and the server disconnected them. The same failure now leaves as
// one report with a count, a few at a time, and only while connected: reports
// made offline would otherwise all leave together on reconnect.
const FIRST_WAIT_MS = 1_000;
const BATCH_EVERY_MS = 10_000;
const MAX_PER_BATCH = 5;
const MAX_KINDS_WAITING = 20;
const MAX_PER_PAGE = 200;

export function createWorldBridgeReporter({
  emit,
  isConnected,
  now = () => Date.now(),
  schedule = (callback: () => void, ms: number) => {
    setTimeout(callback, ms);
  }
}: {
  emit: (report: WorldBridgeReport & { repeatCount: number }) => void;
  isConnected: () => boolean;
  now?: () => number;
  schedule?: (callback: () => void, ms: number) => void;
}) {
  const waiting = new Map<string, WorldBridgeReport & { repeatCount: number }>();
  let sentCount = 0;
  let lastBatchAt = -Infinity;
  let timerSet = false;

  function scheduleBatch() {
    if (timerSet || !waiting.size) return;
    timerSet = true;
    schedule(
      () => {
        timerSet = false;
        sendBatch();
      },
      Math.max(FIRST_WAIT_MS, lastBatchAt + BATCH_EVERY_MS - now())
    );
  }

  function sendBatch() {
    lastBatchAt = now();
    if (isConnected()) {
      for (const [key, report] of [...waiting].slice(0, MAX_PER_BATCH)) {
        waiting.delete(key);
        if (sentCount >= MAX_PER_PAGE) continue;
        sentCount += 1;
        try {
          emit(report);
        } catch {
          // A failure report must never affect the preview bridge.
        }
      }
    }
    scheduleBatch();
  }

  return function report(data: WorldBridgeReport) {
    if (!data.buildId || sentCount >= MAX_PER_PAGE) return;
    const key = [
      data.buildId,
      data.worldKey,
      data.roomKey,
      data.instanceId,
      data.outcome,
      data.stage,
      data.messageType,
      data.errorCode,
      data.message,
      data.hadNonce
    ]
      .map((part) => String(part ?? ''))
      .join('\n');
    const same = waiting.get(key);
    if (same) {
      same.repeatCount += 1;
      return;
    }
    if (waiting.size >= MAX_KINDS_WAITING) return;
    waiting.set(key, { ...data, repeatCount: 1 });
    scheduleBatch();
  };
}
