import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { BuildAnalyticsView } from '../src/containers/Build/Analytics/AnalyticsView';
import {
  buildHostFilterOptions,
  formatBootMs,
  formatCount,
  formatDuration,
  formatPercent
} from '../src/containers/Build/Analytics/formatters';
import type { AppAnalyticsPayload } from '../src/containers/Build/Analytics/types';
import { getBasePageTitle } from '../src/helpers/pageTitles';
import { analyticsRoute } from '../src/helpers/analyticsRoutes';

function readSource(relPath: string): string {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
}

function makeSamplePayload(
  overrides: Partial<AppAnalyticsPayload> = {}
): AppAnalyticsPayload {
  return {
    build: {
      id: 42,
      title: 'Red Square Adventure',
      primaryHost: 'redsquareadventure.com',
      primaryUrl: 'https://redsquareadventure.com',
      customDomains: ['redsquareadventure.com'],
      lumineSubdomain: 'red-square.lumine.app',
      hasCustomDomain: true,
      isPublic: true
    },
    window: {
      days: 30,
      startDayKey: '2026-11-20',
      endDayKey: '2026-12-19',
      surface: 'all',
      host: null
    },
    kpis: {
      visitors: 1248,
      prevVisitors: 910,
      visitorsDeltaPct: 37,
      pageviews: 2150,
      engagedVisits: 1380,
      engagedRate: 0.642,
      avgActiveSeconds: 138,
      returningVisitors: 312,
      signupsTotal: 29,
      twinkleSignups: 14,
      appAccountSignups: 15,
      bridgeSignups: 11,
      bridgeQualified: 6
    },
    dailySeries: [
      {
        dayKey: '2026-12-13',
        visitors: 120,
        pageviews: 210,
        insideTwinkleVisitors: 35,
        outsideVisitors: 85,
        engagedVisits: 130
      },
      {
        dayKey: '2026-12-14',
        visitors: 164,
        pageviews: 280,
        insideTwinkleVisitors: 44,
        outsideVisitors: 120,
        engagedVisits: 175
      },
      {
        dayKey: '2026-12-15',
        visitors: 198,
        pageviews: 340,
        insideTwinkleVisitors: 50,
        outsideVisitors: 148,
        engagedVisits: 210
      }
    ],
    channels: [
      { key: 'social', label: 'Social & Messaging', visitors: 480, pageviews: 810, engagedVisits: 540, share: 0.385 },
      { key: 'search', label: 'Search', visitors: 320, pageviews: 560, engagedVisits: 370, share: 0.256 },
      { key: 'direct', label: 'Direct', visitors: 248, pageviews: 420, engagedVisits: 290, share: 0.199 },
      { key: 'twinkle', label: 'Twinkle', visitors: 150, pageviews: 260, engagedVisits: 120, share: 0.12 },
      { key: 'other', label: 'Other Referrals', visitors: 50, pageviews: 100, engagedVisits: 60, share: 0.04 }
    ],
    topReferrers: [
      { bucket: 'kakaotalk', label: 'KakaoTalk', channel: 'social', visitors: 290, pageviews: 490, engagedRate: 0.68 },
      { bucket: 'google', label: 'Google', channel: 'search', visitors: 210, pageviews: 360, engagedRate: 0.66 },
      { bucket: 'naver', label: 'Naver Search', channel: 'search', visitors: 110, pageviews: 200, engagedRate: 0.61 }
    ],
    utmSources: [
      { bucket: 'kakao_launch', visitors: 140, pageviews: 230, engagedRate: 0.7 }
    ],
    shareSummary: {
      activeLinks: 3,
      rewardedVisits: 92,
      signups: 9,
      topLinks: [
        { id: 1, code: 'PLAY1', label: 'Class Group Chat', isArchived: false, rewardedVisits: 64, signups: 6 }
      ]
    },
    hosts: [
      {
        host: 'redsquareadventure.com',
        label: 'redsquareadventure.com',
        surface: 'custom_domain',
        visitors: 940,
        pageviews: 1680,
        engagedRate: 0.67,
        avgActiveSeconds: 152
      },
      {
        host: 'red-square.lumine.app',
        label: 'red-square.lumine.app',
        surface: 'lumine_subdomain',
        visitors: 158,
        pageviews: 320,
        engagedRate: 0.54,
        avgActiveSeconds: 95
      },
      {
        host: 'twinkle',
        label: 'Inside Twinkle',
        surface: 'twinkle',
        visitors: 150,
        pageviews: 150,
        engagedRate: null,
        avgActiveSeconds: null
      }
    ],
    topPaths: [
      { path: '/', visitors: 780, pageviews: 1320 },
      { path: '/play', visitors: 420, pageviews: 610 },
      { path: '/leaderboard', visitors: 190, pageviews: 220 }
    ],
    dwellBuckets: {
      under10s: 210,
      from10To60s: 430,
      from1To5m: 640,
      over5m: 310
    },
    audience: {
      devices: [
        { key: 'mobile', label: 'Mobile', visitors: 760, pageviews: 1290, share: 0.69 },
        { key: 'desktop', label: 'Desktop', visitors: 280, pageviews: 510, share: 0.255 },
        { key: 'tablet', label: 'Tablet', visitors: 58, pageviews: 95, share: 0.055 },
        { key: 'other', label: 'Other', visitors: 0, pageviews: 0, share: 0 }
      ],
      countries: [
        { code: 'KR', visitors: 840, pageviews: 1450, share: 0.76 },
        { code: 'US', visitors: 185, pageviews: 310, share: 0.17 }
      ],
      browsers: [
        { key: 'kakaotalk', label: 'KakaoTalk In-App', visitors: 320, pageviews: 540, share: 0.29 },
        { key: 'safari', label: 'Safari', visitors: 310, pageviews: 530, share: 0.28 },
        { key: 'naver', label: 'Naver In-App', visitors: 140, pageviews: 230, share: 0.13 }
      ]
    },
    health: {
      bootedVisits: 1980,
      bootSuccessRate: 0.99,
      avgBootMs: 640,
      slowBootOver3s: 4,
      visitsWithJsError: 0,
      errorRate: 0,
      topErrors: []
    },
    ...overrides
  };
}

test('BuildAnalyticsView renders all 6 GA-grade sections, KPIs, SVG chart, KakaoTalk/Naver in-app browsers, and healthy badge', () => {
  const payload = makeSamplePayload();
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BuildAnalyticsView, {
        buildId: 42,
        data: payload,
        loading: false,
        error: null,
        days: 30,
        surface: 'all',
        host: null,
        onDaysChange: () => {},
        onFilterChange: () => {},
        onRetry: () => {}
      })
    )
  );

  // Header & controls
  assert.ok(html.includes('Back to Studio'));
  assert.ok(html.includes('Open Live App'));
  assert.ok(html.includes('Red Square Adventure'));
  assert.ok(html.includes('redsquareadventure.com'));
  assert.ok(html.includes('7d'));
  assert.ok(html.includes('30d'));
  assert.ok(html.includes('90d'));
  assert.ok(html.includes('Inside Twinkle'));

  // 5 KPI cards
  assert.ok(html.includes('1,248'));
  assert.ok(html.includes('+37%'));
  assert.ok(html.includes('2,150'));
  assert.ok(html.includes('64.2%'));
  assert.ok(html.includes('2m 18s'));
  assert.ok(html.includes('312'));
  assert.ok(html.includes('29'));

  // Interactive SVG Trend Chart (zero recharts)
  assert.ok(html.includes('<svg'));
  assert.ok(html.includes('Visitors &amp; Pageviews'));

  // Acquisition, Domains & Top Pages, Audience, Site Health & Conversions
  assert.ok(html.includes('Where Visitors Come From'));
  assert.ok(html.includes('Social &amp; Messaging'));
  assert.ok(html.includes('Domains &amp; Top Pages'));
  assert.ok(html.includes('/leaderboard'));
  assert.ok(html.includes('Engagement &amp; Audience'));
  assert.ok(html.includes('KakaoTalk In-App'));
  assert.ok(html.includes('Naver In-App'));
  assert.ok(html.includes('Site Health &amp; Conversions'));
  assert.ok(html.includes('0% JS Errors · Healthy'));
  assert.ok(html.includes('640ms'));
  assert.ok(html.includes('Bridge Builder'));
});

test('BuildAnalyticsView shows friendly empty Top Pages note, JS error version badges, and 403/404/retry states', () => {
  const withErrorsAndNoPaths = makeSamplePayload({
    topPaths: [],
    health: {
      bootedVisits: 100,
      bootSuccessRate: 0.95,
      avgBootMs: 1450,
      slowBootOver3s: 3,
      visitsWithJsError: 4,
      errorRate: 0.04,
      topErrors: [
        {
          kind: 'error',
          message: 'TypeError: Cannot read properties of undefined',
          source: 'app.js:12',
          occurrences: 7,
          affectedVisits: 4,
          versionId: 19,
          lastDayKey: '2026-12-19'
        }
      ]
    }
  });
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BuildAnalyticsView, {
        buildId: 42,
        data: withErrorsAndNoPaths,
        loading: false,
        error: null,
        days: 7,
        surface: 'all',
        host: null,
        onDaysChange: () => {},
        onFilterChange: () => {},
        onRetry: () => {}
      })
    )
  );
  assert.ok(html.includes('Top pages appear here as visitors browse your site.'));
  assert.ok(html.includes('v19'));
  assert.ok(html.includes('Cannot read properties of undefined'));
  assert.ok(html.includes('4% JS Error Rate'));

  const forbiddenHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BuildAnalyticsView, {
        buildId: 42,
        data: null,
        loading: false,
        error: { status: 403, message: 'Only the app’s owner can view its analytics' },
        days: 30,
        surface: 'all',
        host: null,
        onDaysChange: () => {},
        onFilterChange: () => {},
        onRetry: () => {}
      })
    )
  );
  assert.ok(forbiddenHtml.includes('Analytics are only available to this app’s creator'));

  const retryHtml = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(BuildAnalyticsView, {
        buildId: 42,
        data: null,
        loading: false,
        error: { status: 500, message: 'Please try again in a moment.' },
        days: 30,
        surface: 'all',
        host: null,
        onDaysChange: () => {},
        onFilterChange: () => {},
        onRetry: () => {}
      })
    )
  );
  assert.ok(retryHtml.includes('Try again'));
});

test('BuildReachDashboard renders Full Analytics link and AppAddress wires View Analytics route', () => {
  const reachSrc = readSource('src/components/Build/Reach/index.tsx');
  assert.ok(reachSrc.includes('Full Analytics'));
  assert.match(reachSrc, /navigate\(`\/build\/\$\{buildId\}\/analytics`\)/);

  const addrIndexSrc = readSource('src/components/Build/AppAddress/index.tsx');
  assert.match(addrIndexSrc, /navigate\(`\/build\/\$\{buildId\}\/analytics`\)/);
  const addrViewsSrc = readSource('src/components/Build/AppAddress/views.tsx');
  assert.ok(addrViewsSrc.includes('t.viewAnalytics'));

  // Route order: /:buildId/analytics MUST come before /:buildId/:branchNumber and /:buildId
  const buildRoutesSrc = readSource('src/containers/Build/index.tsx');
  const analyticsIdx = buildRoutesSrc.indexOf('/:buildId/analytics');
  const branchIdx = buildRoutesSrc.indexOf('/:buildId/:branchNumber');
  const editorIdx = buildRoutesSrc.indexOf('path="/:buildId"');
  assert.ok(analyticsIdx > 0 && analyticsIdx < branchIdx && branchIdx < editorIdx);

  // Zero recharts import in Analytics directory
  const analyticsPageSrc = readSource('src/containers/Build/Analytics/AnalyticsView.tsx');
  const analyticsRouteSrc = readSource('src/containers/Build/Analytics/index.tsx');
  const trendChartSrc = readSource('src/containers/Build/Analytics/TrendChart.tsx');
  assert.ok(!analyticsPageSrc.includes('recharts'));
  assert.ok(!analyticsRouteSrc.includes('recharts'));
  assert.ok(!trendChartSrc.includes('recharts'));

  // Stale-fetch cancellation on window/host switch
  assert.match(analyticsRouteSrc, /let cancelled = false;[\s\S]*?return \(\) => \{\s*cancelled = true;\s*\};/);

  // P1-4: TrendChart ResizeObserver useEffect depends on [hasAnyTraffic]
  assert.match(trendChartSrc, /new ResizeObserver\(updateWidth\)[\s\S]*?\}, \[hasAnyTraffic\]\);/);
});

test('pageTitles, analyticsRoutes, and formatters handle /build/:buildId/analytics cleanly', () => {
  assert.equal(getBasePageTitle('/build/42/analytics'), 'App Analytics | Twinkle');
  const route = analyticsRoute('/build/42/analytics?days=30', 'https://www.twin-kle.com');
  assert.equal(route.page_path, '/build/analytics');
  assert.equal(route.content_group, 'build');
  assert.equal(route.quiet, false);

  assert.equal(formatCount(1248), '1,248');
  assert.equal(formatCount(14500), '14.5K');
  assert.equal(formatPercent(0.642), '64.2%');
  assert.equal(formatDuration(138), '2m 18s');
  assert.equal(formatBootMs(640), '640ms');
  assert.equal(formatBootMs(1450), '1.45s');

  const opts = buildHostFilterOptions(makeSamplePayload().hosts);
  assert.deepEqual(
    opts.map((o) => o.label),
    ['All', 'redsquareadventure.com', 'red-square.lumine.app', 'Inside Twinkle']
  );
});
