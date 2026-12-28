import type { LumineRunActivity } from '../LumineAtWork/activity';
import type { BuildCapabilitySnapshot } from '../../types/capabilityTypes';
import type { PreviewCaptureScratch } from '../helpers/previewCaptureScratch';
import type {
  BuildAgentAssetCreateOptions,
  BuildAgentAssetCreateResult
} from '~/containers/Build/helpers/agentWorkspaceAssets';
import type {
  BuildRuntimeExplorationPlan,
  BuildRuntimeObservationState
} from '../../types/runtimeObservationTypes';
import type {
  PreviewRuntimeUploadAsset,
  PreviewRuntimeUploadsSyncPayload
} from '../../types/runtimeUploadTypes';
export type {
  PreviewRuntimeUploadAsset,
  PreviewRuntimeUploadsSyncPayload,
  PreviewRuntimeUploadUsage
} from '../../types/runtimeUploadTypes';

export interface RewardReviewProposalContext {
  reviewId: number;
  rootBuildId: number;
  rootTitle: string;
  status: string;
  offeredAt: number | null;
}

export interface Build {
  // Present on a reviewer's private proposal copy of a submitted app.
  rewardReviewProposal?: RewardReviewProposalContext | null;
  rewardRuntimeGrant?: string | null;
  // Twinkle.cardCraft: only the published app of an approved recipe gets one.
  cardCraftRuntimeGrant?: string | null;
  id: number;
  title: string;
  username: string;
  // the app owner's user id (Twinkle.app.getInfo ownerId)
  userId?: number | null;
  primaryArtifactId?: number | null;
  currentArtifactVersionId?: number | null;
  // the build's published release (runtime payload; absent when none)
  publishedArtifactVersionId?: number | null;
  isPublic?: boolean | number | null;
  publicAddress?: { kind: 'domain' | 'free'; host: string; url: string } | null;
  canOpenContributionWorkspace?: boolean;
  updatedAt?: number | null;
  // Server-issued hash of the canonical project files this client last
  // synced; the draft buffer captures it as its save base when reseeded.
  projectFilesHash?: string | null;
  // Optional previous snapshot for idle Changes tab diff inspection.
  previousProjectFiles?: Array<{ path: string; content?: string }> | null;
}

export interface PreviewMountContext {
  type: 'subject';
  id: number;
}

export interface PreviewLaunchTarget {
  notificationId?: number | null;
  buildId?: number | null;
  eventKey?: string;
  eventLabel?: string;
  target?: Record<string, any> | null;
  [key: string]: any;
}

export interface PreviewPanelProps {
  draftSecretNotice?: React.ReactNode;
  className?: string;
  build: Build;
  code: string | null;
  projectFiles: Array<{
    path: string;
    content?: string;
  }>;
  streamingProjectFiles?: Array<{
    path: string;
    content?: string;
  }> | null;
  streamingFocusFilePath?: string | null;
  isOwner: boolean;
  codeWorkspaceAvailable?: boolean;
  // A Lumine run is working in this workspace (the Editor's run view).
  // Restoring a version stops it, so Restore asks first.
  lumineRunActive?: boolean;
  // What Lumine is doing in the active run, for the Lumine-at-work scene.
  lumineActivity?: LumineRunActivity | null;
  onReplaceCode: (code: string) => void;
  onApplyRestoredProjectFiles: (
    files: Array<{ path: string; content?: string }>,
    restoredCode?: string | null,
    options?: {
      artifactVersionId?: number | null;
      primaryArtifactId?: number | null;
      contributionStatus?: 'none' | 'draft' | 'merging' | 'merged';
      filesHash?: string | null;
    }
  ) => void;
  onSaveProjectFiles: (
    files: Array<{ path: string; content?: string }>,
    options?: {
      targetBuildId?: number | null;
      targetBuildCode?: string | null;
      draftBaseFilesHash?: string | null;
    }
  ) => Promise<{
    success: boolean;
    error?: string;
    filesHash?: string | null;
  }>;
  runtimeOnly?: boolean;
  // Set only by the /app runtime (Runtime/index.tsx): this frame is the
  // viewer's own run of the app, which keeps its place (Twinkle.app.lifecycle).
  // Other runtimeOnly hosts (reward proposal player, thumbnail capture) never
  // resume or save a place.
  appLifecycleSource?: string | null;
  // Set only by ThumbnailCaptureHost for a Lumine capture: the session's
  // throwaway store for SDK saves and lifecycle snapshots
  // (helpers/previewCaptureScratch.ts). Never set anywhere else.
  captureScratch?: PreviewCaptureScratch | null;
  requireSignedPreviewAccess?: boolean;
  runtimeHostVisible?: boolean;
  // Keep the preview frame MOUNTED even while host-hidden (the keep-alive
  // full-tab runtime): a hidden frame normally suspends -> its src is nulled ->
  // useFrameManager retires the iframe, which would destroy a backgrounded
  // build tab's state. Embedded panels leave this false so scrolled-off
  // previews still free memory.
  preventFrameSuspend?: boolean;
  audioMuted?: boolean;
  capabilitySnapshot?: BuildCapabilitySnapshot | null;
  appMcpSessionId?: string | null;
  // "Connect AI helper" in a runtime tab: the host page opts in and gives a
  // toolbar slot the button portals into. The workspace preview always offers
  // it (in its own toolbar) when the app registers tools.
  appHelperEnabled?: boolean;
  appHelperToolbarSlot?: HTMLElement | null;
  appHelperCompact?: boolean;
  appHelperHideIdleButton?: boolean;
  maxProjectFileLines?: number | null;
  onEditableProjectFilesStateChange?: (state: {
    files: Array<{ path: string; content?: string }>;
    hasUnsavedChanges: boolean;
    saving: boolean;
    // Save base bound to the current draft buffer: the server-issued files
    // hash captured the last time the buffer matched persisted files.
    draftBaseFilesHash?: string | null;
  }) => void;
  runtimeExplorationPlan?: BuildRuntimeExplorationPlan | null;
  onRuntimeObservationChange?: (state: BuildRuntimeObservationState) => void;
  onRuntimeUploadsSync?: (
    payload: PreviewRuntimeUploadsSyncPayload | null
  ) => void;
  onAiUsagePolicyUpdate?: (aiUsagePolicy: Record<string, any>) => void;
  onOpenRuntimeUploadsManager?: () => void;
  currentBuildRuntimeAssets?: PreviewRuntimeUploadAsset[];
  previewSrcOverride?: string | null;
  mountContext?: PreviewMountContext | null;
  launchTarget?: PreviewLaunchTarget | null;
  viewerOverride?: {
    id: number | null;
    username: string | null;
    profilePicUrl: string | null;
  } | null;
  // Running a reward reviewer's suggested version (or a submitted version
  // waiting for review): in-app rewards and Coin prices are simulated against
  // that frozen review economy (never paid or charged).
  rewardProposalReviewId?: number | null;
  rewardReviewPreview?: {
    reviewId: number;
    variant: 'submitted' | 'proposal';
  } | null;
  onCaptureReadyChange?: (
    ready: boolean,
    payload: { codeSignature: string | null; previewSrc: string | null }
  ) => void;
  // Mounted inside a parent app's Twinkle.app.enterInstance overlay (max
  // nesting depth = 1). Child instances cannot call enterInstance again and
  // call onExitInstance when the child invokes Twinkle.app.exitInstance().
  isInstance?: boolean;
  instanceEntryParams?: Record<string, string> | null;
  onExitInstance?: (payload?: Record<string, unknown>) => void;
  onEscapeInstance?: () => void;
  onInstanceFrameReady?: () => void;
  onPreviewBootStatusChange?: (status: PreviewBootStatus) => void;
  // When mounted inside ArtifactWorkspaceShell, the shell owns the top toolbar
  // and drives Preview | Code | Changes | Manual tabs.
  hideToolbar?: boolean;
  controlledViewMode?: 'preview' | 'code' | 'changes' | 'manual';
  onViewModeChange?: (mode: 'preview' | 'code' | 'changes' | 'manual') => void;
}

export interface PreviewPanelHandle {
  openProjectFileUploadPicker: () => void;
  openProjectFolderImportPicker: () => void;
  openProjectAssetUploadPicker: () => void;
  discardProjectFileDraft: () => Array<{
    path: string;
    content?: string;
  }>;
  rebaseProjectFileDraftBase: (filesHash: string) => void;
  // Bring the live preview to the front (Preview view) and focus it, e.g.
  // for "Play it now" after a roadmap milestone.
  showPreview: () => void;
  // Twinkle's own "What do you want to report?"
  openAppReport: () => void;
  showCode: (filePath?: string) => void;
  showChanges: (filePath?: string) => void;
  openHistory: () => void;
  reloadPreview: () => void;
  captureThumbnail: () => Promise<string>;
  uploadGeneratedProjectAsset: (
    options: BuildAgentAssetCreateOptions
  ) => Promise<BuildAgentAssetCreateResult>;
}

export interface ArtifactVersion {
  id: number;
  version: number;
  summary: string | null;
  createdAt: number;
  createdByRole: 'user' | 'assistant';
}

export interface PreviewSeedCacheEntry {
  buildId: number;
  codeSignature: string;
  src: string;
  cachedAt: number;
}

export interface PreviewFrameMeta {
  buildId: number | null;
  codeSignature: string | null;
  messageNonce: string | null;
  viewerKey: string | null;
  bridgeLoadId: string | null;
  bridgeConfirmed: boolean;
  bridgeNonceRequestOpen: boolean;
  bridgeNonceRequestExpiresAt: number | null;
  hasLoaded: boolean;
}

export type PreviewFrameKey = 'primary' | 'secondary';

export type PreviewBootStatus = 'loading' | 'ready' | 'failed';

export interface PreviewBootFailure {
  previewHost: string;
  hadOnLoad: boolean;
  attempt: number;
  elapsedMs: number;
}

export interface PreviewFrameRetiredPayload {
  frame: PreviewFrameKey;
  sourceWindow: Window | null;
  reason: 'cleared' | 'replaced' | 'runtime-reset' | 'navigated';
}

export type PreviewFrameRetiredHandler = (
  payload: PreviewFrameRetiredPayload
) => void;

export interface EditableProjectFile {
  path: string;
  content: string;
}

export interface ProjectExplorerEntryFolder {
  kind: 'folder';
  path: string;
  name: string;
  depth: number;
  fileCount: number;
}

export interface ProjectExplorerEntryFile {
  kind: 'file';
  file: EditableProjectFile;
  depth: number;
}

export type ProjectExplorerEntry =
  ProjectExplorerEntryFolder | ProjectExplorerEntryFile;
