import assert from 'node:assert/strict';
import test from 'node:test';
import { teamChatLumineChannel } from '../src/components/Build/ProjectChannel/teamChatLumineAccess';
import type { ProjectChannelState } from '../src/components/Build/ProjectChannel/types';

const project = {
  build: { ownerId: 5 },
  link: { channelId: 123, defaultCliAgentId: 14, lumineDutyMode: 'manual_cli' },
  permissions: { isFounder: true, canInvokeLumine: false }
} as ProjectChannelState;

test('owner retains built-in access with an external default or no CLI', () => {
  assert.equal(teamChatLumineChannel(project, 5), 123);
  assert.equal(teamChatLumineChannel({
    ...project,
    link: { ...project.link!, defaultCliAgentId: null, lumineDutyMode: 'owner_only' }
  }, 5), 123);
});

test('mentions, collaborators, unlinked projects and stale viewers cannot use owner energy', () => {
  const member = {
    ...project,
    permissions: {
      ...project.permissions,
      isFounder: false,
      isCollaborator: true,
      canInvokeLumine: true,
      canWrite: true
    }
  };
  assert.equal(teamChatLumineChannel(member, 7), null);
  assert.equal(teamChatLumineChannel(member, 5), null);
  assert.equal(teamChatLumineChannel(project, 7), null);
  assert.equal(teamChatLumineChannel({ ...project, link: null }, 5), null);
  assert.equal(teamChatLumineChannel(null, 5), null);
});
