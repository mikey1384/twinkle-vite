import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildHandoffTargetUrl,
  extractHandoffCodeFromHash,
  isHandoffExemptPath,
  isTrustedHandoffTargetOrigin,
  runOriginHandoffBootstrap,
  validateHandoffNextPath
} from '../src/helpers/originHandoff';
import { trustedTwinkleAuthOrigins } from '../src/liteHost/session';
import {
  containsTwinkleVideoUrl,
  extractVideoIdFromTwinkleVideoUrl
} from '../src/helpers/twinkleVideoUrl';

const SAMPLE_CODE = 'abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG';

test('validateHandoffNextPath rejects open redirects, encoded /auth/handoff loops, and malformed escapes', () => {
  assert.equal(validateHandoffNextPath('/videos/123?t=5#top'), '/videos/123?t=5#top');
  assert.equal(validateHandoffNextPath('https://evil.com/x'), '/');
  assert.equal(validateHandoffNextPath('//evil.com/x'), '/');
  assert.equal(validateHandoffNextPath('/%2f/evil.com'), '/');
  assert.equal(validateHandoffNextPath('/\\evil.com'), '/');
  assert.equal(validateHandoffNextPath('/auth/handoff'), '/');
  assert.equal(validateHandoffNextPath('/auth/handoff/'), '/');
  assert.equal(validateHandoffNextPath('/%61uth/handoff'), '/');
  assert.equal(validateHandoffNextPath('/%ZZbad'), '/');
  assert.equal(validateHandoffNextPath('/auth/handoff/nested'), '/');
  assert.equal(validateHandoffNextPath('/videos/1\r\nfoo'), '/');
});

test('extractHandoffCodeFromHash and fragment-only buildHandoffTargetUrl enforce strict formats', () => {
  assert.equal(extractHandoffCodeFromHash(`#code=${SAMPLE_CODE}`), SAMPLE_CODE);
  assert.equal(extractHandoffCodeFromHash(`#foo=1&code=${SAMPLE_CODE}`), SAMPLE_CODE);
  assert.equal(extractHandoffCodeFromHash('#code=short'), '');
  assert.equal(extractHandoffCodeFromHash(''), '');

  assert.equal(isTrustedHandoffTargetOrigin('https://www.twinkle.network'), true);
  assert.equal(isTrustedHandoffTargetOrigin('https://twinkle.network'), true);
  assert.equal(isTrustedHandoffTargetOrigin('https://www.twin-kle.com'), true);
  assert.equal(isTrustedHandoffTargetOrigin('http://www.twinkle.network'), false);
  assert.equal(isTrustedHandoffTargetOrigin('https://evil-twinkle.network'), false);
  assert.equal(isTrustedHandoffTargetOrigin('https://www.twinkle.network/path'), false);

  // Both code and next stay strictly inside the URL fragment (zero HTTP query params)
  assert.equal(
    buildHandoffTargetUrl({
      targetOrigin: 'https://www.twinkle.network',
      nextPath: '/app/884?v=2',
      code: SAMPLE_CODE
    }),
    `https://www.twinkle.network/auth/handoff#code=${SAMPLE_CODE}&next=%2Fapp%2F884%3Fv%3D2`
  );
  assert.equal(
    buildHandoffTargetUrl({
      targetOrigin: 'https://evil.example',
      nextPath: '/app/884',
      code: SAMPLE_CODE
    }),
    null
  );
});

test('runOriginHandoffBootstrap receiver strips #code before fetch, redeems into signed-out origin, sets userId & prefs, and handles trailing slash', async () => {
  const historyCalls: string[] = [];
  const stored = new Map<string, string>();
  let savedToken = '';
  let fetchCount = 0;

  const result = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    location: {
      hostname: 'www.twinkle.network',
      origin: 'https://www.twinkle.network',
      pathname: '/auth/handoff/',
      search: '',
      hash: `#code=${SAMPLE_CODE}&next=%2Fvideos%2F42%3Ft%3D7`,
      replace: () => {
        throw new Error('receiver should not full-page redirect');
      }
    },
    history: {
      replaceState: (_state, _title, url) => {
        historyCalls.push(String(url));
      }
    },
    isTopWindow: true,
    readItem: (k) => stored.get(k) || null,
    writeItem: (k, v) => {
      stored.set(k, v);
      return true;
    },
    saveAuthToken: (token) => {
      savedToken = token;
      return true;
    },
    fetchImpl: (async (url: any, init: any) => {
      fetchCount++;
      // Fragment must already be stripped BEFORE the network request fires!
      assert.deepEqual(historyCalls, ['/auth/handoff']);
      assert.equal(url, 'https://api.twinkle.network/user/origin-handoff/redeem');
      assert.equal(init.method, 'POST');
      assert.deepEqual(JSON.parse(init.body), { code: SAMPLE_CODE });
      return new Response(
        JSON.stringify({
          token: 'fresh-jwt-token',
          userId: 7,
          next: '/videos/42?t=7',
          prefs: { profileTheme: 'emerald', ignored: 'nope' }
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch
  });

  assert.deepEqual(result, { redirected: false, redeemed: true });
  assert.equal(fetchCount, 1);
  assert.equal(savedToken, 'fresh-jwt-token');
  assert.equal(stored.get('userId'), '7');
  assert.equal(stored.get('profileTheme'), 'emerald');
  assert.equal(stored.has('ignored'), false);
  assert.deepEqual(historyCalls, ['/auth/handoff', '/videos/42?t=7']);
});

test('runOriginHandoffBootstrap receiver blocks Login CSRF / session fixation (refuses iframe and refuses overwriting existing token)', async () => {
  let fetchCalled = false;
  let savedToken = '';
  const historyCalls: string[] = [];

  // 1. Existing session on destination origin MUST NOT be overwritten
  const existingSession = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    location: {
      hostname: 'www.twin-kle.com',
      origin: 'https://www.twin-kle.com',
      pathname: '/auth/handoff',
      search: '',
      hash: `#code=${SAMPLE_CODE}&next=%2Fchat`,
      replace: () => {}
    },
    history: {
      replaceState: (_s, _t, u) => {
        historyCalls.push(String(u));
      }
    },
    isTopWindow: true,
    readItem: (k) => (k === 'token' ? 'student-active-jwt' : null),
    saveAuthToken: (t) => {
      savedToken = t;
      return true;
    },
    fetchImpl: (async () => {
      fetchCalled = true;
      return new Response('{}', { status: 200 });
    }) as typeof fetch
  });
  assert.deepEqual(existingSession, { redirected: false, redeemed: false });
  assert.equal(fetchCalled, false);
  assert.equal(savedToken, '');
  assert.deepEqual(historyCalls, ['/auth/handoff', '/chat']);

  // 2. Iframe execution MUST NOT redeem
  const iframeAttempt = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    location: {
      hostname: 'www.twinkle.network',
      origin: 'https://www.twinkle.network',
      pathname: '/auth/handoff',
      search: '',
      hash: `#code=${SAMPLE_CODE}&next=%2Fchat`,
      replace: () => {}
    },
    history: { replaceState: () => {} },
    isTopWindow: false,
    readItem: () => null,
    fetchImpl: (async () => {
      fetchCalled = true;
      return new Response('{}', { status: 200 });
    }) as typeof fetch
  });
  assert.deepEqual(iframeAttempt, { redirected: false, redeemed: false });
  assert.equal(fetchCalled, false);
});

test('runOriginHandoffBootstrap is a zero-redirect no-op on twin-kle.com by default (Dual-Origin Mode)', async () => {
  let replacedTo = '';
  let fetchCalled = false;

  const result = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    enableAutoHandoff: false,
    location: {
      hostname: 'www.twin-kle.com',
      origin: 'https://www.twin-kle.com',
      pathname: '/videos/123',
      search: '',
      hash: '',
      replace: (url) => {
        replacedTo = String(url);
      }
    },
    history: { replaceState: () => {} },
    isTopWindow: true,
    readItem: () => 'existing-token',
    fetchImpl: (async () => {
      fetchCalled = true;
      return new Response('{}', { status: 200 });
    }) as typeof fetch
  });

  assert.deepEqual(result, { redirected: false, redeemed: false });
  assert.equal(replacedTo, '');
  assert.equal(fetchCalled, false);
});

test('runOriginHandoffBootstrap contingency mode hands off cleanly, exempts secret-bearing routes, and fails open on 503', async () => {
  // Exempt paths never redirect
  for (const exempt of [
    '/lumine-app/signin',
    '/app-capture/99',
    '/auth/handoff',
    '/reset/password/secret-token',
    '/verify/email/secret-token',
    '/join/invite-pass',
    '/cli',
    '/signup/guardian',
    '/domain/parent',
    '/domains/manage',
    '/mcp/authorize',
    '/mcp/connections'
  ]) {
    assert.equal(isHandoffExemptPath(exempt), true, `must exempt ${exempt}`);
  }
  assert.equal(isHandoffExemptPath('/videos/42'), false);

  let replacedTo = '';
  const okResult = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    enableAutoHandoff: true,
    canonicalOrigin: 'https://www.twinkle.network',
    location: {
      hostname: 'www.twin-kle.com',
      origin: 'https://www.twin-kle.com',
      pathname: '/app/884',
      search: '?tab=play',
      hash: '#do-not-send-to-server',
      replace: (url) => {
        replacedTo = String(url);
      }
    },
    history: { replaceState: () => {} },
    isTopWindow: true,
    readItem: (key) =>
      key === 'token' ? 'member-jwt' : key === 'profileTheme' ? 'logoBlue' : null,
    fetchImpl: (async (url: any, init: any) => {
      assert.equal(url, 'https://api.twinkle.network/user/origin-handoff');
      assert.equal(init.headers.authorization, 'member-jwt');
      const sentBody = JSON.parse(init.body);
      assert.equal(sentBody.targetOrigin, 'https://www.twinkle.network');
      assert.equal(sentBody.next, '/app/884?tab=play');
      return new Response(
        JSON.stringify({ code: SAMPLE_CODE, next: '/app/884?tab=play' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }) as typeof fetch
  });
  assert.deepEqual(okResult, { redirected: true, redeemed: false });
  assert.equal(
    replacedTo,
    `https://www.twinkle.network/auth/handoff#code=${SAMPLE_CODE}&next=%2Fapp%2F884%3Ftab%3Dplay`
  );

  // Transient 503 fails open on twin-kle.com (zero logout, zero redirect)
  let failedReplaced = '';
  const failOpen = await runOriginHandoffBootstrap({
    apiUrl: 'https://api.twinkle.network',
    enableAutoHandoff: true,
    canonicalOrigin: 'https://www.twinkle.network',
    location: {
      hostname: 'www.twin-kle.com',
      origin: 'https://www.twin-kle.com',
      pathname: '/app/884',
      search: '',
      hash: '',
      replace: (url) => {
        failedReplaced = String(url);
      }
    },
    history: { replaceState: () => {} },
    isTopWindow: true,
    readItem: (key) => (key === 'token' ? 'member-jwt' : null),
    fetchImpl: (async () => new Response('down', { status: 503 })) as typeof fetch
  });
  assert.deepEqual(failOpen, { redirected: false, redeemed: false });
  assert.equal(failedReplaced, '');
});

test('LiteHost trustedTwinkleAuthOrigins accepts both twin-kle.com and twinkle.network strictly', () => {
  const fromLegacy = trustedTwinkleAuthOrigins('https://www.twin-kle.com');
  const fromNew = trustedTwinkleAuthOrigins('https://www.twinkle.network');
  for (const allowed of [
    'https://www.twin-kle.com',
    'https://twin-kle.com',
    'https://www.twinkle.network',
    'https://twinkle.network'
  ]) {
    assert.equal(fromLegacy.has(allowed), true);
    assert.equal(fromNew.has(allowed), true);
  }
  for (const untrusted of [
    'https://evil.com',
    'https://twin-kle.com.evil.com',
    'https://sub.twinkle.network',
    'http://www.twinkle.network'
  ]) {
    assert.equal(fromLegacy.has(untrusted), false);
    assert.equal(fromNew.has(untrusted), false);
  }

  // Dev/localhost stays strictly exact-origin only
  const devOnly = trustedTwinkleAuthOrigins('http://localhost:3000');
  assert.deepEqual([...devOnly], ['http://localhost:3000']);
});

test('stringHelpers video URL recognizer and extractor support both twin-kle.com and twinkle.network including trailing text/whitespace', () => {
  const cases: Array<[string, string]> = [
    ['https://www.twin-kle.com/videos/12345', '12345'],
    ['https://twin-kle.com/videos/678', '678'],
    ['www.twin-kle.com/videos/90', '90'],
    ['https://www.twinkle.network/videos/54321', '54321'],
    ['https://twinkle.network/videos/987?t=30', '987'],
    ['www.twinkle.network/videos/42#comments', '42'],
    ['  https://www.twin-kle.com/videos/42  ', '42'],
    ['https://www.twinkle.network/videos/77 check this out', '77']
  ];
  for (const [url, expectedId] of cases) {
    assert.equal(containsTwinkleVideoUrl(url), true, `should match ${url}`);
    assert.equal(extractVideoIdFromTwinkleVideoUrl(url), expectedId, `extract ${url}`);
  }
  for (const bad of [
    'https://evil-twinkle.network/videos/123',
    'https://twinXkle.com/videos/123',
    'https://www.twinkle.network/subjects/123',
    'https://www.twinkle.network/videos/abc'
  ]) {
    assert.equal(containsTwinkleVideoUrl(bad), false, `should reject ${bad}`);
    assert.equal(extractVideoIdFromTwinkleVideoUrl(bad), null, `reject extract ${bad}`);
  }
});
