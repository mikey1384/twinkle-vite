import assert from 'node:assert/strict';
import test from 'node:test';
import { guestLeadFor, inLead } from '../src/ko/guestLang';

test('a Korean device gets Korean first, and a pick always wins', () => {
  assert.equal(guestLeadFor('en', null, ['ko-KR', 'en']), 'both');
  assert.equal(guestLeadFor('en', null, ['ko']), 'both');
  // reads English first, wherever they are
  assert.equal(guestLeadFor('en', null, ['en-US', 'ko-KR']), 'en');
  assert.equal(guestLeadFor('en', null, ['kok-IN']), 'en');
  assert.equal(guestLeadFor('en', null, []), 'en');
  assert.equal(guestLeadFor('en', 'en', ['ko-KR']), 'en');
  assert.equal(guestLeadFor('ko', 'ko', ['en-US']), 'ko');
});

test('labels say both, one, or nothing where Korean has no word', () => {
  assert.equal(inLead('both', 'Log in', '로그인'), '로그인 · Log in');
  assert.equal(inLead('ko', 'Log in', '로그인'), '로그인');
  assert.equal(inLead('en', 'Log in', '로그인'), 'Log in');
  assert.equal(inLead('both', ' yet.', ''), '');
});
