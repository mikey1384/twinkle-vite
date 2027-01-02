import assert from 'node:assert/strict';
import test from 'node:test';
import { withoutViewerData } from '../src/contexts/User/viewerData';

// On a shared computer, the next person must not see what the last one knew
// about a member: old usernames, the friendship card, a fresh hover card.
test('the next viewer, also that member themselves, gets none of it', () => {
  const known = {
    knownAs: ['oldbob'],
    identityMarks: { isGrownUp: true, teacherName: '' },
    canOpenFriendshipCard: true,
    profileAppearanceLoadedAt: 1
  };
  const bob = { id: 2, username: 'bob', loaded: true, ...known };
  for (const nextUserId of [undefined, 3, 2]) {
    const left = withoutViewerData({ userObj: { 2: bob } }, nextUserId).userObj[2];
    assert.deepEqual(left, { id: 2, username: 'bob', loaded: false });
  }
});
