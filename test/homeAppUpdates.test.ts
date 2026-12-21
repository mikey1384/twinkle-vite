import assert from 'node:assert/strict';
import test from 'node:test';
import { getHomeAppUpdateLabel } from '../src/helpers/homeDailyStacks';

const release = {
  contentType: 'build',
  feedActivityType: 'buildUpdate',
  appUpdateCount: 4,
  timeStamp: Date.parse('2026-12-20T15:00:00Z') / 1000
};

test('Home dates app updates by the original Korea release day across month and year boundaries', () => {
  for (const [instant, expected] of [
    ['2026-12-20T15:00:00Z', 'Dec 21'],
    ['2026-12-30T15:00:00Z', 'Dec 31'],
    ['2026-12-31T14:59:59Z', 'Dec 31'],
    ['2026-12-31T15:00:00Z', 'Jan 1'],
    ['2028-02-29T14:59:59Z', 'Feb 29'],
    ['2028-02-29T15:00:00Z', 'Mar 1']
  ]) {
    const timeStamp = Date.parse(instant) / 1000;
    assert.equal(
      getHomeAppUpdateLabel({ ...release, timeStamp, lastInteraction: timeStamp + 86400 }),
      `4 updates on ${expected}`
    );
  }
});

test('launch-day updates preserve singular and plural counts without assigning a version', () => {
  const launch = { ...release, feedActivityType: '' };
  assert.equal(getHomeAppUpdateLabel(launch), '4 updates on launch day');
  assert.equal(getHomeAppUpdateLabel({ ...launch, appUpdateCount: 1 }), '1 update on launch day');
  assert.equal(getHomeAppUpdateLabel({ ...release, timeStamp: null }), '4 updates');
  assert.equal(getHomeAppUpdateLabel({ ...release, timeStamp: 'invalid' }), '4 updates');
});

test('only marked app releases and launches have an update summary', () => {
  for (const appUpdateCount of [undefined, 0, -1, 1.5]) {
    assert.equal(getHomeAppUpdateLabel({ ...release, appUpdateCount }), undefined);
  }
  assert.equal(getHomeAppUpdateLabel({ ...release, contentType: 'comment' }), undefined);
  assert.equal(getHomeAppUpdateLabel({ ...release, feedActivityType: 'buildFork' }), undefined);
});
