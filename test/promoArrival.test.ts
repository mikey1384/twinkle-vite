import assert from 'node:assert/strict';
import test from 'node:test';
import { promoIn } from '../src/helpers/promoArrival';

const site = 'https://www.twin-kle.com';

test('a promo is read from its tour link, magazine link or the article they came from', () => {
  assert.equal(promoIn(`${site}/chat/vocabulary?tour=word-battle`), 'word-battle');
  assert.equal(promoIn(`${site}/build#tw-world=1.build.qr.1234567890.abc.def`), 'build');
  assert.equal(promoIn(`${site}/magazine/1/ko/word-battle`), 'word-battle');
  assert.equal(promoIn(`${site}/signup`, `${site}/magazine/1/word-battle`), 'word-battle');
});

test('an ordinary visit, another site and a strange name bring no promo', () => {
  assert.equal(promoIn(`${site}/`), '');
  assert.equal(promoIn(`${site}/magazine/1/ko`), '');
  assert.equal(promoIn(`${site}/signup`, 'https://example.com/magazine/1/word-battle'), '');
  assert.equal(promoIn(`${site}/?tour=${'x'.repeat(40)}`), '');
  assert.equal(promoIn(`${site}/?tour=<b>`), '');
  assert.equal(promoIn('not a link'), '');
});
