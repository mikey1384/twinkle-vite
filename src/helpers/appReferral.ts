const STORAGE_KEY = 'referralBuildId';
let tabBuildId: number | undefined;

function positiveId(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function captureAppReferral({ pathname, search }: Pick<Location, 'pathname' | 'search'>) {
  const query = new URLSearchParams(search);
  const appPath = /^\/app\/(\d+)(?:\/|$)/.exec(pathname);
  // Older links included the sharer's ID. Only carry the matching app ID.
  const legacyId = appPath && query.has('ref') ? query.get('app') : null;
  const buildId = positiveId(query.get('refBuild') ?? legacyId);
  if (!buildId || (appPath && buildId !== Number(appPath[1]))) return;
  tabBuildId = buildId;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, String(buildId));
  } catch {
    // Keep the referral in memory when the browser disables session storage.
  }
  return buildId;
}

export function getReferralBuildId() {
  if (typeof window === 'undefined') return undefined;
  const fromUrl = captureAppReferral(window.location);
  if (fromUrl || tabBuildId) return fromUrl || tabBuildId;
  try {
    return positiveId(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return undefined;
  }
}

export function clearAppReferral() {
  tabBuildId = undefined;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Session storage may be unavailable.
  }
}
