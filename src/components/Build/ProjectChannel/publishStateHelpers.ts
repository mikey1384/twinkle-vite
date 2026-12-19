import type {
  LumineDutyMode,
  ProjectChannelMessage,
  ProjectChannelState
} from './types';

export interface ProjectChannelUpdatedSocketPayload {
  channelId?: number;
  buildId?: number;
  lumineDutyMode?: LumineDutyMode;
  lumineCliActive?: boolean;
  isPublic?: boolean;
  publishedArtifactVersionId?: number;
  latestVersionNumber?: number;
}

export function applyProjectChannelUpdatedEvent(
  prev: ProjectChannelState | null,
  payload: ProjectChannelUpdatedSocketPayload | null | undefined
): ProjectChannelState | null {
  if (!prev || !prev.link || !payload) return prev;
  const hasDutyMode = Boolean(payload.lumineDutyMode);
  const hasCliActive = typeof payload.lumineCliActive === 'boolean';
  const hasIsPublic = typeof payload.isPublic === 'boolean';
  const hasPublishedVersionId =
    typeof payload.publishedArtifactVersionId === 'number' &&
    Number.isFinite(payload.publishedArtifactVersionId) &&
    payload.publishedArtifactVersionId >= 0;
  const hasLatestVersion =
    typeof payload.latestVersionNumber === 'number' &&
    Number.isFinite(payload.latestVersionNumber) &&
    payload.latestVersionNumber > prev.build.latestVersionNumber;

  if (
    !hasDutyMode &&
    !hasCliActive &&
    !hasIsPublic &&
    !hasPublishedVersionId &&
    !hasLatestVersion
  ) {
    return prev;
  }

  return {
    ...prev,
    ...(hasCliActive ? { lumineCliActive: payload.lumineCliActive } : {}),
    link: hasDutyMode
      ? { ...prev.link, lumineDutyMode: payload.lumineDutyMode! }
      : prev.link,
    build:
      hasIsPublic || hasPublishedVersionId || hasLatestVersion
        ? {
            ...prev.build,
            ...(hasIsPublic ? { isPublic: payload.isPublic! } : {}),
            ...(hasPublishedVersionId
              ? {
                  publishedArtifactVersionId: Math.floor(
                    payload.publishedArtifactVersionId!
                  )
                }
              : {}),
            ...(hasLatestVersion
              ? { latestVersionNumber: Math.floor(payload.latestVersionNumber!) }
              : {})
          }
        : prev.build
  };
}

export function resolvePublishedMessageState({
  meta,
  buildId,
  buildIsPublic,
  publishedArtifactVersionId
}: {
  meta?: ProjectChannelMessage['meta'] | null;
  buildId?: number | null;
  buildIsPublic?: boolean;
  publishedArtifactVersionId?: number | null;
}): {
  isPublishedVersion: boolean;
  publishedVersionId: number | null;
  liveUrl: string | null;
} {
  const artifactVersionId = Number(meta?.artifactVersionId || 0);
  if (!Number.isSafeInteger(artifactVersionId) || artifactVersionId <= 0) {
    return {
      isPublishedVersion: false,
      publishedVersionId: null,
      liveUrl: null
    };
  }

  const hasLiveBuildState =
    typeof buildIsPublic === 'boolean' &&
    typeof publishedArtifactVersionId === 'number' &&
    Number.isFinite(publishedArtifactVersionId);

  const isPublishedVersion = hasLiveBuildState
    ? Boolean(
        buildIsPublic &&
          publishedArtifactVersionId! > 0 &&
          Math.floor(publishedArtifactVersionId!) === artifactVersionId
      )
    : Boolean(meta?.isPublishedVersion);

  if (!isPublishedVersion) {
    return {
      isPublishedVersion: false,
      publishedVersionId: null,
      liveUrl: null
    };
  }

  const resolvedBuildId = Number(buildId || meta?.buildId || 0);
  const safeMetaLiveUrl =
    typeof meta?.liveUrl === 'string' && meta.liveUrl.startsWith('/app/')
      ? meta.liveUrl
      : null;
  const liveUrl =
    safeMetaLiveUrl || (resolvedBuildId > 0 ? `/app/${resolvedBuildId}` : null);

  return {
    isPublishedVersion: true,
    publishedVersionId: artifactVersionId,
    liveUrl
  };
}
