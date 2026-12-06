import { useEffect, useState } from 'react';
import { useAppContext } from '~/contexts';
import type { PublicAppAddress } from '~/helpers/publicAppAddress';

// An app's own public address (GET /build/app-address/public), for every
// Share menu that shares an app outside its own page (Home feed, Explore,
// profiles, embedded app cards). Every card mounted in the same moment is
// asked about in one request (up to 40 apps); answers are shared by the page
// for a few minutes, so a feed full of cards costs one small request, and a
// failed request is not remembered (the next mount asks again).
const ANSWER_TTL_MS = 5 * 60_000;
const MAX_CACHE_ENTRIES = 500;
const BATCH_MAX = 40;
const answers = new Map<number, { address: PublicAppAddress | null; at: number }>();
const pending = new Map<number, Promise<PublicAppAddress | null>>();
let queued: Array<{
  buildId: number;
  resolve: (address: PublicAppAddress | null) => void;
  reject: (error: unknown) => void;
}> = [];
let flushScheduled = false;

type Loader = (buildIds: number[]) => Promise<Record<number, PublicAppAddress | null>>;

function rememberAnswer(buildId: number, address: PublicAppAddress | null, at = Date.now()) {
  if (answers.has(buildId)) answers.delete(buildId);
  if (answers.size >= MAX_CACHE_ENTRIES) {
    for (const [key, entry] of answers) {
      if (at - entry.at >= ANSWER_TTL_MS) answers.delete(key);
    }
    while (answers.size >= MAX_CACHE_ENTRIES) {
      const oldestKey = answers.keys().next().value;
      if (oldestKey === undefined) break;
      answers.delete(oldestKey);
    }
  }
  answers.set(buildId, { address, at });
}

// Seeded by useLumineAppHostTarget whenever a host/slug resolves to a buildId,
// avoiding a redundant GET /build/app-address/public request when ShareButton mounts.
export function seedPublicAppAddress(
  buildId: number,
  address: PublicAppAddress | null
) {
  const id = Number(buildId);
  if (!Number.isSafeInteger(id) || id <= 0) return;
  rememberAnswer(id, address);
}

export function resetPublicAppAddressCacheForTests() {
  answers.clear();
  pending.clear();
  queued = [];
  flushScheduled = false;
}

function isFresh(buildId: number) {
  const answer = answers.get(buildId);
  return Boolean(answer && Date.now() - answer.at < ANSWER_TTL_MS);
}

function scheduleFlush(load: Loader) {
  if (flushScheduled) return;
  flushScheduled = true;
  // a macrotask, so every card rendered in this pass joins one request
  setTimeout(() => {
    flushScheduled = false;
    const batch = queued;
    queued = [];
    for (let i = 0; i < batch.length; i += BATCH_MAX) {
      const chunk = batch.slice(i, i + BATCH_MAX);
      Promise.resolve(load(chunk.map((entry) => entry.buildId)))
        .then((result) => {
          const at = Date.now();
          for (const entry of chunk) {
            const address = result?.[entry.buildId] || null;
            rememberAnswer(entry.buildId, address, at);
            entry.resolve(address);
          }
        })
        .catch((error) => {
          for (const entry of chunk) entry.reject(error);
        });
    }
  }, 0);
}

function requestAddress(buildId: number, load: Loader) {
  let request = pending.get(buildId);
  if (!request) {
    request = new Promise<PublicAppAddress | null>((resolve, reject) => {
      queued.push({ buildId, resolve, reject });
      scheduleFlush(load);
    }).finally(() => pending.delete(buildId));
    pending.set(buildId, request);
  }
  return request;
}

// 0 / undefined: nothing to look up (a surface that already knows the
// address, or isn't sharing an app) -> null without a request.
export function usePublicAppAddress(buildId?: number | null): PublicAppAddress | null {
  const loadPublicAppAddresses = useAppContext(
    (v) => v.requestHelpers.loadPublicAppAddresses
  );
  const id = Number.isSafeInteger(Number(buildId)) && Number(buildId) > 0 ? Number(buildId) : 0;
  const [fetched, setFetched] = useState<{
    id: number;
    address: PublicAppAddress | null;
  } | null>(null);
  useEffect(() => {
    if (!id || isFresh(id)) return;
    let cancelled = false;
    requestAddress(id, loadPublicAppAddresses)
      .then((address) => {
        if (!cancelled) setFetched({ id, address });
      })
      .catch(() => {
        // no address offered; the Twinkle link and embed still work
      });
    return () => {
      cancelled = true;
    };
  }, [id, loadPublicAppAddresses]);

  if (!id) return null;
  if (fetched?.id === id) return fetched.address;
  return answers.get(id)?.address || null;
}
