export interface KarmaGainPage {
  userId: number;
  cursor: number;
  hasMore: boolean;
  karmaPoints: number;
  // The server's clock (seconds) when it answered. Older APIs leave it out.
  serverTime?: number;
  // This device's clocks when it asked, from readGainClocks.
  askedAt?: { wall: number; steady: number };
  gains: {
    id: number;
    amount: number;
    label: string;
    createdAt?: number;
    posterXp?: number;
    posterUsername?: string;
  }[];
  unlocks: {
    key: string;
    title: string;
    nextLevel: number;
    required: number;
    thresholds: number[];
  }[];
}

const memory = new Map<number, number>();
export function gainCursor(userId: number) {
  const cached = memory.get(userId);
  try {
    const raw = window.localStorage.getItem('karma-gain:' + userId);
    if (raw !== null && Number.isSafeInteger(+raw) && +raw >= 0) {
      return Math.max(cached ?? 0, +raw);
    }
  } catch {
    // Storage may be unavailable in private browsing.
  }
  return cached;
}

export function advanceGainCursor(userId: number, id: number) {
  if (!Number.isSafeInteger(id) || id < 0 || (gainCursor(userId) ?? -1) >= id)
    return;
  memory.set(userId, id);
  try {
    window.localStorage.setItem('karma-gain:' + userId, String(id));
  } catch {
    // Use this tab's cursor until reload.
  }
}

// The banner is for a gain happening now. Anything older stays in Karma
// history. Two minutes still covers a note being checked on a locked phone.
const FRESH_SECONDS = 2 * 60;
// Rows and the answer can come from servers a few seconds apart.
const CLOCK_SLACK_SECONDS = 30;

// Read before asking for a page, so time spent asleep while waiting for the
// answer counts too.
export function readGainClocks() {
  return { wall: Date.now(), steady: performance.now() };
}

// Age by the server's clock, plus the time this device has held the page. The
// wall clock runs through sleep and the steady one ignores clock changes, so
// the larger of the two is the time that really passed. A gain with no date, or
// one dated ahead of the answer, counts as old.
function isFreshGain(page: KarmaGainPage, createdAt?: number) {
  const clocks = readGainClocks();
  const asked = page.askedAt ?? clocks;
  const held =
    Math.max(clocks.wall - asked.wall, clocks.steady - asked.steady, 0) / 1000;
  const answeredAt = Number.isFinite(page.serverTime)
    ? (page.serverTime as number)
    : asked.wall / 1000;
  const age = answeredAt - Number(createdAt || NaN);
  return age >= -CLOCK_SLACK_SECONDS && age + held <= FRESH_SECONDS;
}

// A second tab may already have shown part of this page while another
// completion was ahead in the queue. Count each ledger entry only once.
export function describeGains(page: KarmaGainPage, afterId: number) {
  const seen = new Set<number>();
  let total = 0;
  let xp = 0;
  let posterAwards = 0;
  const authors = new Set<string>();
  let label = '';
  for (const gain of page.gains) {
    if (
      !Number.isSafeInteger(gain.id) ||
      gain.id <= afterId ||
      gain.id > page.cursor ||
      seen.has(gain.id) ||
      !Number.isSafeInteger(gain.amount) ||
      gain.amount <= 0 ||
      !isFreshGain(page, gain.createdAt)
    )
      continue;
    seen.add(gain.id);
    total += gain.amount;
    label = gain.label;
    if (
      gain.posterXp &&
      Number.isSafeInteger(gain.posterXp) &&
      gain.posterXp > 0
    ) {
      xp += gain.posterXp;
      posterAwards++;
      authors.add(gain.posterUsername?.trim() || '');
    }
  }
  if (!total) return null;
  const source = seen.size === 1 ? label : '';
  const earned = xp.toLocaleString() + ' XP';
  let impact = '';
  if (posterAwards === 1) {
    const [author] = authors;
    impact = `${author || 'The author'} also earned ${earned} thanks to your recommendation.`;
  } else if (posterAwards > 1) {
    if (authors.has('')) {
      impact = `Author rewards from your recommendations totaled ${earned}.`;
    } else {
      const recipient =
        authors.size === 1 ? [...authors][0] : `${authors.size} authors`;
      impact = `${recipient} also earned ${earned} in total thanks to your recommendations.`;
    }
  }
  return {
    title: 'You earned ' + total.toLocaleString() + ' KP',
    impact,
    message: [source, page.karmaPoints.toLocaleString() + ' KP total']
      .filter(Boolean)
      .join(' · ')
  };
}
