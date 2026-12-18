import assert from 'node:assert/strict';
import test from 'node:test';
import {
  USERS_DIRECTORY_PAGE_SIZE,
  appendUniqueUsersDirectoryProfiles,
  buildLoadUsersQueryString,
  sliceUsersDirectoryPage
} from '../src/contexts/User/directoryPagination';

function makeProfiles(ids: number[]) {
  return ids.map((id) => ({
    id,
    username: `user_${id}`,
    lastActive: id * 100,
    twinkleXP: id * 10
  }));
}

test('buildLoadUsersQueryString omits null/undefined cursor fields and never emits literal null or undefined', () => {
  assert.equal(buildLoadUsersQueryString(), '');
  assert.equal(buildLoadUsersQueryString({ orderBy: '' }), '');
  assert.equal(
    buildLoadUsersQueryString({ orderBy: 'twinkleXP' }),
    '?orderBy=twinkleXP'
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: '',
      lastUserId: 42,
      lastActive: 1700000000,
      lastTwinkleXP: 250
    }),
    '?lastUserId=42&lastActive=1700000000&lastTwinkleXP=250'
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: 'twinkleXP',
      lastUserId: 42,
      lastActive: null,
      lastTwinkleXP: 0
    }),
    '?orderBy=twinkleXP&lastUserId=42&lastTwinkleXP=0'
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: '',
      lastUserId: 42,
      lastActive: null,
      lastTwinkleXP: undefined
    }),
    '?lastUserId=42'
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: '',
      lastUserId: 42,
      lastActive: 'null',
      lastTwinkleXP: 'undefined'
    }),
    '?lastUserId=42'
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: '',
      lastUserId: 0,
      lastActive: 123,
      lastTwinkleXP: 456
    }),
    ''
  );
  assert.equal(
    buildLoadUsersQueryString({
      orderBy: '',
      lastUserId: 42,
      lastActive: 0,
      lastTwinkleXP: 0
    }),
    '?lastUserId=42&lastActive=0&lastTwinkleXP=0'
  );
});

test('sliceUsersDirectoryPage slices 11-row sentinel pages without mutating input and clears loadMoreButton on <= 10 rows', () => {
  assert.equal(USERS_DIRECTORY_PAGE_SIZE, 10);

  // Full page with 11th bare sentinel row
  const fullWithSentinel = makeProfiles([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  const fullResult = sliceUsersDirectoryPage(fullWithSentinel);
  assert.equal(fullWithSentinel.length, 11, 'must not mutate action.data');
  assert.equal(fullResult.loadMoreButton, true);
  assert.deepEqual(
    fullResult.profiles.map((p) => p.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  );

  // Final page with exactly 10 rows (no sentinel)
  const exactTen = makeProfiles([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const exactTenResult = sliceUsersDirectoryPage(exactTen);
  assert.equal(exactTen.length, 10);
  assert.equal(exactTenResult.loadMoreButton, false);
  assert.deepEqual(
    exactTenResult.profiles.map((p) => p.id),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  );

  // Final page with 3 rows (previously popped row 3 and stayed loadMoreButton=true!)
  const partialFinal = makeProfiles([21, 22, 23]);
  const partialResult = sliceUsersDirectoryPage(partialFinal);
  assert.equal(partialFinal.length, 3);
  assert.equal(partialResult.loadMoreButton, false);
  assert.deepEqual(
    partialResult.profiles.map((p) => p.id),
    [21, 22, 23]
  );
});

test('appendUniqueUsersDirectoryProfiles deduplicates overlapping user IDs without mutating inputs', () => {
  const existing = makeProfiles([10, 9, 8]);
  const incoming = makeProfiles([8, 7, 7, 6]);
  const merged = appendUniqueUsersDirectoryProfiles(existing, incoming);
  assert.deepEqual(
    merged.map((p) => p.id),
    [10, 9, 8, 7, 6]
  );
  assert.equal(existing.length, 3);
  assert.equal(incoming.length, 4);
});
