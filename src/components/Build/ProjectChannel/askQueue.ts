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

// Suggested changes stay in the chat for days, so a card can sit above the
// newest page. These keep such cards right when that page is loaded again.
export function olderSuggestionCursor(
  page: ProjectChannelMessage[],
  loaded: Record<string, any> = {}
) {
  const first = Math.min(...page.map((message) => message.id));
  const older = Object.values(loaded)
    .filter((message) => message?.settings?.buildTeamBranchSuggestion)
    .map((message) => Number(message.id))
    .filter((id) => id < first);
  return older.length ? Math.max(...older) + 1 : 0;
}

export function withOlderSuggestions<T extends Page>(
  page: T,
  older: ProjectChannelMessage[] = []
): T {
  return {
    ...page,
    activeReplies: [
      ...older.filter((message) => message.branchSuggestion),
      ...(page.activeReplies || [])
    ]
  };
}

export function reloadMessages(
  previous: Map<number, ProjectChannelMessage>,
  page?: Page | null
) {
  const first = Math.min(...(page?.messages || []).map((message) => message.id));
  const cards = [...previous.values()].filter(
    (message) => message.branchSuggestion && message.id < first
  );
  return new Map(
    [...cards, ...queueMessages(page)].map((message) => [message.id, message])
  );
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
  const agentId = active[0]?.meta?.cliMeta?.agentId;
  const sameAgent = agentId && active.every(({ meta }) =>
    meta?.origin === 'lumine_cli' && meta.cliMeta?.agentId === agentId
  ) && Array.from(live.keys()).every((id) => ids.has(id));
  return {
    agent: sameAgent ? duty?.agents.find((a) => a.isEnabled && a.id === agentId) : undefined,
    sourceIds: new Set(active.map((m) => m.meta?.sourceMessageId)),
    count: new Set([...ids, ...live.keys()]).size
  };
}
