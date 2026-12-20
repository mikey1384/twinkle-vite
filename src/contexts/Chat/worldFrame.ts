import { GENERAL_CHAT_ID } from '~/constants/defaultValues';
import { parseMessageSettings } from '~/containers/Chat/Message/MessageBody/messageSettings';

const path =
  /^https:\/\/d3jvoamd2k4p0s\.cloudfront\.net\/thumbs\/world-chat\/([1-9]\d*)\/[a-f0-9]{32}\.jpg$/;

export interface WorldFrame {
  width: number;
  height: number;
  url: string;
}

export interface WorldFrameUpdate {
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

// Keep a short overlay as the frame event can arrive before the text, before
// temp-ID reconciliation, or during a page fetch. Persisted settings cover reload.
export function receiveWorldFrame(state: any, update: WorldFrameUpdate) {
  if (update?.channelId !== GENERAL_CHAT_ID) return state;
  const { messageId, subchannelId = 0 } = update;
  const frame = readFrame(update.frame, messageId);
  if (!frame) return state;
  const previous = state.worldFrames?.[messageId];
  if (previous?.frame.url === frame.url) return state;
  const entries = Object.entries(state.worldFrames || {});
  return {
    ...state,
    worldFrames: {
      ...Object.fromEntries(entries.slice(-255)),
      [messageId]: { subchannelId: subchannelId || 0, frame }
    }
  };
}

export function getWorldFrame(
  settings: unknown,
  messageId: number,
  subchannelId: number,
  update?: Pick<WorldFrameUpdate, 'subchannelId' | 'frame'>
) {
  const { worldOrigin } = parseMessageSettings(settings);
  return (
    readFrame(worldOrigin?.frame, messageId) ||
    (update?.subchannelId === subchannelId ? update.frame : null)
  );
}
