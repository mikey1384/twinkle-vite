export type AnalyticsDays = 7 | 30 | 90;
export type AnalyticsSurface =
  | 'all'
  | 'custom_domain'
  | 'lumine_subdomain'
  | 'twinkle';
export type AnalyticsChannelKey =
  | 'search'
  | 'social'
  | 'direct'
  | 'twinkle'
  | 'other';

export interface AppAnalyticsBuildInfo {
  id: number;
  title: string;
  primaryHost: string | null;
  primaryUrl: string | null;
  customDomains: string[];
  lumineSubdomain: string | null;
  hasCustomDomain: boolean;
  isPublic: boolean;
}

export interface AppAnalyticsDailyPoint {
  dayKey: string;
  visitors: number;
  pageviews: number;
  insideTwinkleVisitors: number;
  outsideVisitors: number;
  engagedVisits: number;
}

export interface AppAnalyticsChannelRow {
  key: AnalyticsChannelKey;
  label: string;
  visitors: number;
  pageviews: number;
  engagedVisits: number;
  share: number;
}

export interface AppAnalyticsReferrerRow {
  bucket: string;
  label: string;
  channel: AnalyticsChannelKey;
  visitors: number;
  pageviews: number;
  engagedRate: number;
}

export interface AppAnalyticsUtmRow {
  bucket: string;
  visitors: number;
  pageviews: number;
  engagedRate: number;
}

export interface AppAnalyticsShareLinkRow {
  id: number;
  code: string;
  label: string;
  isArchived: boolean;
  rewardedVisits: number;
  signups: number;
}

export interface AppAnalyticsHostRow {
  host: string;
  label: string;
  surface: 'custom_domain' | 'lumine_subdomain' | 'twinkle';
  visitors: number;
  pageviews: number;
  engagedRate: number | null;
  avgActiveSeconds: number | null;
}

export interface AppAnalyticsPathRow {
  path: string;
  visitors: number;
  pageviews: number;
}

export interface AppAnalyticsDeviceRow {
  key: 'mobile' | 'tablet' | 'desktop' | 'other';
  label: string;
  visitors: number;
  pageviews: number;
  share: number;
}

export interface AppAnalyticsCountryRow {
  code: string;
  visitors: number;
  pageviews: number;
  share: number;
}

export interface AppAnalyticsBrowserRow {
  key: string;
  label: string;
  visitors: number;
  pageviews: number;
  share: number;
}

export interface AppAnalyticsErrorRow {
  kind: string;
  message: string;
  source: string;
  occurrences: number;
  affectedVisits: number;
  versionId: number;
  lastDayKey: string;
}

export interface AppAnalyticsPayload {
  build: AppAnalyticsBuildInfo;
  window: {
    days: AnalyticsDays;
    startDayKey: string;
    endDayKey: string;
    surface: AnalyticsSurface;
    host: string | null;
  };
  kpis: {
    visitors: number;
    prevVisitors: number;
    visitorsDeltaPct: number | null;
    pageviews: number;
    engagedVisits: number;
    engagedRate: number;
    avgActiveSeconds: number;
    returningVisitors: number;
    signupsTotal: number;
    twinkleSignups: number;
    appAccountSignups: number;
    bridgeSignups: number;
    bridgeQualified: number;
  };
  dailySeries: AppAnalyticsDailyPoint[];
  channels: AppAnalyticsChannelRow[];
  topReferrers: AppAnalyticsReferrerRow[];
  utmSources: AppAnalyticsUtmRow[];
  shareSummary: {
    activeLinks: number;
    rewardedVisits: number;
    signups: number;
    topLinks: AppAnalyticsShareLinkRow[];
  };
  hosts: AppAnalyticsHostRow[];
  topPaths: AppAnalyticsPathRow[];
  dwellBuckets: {
    under10s: number;
    from10To60s: number;
    from1To5m: number;
    over5m: number;
  };
  audience: {
    devices: AppAnalyticsDeviceRow[];
    countries: AppAnalyticsCountryRow[];
    browsers: AppAnalyticsBrowserRow[];
  };
  health: {
    bootedVisits: number;
    bootSuccessRate: number;
    avgBootMs: number | null;
    slowBootOver3s: number;
    visitsWithJsError: number;
    errorRate: number;
    topErrors: AppAnalyticsErrorRow[];
  };
}
