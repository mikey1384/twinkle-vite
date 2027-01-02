import assert from 'node:assert/strict';
import test from 'node:test';
import { readsKorean, wantedUiLang } from '../src/ko/useUiLang';

test('supermods and parents get Korean, students English, and a pick always wins', () => {
  assert.equal(wantedUiLang(null, readsKorean('supermod')), 'ko');
  assert.equal(wantedUiLang(null, readsKorean(null, 'parent')), 'ko');
  assert.equal(wantedUiLang(null, readsKorean('mentor', null)), 'en');
  assert.equal(wantedUiLang(null, readsKorean(null, 'waiting')), 'en');
  assert.equal(wantedUiLang('en', readsKorean('supermod')), 'en');
  assert.equal(wantedUiLang('ko', readsKorean(null)), 'ko');
});
