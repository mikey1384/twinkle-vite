import assert from 'node:assert/strict';
import test from 'node:test';
import { signupEmailEligibility } from '../src/helpers/twinkleWorldEmail';

test('only standard student signup offers an optional email choice', () => {
  for (const userType of ['mentor', 'teacher', 'staff', '']) {
    assert.equal(signupEmailEligibility({ userType }), 'hidden');
  }
  assert.equal(signupEmailEligibility({ userType: 'student' }), 'confirm');
});

test('invites use the existing age gate and cannot override guardian consent', () => {
  const now = new Date();
  const student = {
    userType: 'student',
    invite: 'fixture',
    birthMonth: now.getUTCMonth() + 1
  };
  assert.equal(signupEmailEligibility(student), 'hidden');
  assert.equal(
    signupEmailEligibility({ ...student, birthYear: now.getUTCFullYear() - 14 }),
    'hidden'
  );
  const older = { ...student, birthYear: now.getUTCFullYear() - 15 };
  assert.equal(signupEmailEligibility(older), 'eligible');
  assert.equal(
    signupEmailEligibility({ ...older, guardianConsent: { consentId: 1 } }),
    'hidden'
  );
});
