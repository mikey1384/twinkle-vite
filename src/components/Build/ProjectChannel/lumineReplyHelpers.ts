import type {
  ProjectChannelCliDutySummary,
  ProjectChannelMessage
} from './types';

export function isLumineProjectChannelMeta(
  meta?: { kind?: string | null; origin?: string | null } | null
): boolean {
  if (!meta) return false;
  const normalizedKind = typeof meta.kind === 'string' ? meta.kind.trim() : '';
  if (normalizedKind) {
    return (
      normalizedKind === 'lumine_reply' ||
      normalizedKind === 'lumine_proposal' ||
      normalizedKind === 'cli_reply'
    );
  }
  return (
    meta.origin === 'lumine' ||
    meta.origin === 'lumine_agent' ||
    meta.origin === 'lumine_cli'
  );
}

// Changes whenever Lumine finishes a reply. A proposal that is built or retried
// keeps its message, so its status and run count too.
export function finishedLumineRepliesKey(messages: ProjectChannelMessage[]) {
  return messages
    .filter(
      ({ meta }) =>
        isLumineProjectChannelMeta(meta) && meta?.proposalStatus !== 'building'
    )
    .map(({ id, meta }) => [id, meta?.proposalStatus, meta?.runRequestId].join(':'))
    .join();
}

export function isLumineReplyTarget(
  target: any,
  projectChannelMessage?: ProjectChannelMessage | null
): boolean {
  if (!target && !projectChannelMessage) return false;
  if (Boolean(target?.isLumineSender)) return true;
  if (
    isLumineProjectChannelMeta(target?.projectChannelMeta) ||
    isLumineProjectChannelMeta(target?.meta) ||
    isLumineProjectChannelMeta(projectChannelMessage?.meta)
  ) {
    return true;
  }
  return false;
}

export function resolveActiveProjectChannelRunnerLabel(
  cliDuty?: ProjectChannelCliDutySummary | null
): string {
  const defaultAgentId = Number(cliDuty?.defaultCliAgentId || 0);
  if (defaultAgentId > 0 && Array.isArray(cliDuty?.agents)) {
    const matched = cliDuty.agents.find(
      (agent) => Number(agent.id) === defaultAgentId && agent.isEnabled
    );
    if (matched?.agentName?.trim()) {
      return matched.agentName.trim();
    }
  }
  return 'Built-in Lumine';
}

export interface LumineReplyBarCue {
  senderLabel: 'Lumine';
  cueText: string;
  willPrompt: boolean;
  runnerLabel: string | null;
}

export function getLumineReplyBarCue({
  isLumineTarget,
  isFounder,
  cliDuty
}: {
  isLumineTarget: boolean;
  isFounder: boolean;
  cliDuty?: ProjectChannelCliDutySummary | null;
}): LumineReplyBarCue | null {
  if (!isLumineTarget) return null;
  if (isFounder) {
    const runnerLabel = resolveActiveProjectChannelRunnerLabel(cliDuty);
    return {
      senderLabel: 'Lumine',
      cueText: `Replying to Lumine · will prompt ${runnerLabel}`,
      willPrompt: true,
      runnerLabel
    };
  }
  return {
    senderLabel: 'Lumine',
    cueText: 'Replying to Lumine',
    willPrompt: false,
    runnerLabel: null
  };
}

export function buildChatReplyTargetFromProjectMessage(
  projectMessage: ProjectChannelMessage,
  chatMessage?: Record<string, any> | null
) {
  const isLumine = isLumineProjectChannelMeta(projectMessage.meta);
  return {
    ...(chatMessage || {}),
    id: projectMessage.id,
    channelId: projectMessage.channelId,
    userId: projectMessage.userId,
    username: isLumine ? 'Lumine' : projectMessage.username,
    profilePicUrl: isLumine ? null : projectMessage.profilePicUrl,
    content: projectMessage.content,
    timeStamp: projectMessage.timeStamp,
    isLumineSender: isLumine,
    projectChannelMeta: projectMessage.meta
  };
}

export function formatCompactReplyPreviewText(
  text?: string | null,
  maxChars = 140
): string {
  const cleaned = String(text || '')
    .replace(/```[\s\S]*?```/g, '[code]')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= maxChars) return cleaned;
  return `${cleaned.slice(0, maxChars).trimEnd()}…`;
}
