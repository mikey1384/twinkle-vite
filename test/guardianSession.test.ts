import test from 'node:test';
import assert from 'node:assert/strict';
import {
  firstChargeLabel,
  guardianSessionFromResponse,
  readGuardianSession,
  saveGuardianSession
} from '../src/helpers/guardianSession';
import { analyticsRoute } from '../src/helpers/analyticsRoutes';

test('switching households clears the old grant and keeps free access out of billing', () => {
  const storage = new Map<string, string>();
  const originalWindow = globalThis.window;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { sessionStorage: {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key)
    } }
  });
  try {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    const billing = guardianSessionFromResponse({
      sessionToken: 'lp1.billing', expiresAt, emailMasked: 'a***@example.org', childUserId: 123
    });
    saveGuardianSession(billing);
    assert.deepEqual(readGuardianSession(true), billing);
    assert.deepEqual(readGuardianSession(), billing);
    const free = guardianSessionFromResponse({
      sessionToken: 'pd1.free', expiresAt, emailMasked: 'b***@example.org', childUserId: 456
    });
    saveGuardianSession(free);
    assert.deepEqual(readGuardianSession(), free);
    assert.equal(readGuardianSession(true), null);
    assert.equal(storage.size, 1);
    saveGuardianSession(billing);
    assert.equal(readGuardianSession()?.childUserId, 123);
    saveGuardianSession(null);
    assert.equal(storage.size, 0);
    assert.equal(readGuardianSession(), null);
    saveGuardianSession({ ...billing, expiresAt: 1 });
    assert.equal(readGuardianSession(), null);
    assert.equal(readGuardianSession(true), null);
    assert.throws(() => guardianSessionFromResponse({ sessionToken: 'lp1.stale', expiresAt: 1 }));
    assert.throws(() => guardianSessionFromResponse({ expiresAt }));
  } finally {
    saveGuardianSession(null);
    if (originalWindow) {
      Object.defineProperty(globalThis, 'window', { configurable: true, value: originalWindow });
    } else Reflect.deleteProperty(globalThis, 'window');
  }
});

test('first charge uses the server timestamp, including extensions across a year boundary', () => {
  const end = new Date(2027, 0, 3, 10, 5).getTime() / 1000;
  assert.match(firstChargeLabel(end, 'en'), /First charge · January 3, 2027.*10:05/);
  assert.match(firstChargeLabel(end, 'ko'), /첫 결제 예정일 · 2027년 1월 3일.*10:05/);
});

test('no child identifier, secret or checkout session leaks from parent routes to analytics', () => {
  for (const path of ['/parent', '/billing/manage', '/lumine-pass/parent', '/lumine-pass/success']) {
    const result = analyticsRoute(
      path + '?lang=ko&childUserId=4729&session_id=cs_secret#token=lp1.bearer',
      'https://www.twinkle.network'
    );
    assert.doesNotMatch(JSON.stringify(result), /4729|secret|bearer/);
  }
});
