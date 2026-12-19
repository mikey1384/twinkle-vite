export const WATCH_LUMINE_CODE_LABEL = 'Watch Lumine code';

export interface WatchLumineCodeVisibilityInput {
  isBuilding: boolean;
  isFounder: boolean;
  isViaLumineCli: boolean;
  hasHandler: boolean;
}

export function shouldShowWatchLumineCodeButton({
  isBuilding,
  isFounder,
  isViaLumineCli,
  hasHandler
}: WatchLumineCodeVisibilityInput): boolean {
  return Boolean(isBuilding && isFounder && !isViaLumineCli && hasHandler);
}

export interface BuildingActionRowVisibilityInput {
  isBuilding: boolean;
  isFounder: boolean;
  isViaLumineCli: boolean;
  hasWatchHandler: boolean;
  hasDismissHandler: boolean;
  cliTaskId?: number | null;
}

export function shouldShowBuildingCancelButton({
  isBuilding,
  isFounder,
  isViaLumineCli,
  hasDismissHandler,
  cliTaskId = 0
}: Omit<BuildingActionRowVisibilityInput, 'hasWatchHandler'>): boolean {
  if (!isBuilding || !isFounder) return false;
  return Boolean(
    hasDismissHandler || (isViaLumineCli && Number(cliTaskId || 0) > 0)
  );
}

export function shouldShowBuildingActionRow(
  input: BuildingActionRowVisibilityInput
): boolean {
  return (
    shouldShowWatchLumineCodeButton({
      isBuilding: input.isBuilding,
      isFounder: input.isFounder,
      isViaLumineCli: input.isViaLumineCli,
      hasHandler: input.hasWatchHandler
    }) || shouldShowBuildingCancelButton(input)
  );
}

export function buildWatchLumineCodeRouteTarget(buildId: number): {
  pathname: string;
  state: { initialStageTab: 'code' };
} {
  return {
    pathname: `/build/${buildId}`,
    state: { initialStageTab: 'code' }
  };
}
