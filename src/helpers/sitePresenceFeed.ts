import { toBuildProfilePicUrl } from './buildProfilePicUrl';
import {
  normalizePublicPresencePlace,
  type PublicPresencePlace
} from './userPlace';

export const OFFICIAL_TWINKLE_WORLD_BUILD_IDS: ReadonlySet<number> = new Set([
  363
]);

export const SITE_PRESENCE_PUSH_THROTTLE_MS = 1000;

const WORLD_MODELS = {
  Pip: 'twinkle-bot-kid',
  Nova: 'twinkle-bot-teen',
  Atlas: 'twinkle-bot-adult'
} as const;

export interface SitePresenceMember {
  modelId?: (typeof WORLD_MODELS)[keyof typeof WORLD_MODELS];
  memberId: number;
  username: string;
  profilePicUrl: string | null;
  isAway: boolean;
  place: PublicPresencePlace | null;
  activityKind: string | null;
  activityTitle: string | null;
}

export function isOfficialTwinkleWorldBuild(
  build: { id?: number | null; userId?: number | null } | null | undefined,
  { adminUserId = 0 }: { adminUserId?: number | null } = {}
) {
  const buildId = Number(build?.id || 0);
  if (OFFICIAL_TWINKLE_WORLD_BUILD_IDS.has(buildId)) {
    return true;
  }
  const normalizedAdminId = Number(adminUserId || 0);
  const ownerId = Number(build?.userId || 0);
  return normalizedAdminId > 0 && ownerId > 0 && ownerId === normalizedAdminId;
}

export function buildSitePresenceList({
  chatStatus,
  hiddenUserIds,
  blockedUserIds,
  assetOrigin
}: {
  chatStatus: Record<string, any> | null | undefined;
  hiddenUserIds: readonly number[];
  blockedUserIds?: ReadonlySet<number>;
  assetOrigin: string;
}): SitePresenceMember[] {
  if (!chatStatus || typeof chatStatus !== 'object') return [];
  const members: SitePresenceMember[] = [];
  for (const [key, entry] of Object.entries(chatStatus)) {
    if (!entry || entry.isOnline !== true) continue;
    const memberId = Number(entry.id ?? key);
    if (!Number.isSafeInteger(memberId) || memberId <= 0) continue;
    if (hiddenUserIds.includes(memberId)) continue;
    if (blockedUserIds?.has(memberId)) continue;
    const username = String(entry.username || '').trim();
    if (!username) continue;
    const activity = entry.activity;
    const activityKind =
      typeof activity?.kind === 'string' && activity.kind.trim()
        ? activity.kind.trim()
        : null;
    const activityTitle =
      typeof activity?.title === 'string' && activity.title.trim()
        ? activity.title.trim()
        : null;
    const avatar: unknown = entry.worldAvatar;
    const modelId =
      avatar === 'Atlas' || avatar === 'Nova' || avatar === 'Pip'
        ? WORLD_MODELS[avatar]
        : undefined;
    members.push({
      memberId,
      ...(modelId && { modelId }),
      username,
      profilePicUrl: toBuildProfilePicUrl({
        src: entry.profilePicUrl,
        assetOrigin
      }),
      isAway: Boolean(entry.isAway),
      place: normalizePublicPresencePlace(entry.place),
      activityKind,
      activityTitle
    });
  }
  members.sort((a, b) => a.memberId - b.memberId);
  return members;
}

export function sitePresenceSignature(members: readonly SitePresenceMember[]) {
  return JSON.stringify(members);
}

export function createSitePresenceStore() {
  let latestChatStatus: Record<string, any> = {};
  const listeners = new Set<() => void>();

  return {
    setChatStatus(nextChatStatus: Record<string, any> | null | undefined) {
      const resolved = nextChatStatus || {};
      if (resolved === latestChatStatus) return;
      latestChatStatus = resolved;
      if (listeners.size === 0) return;
      for (const listener of listeners) {
        listener();
      }
    },
    getChatStatus() {
      return latestChatStatus;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    subscriberCount() {
      return listeners.size;
    }
  };
}

export const sitePresenceStore = createSitePresenceStore();
