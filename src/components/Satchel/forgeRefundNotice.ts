import type { ForgeStatePayload } from './types';
import { makesBlackCard } from './nameSeal';

// A Black Card forge the server cut short is refunded the next time the Forge
// loads. The member is told once: for the rest of that visit, then never again
// in this browser.

const RECENT_SECONDS = 24 * 60 * 60;

// The member's newest Black Card forge, if it was interrupted and refunded.
// Any newer one, whatever became of it, takes its place. The server lists jobs
// newest first.
export function findInterruptedForge(
  recentJobs: ForgeStatePayload['recentJobs']
) {
  const job = recentJobs.find(
    (entry) => makesBlackCard(entry.outputType)
  );
  return job?.status === 'refunded' &&
    job.outputPayload?.reasonNote === 'forge_interrupted'
    ? job
    : null;
}

// Not yet told, and refunded in the last day by this device's clock.
export function isRefundNews(
  userId: number,
  job: { id: number; completedAt: number | null }
) {
  return (
    job.completedAt != null &&
    Date.now() / 1000 - job.completedAt < RECENT_SECONDS &&
    job.id > lastSeenRefund(userId)
  );
}

// Job ids only grow, so the last one seen is enough. This tab remembers it too,
// for browsers that can't store it.
const seenHere = new Map<number, number>();
const storageKey = (userId: number) => `forge-refund-seen:${userId}`;

function lastSeenRefund(userId: number) {
  let stored = 0;
  try {
    stored = Number(window.localStorage.getItem(storageKey(userId))) || 0;
  } catch {
    // Storage may be unavailable.
  }
  return Math.max(stored, seenHere.get(userId) ?? 0);
}

export function markRefundSeen(userId: number, jobId: number) {
  seenHere.set(userId, jobId);
  try {
    window.localStorage.setItem(storageKey(userId), String(jobId));
  } catch {
    // Unavailable or full: this tab still remembers.
  }
}
