import assert from 'node:assert/strict';
import test from 'node:test';
import {
  homeMode,
  resumeLabel,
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
