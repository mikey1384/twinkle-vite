export interface BuildViewAnalyticsPayload {
  buildId: number;
}

export function getBuildViewAnalyticsParams(
  buildView: BuildViewAnalyticsPayload
) {
  return {
    build_id: buildView.buildId
  };
}

export function createBuildViewOnceController(
  track: (buildView: BuildViewAnalyticsPayload) => void
) {
  let lastTrackedKey = '';

  return {
    track(key: string, buildView: BuildViewAnalyticsPayload) {
      if (!key || key === lastTrackedKey) return false;
      lastTrackedKey = key;
      track(buildView);
      return true;
    }
  };
}
