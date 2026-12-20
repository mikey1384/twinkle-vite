import assert from 'node:assert/strict';
import test from 'node:test';
import {
  homeMode,
  rememberHomeVisit,
  resumeLabel,
  type TeacherOverview,
  type HomeVisit,
  type RecentVideo
} from '../src/containers/Home/TeacherHome/model';

const home = { search: '', hash: '', state: null };
test('Teacher Home honors the saved default and explicit view without overriding feed links', () => {
  assert.equal(homeMode('community', home), 'community');
  assert.equal(homeMode('teacher', home), 'teacher');
  assert.equal(
    homeMode('community', { ...home, search: '?home=teacher' }),
    'teacher'
  );
  assert.equal(
    homeMode('teacher', { ...home, search: '?home=community' }),
    'community'
  );
  for (const entry of [
    { hash: '#post' },
    { state: { action: 'reply' } },
    { search: '?feed=42' }
  ]) {
    assert.equal(homeMode('teacher', { ...home, ...entry }), 'community');
  }
});

test('Resume describes a substantial saved position and hides invalid or almost-finished progress', () => {
  const item: RecentVideo = {
    id: 1,
    title: 'Lesson',
    content: 'test',
    timeStamp: 1,
    totalTime: 600,
    currentTime: 122.9
  };
  assert.equal(resumeLabel(item), '2:02');
  for (const currentTime of [0, 14, 590, 620, NaN]) {
    assert.equal(resumeLabel({ ...item, currentTime }), '');
  }
});

test('Incidental route metadata leaves the saved or explicit Home choice intact', () => {
  const entry = {
    ...home,
    state: { from: '/videos/1' },
    search: '?utm_source=teacher'
  };
  assert.equal(homeMode('teacher', entry), 'teacher');
  assert.equal(
    homeMode('community', { ...entry, search: '?utm_source=t&home=teacher' }),
    'teacher'
  );
  for (const state of [
    { homeFeedActionIntent: {} },
    { homeFeedNavigation: {} }
  ]) {
    assert.equal(homeMode('teacher', { ...home, state }), 'community');
  }
});

test('Back preserves the previous default and picker only for the original viewer and visit', () => {
  const data: TeacherOverview = {
    eligible: true,
    homePreference: 'teacher',
    recentVideos: []
  };
  const first: HomeVisit = {
    key: 'original',
    mode: 'teacher',
    videoScroll: { current: 420, ids: [1, 2] }
  };
  const session = rememberHomeVisit(null, 5, data, first);
  const other = { key: 'feed', mode: 'community', videoScroll: null } as const;
  const changed = rememberHomeVisit(
    session,
    5,
    { ...data, homePreference: 'community' },
    other
  );
  assert.deepEqual(changed.visits, [other, first]);
  assert.deepEqual(rememberHomeVisit(changed, 6, data, other).visits, [other]);
  const closed = rememberHomeVisit(changed, 5, data, {
    ...first,
    videoScroll: null
  });
  assert.deepEqual(closed.visits, [{ ...first, videoScroll: null }, other]);
});
