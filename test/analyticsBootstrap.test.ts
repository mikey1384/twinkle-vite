import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildSync } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { injectAnalyticsRoutes } from '../scripts/analyticsBootstrap.mjs';

const indexHtml = readFileSync(
  new URL('../index.html', import.meta.url),
  'utf8'
);
const analyticsScriptMatch = indexHtml.match(
  /<!-- Google tag \(gtag\.js\) -->\s*<script>([\s\S]*?)<\/script>/
);

assert.ok(analyticsScriptMatch, 'analytics bootstrap script is present');
const analyticsScript = injectAnalyticsRoutes(analyticsScriptMatch[1]);

function runAnalyticsBootstrap({
  cachedUserId = 0,
  embedded = false,
  hostname = 'www.twin-kle.com',
  parentOrigin = 'https://www.twin-kle.com',
  pathname = '/',
  search = '',
  referrer = '',
  navigatorObject = { webdriver: false, userAgent: 'Mozilla/5.0 Chrome/140' },
  optedOut = false
}: {
  cachedUserId?: number;
  embedded?: boolean;
  hostname?: string;
  parentOrigin?: string;
  pathname?: string;
  search?: string;
  referrer?: string;
  navigatorObject?: { webdriver?: boolean; userAgent?: string };
  optedOut?: boolean;
} = {}) {
  const appendedScripts: Array<Record<string, unknown>> = [];
  const dataLayer: unknown[] = [];
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const intervals: Array<{ run: () => void; cleared: boolean }> = [];
  const documentObject: Record<string, any> = {
    referrer,
    visibilityState: 'visible',
    createElement() {
      return {};
    },
    head: {
      appendChild(script: Record<string, unknown>) {
        appendedScripts.push(script);
      }
    }
  };
  const windowObject: Record<string, any> = {
    dataLayer,
    addEventListener(type: string, listener: (event: unknown) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: unknown) => void) {
      listeners.get(type)?.delete(listener);
    },
    localStorage: {
      getItem(key: string) {
        if (key === 'twinkle-analytics-opt-out') return optedOut ? '1' : null;
        return key === 'userId' && cachedUserId ? String(cachedUserId) : null;
      }
    },
    location: {
      hostname,
      href: `https://${hostname}${pathname}${search}`,
      origin: `https://${hostname}`,
      pathname,
      search
    }
  };
  windowObject.self = windowObject;
  windowObject.top = embedded ? {} : windowObject;
  windowObject.parent = embedded
    ? { location: { origin: parentOrigin } }
    : windowObject;

  // The VM has a separate global object. In a browser the bootstrap's
  // top-level gtag function is also exposed on window.
  vm.runInNewContext(analyticsScript + '\nwindow.gtag = gtag;', {
    URL,
    URLSearchParams,
    dataLayer,
    navigator: navigatorObject,
    document: documentObject,
    window: windowObject,
    setInterval(run: () => void) {
      const interval = { run, cleared: false };
      intervals.push(interval);
      return interval;
    },
    clearInterval(interval: { cleared: boolean }) {
      if (interval) interval.cleared = true;
    }
  });

  function dispatch(type: string, isTrusted = true) {
    for (const listener of [...(listeners.get(type) || [])]) {
      listener({ type, isTrusted });
    }
  }
  function passSeconds(seconds: number) {
    for (let i = 0; i < seconds; i++) {
      for (const interval of intervals) if (!interval.cleared) interval.run();
    }
  }

  return {
    analyticsEnabled: windowObject.twinkleAnalyticsEnabled,
    analyticsIdentityReady: windowObject.twinkleAnalyticsIdentityReady,
    appendedScripts,
    dataLayer,
    configureAnalytics: windowObject.twinkleConfigureAnalytics,
    windowObject,
    documentObject,
    dispatch,
    passSeconds,
    configCount: () =>
      dataLayer.filter((entry: any) => entry && entry[0] === 'config').length,
    actLikePerson: () => dispatch('pointerdown'),
    analyticsUrl: windowObject.twinkleAnalyticsUrl as (input: string) => string
  };
}

test('loads GA only on Twinkle public production websites', () => {
  const production = runAnalyticsBootstrap();
  const productionAlias = runAnalyticsBootstrap({
    hostname: 'www.twinkle.network'
  });
  const lumineProductionAlias = runAnalyticsBootstrap({
    hostname: 'www.lumine.network'
  });
  const preview = runAnalyticsBootstrap({
    hostname: 'twinkle-git-fix.vercel.app'
  });
  const capture = runAnalyticsBootstrap({ pathname: '/app-capture/884' });

  assert.equal(production.analyticsEnabled, true);
  assert.equal(production.analyticsIdentityReady, true);
  // gtag.js waits for a person; only the linker setting is queued.
  assert.equal(production.appendedScripts.length, 0);
  assert.equal(production.dataLayer.length, 1);
  production.actLikePerson();
  assert.equal(production.appendedScripts.length, 1);
  assert.equal(production.dataLayer.length, 3);
  assert.equal(productionAlias.analyticsEnabled, true);
  productionAlias.actLikePerson();
  assert.equal(productionAlias.appendedScripts.length, 1);
  assert.equal(lumineProductionAlias.analyticsEnabled, true);
  lumineProductionAlias.actLikePerson();
  assert.equal(lumineProductionAlias.appendedScripts.length, 1);
  assert.equal(preview.analyticsEnabled, false);
  assert.equal(preview.appendedScripts.length, 0);
  assert.equal(capture.analyticsEnabled, false);
  assert.equal(capture.appendedScripts.length, 0);
});

test('delays GA configuration until a cached user identity is resolved', () => {
  const pendingIdentity = runAnalyticsBootstrap({ cachedUserId: 42 });

  assert.equal(pendingIdentity.analyticsEnabled, true);
  assert.equal(pendingIdentity.analyticsIdentityReady, false);
  assert.equal(pendingIdentity.dataLayer.length, 1);

  pendingIdentity.actLikePerson();
  assert.equal(pendingIdentity.configCount(), 0);
  assert.equal(pendingIdentity.appendedScripts.length, 0);

  pendingIdentity.windowObject.twinkleAnalyticsIdentityReady = true;
  pendingIdentity.configureAnalytics();
  pendingIdentity.configureAnalytics();

  assert.equal(pendingIdentity.dataLayer.length, 3);
  assert.equal(pendingIdentity.appendedScripts.length, 1);
});

test('nothing reaches GA until the visitor acts like a person', () => {
  // A bot that loads the page and leaves within seconds sends nothing.
  const bot = runAnalyticsBootstrap();
  bot.passSeconds(9);
  bot.configureAnalytics();
  assert.equal(bot.configCount(), 0);

  for (const type of [
    'pointerdown',
    'mousedown',
    'click',
    'touchstart',
    'keydown',
    'wheel'
  ]) {
    const person = runAnalyticsBootstrap();
    person.dispatch(type);
    assert.equal(person.configCount(), 1, type);
    person.dispatch(type);
    person.passSeconds(20);
    assert.equal(person.configCount(), 1, `${type} configures once`);
  }

  // Scrolling by itself (the app scrolls chat) and script-made events are
  // not a person.
  const scripted = runAnalyticsBootstrap();
  scripted.dispatch('scroll');
  scripted.dispatch('pointerdown', false);
  assert.equal(scripted.configCount(), 0);

  // Time in view alone never counts: patient headless crawlers sit idle.
  const idle = runAnalyticsBootstrap();
  idle.passSeconds(60);
  assert.equal(idle.configCount(), 0);
  assert.equal(idle.appendedScripts.length, 0);
});

test('a cached userId alone is not a person until the server confirms it', () => {
  // Recovery fails: the app calls clearAnalyticsUser, which resolves the
  // identity as anonymous without ever marking the member verified.
  const stale = runAnalyticsBootstrap({ cachedUserId: 42 });
  stale.windowObject.twinkleAnalyticsIdentityReady = true;
  stale.configureAnalytics();
  stale.passSeconds(60);
  assert.equal(stale.configCount(), 0);
  assert.equal(stale.appendedScripts.length, 0);
  assert.equal(stale.windowObject.twinkleAnalyticsConfigured, false);

  // Recovery succeeds: setAnalyticsUser marks the member verified.
  const member = runAnalyticsBootstrap({ cachedUserId: 42 });
  member.windowObject.twinkleAnalyticsMemberVerified = true;
  member.windowObject.twinkleAnalyticsIdentityReady = true;
  member.configureAnalytics();
  assert.equal(member.configCount(), 1);
  assert.equal(member.appendedScripts.length, 1);
});

test('the app host can report a person playing inside an app frame', () => {
  const player = runAnalyticsBootstrap({ pathname: '/app/884' });
  player.passSeconds(60);
  assert.equal(player.configCount(), 0);
  player.windowObject.twinkleNoteHumanInteraction();
  assert.equal(player.configCount(), 1);
  assert.equal(player.appendedScripts.length, 1);

  const preview = runAnalyticsBootstrap({
    hostname: 'twinkle-git-fix.vercel.app'
  });
  preview.windowObject.twinkleNoteHumanInteraction();
  assert.equal(preview.appendedScripts.length, 0);
});

test('the app sends its waiting commands once GA is configured', () => {
  const run = runAnalyticsBootstrap();
  let flushed = 0;
  run.windowObject.twinkleOnAnalyticsConfigured = () => flushed++;
  assert.equal(run.windowObject.twinkleAnalyticsConfigured, false);
  run.actLikePerson();
  assert.equal(run.windowObject.twinkleAnalyticsConfigured, true);
  assert.equal(flushed, 1);
});

test('the Twinkle parent owns analytics for its embedded app frame', () => {
  const twinkleEmbed = runAnalyticsBootstrap({
    embedded: true,
    pathname: '/app/884',
    search: '?embedded=1'
  });
  const directVisit = runAnalyticsBootstrap({
    pathname: '/app/884',
    search: '?embedded=1'
  });
  const externalEmbed = runAnalyticsBootstrap({
    embedded: true,
    parentOrigin: 'https://example.com',
    pathname: '/app/884',
    search: '?embedded=1'
  });

  assert.equal(twinkleEmbed.analyticsEnabled, false);
  assert.equal(twinkleEmbed.appendedScripts.length, 0);
  assert.equal(directVisit.analyticsEnabled, true);
  assert.equal(externalEmbed.analyticsEnabled, true);
});

test('automated browsers and opted-out devices never load GA', () => {
  const webdriver = runAnalyticsBootstrap({
    navigatorObject: { webdriver: true, userAgent: 'Mozilla/5.0 Chrome/140' }
  });
  const oldHeadless = runAnalyticsBootstrap({
    navigatorObject: { userAgent: 'Mozilla/5.0 HeadlessChrome/120' }
  });
  const optedOut = runAnalyticsBootstrap({ optedOut: true });

  for (const run of [webdriver, oldHeadless, optedOut]) {
    assert.equal(run.analyticsEnabled, false);
    assert.equal(run.appendedScripts.length, 0);
  }
});

test('URLs sent to GA never carry secrets from links', () => {
  const { analyticsUrl } = runAnalyticsBootstrap();
  const origin = 'https://www.twin-kle.com';

  for (const [input, expected] of [
    ['/bridge/c/A234567890abcdefghijKLMNOPQRSTUV', '/bridge/checkin'],
    ['/subjects/37021?invite=xyz', '/subjects/detail'],
    ['/users/private-profile', '/users/profile'],
    ['/app/123/song-title', '/app/play'],
    ['/unknown/other-secret?q=search-text', '/other'],
    ['/cli?code=ABCD-1234', '/other'],
    ['/ai-cards?owner=private-name&utm_source=kakao#top', '/explore/ai-cards']
  ]) assert.equal(analyticsUrl(input), origin + expected);
  assert.equal(analyticsUrl('https://family.example/private'), '');
  assert.equal(runAnalyticsBootstrap({pathname:'/verify/email/private'}).analyticsEnabled, false);
});

test('the first gtag config already uses the cleaned address and referrer', () => {
  const run = runAnalyticsBootstrap({
    pathname: '/users/private',
    referrer: 'https://mail.example.com/inbox/123'
  });
  run.actLikePerson();
  const config = run.dataLayer.find(
    (entry: any) => entry && entry[0] === 'config'
  ) as any;
  assert.ok(config, 'config was sent');
  assert.equal(config[2].page_location, 'https://www.twin-kle.com/users/profile');
  assert.equal(config[2].page_referrer, '');
});

test('Issue 01 email arms survive the guest gate and an untagged page turn', () => {
  // Run the production analytics dispatch against the bootstrap's fake tag.
  // No browser, external request, member account or persistent storage.
  const code = buildSync({
    entryPoints: [
      fileURLToPath(new URL('../src/helpers/analytics.ts', import.meta.url))
    ],
    define: { 'import.meta.env.PROD': 'true' },
    bundle: true,
    write: false,
    format: 'iife',
    globalName: 'tracker'
  }).outputFiles[0].text;
  for (const [arm, korean] of [
    ['tw01_active_a', false],
    ['tw01_active_b', false],
    ['tw01_active_a', true],
    ['tw01_active_b', true],
    ['tw01_active_c', false]
  ] as const) {
    const run = runAnalyticsBootstrap({
      pathname: '/magazine/1',
      search:
        (korean ? '?lang=ko&' : '?') +
        'utm_source=newsletter&utm_medium=email&utm_campaign=' +
        arm +
        '&utm_content=private-marker'
    });
    const win = run.windowObject;
    const store = new Map<string, string>();
    win.sessionStorage = {
      getItem: (key: string) => store.get(key),
      setItem: (key: string, value: string) => store.set(key, value)
    };
    const tracker = vm.runInNewContext(code + '\ntracker', {
      window: win,
      document: run.documentObject,
      URL,
      URLSearchParams
    });
    const events = () =>
      run.dataLayer.filter((e: any) => e[0] === 'event') as any[];
    tracker.trackPageView({ path: '/magazine/1' });
    tracker.trackEvent('magazine_read', { issue_number: 1 });
    tracker.clearAnalyticsUser();
    win.location.href = win.location.origin + '/magazine/1?page=2';
    assert.equal(events().length, 0);
    run.actLikePerson();
    tracker.trackEvent('magazine_page', { issue_number: 1, page_number: 2 });
    tracker.trackEvent('magazine_interior', { issue_number: 1 });
    const rows = events();
    assert.deepEqual(
      rows.map((row) => row[1]),
      ['page_view', 'magazine_read', 'magazine_page', 'magazine_interior']
    );
    for (const [, , payload] of rows) {
      assert.equal(payload.campaign_source, 'newsletter');
      assert.equal(payload.campaign_medium, 'email');
      assert.equal(
        payload.campaign_name,
        arm === 'tw01_active_c' ? undefined : arm
      );
      assert.equal(payload.lang, korean ? 'ko' : undefined);
      assert.equal(payload.content_group, 'magazine');
      assert.equal(payload.user_id, undefined);
    }
    assert.equal(rows[2][2].issue_number, 1);
    assert.equal(rows[2][2].page_number, 2);
    assert.equal(rows[3][2].issue_number, 1);
    assert.equal(rows[3][2].page_number, undefined);
    assert.ok(!JSON.stringify(rows).includes('private-marker'));
    assert.ok(![...store.values()].join('').includes('private-marker'));
  }
});
