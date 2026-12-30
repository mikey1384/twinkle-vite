import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';
import type { AskLumineTargetOptions, ProjectChannelMessage } from './types';

type Suggestion = NonNullable<ProjectChannelMessage['branchSuggestion']>;

interface NativeMessage extends Partial<Omit<ProjectChannelMessage, 'meta' | 'votes'>> {
  rootType?: string;
  rootId?: number | null;
  settings?: unknown;
  projectChannelMeta?: ProjectChannelMessage['meta'];
}

export interface NativeChatEvent {
  channel?: { id?: number };
  channelId?: number;
  message?: NativeMessage;
}

export function readTeamSuggestion(msg: Pick<NativeMessage, 'rootType' | 'settings' | 'branchSuggestion'>) {
  // Updates land in settings. A message that arrived live also carries the card
  // as it was then, which must not hide them.
  const stored =
    msg.rootType === 'buildTeamBranchSuggestion' &&
    (parseMessageSettings(msg.settings).buildTeamBranchSuggestion as Suggestion | undefined);
  return stored || msg.branchSuggestion || null;
}

// Chat's own message names the take; a message from Team Chat's own list
// already carries it.
export function readMovieTake(
  msg: Pick<NativeMessage, 'rootType' | 'rootId' | 'movieTake'>,
  buildId?: number | null
) {
  if (msg.movieTake) return msg.movieTake;
  const takeId = Number(msg.rootId || 0);
  return msg.rootType === 'movieTake' && takeId > 0 && Number(buildId) > 0
    ? { buildId: Number(buildId), takeId }
    : null;
}

// Where to end the page that brings back the newest open card sitting above the
// newest page, or 0 when there is none. Closed and declined cards stay so.
export function olderSuggestionCursor(
  page: Array<{ id: number }>,
  loaded: Record<string, NativeMessage> = {}
) {
  const first = Math.min(...page.map((message) => message.id));
  const older = Object.values(loaded)
    .filter((message) => message && readTeamSuggestion(message)?.status === 'open')
    .map((message) => Number(message.id))
    .filter((id) => id < first);
  return older.length ? Math.max(...older) + 1 : 0;
}

// The chat's stored message is the one record of a card, so its latest state
// is still there after leaving the chat and coming back.
export function suggestionCardUpdates(
  channelId: number,
  messages: ProjectChannelMessage[] = []
) {
  return messages.flatMap((message) =>
    message.branchSuggestion
      ? [{
          channelId,
          messageId: Number(message.id),
          settings: { buildTeamBranchSuggestion: message.branchSuggestion }
        }]
      : []
  );
}

// Notes which load was the last to start before each live update, so that a
// slower load can tell its copy of a message is the older one.
export function noteLiveUpdate(live: Map<number, number>, payload: any, turn: number) {
  const id = Number(payload?.message?.id || 0);
  if (id) live.set(id, turn);
}

export function isNewerLive(live: Map<number, number>, id: number, turn: number) {
  return (live.get(Number(id)) ?? 0) >= turn;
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
    movieTake: readMovieTake(msg, msg.projectChannelMeta?.buildId),
    meta: msg.projectChannelMeta || null,
    votes: {
      upvote_idea: 0,
      playtest_fixed: 0,
      playtest_bug: 0,
      viewerVotes: []
    }
  };
}

// Suggested changes use this same request: every answer in Team Chat is public.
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
