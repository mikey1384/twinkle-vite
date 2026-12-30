import assert from 'node:assert/strict';
import test from 'node:test';
import { launched } from '../src/containers/MissionPage/Main/MissionModule/MemberMission/api';
import { missionError } from '../src/containers/MissionPage/Main/MissionModule/MemberMission/missionError';

test('a member never sees a server code', () => {
  assert.equal(missionError({ message: 'mission_hidden' }, 'Oops.'), 'This mission is closed right now.');
  assert.equal(missionError({ message: 'mission_not_found' }, 'Oops.'), 'Oops.');
  assert.equal(missionError(undefined, 'Oops.'), 'Oops.');
  assert.equal(missionError({ isTransportError: true, message: 'Network Error' }, 'Try again.'), 'Try again.');
  assert.equal(missionError({ message: 'Finish the page before this one.' }, 'Oops.'), 'Finish the page before this one.');
});

test('only a public app with a live version skips the plan note', () => {
  assert.equal(launched(), false);
  assert.equal(launched({ isPublic: 0, publishedArtifactVersionId: 9 }), false);
  assert.equal(launched({ isPublic: true, publishedArtifactVersionId: null }), false);
  assert.equal(launched({ isPublic: 1, publishedArtifactVersionId: 9 }), true);
});
