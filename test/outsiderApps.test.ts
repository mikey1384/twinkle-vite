import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { outsiderFrame } from '../src/components/OutsiderAppFrame';

const origin = 'https://preview.example';

test('the frame around an outsider’s app allows only the version Mikey opened', () => {
  const page = outsiderFrame(`${origin}/build/preview/build/12/version/34?buildApiToken=a"b`);
  const allowed = /frame-src ([^"]+)"/.exec(page)![1].split(' ');
  assert.deepEqual(allowed, [
    `${origin}/build/preview/build/12/version/34`,
    `${origin}/build/preview/build/12/version/34/`
  ]);
  assert.match(page, /sandbox="allow-scripts allow-pointer-lock"/);
  assert.doesNotMatch(page, /a"b/);
});

test('an address that names no saved version opens nothing', () => {
  assert.equal(outsiderFrame(`${origin}/build/preview/build/12/`), '');
  assert.equal(outsiderFrame(`${origin}/build/preview/build/12/version/34x`), '');
  assert.equal(outsiderFrame(`${origin}/elsewhere`), '');
});

test('a parent made from the approval stays signed in', () => {
  const source = readFileSync(new URL('../src/contexts/requestHelpers/user.ts', import.meta.url), 'utf8');
  const make = source.slice(source.indexOf('async makeApprovedParentAccount('));
  assert.match(make.slice(0, 900), /persistReturnedSessionToken\(data\.token\);\s+return data;/);
});
