import type { PreviewLaunchTarget } from '../../PreviewPanel/types';

const STANDARD_DEEP_LINK_KEY_PATTERN =
  /^(article|book|world|entry|item|level|stage|edition|revision|story|page|region|plot|id|tab)(Id|Key)?$/;
const STANDARD_DEEP_LINK_VALUE_PATTERN = /^[a-zA-Z0-9_-]{1,96}$/;
const JOIN_LANDMARK_VALUE_PATTERN = /^[a-zA-Z0-9._-]{1,96}$/;
const JOIN_USER_VALUE_PATTERN = /^\d{1,12}$/;

export function isAllowedBuildRuntimeDeepLinkParam(
  key: string,
  value: string
): boolean {
  if (key === 'joinLandmark') {
    return JOIN_LANDMARK_VALUE_PATTERN.test(value);
  }
  if (key === 'joinUser') {
    return JOIN_USER_VALUE_PATTERN.test(value);
  }
  return (
    STANDARD_DEEP_LINK_KEY_PATTERN.test(key) &&
    STANDARD_DEEP_LINK_VALUE_PATTERN.test(value)
  );
}

export function parseBuildRuntimeDeepLinkSearch(
  search: string
): PreviewLaunchTarget | null {
  const item = Object.fromEntries(
    [...new URLSearchParams(search)].filter(([key, value]) =>
      isAllowedBuildRuntimeDeepLinkParam(key, value)
    )
  );
  if (Object.keys(item).length === 0) return null;
  const edition = Number(item.edition);
  return {
    source: 'deepLink',
    target: {
      ...item,
      ...(item.edition && Number.isSafeInteger(edition) && edition >= 0
        ? {
            view: 'edition',
            dayIndex: edition,
            revisionNumber: Number(item.revision) || null
          }
        : {})
    }
  } as PreviewLaunchTarget;
}
