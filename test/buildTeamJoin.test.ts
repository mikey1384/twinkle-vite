import assert from 'node:assert/strict';
import test from 'node:test';
import {
  confirmedTeamJoin,
  getBuildTeamAction,
  teamJoinPolicy
} from '../src/helpers/buildProjectHelpers';
import {
  normalizeBuildSummary,
  patchBuildSummaryMap
} from '../src/helpers/buildSummaryHelpers';

const base = {
  id: 10,
  userId: 8,
  isPublic: true,
  viewerStateUserId: 9,
  contributionAccess: 'open_team'
};
function action(overrides: Record<string, unknown> = {}, viewer = 9) {
  return getBuildTeamAction(
    normalizeBuildSummary({ ...base, ...overrides }),
    viewer
  );
}

test('public team entry and standalone forking are independent and require opt-in', () => {
  for (const collaborationMode of ['private', 'open_source']) {
    assert.equal(action({ collaborationMode }).label, 'Join team');
    for (const contributionAccess of [undefined, 'anyone', 'invite_only']) {
      assert.equal(teamJoinPolicy(contributionAccess), 'invite_only');
      assert.equal(
        action({ collaborationMode, contributionAccess }).label,
        'Ask to join'
      );
    }
  }
  assert.equal(action({ isPublic: false }).canJoin, false);
  assert.equal(action({ contributionRootBuildId: 100 }).canJoin, false);
});

test('pending requests can join when the owner opens the team, invitations retain their acceptance flow', () => {
  const pending = { viewerCollaborationRequest: { id: 7, status: 'pending' } };
  assert.equal(action(pending).canJoin, true);
  assert.equal(
    action({ ...pending, contributionAccess: 'invite_only' }).label,
    'Request sent'
  );
  const invite = action({
    viewerCollaborationRequest: { id: 7, inviteId: 44, status: 'invited' }
  });
  assert.equal(invite.canJoin, false);
  assert.equal(invite.request?.inviteId, 44);
  assert.equal(invite.label, 'Join team');
});

test('closed entry preserves existing membership, which never carries to another viewer', () => {
  const member = {
    hasActiveContributionInvite: true,
    contributionAccess: 'invite_only'
  };
  assert.equal(action(member).label, 'Open workspace');
  assert.equal(action(member, 13).label, 'Ask to join');
  assert.equal(action(member, 0).label, 'Ask to join');
});

test('only confirmed active team joins open a workspace and late requests cannot undo them', () => {
  const result = {
    success: true,
    hasActiveContributionInvite: true,
    request: { id: 8, status: 'accepted' }
  };
  assert.equal(confirmedTeamJoin(result), true);
  assert.equal(confirmedTeamJoin({ ...result, request: null }), false);
  assert.equal(
    confirmedTeamJoin({ ...result, request: { status: 'pending' } }),
    false
  );
  assert.equal(
    confirmedTeamJoin({ ...result, hasActiveContributionInvite: false }),
    false
  );
  const map = patchBuildSummaryMap({ 10: normalizeBuildSummary(base)! }, 10, {
    viewerCollaborationRequest: result.request,
    viewerCollaborationEventTimeMs: 200,
    hasActiveContributionInvite: true
  });
  const stale = patchBuildSummaryMap(map, 10, {
    viewerCollaborationRequest: null,
    viewerCollaborationEventTimeMs: 100,
    hasActiveContributionInvite: false
  });
  assert.equal(getBuildTeamAction(stale[10], 9).label, 'Open workspace');
});
