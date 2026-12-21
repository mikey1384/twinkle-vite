// New public chat groups on Home (API 2.7.65). The server sends one
// 'publicGroup' feed row per showcased group, already checked for live
// visibility; the client only renders it and opens the group.

export interface PublicGroupFeed {
  feedId?: number;
  id?: number;
  type?: string;
  contentType: 'publicGroup';
  contentId: number;
  pathId: number;
  channelName: string;
  description?: string;
  thumbPath: string | null;
  memberCount: number;
  uploaderId: number;
  uploaderName: string;
  uploaderProfilePicUrl: string | null;
  timeStamp: number;
}

export function isPublicGroupFeed(feed: any): feed is PublicGroupFeed {
  return Boolean(
    feed &&
      (feed.contentType === 'publicGroup' || feed.type === 'publicGroup')
  );
}

// The group's chat room, or null when the row has no usable path id.
export function getPublicGroupPath(feed: { pathId?: unknown } | null | undefined) {
  const pathId = Number(feed?.pathId);
  return Number.isSafeInteger(pathId) && pathId > 0 ? `/chat/${pathId}` : null;
}

export function formatPublicGroupMembers(count: unknown) {
  const members = Math.max(0, Math.floor(Number(count) || 0));
  return `${members.toLocaleString('en-US')} ${members === 1 ? 'member' : 'members'}`;
}

// Twinkle's chat thumbnail address for a group's thumbPath.
export function getPublicGroupThumbUrl(
  thumbPath: unknown,
  cloudFrontURL: string
) {
  if (typeof thumbPath !== 'string' || !thumbPath.trim()) return null;
  return `${cloudFrontURL}/thumbs/${thumbPath}/thumb.png`;
}

export function getPublicGroupInitial(channelName: unknown) {
  const first = Array.from(String(channelName || '').trim())[0];
  return first ? first.toUpperCase() : '#';
}

// A linked build owns its complete image URL. An ordinary group supplies
// only a thumbnail path. Keep their fallback order identical on both surfaces.
export function publicGroupArtwork(
  projectUrl: unknown,
  thumbPath: unknown,
  assetRoot: string,
  failed: readonly string[] = []
) {
  if (typeof projectUrl === 'string' && projectUrl.trim()) {
    const url = projectUrl.trim();
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password &&
          !failed.includes(url)) return { url, isProject: true };
    } catch {
      // Older or malformed build metadata can still have a group avatar.
    }
  }
  const url = getPublicGroupThumbUrl(thumbPath, assetRoot);
  return url && !failed.includes(url) ? { url, isProject: false } : null;
}
