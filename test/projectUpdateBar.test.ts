import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canUpdateFromChat,
  hasUnpublishedVersion,
  projectUpdateCopy
} from '../src/components/Build/ProjectChannel/projectUpdate';

function room(overrides: any = {}): any {
  return {
    build: { id: 2, isPublic: true, projectKind: null, ...overrides.build },
    link: { channelId: 9 },
    permissions: { isFounder: true, ...overrides.permissions },
    ...overrides.state
  };
}

test('only the owner or CEO updates a live app, and only from Main', () => {
  assert.equal(canUpdateFromChat(room()), true);
  const member = { isFounder: false };
  assert.equal(canUpdateFromChat(room({ permissions: member })), false);
  assert.equal(
    canUpdateFromChat(room({ permissions: { ...member, isCeo: true } })),
    true
  );
  assert.equal(canUpdateFromChat(room(), 4), false);
  assert.equal(
    canUpdateFromChat(room({ state: { activeBranch: { subchannelId: 4 } } })),
    false
  );
  assert.equal(canUpdateFromChat(room({ build: { isPublic: false } })), false);
  assert.equal(
    canUpdateFromChat(room({ build: { projectKind: 'movie' } })),
    false
  );
  assert.equal(canUpdateFromChat(room({ state: { link: null } })), false);
});

test('the bar needs a saved version that is not the live one', () => {
  const at = (sourceVersionId: number, state: any = 'needs_review'): any => ({
    sourceVersionId,
    state
  });
  assert.equal(hasUnpublishedVersion(null, 405), false);
  assert.equal(hasUnpublishedVersion(at(0), 405), false);
  assert.equal(hasUnpublishedVersion(at(405), 405), false);
  assert.equal(hasUnpublishedVersion(at(406), 405), true);
  // An app without rewards answers "removed" for every saved version.
  assert.equal(hasUnpublishedVersion(at(406, 'removed'), 405), true);
  // The settings already know the new version is live; the room will hear.
  assert.equal(hasUnpublishedVersion(at(406, 'published'), 405), false);
});

test('a waiting update says what stays live', () => {
  assert.match(
    projectUpdateCopy({ approvalRequested: true, label: '' }).description,
    /stays live/
  );
  assert.equal(
    projectUpdateCopy({ approvalRequested: false, label: 'Update App' }).title,
    'Update ready'
  );
});
