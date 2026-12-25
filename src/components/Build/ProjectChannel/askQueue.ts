import type { ProjectChannelMessage, ProjectChannelCliDutySummary, ProjectChannelState } from './types';

type Page = Pick<ProjectChannelState, 'messages' | 'activeReplies'>;

// Keep off-page replies available for queue and stream state only. A loaded
// page always owns its rows, including when paging reaches an older reply.
export function queueMessages(page?: Page | null) {
  if (!page?.activeReplies?.length) return page?.messages || [];
  const rows = new Map(page.activeReplies.map((m) => [m.id, m]));
  for (const message of page.messages) rows.set(message.id, message);
  return Array.from(rows.values());
}

export type AskQueue = ReturnType<typeof resolveAskQueue>;

// HTTP responses can arrive after a terminal socket update for the same reply.
export function mergeReply(
  existing: ProjectChannelMessage | undefined,
  incoming: ProjectChannelMessage,
  preserveLocalViewerVotes: boolean
) {
  if (
    existing?.meta?.runRequestId &&
    ((incoming.meta?.proposalStatus === 'building' &&
      existing.meta.proposalStatus !== 'building' &&
      existing.meta.runRequestId === incoming.meta.runRequestId) ||
      // Fallback replaces the CLI run on the same row and never reverses.
      (existing.meta.runRequestId.startsWith('pc-fb-') &&
        incoming.meta?.origin === 'lumine_cli'))
  ) return existing;
  return {
    ...incoming,
    votes: {
      ...incoming.votes,
      viewerVotes: preserveLocalViewerVotes && existing
        ? existing.votes.viewerVotes
        : incoming.votes.viewerVotes
    }
  };
}

export function resolveAskQueue(
  messages: ProjectChannelMessage[],
  live: ReadonlyMap<number, unknown>,
  duty?: ProjectChannelCliDutySummary | null
) {
  const active = messages.filter((message) => message.meta?.proposalStatus === 'building');
  const ids = new Set(active.map((message) => message.id));
  const added = messages.filter(({ meta }) => meta?.cliMeta?.addedToTaskId);
  const agentId = active[0]?.meta?.cliMeta?.agentId;
  const sameAgent = agentId && active.every(({ meta }) =>
    meta?.origin === 'lumine_cli' && meta.cliMeta?.agentId === agentId
  ) && Array.from(live.keys()).every((id) => ids.has(id));
  return {
    agent: sameAgent ? duty?.agents.find((a) => a.isEnabled && a.id === agentId) : undefined,
    sourceIds: new Set(active.map((m) => m.meta?.sourceMessageId)),
    // Messages the working agent took in; their own replies are not shown.
    addedIds: new Set(added.map((m) => m.meta?.sourceMessageId)),
    count: new Set([...ids, ...live.keys()]).size
  };
}
