// Matches USERS_DIRECTORY_PAGE_SIZE / LIMIT 11 in
// twinkle-api/controllers/user/services/usersDirectoryQuery.ts:
// every GET /user/users page returns up to 10 hydrated profile cards plus
// 1 bare sentinel row when another page exists.
export const USERS_DIRECTORY_PAGE_SIZE = 10;

export interface LoadUsersParams {
  orderBy?: string;
  lastUserId?: number | null;
  lastActive?: number | string | null;
  lastTwinkleXP?: number | string | null;
}

function serializeOptionalFiniteCursor(
  value: number | string | null | undefined
): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const lowered = trimmed.toLowerCase();
    if (!trimmed || lowered === 'null' || lowered === 'undefined') {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? String(parsed) : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return null;
}

export function buildLoadUsersQueryString({
  orderBy,
  lastUserId,
  lastActive,
  lastTwinkleXP
}: LoadUsersParams = {}): string {
  const params = new URLSearchParams();
  if (orderBy) {
    params.set('orderBy', orderBy);
  }
  const parsedLastUserId =
    lastUserId === null || lastUserId === undefined ? Number.NaN : Number(lastUserId);
  if (Number.isSafeInteger(parsedLastUserId) && parsedLastUserId > 0) {
    params.set('lastUserId', String(parsedLastUserId));
    const serializedLastActive = serializeOptionalFiniteCursor(lastActive);
    if (serializedLastActive !== null) {
      params.set('lastActive', serializedLastActive);
    }
    const serializedLastTwinkleXP = serializeOptionalFiniteCursor(lastTwinkleXP);
    if (serializedLastTwinkleXP !== null) {
      params.set('lastTwinkleXP', serializedLastTwinkleXP);
    }
  }
  const queryString = params.toString();
  return queryString ? `?${queryString}` : '';
}

export function sliceUsersDirectoryPage<T>(
  data: readonly T[] | null | undefined
): {
  profiles: T[];
  loadMoreButton: boolean;
} {
  const rows = Array.isArray(data) ? data : [];
  const loadMoreButton = rows.length > USERS_DIRECTORY_PAGE_SIZE;
  return {
    profiles: loadMoreButton
      ? rows.slice(0, USERS_DIRECTORY_PAGE_SIZE)
      : rows.slice(),
    loadMoreButton
  };
}

export function appendUniqueUsersDirectoryProfiles<
  T extends { id?: number | string }
>(
  existing: readonly T[] | null | undefined,
  incoming: readonly T[] | null | undefined
): T[] {
  const current = Array.isArray(existing) ? existing : [];
  const next = Array.isArray(incoming) ? incoming : [];
  const seen = new Set<string>();
  const merged: T[] = [];

  for (const profile of current) {
    const key =
      profile?.id !== undefined && profile?.id !== null
        ? String(profile.id)
        : null;
    if (key !== null) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    merged.push(profile);
  }

  for (const profile of next) {
    const key =
      profile?.id !== undefined && profile?.id !== null
        ? String(profile.id)
        : null;
    if (key !== null) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    merged.push(profile);
  }

  return merged;
}
