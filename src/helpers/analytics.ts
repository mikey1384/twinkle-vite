import { getBasePageTitle } from '~/helpers/pageTitles';
import { countPromoEvent } from '~/helpers/promoFunnel';
import {
  createAnalyticsCommandGate,
  type AnalyticsCommand
} from '~/helpers/analyticsCommandGate';

import {
  analyticsRoute,
  analyticsReferrer,
  withSanitizedUtms
} from './analyticsRoutes';
import {
  currentCampaign,
  campaignFields,
  readCampaign,
  clearStoredCampaign,
  type Campaign
} from './analyticsCampaign';
import {
  isAnalyticsForegroundActive,
  noteAnalyticsUserActivity
} from './analyticsActivity';
import {
  GA4_RESERVED_ATTRIBUTION_KEYS,
  validateEvent,
  type AnalyticsEventName,
  type EventPayload
} from './analyticsEvents';
export type { AnalyticsEventName } from './analyticsEvents';

// Safely below GA4's 30-minute session timeout so a resumed active tab always
// opens its rolled-over session with a fresh canonical page_view.
export const GA_SESSION_ROLLOVER_MS = 28 * 60 * 1000;

// Must be undefined, never null: gtag drops an undefined field, but sends null
// as an empty value on every later hit (cs=&cm=), which overwrote the visit's
// real source and filed it under Unassigned "(not set)" (2.8.13 to 2.8.63).
const CLEARED_CAMPAIGN_CONFIG = {
  campaign_source: undefined,
  campaign_medium: undefined,
  campaign_name: undefined,
  entry_source: undefined,
  lang: undefined
} as const;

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
    if (command === 'event') {
      lastGaHitAt = Date.now();
    }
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
  if (initialPageViewTracked) {
    getAnalyticsCommandGate();
  }
  window.twinkleAnalyticsIdentityReady = true;
  window.twinkleConfigureAnalytics();
}

let observedPath = '';
let previousPath = '';
let initialPageViewTracked = false;
let lastGaHitAt: number | null = null;
let sessionRolledOver = false;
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

function readCampaignFromPath(path: string): Campaign {
  try {
    return readCampaign(new URL(path, window.location.origin).searchParams);
  } catch {
    return {};
  }
}

function pageContext(
  path: string,
  referrer: string,
  options?: {
    preserveUtms?: boolean;
    campaign?: Campaign;
  }
) {
  const origin = window.location.origin;
  const route = analyticsRoute(path, origin);
  if (route.quiet) return null;
  const pageLocation =
    options?.preserveUtms && options.campaign
      ? withSanitizedUtms(route.page_location, options.campaign)
      : route.page_location;
  return {
    page_location: pageLocation,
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
  const isInitialLanding = !initialPageViewTracked;
  const pathCampaign = readCampaignFromPath(path);
  const rolledOver =
    !isInitialLanding &&
    lastGaHitAt !== null &&
    Date.now() - lastGaHitAt >= GA_SESSION_ROLLOVER_MS;
  if (rolledOver) {
    sessionRolledOver = true;
    clearStoredCampaign();
  }
  if (!isInitialLanding && pathCampaign.utm_source) {
    sessionRolledOver = false;
  }
  previousPath = rolledOver ? '' : referrerPath || document.referrer;
  observedPath = path;
  const activeCampaign: Campaign = sessionRolledOver
    ? pathCampaign.utm_source
      ? pathCampaign
      : {}
    : isInitialLanding || pathCampaign.utm_source
      ? { ...currentCampaign(), ...pathCampaign }
      : currentCampaign();
  const preserveUtms =
    Boolean(activeCampaign.utm_source) &&
    (isInitialLanding || Boolean(pathCampaign.utm_source));
  const context = pageContext(path, previousPath, {
    preserveUtms,
    campaign: activeCampaign
  });
  if (!context) return;
  noteAnalyticsUserActivity();
  initialPageViewTracked = true;
  const campaignPayload = campaignFields(activeCampaign);
  send('config', 'G-S5ZDMC9JF8', {
    ...CLEARED_CAMPAIGN_CONFIG,
    ...(preserveUtms ? campaignPayload : {}),
    ...context,
    send_page_view: false,
    update: true
  });
  send('event', 'page_view', {
    ...campaignPayload,
    ...context
  });
  flushPreLandingCommands();
  if (
    window.twinklePendingAnalyticsConfig &&
    !window.twinkleAnalyticsConfigured
  ) {
    window.twinkleConfigureAnalytics();
  }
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
  // our own counts, also where Google Analytics is blocked
  countPromoEvent(name);
  if (!analyticsAvailable()) return;
  const path = window.location.href || observedPath || '/';
  const payload = validateEvent(name, args[0]);
  if (!payload) return;

  const needsSessionRollover =
    initialPageViewTracked &&
    lastGaHitAt !== null &&
    Date.now() - lastGaHitAt >= GA_SESSION_ROLLOVER_MS;

  if (needsSessionRollover) {
    // Never let a hidden or inactive tab open a rolled-over ghost session.
    if (!isAnalyticsForegroundActive()) return;
    const rolloverContext = pageContext(path, '');
    if (!rolloverContext) return;
    sessionRolledOver = true;
    clearStoredCampaign();
    observedPath = path;
    previousPath = '';
    send('config', 'G-S5ZDMC9JF8', {
      ...CLEARED_CAMPAIGN_CONFIG,
      ...rolloverContext,
      send_page_view: false,
      update: true
    });
    send('event', 'page_view', {
      ...rolloverContext
    });
  }

  const sameRoute =
    observedPath &&
    analyticsRoute(observedPath, window.location.origin).key ===
      analyticsRoute(path, window.location.origin).key;
  const context = pageContext(
    path,
    needsSessionRollover
      ? ''
      : sameRoute
        ? previousPath
        : observedPath || document.referrer
  );
  if (context) {
    const safePayload = stripReservedAttributionKeys(payload);
    const eventParams = {
      ...(sessionRolledOver ? {} : campaignFields(currentCampaign())),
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
