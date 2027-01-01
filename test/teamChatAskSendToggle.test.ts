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

import {
  askDraftKey,
  emptyAskDraft,
  loadAskSwitches,
  reduceAskDrafts,
  saveAskSwitches,
  type AskDrafts
} from '../src/contexts/Input/teamChatAskDrafts';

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

test('the switch stays on through sends and failures, keeps the draft, and reuses clientNonce on retry', () => {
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

  // 2. Unrelated/mismatched ack changes nothing
  const mismatchedAck = applyAskSendServerAck({
    state,
    clientNonce: 'some-other-nonce',
    messageId: 999,
    receipt: null
  });
  assert.equal(mismatchedAck.matched, false);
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

  // 5. Server confirms saved message, but dispatch failed -> keeps the switch on,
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
  assert.equal(ackWithDispatchFail.matched, true);
  state = ackWithDispatchFail.nextState;
  assert.equal(state.armed, true);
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

  // Verify both Enter and Send go through the same handler.
  const messageInputSrc = fs.readFileSync(
    path.join(viteRoot, 'src/containers/Chat/Body/MessagesContainer/MessageInput/index.tsx'),
    'utf8'
  );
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

test('an unsent Ask and its helper follow only the authorized room and actor', () => {
  const room = {
    channelId: 47, subchannelId: 4, ownerUserId: 12,
    buildId: 81, roomLabel: 'My branch'
  };
  const branch = askDraftKey(12, room);
  assert.ok(branch);
  const selectedRunner = { runnerKind: 'cli' as const, targetAgentId: 31 };
  const drafts = reduceAskDrafts({}, {
    type: 'edit', key: branch,
    update: prev => ({ ...toggleArmedState(prev, true), selectedRunner })
  });
  assert.equal(askDraftKey(2, room), '');
  assert.equal(askDraftKey(12, null), '');
  for (const changes of [
    { subchannelId: 0, buildId: 22 }, { subchannelId: 5 }, { channelId: 46 },
    { buildId: 82 }, { ownerUserId: 2 }
  ]) {
    const key = askDraftKey(changes.ownerUserId || 12, { ...room, ...changes });
    assert.equal((drafts[key] || emptyAskDraft).armed, false);
  }
  const restored = drafts[askDraftKey(12, { ...room, roomLabel: 'Renamed' })];
  assert.equal(restored.armed, true);
  assert.equal(restored.selectedRunner?.targetAgentId, 31);
  assert.equal(resolveTeamChatArmedRunner({ selectedRunner }).unavailable, true);
  assert.equal(resolveTeamChatArmedRunner({
    selectedRunner, cliDuty: { defaultCliAgentId: null, agents: [] }
  }).unavailable, true);
  const off = reduceAskDrafts(drafts, {
    type: 'edit', key: branch, update: prev => toggleArmedState(prev, true)
  });
  assert.equal(off[branch].armed, false);
});

test('save results reach the original room after leaving and cannot affect a new ask', () => {
  const armed = toggleArmedState(emptyAskDraft, true);
  const runner = resolveTeamChatArmedRunner({});
  const submit = (nonce: string) => beginArmedSendSubmit({
    state: armed, runner, text: 'Test', channelId: 47, subchannelId: 4,
    makeNonce: () => nonce
  }).nextState;
  let drafts: AskDrafts = { branch: submit('a'), main: armed };
  const save = { type: 'saved' as const, clientNonce: 'a', messageId: 25, receipt: null };
  assert.equal(reduceAskDrafts(drafts, { ...save, clientNonce: '' }), drafts);
  const off = reduceAskDrafts(drafts, {
    type: 'edit', key: 'branch', update: prev => toggleArmedState(prev, true)
  });
  assert.equal(reduceAskDrafts(off, {
    type: 'failed', clientNonce: 'a'
  }).branch.armed, false);
  drafts = reduceAskDrafts(drafts, { type: 'failed', clientNonce: 'a' });
  assert.equal(drafts.branch.armed, true);
  assert.equal(drafts.branch.pendingSubmit?.saveFailed, true);
  assert.equal(drafts.branch.pendingSubmit?.clientNonce, 'a');
  drafts = reduceAskDrafts(drafts, save);
  assert.equal(drafts.branch.armed, true);
  assert.equal(drafts.branch.pendingSubmit, null);
  assert.equal(drafts.main, armed);
  // Turned off while the message was on its way: the save doesn't turn it back on
  assert.equal((reduceAskDrafts(off, save).branch || emptyAskDraft).armed, false);
  drafts = reduceAskDrafts(drafts, { type: 'edit', key: 'branch', update: submit('b') });
  assert.equal(reduceAskDrafts(drafts, save), drafts);
  assert.equal(drafts.branch.pendingSubmit?.clientNonce, 'b');
});

test('a switch left on is still on after a reload, with who answers, until it is turned off', (t) => {
  const store = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value)
    }
  });
  t.after(() => original
    ? Object.defineProperty(globalThis, 'localStorage', original)
    : delete (globalThis as any).localStorage);

  const change = (drafts: AskDrafts, key: string, update: any) => {
    const next = reduceAskDrafts(drafts, { type: 'edit', key, update });
    saveAskSwitches(drafts, next);
    return next;
  };
  const flip = (prev: any) => toggleArmedState(prev, true);
  assert.deepEqual(loadAskSwitches(), {});
  let drafts = change({}, '5/47/0/2', flip);
  drafts = change(drafts, '5/47/4/81', (prev: any) => ({
    ...flip(prev), selectedRunner: { runnerKind: 'cli', targetAgentId: 31 }
  }));
  const reloaded = loadAskSwitches();
  assert.equal(reloaded['5/47/0/2'].armed, true);
  assert.equal(reloaded['5/47/0/2'].selectedRunner, null);
  assert.equal(reloaded['5/47/4/81'].selectedRunner?.targetAgentId, 31);
  // Another tab that never saw the branch room keeps it when it saves its own
  const otherTab = change({}, '5/90/0/3', flip);
  assert.equal(Object.keys(loadAskSwitches()).length, 3);
  change(otherTab, '5/90/0/3', flip);
  // Only the switch and who answers are kept, never an unsent message
  const sending = beginArmedSendSubmit({
    state: reloaded['5/47/0/2'], text: 'private words', channelId: 47, subchannelId: 0,
    runner: resolveTeamChatArmedRunner({}), makeNonce: () => 'n'
  }).nextState;
  drafts = change(reloaded, '5/47/0/2', sending);
  assert.doesNotMatch([...store.values()].join(), /private words/);
  change(drafts, '5/47/0/2', flip);
  assert.deepEqual(Object.keys(loadAskSwitches()), ['5/47/4/81']);
  store.set('teamChatAskSwitches', 'broken');
  assert.deepEqual(loadAskSwitches(), {});
});

test('a branch room still loading its helpers never falls back to paid Lumine', () => {
  const loading = resolveTeamChatArmedRunner({ isLoadingHelpers: true });
  assert.equal(loading.unavailable, true);
  const picked = resolveTeamChatArmedRunner({
    isLoadingHelpers: true, selectedRunner: { runnerKind: 'builtin', targetAgentId: null }
  });
  assert.equal(picked.unavailable, undefined);
});
