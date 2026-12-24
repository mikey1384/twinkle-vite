import {
  getWorldFrame,
  isPlayerWorld,
  matchesWorld,
  type PlayerFrameTarget,
  type PlayerWorld
} from '~/contexts/Chat/worldFrame';
import { playerHistoryPage } from '~/contexts/Chat/playerHistory';
import {
  buildWorldOrigin,
  isVisibleGeneralChatMessage,
  normalizeGeneralChatMessage
} from '~/helpers/generalChatFeed';
import { GENERAL_CHAT_ID } from '~/constants/defaultValues';
import { getChatMessageLengthError, relayChatMessage } from '~/helpers/chatMessageSend';
import { emitAcceptedChatGroupMembership } from '~/helpers/chatGroupMembership';

export interface PendingFrame {
  viewer: number;
  nonce: string;
  channelId: number;
  subchannelId: number;
  player?: PlayerFrameTarget;
  // Typed in the game's own chat: the same view twice is not worth a picture.
  skipRepeats?: boolean;
  expiry: number;
}

export function rememberFrame(
  pending: Map<number, PendingFrame>,
  messageId: number,
  entry: Omit<PendingFrame, 'expiry'>
) {
  const now = Date.now();
  for (const [key, value] of pending) {
    if (value.expiry < now || pending.size >= 16) pending.delete(key);
  }
  pending.set(messageId, { ...entry, expiry: now + 15000 });
}

// The server names the one Player Chat message that a line typed in the game's
// own chat became. Only that message may take this game's picture.
export function rememberGameMessage(
  pending: Map<number, PendingFrame>,
  saved: any,
  { viewer, nonce }: { viewer: number; nonce: string }
) {
  const { messageId, channelId, landmarkId } = saved?.playerMessage || {};
  if (
    !viewer ||
    !saved?.created ||
    !Number.isSafeInteger(messageId) ||
    messageId <= 0 ||
    !Number.isSafeInteger(channelId) ||
    channelId <= 0 ||
    channelId === GENERAL_CHAT_ID ||
    !matchesWorld('firestar', landmarkId)
  )
    return;
  rememberFrame(pending, messageId, {
    viewer,
    nonce,
    channelId,
    subchannelId: 0,
    player: { world: 'firestar', channelId, landmarkId },
    skipRepeats: true
  });
}

export function matchesFrameReceipt(pending: PendingFrame, saved: any, messageId: number) {
  return saved?.messageId === messageId && Boolean(saved.frame) &&
    saved.channelId === pending.channelId &&
    saved.subchannelId === pending.subchannelId &&
    saved.playerWorld === pending.player?.world &&
    saved.landmarkId === pending.player?.landmarkId;
}

export function playerMessages(
  messages: any[],
  channelId: number,
  world: PlayerWorld,
  myId: number,
  blockedIds?: ReadonlySet<number>
) {
  return messages.flatMap((raw) => {
    if (Number(raw.channelId) !== channelId || Number(raw.subchannelId || 0) ||
        Number(raw.subjectId || 0) || Number(raw.isDeleted)) return [];
    const message = normalizeGeneralChatMessage(raw, { myId, blockedIds });
    if (!isVisibleGeneralChatMessage(message) || !message.id || message.isNotification)
      return [];
    const frame = getWorldFrame(raw.settings, message.id, 0, undefined, channelId, world);
    return [{ ...message, frame }];
  });
}

export interface PlayerSubscription {
  world: PlayerWorld;
  channelId: number;
  viewer: number;
  nonce: string;
}

interface Room {
  world: PlayerWorld;
  channelId: number;
  isMember: boolean;
}

export async function requestPlayerRoom({
  type, payload, viewer, nonce, socket, actions, getToken, active,
  getBlocked, watch, pending
}: {
  type: string;
  payload: any;
  viewer: number;
  nonce: string;
  socket: Parameters<typeof relayChatMessage>[0]['socket'];
  actions: {
    loadPlayerRooms: (viewer: number) => Promise<{ rooms: Room[] }>;
    acceptInvitation: (id: number, viewer: number) => Promise<any>;
    requestPlayerChat: (input: {
      world: PlayerWorld;
      action: 'send' | 'list';
      body: Record<string, unknown>;
      token: string;
    }) => Promise<any>;
  };
  getToken: (scope: 'chat:read' | 'chat:write') => Promise<string | null | undefined>;
  active: () => boolean;
  getBlocked: () => ReadonlySet<number> | undefined;
  watch: (subscription: PlayerSubscription) => void;
  pending: Map<number, PendingFrame>;
}) {
  const unavailable = () => new Error('Player Chat is unavailable.');
  const world = payload?.world;
  if (!viewer || !active() || !isPlayerWorld(world)) throw unavailable();
  const writing = type === 'world:player-chat:send';
  const token = await getToken(writing ? 'chat:write' : 'chat:read');
  if (!token || !active()) throw unavailable();
  if (type === 'world:player-chat:join') {
    const { rooms } = await actions.loadPlayerRooms(viewer);
    const room = rooms.find((r) => r.world === world);
    if (!active() || !room || room.channelId === GENERAL_CHAT_ID) throw unavailable();
    if (!room.isMember) {
      const joined = await actions.acceptInvitation(room.channelId, viewer);
      if (!active() || joined.channel?.id !== room.channelId ||
          joined.channel.playerWorld !== world) throw unavailable();
      emitAcceptedChatGroupMembership({ response: joined, memberId: viewer, socket });
    }
    return { joined: true, world };
  }
  if (type === 'world:player-chat:list') {
    const history = payload.history === true;
    const before = payload.before;
    if (history && before != null &&
        (typeof before !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(before)))
      throw unavailable();
    const data = await actions.requestPlayerChat({
      action: 'list', world, token,
      body: history
        ? { history: true, ...(before ? { before } : {}) }
        : { beforeId: payload.beforeId }
    });
    const channelId = data?.room?.channelId;
    if (!active() || !data?.room?.isMember || data.room.world !== world ||
        !Number.isSafeInteger(channelId) || channelId <= 0 ||
        channelId === GENERAL_CHAT_ID) throw unavailable();
    if (history) {
      // The original is read-only. Never hand source IDs or reply targets
      // to the game as if these were messages sent in the current channel.
      const page = playerHistoryPage(data, world, channelId, getBlocked() ?? new Set());
      return {
        world, history: true, before: page.before,
        messages: page.messages.map(({
          kind, userId, username, content, timeStamp, landmarkId, landmarkLabel, frame
        }) => ({
          kind, userId, username, content, timeStamp, landmarkId, landmarkLabel, frame
        }))
      };
    }
    watch({ channelId, world, viewer, nonce });
    return {
      world,
      beforeId: data.beforeId,
      messages: playerMessages(data.messages, channelId, world, viewer, getBlocked())
    };
  }
  if (!writing) throw unavailable();
  const content = typeof payload.content === 'string' ? payload.content.trim() : '';
  if (!content) throw new Error('Enter a message.');
  const lengthError = getChatMessageLengthError(content);
  if (lengthError) throw new Error(lengthError);
  const worldOrigin = payload.landmarkId
    ? buildWorldOrigin({
        landmarkId: payload.landmarkId,
        landmarkLabel: payload.landmarkLabel
      })
    : undefined;
  const saved = await actions.requestPlayerChat({
    action: 'send', world, token,
    body: { clientMessageId: payload.clientMessageId, content, worldOrigin }
  });
  const { channelId, messageId, timeStamp, landmarkId } = saved;
  if (!active() || !Number.isSafeInteger(channelId) || channelId <= 0 ||
      channelId === GENERAL_CHAT_ID || !Number.isSafeInteger(messageId) ||
      messageId <= 0) throw unavailable();
  // The socket deduplicates canonical message IDs, including a retried
  // HTTP receipt whose first response never reached this tab.
  relayChatMessage({ socket, channelId, messageId });
  if (!saved.replayed && payload.withFrame === true && landmarkId &&
      landmarkId === worldOrigin?.landmarkId) {
    rememberFrame(pending, messageId, {
      viewer, nonce, channelId, subchannelId: 0,
      player: { world, channelId, landmarkId }
    });
  }
  return { messageId, timeStamp, withFrame: pending.has(messageId) };
}
