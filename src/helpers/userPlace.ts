export const USER_PLACE_DEBOUNCE_MS = 1200;

export type PresencePlaceKind =
  | 'home'
  | 'chat-general'
  | 'chat-group'
  | 'chat-companion'
  | 'build-studio'
  | 'build-arcade'
  | 'build-library'
  | 'app'
  | 'videos'
  | 'arena-battle'
  | 'arena-train'
  | 'word-master'
  | 'monster-den'
  | 'ai-cards'
  | 'market'
  | 'forge'
  | 'missions'
  | 'explore'
  | 'grammarbles'
  | 'classrooms'
  | 'reflections'
  | 'subjects'
  | 'chess'
  | 'omok'
  | 'chess-puzzles'
  | 'wordle'
  | 'magazine'
  | 'achievements'
  | 'store'
  | 'council';

export interface PublicPresencePlace {
  kind: PresencePlaceKind;
  targetId?: string;
  state?: 'active' | 'browsing';
}

export interface ResolveRoutePlaceChannel {
  id?: number | null;
  twoPeople?: boolean | number | null;
  members?: Array<{ id?: number | string | null }>;
}

export interface ResolveRoutePlaceContext {
  userId?: number | null;
  chatType?: string | null;
  selectedChannelId?: number | null;
  channelsObj?: Record<number | string, ResolveRoutePlaceChannel | undefined>;
  generalChatId?: number;
  zeroUserId?: number;
  cielUserId?: number;
  zeroChannelId?: number | null;
  cielChannelId?: number | null;
  chatIdBaseNumber?: number | null;
  parseChannelPath?: (pathId: string) => number;
}

const PRESENCE_PLACE_KINDS = new Set<PresencePlaceKind>([
  'home',
  'chat-general',
  'chat-group',
  'chat-companion',
  'build-studio',
  'build-arcade',
  'build-library',
  'app',
  'videos',
  'arena-battle',
  'arena-train',
  'word-master',
  'monster-den',
  'ai-cards',
  'market',
  'forge',
  'missions',
  'explore',
  'grammarbles',
  'classrooms',
  'reflections',
  'subjects',
  'chess',
  'omok',
  'chess-puzzles',
  'wordle',
  'magazine',
  'achievements',
  'store',
  'council'
]);

const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const DIGITS_PATTERN = /^\d+$/;
const MAX_TARGET_ID_LENGTH = 64;

export function normalizePublicPresencePlace(
  raw: unknown
): PublicPresencePlace | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Record<string, unknown>;
  const kind = candidate.kind;
  if (
    typeof kind !== 'string' ||
    !PRESENCE_PLACE_KINDS.has(kind as PresencePlaceKind)
  ) {
    return null;
  }
  const normalized: PublicPresencePlace = {
    kind: kind as PresencePlaceKind
  };
  if (typeof candidate.targetId === 'string') {
    const trimmed = candidate.targetId.trim();
    if (trimmed && trimmed.length <= MAX_TARGET_ID_LENGTH) {
      normalized.targetId = trimmed;
    }
  }
  if (candidate.state === 'active' || candidate.state === 'browsing') {
    normalized.state = candidate.state;
  }
  return normalized;
}

export function arePublicPresencePlacesEqual(
  a: PublicPresencePlace | null | undefined,
  b: PublicPresencePlace | null | undefined
) {
  if (!a && !b) return true;
  if (!a || !b) return false;
  return (
    a.kind === b.kind &&
    (a.targetId || '') === (b.targetId || '') &&
    (a.state || '') === (b.state || '')
  );
}

// Priority registry for the viewer's current public place:
//   0  = route fallback (single useLocation observer)
//   5  = sub-views (live Arena battle, Monster Den, Build runtime)
//   10 = foreground modals & docks (Satchel/Market/Forge, AssistantDock, QuickAsk, game modals)
export function createUserPlaceRegistry() {
  const sources = new Map<
    object,
    {
      userId: number;
      place: PublicPresencePlace | null;
      priority: number;
      order: number;
    }
  >();
  const listeners = new Set<() => void>();
  let order = 0;

  function notify() {
    for (const listener of listeners) listener();
  }

  return {
    set(
      key: object,
      userId: number,
      place: PublicPresencePlace | null,
      priority: number
    ) {
      const normalized = normalizePublicPresencePlace(place);
      sources.set(key, { userId, place: normalized, priority, order: ++order });
      notify();
    },
    remove(key: object) {
      if (sources.delete(key)) notify();
    },
    get(userId: number): PublicPresencePlace | null {
      return (
        [...sources.values()]
          .filter((entry) => entry.userId === userId)
          .sort((a, b) => b.priority - a.priority || b.order - a.order)[0]
          ?.place || null
      );
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

export function applyUserPlaceEvent(
  entry: any,
  {
    place,
    observedAt
  }: { place: PublicPresencePlace | null; observedAt?: number },
  now = Date.now()
) {
  const hasObservedAt = observedAt !== undefined && observedAt !== null;
  if (hasObservedAt) {
    if (
      !Number.isFinite(observedAt) ||
      observedAt < Number(entry?.placeObservedAt || 0)
    ) {
      return entry;
    }
  }
  const normalizedPlace = normalizePublicPresencePlace(place);
  return {
    ...entry,
    place: normalizedPlace,
    ...(hasObservedAt ? { placeObservedAt: observedAt } : {}),
    placeUpdatedAt: now
  };
}

export function placeFromSnapshot(
  previous: any,
  member: any,
  requestedAt: number
) {
  const hasPlaceField = Object.prototype.hasOwnProperty.call(member, 'place');
  const memberObservedAt = Number(member?.placeObservedAt || 0);
  const previousObservedAt = Number(previous?.placeObservedAt || 0);
  if (
    !hasPlaceField ||
    Number(previous?.placeUpdatedAt || 0) > requestedAt ||
    (memberObservedAt > 0 && previousObservedAt > memberObservedAt)
  ) {
    return previous?.place === undefined
      ? {}
      : {
          place: previous.place,
          ...(previous.placeObservedAt !== undefined
            ? { placeObservedAt: previous.placeObservedAt }
            : {}),
          placeUpdatedAt: previous.placeUpdatedAt
        };
  }
  return {
    place: normalizePublicPresencePlace(member.place),
    ...(Number.isFinite(member?.placeObservedAt)
      ? { placeObservedAt: member.placeObservedAt }
      : {}),
    placeUpdatedAt: requestedAt
  };
}

function resolveChatChannelPlace(
  channelId: number,
  context: ResolveRoutePlaceContext
): PublicPresencePlace {
  const generalChatId = Number(context.generalChatId || 2);
  if (channelId > 0 && channelId === generalChatId) {
    return { kind: 'chat-general', state: 'active' };
  }
  const zeroChannelId = Number(context.zeroChannelId || 0);
  if (zeroChannelId > 0 && channelId === zeroChannelId) {
    return { kind: 'chat-companion', targetId: 'zero', state: 'active' };
  }
  const cielChannelId = Number(context.cielChannelId || 0);
  if (cielChannelId > 0 && channelId === cielChannelId) {
    return { kind: 'chat-companion', targetId: 'ciel', state: 'active' };
  }
  const channel = channelId > 0 ? context.channelsObj?.[channelId] : undefined;
  // Fail-safe privacy default: until channel metadata proves a non-DM group
  // channel, never leak private 1:1 DM activity.
  if (!channel) {
    return { kind: 'home', state: 'browsing' };
  }
  if (channel.twoPeople) {
    const myUserId = Number(context.userId || 0);
    const zeroUserId = Number(context.zeroUserId || 0);
    const cielUserId = Number(context.cielUserId || 0);
    const members = Array.isArray(channel.members) ? channel.members : [];
    const partner = members.find(
      (member) => Number(member?.id || 0) !== myUserId
    );
    const partnerId = Number(partner?.id || 0);
    if (zeroUserId > 0 && partnerId === zeroUserId) {
      return { kind: 'chat-companion', targetId: 'zero', state: 'active' };
    }
    if (cielUserId > 0 && partnerId === cielUserId) {
      return { kind: 'chat-companion', targetId: 'ciel', state: 'active' };
    }
    // Private 1:1 human DM — zero leakage.
    return { kind: 'home', state: 'browsing' };
  }
  return { kind: 'chat-group', state: 'active' };
}

export function resolveRoutePlace(
  pathname: string,
  search = '',
  context: ResolveRoutePlaceContext = {}
): PublicPresencePlace {
  const cleanPath = String(pathname || '')
    .trim()
    .split(/[?#]/)[0];
  const segments = cleanPath.split('/').filter(Boolean);
  const first = (segments[0] || '').toLowerCase();
  const second = (segments[1] || '').toLowerCase();

  if (first === 'build') {
    if (
      !second ||
      second === 'community' ||
      second === 'open-source' ||
      second === 'team'
    ) {
      return { kind: 'build-arcade', state: 'browsing' };
    }
    if (second === 'cli-guide') {
      return { kind: 'build-library', state: 'browsing' };
    }
    // /build/new, /build/my, /build/:id, /build/:id/:branch, /build/:id/domain
    // Never include buildId so unpublished studio work cannot leak.
    return { kind: 'build-studio', state: 'active' };
  }

  if (first === 'prompts' || first === 'shared-prompts') {
    return { kind: 'build-library', state: 'browsing' };
  }

  if (first === 'app') {
    const params = new URLSearchParams(search || '');
    if (params.get('runtimeSource') === 'workspace') {
      return { kind: 'build-studio', state: 'active' };
    }
    const rawBuildId = segments[1] || '';
    if (POSITIVE_INT_PATTERN.test(rawBuildId)) {
      return {
        kind: 'app',
        targetId: String(Number(rawBuildId)),
        state: 'active'
      };
    }
    return { kind: 'home', state: 'browsing' };
  }

  if (first === 'videos' || first === 'playlists') {
    return { kind: 'videos', state: 'active' };
  }

  if (first === 'arena' || first === 'exam-report') {
    return { kind: 'arena-train', state: 'browsing' };
  }

  if (first === 'grammarbles') {
    return { kind: 'grammarbles', state: 'browsing' };
  }

  if (first === 'missions' || first === 'bounties') {
    return { kind: 'missions', state: 'browsing' };
  }

  if (first === 'explore') {
    if (second === 'reflections') {
      return { kind: 'reflections', state: 'active' };
    }
    return { kind: 'explore', state: 'browsing' };
  }

  if (
    first === 'my-classes' ||
    first === 'join' ||
    (first === 'teachers' && second === 'classes')
  ) {
    return { kind: 'classrooms', state: 'browsing' };
  }

  if (
    first === 'daily-reflection' ||
    first === 'reflections' ||
    first === 'daily-reflections'
  ) {
    return { kind: 'reflections', state: 'active' };
  }

  if (first === 'subjects' || first === 'links') {
    return { kind: 'subjects', state: 'browsing' };
  }

  if (first === 'magazine' || first === 'showcase') {
    return { kind: 'magazine', state: 'browsing' };
  }

  if (first === 'achievements' || first === 'bridge-builder') {
    return { kind: 'achievements', state: 'browsing' };
  }

  if (
    first === 'earn' ||
    first === 'settings' ||
    first === 'lumine-pass' ||
    first === 'pass' ||
    first === 'term-pass' ||
    (first === 'domains' && second === 'manage')
  ) {
    return { kind: 'store', state: 'browsing' };
  }

  if (
    first === 'ai-cards' ||
    first === 'wand' ||
    first === 'ai-card-summons'
  ) {
    return { kind: 'ai-cards', state: 'browsing' };
  }

  if (first === 'apprentice' || first === 'management') {
    return { kind: 'council', state: 'browsing' };
  }

  if (first === 'chat') {
    if (second === 'vocabulary') {
      return { kind: 'word-master', state: 'active' };
    }
    if (second === 'ai-cards') {
      return { kind: 'ai-cards', state: 'active' };
    }
    if (!second) {
      if (context.chatType === 'vocabulary') {
        return { kind: 'word-master', state: 'active' };
      }
      if (context.chatType === 'ai-cards') {
        return { kind: 'ai-cards', state: 'active' };
      }
      return resolveChatChannelPlace(
        Number(context.selectedChannelId || 0),
        context
      );
    }
    let routedChannelId = 0;
    if (DIGITS_PATTERN.test(second)) {
      if (typeof context.parseChannelPath === 'function') {
        routedChannelId = Number(context.parseChannelPath(second) || 0);
      } else if (Number.isFinite(Number(context.chatIdBaseNumber))) {
        routedChannelId = Number(second) - Number(context.chatIdBaseNumber);
      }
    }
    const effectiveChannelId =
      routedChannelId > 0
        ? routedChannelId
        : Number(context.selectedChannelId || 0);
    return resolveChatChannelPlace(effectiveChannelId, context);
  }

  return { kind: 'home', state: 'browsing' };
}
