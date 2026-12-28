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
// made offline would otherwise all leave together on reconnect. The first
// failure leaves at once, in case the member closes the broken game.
const BATCH_EVERY_MS = 10_000;
const MAX_PER_BATCH = 5;
const MAX_KINDS_WAITING = 20;
const MAX_PER_PAGE = 200;

export function createWorldBridgeReporter({
  emit,
  isConnected,
  onceConnected,
  now = () => Date.now(),
  schedule = (callback: () => void, ms: number) => {
    setTimeout(callback, ms);
  }
}: {
  emit: (report: WorldBridgeReport & { repeatCount: number }) => void;
  isConnected: () => boolean;
  onceConnected: (callback: () => void) => void;
  now?: () => number;
  schedule?: (callback: () => void, ms: number) => void;
}) {
  const waiting = new Map<string, WorldBridgeReport & { repeatCount: number }>();
  let sentCount = 0;
  let lastBatchAt = -Infinity;
  let wakeSet = false;

  function wake() {
    wakeSet = false;
    sendWhenAllowed();
  }

  // At most one timer or one connection listener waits at a time, and neither
  // while there is nothing to send.
  function sendWhenAllowed() {
    if (wakeSet || !waiting.size) return;
    if (!isConnected()) {
      wakeSet = true;
      onceConnected(wake);
      return;
    }
    const waitMs = lastBatchAt + BATCH_EVERY_MS - now();
    if (waitMs > 0) {
      wakeSet = true;
      schedule(wake, waitMs);
      return;
    }
    lastBatchAt = now();
    for (const [key, report] of [...waiting].slice(0, MAX_PER_BATCH)) {
      waiting.delete(key);
      sentCount += 1;
      try {
        emit(report);
      } catch {
        // Dropped; the others still go, and so do other 'connect' listeners.
      }
      if (sentCount >= MAX_PER_PAGE) {
        waiting.clear();
        return;
      }
    }
    sendWhenAllowed();
  }

  return function report(data: WorldBridgeReport) {
    // The keys come from the game as sent, so they can be any value. A failure
    // report must never affect the preview bridge.
    try {
      if (!data.buildId || sentCount >= MAX_PER_PAGE) return;
      const key = JSON.stringify([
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
      ]);
      const same = waiting.get(key);
      if (same) {
        same.repeatCount += 1;
        return;
      }
      if (waiting.size >= MAX_KINDS_WAITING) return;
      waiting.set(key, { ...data, repeatCount: 1 });
      sendWhenAllowed();
    } catch {
      // Dropped.
    }
  };
}
