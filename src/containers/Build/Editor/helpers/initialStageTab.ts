import type { WorkspaceViewMode } from '../../PreviewPanel/constants/workspaceView';

export interface InitialStageTabIntent {
  tab: WorkspaceViewMode;
  key: string;
}

export function normalizeInitialStageTab(
  value: unknown
): WorkspaceViewMode | null {
  // History opens over the preview and shares its one-time route cleanup.
  if (value === 'history') return 'preview';
  if (
    value === 'preview' ||
    value === 'code' ||
    value === 'changes' ||
    value === 'manual'
  ) {
    return value;
  }
  return null;
}

export function canApplyWorkspaceStageTab(
  tab: WorkspaceViewMode,
  codeWorkspaceAvailable: boolean
): boolean {
  if (tab === 'code' || tab === 'changes') {
    return codeWorkspaceAvailable;
  }
  return true;
}

export function resolveInitialWorkspaceStageTab({
  requestedTab,
  codeWorkspaceAvailable
}: {
  requestedTab: WorkspaceViewMode | null | undefined;
  codeWorkspaceAvailable: boolean;
}): WorkspaceViewMode {
  if (
    requestedTab &&
    canApplyWorkspaceStageTab(requestedTab, codeWorkspaceAvailable)
  ) {
    return requestedTab;
  }
  return 'preview';
}

export function resolveNextInitialStageTabTransition({
  intent,
  consumedKey,
  codeWorkspaceAvailable
}: {
  intent: InitialStageTabIntent | null | undefined;
  consumedKey: string | null;
  codeWorkspaceAvailable: boolean;
}): {
  shouldApply: boolean;
  nextTab: WorkspaceViewMode | null;
  nextConsumedKey: string | null;
} {
  if (!intent || !intent.key || consumedKey === intent.key) {
    return {
      shouldApply: false,
      nextTab: null,
      nextConsumedKey: consumedKey
    };
  }
  if (!canApplyWorkspaceStageTab(intent.tab, codeWorkspaceAvailable)) {
    return {
      shouldApply: false,
      nextTab: null,
      nextConsumedKey: consumedKey
    };
  }
  return {
    shouldApply: true,
    nextTab: intent.tab,
    nextConsumedKey: intent.key
  };
}

export function shouldCloseMobileSheetForInitialStageTab(
  tab: WorkspaceViewMode | null | undefined
): boolean {
  return Boolean(tab);
}

export function stripInitialStageTabFromRouteState<
  T extends Record<string, unknown>
>(routeState: T | null | undefined): Record<string, unknown> | null {
  if (!routeState || typeof routeState !== 'object') return null;
  const nextState: Record<string, unknown> = { ...routeState };
  delete nextState.initialStageTab;
  return Object.keys(nextState).length > 0 ? nextState : null;
}
