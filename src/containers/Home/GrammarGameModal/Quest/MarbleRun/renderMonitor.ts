import {
  reportQuestRender,
  type QuestRenderEvent
} from '~/contexts/requestHelpers/questRender';
import { H, W, ready } from './pixel';

// Remember recent runs across a return to the map, including a run reopened
// after a fault. The API also deduplicates across reloads.
const runs = new Map<number, { sent: Set<QuestRenderEvent>; fault: boolean }>();
const SETTLE_MS = 600;
const INTERVAL_MS = 5000;
const MAX_READS = 120;

export function monitorStage(
  runId: number,
  canvas: HTMLCanvasElement,
  background: HTMLImageElement
) {
  // The fit lab has a synthetic run 0.
  if (!Number.isSafeInteger(runId) || runId <= 0 || !background) return;
  const run = runs.get(runId) ?? { sent: new Set<QuestRenderEvent>(), fault: false };
  runs.set(runId, run);
  if (runs.size > 64) runs.delete(runs.keys().next().value!);

  const mounted = performance.now();
  let visibleSince = mounted;
  let nextCheck = mounted + SETTLE_MS;
  let lost = false;
  let reads = 0;
  let dark = false;
  let sampled: boolean | undefined;

  function report(event: QuestRenderEvent) {
    if (run.sent.has(event)) return;
    run.sent.add(event);
    const art = ready(background) ? 'ready' : background.complete ? 'failed' : 'pending';
    const elapsedMs = Math.min(86400000, Math.max(0, Math.round(performance.now() - mounted)));
    void reportQuestRender(runId, event, art, elapsedMs);
  }

  function fault(event: QuestRenderEvent) {
    run.fault = true;
    report(event);
  }

  function settle() {
    dark = false;
    nextCheck = performance.now() + SETTLE_MS;
  }
  function visibilityChanged() {
    visibleSince = performance.now();
    settle();
  }
  function contextLost() {
    lost = true;
    fault('context_lost');
  }
  function contextRestored() {
    lost = false;
    settle();
    report('context_restored');
  }
  function artFailed() {
    fault('art_error');
  }

  canvas.addEventListener('contextlost', contextLost);
  canvas.addEventListener('contextrestored', contextRestored);
  document.addEventListener('visibilitychange', visibilityChanged);
  background.addEventListener('load', settle);
  background.addEventListener('error', artFailed);
  if (background.complete && !ready(background)) artFailed();

  return {
    fault,
    probeForFrame(g: CanvasRenderingContext2D, t: number) {
      if (t < nextCheck || lost || reads >= MAX_READS) return;
      nextCheck = t + SETTLE_MS;
      if (document.hidden || !canvas.clientWidth || !canvas.clientHeight) {
        dark = false;
        return;
      }
      if (!ready(background)) {
        if (!background.complete && t - visibleSince >= 10000) fault('art_timeout');
        return;
      }
      nextCheck = t + INTERVAL_MS;
      sampled = undefined;
      // The engine calls this between painting the image and adding effects,
      // characters or UI, all of which could mask a dropped drawImage.
      return () => {
        try {
          reads++;
          sampled = blankStrip(g, dark ? 0.65 : 0.4);
        } catch {
          reads = MAX_READS;
          report('probe_unavailable');
        }
      };
    },
    frameComplete() {
      // Commit only if the rest of the frame also finished without throwing.
      if (sampled === undefined) return;
      if (sampled) {
        if (dark) fault('blank_suspected');
        else nextCheck = performance.now() + SETTLE_MS;
      } else {
        report('stage_ready');
        if (run.fault) report('recovered');
        run.fault = false;
      }
      dark = sampled;
    },
    stop() {
      canvas.removeEventListener('contextlost', contextLost);
      canvas.removeEventListener('contextrestored', contextRestored);
      document.removeEventListener('visibilitychange', visibilityChanged);
      background.removeEventListener('load', settle);
      background.removeEventListener('error', artFailed);
    }
  };
}

// A skipped image leaves the flat INK (#1a1426) clear, black or transparent.
// A dark painting still has detail. One small read, at a different height on
// confirmation, checks for both darkness and uniformity without redrawing.
function blankStrip(g: CanvasRenderingContext2D, height: number) {
  const { data } = g.getImageData(W / 8, Math.floor(H * height), (W * 3) / 4, 1);
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      if (data[i + c] > 42 || Math.abs(data[i + c] - data[c]) > 2) return false;
    }
  }
  return true;
}
