import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';
import type { AskLumineTargetOptions, ProjectChannelMessage } from './types';

type Suggestion = NonNullable<ProjectChannelMessage['branchSuggestion']>;

interface NativeMessage extends Partial<Omit<ProjectChannelMessage, 'meta' | 'votes'>> {
  rootType?: string;
  settings?: unknown;
  projectChannelMeta?: ProjectChannelMessage['meta'];
}

export interface NativeChatEvent {
  channel?: { id?: number };
  channelId?: number;
  message?: NativeMessage;
}

export function readTeamSuggestion(msg: Pick<NativeMessage, 'rootType' | 'settings' | 'branchSuggestion'>) {
  if (msg.branchSuggestion) return msg.branchSuggestion;
  if (msg.rootType !== 'buildTeamBranchSuggestion') return null;
  return parseMessageSettings(msg.settings).buildTeamBranchSuggestion as
    Suggestion | undefined;
}

// Native Chat and Studio can put the channel ID in different parts of
// new_message_received. Never route a conflicting envelope to either channel.
export function normalizeChannelMessage(
  payload: NativeChatEvent,
  activeChannelId: number
): ProjectChannelMessage | null {
  const msg = payload?.message;
  const id = Number(msg?.id);
  if (!msg || !Number.isSafeInteger(id) || id <= 0) return null;
  const ids = [msg.channelId, payload.channelId, payload.channel?.id].filter(
    (value) => value != null
  );
  if (!ids.length || ids.some((value) => Number(value) !== activeChannelId)) {
    return null;
  }

  const targetId = Number(msg.targetMessageId ?? msg.targetMessage?.id);
  const subchannelId = Math.max(0, Math.floor(Number(msg.subchannelId || 0)));
  return {
    id,
    channelId: activeChannelId,
    ...(subchannelId > 0 ? { subchannelId } : { subchannelId: 0 }),
    userId: Number(msg.userId || 0),
    username: String(msg.username || 'Member'),
    profilePicUrl: msg.profilePicUrl || null,
    content: String(msg.content || ''),
    timeStamp: Number(msg.timeStamp || 0),
    isNotification: Boolean(msg.isNotification),
    targetMessageId: Number.isSafeInteger(targetId) && targetId > 0 ? targetId : null,
    targetMessage: msg.targetMessage || null,
    branchSuggestion: readTeamSuggestion(msg),
    meta: msg.projectChannelMeta || null,
    votes: {
      upvote_idea: 0,
      playtest_fixed: 0,
      playtest_bug: 0,
      viewerVotes: []
    }
  };
}

// Branch reviews have a separate, private built-in request. Ordinary Ask
// actions pass only the selected runner and queue options.
export function buildAskLumineRequest(
  buildId: number,
  messageId: number,
  target?: AskLumineTargetOptions
) {
  const isBranch = Boolean(target?.subchannelId && target.subchannelId > 0);
  return {
    buildId,
    messageId,
    ...(isBranch ? { subchannelId: target!.subchannelId } : {}),
    ...(target?.queueDraft ? { queueDraft: true } : {}),
    ...(target?.targetRunner ? { targetRunner: target.targetRunner } : {}),
    ...(target?.targetAgentId ? { targetAgentId: target.targetAgentId } : {}),
    ...(!isBranch && target?.batteryOfferId && target.batteryOfferId > 0
      ? { batteryOfferId: target.batteryOfferId }
      : {})
  };
}
