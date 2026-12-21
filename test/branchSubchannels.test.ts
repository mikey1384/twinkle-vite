import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  formatBranchSubchannelSubtitle,
  getMainSubchannelLabel,
  isTeamChatSubchannelChannel,
  partitionSubchannelsForDisplay,
  shouldReportSingleSubchannelError
} from '../src/containers/Chat/LeftMenu/Subchannels/subchannelDisplayHelpers';
import {
  teamChatLumineAccess,
  teamChatLumineChannel
} from '../src/components/Build/ProjectChannel/teamChatLumineAccess';
import {
  beginArmedSendSubmit,
  createInitialTeamChatAskSendState,
  resolveTeamChatArmedRunner,
  toggleArmedState
} from '../src/containers/Chat/Body/MessagesContainer/MessageInput/teamChatAskSendState';
import type { ProjectChannelState } from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function makeTeamState(overrides?: Partial<ProjectChannelState>): ProjectChannelState {
  return {
    build: {
      id: 100,
      title: 'Lantern Woods',
      slug: 'lantern-woods',
      isPublic: true,
      thumbnailUrl: null,
      publishedArtifactVersionId: 12,
      latestVersionNumber: 24,
      ownerId: 10, // Remy
      ownerUsername: 'Remy',
      archivedForumThreadCount: 0
    },
    link: {
      id: 77,
      buildId: 100,
      channelId: 500,
      channelKind: 'studio_private',
      lumineDutyMode: 'owner_only',
      defaultCliAgentId: null,
      legacyChatCutoffId: null,
      createdAt: 1700000000
    },
    channel: {
      id: 500,
      pathId: 5000,
      channelName: 'Lantern Woods Studio',
      memberCount: 3,
      isPrivateGroup: true,
      ownerId: 10
    },
    permissions: {
      role: 'collaborator',
      isFounder: false,
      isCollaborator: true,
      isChannelMember: true,
      canWrite: true,
      canManageLink: false,
      canApproveBuild: false,
      canInvokeLumine: false,
      canUseCliMirror: true
    },
    branchSubchannels: [
      {
        id: 1,
        bindingId: 77,
        rootBuildId: 100,
        branchBuildId: 201,
        channelId: 500,
        subchannelId: 1001,
        path: 'branch-201',
        label: 'Fireflies',
        branchTitle: 'Fireflies',
        branchNumber: 1,
        ownerUserId: 20, // Nia
        ownerUsername: 'Nia',
        ownerProfilePicUrl: null,
        status: 'active',
        contributionStatus: 'draft',
        audienceMode: 'team_all',
        latestVersionNumber: 3,
        isEditable: true,
        canAskLumine: true,
        canSuggestToMain: true,
        createdAt: 1700000000,
        updatedAt: 1700000000,
        archivedAt: 0
      },
      {
        id: 2,
        bindingId: 77,
        rootBuildId: 100,
        branchBuildId: 202,
        channelId: 500,
        subchannelId: 1002,
        path: 'branch-202',
        label: 'Rain sounds',
        branchTitle: 'Rain sounds',
        branchNumber: 2,
        ownerUserId: 30, // Sol
        ownerUsername: 'Sol',
        ownerProfilePicUrl: null,
        status: 'archived',
        contributionStatus: 'merged',
        audienceMode: 'team_all',
        latestVersionNumber: 2,
        isEditable: false,
        canAskLumine: false,
        canSuggestToMain: false,
        createdAt: 1700000000,
        updatedAt: 1700000000,
        archivedAt: 1700001000
      }
    ],
    messages: [],
    credits: [],
    eligibleGroups: [],
    ...overrides
  };
}

test('General preserves Main (Wordle) label and single-subchannel alert, while Team Chat uses Main and suppresses 1-subchannel reportError', () => {
  const generalIsTeam = isTeamChatSubchannelChannel({
    selectedChannelId: 2,
    currentChannel: { id: 2 },
    subchannels: [{ id: 10, path: 'chess', label: 'Chess' }]
  });
  assert.equal(generalIsTeam, false);
  assert.equal(
    getMainSubchannelLabel({ selectedChannelId: 2, isTeamChat: generalIsTeam }),
    'Main (Wordle)'
  );
  assert.equal(
    shouldReportSingleSubchannelError({
      selectedChannelId: 2,
      subchannelCount: 1,
      isTeamChat: generalIsTeam
    }),
    true
  );

  // Team Chat with a single branch subchannel: uses 'Main' and does NOT fire reportError
  const teamSubs = [
    {
      id: 1001,
      path: 'branch-201',
      label: 'Fireflies',
      type: 'build_branch',
      branchSubchannel: {
        id: 1,
        bindingId: 77,
        rootBuildId: 100,
        branchBuildId: 201,
        subchannelId: 1001,
        ownerUserId: 20,
        ownerUsername: 'Nia',
        branchTitle: 'Fireflies',
        branchNumber: 1,
        status: 'active' as const,
        contributionStatus: 'draft',
        audienceMode: 'team_all' as const
      }
    }
  ];
  const teamIsTeam = isTeamChatSubchannelChannel({
    selectedChannelId: 500,
    currentChannel: { id: 500, projectChannel: { buildId: 100 } },
    subchannels: teamSubs
  });
  assert.equal(teamIsTeam, true);
  assert.equal(
    getMainSubchannelLabel({ selectedChannelId: 500, isTeamChat: teamIsTeam }),
    'Main'
  );
  assert.equal(
    shouldReportSingleSubchannelError({
      selectedChannelId: 500,
      subchannelCount: 1,
      isTeamChat: teamIsTeam
    }),
    false
  );
});

test('branch subchannel list partitions active vs collapsible archived branches and formats owner subtitles', () => {
  const activeSub = {
    id: 1001,
    label: 'Fireflies',
    path: 'branch-201',
    branchSubchannel: {
      id: 1,
      bindingId: 77,
      rootBuildId: 100,
      branchBuildId: 201,
      subchannelId: 1001,
      ownerUserId: 20,
      ownerUsername: 'Nia',
      branchTitle: 'Fireflies',
      branchNumber: 1,
      status: 'active' as const,
      contributionStatus: 'draft',
      audienceMode: 'team_all' as const
    }
  };
  const archivedSub = {
    id: 1002,
    label: 'Rain sounds',
    path: 'branch-202',
    branchSubchannel: {
      id: 2,
      bindingId: 77,
      rootBuildId: 100,
      branchBuildId: 202,
      subchannelId: 1002,
      ownerUserId: 30,
      ownerUsername: 'Sol',
      branchTitle: 'Rain sounds',
      branchNumber: 2,
      status: 'archived' as const,
      contributionStatus: 'merged',
      audienceMode: 'team_all' as const
    }
  };

  const { activeSubchannels, archivedBranchSubchannels } =
    partitionSubchannelsForDisplay([activeSub, archivedSub]);
  assert.deepEqual(
    activeSubchannels.map((s) => s.id),
    [1001]
  );
  assert.deepEqual(
    archivedBranchSubchannels.map((s) => s.id),
    [1002]
  );

  assert.equal(
    formatBranchSubchannelSubtitle({
      branchMeta: activeSub.branchSubchannel,
      viewerUserId: 20
    }),
    'Your branch'
  );
  assert.equal(
    formatBranchSubchannelSubtitle({
      branchMeta: activeSub.branchSubchannel,
      viewerUserId: 10
    }),
    'Nia’s branch'
  );
  assert.equal(
    formatBranchSubchannelSubtitle({
      branchMeta: archivedSub.branchSubchannel,
      viewerUserId: 30
    }),
    'Your branch · Merged'
  );
});

test('branch owner Ask Lumine & one-message Send toggle are strictly scoped to own active branch (never Main offers, never founder on teammate branch, never archived)', () => {
  const niaState = makeTeamState();

  // Nia in Fireflies (1001): authorized for her branch 201!
  const niaAccess = teamChatLumineAccess(niaState, 20, 1001);
  assert.ok(niaAccess);
  assert.equal(niaAccess!.buildId, 201);
  assert.equal(niaAccess!.subchannelId, 1001);
  assert.equal(niaAccess!.roomLabel, 'Fireflies');
  assert.equal(niaAccess!.isBranchRoom, true);

  // Nia on Main (0): denied!
  assert.equal(teamChatLumineAccess(niaState, 20, 0), null);
  assert.equal(teamChatLumineChannel(niaState, 20), null);

  // Sol (30) in Nia's Fireflies (1001): denied!
  assert.equal(teamChatLumineAccess(niaState, 30, 1001), null);

  // Sol (30) in his own archived branch (1002): denied!
  assert.equal(teamChatLumineAccess(niaState, 30, 1002), null);

  // Remy (founder, 10) in Nia's Fireflies (1001): denied (never auto-promoted)!
  const remyState = makeTeamState({
    permissions: {
      role: 'founder',
      isFounder: true,
      isCollaborator: false,
      isChannelMember: true,
      canWrite: true,
      canManageLink: true,
      canApproveBuild: true,
      canInvokeLumine: true,
      canUseCliMirror: true
    }
  });
  assert.equal(teamChatLumineAccess(remyState, 10, 1001), null);
  // Remy on Main (0): authorized!
  const remyMainAccess = teamChatLumineAccess(remyState, 10, 0);
  assert.ok(remyMainAccess);
  assert.equal(remyMainAccess!.buildId, 100);
  assert.equal(remyMainAccess!.subchannelId, 0);

  // Branch Send toggle parity: armed Send in Fireflies targets Fireflies & Built-in Lumine (no Main CLI offers)
  const armed = toggleArmedState(createInitialTeamChatAskSendState(), true);
  const runner = resolveTeamChatArmedRunner({
    cliDuty: undefined,
    roomLabel: niaAccess!.roomLabel
  });
  assert.equal(runner.runnerKind, 'builtin');
  assert.match(runner.statusHint, /Fireflies/);
  const submit = beginArmedSendSubmit({
    state: armed,
    text: 'Can you light up the trail with fireflies?',
    channelId: 500,
    subchannelId: 1001,
    runner,
    makeNonce: () => 'branch-nonce-1'
  });
  assert.equal(submit.envelope.armed, true);
  assert.equal(submit.envelope.targetRunner, 'builtin');
  assert.equal(submit.nextState.pendingSubmit?.subchannelId, 1001);
});

test('Subchannels hover styling is touch-safe and MessageBody keeps Main merge controls founder-only', () => {
  const subchannelsSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/LeftMenu/Subchannels/index.tsx'),
    'utf8'
  );
  assert.match(subchannelsSrc, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(subchannelsSrc, /shouldReportSingleSubchannelError\(/);
  assert.match(subchannelsSrc, /getMainSubchannelLabel\(/);

  const messageBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );
  assert.match(messageBodySrc, /useCanAskTeamLumine\(channelId, messageSubchannelId\)/);
  assert.match(messageBodySrc, /isFounder=\{canManageMainSuggestion\}/);
});
