import type { BuildCeo } from '~/helpers/buildCeo';
import type { BuildContributionAccess } from '~/helpers/buildProjectHelpers';
import type {
  BuildLumineChatVisibility,
  BuildLumineModelOption,
  BuildLumineModelPreference,
  BuildProjectLimitApproval,
  BuildStorageLimitApproval
} from './ChatPanel/types';
import type { BuildCapabilitySnapshot } from '../types/capabilityTypes';
import type { BuildLiveRunState } from '~/contexts/Build/reducer';
import type { BuildRuntimeExplorationPlan } from '../types/runtimeObservationTypes';
import type { BuildCommentFeedbackHandoff } from '~/helpers/buildCommentFeedback';

export type MobilePanelTab = 'lumine' | 'preview' | 'versions' | 'people';

export interface MobilePanelTabIntent {
  tab: MobilePanelTab;
  version: number;
}

export interface PendingBranchThumbnailCapture {
  buildId: number;
  artifactVersionId: number;
  codeSignature: string;
}

export interface BuildEditorRouteState {
  commentFeedback?: BuildCommentFeedbackHandoff;
  forumThreadId?: number;
  initialStageTab?: 'preview' | 'code' | 'changes' | 'manual' | 'history';
  openForkHistory?: boolean;
  openCollaborationSettings?: boolean;
  openPeoplePanel?: boolean;
  openVersionsPanel?: boolean;
  skipDefaultContributionBranchRedirect?: boolean;
  [key: string]: unknown;
}

// What the composer does with attached files. The server decides this from
// file formats only; what the member wants done with a file is Lumine's call
// in its own run.
export type BuildChatUploadHandling =
  | 'attachments'
  | 'reference_document'
  | 'unsupported';

export interface BuildChatUploadDecision {
  inputRequestId?: string;
  handling?: BuildChatUploadHandling;
  // Older API responses only carry this.
  route?: 'chat_reference' | 'reference_document' | 'clarify';
  reason?: string;
  // The platform-limit refusal for `unsupported`.
  clarificationQuestion?: string | null;
}

export interface BuildChatFileSelectionResult {
  handled: boolean;
}

export interface BuildVersionSummary {
  id: number;
  userId?: number | null;
  username?: string | null;
  profilePicUrl?: string | null;
  title?: string;
  contributionRootBuildId?: number | null;
  contributionContributorId?: number | null;
  contributionBranchNumber?: number | null;
  contributionStatus?: string | null;
  contributionRevisionHash?: string | null;
  ownerLastOpenedBranchAt?: number | null;
  ownerLastOpenedRevisionHash?: string | null;
  updatedAt?: number | null;
  thumbnailUrl?: string | null;
}

export interface BuildBranchDeleteTarget {
  id: number;
  title: string;
  confirmTitle: string;
}

export interface BuildReleaseStatus {
  state: 'private' | 'up_to_date' | 'unpublished_changes' | 'missing_snapshot';
  isPublic: boolean;
  hasPublishedVersion: boolean;
  hasUnpublishedChanges: boolean;
  diff?: {
    total: number;
    added: number;
    updated: number;
    deleted: number;
  };
  publishedArtifactVersionId?: number | null;
  currentArtifactVersionId?: number | null;
}

export interface Build {
  creatorId?: number;
  creatorUsername?: string;
  creatorProfilePicUrl?: string | null;
  rewardRuntimeGrant?: string | null;
  cardCraftRuntimeGrant?: string | null;
  id: number;
  userId: number;
  username: string;
  title: string;
  description: string | null;
  slug: string;
  code: string | null;
  primaryArtifactId?: number | null;
  currentArtifactVersionId?: number | null;
  isPublic: boolean;
  publishedAt?: number | null;
  publishedArtifactVersionId?: number | null;
  releaseStatus?: BuildReleaseStatus | null;
  thumbnailUrl?: string | null;
  collaboratorCount?: number;
  pendingCollaborationRequestCount?: number;
  sourceBuildId?: number | null;
  collaborationMode?: 'private' | 'contribution' | 'open_source';
  contributionAccess?: BuildContributionAccess;
  canOpenContributionWorkspace?: boolean;
  hasActiveContributionInvite?: boolean;
  lumineChatVisibility?: BuildLumineChatVisibility | 'public';
  // When the owner last chose a sharing setting (0 = never chosen; the Team
  // default is in effect).
  lumineChatVisibilitySetAt?: number | null;
  lumineFixReviewRequired?: boolean | number;
  rootBuildUserId?: number | null;
  // The teammate the owner lets run the main app, if any.
  ceo?: BuildCeo | null;
  viewerIsCeo?: boolean;
  // On a branch: the viewer is the CEO of the app it belongs to.
  viewerIsRootCeo?: boolean;
  rootBuildUsername?: string | null;
  rootBuildProfilePicUrl?: string | null;
  rootBuildSourceBuildId?: number | null;
  rootBuildTitle?: string | null;
  rootBuildIsPublic?: boolean | number | null;
  rootBuildCollaborationMode?: 'private' | 'contribution' | 'open_source';
  contributionParentBuildId?: number | null;
  contributionRootBuildId?: number | null;
  contributionContributorId?: number | null;
  contributionBranchNumber?: number | null;
  contributionStatus?: 'none' | 'draft' | 'merging' | 'merged';
  contributionBaseBuildUpdatedAt?: number | null;
  contributionBaseFilesHash?: string | null;
  // The delta between this branch and the base it was branched from, hashed.
  // Empty means a freshly branched or fully merged branch: no work to hand over.
  contributionRevisionHash?: string | null;
  // The author's open hand-over to the owner (0 / '' when none is waiting).
  contributionSubmittedAt?: number | null;
  contributionSubmittedRevisionHash?: string | null;
  contributionMergedAt?: number | null;
  contributionClosedAt?: number | null;
  contributionMergedByUserId?: number | null;
  projectManifest?: {
    secretWarning?: {
      detected: true;
      files: Array<{ path?: string; line?: number }>;
    };
    entryPath: string;
    storageMode: string;
    fileCount: number;
  } | null;
  projectFiles?: Array<{
    id?: number;
    path: string;
    content?: string;
    sizeBytes?: number;
    contentHash?: string;
    createdAt?: number;
    updatedAt?: number;
  }>;
  // Server-issued hash of the canonical project files this client last synced.
  // Sent back as `baseFilesHash` on saves so the server can reject saves based
  // on a stale snapshot (e.g. a tab opened before a branch merge landed).
  // Null/undefined means "unknown base" and the save is unguarded.
  projectFilesHash?: string | null;
  // Server-owned read-only access used by temporary project reviewers. This
  // never grants project mutations; edit controls still require ownership.
  canInspectProjectSource?: boolean;
  capabilitySnapshot?: BuildCapabilitySnapshot | null;
  executionPlan?: BuildExecutionPlan | null;
  followUpPrompt?: BuildFollowUpPrompt | null;
  pendingToolApproval?: BuildPendingToolApproval | null;
  thumbnailNudge?: BuildThumbnailNudge | null;
  runtimeExplorationPlan?: BuildRuntimeExplorationPlan | null;
  createdAt: number;
  updatedAt: number;
}

export interface BuildExecutionPlanChunk {
  id: string;
  kind: 'chunk' | 'big_chunk';
  title: string;
  summary: string;
  status: 'pending' | 'in_progress' | 'completed' | 'blocked' | 'cancelled';
  chunks: BuildExecutionPlanChunk[];
  // Roadmap milestones (kind 'big_chunk' in a roadmap plan) also carry:
  // what the kid can play once it is done, its Energy estimate in days, a
  // short level-map label and when it was finished.
  playable?: string | null;
  energyDays?: number | null;
  label?: string | null;
  completedAt?: number | null;
  // Acceptance criteria (the milestone's "sprint contract"): only the
  // evaluator flips passes, with evidence. Older plans store plain strings.
  acceptanceCriteria?: Array<BuildRoadmapCriterion | string> | null;
  // The latest evaluator grading of this milestone.
  evaluation?: BuildRoadmapEvaluation | null;
  // Measured: runs and AI Energy units spent on this milestone, and its
  // planned run count (honest days left, "taking longer than planned").
  runs?: number | null;
  energyUnits?: number | null;
  estimatedRuns?: number | null;
  startedAt?: number | null;
  // Set when the loop guard stopped automatic runs: the kid chooses keep
  // trying / mark done / re-plan / next milestone.
  stall?: BuildRoadmapMilestoneStall | null;
  // 'creator_confirmed': the kid said it works after a stall.
  completedBy?: 'evaluator' | 'creator_confirmed' | string | null;
  // The kid moved on to the next milestone after a stall.
  skippedAt?: number | null;
}

export interface BuildRoadmapMilestoneStall {
  at?: number | null;
  reason?: 'unverified' | 'over_budget' | 'many_runs' | string | null;
  runs?: number | null;
  energyUnits?: number | null;
}

export interface BuildRoadmapCriterion {
  id?: string | null;
  text: string;
  passes?: boolean | null;
  // UNVERIFIED: the checker could not reach the code it needed.
  verdict?: 'PASS' | 'NEEDS_WORK' | 'UNVERIFIED' | string | null;
}

export interface BuildRoadmapEvaluation {
  verdict?: 'PASS' | 'NEEDS_WORK' | string | null;
  findings?: Array<string | { text?: string | null }> | null;
  at?: number | null;
}

export interface BuildRoadmapSmallerOption {
  label: string;
  request: string;
}

export interface BuildExecutionPlan {
  buildId: number;
  mode: 'large' | 'too_broad';
  status: 'awaiting_confirmation' | 'running' | 'completed' | 'cancelled';
  summary: string;
  question?: string | null;
  plan: {
    version: 1;
    mode: 'large' | 'too_broad';
    summary: string;
    question?: string | null;
    chunks: BuildExecutionPlanChunk[];
    // Roadmap fields (a big request split into playable milestones).
    kind?: string | null;
    title?: string | null;
    energyDays?: number | null;
    // How many Energy units one day is for this kid (honest days left).
    energyEstimate?: {
      energyPerRunUnits?: number | null;
      dailyEnergyUnits?: number | null;
    } | null;
    smaller?: BuildRoadmapSmallerOption | null;
    hardestNote?: string | null;
    // The current milestone's next open step, in the planner's kid-facing
    // words (the server keeps the run's own hand-off note to itself).
    nextStep?: string | null;
    // Lumine's assistant message that proposed this roadmap (when sent).
    proposalMessageId?: number | null;
    // A typed "stop" on a running plan: Lumine asked to confirm (unix
    // seconds) in this assistant message; the plan keeps running until the
    // kid presses Stop build plan (planAction cancel).
    pendingStopConfirmAt?: number | null;
    pendingStopConfirmMessageId?: number | null;
    // Decisions log of re-plans (later milestones changed, with a reason).
    replans?: Array<{
      at?: number | null;
      reason?: string | null;
      fromMilestoneIndex?: number | null;
    }> | null;
  };
  currentBigChunkId: string | null;
  currentChunkId: string | null;
  createdByUserId: number;
  createdAt: number;
  updatedAt: number;
}

export interface BuildFollowUpPrompt {
  question?: string | null;
  suggestedMessage?: string | null;
  sourceMessageId?: number | null;
  // Yes first switches the build to this lighter Lumine model, then sends.
  modelSwitch?: { model: string; mode: string; label: string } | null;
  // What kind of next step this is; names the button (Continue vs Yes).
  mode?: string | null;
}

export interface BuildPendingToolApproval {
  kind: 'generate_image_asset' | 'set_build_thumbnail';
  sourceMessageId?: number | null;
  question: string;
  imagePrompt: string;
  size?: string | null;
  modelOptions: Array<{
    id: string;
    label: string;
    qualityLabel: string;
    speedLabel: string;
    estimatedUsd: number;
    estimatedBatteryCost: number;
  }>;
  // The site's default image model, preselected so approving is one tap.
  defaultModelId?: string;
  expiresAt?: number;
}

export interface BuildThumbnailNudge {
  sourceMessageId: number;
}

export interface ChatMessage {
  id: number;
  role: 'user' | 'assistant';
  // build_chat_messages.kind: 'notice' is a status line the server wrote
  // (Energy stop, forum notice, a button's outcome), shown as a notice row,
  // never in Lumine's bubble. Absent (an older API) means Lumine's message.
  kind?: 'message' | 'notice';
  content: string;
  codeGenerated: string | null;
  streamCodePreview?: string | null;
  uploadProgressPercent?: number | null;
  billingState?: 'charged' | 'not_charged' | 'pending' | null;
  artifactVersionId?: number | null;
  clientMessageId?: string | null;
  createdAt: number;
  persisted?: boolean;
  source?: 'runtime_observation';
  runtimeObservationIssueKey?: string | null;
  runtimeObservationOriginalContent?: string | null;
  runtimeObservationResolved?: boolean;
  runtimeObservationResolvedAt?: number | null;
}

// A message sent while Lumine works (hooks/useRunMessages.ts).
export type BuildRunMessageStatus =
  | 'waiting'
  | 'read'
  | 'deferred'
  // Lumine asked for approval and waits for the answer.
  | 'held'
  | 'next'
  | 'not_read'
  // The run was refused before its first step.
  | 'refused';

export interface BuildRunMessage {
  messageId: number;
  clientMessageId: string;
  content: string;
  createdAt: number;
  status: BuildRunMessageStatus;
  requestId: string;
  // The run it started, once that run is queued.
  nextRequestId: string | null;
}

export interface BuildRunMessagesView {
  byId: Record<number, BuildRunMessage>;
  switchingId: number | null;
  onSwitch: (messageId: number) => void;
  // Calls off what would start by itself.
  onStop: (messageId: number) => void;
  stoppingId: number | null;
}

export interface BuildCopilotPolicy {
  limits: {
    maxProjectBytes: number;
    maxFilesPerProject: number;
    maxFileLines: number;
    maxEffectiveLineColumns?: number;
    maxPublishedBuildStorageBytes: number;
    maxRuntimeFileStorageBytes: number;
    maxRuntimeFileBytes: number;
  };
  projectLimitApproval?: BuildProjectLimitApproval | null;
  storageLimitApproval?: BuildStorageLimitApproval | null;
  usage: {
    currentProjectBytes: number;
    projectBytesRemaining: number;
    projectFileCount: number;
    projectFileBytes: number;
    maxFilesPerProject: number;
    publishedBuildStorageBytes: number;
    publishedBuildStorageRemaining: number;
    publishedBuildCount: number;
    runtimeFileStorageBytes: number;
    runtimeFileStorageRemaining: number;
    runtimeFileCount: number;
  };
  requestLimits: {
    dayIndex: number;
    dayKey: string;
    hasVerifiedEmail?: boolean;
    identityType?: 'verified_email' | 'separate_verified_email' | 'user';
    isLegacyUnverifiedIdentity?: boolean;
    baseEnergyUnitsPerDay?: number;
    energyLimit?: number;
    energyUsed?: number;
    energyCharged?: number;
    energyOverflow?: number;
    energyRemaining?: number;
    energyPercent?: number;
    energySegments?: number;
    energySegmentsRemaining?: number;
    energyUnitsPerSegment?: number;
    currentMode?: 'full_quality' | 'low_energy';
    lastUsageOverflowed?: boolean;
    resetPurchasesToday?: number;
    resetCost?: number;
    generationBaseRequestsPerDay: number;
    generationResetPurchasesToday: number;
    generationResetCost: number;
    generationRequestsPerDay: number;
    generationRequestsToday: number;
    generationRequestsRemaining: number;
    firstLumineExchangeAvailable?: boolean;
  };
  lumineModelPreference?: BuildLumineModelPreference | null;
  lumineModelOptions?: BuildLumineModelOption[];
}

export type BuildRequestLimitsSnapshot = Partial<
  BuildCopilotPolicy['requestLimits']
> &
  Record<string, any>;

export interface BuildRunEvent {
  id: string;
  schemaVersion?: number | null;
  eventType?: string | null;
  source?: string | null;
  threadId?: string | null;
  requestId?: string | null;
  sequence?: number | null;
  buildId?: number | null;
  userId?: number | null;
  kind: 'lifecycle' | 'phase' | 'action' | 'status' | 'usage';
  phase: string | null;
  message: string;
  createdAt: number;
  deduped?: boolean;
  details?:
    | ({
        thoughtContent?: string | null;
        isComplete?: boolean;
        isThinkingHard?: boolean;
      } & Record<string, any>)
    | null;
  usage?:
    | ({
        stage?: string | null;
        model?: string | null;
        inputTokens?: number;
        outputTokens?: number;
        totalTokens?: number;
      } & Record<string, any>)
    | null;
}

export type BuildPlanAction =
  | 'continue'
  | 'cancel'
  | 'pivot'
  // Roadmap: begin milestone 1, re-plan smaller, or drop the roadmap and
  // build the original request directly.
  | 'start'
  | 'smaller'
  | 'skip'
  // A stalled milestone's choices.
  | 'keep_trying'
  | 'mark_done'
  | 'replan_milestone'
  | 'next_milestone';

export interface BuildScopedPlanContinuePromptBinding {
  kind: 'scoped_plan_continue';
  question?: string | null;
  executionPlan: BuildExecutionPlan;
}

export interface BuildFollowUpAcceptPromptBinding {
  kind: 'follow_up_accept';
  question?: string | null;
  suggestedMessage: string;
  sourceMessageId?: number | null;
}

export interface BuildToolApprovalDecisionPromptBinding {
  kind: 'tool_approval_decision';
  question?: string | null;
  sourceMessageId: number;
  decision:
    | { approved: true; modelId: string }
    | { approved: false; reply: string | null };
}

export type BuildPromptBinding =
  | BuildScopedPlanContinuePromptBinding
  | BuildFollowUpAcceptPromptBinding
  | BuildToolApprovalDecisionPromptBinding;

export interface BuildRuntimeUploadAsset {
  id: number;
  buildId: number;
  buildTitle: string | null;
  buildSlug: string | null;
  buildIsPublic: boolean;
  fileName: string;
  originalFileName: string;
  mimeType: string | null;
  sizeBytes: number;
  filePath: string;
  url: string;
  thumbUrl: string | null;
  fileType: 'image' | 'video' | 'audio' | 'pdf' | 'archive' | 'other';
  mediaKind?: 'file' | 'clip';
  durationMs?: number | null;
  uploadedByUserId: number;
  createdAt: number;
}

// One build's section in the upload manager, paged on its own.
export interface BuildRuntimeUploadGroup {
  buildId: number;
  buildTitle: string | null;
  buildSlug: string | null;
  buildIsPublic: boolean;
  fileCount: number;
  assets: BuildRuntimeUploadAsset[];
  nextCursor: number | null;
}

export interface BuildRuntimeUploadUsage {
  countedBytes?: number;
  totalBytes: number;
  fileCount: number;
  maxRuntimeFileStorageBytes: number;
  remainingBytes: number;
}

export interface QueuedBuildRequest {
  id: string;
  message: string;
  planAction?: BuildPlanAction | null;
  promptBinding?: BuildPromptBinding | null;
  messageContext?: string | null;
  existingUserMessageId?: number | null;
  waitForStopRequestId?: string | null;
  createdAt: number;
}

export interface DeferredBuildRequest {
  message: string;
  messageContext?: string | null;
  planAction?: BuildPlanAction | null;
  stopActiveRun?: boolean | null;
  stopRequestId?: string | null;
}

export interface BuildHiddenMessageContextOptions {
  messageText?: string;
  references: Array<{
    fileName: string;
    url: string;
  }>;
}

export interface BuildEditorProps {
  build: Build;
  chatMessages: ChatMessage[];
  copilotPolicy: BuildCopilotPolicy | null;
  isOwner: boolean;
  initialPrompt?: string;
  initialPromptContext?: string;
  forceInitialPrompt?: boolean;
  // prefilled, never sent by itself; and a plain line above the box
  initialDraft?: string;
  initialNotice?: string;
  seedGreeting?: boolean;
  // This member's role on Main changed: load the workspace afresh.
  onMainRoleChanged: () => void;
  onUpdateBuild: (build: Build) => void;
  onUpdateChatMessages: (messages: ChatMessage[]) => void;
  onUpdateCopilotPolicy: (policy: BuildCopilotPolicy | null) => void;
  // Whether the editor holds unsaved project file edits, and whether it is
  // saving them right now.
  onProjectFilesDirtyChange?: (state: {
    unsavedEdits: boolean;
    saving: boolean;
  }) => void;
  // A newer save made elsewhere is waiting (EditorRoute's
  // useStudioSaveFollow); shown as the "New version · Reload" pill.
  savedVersionNotice?: { onLoad: () => void } | null;
}

export interface ProjectFileSaveResult {
  success: boolean;
  error?: string;
  // Canonical server-issued base for the files accepted by this save. Partial
  // save callers use it to rebase any intentionally retained local edits.
  filesHash?: string | null;
}

export interface ProjectFileSaveOptions {
  resumePausedQueue?: boolean;
  targetBuildId?: number | null;
  targetBuildCode?: string | null;
  // Server-issued hash of the snapshot the saved files were derived from
  // (captured when the draft buffer last matched persisted files). Preferred
  // over the build's current hash so a draft based on an older snapshot keeps
  // failing the stale guard until the user re-bases, instead of passing it
  // because the client heard about newer files in the meantime.
  draftBaseFilesHash?: string | null;
}

export interface CurrentBuildRunView {
  requestId: string | null;
  runMode: BuildLiveRunState['runMode'];
  generating: boolean;
  status: string | null;
  assistantStatusSteps: string[];
  queue: BuildLiveRunState['queue'] | null;
  agentContext: BuildLiveRunState['agentContext'] | null;
  lifecycle: BuildLiveRunState['lifecycle'] | null;
  usageMetrics: BuildLiveRunState['usageMetrics'];
  runEvents: BuildRunEvent[];
  streamingProjectFiles: Array<{ path: string; content?: string }> | null;
  streamingFocusFilePath: string | null;
  error: string | null;
  terminalState: BuildLiveRunState['terminalState'] | null;
  executionPlan: BuildExecutionPlan | null;
  followUpPrompt: BuildFollowUpPrompt | null;
  pendingToolApproval: BuildPendingToolApproval | null;
  thumbnailNudge: BuildThumbnailNudge | null;
  runtimeExplorationPlan: BuildRuntimeExplorationPlan | null;
  activeStreamMessageIds: number[];
}
