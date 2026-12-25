import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAskQueue } from '../src/components/Build/ProjectChannel/askQueue';
import {
  buildAskLumineRequest,
  suggestionReplyState,
  normalizeChannelMessage
} from '../src/components/Build/ProjectChannel/channelMessages';
import type { ProjectChannelMessage } from '../src/components/Build/ProjectChannel/types';

const quote = {
  id: 7,
  userId: 9,
  username: 'Lumine',
  timeStamp: 100,
  content: 'Try the new jump.',
  isLumineSender: true
};
const message = {
  id: 8,
  userId: 5,
  username: 'Member',
  timeStamp: 120,
  content: 'Please make it higher.',
  targetMessageId: quote.id,
  targetMessage: quote
};

test('native and Studio events retain the quoted Lumine message and source ID', () => {
  const events = [
    { channelId: 42, message },
    { channel: { id: 42 }, message },
    { channel: { id: 42 }, message: { ...message, channelId: 42 } },
    { message: { ...message, channelId: 42, targetMessageId: undefined } }
  ];
  for (const event of events) {
    const row = normalizeChannelMessage(event, 42);
    assert.deepEqual(row?.targetMessage, quote);
    assert.equal(row?.targetMessageId, quote.id);
    assert.equal(row?.content, message.content);
    assert.equal(row?.timeStamp, message.timeStamp);
    assert.equal(row?.channelId, 42);
    assert.equal(normalizeChannelMessage(event, 43), null);
  }
  const conflict = { ...events[2], channelId: 43 };
  assert.equal(normalizeChannelMessage(conflict, 42), null);
  assert.equal(normalizeChannelMessage(conflict, 43), null);
  assert.equal(normalizeChannelMessage({ message }, 42), null);
});

test('project metadata and legacy branch suggestions survive both event formats', () => {
  const meta = { origin: 'lumine_cli', kind: 'cli_reply' } as ProjectChannelMessage['meta'];
  const suggestion = {
    rootBuildId: 1,
    branchBuildId: 2,
    ownerUserId: 3,
    contributorUserId: 4,
    status: 'open' as const
  };
  const native = normalizeChannelMessage({
    channelId: 42,
    message: {
      id: 25,
      rootType: 'buildTeamBranchSuggestion',
      settings: JSON.stringify({ buildTeamBranchSuggestion: suggestion })
    }
  }, 42);
  assert.deepEqual(native?.branchSuggestion, suggestion);
  const project = normalizeChannelMessage({
    channel: { id: 42 },
    message: { id: 26, projectChannelMeta: meta, branchSuggestion: suggestion }
  }, 42);
  assert.deepEqual(project?.meta, meta);
  assert.deepEqual(project?.branchSuggestion, suggestion);
  assert.equal(project?.targetMessage, null);
});

test('Ask preserves default, built-in and queued CLI targets without copying a review flag from an older page', () => {
  const ids = { buildId: 1, messageId: 8 };
  assert.deepEqual(buildAskLumineRequest(1, 8), ids);
  assert.deepEqual(
    buildAskLumineRequest(1, 8, {
      targetRunner: 'builtin',
      targetAgentId: null,
      queueDraft: false
    }),
    { ...ids, targetRunner: 'builtin' }
  );
  const cli = { targetRunner: 'cli' as const, targetAgentId: 7, queueDraft: true };
  const extra = { ...cli, branchReview: true, messageId: 7 };
  assert.deepEqual(buildAskLumineRequest(1, 8, extra), { ...ids, ...cli });
});

test('a suggestion shows everyone the newest reply, live or as loaded', () => {
  const card = {
    rootBuildId: 1,
    branchBuildId: 2,
    ownerUserId: 3,
    contributorUserId: 4,
    status: 'open' as const
  };
  const reply = (id: number, proposalStatus: string, sourceMessageId = 8) =>
    ({ id, meta: { kind: 'lumine_reply', proposalStatus, sourceMessageId } }) as ProjectChannelMessage;
  const state = (messages: ProjectChannelMessage[], loaded?: 'working' | 'answered') =>
    suggestionReplyState(
      { ...card, ...(loaded ? { lumineReply: loaded } : {}) },
      8,
      resolveAskQueue(messages, new Map())
    );
  assert.equal(state([]), undefined);
  assert.equal(state([], 'answered'), 'answered');
  assert.equal(state([reply(9, 'building')]), 'working');
  assert.equal(state([reply(9, 'preview_ready')], 'working'), 'answered');
  // A failed, stopped or unrelated reply leaves it free to ask.
  assert.equal(state([reply(9, 'failed')], 'working'), undefined);
  assert.equal(state([reply(9, 'dismissed')]), undefined);
  assert.equal(state([reply(9, 'building', 7)]), undefined);
  assert.equal(state([reply(12, 'building'), reply(9, 'failed')]), 'working');
});
