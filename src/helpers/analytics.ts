import { getBasePageTitle } from '~/helpers/pageTitles';
import {
  createAnalyticsCommandGate,
  type AnalyticsCommand
} from '~/helpers/analyticsCommandGate';

import { analyticsRoute, analyticsReferrer } from './analyticsRoutes';
import { currentCampaign, campaignFields } from './analyticsCampaign';
import { noteAnalyticsUserActivity } from './analyticsActivity';
import {
  GA4_RESERVED_ATTRIBUTION_KEYS,
  validateEvent,
  type AnalyticsEventName,
  type EventPayload
} from './analyticsEvents';
export type { AnalyticsEventName } from './analyticsEvents';

function gtagAvailable() {
  return typeof window !== 'undefined' && typeof window.gtag === 'function';
}

let analyticsCommandGate: ReturnType<typeof createAnalyticsCommandGate> | null =
  null;

function analyticsAvailable() {
  if (!import.meta.env.PROD) {
    // Dev traffic must not pollute production analytics.
    return false;
  }
  return window.twinkleAnalyticsEnabled === true && gtagAvailable();
}

// Commands wait until index.html has configured GA, which needs both the
// visitor's identity and a sign that the visitor is a person (see the human
// gate there). index.html calls twinkleOnAnalyticsConfigured when it does.
function getAnalyticsCommandGate() {
  if (!analyticsCommandGate) {
    const commandGate = createAnalyticsCommandGate(
      window.twinkleAnalyticsConfigured === true
    );
    analyticsCommandGate = commandGate;
    window.twinkleOnAnalyticsConfigured = () =>
      commandGate.resolve(dispatchCommand);
  }
  return analyticsCommandGate;
}

function dispatchCommand([command, ...args]: AnalyticsCommand) {
  if (!analyticsAvailable()) return;
  try {
    window.gtag(command, ...args);
  } catch {
    // A blocked or replaced tag must not interrupt the action being measured.
  }
}

function send(command: string, ...args: any[]) {
  if (!analyticsAvailable()) return;
  getAnalyticsCommandGate().enqueue([command, ...args], dispatchCommand);
}

function sendImmediately(command: string, ...args: any[]) {
  dispatchCommand([command, ...args]);
}

function resolveAnalyticsIdentity() {
  if (!analyticsAvailable()) return;
  getAnalyticsCommandGate();
  window.twinkleAnalyticsIdentityReady = true;
  window.twinkleConfigureAnalytics();
}

let observedPath = '';
let previousPath = '';
let initialPageViewTracked = false;
const MAX_PRE_LANDING_COMMANDS = 50;
let preLandingCommands: AnalyticsCommand[] = [];

function stripReservedAttributionKeys(payload: Record<string, unknown>) {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (!GA4_RESERVED_ATTRIBUTION_KEYS.has(key)) safe[key] = value;
  }
  return safe;
}

function flushPreLandingCommands() {
  if (!preLandingCommands.length) return;
  const queued = preLandingCommands;
  preLandingCommands = [];
  for (const [command, ...args] of queued) {
    send(command, ...args);
  }
}

function pageContext(path: string, referrer: string) {
  const origin = window.location.origin;
  const route = analyticsRoute(path, origin);
  if (route.quiet) return null;
  return {
    page_location: route.page_location,
    page_path: route.page_path,
    page_referrer: analyticsReferrer(referrer, origin),
    page_title: getBasePageTitle(route.page_path),
    content_group: route.content_group
  };
}

export function trackPageView({
  path,
  referrerPath
}: {
  path: string;
  referrerPath?: string | null;
}) {
  if (import.meta.env.PROD && !window.twinkleAnalyticsEnabled) {
    window.twinkleStartAnalytics?.();
    if (analyticsAvailable() && resolvedUser !== undefined) {
      if (resolvedUser) setAnalyticsUser(resolvedUser);
      else clearAnalyticsUser();
    }
  }
  if (!analyticsAvailable()) return;
  previousPath = referrerPath || document.referrer;
  observedPath = path;
  const context = pageContext(path, previousPath);
  if (!context) return;
  noteAnalyticsUserActivity();
  initialPageViewTracked = true;
  send('config', 'G-S5ZDMC9JF8', {
    ...context,
    send_page_view: false,
    update: true
  });
  send('event', 'page_view', {
    ...campaignFields(currentCampaign()),
    ...context
  });
  flushPreLandingCommands();
}

// Coins spent on something, in GA4's standard virtual-currency shape. Pass
// value only when the server's response states the amount.
export function trackCoinSpend(itemName: string, value?: number | null) {
  trackEvent('spend_virtual_currency', {
    virtual_currency_name: 'Twinkle Coins',
    item_name: itemName,
    value: typeof value === 'number' && value > 0 ? value : undefined
  });
}

export function trackEvent<K extends AnalyticsEventName>(
  name: K,
  ...args: EventPayload<K>
) {
  if (!analyticsAvailable()) return;
  const path = window.location.href || observedPath || '/';
  const sameRoute =
    observedPath &&
    analyticsRoute(observedPath, window.location.origin).key ===
      analyticsRoute(path, window.location.origin).key;
  const context = pageContext(
    path,
    sameRoute ? previousPath : observedPath || document.referrer
  );
  const payload = validateEvent(name, args[0]);
  if (context && payload) {
    const safePayload = stripReservedAttributionKeys(payload);
    const eventParams = {
      ...campaignFields(currentCampaign()),
      ...safePayload,
      ...(name === 'begin_checkout' && safePayload.flow !== 'self'
        ? { user_id: null }
        : {}),
      ...context
    };
    // Child effects run before App's landing page_view effect on initial mount.
    // Hold mount-time custom events until the initial page_view is enqueued so
    // GA4 always opens the session with page_view rather than a custom event.
    if (!initialPageViewTracked) {
      getAnalyticsCommandGate();
      if (preLandingCommands.length < MAX_PRE_LANDING_COMMANDS) {
        preLandingCommands.push(['event', name, eventParams]);
      }
      return;
    }
    send('event', name, eventParams);
  }
}

// Call with the server-canonical user payload (login/signup response or
// /user/session init). Never derive these from cached/local state.
interface AnalyticsUser {
  id: number;
  userType?: string;
  level?: number;
  achievementPoints?: number;
  joinDate?: number | string;
}
let resolvedUser: AnalyticsUser | null | undefined;

export function setAnalyticsUser(user: AnalyticsUser) {
  if (!Number.isSafeInteger(user?.id) || user.id <= 0) return;
  // Keep just the analytics fields when session resolution precedes a quiet-route exit.
  const { id, userType, level, achievementPoints, joinDate } = user;
  resolvedUser = { id, userType, level, achievementPoints, joinDate };
  sendImmediately('set', { user_id: String(user.id) });
  sendImmediately('set', 'user_properties', {
    user_type: [
      'student',
      'teacher',
      'mentor',
      'sage',
      'headteacher',
      'supermod',
      'moderator',
      'admin',
      'staff',
      'founder',
      'creator',
      'parent'
    ].includes(user.userType || '')
      ? user.userType
      : undefined,
    user_level: typeof user.level === 'number' ? String(user.level) : undefined,
    achievement_points:
      typeof user.achievementPoints === 'number'
        ? String(user.achievementPoints)
        : undefined,
    join_year: user.joinDate
      ? String(new Date(Number(user.joinDate) * 1000).getFullYear())
      : undefined
  });
  // The server confirmed a real account: index.html's human gate need not
  // wait for a click from a member who just signed in.
  if (analyticsAvailable()) window.twinkleAnalyticsMemberVerified = true;
  resolveAnalyticsIdentity();
}

export function clearAnalyticsUser() {
  resolvedUser = null;
  sendImmediately('set', { user_id: null });
  sendImmediately('set', 'user_properties', {
    user_type: null,
    user_level: null,
    achievement_points: null,
    join_year: null
  });
  resolveAnalyticsIdentity();
}
