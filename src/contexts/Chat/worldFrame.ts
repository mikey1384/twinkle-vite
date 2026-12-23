import { WORLD_ORIGIN_BUILD_ID } from '~/helpers/generalChatFeed';
import { GENERAL_CHAT_ID } from '~/constants/defaultValues';
import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';

const path =
  /^https:\/\/d3jvoamd2k4p0s\.cloudfront\.net\/thumbs\/world-chat\/([1-9]\d*)\/[a-f0-9]{32}\.jpg$/;

export interface WorldFrame {
  width: number;
  height: number;
  url: string;
}

export type PlayerWorld = 'firestar' | 'atlas';

export function isPlayerWorld(value: unknown): value is PlayerWorld {
  return value === 'firestar' || value === 'atlas';
}

export interface PlayerFrameTarget {
  world: PlayerWorld;
  landmarkId: string;
  channelId: number;
}

export interface WorldFrameUpdate {
  playerWorld?: PlayerWorld;
  landmarkId?: string;
  messageId: number;
  channelId: number;
  subchannelId?: number | null;
  frame: WorldFrame;
}

export function readFrame(raw: unknown, id: number): WorldFrame | null {
  if (!raw || typeof raw !== 'object' || !Number.isSafeInteger(id)) return null;
  const { width, height, url } = raw as WorldFrame;
  if (
    typeof url !== 'string' ||
    path.exec(url)?.[1] !== String(id) ||
    !Number.isInteger(width) ||
    width < 1 ||
    width > 640 ||
    !Number.isInteger(height) ||
    height < 1 ||
    height > 360
  )
    return null;
  return { width, height, url };
}

export function matchesWorld(world: PlayerWorld, landmarkId: unknown) {
  if (typeof landmarkId !== 'string' || !landmarkId) return false;
  return landmarkId.startsWith('firestar.') === (world === 'firestar');
}

// Keep a short overlay as the frame event can arrive before the text, before
// temp-ID reconciliation, or during a page fetch. Persisted settings cover reload.
export function receiveWorldFrame(state: any, update: WorldFrameUpdate) {
  if (!update || !Number.isSafeInteger(update.channelId) || update.channelId <= 0)
    return state;
  const { messageId, channelId, playerWorld, landmarkId } = update;
  const subchannelId = update.subchannelId ?? 0;
  if (channelId === GENERAL_CHAT_ID
    ? playerWorld !== undefined
    : !isPlayerWorld(playerWorld) || subchannelId !== 0 ||
      !matchesWorld(playerWorld, landmarkId)) return state;
  const frame = readFrame(update.frame, messageId);
  if (!frame) return state;
  const previous = state.worldFrames?.[messageId];
  if (previous?.frame.url === frame.url && previous.channelId === channelId &&
      previous.subchannelId === subchannelId && previous.playerWorld === playerWorld &&
      previous.landmarkId === landmarkId) return state;
  const entries = Object.entries(state.worldFrames || {});
  return {
    ...state,
    worldFrames: {
      ...Object.fromEntries(entries.slice(-255)),
      [messageId]: { messageId, channelId, playerWorld, landmarkId, subchannelId, frame }
    }
  };
}

export function getWorldFrame(
  settings: unknown,
  messageId: number,
  subchannelId: number,
  update?: WorldFrameUpdate,
  channelId: number = GENERAL_CHAT_ID,
  playerWorld?: PlayerWorld
) {
  const { worldOrigin } = parseMessageSettings(settings);
  if (worldOrigin?.buildId !== WORLD_ORIGIN_BUILD_ID) return null;
  if (channelId !== GENERAL_CHAT_ID &&
      (!isPlayerWorld(playerWorld) || subchannelId !== 0 ||
       !matchesWorld(playerWorld, worldOrigin.landmarkId))) return null;
  const persisted = readFrame(worldOrigin.frame, messageId);
  if (persisted) return persisted;
  if (!update || update.messageId !== messageId ||
      update.channelId !== channelId || update.subchannelId !== subchannelId ||
      update.playerWorld !== playerWorld ||
      (playerWorld && update.landmarkId !== worldOrigin.landmarkId)) return null;
  return readFrame(update.frame, messageId);
}
