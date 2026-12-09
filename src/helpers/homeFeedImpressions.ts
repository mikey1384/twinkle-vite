export const HOME_FEED_IMPRESSION_BATCH_SIZE = 40;
const IMPRESSION_DEBOUNCE_MS = 10 * 60 * 1000;

export function isPositiveFeedId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

export function createHomeFeedImpressions<Card>(
  sentOrQueued: Map<number, number>,
  record: (ids: number[]) => void
) {
  const pending: number[] = [];
  const dwelling = new Map<Card, ReturnType<typeof setTimeout>>();
  let flushTimer: ReturnType<typeof setTimeout> | undefined;

  function flush() {
    clearTimeout(flushTimer);
    flushTimer = undefined;
    while (pending.length) {
      record(pending.splice(0, HOME_FEED_IMPRESSION_BATCH_SIZE));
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
    if (flushTimer === undefined) flushTimer = setTimeout(flush, 4000);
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

  return { markFeedSeen, startDwell, cancelDwell, pause };
}
