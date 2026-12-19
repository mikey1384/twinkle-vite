import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  applyProjectChannelLumineStreamEvent,
  reconcileLiveRunsWithMessages
} from '../src/components/Build/ProjectChannel/lumineStreamState';
import { buildWatchCommand } from '../src/components/Build/ProjectChannel/RunnerSelectorPill';
import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage
} from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

test('buildWatchCommand formats POSIX single-quoted watch command immune to shell expansion', () => {
  assert.equal(
    buildWatchCommand(42, 'Antigravity'),
    "lumine channel watch 42 --agent 'Antigravity'"
  );
  assert.equal(
    buildWatchCommand(42, "Claude's $(id) `whoami`"),
    "lumine channel watch 42 --agent 'Claude'\\''s $(id) `whoami`'"
  );
});

test('CLI task live-stream events reuse project_channel_lumine_stream cleanly from queued -> tool_step -> thinking -> reply_delta -> done', () => {
  const channelId = 900;
  const messageId = 701;

  const queuedMsg: ProjectChannelMessage = {
    id: messageId,
    channelId,
    userId: 10,
    username: 'mikey',
    profilePicUrl: null,
    content: 'Working on this now...',
    timeStamp: 1_800_000_000,
    isNotification: false,
    meta: {
      kind: 'lumine_reply',
      origin: 'lumine_cli',
      proposalStatus: 'building',
      approvedByUserId: 10,
      approvedAt: 1_800_000_000,
      sourceMessageId: 700,
      artifactVersionId: null,
      branchBuildId: null,
      runRequestId: 'pc-cli-42-700-abc',
      diffSummary: null,
      cliMeta: {
        taskId: 501,
        agentId: 7,
        agentLabel: 'Antigravity',
        ownerUsername: 'mikey',
        taskStatus: 'queued',
        isAgentOnline: true
      }
    },
    votes: {
      upvote_idea: 0,
      playtest_fixed: 0,
      playtest_bug: 0,
      viewerVotes: []
    },
    liveRun: {
      status: 'Queued for Antigravity (mikey) · Online',
      phase: 'planning',
      steps: [],
      thoughtContent: '',
      isThinkingHard: false,
      isThoughtComplete: false,
      replyPreview: ''
    }
  };

  let state = reconcileLiveRunsWithMessages(new Map(), [queuedMsg]);
  assert.equal(
    state.get(messageId)?.status,
    'Queued for Antigravity (mikey) · Online'
  );

  // Claimed + tool step + thought + reply delta
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-cli-42-700-abc',
      kind: 'tool_step',
      phase: 'working',
      step: {
        id: 'cli-step-1',
        label: 'Drafting changes in game.js...',
        toolName: 'edit_file',
        toolPhase: 'apply',
        state: 'active'
      },
      updatedAt: 1_800_000_005
    },
    channelId
  );
  assert.equal(state.get(messageId)?.steps.length, 1);
  assert.equal(state.get(messageId)?.phase, 'working');

  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-cli-42-700-abc',
      kind: 'reply_delta',
      phase: 'saving',
      replyDelta: 'Added double-jump and saved v14!',
      updatedAt: 1_800_000_010
    },
    channelId
  );
  assert.equal(
    state.get(messageId)?.replyPreview,
    'Added double-jump and saved v14!'
  );
  assert.equal(state.get(messageId)?.steps[0].state, 'done');

  // Terminal done removes liveRun cleanly
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-cli-42-700-abc',
      kind: 'done',
      updatedAt: 1_800_000_012
    },
    channelId
  );
  assert.equal(state.has(messageId), false);
});

test('Frontend enforces single Lumine persona in Members, owner-only RunnerSelectorPill, clickable via Lumine CLI badge for all viewers, and same-origin Lumine avatar', () => {
  const stripSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectStrip.tsx'),
    'utf8'
  );
  assert.ok(stripSrc.includes('<RunnerSelectorPill'));
  assert.ok(
    stripSrc.includes('state.link && state.permissions.isFounder'),
    'ProjectStrip must render RunnerSelectorPill ONLY for the project owner (isFounder)'
  );

  const rowSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ProjectMessageRow.tsx'),
    'utf8'
  );
  const bodySrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/ProjectChannelLumineBody.tsx'
    ),
    'utf8'
  );
  assert.ok(rowSrc.includes('<AskLumineSplitButton'));
  assert.ok(bodySrc.includes('Run with Built-In Lumine instead'));
  assert.ok(
    bodySrc.includes('isFounder &&') && bodySrc.includes('onFallbackCliTask'),
    'CLI fallback button must remain founder-only'
  );
  assert.ok(rowSrc.includes('via Lumine CLI'));
  assert.ok(rowSrc.includes('onClick={() => onOpenCliGuide(agentLabel)}'));

  const messageBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );
  assert.ok(messageBodySrc.includes('<AskLumineSplitButton'));
  assert.ok(messageBodySrc.includes('via Lumine CLI'));
  assert.ok(
    messageBodySrc.includes('projectChannelChat.onOpenCliGuide(cliAgentLabel)'),
    'MessageBody via Lumine CLI badge must stay clickable for all viewers to open CliGuideModal'
  );

  const membersSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/RightMenu/ChatInfo/Members/index.tsx'),
    'utf8'
  );
  assert.ok(membersSrc.includes('chat-members-lumine-row'));
  assert.ok(membersSrc.includes('LUMINE_AVATAR_URL'));
  assert.ok(membersSrc.includes('handleLumineAvatarError'));
  assert.ok(
    !membersSrc.includes('AssignedCliAgentsRows'),
    'Members sidebar must NOT render separate external CLI agent rows — duty agent assumes Lumine role'
  );
  assert.ok(
    !membersSrc.includes('chat-members-cli-agent-'),
    'Members sidebar must NOT include chat-members-cli-agent-* rows'
  );

  const avatarStat = fs.statSync(
    path.join(viteRoot, 'public/img/lumine-avatar.jpg')
  );
  assert.ok(
    avatarStat.size > 5_000 && avatarStat.size < 150_000,
    `Same-origin public/img/lumine-avatar.jpg must exist and be lightweight (got ${avatarStat.size} bytes)`
  );

  const requestHelperIndex = fs.readFileSync(
    path.join(viteRoot, 'src/contexts/requestHelpers/index.ts'),
    'utf8'
  );
  for (const helper of [
    'loadBuildChannelCliAgents',
    'assignBuildChannelCliAgent',
    'updateBuildChannelCliAgent',
    'removeBuildChannelCliAgent',
    'setBuildChannelDefaultRunner',
    'fallbackBuildChannelCliTask',
    'cancelBuildChannelCliTask'
  ]) {
    assert.ok(requestHelperIndex.includes(helper), `Missing ${helper}`);
  }

  const runnerPillSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/RunnerSelectorPill.tsx'),
    'utf8'
  );
  assert.ok(
    runnerPillSrc.includes('setSetAsDefault(isFounder)'),
    'RunnerSelectorPill must sync setAsDefault when isFounder changes'
  );
  assert.ok(
    runnerPillSrc.includes('if (!isFounder) {\n    return null;\n  }'),
    'RunnerSelectorPill must defensively return null when !isFounder'
  );

  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  assert.ok(
    chatContextSrc.includes('prev && prev.permissions?.isFounder'),
    'ChatContext must ignore cli_agents_updated events for non-founders'
  );

  const projectChannelIndexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  assert.ok(
    projectChannelIndexSrc.includes('prev && prev.permissions?.isFounder'),
    'ProjectChannel must ignore cli_agents_updated events for non-founders'
  );

  // Type shape sanity check for cliDuty
  const sampleDuty: ProjectChannelCliDutySummary = {
    defaultCliAgentId: 7,
    agents: [
      {
        id: 7,
        buildId: 42,
        ownerUserId: 10,
        ownerUsername: 'mikey',
        agentName: 'Antigravity',
        providerLabel: 'Google',
        dailyTaskLimit: 20,
        tasksUsedToday: 3,
        isEnabled: true,
        isOnline: true,
        activeWatcherCount: 1
      }
    ]
  };
  assert.equal(sampleDuty.agents[0].agentName, 'Antigravity');
});
