// Standalone Lumine campaign analytics (GET /user/karma/share-analytics).
// Every number here is the server's; the client only formats it.
import type { PayoutRates } from '~/helpers/lumineCampaignPayout';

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
  // Members currently promoting the viewer's published apps (up to 25).
  promotedByOthers?: PromotedByOther[];
}

export interface PromotedByOther {
  promoterUserId: number;
  username: string;
  buildId: number;
  appTitle: string;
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
export function scaleSeries(series: ShareAnalyticsDay[]) {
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
