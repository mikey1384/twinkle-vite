import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildSync } from 'esbuild';
import { getBasePageTitle } from '../src/helpers/pageTitles';

test('page titles use readable names for routes and content details', () => {
  const cases = [
    ['/', 'Twinkle'],
    ['/daily-reflection', 'Daily Reflection | Twinkle'],
    ['/daily-reflections/12445', 'Daily Reflection | Twinkle'],
    ['/bridge-builder/stories/9', 'Bridge Builder | Twinkle'],
    ['/bridge-builder/grown-up?token=secret&lang=ko', 'Bridge Builder | Twinkle'],
    ['/bridge-steps/123', 'Bridge Step | Twinkle'],
    ['/achievements/bridge-builder/crew/9', 'Bridge Builder | Twinkle'],
    ['/achievements/bridge-builder/emails', 'Bridge Builder | Twinkle'],
    ['/bridge/c/secret-checkin-token', 'Bridge Builder Check-in | Twinkle'],
    ['/join/secret-class-token', 'Class Codes | Twinkle'],
    ['/my-classes', 'Class Codes | Twinkle'],
    ['/teachers/classes', 'Class Codes | Twinkle'],
    ['/cli?code=ABCD-1234', 'Connect Lumine | Twinkle'],
    ['/reset/password/secret', 'Reset Password | Twinkle'],
    ['/verify/email/secret', 'Email Verification | Twinkle'],
    ['/signup/guardian?token=secret', 'Guardian Consent | Twinkle'],
    ['/ai-cards', 'Explore AI Cards | Twinkle'],
    ['/ai-cards/123', 'AI Card | Twinkle'],
    ['/ai-card-summons/123', 'AI Card Summon | Twinkle'],
    ['/ai-stories/123', 'AI Story | Twinkle'],
    ['/mission-passes/123', 'Mission Pass | Twinkle'],
    ['/achievement-unlocks/123', 'Achievement | Twinkle'],
    ['/daily-rewards/123', 'Daily Goal | Twinkle'],
    ['/shared-prompts/123', 'Shared Prompt | Twinkle'],
    ['/build/123/2', 'Build | Twinkle'],
    ['/app/123/game', 'Build App | Twinkle'],
    ['/chat/123/topic/456', 'Chat | Twinkle'],
    ['/management/ai-costs', 'Management | Twinkle'],
    ['/users/member-name', 'Users | Twinkle']
  ];
  for (const [path, expected] of cases) {
    assert.equal(getBasePageTitle(path), expected, path);
  }
});

test('trailing slashes, casing and query strings do not split a page title', () => {
  for (const path of ['/daily-reflection', '/ai-cards', '/videos', '/missions']) {
    const expected = getBasePageTitle(path);
    assert.equal(getBasePageTitle(`${path}/`), expected);
    assert.equal(getBasePageTitle(path.toUpperCase()), expected);
    assert.equal(getBasePageTitle(`${path}?q=example#section`), expected);
  }
  assert.equal(getBasePageTitle('/videos/123/'), 'Video | Twinkle');
  assert.equal(getBasePageTitle('/achievements/bridge-builderish'), 'Achievements | Twinkle');
});

test('unknown paths and legacy username redirects never become report titles', () => {
  for (const path of [
    '/member-name',
    '/another_member_name/profile',
    '/unmapped-internal-route',
    '/constructor',
    '/toString',
    '/__proto__'
  ]) {
    assert.equal(getBasePageTitle(path), 'Twinkle', path);
  }
});

test('every registered app route has a named title before async data loads', () => {
  const app = readFileSync(
    new URL('../src/containers/App/index.tsx', import.meta.url),
    'utf8'
  );
  const paths = [...app.matchAll(/<Route\b[^>]*\bpath="([^"]+)"/g)]
    .map((match) => match[1])
    .filter((path) => path.startsWith('/') && path !== '/' && !path.startsWith('/:'));
  assert.ok(paths.length > 40, 'audit covers the registered outer app routes');
  for (const path of paths) {
    assert.notEqual(getBasePageTitle(path), 'Twinkle', `Add a readable title for ${path}`);
  }
});

// Exercise the real analytics sender with a local gtag recorder. No request
// leaves the test, and content/notification tab titles cannot affect the hit.
const analyticsBundle = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/helpers/analytics.ts', import.meta.url))],
  tsconfig: fileURLToPath(new URL('../tsconfig.json', import.meta.url)),
  bundle: true,
  write: false,
  format: 'iife',
  globalName: 'analytics',
  define: { 'import.meta.env.PROD': 'true' }
}).outputFiles[0].text;

function createAnalyticsRecorder(
  hostname = 'www.twin-kle.com',
  {
    configured = true,
    initialNow = 1_700_000_000_000,
    visibilityState = 'visible'
  }: {
    configured?: boolean;
    initialNow?: number;
    visibilityState?: string;
  } = {}
) {
  const calls: any[][] = [];
  const origin = `https://${hostname}`;
  const store = new Map<string, string>();
  const winListeners = new Map<string, Set<(event: any) => void>>();
  let now = initialNow;
  class FakeDate extends Date {
    static override now() {
      return now;
    }
  }
  const docObject: Record<string, any> = {
    referrer: '',
    title: 'Unrelated content title | Twinkle *',
    visibilityState,
    addEventListener() {},
    removeEventListener() {}
  };
  const winObject: Record<string, any> = {
    location: { hostname, origin },
    sessionStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
      removeItem: (key: string) => {
        store.delete(key);
      }
    },
    addEventListener(type: string, listener: (event: any) => void) {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: any) => void) {
      winListeners.get(type)?.delete(listener);
    },
    twinkleAnalyticsEnabled: true,
    twinkleAnalyticsIdentityReady: true,
    twinkleAnalyticsConfigured: configured,
    twinkleConfigureAnalytics() {},
    twinkleAnalyticsUrl: (input: string) => `${origin}${new URL(input, origin).pathname}`,
    // A copy that keeps undefined fields: gtag treats them unlike null.
    gtag: (...args: any[]) => calls.push(structuredClone(args))
  };
  const context = vm.createContext({
    URL,
    URLSearchParams,
    Date: FakeDate,
    document: docObject,
    window: winObject
  });
  vm.runInContext(analyticsBundle, context);
  return {
    calls,
    analytics: context.analytics,
    window: context.window,
    document: docObject,
    store,
    advanceMs(ms: number) {
      now += ms;
    },
    triggerTrustedInteraction(type = 'pointerdown') {
      for (const listener of [...(winListeners.get(type) || [])]) {
        listener({ type, isTrusted: true });
      }
    }
  };
}

test('page views and subsequent events share the readable title', () => {
  const { calls, analytics } = createAnalyticsRecorder();
  analytics.trackPageView({ path: '/daily-reflection?source=home' });
  analytics.trackEvent('daily_reflection_submit');
  analytics.trackPageView({ path: '/bridge-steps/123', referrerPath: '/daily-reflection' });

  assert.equal(calls[0][0], 'config');
  assert.equal(calls[0][2].page_title, 'Daily Reflection | Twinkle');
  assert.equal(calls[1][1], 'page_view');
  assert.equal(calls[1][2].page_title, calls[0][2].page_title);
  assert.equal(calls[1][2].page_path, '/daily-reflection');
  assert.equal(calls[2][1], 'daily_reflection_submit');
  assert.equal(calls[3][2].page_title, 'Bridge Step | Twinkle');
  assert.equal(calls[4][2].page_title, calls[3][2].page_title);
  assert.equal(calls[4][2].page_referrer, 'https://www.twin-kle.com/daily-reflection');
  assert.equal(calls.filter((call) => call[1] === 'page_view').length, 2);
});

test('Lumine titles keep their host branding and capture pages remain excluded', () => {
  const { calls, analytics } = createAnalyticsRecorder('www.lumine.network');
  analytics.trackPageView({ path: '/daily-reflection' });
  assert.equal(calls[0][2].page_title, 'Daily Reflection | Lumine');
  assert.equal(calls[1][2].page_title, 'Daily Reflection | Lumine');
  analytics.trackPageView({ path: '/app-capture/123' });
  assert.equal(calls.length, 2);
});

test('page views wait until GA is configured for a person, then go in order', () => {
  const { calls, analytics, window } = createAnalyticsRecorder(
    'www.twin-kle.com',
    { configured: false }
  );
  analytics.trackPageView({ path: '/daily-reflection' });
  analytics.trackEvent('daily_reflection_submit');
  assert.equal(calls.length, 0);

  window.twinkleOnAnalyticsConfigured();
  assert.deepEqual(
    calls.map((call) => call[1] === 'page_view' || call[1] === 'daily_reflection_submit' ? call[1] : call[0]),
    ['config', 'page_view', 'daily_reflection_submit']
  );

  analytics.trackEvent('wordle_complete');
  assert.equal(calls.length, 4);
});

test('queued custom events use safe context from observation even before the router effect', () => {
  const { calls, analytics, window } = createAnalyticsRecorder(undefined, {configured:false});
  const origin = window.location.origin;
  window.location.href = origin + '/users/private-handle';
  analytics.trackPageView({path:window.location.href});
  analytics.trackEvent('build_view', {build_id:4, build_title:'private-title',owner_username:'private-handle'});
  window.location.href = origin + '/bridge/c/A234567890abcdefghijKLMNOPQRSTUV?q=private-term';
  analytics.trackEvent('search', {search_term:'private-term', search_filter:'videos'});
  analytics.trackPageView({path:window.location.href,referrerPath:'/users/private-handle'});
  analytics.trackEvent('vocab_word_collect', {word:'private-word',is_new_word:true});
  analytics.trackEvent('video_play', {video_title:'private-title'});
  window.location.href = origin + '/auth/handoff?code=secret';
  analytics.trackEvent('login');
  window.twinkleOnAnalyticsConfigured();
  assert.doesNotMatch(JSON.stringify(calls), /private-|A23456|secret/);
  assert.equal(calls.some(c => c[1] === 'login'), false);
  for (const [name,path,ref] of [
    ['build_view','/users/profile',''], ['search','/bridge/checkin',origin+'/users/profile'],
    ['vocab_word_collect','/bridge/checkin',origin+'/users/profile']
  ]) {
    const [, , hit] = calls.find(c => c[1] === name)!;
    assert.deepEqual([hit.page_path,hit.page_location,hit.page_referrer],[path,origin+path,ref]);
  }
});

test('session resolved on a quiet route is available when the browser resumes measurement', () => {
  const { calls, analytics, window } = createAnalyticsRecorder();
  window.twinkleAnalyticsEnabled = false;
  window.twinkleStartAnalytics = () => { window.twinkleAnalyticsEnabled = true; };
  analytics.setAnalyticsUser({ id: 27 });
  assert.equal(calls.length, 0);
  analytics.trackPageView({ path: '/showcase' });
  assert.deepEqual(calls[0], ['set', { user_id: '27' }]);
  assert.equal(calls[calls.length - 1]?.[1], 'page_view');
});

test('social_walkup emits entry_surface without reserved attribution keys while preserving campaign and page context', () => {
  const { calls, analytics, window } = createAnalyticsRecorder();
  const store = new Map<string, string>();
  window.sessionStorage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    }
  };
  window.location.href =
    'https://www.twin-kle.com/?utm_source=newsletter&utm_medium=email&utm_campaign=lumine_launch';
  analytics.trackPageView({ path: window.location.href });
  analytics.trackEvent('social_walkup', {
    app_id: 99,
    intent: 'watch',
    outcome: 'watch',
    entry_surface: 'live_now',
    source: 'live_now',
    campaign_source: 'evil',
    page_location: 'https://spoofed.example/'
  });

  const walkup = calls.find((call) => call[1] === 'social_walkup');
  assert.ok(walkup, 'social_walkup was dispatched');
  assert.equal(walkup[2].entry_surface, 'live_now');
  assert.equal(walkup[2].source, undefined);
  assert.equal(walkup[2].campaign_source, 'newsletter');
  assert.equal(walkup[2].campaign_medium, 'email');
  assert.equal(walkup[2].campaign_name, 'lumine_launch');
  assert.equal(walkup[2].page_location, 'https://www.twin-kle.com/');
});

test('mount-time custom events wait for the initial landing page_view before flushing', () => {
  // Case 1: already configured before React finishes initial mount.
  const immediate = createAnalyticsRecorder('www.twin-kle.com', {
    configured: true
  });
  immediate.window.location.href = 'https://www.twin-kle.com/';
  immediate.analytics.trackEvent('live_now_shown', {
    apps: 2,
    people: 5,
    multiplayer_apps: 1
  });
  immediate.analytics.trackEvent('spotlight_shown', {
    surface: 'home_spotlight',
    board_size_band: '3_plus'
  });
  assert.equal(
    immediate.calls.length,
    0,
    'mount-time events wait until landing page_view is tracked'
  );
  immediate.analytics.trackPageView({ path: '/' });
  assert.deepEqual(
    immediate.calls.map((call) => (call[0] === 'event' ? call[1] : call[0])),
    ['config', 'page_view', 'live_now_shown', 'spotlight_shown']
  );

  // Case 2: pre-landing trackEvent must not register twinkleOnAnalyticsConfigured
  // before App tracks the initial landing page_view.
  const earlyConfig = createAnalyticsRecorder('www.twin-kle.com', {
    configured: false
  });
  earlyConfig.window.location.href = 'https://www.twin-kle.com/magazine/1';
  earlyConfig.analytics.trackEvent('magazine_read', { issue_number: 1 });
  assert.equal(
    earlyConfig.window.twinkleOnAnalyticsConfigured,
    undefined,
    'pre-landing custom event must not prematurely register twinkleOnAnalyticsConfigured'
  );
  assert.equal(
    earlyConfig.calls.length,
    0,
    'pre-landing custom event waits for landing page_view'
  );
  earlyConfig.window.twinkleAnalyticsConfigured = true;
  earlyConfig.analytics.trackPageView({ path: '/magazine/1' });
  assert.deepEqual(
    earlyConfig.calls.map((call) => (call[0] === 'event' ? call[1] : call[0])),
    ['config', 'page_view', 'magazine_read']
  );

  // Case 3: GA configures after both child event and landing page_view enqueue.
  const deferred = createAnalyticsRecorder('www.twin-kle.com', {
    configured: false
  });
  deferred.window.location.href = 'https://www.twin-kle.com/';
  deferred.analytics.trackEvent('live_now_shown', {
    apps: 1,
    people: 2,
    multiplayer_apps: 0
  });
  deferred.analytics.trackPageView({ path: '/' });
  assert.equal(deferred.calls.length, 0);
  deferred.window.twinkleOnAnalyticsConfigured();
  assert.deepEqual(
    deferred.calls.map((call) => (call[0] === 'event' ? call[1] : call[0])),
    ['config', 'page_view', 'live_now_shown']
  );
});

test('trackEvent emits a fresh canonical page_view without stale campaign after 28+ min idle rollover', () => {
  const rec = createAnalyticsRecorder();
  rec.document.referrer = 'https://search.naver.com/search.naver?query=twinkle';
  rec.window.location.href =
    'https://www.twin-kle.com/?utm_source=newsletter&utm_medium=email&utm_campaign=lumine_launch';
  rec.analytics.trackPageView({ path: rec.window.location.href });

  assert.equal(rec.calls.length, 2);
  assert.equal(rec.calls[1][1], 'page_view');
  assert.equal(
    rec.calls[1][2].page_location,
    'https://www.twin-kle.com/?utm_source=newsletter&utm_medium=email&utm_campaign=lumine_launch'
  );
  assert.equal(rec.calls[1][2].campaign_source, 'newsletter');
  assert.equal(rec.calls[1][2].campaign_medium, 'email');
  assert.ok(rec.store.get('ga-campaign'), 'landing campaign stored in sessionStorage');

  // Advance 29 minutes (past GA_SESSION_ROLLOVER_MS = 28 min) while idle/hidden.
  rec.advanceMs(29 * 60 * 1000);
  rec.analytics.trackEvent('build_view', { build_id: 77 });
  assert.equal(
    rec.calls.length,
    2,
    'idle tab past rollover window must not emit a ghost event'
  );

  // Hidden tab even with a stale timestamp must also stay silent.
  rec.document.visibilityState = 'hidden';
  rec.analytics.trackEvent('build_view', { build_id: 77 });
  assert.equal(rec.calls.length, 2);

  // Now the user returns to the visible tab and interacts, triggering an event.
  rec.document.visibilityState = 'visible';
  rec.triggerTrustedInteraction('pointerdown');
  rec.analytics.trackEvent('daily_reflection_submit', { grade: 'A' });

  const afterRollover = rec.calls.slice(2);
  assert.deepEqual(
    afterRollover.map((call) => (call[0] === 'event' ? call[1] : call[0])),
    ['config', 'page_view', 'daily_reflection_submit']
  );

  const rolloverConfig = afterRollover[0][2];
  // Present and undefined: gtag then forgets the old campaign and sends no
  // field. A null would be sent as an empty source on every later hit.
  for (const key of [
    'campaign_source',
    'campaign_medium',
    'campaign_name',
    'entry_source',
    'lang'
  ]) {
    assert.ok(key in rolloverConfig, key);
    assert.equal(rolloverConfig[key], undefined, key);
  }
  for (const call of rec.calls) {
    for (const [key, value] of Object.entries(call[2] || {})) {
      assert.notStrictEqual(value, null, `${call[1]}.${key} must not be null`);
    }
  }

  const rolloverPageView = afterRollover[1][2];
  assert.equal(rolloverPageView.page_location, 'https://www.twin-kle.com/');
  assert.equal(rolloverPageView.page_referrer, '');
  assert.equal(rolloverPageView.campaign_source, undefined);
  assert.equal(rolloverPageView.campaign_medium, undefined);
  assert.equal(rolloverPageView.campaign_name, undefined);

  const resumedEvent = afterRollover[2][2];
  assert.equal(resumedEvent.page_location, 'https://www.twin-kle.com/');
  assert.equal(resumedEvent.campaign_source, undefined);
  assert.equal(resumedEvent.campaign_medium, undefined);
  assert.equal(resumedEvent.campaign_name, undefined);
  assert.equal(
    rec.store.get('ga-campaign'),
    undefined,
    'stale ga-campaign is cleared on session rollover'
  );
});

test('passive/background trackEvent callers and App 401 session failure are properly guarded', () => {
  const passiveCallers = [
    '../src/containers/VideoPage/PostVideoDiscoveryCard.tsx',
    '../src/helpers/hooks/useSocialWalkups.ts',
    '../src/containers/Build/Runtime/KeepAliveHost.tsx',
    '../src/components/ContentPanel/Body/MainContent/ContentDisplay/BuildContent.tsx',
    '../src/containers/Newspaper/index.tsx',
    '../src/containers/ParentDashboard/index.tsx',
    '../src/components/ErrorBoundary.tsx'
  ];
  for (const relPath of passiveCallers) {
    const src = readFileSync(new URL(relPath, import.meta.url), 'utf8');
    assert.match(
      src,
      /isAnalyticsForegroundActive/,
      `${relPath} must gate passive/async telemetry with isAnalyticsForegroundActive`
    );
  }
  const spotlightSrc = readFileSync(
    new URL('../src/containers/Home/Stories/Featured/Spotlight.tsx', import.meta.url),
    'utf8'
  );
  assert.match(spotlightSrc, /isAnalyticsUserRecentlyActive/);
  assert.match(spotlightSrc, /shouldEmitSpotlightLeave/);

  const appSrc = readFileSync(
    new URL('../src/containers/App/index.tsx', import.meta.url),
    'utf8'
  );
  assert.match(
    appSrc,
    /if\s*\(\s*error\?\.status\s*===\s*401\s*&&\s*!analyticsUserConfirmed\s*\)\s*\{\s*clearAnalyticsUser\(\);/
  );
});
