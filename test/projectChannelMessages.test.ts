import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAskLumineRequest,
  normalizeChannelMessage,
  readMovieTake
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

test('a kept take is read from the live message, the stored one and the list', () => {
  const live = { ...message, rootType: 'movieTake', rootId: 3 };
  const meta = { buildId: 77 } as ProjectChannelMessage['meta'];
  const take = { buildId: 77, takeId: 3 };
  assert.deepEqual(
    normalizeChannelMessage(
      { channelId: 42, message: { ...live, projectChannelMeta: meta } },
      42
    )?.movieTake,
    take
  );
  assert.deepEqual(readMovieTake(live, 77), take);
  assert.deepEqual(readMovieTake({ movieTake: take }), take);
  assert.equal(readMovieTake({ ...live, rootType: 'movieShotRequest' }, 77), null);
  assert.equal(readMovieTake(live, null), null);
});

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
