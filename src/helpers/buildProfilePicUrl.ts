const BUILD_PROFILE_PIC_URL_MAX_LENGTH = 2048;
const ABSOLUTE_URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;
const CONTROL_CHARACTER_PATTERN = /[\u0000-\u001f\u007f]/;

export function toBuildProfilePicUrl({
  src,
  assetOrigin
}: {
  src: unknown;
  assetOrigin: string;
}): string | null {
  if (typeof src !== 'string') return null;
  const value = src.trim();
  if (
    !value ||
    value.length > BUILD_PROFILE_PIC_URL_MAX_LENGTH ||
    CONTROL_CHARACTER_PATTERN.test(value) ||
    value.includes('\\') ||
    value.startsWith('//')
  ) {
    return null;
  }

  const isAbsoluteUrl = ABSOLUTE_URL_SCHEME_PATTERN.test(value);
  if (isAbsoluteUrl && !/^https:\/\//i.test(value)) return null;

  try {
    const url = isAbsoluteUrl
      ? new URL(value)
      : new URL(value.startsWith('/') ? value : `/${value}`, assetOrigin);
    if (
      url.protocol !== 'https:' ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.href.length > BUILD_PROFILE_PIC_URL_MAX_LENGTH
    ) {
      return null;
    }
    return url.href;
  } catch {
    return null;
  }
}

const SAFE_LOCAL_IMG_PATH_PATTERN = /^\/img\/[A-Za-z0-9._/-]+$/;

/**
 * Strict host-side avatar URL sanitizer for top-level host surfaces (Voice HUD,
 * WorldInbox). Permits ONLY local static `/img/...` assets or `https:` URLs on
 * the canonical CloudFront asset origin — rejecting arbitrary external origins,
 * `http:`, `data:`, `blob:`, protocol-relative URLs, backslashes, and control
 * characters so untrusted payloads can never trigger third-party IP leaks.
 */
export function toTrustedHostAvatarUrl({
  src,
  cloudFrontBaseUrl
}: {
  src: unknown;
  cloudFrontBaseUrl: string;
}): string {
  if (typeof src !== 'string') return '';
  if (CONTROL_CHARACTER_PATTERN.test(src)) return '';
  const value = src.trim();
  if (
    !value ||
    value.length > BUILD_PROFILE_PIC_URL_MAX_LENGTH ||
    value.includes('\\') ||
    value.includes('..') ||
    value.startsWith('//')
  ) {
    return '';
  }
  if (SAFE_LOCAL_IMG_PATH_PATTERN.test(value)) {
    return value;
  }
  const resolved = toBuildProfilePicUrl({
    src: value,
    assetOrigin: cloudFrontBaseUrl
  });
  if (!resolved) return '';
  try {
    const baseOrigin = new URL(cloudFrontBaseUrl).origin;
    const resolvedOrigin = new URL(resolved).origin;
    if (resolvedOrigin !== baseOrigin) return '';
    return resolved;
  } catch {
    return '';
  }
}
