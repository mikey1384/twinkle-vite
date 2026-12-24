import assert from 'node:assert/strict';
import test from 'node:test';
import { missionError } from '../src/containers/MissionPage/Main/MissionModule/MemberMission/missionError';

test('a member never sees a server code', () => {
  assert.equal(missionError({ message: 'mission_hidden' }, 'Oops.'), 'This mission is closed right now.');
  assert.equal(missionError({ message: 'mission_not_found' }, 'Oops.'), 'Oops.');
  assert.equal(missionError(undefined, 'Oops.'), 'Oops.');
  assert.equal(missionError({ message: 'Finish the page before this one.' }, 'Oops.'), 'Finish the page before this one.');
});
