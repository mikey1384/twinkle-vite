// API 2.7.65: `recommendations_invalidated_v1` (and, during rollout, the
// legacy `new_recommendation_posted`) only says that a target's
// recommendations changed. Broadcast rows are never trusted: the client
// refetches the viewer-aware GET /content detail, which is the only source
// of the viewer's own private-note fields.
//
// Refreshes are coalesced per viewer and target (a pass's rootType
// included). An invalidation that arrives while a request is in flight marks
// that response stale; it is discarded and the target is fetched again, with
// a paced trailing read after a long burst so the last event is never lost.

export interface RecommendationTarget {
  contentType: string;
  contentId: number;
  rootType?: string;
}

// Back-to-back rounds one refresh may take while invalidations keep
// arriving. Past this it waits TRAILING_REFRESH_DELAY_MS and reads again: the
// latest invalidation always gets a read that started after it, and the
// refresh ends as soon as one read completes with no newer event.
const MAX_IMMEDIATE_ROUNDS = 5;
const TRAILING_REFRESH_DELAY_MS = 1000;

export function readRecommendationTarget(
  value: any
): RecommendationTarget | null {
  const contentType =
    typeof value?.contentType === 'string' ? value.contentType : '';
  const contentId = Number(value?.contentId);
  if (!contentType || !Number.isSafeInteger(contentId) || contentId <= 0) {
    return null;
  }
  return {
    contentType,
    contentId,
    ...(typeof value?.rootType === 'string' && value.rootType
      ? { rootType: value.rootType }
      : {})
  };
}

export function recommendationTargetKey(
  viewerId: number | null | undefined,
  target: RecommendationTarget
) {
  return JSON.stringify([
    Number(viewerId || 0),
    target.contentType,
    Number(target.contentId),
    target.rootType || ''
  ]);
}

export function createRecommendationRefresher<T>({
  load,
  apply,
  isViewerCurrent,
  wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
}: {
  load: (target: RecommendationTarget) => Promise<T>;
  apply: (target: RecommendationTarget, data: T) => void;
  isViewerCurrent: (viewerId: number) => boolean;
  wait?: (ms: number) => Promise<void>;
}) {
  const entries = new Map<
    string,
    { generation: number; promise: Promise<void> | null }
  >();

  function invalidate(
    viewerId: number,
    target: RecommendationTarget
  ): Promise<void> {
    const key = recommendationTargetKey(viewerId, target);
    let entry = entries.get(key);
    if (!entry) {
      entry = { generation: 0, promise: null };
      entries.set(key, entry);
    }
    entry.generation += 1;
    // coalesced: the running refresh sees the new generation and refetches
    if (entry.promise) return entry.promise;
    const current = entry;
    const isLive = () => entries.get(key) === current && isViewerCurrent(viewerId);
    current.promise = (async () => {
      try {
        let rounds = 0;
        for (;;) {
          if (rounds >= MAX_IMMEDIATE_ROUNDS) {
            // a long burst: keep one trailing refresh pending, paced
            rounds = 0;
            await wait(TRAILING_REFRESH_DELAY_MS);
            if (!isLive()) return;
          }
          rounds += 1;
          const generation = current.generation;
          let data: T | null = null;
          try {
            data = await load(target);
          } catch {
            data = null;
          }
          if (!isLive()) return;
          // another invalidation arrived during the request: discard
          if (current.generation !== generation) continue;
          if (data != null) apply(target, data);
          return;
        }
      } finally {
        if (entries.get(key) === current) entries.delete(key);
      }
    })();
    return current.promise;
  }

  // Account change or unmount: in-flight responses are dropped.
  function clear() {
    entries.clear();
  }

  return { invalidate, clear };
}

// A pass's mission/achievement discriminator decides which recommendation a
// row belongs to (mission pass 17 and achievement pass 17 are different
// targets). Other content types ignore rootType here.
export function recommendationRootTypeMatches(
  target: { contentType?: string; rootType?: string | null },
  candidateRootType: unknown
) {
  if (target.contentType !== 'pass' || !target.rootType) return true;
  return candidateRootType === target.rootType;
}
