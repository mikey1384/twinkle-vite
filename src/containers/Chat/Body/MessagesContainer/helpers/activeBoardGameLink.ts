import {
  getActiveGameMessageId,
  getLatestGameMessage,
  getLatestTerminalMessageId,
  hasPendingTerminalToken
} from '~/containers/Chat/helpers/gameMessageIds';

export const WORLD_COZY_HEARTH_BUILD_ID = 363;
export const WORLD_CHESS_TABLE_LANDMARK = 'viaduct.cozy-hearth-chess';
export const WORLD_OMOK_TABLE_LANDMARK = 'viaduct.cozy-hearth-omok';

export interface ActiveWorldBoardGameLink {
  game: 'chess' | 'omok';
  landmarkId: string;
  to: string;
}

function isTerminalBoardMessage(
  message: any,
  game: 'chess' | 'omok'
): boolean {
  if (!message || typeof message !== 'object') return false;
  if (
    typeof message.gameWinnerId === 'number' ||
    Boolean(message.isDraw) ||
    Boolean(message.isAbort) ||
    Boolean(message.isResign)
  ) {
    return true;
  }
  if (game === 'chess') {
    const state = message.chessState;
    if (
      state &&
      (state.isDraw || state.isStalemate || state.winnerId != null)
    ) {
      return true;
    }
  } else {
    const state = message.omokState;
    if (state && state.winnerId != null) {
      return true;
    }
  }
  return false;
}

function getLatestLoadedGameOverMessageId(
  channelState: any,
  game: 'chess' | 'omok'
): number | null {
  const messagesObj = channelState?.messagesObj;
  const messageIds: unknown[] = Array.isArray(channelState?.messageIds)
    ? channelState.messageIds
    : [];
  if (!messagesObj || messageIds.length === 0) return null;

  for (let i = 0; i < messageIds.length; i++) {
    const rawId = messageIds[i];
    const msg =
      messagesObj[rawId as any] ||
      (typeof rawId === 'number' || typeof rawId === 'string'
        ? messagesObj[String(rawId)] || messagesObj[Number(rawId)]
        : null);
    if (!msg || !msg.isChessMsg) continue;
    const isGameOver =
      typeof msg.gameWinnerId === 'number' ||
      Boolean(msg.isDraw) ||
      Boolean(msg.isAbort) ||
      Boolean(msg.isResign);
    if (!isGameOver) continue;
    const isOmok =
      msg.gameType === 'omok' ||
      Boolean(msg.omokState) ||
      /omok/i.test(String(msg.content || ''));
    if ((game === 'omok') !== isOmok) continue;
    const numericId = Number(msg.id ?? rawId);
    if (Number.isSafeInteger(numericId) && numericId > 0) {
      return numericId;
    }
  }
  return null;
}

function isGameActiveInChannel(
  channelState: any,
  game: 'chess' | 'omok'
): number | null {
  const activeMessageId = getActiveGameMessageId(channelState, game);
  if (!activeMessageId) return null;
  if (hasPendingTerminalToken(channelState, game)) return null;

  const terminalId = getLatestTerminalMessageId(channelState, game);
  if (terminalId && terminalId >= activeMessageId) return null;

  const loadedGameOverId = getLatestLoadedGameOverMessageId(channelState, game);
  if (loadedGameOverId && loadedGameOverId >= activeMessageId) return null;

  const messagesObj = channelState?.messagesObj || {};
  const directActiveMsg =
    messagesObj[activeMessageId] || messagesObj[String(activeMessageId)] || null;
  if (directActiveMsg && isTerminalBoardMessage(directActiveMsg, game)) {
    return null;
  }

  const latestMsg = getLatestGameMessage(channelState, game);
  if (
    latestMsg &&
    Number(latestMsg.id || 0) >= activeMessageId &&
    isTerminalBoardMessage(latestMsg, game)
  ) {
    return null;
  }

  return activeMessageId;
}

export function resolveActiveWorldBoardGameLink({
  currentChannel,
  partner
}: {
  currentChannel: any;
  partner?: { id?: number | null } | null;
}): ActiveWorldBoardGameLink | null {
  if (!currentChannel?.twoPeople) return null;
  const partnerId = Number(partner?.id || 0);
  if (!Number.isSafeInteger(partnerId) || partnerId <= 0) return null;

  const chessActiveId = isGameActiveInChannel(currentChannel, 'chess');
  const omokActiveId = isGameActiveInChannel(currentChannel, 'omok');
  if (!chessActiveId && !omokActiveId) return null;

  const game: 'chess' | 'omok' =
    omokActiveId && (!chessActiveId || omokActiveId > chessActiveId)
      ? 'omok'
      : 'chess';
  const landmarkId =
    game === 'omok' ? WORLD_OMOK_TABLE_LANDMARK : WORLD_CHESS_TABLE_LANDMARK;

  return {
    game,
    landmarkId,
    to: `/app/${WORLD_COZY_HEARTH_BUILD_ID}?joinLandmark=${landmarkId}&joinUser=${partnerId}`
  };
}
