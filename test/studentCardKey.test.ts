import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import {
  isStudentCardKey,
  parseStudentCardKey
} from '../src/helpers/studentCardKey';
import {
  analyticsReferrer,
  analyticsRoute
} from '../src/helpers/analyticsRoutes';
import { redactTracePath } from '../src/helpers/ownerTraceRecorder';

const origin = 'https://www.twin-kle.com';
const secret = 'a_BD-3jk'.repeat(4);

test('a valid sign-in card stays out of analytics, referrers and navigation traces', () => {
  const path = '/join/student#card=' + secret;
  const url = new URL(path, origin);
  const key = parseStudentCardKey('student', url.hash);
  assert.equal(key, 'student-' + secret);
  assert.equal(isStudentCardKey(key!), true);
  assert.equal(analyticsRoute(path, origin).quiet, true);
  assert.equal(analyticsReferrer(url.href, origin), '');
  assert.equal(redactTracePath(path), '/join/***');
});
test('bad or missing card secrets fail closed without intercepting class links', () => {
  for (const hash of [
    '',
    '#card=',
    '#card=x',
    '#card=' + secret + '&more',
    '#card=' + secret + 'a',
    '#card=' + secret.slice(1) + '!'
  ]) {
    assert.equal(parseStudentCardKey('student', hash), '');
  }
  assert.equal(parseStudentCardKey('student-' + secret, ''), '');
  for (const code of ['TW-4K7QXY', 'ask-53-abc', 'student-12345678901234']) {
    assert.equal(parseStudentCardKey(code, '#card=' + secret), null);
    assert.equal(isStudentCardKey(code), false);
  }
});
