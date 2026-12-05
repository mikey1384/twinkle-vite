import assert from 'node:assert/strict';
import test from 'node:test';
import {
  describeReachWeekChange,
  formatReachDate,
  formatReachDayShort,
  formatReachRange,
  reachShareUrl,
  resolveBuildRuntimeEntrySource
} from '../src/helpers/buildReach';

const base = {
  landingPath: '/app/42',
  currentPath: '/app/42',
  currentHost: 'www.twin-kle.com',
  navigationType: 'navigate'
};

test('a tab that opened straight onto the app from outside counts as an outside link', () => {
  for (const referrer of [
    'https://discord.com/channels/1/2',
    'https://www.google.com/',
    'https://talk.kakao.com/',
    'https://skydash.lumine.app/'
  ]) {
    assert.equal(
      resolveBuildRuntimeEntrySource({ ...base, landingReferrer: referrer }),
      'external',
      referrer
    );
  }
});

test('no referrer is never guessed as outside (Twinkle’s own new-tab links strip it)', () => {
  assert.equal(resolveBuildRuntimeEntrySource({ ...base, landingReferrer: '' }), '');
});

test('moving around inside Twinkle, or reloading, is a visit inside Twinkle', () => {
  for (const referrer of [
    'https://www.twin-kle.com/build',
    'https://twin-kle.com/',
    'https://www.twinkle.network/',
    'http://localhost:3000/'
  ]) {
    assert.equal(resolveBuildRuntimeEntrySource({ ...base, landingReferrer: referrer }), '', referrer);
  }
  // the tab landed somewhere else first, then navigated to the app
  assert.equal(
    resolveBuildRuntimeEntrySource({
      ...base,
      landingPath: '/',
      landingReferrer: 'https://discord.com/'
    }),
    ''
  );
  // a reload or restored tab is not a new arrival, even with an outside referrer
  for (const navigationType of ['reload', 'back_forward', 'prerender']) {
    assert.equal(
      resolveBuildRuntimeEntrySource({
        ...base,
        landingReferrer: 'https://discord.com/',
        navigationType
      }),
      '',
      navigationType
    );
  }
  assert.equal(
    resolveBuildRuntimeEntrySource({ ...base, landingReferrer: 'not a url' }),
    ''
  );
});

test('week change copy is plain and honest', () => {
  assert.deepEqual(describeReachWeekChange({ thisWeek: 0, previousWeek: 0, percent: null }), {
    text: 'No visits yet',
    tone: 'same'
  });
  assert.deepEqual(describeReachWeekChange({ thisWeek: 5, previousWeek: 0, percent: null }), {
    text: 'More than last week',
    tone: 'new'
  });
  // rounds to 0%: the count instead
  assert.deepEqual(describeReachWeekChange({ thisWeek: 1001, previousWeek: 1000, percent: 0 }), {
    text: 'Up 1 from last week',
    tone: 'up'
  });
  assert.deepEqual(describeReachWeekChange({ thisWeek: 13, previousWeek: 4, percent: 225 }), {
    text: 'Up 225% from last week',
    tone: 'up'
  });
  assert.deepEqual(describeReachWeekChange({ thisWeek: 3, previousWeek: 6, percent: -50 }), {
    text: 'Down 50% from last week',
    tone: 'down'
  });
  assert.deepEqual(describeReachWeekChange({ thisWeek: 6, previousWeek: 6, percent: 0 }), {
    text: 'Same as last week',
    tone: 'same'
  });
});

test('server UTC day keys are labelled in UTC', () => {
  assert.equal(formatReachDayShort('2026-12-05'), 'Sat');
  assert.equal(formatReachDate('2026-12-05'), 'Dec 5');
  assert.equal(formatReachRange('2026-11-29', '2026-12-05'), 'Nov 29 – Dec 5');
  assert.equal(formatReachRange('2026-12-01', '2026-12-07'), 'Dec 1–7');
  assert.equal(formatReachDate('bad'), '');
});

test('share link: the app’s own address, else its Twinkle page', () => {
  assert.equal(
    reachShareUrl({ shareUrl: 'https://skydash.lumine.app/', appPath: '/app/42', origin: 'https://www.twin-kle.com' }),
    'https://skydash.lumine.app/'
  );
  assert.equal(
    reachShareUrl({ shareUrl: null, appPath: '/app/42', origin: 'https://www.twin-kle.com/' }),
    'https://www.twin-kle.com/app/42'
  );
});
