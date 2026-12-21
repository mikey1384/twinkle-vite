import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  applyAskSendPostFailure,
  applyAskSendRetryResult,
  applyAskSendServerAck,
  beginArmedSendSubmit,
  createInitialTeamChatAskSendState,
  isReplyTargetLumineMessage,
  resolveTeamChatArmedRunner,
  toggleArmedState
} from '../src/containers/Chat/Body/MessagesContainer/MessageInput/teamChatAskSendState';
import {
  getComposerActionCount,
  getComposerLayout
} from '../src/containers/Chat/Body/MessagesContainer/MessageInput/composerLayout';
import { teamChatLumineAccess } from '../src/components/Build/ProjectChannel/teamChatLumineAccess';

const viteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('composer Ask Lumine toggle defaults OFF, toggles cleanly, and auto-disarms on direct reply to Lumine', () => {
  const initial = createInitialTeamChatAskSendState();
  assert.equal(initial.armed, false);
  assert.equal(initial.pendingSubmit, null);
  assert.equal(initial.failedDispatch, null);

  const armed = toggleArmedState(initial, true);
  assert.equal(armed.armed, true);

  const disarmed = toggleArmedState(armed, true);
  assert.equal(disarmed.armed, false);

  // When not permitted (non-owner or direct reply to Lumine), toggle stays OFF
  const blocked = toggleArmedState(armed, false);
  assert.equal(blocked.armed, false);

  // Direct reply detection
  const messagesById = new Map<number, any>([
    [
      10,
      {
        id: 10,
        meta: { kind: 'lumine_reply', origin: 'lumine_agent' }
      }
    ],
    [
      11,
      {
        id: 11,
        meta: null
      }
    ]
  ]);
  assert.equal(isReplyTargetLumineMessage({ id: 10 }, messagesById), true);
  assert.equal(isReplyTargetLumineMessage({ id: 11 }, messagesById), false);
});

test('armed toggle is consumed ONLY on matching server ack, preserves draft + armed switch on post failure, and reuses clientNonce on retry', () => {
  let state = toggleArmedState(createInitialTeamChatAskSendState(), true);
  const runner = resolveTeamChatArmedRunner({
    cliDuty: {
      defaultCliAgentId: 7,
      agents: [
        {
          id: 7,
          buildId: 42,
          ownerUserId: 100,
          ownerUsername: 'Remy',
          agentName: 'Codex',
          providerLabel: 'Codex',
          isEnabled: true,
          isOnline: true,
          activeWatcherCount: 1
        }
      ]
    },
    roomLabel: 'Main'
  });
  assert.equal(runner.runnerKind, 'cli');
  assert.equal(runner.targetAgentId, 7);
  assert.match(runner.statusHint, /Codex/);
  assert.match(runner.statusHint, /Main/);

  let nonceSeq = 0;
  const makeNonce = () => `nonce-${++nonceSeq}`;

  // 1. Begin armed submit (Enter and Send both go through this exact state step)
  const firstSubmit = beginArmedSendSubmit({
    state,
    text: 'Which of those two views helps new racers?',
    channelId: 900,
    subchannelId: 0,
    runner,
    makeNonce
  });
  state = firstSubmit.nextState;
  assert.equal(firstSubmit.envelope.clientNonce, 'nonce-1');
  assert.equal(firstSubmit.envelope.armed, true);
  assert.equal(firstSubmit.envelope.targetRunner, 'cli');
  assert.equal(firstSubmit.envelope.targetAgentId, 7);
  // Still armed until confirmed server ack arrives!
  assert.equal(state.armed, true);

  // 2. Unrelated/mismatched ack does NOT consume armed toggle
  const mismatchedAck = applyAskSendServerAck({
    state,
    clientNonce: 'some-other-nonce',
    messageId: 999,
    receipt: null
  });
  assert.equal(mismatchedAck.consumedArmed, false);
  assert.equal(mismatchedAck.nextState.armed, true);

  // 3. Definite post failure preserves armed=true AND pendingSubmit.clientNonce!
  state = applyAskSendPostFailure({
    state,
    clientNonce: 'nonce-1',
    errorMessage: 'Network offline'
  });
  assert.equal(state.armed, true);
  assert.equal(state.pendingSubmit?.clientNonce, 'nonce-1');
  assert.equal(state.postFailureNotice, 'Network offline');

  // 4. Retrying the exact same post reuses clientNonce='nonce-1' (safe lost-ack dedup!)
  const retrySubmit = beginArmedSendSubmit({
    state,
    text: 'Which of those two views helps new racers?',
    channelId: 900,
    subchannelId: 0,
    runner,
    makeNonce
  });
  assert.equal(retrySubmit.envelope.clientNonce, 'nonce-1');
  assert.equal(nonceSeq, 1, 'must reuse existing nonce for identical post retry');
  state = retrySubmit.nextState;

  // 5. Server confirms saved message, but dispatch failed -> consumes armed toggle,
  // clears pendingSubmit, and sets failedDispatch pointing to the saved sourceMessageId (no repost!)
  const ackWithDispatchFail = applyAskSendServerAck({
    state,
    clientNonce: 'nonce-1',
    messageId: 501,
    receipt: {
      intentId: 12,
      clientNonce: 'nonce-1',
      status: 'failed_dispatch',
      triggerKind: 'owner_send_toggle',
      channelId: 900,
      subchannelId: 0,
      buildId: 42,
      sourceMessageId: 501,
      replyMessageId: null,
      runRequestId: null,
      cliTaskId: null,
      runnerKind: 'cli',
      targetAgentId: 7,
      queueDraft: false,
      payerUserId: 0,
      failureCode: 'runner_unavailable',
      failureMessage: 'Selected CLI helper is paused.'
    }
  });
  assert.equal(ackWithDispatchFail.consumedArmed, true);
  state = ackWithDispatchFail.nextState;
  assert.equal(state.armed, false);
  assert.equal(state.pendingSubmit, null);
  assert.equal(state.failedDispatch?.intentId, 12);
  assert.equal(state.failedDispatch?.sourceMessageId, 501);
  assert.equal(state.failedDispatch?.failureCode, 'runner_unavailable');

  // 6. Retry reply succeeds against intentId=12 without reposting -> clears failedDispatch
  state = applyAskSendRetryResult({
    state,
    receipt: {
      intentId: 12,
      clientNonce: 'nonce-1',
      status: 'dispatched',
      triggerKind: 'owner_send_toggle',
      channelId: 900,
      subchannelId: 0,
      buildId: 42,
      sourceMessageId: 501,
      replyMessageId: 502,
      runRequestId: 'pc-ask-42-501-retry',
      cliTaskId: null,
      runnerKind: 'builtin',
      targetAgentId: null,
      queueDraft: false,
      payerUserId: 100,
      failureCode: null,
      failureMessage: null
    }
  });
  assert.equal(state.failedDispatch, null);
});

test('room access restricts Main Ask toggle to founder and cleanly scaffolds subchannel isolation', () => {
  const state: any = {
    build: { id: 42, ownerId: 100 },
    link: { channelId: 900 },
    permissions: { isFounder: true }
  };
  const founderMain = teamChatLumineAccess(state, 100, 0);
  assert.deepEqual(founderMain, {
    channelId: 900,
    subchannelId: 0,
    buildId: 42,
    roomLabel: 'Main',
    ownerUserId: 100
  });
  // Non-founder gets null
  assert.equal(teamChatLumineAccess(state, 200, 0), null);
  // Branch subchannel > 0 stays isolated until Item 3 lands
  assert.equal(teamChatLumineAccess(state, 100, 5), null);
});

test('composerLayout stacks cleanly when Ask Lumine switch is shown beside Wand, and Vite wiring preserves shared Enter/Send path, lumineAutoPrompt passthrough, and touch hover rules', () => {
  const actionCount = getComposerActionCount({
    aiInputDisabled: false,
    hasAskLumineToggle: true,
    hasWandButton: true,
    hasWordleButton: false,
    isAIChannel: false,
    isRightButtonsShown: true,
    isTradeButtonShown: false,
    isTwoPeopleChannel: false,
    legacyTopicButtonShown: false,
    showStopButton: false
  });
  assert.equal(actionCount, 4);
  assert.equal(getComposerLayout(actionCount), 'stacked');

  // Verify requestHelpers/chat.ts forwards lumineAskIntent and returns lumineAutoPrompt + askIntentReceipt
  const chatHelperSrc = fs.readFileSync(
    path.join(viteRoot, 'src/contexts/requestHelpers/chat.ts'),
    'utf8'
  );
  assert.match(chatHelperSrc, /lumineAutoPrompt,\s*\n\s*askIntentReceipt/);
  assert.match(chatHelperSrc, /\.\.\.\(lumineAskIntent \? \{ lumineAskIntent \} : \{\}\)/);

  // Verify MessageInput resets on actor/room change and wires both Enter & Send to handleSendMsg
  const messageInputSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Body/MessagesContainer/MessageInput/index.tsx'),
    'utf8'
  );
  assert.match(messageInputSrc, /\[myId, selectedChannelId, subchannelId, canAskTeamLumine\]/);
  assert.match(messageInputSrc, /onSendMsg=\{handleSendMsg\}/);
  assert.match(messageInputSrc, /onClick=\{handleSendMsg\}/);

  // Verify mobile/touch hover media query compliance in new Ask Lumine composer styles
  const stylesSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Body/MessagesContainer/MessageInput/composerStyles.ts'),
    'utf8'
  );
  const newStyles = stylesSrc.slice(stylesSrc.indexOf('composerAskLumineToggleClass'));
  assert.match(newStyles, /@media \(hover: hover\) and \(pointer: fine\)/);
  assert.match(newStyles, /@media \(prefers-reduced-motion: reduce\)/);
});
