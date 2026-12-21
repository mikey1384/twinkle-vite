export const TWINKLE_NEWSPAPER_BUILD_ID = 1929;

export const ALLOWED_TWINKLE_HOSTS = new Set([
  'www.twin-kle.com',
  'twin-kle.com',
  'www.twinkle.network',
  'twinkle.network',
  'localhost',
  '127.0.0.1'
]);

const VALID_PAGE_KEYS = new Set([
  'front',
  'community',
  'notices',
  'scores',
  'marketplace'
]);

function parseRawLocation(src: string): { pathname: string; search: string } | null {
  const raw = String(src || '').trim();
  if (!raw) return null;
  try {
    if (raw.startsWith('/')) {
      if (raw.startsWith('//')) return null;
      const parsed = new URL(raw, 'https://www.twin-kle.com');
      return { pathname: parsed.pathname, search: parsed.search };
    }
    const parsed = new URL(raw);
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      !ALLOWED_TWINKLE_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      return null;
    }
    return { pathname: parsed.pathname, search: parsed.search };
  } catch {
    return null;
  }
}

function parseNonNegInt(raw: string | null): number | null {
  if (raw == null || raw === '' || !/^\d+$/.test(raw)) return null;
  const num = Number(raw);
  return Number.isSafeInteger(num) && num >= 0 ? num : null;
}

function parsePosInt(raw: string | null): number | null {
  const num = parseNonNegInt(raw);
  return num != null && num > 0 ? num : null;
}

function normalizePageKey(raw: string | null): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase();
  return VALID_PAGE_KEYS.has(key) ? key : null;
}

export function newspaperStoryKey(raw: string | null): string | null {
  return raw && /^(subject|daily-reflection):[1-9]\d*$/.test(raw)
    ? raw
    : null;
}

export interface ParsedNewspaperPath {
  dayIndex: number | null;
  revision: number | null;
  page: string | null;
  archive: boolean;
  focus: 'featured' | 'quoted' | null;
  notificationId: number | null;
  isLegacyApp1929: boolean;
  canonicalPath: string;
}

export function parseNewspaperPath(src: string): ParsedNewspaperPath | null {
  const loc = parseRawLocation(src);
  if (!loc) return null;
  const cleanPath = loc.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(loc.search);

  let dayIndex: number | null = null;
  let isLegacyApp1929 = false;

  if (cleanPath === '/newspaper') {
    dayIndex = parseNonNegInt(params.get('edition'));
  } else {
    const nativeMatch = /^\/newspaper\/(\d+)$/.exec(cleanPath);
    if (nativeMatch) {
      dayIndex = parseNonNegInt(nativeMatch[1]);
    } else if (
      cleanPath === `/app/${TWINKLE_NEWSPAPER_BUILD_ID}` ||
      cleanPath.startsWith(`/app/${TWINKLE_NEWSPAPER_BUILD_ID}/`)
    ) {
      // Only player routes `/app/1929` and `/app/1929/*` redirect — never `/build/1929`.
      isLegacyApp1929 = true;
      dayIndex = parseNonNegInt(params.get('edition'));
    } else {
      return null;
    }
  }

  const revision = parsePosInt(params.get('revision'));
  const page = normalizePageKey(params.get('page'));
  const archive = params.get('archive') === '1';
  const rawFocus = params.get('focus');
  const focus =
    rawFocus === 'featured' || rawFocus === 'quoted' ? rawFocus : null;
  const notificationId = parsePosInt(params.get('notificationId'));

  const outParams = new URLSearchParams();
  if (revision != null) outParams.set('revision', String(revision));
  if (page) outParams.set('page', page);
  const story = newspaperStoryKey(params.get('story'));
  if (story && !isLegacyApp1929) outParams.set('story', story);
  if (archive) outParams.set('archive', '1');
  if (focus) outParams.set('focus', focus);
  if (notificationId != null) {
    outParams.set('notificationId', String(notificationId));
  }

  const base = dayIndex != null ? `/newspaper/${dayIndex}` : '/newspaper';
  const qs = outParams.toString();
  return {
    dayIndex,
    revision,
    page,
    archive,
    focus,
    notificationId,
    isLegacyApp1929,
    canonicalPath: qs ? `${base}?${qs}` : base
  };
}

export function isNewspaperPath(src: string): boolean {
  return parseNewspaperPath(src) !== null;
}

export function resolveNewspaperNotificationTarget({
  notificationId,
  launchTarget
}: {
  notificationId?: number | null;
  launchTarget?: Record<string, any> | null;
}): string {
  const target =
    launchTarget && typeof launchTarget === 'object' ? launchTarget : null;
  const targetDayIndex =
    target && Number.isSafeInteger(Number(target.dayIndex)) && Number(target.dayIndex) >= 0
      ? Number(target.dayIndex)
      : null;
  const page = normalizePageKey(
    typeof target?.pageKey === 'string' ? target.pageKey : null
  );
  const focus = target?.focusFeaturedStory
    ? 'featured'
    : target?.focusQuotedComment
      ? 'quoted'
      : null;

  const params = new URLSearchParams();
  if (page) params.set('page', page);
  if (focus) params.set('focus', focus);
  if (notificationId && Number.isSafeInteger(notificationId) && notificationId > 0) {
    params.set('notificationId', String(notificationId));
  }
  const base =
    targetDayIndex != null ? `/newspaper/${targetDayIndex}` : '/newspaper';
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function newspaperRedirectPath(
  pathname: string,
  search = '',
  state?: any
): { to: string; state?: any } | null {
  const parsed = parseNewspaperPath(`${pathname}${search}`);
  if (!parsed || !parsed.isLegacyApp1929) return null;

  const launchTarget = state?.buildLaunchTarget;
  let dayIndex = parsed.dayIndex;
  let page = parsed.page;
  let focus = parsed.focus;

  if (launchTarget && typeof launchTarget === 'object') {
    if (
      dayIndex == null &&
      Number.isSafeInteger(Number(launchTarget.dayIndex)) &&
      Number(launchTarget.dayIndex) >= 0
    ) {
      dayIndex = Number(launchTarget.dayIndex);
    }
    if (!page && typeof launchTarget.pageKey === 'string') {
      page = normalizePageKey(launchTarget.pageKey);
    }
    if (!focus) {
      if (launchTarget.focusFeaturedStory) focus = 'featured';
      else if (launchTarget.focusQuotedComment) focus = 'quoted';
    }
  }

  const outParams = new URLSearchParams();
  if (parsed.revision != null) outParams.set('revision', String(parsed.revision));
  if (page) outParams.set('page', page);
  if (focus) outParams.set('focus', focus);
  if (parsed.notificationId != null) {
    outParams.set('notificationId', String(parsed.notificationId));
  }

  const base = dayIndex != null ? `/newspaper/${dayIndex}` : '/newspaper';
  const qs = outParams.toString();
  return {
    to: qs ? `${base}?${qs}` : base,
    state: {
      ...(state && typeof state === 'object' ? state : {}),
      newspaperEntrySurface:
        parsed.notificationId != null ? 'notification' : 'legacy_app_redirect'
    }
  };
}
