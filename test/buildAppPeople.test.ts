import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ceoSaveErrorText,
  getAppPeople,
  teamSizeText,
  type BuildCeo
} from '../src/helpers/buildCeo';
import useWorkspaceCommunicationActions from '../src/containers/Build/Editor/hooks/useWorkspaceCommunicationActions';

const ceo: BuildCeo = {
  userId: 7,
  username: 'mina',
  canPublish: true,
  canMerge: true
};

test('on Main the app belongs to the build’s owner', () => {
  const people = getAppPeople({ id: 10, userId: 5, username: 'amy' }, 5);
  assert.deepEqual(people, {
    rootBuildId: 10,
    onBranch: false,
    ownerUserId: 5,
    ownerUsername: 'amy',
    ownerProfilePicUrl: '',
    viewerIsOwner: true
  });
  assert.equal(getAppPeople({ id: 10, userId: 5 }, 7).viewerIsOwner, false);
  assert.equal(getAppPeople({ id: 10, userId: 5 }, null).viewerIsOwner, false);
});

test('on a branch the app is Main, and its owner is not the branch’s', () => {
  const branch = {
    id: 20,
    userId: 7,
    username: 'mina',
    contributionRootBuildId: 10,
    rootBuildUserId: 5,
    rootBuildUsername: 'amy'
  };
  const seenByAppOwner = getAppPeople(branch, 5);
  assert.equal(seenByAppOwner.rootBuildId, 10);
  assert.equal(seenByAppOwner.onBranch, true);
  assert.equal(seenByAppOwner.ownerUsername, 'amy');
  assert.equal(seenByAppOwner.viewerIsOwner, true);
  // Owning the branch gives no say over who runs the app.
  assert.equal(getAppPeople(branch, 7).viewerIsOwner, false);
  // Nor does a branch whose app owner isn't known.
  assert.equal(
    getAppPeople({ ...branch, rootBuildUserId: null }, 0).viewerIsOwner,
    false
  );
});

test('the team line counts who joined and who is only invited', () => {
  assert.equal(teamSizeText([], null), 'No teammates yet');
  assert.equal(teamSizeText([{ acceptedAt: 0 }], null), 'No teammates yet · 1 invited');
  assert.equal(teamSizeText([{ acceptedAt: 1 }], null), '1 teammate');
  assert.equal(teamSizeText([{ acceptedAt: 1 }], ceo), '');
  assert.equal(
    teamSizeText([{ acceptedAt: 1 }, { acceptedAt: 1 }, { acceptedAt: 0 }], ceo),
    '1 other teammate · 1 invited'
  );
});

test('a CEO change that fails says what to do next', () => {
  assert.match(
    ceoSaveErrorText({ status: 500, message: 'Network Error', isTransportError: true }),
    /Check your connection/
  );
  assert.equal(
    ceoSaveErrorText({ status: 500, message: 'Internal server error' }),
    'That didn’t save. Please try again.'
  );
  assert.match(
    ceoSaveErrorText({ status: 409, code: 'ceo_not_teammate', message: 'x' }),
    /aren’t on the team/
  );
  assert.equal(
    ceoSaveErrorText({ status: 409, message: 'The CEO changed. Refresh and try again.' }),
    'The CEO changed. Refresh and try again.'
  );
});

test('a CEO saved on one app never lands on the app opened since', () => {
  const applied: any[] = [];
  let latest: any = { id: 1, title: 'A', ceo: null };
  const { handleBuildCollaborationPatch } = useWorkspaceCommunicationActions({
    getLatestBuild: () => latest,
    applyBuildUpdate: (build: any) => applied.push(build)
  } as any);
  handleBuildCollaborationPatch({ ceo: { userId: 7 } }, 1);
  latest = { id: 2, title: 'B', ceo: null };
  handleBuildCollaborationPatch({ ceo: { userId: 7 } }, 1);
  assert.deepEqual(applied, [{ id: 1, title: 'A', ceo: { userId: 7 } }]);
});
