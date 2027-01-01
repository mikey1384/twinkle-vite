import { applyCanonicalTextStreamUpdate } from '~/helpers/canonicalTextStream';
import type {
  ProjectChannelLiveRunState,
  ProjectChannelLumineStep,
  ProjectChannelLumineStreamEvent,
  ProjectChannelMessage
} from './types';

export const PROJECT_CHANNEL_LUMINE_STREAM_EVENT =
  'project_channel_lumine_stream';

const MAX_DISPLAYED_STEPS = 16;

function createEmptyLiveRunState(): ProjectChannelLiveRunState {
  return {
    status: null,
    phase: 'planning',
    steps: [],
    thoughtContent: '',
    isThinkingHard: false,
    isThoughtComplete: false,
    replyPreview: '',
    queuePosition: null,
    updatedAt: Date.now()
  };
}

function mergeStepIntoList(
  prevSteps: ProjectChannelLumineStep[],
  incoming: ProjectChannelLumineStep
): ProjectChannelLumineStep[] {
  const existingIdx = prevSteps.findIndex((s) => s.id === incoming.id);
  if (existingIdx >= 0) {
    const next = [...prevSteps];
    next[existingIdx] = {
      ...next[existingIdx],
      ...incoming
    };
    return next;
  }
  const normalizedPrev =
    incoming.state === 'active'
      ? prevSteps.map((s) =>
          s.state === 'active' ? { ...s, state: 'done' as const } : s
        )
      : prevSteps;
  const dedupedPrev =
    normalizedPrev.length > 0 &&
    normalizedPrev[normalizedPrev.length - 1].label === incoming.label
      ? normalizedPrev.slice(0, -1)
      : normalizedPrev;
  return [...dedupedPrev, incoming].slice(-MAX_DISPLAYED_STEPS);
}

export const TERMINAL_PROPOSAL_STATUSES = new Set([
  'preview_ready',
  'failed',
  'dismissed'
]);

export function collectTerminalProjectChannelMessageIds(
  messages: ProjectChannelMessage[]
): Set<number> {
  const terminal = new Set<number>();
  for (const msg of messages) {
    if (
      msg.meta?.proposalStatus &&
      TERMINAL_PROPOSAL_STATUSES.has(msg.meta.proposalStatus)
    ) {
      terminal.add(msg.id);
    }
  }
  return terminal;
}

export function applyProjectChannelLumineStreamEvent(
  prevMap: Map<number, ProjectChannelLiveRunState>,
  event: ProjectChannelLumineStreamEvent,
  activeChannelId: number,
  terminalMessageIds?: ReadonlySet<number>,
  activeSubchannelId = 0
): Map<number, ProjectChannelLiveRunState> {
  if (
    !event ||
    Number(event.channelId) !== Number(activeChannelId) ||
    Number(event.subchannelId ?? 0) !== activeSubchannelId ||
    !Number(event.messageId)
  ) {
    return prevMap;
  }
  const messageId = Number(event.messageId);
  const nextMap = new Map(prevMap);

  if (event.kind === 'done') {
    if (!nextMap.has(messageId)) return prevMap;
    nextMap.delete(messageId);
    return nextMap;
  }

  // P1-4: Ignore post-cancel / post-settlement late deltas for messages already
  // in a terminal proposalStatus ('preview_ready', 'failed', 'dismissed').
  if (terminalMessageIds?.has(messageId)) {
    return prevMap;
  }

  const current = nextMap.get(messageId) || createEmptyLiveRunState();
  const updated: ProjectChannelLiveRunState = {
    ...current,
    updatedAt: Number(event.updatedAt) || Date.now()
  };

  if (event.phase) {
    updated.phase = event.phase;
  }

  if (event.kind === 'status' || event.kind === 'queue') {
    if (typeof event.status === 'string' && event.status.trim()) {
      updated.status = event.status.trim();
    }
    if (event.queuePosition !== undefined) {
      updated.queuePosition = event.queuePosition;
    }
    nextMap.set(messageId, updated);
    return nextMap;
  }

  if (event.kind === 'thought' && event.thought) {
    const thought = event.thought;
    const nextThought = applyCanonicalTextStreamUpdate({
      currentText: current.thoughtContent,
      delta: thought.isDelta ? thought.content : undefined,
      snapshot: thought.isDelta ? undefined : thought.content,
      startOffset: thought.isDelta ? thought.startOffset : undefined
    });
    const clearedRedacted =
      !thought.isDelta &&
      thought.content === '' &&
      thought.isComplete === true;
    updated.thoughtContent = nextThought;
    updated.isThinkingHard = clearedRedacted
      ? false
      : current.isThinkingHard || Boolean(thought.isThinkingHard);
    updated.isThoughtComplete = Boolean(thought.isComplete);
    if (typeof event.status === 'string' && event.status.trim()) {
      updated.status = event.status.trim();
    }
    nextMap.set(messageId, updated);
    return nextMap;
  }

  if (event.kind === 'tool_step' && event.step) {
    updated.steps = mergeStepIntoList(current.steps, event.step);
    if (event.step.state === 'active' && event.step.label) {
      updated.status = event.step.label;
    } else if (typeof event.status === 'string' && event.status.trim()) {
      updated.status = event.status.trim();
    }
    nextMap.set(messageId, updated);
    return nextMap;
  }

  if (event.kind === 'reply_delta' || event.kind === 'reply_snapshot') {
    updated.replyPreview = applyCanonicalTextStreamUpdate({
      currentText: current.replyPreview,
      delta: event.kind === 'reply_delta' ? event.replyDelta : undefined,
      snapshot:
        event.kind === 'reply_snapshot' ? event.replySnapshot : undefined,
      startOffset:
        event.kind === 'reply_delta' ? event.replyStartOffset : undefined
    });
    if (updated.steps.some((s) => s.state === 'active')) {
      updated.steps = updated.steps.map((s) =>
        s.state === 'active' ? { ...s, state: 'done' as const } : s
      );
    }
    nextMap.set(messageId, updated);
    return nextMap;
  }

  return prevMap;
}

export function reconcileLiveRunsWithMessages(
  prevMap: Map<number, ProjectChannelLiveRunState>,
  messages: ProjectChannelMessage[]
): Map<number, ProjectChannelLiveRunState> {
  let changed = false;
  const nextMap = new Map(prevMap);
  const terminalIds = new Set<number>();

  for (const msg of messages) {
    const proposalStatus = msg.meta?.proposalStatus;
    if (proposalStatus === 'building') {
      if (msg.liveRun && !nextMap.has(msg.id)) {
        nextMap.set(msg.id, {
          status: msg.liveRun.status ?? null,
          phase: msg.liveRun.phase ?? 'planning',
          steps: Array.isArray(msg.liveRun.steps) ? msg.liveRun.steps : [],
          thoughtContent: String(msg.liveRun.thoughtContent || ''),
          isThinkingHard: Boolean(msg.liveRun.isThinkingHard),
          isThoughtComplete: Boolean(msg.liveRun.isThoughtComplete),
          replyPreview: String(msg.liveRun.replyPreview || ''),
          queuePosition: msg.liveRun.queuePosition ?? null,
          updatedAt: msg.liveRun.updatedAt || Date.now()
        });
        changed = true;
      }
    } else {
      terminalIds.add(msg.id);
    }
  }

  for (const id of terminalIds) {
    if (nextMap.has(id)) {
      nextMap.delete(id);
      changed = true;
    }
  }

  return changed ? nextMap : prevMap;
}
