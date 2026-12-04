export type PostVideoDiscoveryTrigger =
  | 'ended'
  | 'credits_pause'
  | 'playlist_complete';

export interface PostVideoDiscoveryState {
  targetVideoId: number;
  completedVideoId: number;
  trigger: PostVideoDiscoveryTrigger;
}

export interface PostVideoDiscoveryBuild {
  id: number;
  title: string;
  username: string;
  thumbnailUrl: string | null;
  userId: number;
}

const DISMISS_STORAGE_KEY_PREFIX = 'twinkle:postVideoDiscoveryDismissed:';
const CREDITS_PAUSE_MIN_PROGRESS = 0.9;
const MAX_WATCH_PAUSE_MIN_PROGRESS = 0.75;
const MIN_DURATION_FOR_CREDITS_PAUSE_SECONDS = 20;

function getDefaultSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function getDismissStorageKey(userId: number) {
  return `${DISMISS_STORAGE_KEY_PREFIX}${userId}`;
}

export function isPostVideoDiscoveryDismissed(
  userId?: number | null,
  storage: Storage | null = getDefaultSessionStorage()
): boolean {
  const normalizedUserId = Number(userId) || 0;
  if (normalizedUserId <= 0 || !storage) return false;
  try {
    return storage.getItem(getDismissStorageKey(normalizedUserId)) === '1';
  } catch {
    return false;
  }
}

export function markPostVideoDiscoveryDismissed(
  userId?: number | null,
  storage: Storage | null = getDefaultSessionStorage()
): void {
  const normalizedUserId = Number(userId) || 0;
  if (normalizedUserId <= 0 || !storage) return;
  try {
    storage.setItem(getDismissStorageKey(normalizedUserId), '1');
  } catch {
    // Ignore storage quota or private-mode errors.
  }
}

function normalizePostVideoDiscoveryTrigger(
  trigger: unknown
): PostVideoDiscoveryTrigger | null {
  if (
    trigger === 'ended' ||
    trigger === 'credits_pause' ||
    trigger === 'playlist_complete'
  ) {
    return trigger;
  }
  return null;
}

export function getMatchingPostVideoDiscoveryRouteState({
  videoId,
  state
}: {
  videoId: number;
  state: unknown;
}): PostVideoDiscoveryState | null {
  if (!state || typeof state !== 'object') return null;
  const candidate = (state as Record<string, any>).postVideoDiscovery;
  if (!candidate || typeof candidate !== 'object') return null;
  const targetVideoId = Number(candidate.targetVideoId) || 0;
  const completedVideoId = Number(candidate.completedVideoId) || 0;
  const trigger = normalizePostVideoDiscoveryTrigger(candidate.trigger);
  if (
    targetVideoId <= 0 ||
    completedVideoId <= 0 ||
    targetVideoId !== videoId ||
    !trigger
  ) {
    return null;
  }
  return {
    targetVideoId,
    completedVideoId,
    trigger
  };
}

export function clearPostVideoDiscoveryRouteState(
  state: unknown
): Record<string, any> | null {
  if (!state || typeof state !== 'object') return null;
  if (!Object.prototype.hasOwnProperty.call(state, 'postVideoDiscovery')) {
    return state as Record<string, any>;
  }
  const rest = { ...(state as Record<string, any>) };
  delete rest.postVideoDiscovery;
  return Object.keys(rest).length > 0 ? rest : null;
}

export function getValidNextVideos(
  nextVideos?: Array<{ videoId?: number | string | null }> | null,
  currentVideoId?: number | null
): Array<{ videoId: number }> {
  const normalizedCurrentId = Number(currentVideoId) || 0;
  if (!Array.isArray(nextVideos)) return [];
  const valid: Array<{ videoId: number }> = [];
  for (const video of nextVideos) {
    const nextId = Number(video?.videoId) || 0;
    if (nextId > 0 && nextId !== normalizedCurrentId) {
      valid.push({ videoId: nextId });
    }
  }
  return valid;
}

export function shouldTriggerPostVideoDiscoveryOnPause({
  userId,
  hasPlayed,
  playlistId,
  isContinuing,
  hasNextVideos,
  navVideosReady = true,
  currentTime,
  duration,
  reachedMaxWatchDuration,
  dismissed
}: {
  userId?: number | null;
  hasPlayed: boolean;
  playlistId?: number | null;
  isContinuing?: boolean;
  hasNextVideos: boolean;
  navVideosReady?: boolean;
  currentTime: number;
  duration: number;
  reachedMaxWatchDuration: boolean;
  dismissed: boolean;
}): boolean {
  if (!(Number(userId) > 0) || !hasPlayed || dismissed) {
    return false;
  }
  // Never interrupt a multi-video playlist or continue-watching flow, and never
  // treat unloaded/stale playlist navigation state as "playlist complete".
  if ((Boolean(playlistId) || Boolean(isContinuing)) && (!navVideosReady || hasNextVideos)) {
    return false;
  }
  if (!Number.isFinite(duration) || duration < MIN_DURATION_FOR_CREDITS_PAUSE_SECONDS) {
    return false;
  }
  if (!Number.isFinite(currentTime) || currentTime <= 0) {
    return false;
  }
  const progress = currentTime / duration;
  if (progress >= CREDITS_PAUSE_MIN_PROGRESS) {
    return true;
  }
  if (reachedMaxWatchDuration && progress >= MAX_WATCH_PAUSE_MIN_PROGRESS) {
    return true;
  }
  return false;
}

export function resolvePostVideoEndAction({
  videoId,
  playlistId,
  isContinuing,
  nextVideos,
  navVideosReady = true,
  userId,
  dismissed,
  pickRandomIndex = (length: number) => Math.floor(Math.random() * length)
}: {
  videoId: number;
  playlistId?: number | null;
  isContinuing?: boolean;
  nextVideos?: Array<{ videoId?: number | string | null }> | null;
  navVideosReady?: boolean;
  userId?: number | null;
  dismissed: boolean;
  pickRandomIndex?: (length: number) => number;
}): {
  navigateTo: string | null;
  routeDiscoveryState: PostVideoDiscoveryState | null;
  inlineDiscoveryState: PostVideoDiscoveryState | null;
} {
  const validNextVideos = navVideosReady
    ? getValidNextVideos(nextVideos, videoId)
    : [];
  const canShowDiscovery = Number(userId) > 0 && !dismissed;
  const hasPlaylistOrContinue = Boolean(playlistId) || Boolean(isContinuing);

  if (validNextVideos.length > 0) {
    const rawIndex = pickRandomIndex(validNextVideos.length);
    const safeIndex = Math.max(
      0,
      Math.min(validNextVideos.length - 1, Math.floor(rawIndex) || 0)
    );
    const nextVideoId = validNextVideos[safeIndex].videoId;
    const navigateTo = `/videos/${nextVideoId}${
      playlistId
        ? `?playlist=${playlistId}`
        : isContinuing
          ? '?continue=true'
          : ''
    }`;
    // Keep playlist/continue auto-next 100% distraction-free while more videos
    // remain. On direct single-video links, hand the completion card off to the
    // paused destination page (hidden immediately if the student presses Play).
    const routeDiscoveryState =
      !hasPlaylistOrContinue && canShowDiscovery
        ? {
            targetVideoId: nextVideoId,
            completedVideoId: videoId,
            trigger: 'ended' as const
          }
        : null;
    return {
      navigateTo,
      routeDiscoveryState,
      inlineDiscoveryState: null
    };
  }

  // If the student is in a playlist/continue flow and right-menu navigation has
  // not loaded for this video yet, stay silent rather than falsely announcing
  // "Playlist complete" mid-homework.
  if (hasPlaylistOrContinue && !navVideosReady) {
    return {
      navigateTo: null,
      routeDiscoveryState: null,
      inlineDiscoveryState: null
    };
  }

  return {
    navigateTo: null,
    routeDiscoveryState: null,
    inlineDiscoveryState: canShowDiscovery
      ? {
          targetVideoId: videoId,
          completedVideoId: videoId,
          trigger: playlistId ? 'playlist_complete' : 'ended'
        }
      : null
  };
}

function normalizeDiscoveryBuild(raw: any): PostVideoDiscoveryBuild | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = Math.floor(Number(raw.id) || 0);
  if (id <= 0) return null;
  if (raw.isPublic === false || raw.isPublic === 0) return null;
  const title = String(raw.title || '').trim() || 'Untitled Build';
  const username = String(raw.username || raw.creatorUsername || '').trim();
  const thumbnailUrl = String(raw.thumbnailUrl || '').trim() || null;
  const userId = Math.floor(Number(raw.userId) || 0);
  return {
    id,
    title,
    username,
    thumbnailUrl,
    userId
  };
}

export function selectPostVideoDiscoveryBuilds({
  trendingBuild,
  topBuilds,
  popularBuilds,
  excludeUserId,
  limit = 3
}: {
  trendingBuild?: any;
  topBuilds?: any[] | null;
  popularBuilds?: any[] | null;
  excludeUserId?: number | null;
  limit?: number;
}): PostVideoDiscoveryBuild[] {
  const normalizedExcludeUserId = Math.floor(Number(excludeUserId) || 0);
  const seenIds = new Set<number>();
  const withThumbnail: PostVideoDiscoveryBuild[] = [];
  const withoutThumbnail: PostVideoDiscoveryBuild[] = [];

  const candidates = [
    ...(trendingBuild ? [trendingBuild] : []),
    ...(Array.isArray(topBuilds) ? topBuilds : []),
    ...(Array.isArray(popularBuilds) ? popularBuilds : [])
  ];

  for (const candidate of candidates) {
    const normalized = normalizeDiscoveryBuild(candidate);
    if (!normalized) continue;
    if (seenIds.has(normalized.id)) continue;
    if (
      normalizedExcludeUserId > 0 &&
      normalized.userId > 0 &&
      normalized.userId === normalizedExcludeUserId
    ) {
      continue;
    }
    seenIds.add(normalized.id);
    if (normalized.thumbnailUrl) {
      withThumbnail.push(normalized);
    } else {
      withoutThumbnail.push(normalized);
    }
  }

  return [...withThumbnail, ...withoutThumbnail].slice(0, Math.max(0, limit));
}
