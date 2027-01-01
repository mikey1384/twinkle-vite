import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  applyProjectChannelLumineStreamEvent,
  reconcileLiveRunsWithMessages
} from '../src/components/Build/ProjectChannel/lumineStreamState';
import { agentConnectionLabel, agentQueueHint, buildAgentSetup } from '../src/components/Build/ProjectChannel/agentSetup';
import {
  computeClampedPopoverPosition,
  computeLumineCliActiveFromCliDuty,
  resolveLumineSidebarBadgeState
} from '../src/components/Build/ProjectChannel/lumineSidebarBadgeHelpers';
import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage,
  ProjectChannelSidebarSummary
} from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

test('Codex setup uses managed automatic pickup for one verified assignment', () => {
  const setup = buildAgentSetup(2460, 51, 'Codex')!;
  assert.equal(setup.watch, 'npx --yes @stage5/lumine@latest channel watch 2460 --agent-id 51 --codex --notify-codex');
  assert.ok(setup.prompt.includes(setup.watch));
  assert.ok(setup.prompt.includes('channel agents 2460 --json'));
  assert.ok(setup.prompt.includes('isOnline=true'));
  assert.ok(setup.prompt.includes('0.4.31'));
  assert.match(setup.prompt, /CODEX_THREAD_ID/);
  assert.match(setup.prompt, /use a Codex turn/);
  assert.doesNotMatch(setup.prompt, /--exec|--all/);
  assert.equal(buildAgentSetup(0, 51), null);
  assert.equal(buildAgentSetup(2460, Number.NaN), null);
  assert.equal(buildAgentSetup(2460, '5; id' as unknown as number), null);
});

test('other agents keep their provider and support explicit manual listening', () => {
  for (const name of ['Antigravity', 'Gemini CLI', 'Codex; touch x', 'Claude; touch x']) {
    const setup = buildAgentSetup(2460, 51, name)!;
    assert.equal(setup.watch, 'npx --yes @stage5/lumine@latest channel watch 2460 --agent-id 51');
    assert.ok(setup.prompt.includes('--exec'));
    assert.ok(setup.prompt.includes('manual listening'));
    assert.ok(!setup.prompt.includes(name));
    assert.doesNotMatch(setup.prompt, /--codex|--all|--notify-codex|CODEX_THREAD_ID/);
  }
});

test('the terminal fallback never interpolates a custom AI name as an ID', () => {
  for (const name of ['Antigravity', "Claude's $(id) `whoami`", '51 --exec']) {
    assert.equal(buildAgentSetup(42, name as unknown as number), null);
  }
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
  assert.match(
    stripSrc,
    /state\.link &&\s*state\.permissions\.isFounder &&\s*!isBranchRoom \? \(\s*<RunnerSelectorPill/,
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
    runnerPillSrc.includes('if (!isFounder && !isPersonalBranch && !branchNotice && !canOffer) {\n    return null;\n  }'),
    'RunnerSelectorPill requires a founder, an authorized branch owner or an offer entry'
  );

  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  assert.ok(
    chatContextSrc.includes('prev && prev.permissions?.isFounder'),
    'ChatContext must ignore Main cli_agents_updated events for non-founders'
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

test('Lumine sidebar badge resolves states and role-based actions without leaking owner roster to non-owners', () => {
  const onlineAgent = {
    id: 7,
    buildId: 42,
    ownerUserId: 10,
    ownerUsername: 'mikey',
    agentName: 'Claude Code',
    providerLabel: 'Anthropic',
    isEnabled: true,
    isOnline: true,
    activeWatcherCount: 1
  };
  const offlineAgent = {
    ...onlineAgent,
    isOnline: false,
    activeWatcherCount: 0
  };
  const pausedAgent = {
    ...onlineAgent,
    isEnabled: false
  };

  assert.equal(
    computeLumineCliActiveFromCliDuty({ defaultCliAgentId: 7, agents: [onlineAgent] }),
    true
  );
  assert.equal(
    computeLumineCliActiveFromCliDuty({ defaultCliAgentId: 7, agents: [offlineAgent] }),
    false
  );
  assert.equal(
    computeLumineCliActiveFromCliDuty({ defaultCliAgentId: 7, agents: [pausedAgent] }),
    false
  );
  assert.equal(
    computeLumineCliActiveFromCliDuty({ defaultCliAgentId: null, agents: [onlineAgent] }),
    false
  );

  // 1. Owner + active online CLI duty agent -> </> Lumine CLI, opens shared RunnerSelectorPill popover
  const ownerCliSummary: ProjectChannelSidebarSummary = {
    buildId: 42,
    buildTitle: 'Alzebra Studio',
    buildThumbnailUrl: null,
    channelKind: 'linked_group',
    lumineDutyMode: 'manual_cli',
    buildOwnerId: 10,
    lumineCliActive: true,
    cliDuty: {
      defaultCliAgentId: 7,
      agents: [onlineAgent]
    }
  };
  const ownerCli = resolveLumineSidebarBadgeState({
    projectChannel: ownerCliSummary,
    viewerUserId: 10
  });
  assert.equal(ownerCli.isFounder, true);
  assert.equal(ownerCli.lumineCliActive, true);
  assert.equal(ownerCli.isOnline, true);
  assert.equal(ownerCli.label, 'Lumine CLI');
  assert.equal(ownerCli.showCodeIcon, true);
  assert.equal(ownerCli.showChevron, true);
  assert.equal(ownerCli.interaction, 'runner_selector');
  assert.equal(
    ownerCli.tooltip,
    'Powered by Claude Code (Lumine CLI) — click to switch runner'
  );
  assert.equal(ownerCli.cliDuty?.defaultCliAgentId, 7);

  const listener = { ...offlineAgent, activeWatcherCount: 1 };
  assert.match(agentQueueHint(listener), /manual pickup/);
  assert.match(agentQueueHint(offlineAgent), /until your AI connects/);
  assert.equal(agentConnectionLabel(listener), 'Listening only');
  assert.equal(agentConnectionLabel(pausedAgent), 'Paused');
  assert.equal(agentConnectionLabel(onlineAgent), 'Auto-pickup connected');
  const listening = resolveLumineSidebarBadgeState({
    projectChannel: {
      ...ownerCliSummary,
      cliDuty: { defaultCliAgentId: 7, agents: [listener] }
    },
    viewerUserId: 10
  });
  assert.equal(listening.isOnline, false);
  assert.equal(listening.label, 'Listening');
  assert.equal(listening.lumineCliActive, false);

  // Offline default still routes to that assignment, not built-in Lumine.
  const ownerOffline = resolveLumineSidebarBadgeState({
    projectChannel: {
      ...ownerCliSummary,
      lumineCliActive: false,
      cliDuty: { defaultCliAgentId: 7, agents: [offlineAgent] }
    },
    viewerUserId: 10
  });
  assert.equal(ownerOffline.isFounder, true);
  assert.equal(ownerOffline.lumineCliActive, false);
  assert.equal(ownerOffline.isOnline, false);
  assert.equal(ownerOffline.label, 'Offline');
  assert.equal(ownerOffline.showCodeIcon, false);
  assert.equal(ownerOffline.showChevron, true);
  assert.equal(ownerOffline.interaction, 'runner_selector');
  assert.equal(
    ownerOffline.tooltip,
    `${offlineAgent.agentName} · Offline — click to choose who helps`
  );

  // 3. Non-owner + active online CLI duty agent -> </> Lumine CLI, opens CliGuideModal, ZERO roster leak
  const memberCli = resolveLumineSidebarBadgeState({
    projectChannel: {
      buildId: 42,
      buildTitle: 'Alzebra Studio',
      buildThumbnailUrl: null,
      channelKind: 'linked_group',
      lumineDutyMode: 'manual_cli',
      buildOwnerId: 10,
      lumineCliActive: true
    },
    viewerUserId: 99
  });
  assert.equal(memberCli.isFounder, false);
  assert.equal(memberCli.lumineCliActive, true);
  assert.equal(memberCli.label, 'Lumine CLI');
  assert.equal(memberCli.showCodeIcon, true);
  assert.equal(memberCli.showChevron, false);
  assert.equal(memberCli.interaction, 'cli_guide');
  assert.equal(memberCli.tooltip, 'Powered by Lumine CLI — click to learn how');
  assert.equal(memberCli.cliDuty, null);
  assert.equal(memberCli.activeAgentName, null);

  // 4. Non-owner + Built-in Lumine -> non-interactive Studio AI pill
  const memberBuiltin = resolveLumineSidebarBadgeState({
    projectChannel: {
      buildId: 42,
      buildTitle: 'Alzebra Studio',
      buildThumbnailUrl: null,
      channelKind: 'linked_group',
      lumineDutyMode: 'owner_only',
      buildOwnerId: 10,
      lumineCliActive: false
    },
    viewerUserId: 99
  });
  assert.equal(memberBuiltin.isFounder, false);
  assert.equal(memberBuiltin.lumineCliActive, false);
  assert.equal(memberBuiltin.isOnline, true);
  assert.equal(memberBuiltin.label, 'Studio AI');
  assert.equal(memberBuiltin.showCodeIcon, false);
  assert.equal(memberBuiltin.showChevron, false);
  assert.equal(memberBuiltin.interaction, 'static');
  assert.equal(memberBuiltin.tooltip, undefined);
  assert.equal(memberBuiltin.cliDuty, null);
});

test('RunnerSelectorPill popover clamping prevents right-edge clipping on desktop sidebar and horizontal overflow on mobile', () => {
  // Desktop 1280x900 right sidebar badge near right edge
  const desktopPos = computeClampedPopoverPosition({
    anchorRect: {
      top: 190,
      bottom: 214,
      left: 1140,
      right: 1265,
      width: 125,
      height: 24
    },
    viewportWidth: 1280,
    viewportHeight: 900
  });
  assert.ok(desktopPos.left >= 12);
  assert.ok(
    desktopPos.left + desktopPos.width <= 1280 - 12,
    `Desktop popover right edge ${desktopPos.left + desktopPos.width} must stay inside 1268`
  );
  assert.equal(desktopPos.placement, 'bottom');

  // Mobile 390x844 right sidebar badge near right edge
  const mobilePos = computeClampedPopoverPosition({
    anchorRect: {
      top: 160,
      bottom: 184,
      left: 270,
      right: 382,
      width: 112,
      height: 24
    },
    viewportWidth: 390,
    viewportHeight: 844
  });
  assert.ok(mobilePos.left >= 12);
  assert.ok(
    mobilePos.left + mobilePos.width <= 390 - 12,
    `Mobile popover right edge ${mobilePos.left + mobilePos.width} must stay inside 378`
  );

  // Anchor near bottom flips upward cleanly without leaving viewport
  const bottomPos = computeClampedPopoverPosition({
    anchorRect: {
      top: 810,
      bottom: 834,
      left: 1100,
      right: 1240,
      width: 140,
      height: 24
    },
    viewportWidth: 1280,
    viewportHeight: 900
  });
  assert.equal(bottomPos.placement, 'top');
  assert.ok(bottomPos.top >= 12);

  // Mobile anchor with cramped space below (>=260px) but much more space above flips upward
  const crampedMobilePos = computeClampedPopoverPosition({
    anchorRect: {
      top: 530,
      bottom: 554,
      left: 240,
      right: 378,
      width: 138,
      height: 24
    },
    viewportWidth: 390,
    viewportHeight: 844,
    estimatedHeight: 420
  });
  assert.equal(crampedMobilePos.placement, 'top');
  assert.ok(crampedMobilePos.top >= 12);
});

test('Members reuses shared RunnerSelectorPill (portal-positioned), opens CliGuideModal for non-owners, and syncs live lumineCliActive', () => {
  const membersSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/RightMenu/ChatInfo/Members/index.tsx'),
    'utf8'
  );
  assert.ok(membersSrc.includes('<RunnerSelectorPill'));
  assert.ok(membersSrc.includes('resolveLumineSidebarBadgeState'));
  assert.ok(membersSrc.includes('chat-members-lumine-badge'));
  assert.ok(membersSrc.includes('onOpenCliGuide'));
  assert.ok(membersSrc.includes('var(--tw-accent-tint'));

  const runnerPillSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/RunnerSelectorPill.tsx'),
    'utf8'
  );
  assert.ok(runnerPillSrc.includes('createPortal('));
  assert.ok(runnerPillSrc.includes('computeClampedPopoverPosition'));
  assert.ok(runnerPillSrc.includes('position: fixed'));
  assert.ok(
    runnerPillSrc.includes("addEventListener('pointerdown', handleOutside)"),
    'RunnerSelectorPill must use pointerdown for reliable iOS Safari outside-tap dismissal'
  );
  const toggleOpenIdx = runnerPillSrc.indexOf('const toggleOpen = useCallback(');
  const nonFounderReturnIdx = runnerPillSrc.indexOf('if (!isFounder && !isPersonalBranch && !branchNotice && !canOffer) {\n    return null;\n  }');
  assert.ok(
    toggleOpenIdx > 0 && nonFounderReturnIdx > 0 && toggleOpenIdx < nonFounderReturnIdx,
    'RunnerSelectorPill must declare toggleOpen hook before conditional early return (Rules of Hooks)'
  );
  assert.ok(
    runnerPillSrc.includes('if (prevBuildIdRef.current === buildId) return;'),
    'RunnerSelectorPill must reset open/form state when buildId changes'
  );

  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  assert.ok(
    chatContextSrc.includes('setCliGuideState((prev) =>'),
    'ChatContext must reset cliGuideState when unlinked or switching channels'
  );

  const chatSocketSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/containers/App/Header/hooks/useAPISocket/useChatSocket.ts'
    ),
    'utf8'
  );
  assert.ok(chatSocketSrc.includes('lumineCliActive'));

  const chatReducerSrc = fs.readFileSync(
    path.join(viteRoot, 'src/contexts/Chat/reducer.ts'),
    'utf8'
  );
  assert.ok(chatReducerSrc.includes('action.lumineCliActive'));
});

test('Claude Code gets its own automatic pickup, draft-only for teammates', () => {
  for (const name of ['Claude Code', 'claude']) {
    const mine = buildAgentSetup(2460, 51, name)!;
    assert.ok(mine.watch.endsWith('channel watch 2460 --agent-id 51 --claude'));
    assert.equal(mine.automaticName, 'Claude Code');
    assert.match(mine.prompt, /0\.4\.49/);
    assert.doesNotMatch(mine.prompt, /Codex/);
    const offered = buildAgentSetup(2460, 51, name, 'offered')!;
    assert.ok(offered.watch.endsWith('--claude --offered-helper'));
    assert.match(offered.prompt, /never publish/);
  }
});

test('only the owner of the selected editable branch sees their own draft helpers', () => {
  const agent = {
    id: 31, ownerUserId: 12, buildId: 81, isEnabled: true, isOnline: true,
    agentName: 'Codex', offerMode: 'branch_personal', taskScope: 'branch_draft'
  };
  const state: any = {
    link: { buildId: 22, channelId: 47 },
    build: { id: 22, ownerId: 2 },
    permissions: { isCollaborator: true, canWrite: true, isChannelMember: true },
    activeBranch: {
      subchannelId: 4, branchBuildId: 81, ownerUserId: 12, status: 'active',
      isEditable: true, canAskLumine: true
    },
    roomPermissions: {
      subchannelId: 4, branchBuildId: 81, roomOwnerId: 12, isBranchRoom: true,
      targetBuildId: 81, canUseCliRunner: true
    },
    cliDuty: {
      defaultCliAgentId: 32,
      agents: [
        agent, { ...agent, id: 32, buildId: 22, offerMode: 'offered_to_founder' },
        { ...agent, id: 33, ownerUserId: 2 }, { ...agent, id: 34, buildId: 82 },
        { ...agent, id: 35, taskScope: 'main_publish' }
      ]
    }
  };
  function badge(changes = {}, viewerUserId = 12, activeSubchannelId = 4) {
    return resolveLumineSidebarBadgeState({
      viewerUserId, activeSubchannelId, projectChannelState: { ...state, ...changes }
    });
  }
  const owner = badge();
  assert.equal(owner.buildId, 81);
  assert.equal(owner.isPersonalBranch, true);
  assert.equal(owner.isFounder, false);
  assert.equal(owner.interaction, 'runner_selector');
  assert.deepEqual(owner.cliDuty, { defaultCliAgentId: null, agents: [agent] });
  assert.equal(owner.label, 'CLI connected');
  assert.equal(owner.activeAgentName, 'Codex');
  assert.equal(owner.lumineCliActive, true);
  assert.match(owner.tooltip || '', /choose who answers/i);
  const personal = (changes: object) => badge({
    cliDuty: { ...state.cliDuty, agents: [{ ...agent, isOnline: false, ...changes },
      ...state.cliDuty.agents.slice(1)] }
  });
  assert.equal(personal({ activeWatcherCount: 1 }).label, 'Listening');
  assert.equal(personal({ activeWatcherCount: 1 }).lumineCliActive, false);
  assert.equal(personal({ activeWatcherCount: 0 }).label, 'CLI offline');
  assert.equal(personal({ isEnabled: false, isOnline: true }).label, 'CLI paused');
  assert.equal(personal({ buildId: 22, isOnline: true }).label, 'Studio AI');
  assert.equal(badge({ cliDuty: undefined }).label, 'Checking…');
  const failed = resolveLumineSidebarBadgeState({
    viewerUserId: 12, activeSubchannelId: 4, projectChannelState: state,
    branchAgentsFailed: true
  });
  assert.equal(failed.label, 'Check CLI');
  assert.equal(failed.lumineCliActive, false);
  for (const closed of [
    badge({}, 15), badge({ permissions: { isFounder: true } }, 2),
    badge({}, 12, 5), badge({}, 12, 0), badge({ roomPermissions: undefined }),
    badge({ build: { ...state.build, projectKind: 'movie' } }),
    badge({ roomPermissions: { ...state.roomPermissions, canUseCliRunner: false } }),
    badge({ roomPermissions: { ...state.roomPermissions, targetBuildId: 22 } }),
    badge({ activeBranch: { ...state.activeBranch, status: 'archived' } }),
    badge({ activeBranch: { ...state.activeBranch, isEditable: false } })
  ]) {
    assert.equal(closed.isPersonalBranch, false);
    assert.equal(closed.label, 'Studio AI');
    assert.equal(closed.activeAgentName, null);
    assert.equal(closed.cliDuty, null);
  }
});

test('branch setup pins one draft assignment for both automatic and manual clients', () => {
  for (const [preset, flag] of [
    ['Codex', ' --codex'], ['Claude Code', ' --claude'], ['unsafe --all', '']
  ]) {
    const setup = buildAgentSetup(81, 31, preset, 'branch')!;
    assert.equal(setup.draftOnly, true);
    assert.equal(setup.watch,
      'npx --yes @stage5/lumine@latest channel watch --branch 81 --agent-id 31' + flag);
    assert.ok(setup.prompt.includes(setup.watch));
    assert.equal(setup.prompt.split('channel agents --branch 81 --json').length, 3);
    assert.match(setup.prompt, /offerMode=branch_personal and taskScope=branch_draft/);
    assert.match(setup.prompt, /Never publish/);
    assert.doesNotMatch(setup.prompt, /--offered-helper|--notify-codex|--all|project owner/);
  }
});
