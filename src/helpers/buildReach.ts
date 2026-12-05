// Creator Reach & Visits (2026-12-05): the pure pieces shared by the runtime
// loader (did this visit come straight in from an outside link?) and the
// owner's Visits dashboard (labels for the server's canonical numbers). No
// counting happens here: every number comes from GET /build/:id/reach.

export type BuildRuntimeEntrySource = 'external' | '';

interface LandingContext {
  path: string;
  referrer: string;
  navigationType: string;
  // read once: later loads in a long-lived tab are visits inside Twinkle
  used: boolean;
}

let landing: LandingContext | null = null;

// Called once from main.tsx before the router runs, so the first page this
// tab opened on (and how it got there) is remembered across SPA navigation.
export function captureBuildLandingContext() {
  if (landing || typeof window === 'undefined') return;
  let navigationType = 'navigate';
  try {
    const entry = performance.getEntriesByType?.('navigation')?.[0] as
      | PerformanceNavigationTiming
      | undefined;
    if (entry?.type) navigationType = entry.type;
  } catch {
    // older browsers: treat as a fresh navigation
  }
  landing = {
    path: window.location.pathname,
    referrer: typeof document !== 'undefined' ? document.referrer || '' : '',
    navigationType,
    used: false
  };
}

const TWINKLE_HOST_PATTERN =
  /(^|\.)(twin-kle\.com|twinkle\.network)$|^localhost$|^127\.0\.0\.1$/;

function hostOf(url: string) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    return parsed.hostname.toLowerCase().replace(/\.+$/, '');
  } catch {
    return '';
  }
}

// "external" only for the page the tab first opened on, when that tab came
// from an outside site (Discord, Google, YouTube, a lumine.app page's "Open
// on Twinkle"...). Deliberately conservative: a landing with no referrer is
// NOT counted as outside, because Twinkle's own new-tab app links strip the
// referrer (rel="noreferrer", openAppLinkInNewTab) and would otherwise be
// misread as outside visitors. Reloads and back/forward restores are never
// a new arrival. Visits on the app's own address (<slug>.lumine.app, a
// custom domain) are classified server-side and don't depend on this.
export function resolveBuildRuntimeEntrySource({
  landingPath,
  landingReferrer,
  navigationType,
  currentPath,
  currentHost
}: {
  landingPath: string;
  landingReferrer: string;
  navigationType: string;
  currentPath: string;
  currentHost: string;
}): BuildRuntimeEntrySource {
  if (!landingPath || landingPath !== currentPath) return '';
  if (navigationType !== 'navigate') return '';
  const referrerHost = hostOf(String(landingReferrer || '').trim());
  if (!referrerHost) return '';
  const ownHost = String(currentHost || '').toLowerCase();
  if (referrerHost === ownHost || TWINKLE_HOST_PATTERN.test(referrerHost)) {
    return '';
  }
  return 'external';
}

export function getBuildRuntimeEntrySource(): BuildRuntimeEntrySource {
  if (!landing || landing.used || typeof window === 'undefined') return '';
  landing.used = true;
  return resolveBuildRuntimeEntrySource({
    landingPath: landing.path,
    landingReferrer: landing.referrer,
    navigationType: landing.navigationType,
    currentPath: window.location.pathname,
    currentHost: window.location.hostname
  });
}

// ---------------------------------------------------------------------------
// Dashboard labels
// ---------------------------------------------------------------------------

export function formatReachCount(value: unknown) {
  const count = Math.max(0, Math.floor(Number(value) || 0));
  return count.toLocaleString('en-US');
}

export function describeReachWeekChange({
  thisWeek,
  previousWeek,
  percent
}: {
  thisWeek: number;
  previousWeek: number;
  percent: number | null;
}): { text: string; tone: 'up' | 'down' | 'same' | 'new' } {
  const change = thisWeek - previousWeek;
  if (thisWeek === 0 && previousWeek === 0) {
    return { text: 'No visits yet', tone: 'same' };
  }
  if (previousWeek === 0) {
    return { text: 'More than last week', tone: 'new' };
  }
  if (change === 0) return { text: 'Same as last week', tone: 'same' };
  // a tiny change on a big week rounds to 0%: say the count instead
  const amount =
    percent === null || percent === 0
      ? formatReachCount(Math.abs(change))
      : `${Math.abs(percent)}%`;
  return change > 0
    ? { text: `Up ${amount} from last week`, tone: 'up' }
    : { text: `Down ${amount} from last week`, tone: 'down' };
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

function parseUtcDay(day: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ''));
  if (!match) return null;
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

// Days are UTC days (the server's day keys), so label them in UTC too.
export function formatReachDayShort(day: string) {
  const date = parseUtcDay(day);
  return date ? DAY_NAMES[date.getUTCDay()] : '';
}

export function formatReachDate(day: string) {
  const date = parseUtcDay(day);
  return date ? `${MONTH_NAMES[date.getUTCMonth()]} ${date.getUTCDate()}` : '';
}

export function formatReachRange(startDay: string, endDay: string) {
  const start = parseUtcDay(startDay);
  const end = parseUtcDay(endDay);
  if (!start || !end) return '';
  if (start.getUTCMonth() === end.getUTCMonth()) {
    return `${MONTH_NAMES[start.getUTCMonth()]} ${start.getUTCDate()}–${end.getUTCDate()}`;
  }
  return `${formatReachDate(startDay)} – ${formatReachDate(endDay)}`;
}

export function reachShareUrl({
  shareUrl,
  appPath,
  origin
}: {
  shareUrl?: string | null;
  appPath: string;
  origin: string;
}) {
  if (shareUrl) return shareUrl;
  return `${String(origin || '').replace(/\/+$/, '')}${appPath}`;
}
