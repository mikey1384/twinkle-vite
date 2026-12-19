import { toBuildProfilePicUrl } from './buildProfilePicUrl';
import { getBlockListSnapshot, subscribeBlockList } from './blockList';

export { getBlockListSnapshot, subscribeBlockList };

export type ViewerBoardGameKind = 'chess' | 'omok';

export interface ViewerBoardGameMatch {
  partnerId: number;
  partnerUsername: string;
  partnerProfilePicUrl: string | null;
  game: ViewerBoardGameKind;
  channelId: number;
  pathId: number;
  isMyTurn: boolean;
  updatedAt: number;
}

export const BOARD_GAMES_REFRESH_DEBOUNCE_MS = 250;

function toPositiveSafeInt(value: unknown): number {
  const num = Number(value);
  return Number.isSafeInteger(num) && num > 0 ? num : 0;
}

function toNonNegativeTimestamp(value: unknown): number {
  const num = Number(value);
  return Number.isFinite(num) && num > 0 ? Math.floor(num) : 0;
}

function extractRawMatchList(rawInput: unknown): unknown[] {
  if (Array.isArray(rawInput)) {
    return rawInput;
  }
  if (
    rawInput &&
    typeof rawInput === 'object' &&
    Array.isArray((rawInput as Record<string, unknown>).matches)
  ) {
    return (rawInput as Record<string, unknown>).matches as unknown[];
  }
  return [];
}

/**
 * Returns true if a chat message event could change the viewer's active
 * Chess or Omok DM matches (move, challenge, resignation, abort, draw, win).
 */
export function isBoardGameChatMessage(message: unknown): boolean {
  if (!message || typeof message !== 'object') return false;
  const msg = message as Record<string, unknown>;
  if (msg.isChessMsg) return true;
  if (msg.chessState || msg.omokState) return true;
  if (msg.gameType === 'chess' || msg.gameType === 'omok') return true;
  if (
    typeof msg.gameWinnerId === 'number' ||
    Boolean(msg.isDraw) ||
    Boolean(msg.isAbort) ||
    Boolean(msg.isResign)
  ) {
    return true;
  }
  return false;
}

export function normalizeViewerBoardGameMatches(
  rawInput: unknown,
  {
    viewerUserId = 0,
    blockedUserIds,
    assetOrigin,
    chatIdBaseNumber = 0
  }: {
    viewerUserId?: number;
    blockedUserIds?: ReadonlySet<number>;
    assetOrigin: string;
    chatIdBaseNumber?: number;
  }
): ViewerBoardGameMatch[] {
  const rawList = extractRawMatchList(rawInput);
  if (rawList.length === 0) return [];

  const normalizedViewerId = toPositiveSafeInt(viewerUserId);
  const normalizedBase = toPositiveSafeInt(chatIdBaseNumber);
  const deduped = new Map<string, ViewerBoardGameMatch>();

  for (const rawEntry of rawList) {
    if (!rawEntry || typeof rawEntry !== 'object') continue;
    const entry = rawEntry as Record<string, unknown>;

    const rawGame =
      typeof entry.game === 'string' ? entry.game.trim().toLowerCase() : '';
    if (rawGame !== 'chess' && rawGame !== 'omok') continue;
    const game: ViewerBoardGameKind = rawGame;

    const partnerId = toPositiveSafeInt(entry.partnerId);
    if (!partnerId) continue;
    if (normalizedViewerId > 0 && partnerId === normalizedViewerId) continue;
    if (blockedUserIds?.has(partnerId)) continue;

    const partnerUsername =
      typeof entry.partnerUsername === 'string'
        ? entry.partnerUsername.trim()
        : '';
    if (!partnerUsername) continue;

    const channelId = toPositiveSafeInt(entry.channelId);
    if (!channelId) continue;

    const rawPathId = toPositiveSafeInt(entry.pathId);
    const pathId =
      rawPathId || (normalizedBase > 0 ? channelId + normalizedBase : 0);
    if (!pathId) continue;

    const updatedAt = toNonNegativeTimestamp(entry.updatedAt);
    const match: ViewerBoardGameMatch = {
      partnerId,
      partnerUsername,
      partnerProfilePicUrl: toBuildProfilePicUrl({
        src:
          typeof entry.partnerProfilePicUrl === 'string'
            ? entry.partnerProfilePicUrl
            : null,
        assetOrigin
      }),
      game,
      channelId,
      pathId,
      isMyTurn: Boolean(entry.isMyTurn),
      updatedAt
    };

    const key = `${game}:${channelId}`;
    const existing = deduped.get(key);
    if (!existing || match.updatedAt >= existing.updatedAt) {
      deduped.set(key, match);
    }
  }

  return Array.from(deduped.values()).sort((a, b) => {
    if (a.isMyTurn !== b.isMyTurn) return a.isMyTurn ? -1 : 1;
    if (a.updatedAt !== b.updatedAt) return b.updatedAt - a.updatedAt;
    if (a.channelId !== b.channelId) return a.channelId - b.channelId;
    return a.game.localeCompare(b.game);
  });
}

export function viewerBoardGamesSignature(
  matches: readonly ViewerBoardGameMatch[]
): string {
  return JSON.stringify(matches);
}

export function createActiveBoardGamesStore() {
  let ownerId = 0;
  let rawMatches: unknown[] = [];
  let lastFetchedAt = 0;
  const dataListeners = new Set<() => void>();
  const refreshListeners = new Set<() => void>();

  function emitData() {
    if (dataListeners.size === 0) return;
    for (const listener of Array.from(dataListeners)) {
      listener();
    }
  }

  return {
    setMatches(nextOwnerId: number, nextRawInput: unknown) {
      const normalizedOwner = toPositiveSafeInt(nextOwnerId);
      if (!normalizedOwner) {
        this.clear();
        return;
      }
      ownerId = normalizedOwner;
      rawMatches = extractRawMatchList(nextRawInput);
      lastFetchedAt = Date.now();
      emitData();
    },
    clear() {
      if (ownerId === 0 && rawMatches.length === 0) return;
      ownerId = 0;
      rawMatches = [];
      lastFetchedAt = 0;
      emitData();
    },
    getMatches({
      viewerUserId,
      blockedUserIds,
      assetOrigin,
      chatIdBaseNumber = 0
    }: {
      viewerUserId: number;
      blockedUserIds?: ReadonlySet<number>;
      assetOrigin: string;
      chatIdBaseNumber?: number;
    }): ViewerBoardGameMatch[] {
      const normalizedViewerId = toPositiveSafeInt(viewerUserId);
      if (!normalizedViewerId || ownerId !== normalizedViewerId) {
        return [];
      }
      return normalizeViewerBoardGameMatches(rawMatches, {
        viewerUserId: normalizedViewerId,
        blockedUserIds,
        assetOrigin,
        chatIdBaseNumber
      });
    },
    getMeta() {
      return { ownerId, lastFetchedAt };
    },
    subscribe(listener: () => void) {
      dataListeners.add(listener);
      return () => {
        dataListeners.delete(listener);
      };
    },
    notifyChanged() {
      if (refreshListeners.size === 0) return;
      for (const listener of Array.from(refreshListeners)) {
        listener();
      }
    },
    subscribeRefresh(listener: () => void) {
      refreshListeners.add(listener);
      return () => {
        refreshListeners.delete(listener);
      };
    },
    subscriberCount() {
      return dataListeners.size;
    },
    refreshSubscriberCount() {
      return refreshListeners.size;
    }
  };
}

export const activeBoardGamesStore = createActiveBoardGamesStore();
