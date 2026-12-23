import { cloudFrontURL, GENERAL_CHAT_ID } from '~/constants/defaultValues';
import {
  getMessageWorldOrigin,
  WORLD_ORIGIN_BUILD_ID
} from '~/helpers/generalChatFeed';
import { isPresenceHidden } from '~/helpers/hiddenPresence';
import { isPlayerWorld, type PlayerWorld } from './worldFrame';

export const PLAYER_WORLD_LABELS: Record<PlayerWorld, string> = {
  firestar: "Firestar's World",
  atlas: 'Twinkle World 3D'
};

export interface PlayerRegionOption {
  id: string;
  label: string;
  regionKey?: string;
}

export const FIRESTAR_REGION_OPTIONS: readonly PlayerRegionOption[] = [
  { id: 'firestar.main', regionKey: 'main', label: "Firestar's World" },
  {
    id: 'firestar.previous-world',
    regionKey: 'previous-world',
    label: 'Previous World'
  },
  { id: 'firestar.tnt-world', regionKey: 'tnt-world', label: 'TNT World' },
  {
    id: 'firestar.cliff-world',
    regionKey: 'cliff-world',
    label: 'Cliff World'
  },
  { id: 'firestar.cave-world', regionKey: 'cave-world', label: 'Cave World' },
  {
    id: 'firestar.jungle-world',
    regionKey: 'jungle-world',
    label: 'Jungle World'
  },
  {
    id: 'firestar.ocean-world',
    regionKey: 'ocean-world',
    label: 'Ocean World'
  },
  {
    id: 'firestar.snow-mountain',
    regionKey: 'snow-mountain',
    label: 'Snow Mountain'
  },
  {
    id: 'firestar.glass-island',
    regionKey: 'glass-island',
    label: 'Glass Island'
  },
  {
    id: 'firestar.desert-world',
    regionKey: 'desert-world',
    label: 'Desert World'
  },
  { id: 'firestar.maze-world', regionKey: 'maze-world', label: 'Maze World' },
  { id: 'firestar.ender-world', regionKey: 'ender-world', label: 'Ender World' }
];

const FIRESTAR_REGION_LABEL_MAP = new Map<string, string>(
  FIRESTAR_REGION_OPTIONS.map((option) => [option.id, option.label])
);

export interface PlayerChannelSummary {
  buildId: number;
  buildTitle: string;
  buildThumbnailUrl: string | null;
  worldKey: PlayerWorld;
  displayName: string;
  playUrl: string;
  onlineCount?: number;
  capabilities: {
    regionFilter: boolean;
    landMarket: boolean;
    summonTrade: boolean;
  };
}

export interface PlayerRoomSummary {
  world: PlayerWorld;
  channelId: number;
  pathId: number;
  name: string;
  isMember: boolean;
  buildId?: number;
  buildThumbnailUrl?: string | null;
  playUrl?: string;
}

export function formatPlayerRoomName(
  world: unknown,
  channelName?: string | null
): string {
  const raw = typeof channelName === 'string' ? channelName : '';
  if (!isPlayerWorld(world)) return raw;
  const trimmed = raw.trim();
  if (!trimmed) return PLAYER_WORLD_LABELS[world];
  const stripped = trimmed.replace(/\s*[·•-]\s*Player Chat$/i, '').trim();
  return stripped || PLAYER_WORLD_LABELS[world];
}

// Strictly server-bound detection by build_player_channels.worldKey
// (currentChannel.playerWorld / playerChannel.worldKey), never by channel name.
export function getActivePlayerWorld(
  channel: any,
  selectedChannelId?: number
): PlayerWorld | null {
  const world = channel?.playerChannel?.worldKey ?? channel?.playerWorld;
  if (!channel || !isPlayerWorld(world)) return null;
  const channelId = Number(channel.id || 0);
  if (!channelId || channelId === GENERAL_CHAT_ID) return null;
  if (
    selectedChannelId !== undefined &&
    channelId !== Number(selectedChannelId)
  ) {
    return null;
  }
  if (!channel.isPublic || channel.twoPeople) return null;
  return world;
}

const SAFE_HTTPS_THUMB_URL = /^https:\/\/[^\s"'()<>\\\u0000-\u001f\u007f]+$/;

export function sanitizePlayerThumbUrl(value?: unknown): string | null {
  const trimmed = typeof value === 'string' ? value.trim() : '';
  if (!trimmed || !SAFE_HTTPS_THUMB_URL.test(trimmed)) return null;
  return trimmed;
}

export function getPlayerChannelInfo(
  channel: any,
  selectedChannelId?: number
): PlayerChannelSummary | null {
  const world = getActivePlayerWorld(channel, selectedChannelId);
  if (!world) return null;
  const serverSummary = channel?.playerChannel;
  const buildId =
    Number(serverSummary?.buildId) > 0
      ? Number(serverSummary.buildId)
      : WORLD_ORIGIN_BUILD_ID;
  const displayName = formatPlayerRoomName(
    world,
    serverSummary?.displayName || channel?.channelName
  );
  const thumbFallback =
    typeof channel?.thumbPath === 'string' && channel.thumbPath.trim()
      ? sanitizePlayerThumbUrl(
          `${cloudFrontURL}/thumbs/${channel.thumbPath.trim()}/thumb.png`
        )
      : null;
  const buildThumbnailUrl =
    sanitizePlayerThumbUrl(serverSummary?.buildThumbnailUrl) ?? thumbFallback;
  const playUrl =
    typeof serverSummary?.playUrl === 'string' &&
    serverSummary.playUrl.startsWith('/app/')
      ? serverSummary.playUrl
      : `/app/${buildId}?world=${world === 'firestar' ? 'firestar' : 'twinkle'}`;
  const isFirestar = world === 'firestar';
  return {
    buildId,
    buildTitle:
      typeof serverSummary?.buildTitle === 'string' &&
      serverSummary.buildTitle.trim()
        ? serverSummary.buildTitle.trim()
        : displayName,
    buildThumbnailUrl,
    worldKey: world,
    displayName,
    playUrl,
    capabilities: {
      regionFilter: serverSummary?.capabilities?.regionFilter !== false,
      landMarket:
        typeof serverSummary?.capabilities?.landMarket === 'boolean'
          ? serverSummary.capabilities.landMarket
          : isFirestar,
      summonTrade:
        typeof serverSummary?.capabilities?.summonTrade === 'boolean'
          ? serverSummary.capabilities.summonTrade
          : isFirestar
    }
  };
}

export function firestarRegionKeyFromLandmark(
  landmarkId?: string | null
): string {
  const match = /^firestar\.([a-z0-9-]+)$/.exec(landmarkId || '');
  return match ? match[1] : 'main';
}

function humanizeLandmarkSlug(landmarkId: string): string {
  const tail = landmarkId.includes('.')
    ? landmarkId.slice(landmarkId.lastIndexOf('.') + 1)
    : landmarkId;
  const words = tail
    .split(/[-_]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1));
  return words.join(' ') || landmarkId;
}

export function playerRegionLabel(
  world: PlayerWorld,
  landmarkId?: string | null,
  explicitLabel?: string | null
): string {
  const cleanExplicit =
    typeof explicitLabel === 'string' ? explicitLabel.trim() : '';
  if (cleanExplicit) return cleanExplicit;
  const cleanId = typeof landmarkId === 'string' ? landmarkId.trim() : '';
  if (!cleanId) return 'All regions';
  if (world === 'firestar') {
    return FIRESTAR_REGION_LABEL_MAP.get(cleanId) || humanizeLandmarkSlug(cleanId);
  }
  return humanizeLandmarkSlug(cleanId);
}

// Someone live in the game can be joined from their newest game message only.
// What they typed on the website or have not finished sending does not count.
// Newest message first.
export function newestGameMessages(messages: readonly any[]) {
  const messageIds = new Set<number>();
  const senderIds = new Set<number>();
  for (const message of messages) {
    const senderId = Number(message?.userId || 0);
    if (
      !senderId ||
      senderIds.has(senderId) ||
      !Number.isSafeInteger(message.id) ||
      message.id <= 0 ||
      getMessageWorldOrigin(message.settings)?.buildId !== WORLD_ORIGIN_BUILD_ID
    )
      continue;
    senderIds.add(senderId);
    messageIds.add(message.id);
  }
  return { messageIds, senderIds };
}

// Both messages were sent from the game, and from the same place in it.
export function isSameGamePlace(settings: unknown, previous: unknown) {
  const origin = getMessageWorldOrigin(settings);
  const before = getMessageWorldOrigin(previous);
  return (
    origin?.buildId === WORLD_ORIGIN_BUILD_ID &&
    before?.buildId === WORLD_ORIGIN_BUILD_ID &&
    origin.landmarkId === before.landmarkId
  );
}

export function buildPlayerPlayHref(
  world: PlayerWorld,
  basePlayUrl: string,
  selectedRegion?: string
): string {
  const region = typeof selectedRegion === 'string' ? selectedRegion.trim() : '';
  if (!region) return basePlayUrl;
  const [pathOnly, existingQuery] = basePlayUrl.split('?');
  const params = new URLSearchParams(existingQuery || '');
  if (world === 'firestar') {
    const key = firestarRegionKeyFromLandmark(region);
    params.set('world', 'firestar');
    if (key) params.set('worldKey', key);
  } else {
    params.set('world', 'twinkle');
    params.set('joinLandmark', region);
  }
  return `${pathOnly}?${params.toString()}`;
}

export function matchesPlayerRegionFilter(
  landmarkId: string | undefined | null,
  selectedRegion?: string
): boolean {
  const filter = typeof selectedRegion === 'string' ? selectedRegion.trim() : '';
  if (!filter) return true;
  return (landmarkId || '').trim() === filter;
}

export function collectAtlasRegionOptions(
  entries: Array<{ landmarkId?: string | null; landmarkLabel?: string | null }>
): PlayerRegionOption[] {
  const map = new Map<string, PlayerRegionOption>();
  for (const entry of entries) {
    const id = typeof entry?.landmarkId === 'string' ? entry.landmarkId.trim() : '';
    if (!id || id.startsWith('firestar.')) continue;
    const label = playerRegionLabel('atlas', id, entry.landmarkLabel);
    if (!map.has(id) || (entry.landmarkLabel && map.get(id)?.label !== label)) {
      map.set(id, { id, label });
    }
  }
  return Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label));
}

export function isPlayerRoomJoined({
  room,
  userId,
  homeChannelIds,
  favoriteChannelIds,
  channelsObj
}: {
  room: PlayerRoomSummary;
  userId: number;
  homeChannelIds: number[];
  favoriteChannelIds: number[];
  channelsObj: Record<number, any>;
}): boolean {
  const channelId = Number(room.channelId);
  const channel = channelsObj?.[channelId];
  if (channel?.channelUnavailable) return false;

  const inSidebarList =
    homeChannelIds.includes(channelId) ||
    favoriteChannelIds.includes(channelId);
  if (inSidebarList && !channel?.isHidden) {
    return true;
  }

  if (channel && Array.isArray(channel.allMemberIds)) {
    if (channel.allMemberIds.includes(userId) && !channel.isHidden) {
      return true;
    }
    // LEAVE_CHANNEL sets loaded: false and strips userId from allMemberIds.
    if (channel.loaded === false && !channel.allMemberIds.includes(userId)) {
      return false;
    }
  }

  return Boolean(room.isMember);
}

export function filterUnjoinedPlayerRooms({
  rooms,
  userId,
  homeChannelIds,
  favoriteChannelIds,
  channelsObj
}: {
  rooms: PlayerRoomSummary[];
  userId: number;
  homeChannelIds: number[];
  favoriteChannelIds: number[];
  channelsObj: Record<number, any>;
}): PlayerRoomSummary[] {
  const unjoined: PlayerRoomSummary[] = [];
  for (const room of rooms) {
    if (
      !room ||
      !isPlayerWorld(room.world) ||
      !Number.isSafeInteger(room.channelId) ||
      room.channelId <= 0 ||
      !Number.isSafeInteger(room.pathId) ||
      room.pathId <= 0
    ) {
      continue;
    }
    if (
      isPlayerRoomJoined({
        room,
        userId,
        homeChannelIds,
        favoriteChannelIds,
        channelsObj
      })
    ) {
      continue;
    }
    unjoined.push({
      ...room,
      name: formatPlayerRoomName(room.world, room.name),
      isMember: false
    });
  }
  return unjoined;
}

// Canonical-only online count for a Player Chat sidebar row. Never guesses or
// invents presence when membership or socket status has not been confirmed.
export function countCanonicalPlayerRowOnline({
  channel,
  chatStatus,
  viewerId
}: {
  channel?: {
    allMemberIds?: number[];
    members?: Array<{ id?: number }>;
    playerChannel?: Partial<PlayerChannelSummary> | null;
  } | null;
  chatStatus?: Record<string, { id?: number; isOnline?: boolean }> | null;
  viewerId?: number;
}): number {
  const serverCount = channel?.playerChannel?.onlineCount;
  if (
    typeof serverCount === 'number' &&
    Number.isFinite(serverCount) &&
    serverCount >= 0
  ) {
    return Math.floor(serverCount);
  }
  const memberIds = new Set<number>();
  if (Array.isArray(channel?.allMemberIds)) {
    for (const id of channel.allMemberIds) {
      if (Number(id) > 0) memberIds.add(Number(id));
    }
  }
  if (Array.isArray(channel?.members)) {
    for (const member of channel.members) {
      if (Number(member?.id) > 0) memberIds.add(Number(member.id));
    }
  }
  if (memberIds.size === 0 || !chatStatus) return 0;
  let count = 0;
  for (const user of Object.values(chatStatus)) {
    const id = Number(user?.id || 0);
    if (
      id > 0 &&
      user?.isOnline &&
      id !== Number(viewerId || 0) &&
      !isPresenceHidden(id) &&
      memberIds.has(id)
    ) {
      count++;
    }
  }
  return count;
}
