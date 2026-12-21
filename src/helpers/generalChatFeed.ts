import {
  GENERAL_CHAT_ID,
  wordleGuessReaction,
  wordLevelHash
} from '~/constants/defaultValues';
import {
  getChatMessageKind,
  type ChatMessageKind
} from '~/helpers/chatMessageCapabilities';
import { getReplyTargetSummary } from '~/containers/Chat/Message/MessageBody/replyTargetSummary';
import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';
import { toBuildProfilePicUrl } from './buildProfilePicUrl';
import { getBlockListSnapshot, subscribeBlockList } from './blockList';

export { GENERAL_CHAT_ID, getBlockListSnapshot, subscribeBlockList };

export const WORLD_ORIGIN_BUILD_ID = 363;
export const WORLD_LANDMARK_ID_PATTERN = /^[a-zA-Z0-9._-]{1,96}$/;
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/g;

export interface WorldOriginMeta {
  buildId: number;
  landmarkId?: string;
  landmarkLabel?: string;
}

// The static Visit link follows the room shown in the image. Live Join
// independently follows the sender's current presence.
export function worldMessageDestination(origin: WorldOriginMeta) {
  const room = /^firestar\.([a-z0-9-]+)$/.exec(origin.landmarkId || '')?.[1];
  const params = new URLSearchParams(
    room
      ? { world: 'firestar', worldKey: room }
      : {
          world: 'twinkle',
          joinLandmark: origin.landmarkId || 'commons.star-arch-plaza'
        }
  );
  const world = room ? "Firestar's World" : '3D Twinkle World';
  const place = origin.landmarkLabel || (room ? world : 'Twinkle World');
  return {
    href: `/app/${origin.buildId}?${params}`,
    world,
    region: room,
    place,
    badge: room ? 'Firestar' : '3D',
    title:
      origin.landmarkId && origin.landmarkLabel && place !== world
        ? `Visit ${place} in ${world}`
        : `Visit ${world}`
  };
}

export interface WorldChatTab {
  id: number;
  key: string;
  label: string;
  isRestricted: boolean;
  canSend: boolean;
}

export interface WorldChatSummary {
  text: string;
  tone: 'gold' | 'green' | 'amber' | 'neutral';
  badge?: string;
}

export interface WorldChatReplyTo {
  id: number;
  userId: number;
  username: string;
  content: string;
  summary?: string;
}

export interface WorldChatAttachment {
  fileName: string;
  filePath?: string;
  thumbUrl?: string | null;
  mimeType?: string;
  kind: 'image' | 'video' | 'audio' | 'file';
}

export interface WorldChatWordle {
  isSolved: boolean;
  isStrict: boolean;
  numGuesses: number;
  solution: string;
  wordLevel: number;
  wordLevelLabel: string;
  xpRewardAmount: number;
  reactionBadge: string | null;
  bonusLabel: string | null;
}

export interface WorldChatReaction {
  type: string;
  count: number;
  reactedByMe: boolean;
}

export interface WorldChatMessage {
  id: number;
  scope: number;
  userId: number;
  username: string;
  profilePicUrl: string | null;
  timeStamp: number;
  kind: ChatMessageKind;
  content: string;
  summary: WorldChatSummary | null;
  replyTo: WorldChatReplyTo | null;
  attachment: WorldChatAttachment | null;
  wordle: WorldChatWordle | null;
  reactions: WorldChatReaction[];
  isNotification: boolean;
  isBlockedAuthor: boolean;
  worldOrigin: WorldOriginMeta | null;
}

export interface GeneralChatSubchannelMeta {
  id: number;
  path: string;
  label: string;
  isRestricted: boolean;
}

export interface GeneralChatMetadata {
  subchannelIds: number[];
  subchannelObj: Record<number, GeneralChatSubchannelMeta>;
  loaded: boolean;
}

export type GeneralChatFeedEvent =
  | {
      type: 'message';
      subchannelId: number;
      rawMessage: Record<string, any>;
    }
  | {
      type: 'edit';
      subchannelId: number;
      messageId: number;
      content: string;
      settings?: Record<string, unknown>;
    }
  | {
      type: 'delete';
      subchannelId: number;
      messageId: number;
    }
  | {
      type: 'reaction';
      subchannelId: number;
      messageId: number;
      reactions: any[];
    }
  | {
      type: 'tabs';
      metadata: GeneralChatMetadata;
    };

export function sanitizeWorldLandmarkId(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!WORLD_LANDMARK_ID_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

export function sanitizeWorldLandmarkLabel(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    .replace(/\s+/g, ' ')
    .replace(CONTROL_CHAR_PATTERN, '')
    .trim();
  if (!cleaned) return undefined;
  return cleaned.slice(0, 80);
}

export function buildWorldOrigin({
  buildId = WORLD_ORIGIN_BUILD_ID,
  landmarkId,
  landmarkLabel
}: {
  buildId?: number;
  landmarkId?: unknown;
  landmarkLabel?: unknown;
} = {}): WorldOriginMeta {
  const normalizedBuildId = Number(buildId || WORLD_ORIGIN_BUILD_ID);
  const safeLandmarkId = sanitizeWorldLandmarkId(landmarkId);
  const safeLandmarkLabel = sanitizeWorldLandmarkLabel(landmarkLabel);
  return {
    buildId:
      Number.isSafeInteger(normalizedBuildId) && normalizedBuildId > 0
        ? normalizedBuildId
        : WORLD_ORIGIN_BUILD_ID,
    ...(safeLandmarkId ? { landmarkId: safeLandmarkId } : {}),
    ...(safeLandmarkLabel ? { landmarkLabel: safeLandmarkLabel } : {})
  };
}

export function getMessageWorldOrigin(settings: unknown): WorldOriginMeta | null {
  const raw = parseMessageSettings(settings)?.worldOrigin;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const buildId = Number((raw as Record<string, unknown>).buildId || 0);
  if (!Number.isSafeInteger(buildId) || buildId <= 0) return null;
  const landmarkId = sanitizeWorldLandmarkId(
    (raw as Record<string, unknown>).landmarkId
  );
  const landmarkLabel = sanitizeWorldLandmarkLabel(
    (raw as Record<string, unknown>).landmarkLabel
  );
  return {
    buildId,
    ...(landmarkId ? { landmarkId } : {}),
    ...(landmarkLabel ? { landmarkLabel } : {})
  };
}

function isFlagSet(value: unknown): boolean {
  return value === true || Number(value || 0) === 1;
}

function getWordLevelLabel(wordLevel: number): string {
  const info = wordLevelHash[wordLevel] || wordLevelHash[1];
  return info?.label || 'basic';
}

function formatWordleMessage(wordleResult: Record<string, any>): {
  wordle: WorldChatWordle;
  summary: WorldChatSummary;
} {
  const isSolved = Boolean(wordleResult.isSolved);
  const isStrict = Boolean(wordleResult.isStrict);
  const numGuesses = Math.max(0, Number(wordleResult.numGuesses || 0));
  const solution = String(wordleResult.solution || '').trim().toUpperCase();
  const wordLevel = Number(wordleResult.wordLevel ?? 1);
  const wordLevelLabel = getWordLevelLabel(wordLevel);
  const xpRewardAmount = Math.max(0, Number(wordleResult.xpRewardAmount || 0));
  const reactionBadge =
    isSolved && wordleGuessReaction[numGuesses]
      ? wordleGuessReaction[numGuesses]
      : null;
  const bonusLabel =
    isSolved && isStrict && numGuesses >= 3 ? 'double reward bonus' : null;

  const article = /^[aeiou]/i.test(wordLevelLabel) ? 'an' : 'a';
  const solutionPart = solution ? ` (${solution})` : '';
  const xpPart =
    xpRewardAmount > 0 ? ` · +${xpRewardAmount.toLocaleString('en-US')} XP` : '';
  const strictPart = bonusLabel ? ' · 2× strict' : '';

  const text = isSolved
    ? `solved ${article} ${wordLevelLabel} Wordle${solutionPart} in ${numGuesses}/6${xpPart}${strictPart}`
    : `tried ${article} ${wordLevelLabel} Wordle${solutionPart}${xpPart}`;

  const tone: WorldChatSummary['tone'] = !isSolved
    ? 'amber'
    : numGuesses <= 2 || wordLevel >= 5
      ? 'gold'
      : 'green';

  const badge = reactionBadge || (bonusLabel ? '2× STRICT' : undefined);

  return {
    wordle: {
      isSolved,
      isStrict,
      numGuesses,
      solution,
      wordLevel,
      wordLevelLabel,
      xpRewardAmount,
      reactionBadge,
      bonusLabel
    },
    summary: {
      text,
      tone,
      ...(badge ? { badge } : {})
    }
  };
}

function inferAttachmentKind(
  fileName: string,
  mimeType?: string
): WorldChatAttachment['kind'] {
  const mime = String(mimeType || '').toLowerCase();
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (['png', 'jpg', 'jpeg', 'gif', 'webp', 'avif', 'heic', 'svg'].includes(ext)) {
    return 'image';
  }
  if (['mp4', 'mov', 'webm', 'm4v', 'mkv'].includes(ext)) {
    return 'video';
  }
  if (['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)) {
    return 'audio';
  }
  return 'file';
}

export function normalizeGeneralChatReactions(
  rawReactions: unknown,
  myId: number
): WorldChatReaction[] {
  if (!Array.isArray(rawReactions) || rawReactions.length === 0) return [];
  const byType = new Map<string, { count: number; reactedByMe: boolean }>();
  const normalizedMyId = Number(myId || 0);
  for (const item of rawReactions) {
    if (!item || typeof item !== 'object') continue;
    const type = String((item as any).type || (item as any).reaction || '').trim();
    if (!type) continue;
    const existing = byType.get(type) || { count: 0, reactedByMe: false };
    if (typeof (item as any).count === 'number') {
      existing.count += Math.max(0, Number((item as any).count));
      if ((item as any).reactedByMe === true) {
        existing.reactedByMe = true;
      }
    } else {
      existing.count += 1;
      if (normalizedMyId > 0 && Number((item as any).userId || 0) === normalizedMyId) {
        existing.reactedByMe = true;
      }
    }
    byType.set(type, existing);
  }
  const result: WorldChatReaction[] = [];
  for (const [type, value] of byType.entries()) {
    if (value.count > 0) {
      result.push({
        type,
        count: value.count,
        reactedByMe: value.reactedByMe
      });
    }
  }
  return result;
}

export function normalizeGeneralChatMessage(
  raw: Record<string, any>,
  {
    myId = 0,
    isAdmin: _isAdmin = false,
    blockedIds,
    assetOrigin = ''
  }: {
    myId?: number;
    isAdmin?: boolean;
    blockedIds?: ReadonlySet<number>;
    assetOrigin?: string;
  } = {}
): WorldChatMessage {
  const id = Number(raw?.id || 0);
  const scope = Math.max(0, Number(raw?.subchannelId || 0));
  const userId = Number(raw?.userId || 0);
  const username = String(raw?.username || '').trim();
  const timeStamp = Number(raw?.timeStamp || 0);
  const kind = getChatMessageKind(raw || {});
  const content = typeof raw?.content === 'string' ? raw.content : '';
  const isNotification = isFlagSet(raw?.isNotification);
  const normalizedMyId = Number(myId || 0);
  const isBlockedAuthor =
    !isNotification &&
    userId > 0 &&
    userId !== normalizedMyId &&
    Boolean(blockedIds?.has(userId));

  let wordle: WorldChatWordle | null = null;
  let summary: WorldChatSummary | null = null;

  if (kind === 'wordleResult' && raw?.wordleResult && typeof raw.wordleResult === 'object') {
    const formatted = formatWordleMessage(raw.wordleResult);
    wordle = formatted.wordle;
    summary = formatted.summary;
  } else if (kind !== 'message') {
    const targetSummary = getReplyTargetSummary(raw, { myId: normalizedMyId });
    if (targetSummary?.label) {
      const text = targetSummary.detail
        ? `${targetSummary.label} · ${targetSummary.detail}`
        : targetSummary.label;
      summary = {
        text,
        tone: 'neutral'
      };
    } else if (content.trim()) {
      summary = {
        text: content.trim(),
        tone: 'neutral'
      };
    }
  }

  let replyTo: WorldChatReplyTo | null = null;
  if (raw?.targetMessage && typeof raw.targetMessage === 'object') {
    const target = raw.targetMessage;
    const targetId = Number(target.id || 0);
    if (targetId > 0) {
      let targetSummaryText: string | undefined;
      if (target.wordleResult && typeof target.wordleResult === 'object') {
        targetSummaryText = formatWordleMessage(target.wordleResult).summary.text;
      } else {
        const s = getReplyTargetSummary(target, { myId: normalizedMyId });
        if (s?.label) {
          targetSummaryText = s.detail ? `${s.label} · ${s.detail}` : s.label;
        }
      }
      replyTo = {
        id: targetId,
        userId: Number(target.userId || 0),
        username: String(target.username || '').trim(),
        content: typeof target.content === 'string' ? target.content : '',
        ...(targetSummaryText ? { summary: targetSummaryText } : {})
      };
    }
  }

  let attachment: WorldChatAttachment | null = null;
  const fileName = typeof raw?.fileName === 'string' ? raw.fileName.trim() : '';
  if (fileName && !isFlagSet(raw?.attachmentHidden)) {
    const filePath =
      typeof raw?.filePath === 'string' && raw.filePath.trim()
        ? raw.filePath.trim()
        : undefined;
    const rawThumbUrl =
      typeof raw?.thumbUrl === 'string' && raw.thumbUrl.trim()
        ? raw.thumbUrl.trim()
        : undefined;
    const resolvedThumbUrl = rawThumbUrl
      ? assetOrigin
        ? toBuildProfilePicUrl({ src: rawThumbUrl, assetOrigin })
        : rawThumbUrl
      : null;
    const mimeType =
      typeof raw?.mimeType === 'string' && raw.mimeType.trim()
        ? raw.mimeType.trim()
        : undefined;
    attachment = {
      fileName,
      ...(filePath ? { filePath } : {}),
      ...(resolvedThumbUrl ? { thumbUrl: resolvedThumbUrl } : {}),
      ...(mimeType ? { mimeType } : {}),
      kind: inferAttachmentKind(fileName, mimeType)
    };
  }

  const profilePicUrl = assetOrigin
    ? toBuildProfilePicUrl({ src: raw?.profilePicUrl, assetOrigin })
    : typeof raw?.profilePicUrl === 'string' && raw.profilePicUrl.trim()
      ? raw.profilePicUrl.trim()
      : null;

  return {
    id,
    scope,
    userId,
    username,
    profilePicUrl,
    timeStamp,
    kind,
    content,
    summary,
    replyTo,
    attachment,
    wordle,
    reactions: normalizeGeneralChatReactions(raw?.reactions, normalizedMyId),
    isNotification,
    isBlockedAuthor,
    worldOrigin: getMessageWorldOrigin(raw?.settings)
  };
}

export function isVisibleGeneralChatMessage(message: WorldChatMessage): boolean {
  return message.isNotification || !message.isBlockedAuthor;
}

export function normalizeGeneralChatMessages(
  rawMessages: readonly Record<string, any>[],
  options: {
    myId?: number;
    isAdmin?: boolean;
    blockedIds?: ReadonlySet<number>;
    assetOrigin?: string;
  } = {}
): WorldChatMessage[] {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) return [];
  const results: WorldChatMessage[] = [];
  for (const raw of rawMessages) {
    if (!raw || typeof raw !== 'object') continue;
    const normalized = normalizeGeneralChatMessage(raw, options);
    if (normalized.id > 0 && isVisibleGeneralChatMessage(normalized)) {
      results.push(normalized);
    }
  }
  return results;
}

export function extractGeneralChatMetadata(
  channel: Record<string, any> | null | undefined
): GeneralChatMetadata | null {
  if (!channel || typeof channel !== 'object') return null;
  const rawIds = Array.isArray(channel.subchannelIds) ? channel.subchannelIds : [];
  const rawObj =
    channel.subchannelObj && typeof channel.subchannelObj === 'object'
      ? channel.subchannelObj
      : {};
  const idSet = new Set<number>();
  for (const rawId of rawIds) {
    const id = Number(rawId);
    if (Number.isSafeInteger(id) && id > 0) idSet.add(id);
  }
  for (const key of Object.keys(rawObj)) {
    const id = Number(rawObj[key]?.id ?? key);
    if (Number.isSafeInteger(id) && id > 0) idSet.add(id);
  }
  const subchannelIds = Array.from(idSet).sort((a, b) => a - b);
  const subchannelObj: Record<number, GeneralChatSubchannelMeta> = {};
  for (const id of subchannelIds) {
    const sc = rawObj[id] || rawObj[String(id)];
    if (!sc || typeof sc !== 'object') continue;
    const path = String(sc.path || '').trim() || `sub-${id}`;
    const label = String(sc.label || '').trim() || `Channel ${id}`;
    subchannelObj[id] = {
      id,
      path,
      label,
      isRestricted: isFlagSet(sc.isRestricted)
    };
  }
  const validIds = subchannelIds.filter((id) => Boolean(subchannelObj[id]));
  return {
    subchannelIds: validIds,
    subchannelObj,
    loaded: validIds.length > 0 || Boolean(channel.loaded)
  };
}

export function buildGeneralChatTabs({
  subchannelIds = [],
  subchannelObj = {},
  isLoggedIn,
  isChatBanned,
  isAdmin
}: {
  subchannelIds?: readonly number[];
  subchannelObj?: Record<number | string, any>;
  isLoggedIn: boolean;
  isChatBanned: boolean;
  isAdmin: boolean;
}): WorldChatTab[] {
  const canSendMain = Boolean(isLoggedIn && !isChatBanned);
  const tabs: WorldChatTab[] = [
    {
      id: 0,
      key: 'main',
      label: 'Main',
      isRestricted: false,
      canSend: canSendMain
    }
  ];
  const idSet = new Set<number>();
  for (const rawId of subchannelIds || []) {
    const id = Number(rawId);
    if (Number.isSafeInteger(id) && id > 0) idSet.add(id);
  }
  for (const key of Object.keys(subchannelObj || {})) {
    const sc = subchannelObj[key];
    const id = Number(sc?.id ?? key);
    if (Number.isSafeInteger(id) && id > 0) idSet.add(id);
  }
  const sortedIds = Array.from(idSet).sort((a, b) => a - b);
  for (const id of sortedIds) {
    const sc = subchannelObj?.[id] || subchannelObj?.[String(id)];
    if (!sc || typeof sc !== 'object') continue;
    const isRestricted = isFlagSet(sc.isRestricted);
    const key = String(sc.path || '').trim() || `sub-${id}`;
    const label = String(sc.label || '').trim() || `Channel ${id}`;
    tabs.push({
      id,
      key,
      label,
      isRestricted,
      canSend: Boolean(isLoggedIn && !isChatBanned && (!isRestricted || isAdmin))
    });
  }
  return tabs;
}

export function isValidGeneralChatSubchannelId(
  subchannelId: number,
  metadata: GeneralChatMetadata | null | undefined
): boolean {
  if (subchannelId === 0) return true;
  if (!Number.isSafeInteger(subchannelId) || subchannelId < 0) return false;
  return Boolean(metadata?.subchannelObj?.[subchannelId]);
}

function generalChatMetadataSignature(metadata: GeneralChatMetadata | null): string {
  if (!metadata) return '';
  return JSON.stringify(
    metadata.subchannelIds.map((id) => {
      const sc = metadata.subchannelObj[id];
      return [id, sc?.path || '', sc?.label || '', Boolean(sc?.isRestricted)];
    })
  );
}

export function createGeneralChatFeedStore() {
  let metadata: GeneralChatMetadata | null = null;
  let metadataSignature = '';
  const listeners = new Set<(event: GeneralChatFeedEvent) => void>();

  return {
    setChannelMetadata(channel: Record<string, any> | null | undefined) {
      const next = extractGeneralChatMetadata(channel);
      if (!next) return;
      const nextSig = generalChatMetadataSignature(next);
      // Do not overwrite hydrated subchannel metadata with an empty shell
      if (
        metadata &&
        metadata.subchannelIds.length > 0 &&
        next.subchannelIds.length === 0
      ) {
        return;
      }
      metadata = next;
      if (nextSig === metadataSignature) return;
      metadataSignature = nextSig;
      if (listeners.size === 0) return;
      for (const listener of listeners) {
        listener({ type: 'tabs', metadata: next });
      }
    },
    getChannelMetadata(): GeneralChatMetadata | null {
      return metadata;
    },
    emitEvent(event: GeneralChatFeedEvent) {
      if (listeners.size === 0) return;
      for (const listener of listeners) {
        listener(event);
      }
    },
    subscribe(listener: (event: GeneralChatFeedEvent) => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscriberCount() {
      return listeners.size;
    },
    resetForTest() {
      metadata = null;
      metadataSignature = '';
      listeners.clear();
    }
  };
}

export const generalChatFeedStore = createGeneralChatFeedStore();

export function subscribeGeneralChatFeed(
  listener: (event: GeneralChatFeedEvent) => void
) {
  return generalChatFeedStore.subscribe(listener);
}
