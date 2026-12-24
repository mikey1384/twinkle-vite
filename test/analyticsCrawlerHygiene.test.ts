import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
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
const robotsTxt = readFileSync(
  new URL('../public/robots.txt', import.meta.url),
  'utf8'
);

const HUMAN_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36';

interface PageEvent {
  type: string;
  isTrusted?: boolean;
  clientX?: number;
  clientY?: number;
}

function visit({
  cachedUserId = 0,
  userAgent = HUMAN_UA,
  webdriver = false,
  windowExtras = {}
}: {
  cachedUserId?: number;
  userAgent?: string;
  webdriver?: boolean;
  windowExtras?: Record<string, unknown>;
} = {}) {
  const appendedScripts: Array<Record<string, unknown>> = [];
  const dataLayer: unknown[] = [];
  const listeners = new Map<string, Set<(event: PageEvent) => void>>();
  const timers: Array<() => void> = [];
  const windowObject: Record<string, any> = {
    dataLayer,
    twinkleOnAnalyticsConfigured: () => {},
    innerWidth: 1280,
    innerHeight: 720,
    outerWidth: 1280,
    outerHeight: 800,
    addEventListener(type: string, listener: (event: PageEvent) => void) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)!.add(listener);
    },
    removeEventListener(type: string, listener: (event: PageEvent) => void) {
      listeners.get(type)?.delete(listener);
    },
    localStorage: {
      getItem(key: string) {
        return key === 'userId' && cachedUserId ? String(cachedUserId) : null;
      }
    },
    location: {
      hostname: 'www.twin-kle.com',
      href: 'https://www.twin-kle.com/videos/28419',
      origin: 'https://www.twin-kle.com',
      pathname: '/videos/28419',
      search: ''
    },
    ...windowExtras
  };
  windowObject.self = windowObject;
  windowObject.top = windowObject;
  windowObject.parent = windowObject;
  const schedule = (run: () => void) => {
    timers.push(run);
    return timers.length;
  };

  vm.runInNewContext(analyticsScript, {
    URL,
    URLSearchParams,
    dataLayer,
    navigator: { webdriver, userAgent },
    document: {
      referrer: '',
      visibilityState: 'visible',
      createElement: () => ({}),
      head: {
        appendChild(script: Record<string, unknown>) {
          appendedScripts.push(script);
        }
      }
    },
    window: windowObject,
    setInterval: schedule,
    setTimeout: schedule,
    clearInterval() {},
    clearTimeout() {}
  });

  return {
    windowObject,
    enabled: windowObject.twinkleAnalyticsEnabled as boolean,
    dispatch(event: PageEvent) {
      for (const listener of [...(listeners.get(event.type) || [])]) {
        listener({ isTrusted: true, ...event });
      }
    },
    idle(seconds: number) {
      // Any timer the bootstrap scheduled would fire many times over.
      for (let i = 0; i < seconds; i++) for (const run of timers) run();
    },
    tagLoads: () =>
      appendedScripts.filter((script) =>
        String(script.src).includes('googletagmanager.com/gtag/js')
      ).length,
    configCount: () =>
      dataLayer.filter((entry: any) => entry && entry[0] === 'config').length
  };
}

test('known crawler, AI scraper and automation user agents never load gtag.js', () => {
  for (const userAgent of [
    'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; bingbot/2.0)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)',
    'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; spider-feedback@bytedance.com)',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/13.1.1 Safari/605.1.15 (Applebot/0.1)',
    'meta-externalagent/1.1 (+https://developers.facebook.com/docs/sharing/webmasters/crawler)',
    'Mozilla/5.0 (compatible; SemrushBot/7~bl; +http://www.semrush.com/bot.html)',
    'Mozilla/5.0 (compatible; AhrefsBot/7.0; +http://ahrefs.com/robot/)',
    'CCBot/2.0 (https://commoncrawl.org/faq/)',
    'Mozilla/5.0 (compatible; PetalBot;+https://webmaster.petalsearch.com/site/petalbot)',
    'Mozilla/5.0 (compatible; Amazonbot/0.1; +https://developer.amazon.com/support/amazonbot)',
    'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/142.0.0.0 Safari/537.36',
    'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36 Chrome-Lighthouse',
    'Mozilla/5.0 Playwright/1.50',
    'Mozilla/5.0 (Unknown; Linux x86_64) AppleWebKit/538.1 (KHTML, like Gecko) PhantomJS/2.1.1 Safari/538.1',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; Claude-SearchBot/1.0; +https://www.anthropic.com)',
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)',
    'Mozilla/5.0 (compatible; Pinterestbot/1.0; +http://www.pinterest.com/bot.html)',
    'Mozilla/5.0 (Linux; Android 5.0) AppleWebKit/537.36 (KHTML, like Gecko) Mobile Safari/537.36 (compatible; Bytespider; https://zhanzhang.toutiao.com/)',
    'Mozilla/5.0 (compatible; Meta-ExternalAgent/1.1)'
  ]) {
    const crawler = visit({ userAgent });
    assert.equal(crawler.enabled, false, userAgent);
    crawler.dispatch({ type: 'pointerdown' });
    crawler.idle(30);
    assert.equal(crawler.tagLoads(), 0, userAgent);
    assert.equal(crawler.configCount(), 0, userAgent);
  }
});

test('webdriver, automation globals and zero-size headless windows never load gtag.js', () => {
  const runs = [
    visit({ webdriver: true }),
    visit({ windowExtras: { Cypress: {} } }),
    visit({ windowExtras: { __nightmare: {} } }),
    visit({ windowExtras: { _phantom: {} } }),
    visit({ windowExtras: { callPhantom: () => {} } }),
    visit({
      windowExtras: {
        innerWidth: 0,
        innerHeight: 0,
        outerWidth: 0,
        outerHeight: 0
      }
    })
  ];
  for (const run of runs) {
    assert.equal(run.enabled, false);
    run.dispatch({ type: 'pointerdown' });
    assert.equal(run.tagLoads(), 0);
    assert.equal(run.configCount(), 0);
  }
  // A real window that merely reports a zero outer size stays a visitor.
  const zeroOuterOnly = visit({
    windowExtras: { outerWidth: 0, outerHeight: 0 }
  });
  assert.equal(zeroOuterOnly.enabled, true);
});

test('real phone browsers are not mistaken for crawlers', () => {
  for (const userAgent of [
    HUMAN_UA,
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
    'Mozilla/5.0 (Linux; Android 14; SM-S918N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Mobile Safari/537.36 KAKAOTALK/25.9.0',
    'Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 13; CUBOT P50) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36',
    // HTC Desire 22 pro reports its device code, htc_botdugls.
    'Mozilla/5.0 (Linux; Android 12; HTC Desire 22 pro Build/SKQ1.220303.001; htc_botdugls) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 12; htc_botdugls) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (Linux; Android 11; VR BOT 552) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]',
    'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Mobile Safari/537.36 DaumApps/7.0.0 DaumDevice/mobile',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 NAVER(inapp; search; 2000; 12.9.1)'
  ]) {
    assert.equal(visit({ userAgent }).enabled, true, userAgent);
  }
});

test('an anonymous visitor idle for 15+ seconds never loads gtag.js', () => {
  const idle = visit();
  assert.equal(idle.enabled, true);
  idle.idle(15);
  idle.idle(120);
  idle.windowObject.twinkleConfigureAnalytics();
  assert.equal(idle.tagLoads(), 0);
  assert.equal(idle.configCount(), 0);
  assert.equal(idle.windowObject.twinkleAnalyticsConfigured, false);
});

test('a trusted human interaction loads gtag.js once and configures GA', () => {
  for (const type of [
    'pointerdown',
    // Safari before 13 has no pointer events: a mouse click is mousedown/click.
    'mousedown',
    'click',
    'touchstart',
    'keydown',
    'wheel'
  ]) {
    const person = visit();
    person.dispatch({ type, isTrusted: false });
    assert.equal(person.tagLoads(), 0, `${type} synthetic is ignored`);
    person.dispatch({ type });
    person.dispatch({ type });
    person.idle(20);
    assert.equal(person.tagLoads(), 1, type);
    assert.equal(person.configCount(), 1, type);
  }
});

test('mouse movement counts only after it really travels', () => {
  // One parked synthetic move, or untrusted moves, are not a person.
  const parked = visit();
  parked.dispatch({ type: 'pointermove', clientX: 400, clientY: 300 });
  parked.dispatch({ type: 'pointermove', clientX: 400, clientY: 300 });
  parked.dispatch({
    type: 'pointermove',
    clientX: 900,
    clientY: 900,
    isTrusted: false
  });
  assert.equal(parked.tagLoads(), 0);

  const person = visit();
  person.dispatch({ type: 'pointermove', clientX: 100, clientY: 100 });
  person.dispatch({ type: 'pointermove', clientX: 130, clientY: 100 });
  assert.equal(person.tagLoads(), 1);
  assert.equal(person.configCount(), 1);
  person.dispatch({ type: 'pointermove', clientX: 300, clientY: 300 });
  assert.equal(person.configCount(), 1);

  // Two tiny moves are no longer enough on their own.
  const smallSteps = visit();
  smallSteps.dispatch({ type: 'pointermove', clientX: 100, clientY: 100 });
  smallSteps.dispatch({ type: 'pointermove', clientX: 102, clientY: 101 });
  smallSteps.dispatch({ type: 'pointermove', clientX: 104, clientY: 103 });
  assert.equal(smallSteps.tagLoads(), 0);
  // ...but a hand that keeps going does count once it is 25px away.
  smallSteps.dispatch({ type: 'pointermove', clientX: 115, clientY: 120 });
  assert.equal(smallSteps.tagLoads(), 1);

  // A pointer jittering 1px in place never adds up, however long it runs.
  const jitter = visit();
  for (let i = 0; i < 500; i++) {
    jitter.dispatch({
      type: 'pointermove',
      clientX: 400 + (i % 2),
      clientY: 300
    });
  }
  assert.equal(jitter.tagLoads(), 0);
  assert.equal(jitter.configCount(), 0);
});

test('a signed-in member configures once the server confirms them, no click needed', () => {
  const member = visit({ cachedUserId: 42 });
  assert.equal(member.windowObject.twinkleAnalyticsIdentityReady, false);
  assert.equal(member.tagLoads(), 0);
  // What setAnalyticsUser does with the /user/session response.
  member.windowObject.twinkleAnalyticsMemberVerified = true;
  member.windowObject.twinkleAnalyticsIdentityReady = true;
  member.windowObject.twinkleConfigureAnalytics();
  member.windowObject.twinkleConfigureAnalytics();
  assert.equal(member.tagLoads(), 1);
  assert.equal(member.configCount(), 1);
});

test('a stale cached userId that fails session recovery never reaches GA', () => {
  const stale = visit({ cachedUserId: 42 });
  let flushed = 0;
  stale.windowObject.twinkleOnAnalyticsConfigured = () => flushed++;
  // What clearAnalyticsUser does after the server rejects the session:
  // identity resolves as anonymous, the member is never verified.
  stale.windowObject.twinkleAnalyticsIdentityReady = true;
  stale.windowObject.twinkleConfigureAnalytics();
  stale.idle(120);
  stale.windowObject.twinkleConfigureAnalytics();
  assert.equal(stale.tagLoads(), 0);
  assert.equal(stale.configCount(), 0);
  assert.equal(flushed, 0, 'queued page views stay queued');
  assert.equal(stale.windowObject.twinkleAnalyticsConfigured, false);
  // The same visitor still counts the moment they act like a person.
  stale.dispatch({ type: 'touchstart' });
  assert.equal(stale.tagLoads(), 1);
  assert.equal(stale.configCount(), 1);
  assert.equal(flushed, 1);
});

test('play inside an app frame, reported by the app host, counts as a person', () => {
  const player = visit();
  // Input inside the sandboxed /app/:buildId frame never reaches this window.
  player.idle(60);
  assert.equal(player.tagLoads(), 0);
  player.windowObject.twinkleNoteHumanInteraction();
  player.windowObject.twinkleNoteHumanInteraction();
  assert.equal(player.tagLoads(), 1);
  assert.equal(player.configCount(), 1);

  // Waits for a cached identity like any other signal.
  const member = visit({ cachedUserId: 7 });
  member.windowObject.twinkleNoteHumanInteraction();
  assert.equal(member.configCount(), 0);
  member.windowObject.twinkleAnalyticsIdentityReady = true;
  member.windowObject.twinkleConfigureAnalytics();
  assert.equal(member.configCount(), 1);

  // A crawler's page has the helper too, but it does nothing there.
  const crawler = visit({
    userAgent: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
  });
  assert.equal(typeof crawler.windowObject.twinkleNoteHumanInteraction, 'function');
  crawler.windowObject.twinkleNoteHumanInteraction();
  assert.equal(crawler.tagLoads(), 0);
  assert.equal(crawler.configCount(), 0);
});

test('an anonymous visitor confirmed by a server sign-in configures immediately', () => {
  const visitor = visit();
  assert.equal(visitor.tagLoads(), 0);
  // What setAnalyticsUser does after the login response.
  visitor.windowObject.twinkleAnalyticsMemberVerified = true;
  visitor.windowObject.twinkleAnalyticsIdentityReady = true;
  visitor.windowObject.twinkleConfigureAnalytics();
  assert.equal(visitor.tagLoads(), 1);
  assert.equal(visitor.configCount(), 1);
});

test('gtag.js is queued after the js timestamp so it reads every waiting command', () => {
  const person = visit();
  person.dispatch({ type: 'keydown' });
  const commands = (person.windowObject.dataLayer as any[]).map(
    (entry) => entry[0]
  );
  assert.deepEqual(commands, ['set', 'js', 'config']);
});

function groups(text: string) {
  const result: Array<{ agents: string[]; rules: string[] }> = [];
  let current: { agents: string[]; rules: string[] } | null = null;
  for (const raw of text.split('\n')) {
    const line = raw.replace(/#.*/, '').trim();
    if (!line) continue;
    const [field, ...rest] = line.split(':');
    const value = rest.join(':').trim();
    if (/^user-agent$/i.test(field)) {
      if (!current || current.rules.length) {
        current = { agents: [], rules: [] };
        result.push(current);
      }
      current.agents.push(value.toLowerCase());
    } else if (current) {
      current.rules.push(`${field.toLowerCase()}:${value}`);
    }
  }
  return result;
}

test('robots.txt blocks AI and SEO scrapers and the old crawl-storm paths', () => {
  const parsed = groups(robotsTxt);
  for (const agent of [
    'gptbot',
    'claudebot',
    'claude-web',
    'anthropic-ai',
    'ccbot',
    'bytespider',
    'petalbot',
    'amazonbot',
    'meta-externalagent',
    'semrushbot',
    'ahrefsbot',
    'mj12bot',
    'dotbot',
    'blexbot',
    'dataforseobot'
  ]) {
    const group = parsed.find((entry) => entry.agents.includes(agent));
    assert.ok(group, `${agent} has a group`);
    assert.deepEqual(group.rules, ['disallow:/'], agent);
  }
  // AI search and answer crawlers read the magazine only (Mikey 12-24)
  for (const agent of ['oai-searchbot', 'chatgpt-user', 'claude-searchbot', 'perplexitybot']) {
    const group = parsed.find((entry) => entry.agents.includes(agent));
    assert.deepEqual(
      group?.rules,
      ['allow:/magazine$', 'allow:/magazine?', 'allow:/magazine/', 'allow:/magazine-assets/', 'disallow:/'],
      agent
    );
  }
  const everyone = parsed.find((entry) => entry.agents.includes('*'));
  assert.ok(everyone, 'a User-agent: * group exists');
  for (const rule of [
    'allow:/',
    'disallow:/videos/',
    'disallow:/comments/',
    'disallow:/chat',
    'disallow:/settings',
    'disallow:/auth/',
    'disallow:/reset',
    'disallow:/verify',
    'disallow:/lumine-app/signin',
    'disallow:/app-capture'
  ]) assert.ok(everyone.rules.includes(rule), rule);
  const blocked = (path: string) =>
    everyone.rules.some(
      (rule) => rule.startsWith('disallow:') && path.startsWith(rule.slice(9))
    );
  for (const closed of [
    '/chat',
    '/chat/',
    '/chat?channel=1',
    '/chat/vocabulary',
    '/videos/28419',
    '/comments/12',
    '/settings',
    '/auth/handoff',
    '/reset/abc',
    '/verify/email/abc',
    '/lumine-app/signin',
    '/app-capture/884'
  ]) assert.ok(blocked(closed), `${closed} is not crawled`);
  for (const open of [
    '/',
    '/app/',
    '/app/884',
    '/explore',
    '/subjects/',
    '/users/',
    '/lumine-app'
  ]) assert.ok(!blocked(open), `${open} stays crawlable`);
});
