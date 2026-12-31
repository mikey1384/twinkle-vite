// The friendly word before an app reward that today's shared XP limit would cut
// short (Mikey, 2026-12-31). The server attaches `dayLimit` to a reward
// request; the app bridge hands it here instead of to the app, and whichever
// page is hosting the app shows it: Lumine's banner on the website, a small
// toast on an app's own address.
export interface AppXpDayNotice {
  earned: number;
  limit: number;
  xp: number;
  pays: number;
  rule?: { id: string; title: string; times: number };
}
type Listener = (notice: AppXpDayNotice) => void;
const listeners = new Set<Listener>();

export function onAppXpDayNotice(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const STORE = 'appXpDayNotices';
let shown = { day: '', keys: [] as string[] };

// Once a day for "getting close", once for "all used up", and once for each
// reward that can only be earned a few times. Never a stream of banners.
export function tellAppXpDay({
  userId,
  buildId,
  notice,
  now = new Date()
}: {
  userId: number;
  buildId: number;
  notice: AppXpDayNotice;
  now?: Date;
}) {
  if (!userId || !listeners.size) return false;
  const day = now.toISOString().slice(0, 10);
  const key = `${userId}:${
    notice.rule
      ? `${buildId}:${notice.rule.id}`
      : notice.earned >= notice.limit
        ? 'full'
        : 'near'
  }`;
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
    if (saved?.day === day && Array.isArray(saved.keys)) shown = saved;
  } catch {
    // private windows keep it in memory only
  }
  if (shown.day !== day) shown = { day, keys: [] };
  if (shown.keys.includes(key)) return false;
  shown = { day, keys: [...shown.keys, key] };
  try {
    localStorage.setItem(STORE, JSON.stringify(shown));
  } catch {
    // same
  }
  listeners.forEach((listener) => listener(notice));
  return true;
}

const n = (value: number) => value.toLocaleString('en-US');

// The new day (midnight UTC) on this person's own clock.
export function newDayTime(now = new Date(), locale = 'en-US', timeZone?: string) {
  const next = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1
  );
  return new Date(next).toLocaleTimeString(locale, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone
  });
}

export function appXpDayWords(
  { earned, limit, xp, pays, rule }: AppXpDayNotice,
  time = newDayTime()
) {
  if (rule) {
    const often = rule.times === 1 ? 'only once' : `only ${rule.times} times`;
    return {
      title: 'Save this one?',
      message: `You can earn “${rule.title}” ${often}. Right now it pays ${
        pays > 0 ? `${n(pays)} of its ${n(xp)} XP` : 'no XP'
      }, because you’re ${earned >= limit ? 'at' : 'close to'} today’s limit. Finish it after ${time} to get it all.`
    };
  }
  if (earned >= limit)
    return {
      title: 'What a day!',
      message: `You earned all the XP apps can pay in one day. Keep playing if you like: rewards can still pay Coins, and XP is back at ${time}.`
    };
  return {
    title: 'Almost at the top!',
    message: `Apps can pay you ${n(limit - earned)} more XP today, so your next reward may not pay in full. A new day starts at ${time}.`
  };
}
