export const HOME_FEED_IMPRESSION_BATCH_SIZE = 40;
const IMPRESSION_DEBOUNCE_MS = 10 * 60 * 1000;

export function isPositiveFeedId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

// A failed batch keeps its ids for this many sends, then drops them
// (impressions are best effort; an offline tab must not retry forever).
const MAX_IMPRESSION_ATTEMPTS = 3;
const IMPRESSION_FLUSH_DELAY_MS = 4000;

// `record` resolves false when the server did not store the batch (the ids are
// queued again), and true or undefined when it is done with them (stored, or
// dropped for a signed-out or switched account).
export function createHomeFeedImpressions<Card>(
  sentOrQueued: Map<number, number>,
  record: (ids: number[]) => void | boolean | Promise<unknown>
) {
  const pending: number[] = [];
  const attempts = new Map<number, number>();
  // every batch still waiting on the server, whoever sent it (the 4s timer,
  // a hidden tab, or a Refresh): flushNow waits for all of them
  const inFlight = new Set<Promise<void>>();
  const dwelling = new Map<Card, ReturnType<typeof setTimeout>>();
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  function scheduleFlush() {
    if (flushTimer === undefined && pending.length) {
      flushTimer = setTimeout(flush, IMPRESSION_FLUSH_DELAY_MS);
    }
  }

  function send(ids: number[]) {
    for (const id of ids) attempts.set(id, (attempts.get(id) || 0) + 1);
    let request: unknown;
    try {
      request = record(ids);
    } catch {
      request = false;
    }
    const batch: Promise<void> = Promise.resolve(request)
      .then(
        (result) => result !== false,
        () => false
      )
      .then((stored) => {
        inFlight.delete(batch);
        if (stored) {
          for (const id of ids) attempts.delete(id);
          return;
        }
        const retry = ids.filter(
          (id) => (attempts.get(id) || 0) < MAX_IMPRESSION_ATTEMPTS
        );
        for (const id of ids) {
          if (!retry.includes(id)) attempts.delete(id);
        }
        for (const id of retry) {
          if (!pending.includes(id)) pending.push(id);
        }
        scheduleFlush();
      });
    inFlight.add(batch);
  }

  function sendPending() {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    while (pending.length) {
      send(pending.splice(0, HOME_FEED_IMPRESSION_BATCH_SIZE));
    }
  }

  function flush() {
    sendPending();
  }

  // Sends everything buffered right now and resolves once every batch in
  // flight, including ones the timer or a hidden tab sent earlier, has been
  // answered (Home's Refresh ranks its next page on these views). A failed
  // batch is retried once here before resolving; ids that still fail stay
  // queued for the next flush.
  async function flushNow() {
    sendPending();
    while (inFlight.size) await Promise.all([...inFlight]);
    if (pending.length) {
      sendPending();
      while (inFlight.size) await Promise.all([...inFlight]);
    }
  }

  function canMark(id: number, now: number) {
    const lastMarkedAt = sentOrQueued.get(id);
    return (
      isPositiveFeedId(id) &&
      (lastMarkedAt === undefined || now - lastMarkedAt >= IMPRESSION_DEBOUNCE_MS)
    );
  }

  function markFeedSeen(id: number) {
    const now = Date.now();
    if (!canMark(id, now)) return;
    sentOrQueued.set(id, now);
    pending.push(id);
    scheduleFlush();
  }

  function cancelDwell(card: Card) {
    clearTimeout(dwelling.get(card));
    dwelling.delete(card);
  }

  function startDwell(card: Card, id: number) {
    if (dwelling.has(card) || !canMark(id, Date.now())) return;
    dwelling.set(
      card,
      setTimeout(() => {
        dwelling.delete(card);
        markFeedSeen(id);
      }, 1200)
    );
  }

  function pause() {
    for (const card of dwelling.keys()) cancelDwell(card);
    flush();
  }

  return { markFeedSeen, startDwell, cancelDwell, pause, flushNow };
}
