import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveAskQueue, mergeReply, queueMessages } from '../src/components/Build/ProjectChannel/askQueue';
import type { ProjectChannelMessage, ProjectChannelCliDutySummary } from '../src/components/Build/ProjectChannel/types';

test('queue follows active assignment across hydration and fanout, ignoring stale initial responses', () => {
  const duty = {
    defaultCliAgentId: null, agents: [{ id: 7, isEnabled: true }]
  } as ProjectChannelCliDutySummary;
  const message = {
    id: 30, meta: {
      proposalStatus: 'building', origin: 'lumine_cli', sourceMessageId: 28,
      runRequestId: 'pc-cli-1', cliMeta: { agentId: 7 }
    }
  } as ProjectChannelMessage;
  const messages = [message, { ...message, id: 40, meta: { ...message.meta!, sourceMessageId: 39 } }];
  const live = new Map([[30, {phase:'saving'}], [40, {phase:'queued'}]]);
  const result = resolveAskQueue(messages, live, duty);
  assert.equal(result.agent?.id, 7);
  assert.equal(result.count, 2);
  assert.deepEqual([...result.sourceIds], [28,39]);
  assert.equal(resolveAskQueue([message], live, duty).agent, undefined);
  assert.equal(resolveAskQueue(messages, live, null).agent, undefined);
  const done: ProjectChannelMessage = {...message, meta: {...message.meta!, proposalStatus: 'preview_ready'}};
  assert.equal(mergeReply(done, message, false), done);
  duty.agents[0].isEnabled = false;
  assert.equal(resolveAskQueue(messages, live, duty).agent, undefined);
});

test('same-run acknowledgments cannot reopen settled replies or undo a fallback', () => {
  function reply(runRequestId: string, proposalStatus: string) {
    return {
      id: 20,
      votes: { viewerVotes: [] },
      meta: {
        origin: runRequestId.startsWith('pc-cli-') ? 'lumine_cli' : 'lumine_agent',
        proposalStatus,
        runRequestId
      }
    } as unknown as ProjectChannelMessage;
  }
  for (const id of ['pc-cli-1', 'pc-fb-1', 'pc-approve-1', 'pc-server-1']) {
    for (const status of ['preview_ready', 'failed']) {
      const settled = reply(id, status);
      assert.equal(mergeReply(settled, reply(id, 'building'), false), settled);
    }
  }
  const cli = reply('pc-cli-1', 'failed');
  const fallback = reply('pc-fb-1', 'building');
  assert.deepEqual(mergeReply(cli, fallback, true), fallback);
  assert.equal(mergeReply(fallback, cli, true), fallback);
  const next = reply('pc-cli-2', 'building');
  assert.deepEqual(mergeReply(cli, next, false), next);
});

test('queue sees distant active replies without shifting cursors or reviving older snapshots', () => {
  const active = {
    id: 3, meta: { proposalStatus: 'building', sourceMessageId: 2 }
  } as ProjectChannelMessage;
  const page = {
    messages: [{id: 99}, {id: 100}] as ProjectChannelMessage[],
    activeReplies: [active]
  };
  const queue = resolveAskQueue(queueMessages(page), new Map());
  assert.equal(queue.count, 1);
  assert.ok(queue.sourceIds.has(2));
  assert.deepEqual(page.messages.map((m) => m.id), [99, 100]);
  page.messages.unshift({...active, meta: {...active.meta!, proposalStatus: 'failed'}});
  assert.equal(resolveAskQueue(queueMessages(page), new Map()).count, 0);
});
