import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  applyProjectChannelLumineStreamEvent,
  collectTerminalProjectChannelMessageIds,
  reconcileLiveRunsWithMessages
} from '../src/components/Build/ProjectChannel/lumineStreamState';
import { canGroupChatMessages } from '../src/containers/Chat/Message/helpers/messageGrouping';
import type {
  ProjectChannelLiveRunState,
  ProjectChannelMessage
} from '../src/components/Build/ProjectChannel/types';

const viteRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..'
);

test('useProjectChannelLumineStream state machine merges status, Think Hard deltas, tool steps, reply deltas, refresh hydration, and done cleanup', () => {
  const channelId = 900;
  const messageId = 501;

  // 1. Seed from hydrated message.liveRun on page refresh
  const hydratedMsg: ProjectChannelMessage = {
    id: messageId,
    channelId,
    userId: 7,
    username: 'Lemon78717',
    profilePicUrl: null,
    content: 'Working on this now...',
    timeStamp: 1700000000,
    isNotification: false,
    meta: {
      kind: 'lumine_reply',
      origin: 'lumine_agent',
      proposalStatus: 'building',
      approvedByUserId: 7,
      approvedAt: 1700000000,
      sourceMessageId: 500,
      artifactVersionId: null,
      branchBuildId: null,
      runRequestId: 'pc-ask-42-500-abc',
      diffSummary: null,
      cliMeta: null
    },
    votes: {
      upvote_idea: 0,
      playtest_fixed: 0,
      playtest_bug: 0,
      viewerVotes: []
    },
    liveRun: {
      status: 'Thinking hard...',
      phase: 'planning',
      steps: [{ id: 's1', label: 'Read game.js', state: 'active' }],
      thoughtContent: 'Checking physics loop.',
      isThinkingHard: true,
      isThoughtComplete: false,
      replyPreview: ''
    }
  };

  let state: Map<number, ProjectChannelLiveRunState> =
    reconcileLiveRunsWithMessages(new Map(), [hydratedMsg]);
  assert.equal(state.get(messageId)?.thoughtContent, 'Checking physics loop.');
  assert.equal(state.get(messageId)?.isThinkingHard, true);

  // 2. Ignore events for a different channel
  const untouched = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId: 999,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'status',
      status: 'Wrong channel',
      updatedAt: Date.now()
    },
    channelId
  );
  assert.equal(untouched, state);

  // 3. Append linear Think Hard delta with startOffset
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'thought',
      phase: 'working',
      status: 'Thinking hard...',
      thought: {
        content: ' Need smoother drift damping.',
        isDelta: true,
        isComplete: false,
        isThinkingHard: true,
        startOffset: 'Checking physics loop.'.length
      },
      updatedAt: Date.now()
    },
    channelId
  );
  assert.equal(
    state.get(messageId)?.thoughtContent,
    'Checking physics loop. Need smoother drift damping.'
  );
  assert.equal(state.get(messageId)?.phase, 'working');

  // 4. Add a new active tool step -> automatically marks previous active step done
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'tool_step',
      phase: 'working',
      step: {
        id: 's2',
        label: 'Drafting changes in track.ts...',
        toolName: 'edit_file',
        toolPhase: 'apply',
        state: 'active'
      },
      updatedAt: Date.now()
    },
    channelId
  );
  assert.deepEqual(
    state.get(messageId)?.steps.map((s) => [s.id, s.state]),
    [
      ['s1', 'done'],
      ['s2', 'active']
    ]
  );

  // 5. Stream live reply deltas -> completes active step and appends cleanly
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'reply_delta',
      phase: 'saving',
      replyDelta: 'I smoothed the cornering',
      replyStartOffset: 0,
      updatedAt: Date.now()
    },
    channelId
  );
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'reply_delta',
      phase: 'saving',
      replyDelta: ' and boosted drift grip!',
      replyStartOffset: 'I smoothed the cornering'.length,
      updatedAt: Date.now()
    },
    channelId
  );
  assert.equal(
    state.get(messageId)?.replyPreview,
    'I smoothed the cornering and boosted drift grip!'
  );
  assert.equal(state.get(messageId)?.steps[1].state, 'done');

  // 6. Done event removes entry cleanly
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId,
      runRequestId: 'pc-ask-42-500-abc',
      kind: 'done',
      updatedAt: Date.now()
    },
    channelId
  );
  assert.equal(state.has(messageId), false);
});

test('ChatContext stays right in /chat on Ask Lumine, Approve, and Option B without forcing /build navigation', () => {
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const indexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );
  const editorSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Build/Editor/index.tsx'),
    'utf8'
  );

  // Neither ChatContext nor ProjectChannel/index may force navigation with approvedProjectChannelBuild
  assert.doesNotMatch(chatContextSrc, /approvedProjectChannelBuild/);
  assert.doesNotMatch(indexSrc, /approvedProjectChannelBuild/);
  assert.doesNotMatch(editorSrc, /activeApprovedProposalRef/);
  assert.doesNotMatch(editorSrc, /approvedProjectChannelBuild/);

  // Both surfaces subscribe to live streams via useProjectChannelLumineStream
  assert.match(chatContextSrc, /useProjectChannelLumineStream/);
  assert.match(indexSrc, /useProjectChannelLumineStream/);
});

test('regression: founder message 2 minutes after Lumine greeting NEVER groups into Lumine bubble', () => {
  const baseTime = 1766000000;
  const lumineGreetingWithFlag = {
    id: 1001,
    channelId: 900,
    subchannelId: 0,
    subjectId: 0,
    userId: 7, // Same userId as build owner Lemon78717!
    username: 'Lemon78717',
    content: "Hi team! Chat freely here — I'll stay quiet until the creator taps Ask Lumine on a message.",
    timeStamp: baseTime,
    isLoaded: true,
    isLumineSender: true
  };
  const founderHumanMessage = {
    id: 1002,
    channelId: 900,
    subchannelId: 0,
    subjectId: 0,
    userId: 7,
    username: 'Lemon78717',
    content: 'hello',
    timeStamp: baseTime + 120, // 2 minutes later (well inside 5-minute group window)
    isLoaded: true
  };
  const founderFollowUpMessage = {
    id: 1003,
    channelId: 900,
    subchannelId: 0,
    subjectId: 0,
    userId: 7,
    username: 'Lemon78717',
    content: 'ready to test the track?',
    timeStamp: baseTime + 150,
    isLoaded: true
  };

  // Case A: isLumineSender flag on previous message prevents grouping
  assert.equal(
    canGroupChatMessages(lumineGreetingWithFlag, founderHumanMessage),
    false
  );

  // Case B: Even without isLumineSender flag, projectChannelMeta kind prevents grouping
  const lumineWithoutFlag = { ...lumineGreetingWithFlag, isLumineSender: false };
  assert.equal(
    canGroupChatMessages(lumineWithoutFlag, founderHumanMessage, {
      previousProjectMeta: { kind: 'lumine_reply' }
    }),
    false
  );

  // Case C: Lumine reply after founder message also never groups
  assert.equal(
    canGroupChatMessages(founderHumanMessage, lumineGreetingWithFlag),
    false
  );

  // Case D: Two consecutive human messages by founder STILL group normally!
  assert.equal(
    canGroupChatMessages(founderHumanMessage, founderFollowUpMessage),
    true
  );
});

test('visual ruling compliance: LumineLiveActivityCard has zero CSS gradients and scopes all :hover rules', () => {
  const cardSrc = fs.readFileSync(
    path.join(
      viteRoot,
      'src/components/Build/ProjectChannel/LumineLiveActivityCard.tsx'
    ),
    'utf8'
  );
  assert.doesNotMatch(cardSrc, /linear-gradient|radial-gradient|conic-gradient/i);
  const hoverMatches = cardSrc.match(/:hover/g) || [];
  const mediaHoverMatches =
    cardSrc.match(/@media\s*\(hover:\s*hover\)\s*and\s*\(pointer:\s*fine\)/g) || [];
  assert.equal(
    hoverMatches.length,
    mediaHoverMatches.length,
    'Every :hover rule must be wrapped in @media (hover: hover) and (pointer: fine)'
  );
});

test('Gate 2 P1-4 & P2-3: post-cancel late deltas ignored, /chat & InPlacePreviewModal disable Ask Lumine while active, error toast rendered, and studioBridge uses ref', () => {
  const channelId = 900;
  const cancelledMsg: ProjectChannelMessage = {
    id: 777,
    channelId,
    userId: 7,
    username: 'Lemon78717',
    profilePicUrl: null,
    content: 'Cancelled before finishing.',
    timeStamp: 1700000000,
    isNotification: false,
    meta: {
      kind: 'lumine_reply',
      origin: 'lumine_agent',
      proposalStatus: 'dismissed',
      approvedByUserId: 7,
      approvedAt: 1700000000,
      sourceMessageId: 776,
      artifactVersionId: null,
      branchBuildId: null,
      runRequestId: 'pc-ask-42-776-cancelled',
      diffSummary: null,
      cliMeta: null
    },
    votes: { upvote_idea: 0, playtest_fixed: 0, playtest_bug: 0, viewerVotes: [] }
  };

  const terminalIds = collectTerminalProjectChannelMessageIds([cancelledMsg]);
  assert.equal(terminalIds.has(777), true);

  // Late thought / status / reply_delta for cancelled message must NOT resurrect liveRun!
  let state = new Map<number, ProjectChannelLiveRunState>();
  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId: 777,
      runRequestId: 'pc-ask-42-776-cancelled',
      kind: 'thought',
      thought: {
        content: 'Late thought after cancel',
        isDelta: false,
        isComplete: false,
        isThinkingHard: true
      },
      updatedAt: Date.now()
    },
    channelId,
    terminalIds
  );
  assert.equal(state.has(777), false);

  state = applyProjectChannelLumineStreamEvent(
    state,
    {
      channelId,
      buildId: 42,
      messageId: 777,
      runRequestId: 'pc-ask-42-776-cancelled',
      kind: 'reply_delta',
      replyDelta: 'Late reply token',
      replyStartOffset: 0,
      updatedAt: Date.now()
    },
    channelId,
    terminalIds
  );
  assert.equal(state.has(777), false);

  // Structural checks for P1-4 & P2-3
  const msgBodySrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Message/MessageBody/index.tsx'),
    'utf8'
  );
  const inPlaceSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/InPlacePreviewModal.tsx'),
    'utf8'
  );
  const chatContextSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/ChatContext.tsx'),
    'utf8'
  );
  const indexSrc = fs.readFileSync(
    path.join(viteRoot, 'src/components/Build/ProjectChannel/index.tsx'),
    'utf8'
  );

  assert.match(msgBodySrc, /projectChannelChat\.hasActiveLumineRun/);
  assert.match(inPlaceSrc, /activeRunState=\{activeRunState\}/);
  assert.match(chatContextSrc, /data-testid="pc-chat-action-error"/);
  assert.match(chatContextSrc, /activeRunState=\{hasActiveLumineRun \? 'running' : 'idle'\}/);
  assert.match(indexSrc, /studioBridgeRef\.current\?\.onArtifactVersionUpdated/);
  assert.doesNotMatch(
    indexSrc,
    /\[onUnlinked,\s*refreshState,\s*state\?\.link\?\.channelId,\s*studioBridge,\s*surface\]/
  );
});

test('Main and sibling branch progress cannot block Ask or Update in this branch', () => {
  const event = { channelId: 5, messageId: 88, buildId: 9,
    runRequestId: 'one', kind: 'status' as const, status: 'Reading', updatedAt: 123 };
  const empty = new Map();
  const apply = (subchannelId?: number, active = 7) =>
    applyProjectChannelLumineStreamEvent(empty, { ...event, subchannelId }, 5, undefined, active);
  assert.equal(apply(), empty);
  assert.equal(apply(8), empty);
  assert.equal(apply(7, 0), empty);
  assert.equal(apply(7).size, 1);
  assert.equal(apply(undefined, 0).size, 1);
});
