import assert from 'node:assert/strict';
import test from 'node:test';
import {
  editionSearch,
  pageNumber,
  resolvePageLink,
  type Issue,
  safeDestination,
  spread
} from '../src/containers/Magazine/issue';
import { validateEvent } from '../src/helpers/analyticsEvents';

test('desktop spreads pair the two halves of artwork, with one cover at either end', () => {
  let page = 1;
  const seen: number[] = [];
  while (true) {
    const { first, last, next } = spread(page, 28, true);
    seen.push(first);
    if (first !== last) seen.push(last);
    if (last === 28) break;
    assert.equal(spread(next, 28, true).previous, first);
    page = next;
  }
  assert.deepEqual(
    seen,
    Array.from({ length: 28 }, (_, i) => i + 1)
  );
  assert.deepEqual(spread(19, 28, true), {
    first: 18,
    last: 19,
    previous: 16,
    next: 20
  });
  assert.deepEqual(spread(19, 28, false), {
    first: 19,
    last: 19,
    previous: 18,
    next: 20
  });
});

test('invalid bookmark or link values always have a readable fallback', () => {
  for (const value of [null, '-1', '29', '18.5', 'NaN'])
    assert.equal(pageNumber(value, 28), 1);
  assert.equal(pageNumber('18', 28), 18);
  for (const href of [
    '//example.org',
    '/\\example.org',
    '/\t/example.org',
    'javascript:void(0)',
    'https://example.org'
  ])
    assert.equal(safeDestination(href), false);
  for (const href of [
    '/app/363/visit-mountains1-107',
    '/magazine/1?page=3',
    'tel:+123',
    'mailto:help@example.org'
  ])
    assert.equal(safeDestination(href), true);
});

test('magazine event fields omit player details and the full destination', () => {
  const safe = { issue_number: 1, page_number: 18, app_id: 363 };
  assert.deepEqual(
    validateEvent('magazine_launch', {
      ...safe,
      member_id: 7,
      href: '/app/363/visit-mountains1-107'
    }),
    safe
  );
});

test('switching languages keeps the same story and email context, English is canonical', () => {
  const entry = new URLSearchParams('page=19&utm_source=email');
  const korean = editionSearch(entry, 'ko');
  assert.equal(korean, '?page=19&utm_source=email&lang=ko');
  assert.equal(
    editionSearch(new URLSearchParams(korean), 'en'),
    '?page=19&utm_source=email'
  );
  assert.equal(editionSearch(new URLSearchParams('lang=ko'), 'en'), '');
  assert.equal(editionSearch(new URLSearchParams(), 'ko'), '?lang=ko');
  assert.equal(entry.get('lang'), null);
});

test('reader links localize shelf and issue URLs and validate page independently of query order', () => {
  const issue: Issue = {
    issue: 1,
    language: 'ko',
    title: '',
    cover: '',
    pdf: '',
    pages: new Array(28)
  };
  const resolve = (href: string) =>
    resolvePageLink(href, issue, 'https://www.twin-kle.com');
  assert.deepEqual(resolve('/magazine'), {
    target: '/magazine?lang=ko',
    page: null
  });
  assert.deepEqual(resolve('/magazine/2'), {
    target: '/magazine/2?lang=ko',
    page: null
  });
  assert.deepEqual(resolve('/magazine/1?lang=en&page=19&lang=ko#story'), {
    target: '/magazine/1?lang=ko&page=19#story',
    page: 19
  });
  assert.deepEqual(resolve('/magazine/1?page=18&lang=ko'), {
    target: '/magazine/1?page=18&lang=ko',
    page: 18
  });
  assert.equal(resolve('/magazine/1?page=29&lang=ko').page, 1);
  assert.equal(resolve('/app/363?mode=demo').target, '/app/363?mode=demo');
  assert.equal(
    resolve('mailto:help@example.org').target,
    'mailto:help@example.org'
  );
  issue.language = 'en';
  assert.equal(
    resolve('/magazine/1?page=18&lang=ko').target,
    '/magazine/1?page=18'
  );
});
