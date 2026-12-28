import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as shareAnalyticsModule from '../src/containers/Home/Store/KarmaStatus/shareAnalytics';
import * as authTokenIdentity from '../src/helpers/authTokenIdentity';
import * as payoutModule from '../src/helpers/lumineCampaignPayout';
import {
  PROMOTER_JUST_STARTED_NOTE,
  PROMOTER_JUST_STARTED_WINDOW_SEC,
  PROMOTER_NO_VISITS_YET_NOTE,
  buildPromoterAnalyticsUrl,
  formatPromoterStartDate,
  formatPromoterStartTitle,
  getPromoterStartedAt,
  getPromoterZeroActivityNote,
  isFocusedPromoter,
  isLumineAppPromotionStartedNotification,
  isPromoterJustStarted,
  listPromotedApps,
  parsePromoterAnalyticsFocus,
  readPromoterSummary,
  readTrafficSources,
  type PromotedByOther,
  type ShareAnalyticsReport
} from '../src/containers/Home/Store/KarmaStatus/shareAnalytics';
import usernameText from './helpers/usernameText.cjs';

usernameText.stubUsernameText();
const { default: ShareAnalyticsView } = await import(
  '../src/containers/Home/Store/KarmaStatus/ShareAnalyticsView'
);

const require = createRequire(import.meta.url);
const { compile, driver, nodes, deferred, settle } = require('./helpers/chatDialogHarness.cjs');

function read(relPath: string) {
  return readFileSync(new URL(`../${relPath}`, import.meta.url), 'utf8');
}

// ---------------------------------------------------------------------------
// Deep-link helpers

test('only the server promotion.started notice routes to Promoter Analytics', () => {
  assert.equal(
    isLumineAppPromotionStartedNotification({
      contentType: 'buildApp',
      sourceType: 'lumineAppPromotion',
      eventKey: 'promotion.started'
    }),
    true
  );
  // A Build app event reusing the key without the server source is spoofable.
  assert.equal(
    isLumineAppPromotionStartedNotification({
      contentType: 'buildApp',
      eventKey: 'promotion.started'
    }),
    false
  );
  assert.equal(
    isLumineAppPromotionStartedNotification({
      contentType: 'buildApp',
      sourceType: 'build',
      eventKey: 'promotion.started'
    }),
    false
  );
  assert.equal(
    isLumineAppPromotionStartedNotification({
      contentType: 'buildApp',
      sourceType: 'lumineAppPromotion',
      eventKey: 'score.posted'
    }),
    false
  );
  assert.equal(
    isLumineAppPromotionStartedNotification({
      contentType: 'comment',
      sourceType: 'lumineAppPromotion',
      eventKey: 'promotion.started'
    }),
    false
  );
  assert.equal(isLumineAppPromotionStartedNotification(null), false);
  assert.equal(isLumineAppPromotionStartedNotification(undefined), false);
});

test('buildPromoterAnalyticsUrl includes only positive ids', () => {
  assert.equal(
    buildPromoterAnalyticsUrl({ promoterUserId: 11, buildId: 7 }),
    '/settings?panel=promoters&promoterId=11&buildId=7'
  );
  assert.equal(
    buildPromoterAnalyticsUrl({ promoterUserId: 0, buildId: 7 }),
    '/settings?panel=promoters&buildId=7'
  );
  assert.equal(
    buildPromoterAnalyticsUrl({ promoterUserId: 11, buildId: null }),
    '/settings?panel=promoters&promoterId=11'
  );
  assert.equal(
    buildPromoterAnalyticsUrl({ promoterUserId: -3, buildId: NaN }),
    '/settings?panel=promoters'
  );
});

test('parsePromoterAnalyticsFocus reads the URL first and state as a fallback', () => {
  assert.deepEqual(
    parsePromoterAnalyticsFocus('?panel=promoters&promoterId=11&buildId=7'),
    { promoterUserId: 11, buildId: 7 }
  );
  // URL wins over state.
  assert.deepEqual(
    parsePromoterAnalyticsFocus('?panel=promoters&promoterId=11&buildId=7', {
      openPromoterAnalytics: { promoterUserId: 99, buildId: 98 }
    }),
    { promoterUserId: 11, buildId: 7 }
  );
  // State fills ids the URL left out.
  assert.deepEqual(
    parsePromoterAnalyticsFocus('?panel=promoters', {
      openPromoterAnalytics: { promoterUserId: 5, buildId: 6, notificationId: 1 }
    }),
    { promoterUserId: 5, buildId: 6 }
  );
  assert.deepEqual(
    parsePromoterAnalyticsFocus('?panel=promoters&promoterId=abc&buildId=-1'),
    { promoterUserId: null, buildId: null }
  );
  // No panel=promoters → normal /settings (state alone does not open it).
  assert.equal(parsePromoterAnalyticsFocus(''), null);
  assert.equal(parsePromoterAnalyticsFocus(null), null);
  assert.equal(
    parsePromoterAnalyticsFocus('?panel=campaigns&promoterId=11', {
      openPromoterAnalytics: { promoterUserId: 11, buildId: 7 }
    }),
    null
  );
});

test('isFocusedPromoter matches promoter + app, or app alone', () => {
  const row = { promoterUserId: 11, buildId: 7 };
  assert.equal(isFocusedPromoter(row, { promoterUserId: 11, buildId: 7 }), true);
  assert.equal(isFocusedPromoter(row, { promoterUserId: 11, buildId: 8 }), false);
  assert.equal(isFocusedPromoter(row, { promoterUserId: 12, buildId: 7 }), false);
  assert.equal(isFocusedPromoter(row, { promoterUserId: null, buildId: 7 }), true);
  assert.equal(isFocusedPromoter(row, { promoterUserId: null, buildId: null }), false);
  assert.equal(isFocusedPromoter(row, null), false);
});

test('readPromoterSummary falls back to row counts and zeros, never NaN', () => {
  const s = readPromoterSummary({
    promotedByOthers: [
      { promoterUserId: 1, username: 'a', buildId: 7, appTitle: 'X' },
      { promoterUserId: 1, username: 'a', buildId: 8, appTitle: 'Y' },
      { promoterUserId: 2, username: 'b', buildId: 7, appTitle: 'X', hasActiveLink: false }
    ]
  });
  assert.equal(s.totalPromoters, 2);
  assert.equal(s.activePromoters, 1);
  for (const value of Object.values(s)) assert.ok(Number.isFinite(value));
  assert.equal(s.outsideVisits, 0);
  assert.equal(s.royaltyKpEarned, 0);
  assert.deepEqual(readPromoterSummary({}).totalPromoters, 0);
  assert.deepEqual(
    listPromotedApps([
      { promoterUserId: 1, username: 'a', buildId: 7, appTitle: 'X' },
      { promoterUserId: 2, username: 'b', buildId: 8, appTitle: 'Y' },
      { promoterUserId: 3, username: 'c', buildId: 7, appTitle: 'X' }
    ]),
    [
      { buildId: 7, appTitle: 'X' },
      { buildId: 8, appTitle: 'Y' }
    ]
  );
});

// ---------------------------------------------------------------------------
// Notification wiring (source checks: NotiItem needs the full app context)

test('NotiItem routes promotion.started to /settings and leaves other Build app rows alone', () => {
  const source = read('src/components/Notification/MainFeeds/NotiItem/index.tsx');
  assert.match(source, /isLumineAppPromotionStartedNotification\(actionObj\)/);
  assert.match(
    source,
    /navigate\(buildPromoterAnalyticsUrl\(\{ promoterUserId, buildId \}\), \{\s*state: \{\s*openPromoterAnalytics: \{\s*promoterUserId,\s*buildId,\s*notificationId: id/
  );
  assert.match(source, /Number\(user\?\.id\) > 0 \? Number\(user\.id\) : null/);
  assert.match(source, /isPromotionStarted \? 'settings' : 'app'/);
  // Every other Build app notification still opens the app with its target.
  assert.match(
    source,
    /navigate\(`\/app\/\$\{buildId\}\?notificationId=\$\{id\}`, \{\s*state: \{\s*buildLaunchTarget,/
  );
  // The username card, links and the settings gear keep their own clicks.
  assert.match(source, /'button, a, \[data-feed-card-interactive="true"\]'/);
  assert.match(source, /!event\.currentTarget\.contains\(target\)/);
  assert.match(
    source,
    /function handleBuildAppItemClick[\s\S]*?if \(isNestedInteractiveClick\(event\)\) return;/
  );
});

test('KarmaStatus opens the share panel on ?panel=promoters with a fresh focus token', () => {
  const source = read('src/containers/Home/Store/KarmaStatus/index.tsx');
  assert.match(source, /parsePromoterAnalyticsFocus\(location\.search, location\.state\)/);
  assert.match(source, /setSharePanelOpen\(true\);[\s\S]*?token: location\.key/);
  // A plain /settings visit still starts closed.
  assert.match(source, /const \[sharePanelOpen, setSharePanelOpen\] = useState\(false\)/);
  assert.match(source, /promoterFocus=\{promoterFocus\}/);
  // One scroll owner: ShareAnalyticsView. Settings never races it.
  assert.doesNotMatch(source, /scrollIntoView/);
  const view = read('src/containers/Home/Store/KarmaStatus/ShareAnalyticsView.tsx');
  assert.match(view, /prefers-reduced-motion: reduce/);
  assert.match(view, /if \(loadingFocusedReport\) return;/);
  assert.match(view, /'\[data-focused="true"\]'/);
  assert.match(view, /'\[data-testid="promoter-focus-missing"\]'/);
});

test('signing out on Settings drops a ?panel=promoters target before the next account', () => {
  const source = read('src/containers/Home/Store/index.tsx');
  assert.match(source, /if \(!prev \|\| userId \|\| !hasPromoterLink\) return;/);
  assert.match(source, /stripPromoterAnalyticsParams\(location\.search\)[\s\S]*?\{ replace: true, state: null \}/);
  assert.equal(
    shareAnalyticsModule.stripPromoterAnalyticsParams('?panel=promoters&promoterId=11&buildId=7&x=1'),
    '?x=1'
  );
  assert.equal(shareAnalyticsModule.stripPromoterAnalyticsParams('?panel=promoters'), '');
});

// ---------------------------------------------------------------------------
// KarmaStatus · deep-link focus bound to the viewer and to the URL

function mountKarma({ search, key, userId }: { search: string; key: string; userId: number }) {
  const d = driver();
  const Panel = (props: any) => React.createElement('section', props);
  const stub = () => null;
  const navigations: any[] = [];
  const state = {
    userId,
    location: { pathname: '/settings', search, state: null as unknown, key }
  };
  const mod = compile('src/containers/Home/Store/KarmaStatus/index.tsx', {
    react: d.hooks,
    'react-router-dom': {
      useLocation: () => state.location,
      useNavigate: () => (to: any, opts: any) => navigations.push({ to, opts })
    },
    '@emotion/css': { css: () => 'c', cx: (...names: any[]) => names.filter(Boolean).join(' ') },
    '~/constants/css': { Color: { logoBlue: () => '', darkerGray: () => '' }, mobileMaxWidth: '0' },
    '~/helpers/stringHelpers': { addCommasToNumber: String },
    '~/components/Loading': stub,
    '~/components/Button': stub,
    '~/components/Icon': stub,
    './AppReferralProgress': stub,
    './KarmaExplanationModal': stub,
    './ShareAnalyticsPanel': Panel,
    './shareAnalytics': shareAnalyticsModule,
    '~/helpers/lumineCampaignPayout': payoutModule,
    '~/theme/homePanels': { homePanelClass: 'p' },
    '~/theme/hooks/useHomePanelVars': {
      useHomePanelVars: () => ({ panelVars: {}, themeStyles: {}, headingColor: '' })
    },
    '~/theme/hooks/useRoleColor': { useRoleColor: () => ({ getColor: () => '' }) },
    '~/helpers/picksStore': { formatPicksLeft: String }
  });
  let tree: any;
  const render = () => {
    tree = d.render(() =>
      mod.default({
        karmaPoints: 1, level: 1, loading: false, numApprovedRecommendations: 0,
        numPostsRewarded: 0, numRecommended: 0, numTwinklesRewarded: 0,
        title: '', userId: state.userId, userType: ''
      })
    );
    return tree;
  };
  render();
  const panel = () => {
    const found = nodes(tree, (n: any) => n.type === Panel);
    return found.length ? found[0].props : null;
  };
  return { d, state, render, panel, navigations };
}

test('KarmaStatus: an account switch closes the panel, clears focus and cleans the URL', () => {
  const k = mountKarma({ search: '?panel=promoters&promoterId=11&buildId=7&tab=x', key: 'k1', userId: 1 });
  assert.deepEqual(k.panel()?.promoterFocus, { promoterUserId: 11, buildId: 7, token: 'k1' });
  assert.equal(k.panel()?.viewerId, 1);
  assert.equal(k.navigations.length, 0);

  k.state.userId = 2;
  k.render();
  assert.equal(k.panel(), null, 'account 2 never sees account 1’s panel or target');
  assert.deepEqual(k.navigations, [
    { to: { pathname: '/settings', search: '?tab=x' }, opts: { replace: true, state: null } }
  ]);

  // The router applies the clean URL: nothing reopens.
  k.state.location = { pathname: '/settings', search: '?tab=x', state: null, key: 'k2' };
  k.render();
  assert.equal(k.panel(), null);
  k.d.dispose();
});

test('KarmaStatus: the first sign-in resolve (0 → id) keeps a reloaded deep link', () => {
  const k = mountKarma({ search: '?panel=promoters&promoterId=11', key: 'k1', userId: 0 });
  k.state.userId = 5;
  k.render();
  assert.deepEqual(k.panel()?.promoterFocus, { promoterUserId: 11, buildId: null, token: 'k1' });
  assert.equal(k.navigations.length, 0);
  k.d.dispose();
});

test('KarmaStatus: browser Back to plain /settings clears the consumed focus', () => {
  const k = mountKarma({ search: '?panel=promoters&buildId=7', key: 'k1', userId: 1 });
  assert.equal(k.panel()?.promoterFocus?.buildId, 7);
  k.state.location = { pathname: '/settings', search: '', state: null, key: 'k0' };
  k.render();
  assert.equal(k.panel()?.promoterFocus, null, 'URL and focus agree');
  k.d.dispose();
});

// ---------------------------------------------------------------------------
// ShareAnalyticsPanel · a new notification tap re-reads before judging

function hooksFor(d: any) {
  return {
    ...d.hooks,
    useCallback(fn: any, deps: any[]) {
      const ref = d.hooks.useRef(null);
      if (!ref.current || deps.some((v: any, i: number) => !Object.is(v, ref.current.deps[i]))) {
        ref.current = { fn, deps };
      }
      return ref.current.fn;
    }
  };
}

test('ShareAnalyticsPanel: a repeat focus token triggers a fresh read before the missing notice', async () => {
  const d = driver();
  const View = (props: any) => React.createElement('section', props);
  const calls: Array<{ input: any; reply: any }> = [];
  const requestHelpers = {
    loadKarmaShareAnalytics: (input: any) => {
      const reply = deferred();
      calls.push({ input, reply });
      return reply.promise;
    },
    createLumineShareLink: async () => ({}),
    archiveLumineShareLink: async () => ({})
  };
  const mod = compile('src/containers/Home/Store/KarmaStatus/ShareAnalyticsPanel.tsx', {
    react: hooksFor(d),
    'react-router-dom': { useNavigate: () => () => {} },
    '~/components/Loading': () => null,
    '~/contexts': { useAppContext: (select: any) => select({ requestHelpers }) },
    '~/helpers/authTokenIdentity': authTokenIdentity,
    './ShareAnalyticsView': View
  });
  let focus: any = { promoterUserId: 11, buildId: 7, token: 't1' };
  let tree: any;
  const render = () => {
    tree = d.render(() => mod.default({ viewerId: 1, initialTab: 'promoters', promoterFocus: focus }));
  };
  const view = () => nodes(tree, (n: any) => n.type === View)[0]?.props ?? null;

  render();
  assert.equal(calls.length, 1, 'one read on open, not two');
  calls[0].reply.resolve(report({ promotedByOthers: [] }));
  await settle();
  render();
  assert.equal(view().loadingFocusedReport, false);

  // Already open: another promotion.started tap for a brand-new promoter.
  focus = { promoterUserId: 12, buildId: 8, token: 't2' };
  render();
  assert.equal(calls.length, 2, 'the new token re-reads');
  assert.deepEqual(calls[1].input, { days: 14, userId: 1 });
  assert.equal(view().loadingFocusedReport, true, 'no missing verdict against the old report');
  assert.doesNotMatch(
    render2(view()),
    /promoter-focus-missing/,
    'the stale report never flashes the missing notice'
  );

  calls[1].reply.resolve(report());
  await settle();
  render();
  assert.equal(view().loadingFocusedReport, false);
  assert.equal(view().report.promotedByOthers.length, 3);
  const html = render2(view());
  assert.doesNotMatch(html, /promoter-focus-missing/);
  assert.match(html, /data-focused="true"/);

  // The same token again (a re-render) does not re-read.
  render();
  assert.equal(calls.length, 2);
  d.dispose();
});

function render2(viewProps: any) {
  return renderToStaticMarkup(React.createElement(ShareAnalyticsView, viewProps));
}

// ---------------------------------------------------------------------------
// Rendering

const NOW_MS = Date.UTC(2026, 11, 17, 12, 0, 0);
const NOW_SEC = Math.floor(NOW_MS / 1000);

const promoters: PromotedByOther[] = [
  {
    promoterUserId: 11,
    username: 'Mina',
    buildId: 7,
    appTitle: 'Math Lab',
    hasActiveLink: true,
    firstLinkAt: NOW_SEC - 5 * 86400,
    latestLinkAt: NOW_SEC - 86400,
    outsideVisits: 12,
    engagedOutsideVisits: 9,
    engagedRate: 0.75,
    avgDwellSec: 95,
    memberVisits: 4,
    signupsJoined: 2,
    signupsActivated: 1,
    royaltyKpEarned: 30,
    trafficSources: [
      { key: 'kakaotalk', label: 'KakaoTalk', visits: 6 },
      { key: 'naver', label: 'Naver', visits: 4 },
      { key: 'direct', label: 'Direct', visits: 2 }
    ]
  },
  {
    promoterUserId: 12,
    username: 'Jun Ho',
    buildId: 8,
    appTitle: 'Word Garden',
    hasActiveLink: false,
    latestLinkAt: NOW_SEC - 10 * 86400,
    outsideVisits: 3,
    engagedOutsideVisits: 1,
    engagedRate: 0.33,
    avgDwellSec: 20,
    memberVisits: 0,
    signupsJoined: 0,
    signupsActivated: 0,
    royaltyKpEarned: 3
  },
  {
    promoterUserId: 13,
    username: 'Sol',
    buildId: 7,
    appTitle: 'Math Lab',
    hasActiveLink: true,
    firstLinkAt: NOW_SEC - 6 * 3600
  }
];

function days(n: number, visits: (i: number) => number) {
  return Array.from({ length: n }, (_, i) => {
    const v = visits(i);
    return {
      date: `2026-12-${String(i + 1).padStart(2, '0')}`,
      outsideVisits: v,
      engagedVisits: Math.floor(v / 2),
      memberVisits: 0,
      signups: i === 13 ? 2 : 0,
      royaltyKpEarned: v * 2
    };
  });
}

function report(over: Partial<ShareAnalyticsReport> = {}): ShareAnalyticsReport {
  return {
    summary: {
      outsideVisits: 1, engagedOutsideVisits: 0, engagedRate: 0, avgDwellSec: 0, memberVisits: 0,
      signupsJoined: 0, signupsActivated: 0, totalKpEarned: 10, cpcKpEarned: 10, cpaKpEarned: 0,
      royaltyKpEarned: 0, todayOutsideVisits: 0, dailyOutsideCap: 30, todayMemberVisits: 0, dailyMemberCap: 10
    },
    nextCursor: null,
    dailySeries: [],
    links: [],
    featuredAppsToShare: [],
    promotedByOthers: promoters,
    promoterSummary: {
      activePromoters: 2,
      totalPromoters: 3,
      outsideVisits: 1234,
      engagedOutsideVisits: 900,
      engagedRate: 0.73,
      avgDwellSec: 125,
      memberVisits: 40,
      signupsJoined: 8,
      signupsActivated: 5,
      royaltyKpEarned: 420
    },
    promoterDailySeries: days(14, (i) => (i % 3) * 4),
    ...over
  };
}

function render(props: Record<string, unknown>) {
  return renderToStaticMarkup(
    React.createElement(ShareAnalyticsView, {
      report: report(),
      onCreate() {},
      onCopy() {},
      onArchive() {},
      onRetry() {},
      onOpenBuild() {},
      nowMs: NOW_MS,
      ...props
    } as any)
  );
}

test('"Links & stats" opens My Campaigns with a summary bar into Promoters', () => {
  const html = render({});
  assert.match(html, /role="tablist"/);
  assert.match(html, /id="share-analytics-tab-campaigns"[^>]*aria-selected="true"/);
  assert.match(html, />Promoters<\/span><span class="tab-count">3</);
  assert.match(html, /Create a campaign link/);
  assert.match(html, /data-testid="promoters-summary-bar"/);
  assert.match(html, /Members promoting your apps <span class="summary-count">\(3\)/);
  assert.match(html, /View promoter analytics/);
  assert.match(html, /href="\/users\/Mina"/);
  assert.doesNotMatch(html, /data-testid="promoted-by-others"/);
  assert.doesNotMatch(html, /Promoter Visitors/);
});

test('no promoters and no focus → no tabs, the campaign view is unchanged', () => {
  const html = render({
    report: report({ promotedByOthers: [], promoterSummary: undefined, promoterDailySeries: undefined })
  });
  assert.doesNotMatch(html, /role="tablist"/);
  assert.doesNotMatch(html, /promoters-summary-bar/);
  assert.match(html, /Outside visitors · last 14 days/);
});

test('Promoters tab: KPI strip, 14-day chart, ranked cards, Open App and focus ring', () => {
  const html = render({
    promoterFocus: { promoterUserId: 12, buildId: 8, token: 'k1' }
  });
  assert.match(html, /id="share-analytics-tab-promoters"[^>]*aria-selected="true"/);
  assert.doesNotMatch(html, /Create a campaign link/);

  // KPI strip
  assert.match(html, /Promoter Visitors[\s\S]*?1,234[\s\S]*?2 active promoters · 40 member clicks/);
  assert.match(html, /Engaged Visits[\s\S]*?900[\s\S]*?73% · avg 2m 5s/);
  assert.match(html, /New Learners Joined[\s\S]*?8[\s\S]*?5 active \/ 8 joined/);
  assert.match(html, /Royalties Earned[\s\S]*?\+420 KP[\s\S]*?From member promotions/);

  // 14-day chart with accessible per-day labels
  assert.match(html, /Promoter traffic · last 14 days/);
  assert.equal((html.match(/class="bar-col"/g) || []).length, 14);
  assert.match(html, /aria-label="Dec 14: 4 outside visits, 2 engaged, 2 signups, \+8 royalty KP"/);
  assert.doesNotMatch(html, /No outside visits in the last 14 days\./);

  // Ranked cards
  assert.match(html, /data-testid="promoted-by-others"/);
  const cards = html.split('<li class=').slice(1).filter((c) => c.includes('pc-head'));
  assert.equal(cards.length, 3);
  assert.match(cards[0], /href="\/users\/Mina"/);
  assert.match(cards[0], /Top driver/);
  assert.match(cards[0], />Active</);
  assert.match(cards[0], /Outside visits<\/dt><dd>12<\/dd><span class="stat-sub">4 member/);
  assert.match(cards[0], /75% · 1m 35s/);
  assert.match(cards[0], /\+30 KP/);
  assert.match(cards[0], /href="\/app\/7"[^>]*>Open App →</);
  assert.doesNotMatch(cards[0], /data-focused/);

  assert.match(cards[1], /href="\/users\/Jun%20Ho"/);
  assert.match(cards[1], /data-focused="true"/);
  assert.match(cards[1], />Recent</);
  assert.doesNotMatch(cards[1], /Top driver/);

  // A promoter with no traffic yet still shows, with a friendly note.
  assert.match(cards[2], /Sol/);
  assert.match(cards[2], /Just started — visits will appear here/);
  assert.match(cards[2], /\+0 KP/);
  assert.doesNotMatch(cards[2], /NaN/);

  // Two apps → filter pills
  assert.match(html, /aria-pressed="true"[^>]*>All apps</);
  assert.match(html, />Word Garden</);
  assert.doesNotMatch(html, /promoter-focus-missing/);
});

test('initialTab="promoters" works without a focus, and Top driver needs impact', () => {
  const quiet = promoters.map((p) => ({
    ...p,
    outsideVisits: 0,
    memberVisits: 0,
    signupsJoined: 0,
    signupsActivated: 0,
    royaltyKpEarned: 0
  }));
  const html = render({
    initialTab: 'promoters',
    report: report({ promotedByOthers: quiet, promoterDailySeries: days(14, () => 0) })
  });
  assert.match(html, /Promoter Visitors/);
  assert.doesNotMatch(html, /Top driver/);
  assert.doesNotMatch(html, /data-focused/);
  assert.match(html, /No outside visits in the last 14 days\./);
});

test('older API response without promoterSummary renders zeros, never NaN', () => {
  const legacyRows = [{ promoterUserId: 11, username: 'Mina', buildId: 7, appTitle: 'Math Lab' }];
  const html = render({
    initialTab: 'promoters',
    report: report({
      promotedByOthers: legacyRows,
      promoterSummary: undefined,
      promoterDailySeries: undefined
    })
  });
  assert.doesNotMatch(html, /NaN/);
  assert.match(html, /Promoter Visitors[\s\S]*?>0<[\s\S]*?1 active promoter · 0 member clicks/);
  assert.match(html, /\+0 KP/);
  assert.match(html, /0% · avg 0s/);
  assert.match(html, />Promoters<\/span><span class="tab-count">1</);
  assert.match(html, /href="\/app\/7"[^>]*>Open App →</);
  // single app → no filter pills
  assert.doesNotMatch(html, /All apps/);
});

test('focused promoter missing → calm notice with Open App', () => {
  const html = render({
    promoterFocus: { promoterUserId: 99, buildId: 42, token: 'k2' }
  });
  assert.match(html, /data-testid="promoter-focus-missing"/);
  assert.match(html, /This promotion isn&#x27;t in your list right now/);
  assert.match(html, /data-testid="promoter-focus-missing"[\s\S]*?href="\/app\/42"[^>]*>Open App →</);
  assert.doesNotMatch(html, /data-focused="true"/);

  const noBuild = render({
    report: report({ promotedByOthers: [], promoterSummary: undefined }),
    promoterFocus: { promoterUserId: 99, buildId: null, token: 'k3' }
  });
  assert.match(noBuild, /role="tablist"/, 'a focus alone shows the tabs');
  assert.match(noBuild, /promoter-focus-missing/);
  assert.doesNotMatch(noBuild, /promoter-focus-missing[\s\S]*Open App →/);
  assert.doesNotMatch(noBuild, /No members are promoting your apps yet/);
});

test('focus on an app only highlights that app’s cards', () => {
  const html = render({ promoterFocus: { promoterUserId: null, buildId: 8, token: 'k4' } });
  assert.equal((html.match(/data-focused="true"/g) || []).length, 1);
});

test('?panel=promoters without promoterId/buildId opens Promoters with no missing notice', () => {
  const html = render({
    report: report({ promotedByOthers: [], promoterSummary: undefined }),
    promoterFocus: { promoterUserId: null, buildId: null, token: 'k5' }
  });
  assert.match(html, /id="share-analytics-tab-promoters"[^>]*aria-selected="true"/);
  assert.doesNotMatch(html, /promoter-focus-missing/);
  assert.doesNotMatch(html, /promoter-focus-loading/);
  assert.match(html, /No members are promoting your apps yet/);
});

test('a missing target waits for the fresh read, then shows the notice', () => {
  const pending = render({
    promoterFocus: { promoterUserId: 99, buildId: 42, token: 'k6' },
    loadingFocusedReport: true
  });
  assert.doesNotMatch(pending, /promoter-focus-missing/);
  assert.match(pending, /data-testid="promoter-focus-loading"/);
  const settled = render({
    promoterFocus: { promoterUserId: 99, buildId: 42, token: 'k6' },
    loadingFocusedReport: false
  });
  assert.match(settled, /promoter-focus-missing/);
  assert.doesNotMatch(settled, /promoter-focus-loading/);
});

test('activations or royalties alone are activity: no "Just started", Top driver earned', () => {
  const html = render({
    initialTab: 'promoters',
    report: report({
      promotedByOthers: [
        {
          promoterUserId: 21,
          username: 'Ara',
          buildId: 7,
          appTitle: 'Math Lab',
          hasActiveLink: true,
          outsideVisits: 0,
          memberVisits: 0,
          signupsJoined: 0,
          signupsActivated: 1,
          royaltyKpEarned: 50
        }
      ]
    })
  });
  assert.doesNotMatch(html, /Just started/);
  assert.match(html, /\+50 KP/);
  assert.match(html, /Top driver/);
});

test('chart labels and bars meet contrast', () => {
  const source = read('src/containers/Home/Store/KarmaStatus/ShareAnalyticsView.tsx');
  assert.match(source, /const axisCls = css`[\s\S]*?color: #475569;/);
  assert.match(source, /\.swatch\.visits \{\s*background: #4f8ff7;/);
  assert.match(source, /\.bar\.visits \{\s*background: #4f8ff7;/);
  assert.match(source, /\.bar\.engaged \{\s*background: #1d4ed8;/);
  assert.match(source, /\.swatch\.engaged \{\s*margin-left: 0\.6rem;\s*background: #1d4ed8;/);
});

// ---------------------------------------------------------------------------
// Start-date (firstLinkAt fallback), 48h truthful copy, and traffic sources

test('getPromoterStartedAt prefers firstLinkAt and falls back to latestLinkAt', () => {
  const first = NOW_SEC - 12 * 86400;
  const latest = NOW_SEC - 2 * 86400;
  assert.equal(getPromoterStartedAt({ firstLinkAt: first, latestLinkAt: latest }), first);
  assert.equal(getPromoterStartedAt({ latestLinkAt: latest }), latest);
  assert.equal(getPromoterStartedAt({ firstLinkAt: 0, latestLinkAt: latest }), latest);
  assert.equal(getPromoterStartedAt({ firstLinkAt: undefined, latestLinkAt: undefined }), null);
  assert.equal(getPromoterStartedAt({ firstLinkAt: -5, latestLinkAt: NaN }), null);
});

test('formatPromoterStartDate and formatPromoterStartTitle format same-year and cross-year dates', () => {
  const sameYearTs = Math.floor(Date.UTC(2026, 11, 12, 15, 30, 0) / 1000);
  const prevYearTs = Math.floor(Date.UTC(2025, 11, 28, 9, 5, 0) / 1000);
  assert.equal(
    formatPromoterStartDate(sameYearTs, { nowMs: NOW_MS, timeZone: 'UTC' }),
    'Started Dec 12'
  );
  assert.equal(
    formatPromoterStartDate(prevYearTs, { nowMs: NOW_MS, timeZone: 'UTC' }),
    'Started Dec 28, 2025'
  );
  assert.equal(
    formatPromoterStartTitle(sameYearTs, { timeZone: 'UTC' }),
    'Started Dec 12, 2026, 3:30 PM'
  );
  assert.equal(formatPromoterStartDate(null, { nowMs: NOW_MS }), null);
  assert.equal(formatPromoterStartTitle(0), undefined);
});

test('zero-visit copy gates "Just started" strictly on 48h recency', () => {
  // Within 48h (inclusive) -> Just started
  assert.equal(isPromoterJustStarted(NOW_SEC - 10, NOW_MS), true);
  assert.equal(isPromoterJustStarted(NOW_SEC - PROMOTER_JUST_STARTED_WINDOW_SEC, NOW_MS), true);
  assert.equal(
    getPromoterZeroActivityNote({ firstLinkAt: NOW_SEC - 47 * 3600 }, NOW_MS),
    PROMOTER_JUST_STARTED_NOTE
  );
  // Older than 48h -> No outside visits yet (even if latestLinkAt is recent!)
  assert.equal(
    isPromoterJustStarted(NOW_SEC - PROMOTER_JUST_STARTED_WINDOW_SEC - 1, NOW_MS),
    false
  );
  assert.equal(
    getPromoterZeroActivityNote(
      { firstLinkAt: NOW_SEC - 14 * 86400, latestLinkAt: NOW_SEC - 3600 },
      NOW_MS
    ),
    PROMOTER_NO_VISITS_YET_NOTE
  );
  // Fallback to latestLinkAt when firstLinkAt is absent
  assert.equal(
    getPromoterZeroActivityNote({ latestLinkAt: NOW_SEC - 2 * 3600 }, NOW_MS),
    PROMOTER_JUST_STARTED_NOTE
  );
  assert.equal(
    getPromoterZeroActivityNote({ latestLinkAt: NOW_SEC - 5 * 86400 }, NOW_MS),
    PROMOTER_NO_VISITS_YET_NOTE
  );
  // Missing timestamps never fabricate "Just started"
  assert.equal(isPromoterJustStarted(null, NOW_MS), false);
  assert.equal(getPromoterZeroActivityNote({}, NOW_MS), PROMOTER_NO_VISITS_YET_NOTE);
});

test('PromoterCard renders start date, truthful 48h copy, and traffic source chips cleanly', () => {
  const firstOlder = Math.floor(Date.UTC(2026, 11, 3, 12, 0, 0) / 1000);
  const recentStart = NOW_SEC - 12 * 3600;
  const fallbackStart = Math.floor(Date.UTC(2026, 11, 10, 12, 0, 0) / 1000);
  const html = render({
    initialTab: 'promoters',
    report: report({
      promotedByOthers: [
        {
          promoterUserId: 31,
          username: 'ActivePromoter',
          buildId: 7,
          appTitle: 'Math Lab',
          hasActiveLink: true,
          firstLinkAt: firstOlder,
          latestLinkAt: recentStart,
          outsideVisits: 9,
          engagedOutsideVisits: 7,
          engagedRate: 0.78,
          avgDwellSec: 80,
          memberVisits: 1,
          signupsJoined: 1,
          signupsActivated: 1,
          royaltyKpEarned: 15,
          trafficSources: [
            { key: 'kakaotalk', label: 'KakaoTalk', visits: 4 },
            { key: 'naver', label: 'Naver', visits: 2 },
            { key: 'google', label: 'Google', visits: 1 },
            { key: 'facebook', label: 'Facebook', visits: 1 },
            { key: 'direct', label: 'Direct', visits: 1 }
          ]
        },
        {
          promoterUserId: 32,
          username: 'FreshZero',
          buildId: 7,
          appTitle: 'Math Lab',
          hasActiveLink: true,
          firstLinkAt: recentStart,
          outsideVisits: 0
        },
        {
          promoterUserId: 33,
          username: 'OlderZero',
          buildId: 7,
          appTitle: 'Math Lab',
          hasActiveLink: true,
          latestLinkAt: fallbackStart,
          outsideVisits: 0,
          trafficSources: []
        },
        {
          promoterUserId: 34,
          username: 'LegacyZero',
          buildId: 7,
          appTitle: 'Math Lab',
          hasActiveLink: true
        }
      ]
    })
  });

  const cards = html.split('data-testid="promoter-card"').slice(1);
  assert.equal(cards.length, 4);

  // Card 1: prefers firstLinkAt over latestLinkAt, renders exact title + traffic source chips
  assert.match(cards[0], /data-testid="promoter-started"/);
  assert.match(cards[0], /dateTime="2026-12-03T12:00:00\.000Z"/);
  assert.match(cards[0], /title="Started Dec /);
  assert.match(cards[0], /data-testid="promoter-traffic-sources"/);
  assert.match(cards[0], /Where visits came from/);
  assert.match(cards[0], /KakaoTalk[\s\S]*?>4</);
  assert.match(cards[0], /Naver[\s\S]*?>2</);
  assert.match(cards[0], /Google[\s\S]*?>1</);
  assert.match(cards[0], /Facebook[\s\S]*?>1</);
  assert.match(cards[0], /Direct[\s\S]*?>1</);
  assert.doesNotMatch(cards[0], /pc-note/);

  // Card 2: <48h zero-visit card shows "Just started" and omits empty source row
  assert.match(cards[1], /data-testid="promoter-started"/);
  assert.match(cards[1], /Just started — visits will appear here as friends try your app\./);
  assert.doesNotMatch(cards[1], /promoter-traffic-sources/);

  // Card 3: >48h fallback to latestLinkAt shows "No outside visits yet", never "Just started"
  assert.match(cards[2], /dateTime="2026-12-10T12:00:00\.000Z"/);
  assert.match(cards[2], /No outside visits yet — visits will appear here as friends try your app\./);
  assert.doesNotMatch(cards[2], /Just started/);
  assert.doesNotMatch(cards[2], /promoter-traffic-sources/);

  // Card 4: legacy row with no timestamps omits <time> and still shows truthful copy
  assert.doesNotMatch(cards[3], /promoter-started/);
  assert.match(cards[3], /No outside visits yet — visits will appear here as friends try your app\./);
  assert.doesNotMatch(cards[3], /Just started/);
  assert.doesNotMatch(cards[3], /promoter-traffic-sources/);
});

test('readTrafficSources sanitizes empty/zero entries and CampaignLinkRow renders chips only when present', () => {
  assert.deepEqual(readTrafficSources(undefined), []);
  assert.deepEqual(readTrafficSources([]), []);
  assert.deepEqual(
    readTrafficSources([
      { key: 'kakaotalk', label: 'KakaoTalk', visits: 4 },
      { key: 'empty', label: '   ', visits: 5 },
      { key: 'zero', label: 'Naver', visits: 0 },
      { key: 'neg', label: 'Direct', visits: -2 }
    ]),
    [{ key: 'kakaotalk', label: 'KakaoTalk', visits: 4 }]
  );

  const html = render({
    initialTab: 'campaigns',
    report: report({
      links: [
        {
          id: 1,
          code: 'abc',
          buildId: 7,
          appTitle: 'Math Lab',
          appThumbUrl: null,
          isOwnApp: true,
          label: 'Class chat',
          url: 'https://math.twinkle.ac/?r=abc',
          host: 'math.twinkle.ac',
          isCustomDomain: false,
          showCustomDomainTip: false,
          isArchived: false,
          clicks: 5,
          outsideVisits: 5,
          engagedOutsideVisits: 3,
          avgDwellSec: 40,
          memberVisits: 0,
          signupsJoined: 0,
          signupsActivated: 0,
          kpEarned: 5,
          createdAt: NOW_SEC - 86400,
          trafficSources: [
            { key: 'kakaotalk', label: 'KakaoTalk', visits: 3 },
            { key: 'direct', label: 'Direct', visits: 2 }
          ]
        }
      ]
    })
  });
  assert.match(html, /data-testid="link-traffic-sources"/);
  assert.match(html, /KakaoTalk[\s\S]*?>3</);
  assert.match(html, /Direct[\s\S]*?>2</);
});
