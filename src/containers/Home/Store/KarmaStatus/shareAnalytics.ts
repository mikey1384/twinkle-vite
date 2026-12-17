// Standalone Lumine campaign analytics (GET /user/karma/share-analytics).
// Every number here is the server's; the client only formats it.
import type { PayoutRates } from '~/helpers/lumineCampaignPayout';
import type { PromoterFocus } from '~/helpers/promoterAnalyticsLink';

// Payout metadata on every link, featured app and created link (API
// 2.7.67). Optional so an older response simply shows no offer.
interface CampaignPayoutFields {
  isOtherCreatorApp?: boolean;
  payoutRates?: PayoutRates;
}

export interface ShareAnalyticsSummary {
  outsideVisits: number;
  engagedOutsideVisits: number;
  engagedRate: number;
  avgDwellSec: number;
  memberVisits: number;
  signupsJoined: number;
  signupsActivated: number;
  totalKpEarned: number;
  cpcKpEarned: number;
  cpaKpEarned: number;
  royaltyKpEarned: number;
  todayOutsideVisits: number;
  dailyOutsideCap: number;
  todayMemberVisits: number;
  dailyMemberCap: number;
}

export interface ShareAnalyticsDay {
  date: string;
  outsideVisits: number;
  engagedVisits: number;
  memberVisits: number;
  signups: number;
  kpEarned: number;
}

export interface ShareTrafficSource {
  key: string;
  label: string;
  visits: number;
}

export interface ShareCampaignLink extends CampaignPayoutFields {
  id: number;
  code: string;
  buildId: number;
  appTitle: string;
  appThumbUrl: string | null;
  isOwnApp: boolean;
  label: string;
  url: string | null;
  host: string | null;
  isCustomDomain: boolean;
  showCustomDomainTip: boolean;
  isArchived: boolean;
  clicks: number;
  outsideVisits: number;
  engagedOutsideVisits: number;
  avgDwellSec: number;
  memberVisits: number;
  signupsJoined: number;
  signupsActivated: number;
  kpEarned: number;
  createdAt: number;
  trafficSources?: ShareTrafficSource[];
}

export interface FeaturedShareApp extends CampaignPayoutFields {
  buildId: number;
  appTitle: string;
  appThumbUrl: string | null;
  isOwnApp: boolean;
  standaloneUrl: string;
  host: string;
  isCustomDomain: boolean;
}

export interface ShareAnalyticsReport {
  summary: ShareAnalyticsSummary;
  // keyset cursor for the next 25 links (summary and series are complete
  // on every page)
  nextCursor?: string | null;
  dailySeries: ShareAnalyticsDay[];
  links: ShareCampaignLink[];
  featuredAppsToShare: FeaturedShareApp[];
  // Members promoting the viewer's published apps, one row per
  // (promoter, app), ranked by impact on the server.
  promotedByOthers?: PromotedByOther[];
  // Creator-side totals and per-day series across every promoter (not just
  // the rows above). Optional: older responses omit them.
  promoterSummary?: PromoterSummary;
  promoterDailySeries?: PromoterAnalyticsDay[];
}

// Metrics are optional so an older response (names only) still renders.
export interface PromotedByOther {
  promoterUserId: number;
  username: string;
  buildId: number;
  appTitle: string;
  hasActiveLink?: boolean;
  firstLinkAt?: number;
  latestLinkAt?: number;
  outsideVisits?: number;
  engagedOutsideVisits?: number;
  engagedRate?: number;
  avgDwellSec?: number;
  memberVisits?: number;
  signupsJoined?: number;
  signupsActivated?: number;
  royaltyKpEarned?: number;
  trafficSources?: ShareTrafficSource[];
}

export interface PromoterSummary {
  activePromoters: number;
  totalPromoters: number;
  outsideVisits: number;
  engagedOutsideVisits: number;
  engagedRate: number;
  avgDwellSec: number;
  memberVisits: number;
  signupsJoined: number;
  signupsActivated: number;
  royaltyKpEarned: number;
}

export interface PromoterAnalyticsDay {
  date: string;
  outsideVisits: number;
  engagedVisits: number;
  memberVisits: number;
  signups: number;
  royaltyKpEarned: number;
}

// POST /build/:buildId/share-links → { link }
export interface CreatedShareLink extends CampaignPayoutFields {
  id: number;
  code: string;
  buildId: number;
  appTitle: string;
  label: string;
  url: string;
  host: string;
  isCustomDomain: boolean;
  createdAt: number;
}

// "2026-12-03" → "Dec 3" (the series is UTC calendar days).
export function formatSeriesDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || ''));
  if (!match) return String(isoDate || '');
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  });
}

export function formatDwell(seconds: number): string {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m}m ${rest}s` : `${m}m`;
}

// Bar heights as a percentage of the busiest day (0 when nothing happened).
export function scaleSeries<
  T extends Pick<ShareAnalyticsDay, 'outsideVisits' | 'engagedVisits'>
>(series: T[]) {
  const max = series.reduce(
    (m, d) => Math.max(m, Number(d.outsideVisits) || 0),
    0
  );
  return series.map((d) => {
    const visits = Number(d.outsideVisits) || 0;
    const engaged = Math.min(visits, Number(d.engagedVisits) || 0);
    return {
      day: d,
      visitPct: max > 0 ? (visits / max) * 100 : 0,
      engagedPct: max > 0 ? (engaged / max) * 100 : 0
    };
  });
}

// ---------------------------------------------------------------------------
// Creator Promoter Analytics: deep links and safe reads.

export type ShareAnalyticsTab = 'campaigns' | 'promoters';

export {
  PROMOTER_ANALYTICS_PANEL,
  buildPromoterAnalyticsUrl,
  isLumineAppPromotionStartedNotification,
  parsePromoterAnalyticsFocus,
  stripPromoterAnalyticsParams,
  type PromoterFocus
} from '~/helpers/promoterAnalyticsLink';

export function isFocusedPromoter(
  row: Pick<PromotedByOther, 'promoterUserId' | 'buildId'>,
  focus: PromoterFocus | null | undefined
): boolean {
  if (!focus) return false;
  const { promoterUserId, buildId } = focus;
  if (!promoterUserId && !buildId) return false;
  if (promoterUserId && row.promoterUserId !== promoterUserId) return false;
  if (buildId && row.buildId !== buildId) return false;
  return true;
}

function num(value: unknown): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

// The server's promoter totals, or — for an older response without them —
// promoter counts from the rows and zero for every metric (never a guess).
export function readPromoterSummary(
  report: Pick<ShareAnalyticsReport, 'promoterSummary' | 'promotedByOthers'>
): PromoterSummary {
  const s = report.promoterSummary;
  if (s) {
    return {
      activePromoters: num(s.activePromoters),
      totalPromoters: num(s.totalPromoters),
      outsideVisits: num(s.outsideVisits),
      engagedOutsideVisits: num(s.engagedOutsideVisits),
      engagedRate: num(s.engagedRate),
      avgDwellSec: num(s.avgDwellSec),
      memberVisits: num(s.memberVisits),
      signupsJoined: num(s.signupsJoined),
      signupsActivated: num(s.signupsActivated),
      royaltyKpEarned: num(s.royaltyKpEarned)
    };
  }
  const rows = report.promotedByOthers || [];
  const all = new Set<number>();
  const active = new Set<number>();
  for (const row of rows) {
    all.add(row.promoterUserId);
    if (row.hasActiveLink !== false) active.add(row.promoterUserId);
  }
  return {
    activePromoters: active.size,
    totalPromoters: all.size,
    outsideVisits: 0,
    engagedOutsideVisits: 0,
    engagedRate: 0,
    avgDwellSec: 0,
    memberVisits: 0,
    signupsJoined: 0,
    signupsActivated: 0,
    royaltyKpEarned: 0
  };
}

// Distinct apps in server order, for the app filter pills.
export function listPromotedApps(
  rows: PromotedByOther[]
): Array<{ buildId: number; appTitle: string }> {
  const seen = new Map<number, string>();
  for (const row of rows) {
    if (!seen.has(row.buildId)) seen.set(row.buildId, row.appTitle);
  }
  return Array.from(seen, ([buildId, appTitle]) => ({ buildId, appTitle }));
}

export function engagedPercent(rate: unknown): number {
  return Math.round(Math.min(1, Math.max(0, num(rate))) * 100);
}

export const PROMOTER_JUST_STARTED_WINDOW_SEC = 48 * 60 * 60;
export const PROMOTER_JUST_STARTED_NOTE =
  'Just started — visits will appear here as friends try your app.';
export const PROMOTER_NO_VISITS_YET_NOTE =
  'No outside visits yet — visits will appear here as friends try your app.';

function positiveUnixSeconds(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
}

// Prefer firstLinkAt (when promotion began); gracefully fall back to
// latestLinkAt when an older API response omits firstLinkAt.
export function getPromoterStartedAt(
  row: Pick<PromotedByOther, 'firstLinkAt' | 'latestLinkAt'>
): number | null {
  return (
    positiveUnixSeconds(row.firstLinkAt) ??
    positiveUnixSeconds(row.latestLinkAt)
  );
}

// Gate "Just started" strictly on actual recency (within the last 48 hours).
export function isPromoterJustStarted(
  startedAt: number | null,
  nowMs: number = Date.now()
): boolean {
  if (startedAt == null || !Number.isFinite(startedAt) || startedAt <= 0) {
    return false;
  }
  const nowSec = Math.floor(nowMs / 1000);
  return nowSec - startedAt <= PROMOTER_JUST_STARTED_WINDOW_SEC;
}

export function getPromoterZeroActivityNote(
  row: Pick<PromotedByOther, 'firstLinkAt' | 'latestLinkAt'>,
  nowMs: number = Date.now()
): string {
  return isPromoterJustStarted(getPromoterStartedAt(row), nowMs)
    ? PROMOTER_JUST_STARTED_NOTE
    : PROMOTER_NO_VISITS_YET_NOTE;
}

export function formatPromoterStartDate(
  unixSeconds: number | null | undefined,
  options: { nowMs?: number; timeZone?: string } = {}
): string | null {
  const ts = positiveUnixSeconds(unixSeconds);
  if (ts == null) return null;
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime())) return null;
  const now = new Date(options.nowMs ?? Date.now());
  const { timeZone } = options;
  const dateYear = date.toLocaleDateString('en-US', {
    year: 'numeric',
    timeZone
  });
  const nowYear = now.toLocaleDateString('en-US', {
    year: 'numeric',
    timeZone
  });
  const formatted = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(dateYear !== nowYear ? { year: 'numeric' } : {}),
    timeZone
  });
  return `Started ${formatted}`;
}

export function formatPromoterStartTitle(
  unixSeconds: number | null | undefined,
  options: { timeZone?: string } = {}
): string | undefined {
  const ts = positiveUnixSeconds(unixSeconds);
  if (ts == null) return undefined;
  const date = new Date(ts * 1000);
  if (Number.isNaN(date.getTime())) return undefined;
  return `Started ${date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: options.timeZone
  })}`;
}

export function readTrafficSources(
  sources: ShareTrafficSource[] | null | undefined
): ShareTrafficSource[] {
  if (!Array.isArray(sources) || sources.length === 0) return [];
  const clean: ShareTrafficSource[] = [];
  for (const item of sources) {
    if (!item || typeof item !== 'object') continue;
    const label = String(item.label || '').trim();
    const visits = Math.max(0, Math.floor(num(item.visits)));
    if (!label || visits <= 0) continue;
    const key = String(item.key || label.toLowerCase()).trim();
    clean.push({ key, label, visits });
  }
  return clean;
}
