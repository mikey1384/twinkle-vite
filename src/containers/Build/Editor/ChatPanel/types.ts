import type { Dispatch, ReactNode, RefObject, SetStateAction } from 'react';
import type { BuildAppReference } from '../helpers/appReferences';
import type { BuildCommentFeedback } from '~/helpers/buildCommentFeedback';
import type {
  BuildAgentAssetCreateOptions,
  BuildAgentAssetCreateResult
} from '~/containers/Build/helpers/agentWorkspaceAssets';
import type { BranchMainUpdateNoticeControl } from '../BranchMainUpdateNotice';
import type {
  BuildExecutionPlan,
  BuildPlanAction,
  BuildRunMessagesView,
  BuildRuntimeUploadGroup
} from '../types';
import type { RoadmapPublishControl } from './Roadmap/RoadmapCompleteCard';

export type ChatPanelRunMode = 'user' | 'greeting';
export type ChatPanelCommunicationMode = 'lumine' | 'versions' | 'people';
export type BuildLumineModel =
  | 'auto'
  | 'gpt-6-luna'
  | 'claude-haiku-5-5'
  | 'gemini-helium'
  | 'gpt-6.1-terra'
  | 'gemini-4-neon'
  | 'gpt-6.2-sol'
  | 'claude-sonnet-5-6'
  | 'claude-opus-5-6'
  | 'gpt-6.3-astra'
  | 'claude-fable-5-2'
  // Retired stored preferences; normalization maps each to its replacement.
  | 'claude-sonnet-5-5'
  | 'claude-opus-5-5'
  | 'gpt-6.1-sol'
  | 'gpt-6-sol'
  | 'gpt-6-astra'
  | 'gpt-5.6-luna'
  | 'grok-4.6'
  | 'grok-4.5'
  | 'gpt-5.6-terra'
  | 'claude-sonnet-5'
  | 'gpt-5.6-sol'
  | 'claude-opus-5'
  | 'claude-fable-5-1'
  | 'claude-opus-4-8'
  | 'claude-fable-5';
export type BuildLumineMode =
  'auto' | 'superlight' | 'light' | 'medium' | 'heavy' | 'superheavy';
export type BuildLumineThinkLevel =
  'none' | 'low' | 'medium' | 'high' | 'xhigh' | 'max';

export interface BuildLumineModelOption {
  model: BuildLumineModel;
  mode: BuildLumineMode;
  label: string;
  description: string;
  manualSelectionOnly?: boolean;
  apiContextWindowTokens?: number;
  apiMaxOutputTokens?: number;
  operatingContextWindowTokens?: number;
  operatingMaxOutputTokens?: number;
  maxOutputTokens?: number;
  apiDefaultReasoningEffort?: BuildLumineThinkLevel;
  defaultReasoningEffort: BuildLumineThinkLevel;
  supportedReasoningEfforts: BuildLumineThinkLevel[];
  typicalCallEnergyUnits?: number;
  handoffReserveEnergyUnits?: number;
}

export interface BuildLumineModelPreference {
  model: BuildLumineModel;
  reasoningEffort: BuildLumineThinkLevel;
  mode: BuildLumineMode;
  source?: 'default' | 'stored' | 'explicit' | string;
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
  source?: 'runtime_observation';
  runtimeObservationIssueKey?: string | null;
  runtimeObservationOriginalContent?: string | null;
  runtimeObservationResolved?: boolean;
  runtimeObservationResolvedAt?: number | null;
}

export interface BuildProjectLimitApproval {
  canonicalBuildId: number;
  isInherited: boolean;
  canApproveDirectly?: boolean;
  canRequestFiles: boolean;
  canRequestSize: boolean;
  requestedMaxFiles: number;
  requestedMaxProjectBytes: number;
  latestRequest?: {
    requestId: number;
    status: 'pending' | 'approved' | 'rejected';
    requestedMaxFiles?: number | null;
    requestedMaxProjectBytes?: number | null;
    revision?: number;
    eventTimeMs?: number;
  } | null;
}

// Karma covers storage per app. Approved extra capacity is shared across Builds.
export interface BuildStorageLimitApproval {
  karmaAppStorageBytes?: number;
  maxRuntimeFileStorageBytes: number;
  defaultMaxRuntimeFileStorageBytes?: number;
  maxApprovableRuntimeFileStorageBytes?: number;
  hasOverride: boolean;
  canApproveDirectly?: boolean;
  canRequest: boolean;
  requestTiers: number[];
  runtimeFileStorageBytes?: number;
  runtimeFileCount?: number;
  latestRequest?: {
    requestId: number;
    status: 'pending' | 'approved' | 'rejected';
    requestedMaxRuntimeFileStorageBytes: number;
    approvedMaxRuntimeFileStorageBytes?: number | null;
    reviewReason?: string;
    revision?: number;
    eventTimeMs?: number;
  } | null;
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

export type BuildAiUsagePolicy = Partial<BuildCopilotPolicy['requestLimits']> &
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

export interface BuildCurrentActivity {
  message: string;
}

// A request waiting for a free Lumine slot: counts only, never who is ahead.
export interface BuildRunQueue {
  position: number;
  ahead: number;
  etaMinutes: { low: number; high: number } | null;
}

export interface BuildStatusStepEntry {
  status: string;
  thoughtContent: string;
  thoughtIsComplete: boolean;
  thoughtIsThinkingHard: boolean;
}

export interface BuildRuntimeDebugSnapshot {
  requestId: string | null;
  threadId: string | null;
  lifecycle: Record<string, any> | null;
  providerChainControl: Record<string, any> | null;
  conflictState: Record<string, any> | null;
  responsesCompaction: Record<string, any> | null;
  eventEnvelope: Record<string, any> | null;
  compactJson: string;
}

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

export interface BuildFollowUpPrompt {
  question?: string | null;
  suggestedMessage?: string | null;
  sourceMessageId?: number | null;
  // Yes first switches the build to this lighter Lumine model, then sends.
  modelSwitch?: { model: string; mode: string; label: string } | null;
  // What kind of next step this is; names the button (Continue vs Yes).
  mode?: string | null;
}

export interface BuildPendingToolApprovalModelOption {
  id: string;
  label: string;
  qualityLabel: string;
  speedLabel: string;
  estimatedUsd: number;
  estimatedBatteryCost: number;
}

export interface BuildPendingToolApproval {
  kind: 'generate_image_asset' | 'set_build_thumbnail';
  sourceMessageId?: number | null;
  question: string;
  imagePrompt: string;
  size?: string | null;
  modelOptions: BuildPendingToolApprovalModelOption[];
  // The site's default image model, preselected so approving is one tap.
  defaultModelId?: string;
  expiresAt?: number;
}

export interface BuildThumbnailNudge {
  sourceMessageId: number;
}

export interface BuildThumbnailNudgePrompt {
  question: string;
  options: Array<{
    key: string;
    label: string;
    detail?: string;
    tone?: 'positive' | 'neutral' | 'warning';
    disabled?: boolean;
  }>;
  footnote?: string;
  busyLabel?: string | null;
}

export type BuildLumineChatVisibility = 'private' | 'collaborators';

export interface LumineChatVisibilityControl {
  value: BuildLumineChatVisibility;
  savedValue: BuildLumineChatVisibility;
  loading: boolean;
  error: string;
  onSave: (
    value: BuildLumineChatVisibility
  ) => Promise<boolean | void> | boolean | void;
  // One-time notice that the chat is shared with the team by default.
  teamNotice?: string | null;
  onDismissTeamNotice?: () => void;
  // The owner has picked a setting at least once (lumineChatVisibilitySetAt).
  choiceRecorded?: boolean;
}

export interface LumineModelSelectionControl {
  value: BuildLumineModelPreference;
  savedValue: BuildLumineModelPreference;
  modelOptions: BuildLumineModelOption[];
  loading: boolean;
  error: string;
  onSave: (
    value: BuildLumineModelPreference
  ) => Promise<boolean | void> | boolean | void;
}

export type MainUpdateNoticeControl = BranchMainUpdateNoticeControl;

export interface ThreeUpgradeNoticeControl {
  shown: boolean;
  onUpgrade: () => Promise<boolean | void> | boolean | void;
  onDismiss: () => void;
}

export interface LimitProgressItem {
  id: string;
  label: string;
  progress: number;
  text: string;
  caption?: string;
  color?: string;
}

export interface ChatPanelProps {
  className?: string;
  workshopScale?: number;
  preferredCommunicationMode?: ChatPanelCommunicationMode;
  // The open workspace build. On a contribution branch its author gets the
  // "Send to <owner>" strip above the message box.
  branchSendToOwnerBuild?: any;
  onCommunicationModeChange?: (mode: ChatPanelCommunicationMode) => void;
  communicationScrollTops?: Partial<Record<ChatPanelCommunicationMode, number>>;
  onCommunicationScrollChange?: (
    mode: ChatPanelCommunicationMode,
    scrollTop: number
  ) => void;
  showMainProjectNavigation?: boolean;
  onOpenMainProject?: () => void;
  peoplePanel?: ReactNode;
  unifiedProjectChannelPanel?: ReactNode;
  unifiedProjectChannelActive?: boolean;
  onReturnToTeamChannel?: () => void;
  onOpenTeamUpModal?: () => void;
  versionsPanel?: ReactNode;
  luminePanelOverride?: ReactNode;
  lumineTabLabel?: string;
  lumineTabIcon?: string;
  lumineChatVisibilityControl?: LumineChatVisibilityControl | null;
  lumineModelSelectionControl?: LumineModelSelectionControl | null;
  mainUpdateNoticeControl?: MainUpdateNoticeControl | null;
  threeUpgradeNoticeControl?: ThreeUpgradeNoticeControl | null;
  messages: ChatMessage[];
  executionPlan?: BuildExecutionPlan | null;
  scopedPlanQuestion?: string | null;
  followUpPrompt?: BuildFollowUpPrompt | null;
  pendingToolApproval?: BuildPendingToolApproval | null;
  thumbnailNudgePrompt?: BuildThumbnailNudgePrompt | null;
  toolApprovalBusy?: boolean;
  runMode: ChatPanelRunMode;
  generating: boolean;
  generatingStatus: string | null;
  assistantStatusSteps: string[];
  // Set while the request waits behind someone else's build.
  runQueue?: BuildRunQueue | null;
  runMessages?: BuildRunMessagesView;
  requestId?: string | null;
  agentContext?: Record<string, any> | null;
  lifecycle?: Record<string, any> | null;
  copilotPolicy: BuildCopilotPolicy | null;
  aiUsagePolicy: BuildAiUsagePolicy | null;
  pageFeedbackEvents: BuildRunEvent[];
  runEvents: BuildRunEvent[];
  runError: string | null;
  activeStreamMessageIds: number[];
  isOwner: boolean;
  buildId: number;
  chatScrollRef: RefObject<HTMLDivElement | null>;
  chatEndRef: RefObject<HTMLDivElement | null>;
  onChatScroll: () => void;
  secretNoticeShown: boolean;
  onDismissSecretNotice: () => void;
  onSecretDetected: () => void;
  onOpenAppSecrets?: () => void;
  draftMessage: string;
  draftAppReferences: BuildAppReference[];
  onDraftAppReferencesChange: Dispatch<SetStateAction<BuildAppReference[]>>;
  draftCommentFeedback: BuildCommentFeedback[];
  onDraftCommentFeedbackChange: Dispatch<
    SetStateAction<BuildCommentFeedback[]>
  >;
  onDraftMessageChange: (value: string) => void;
  // one plain line above the message box when the editor was opened with an
  // unsent idea (e.g. "This one isn't free anymore, so nothing was sent.")
  entryNotice?: string;
  onDismissEntryNotice?: () => void;
  onSendMessage: (message: string) => Promise<boolean> | boolean;
  onContinueScopedPlan: () => void;
  onCancelScopedPlan: () => void;
  // Roadmap buttons (start / keep going / smaller / skip): the chat line the
  // kid sends and the plan action the server acts on.
  onRoadmapAction?: (request: {
    message: string;
    planAction: BuildPlanAction;
  }) => void | Promise<unknown>;
  // "Play it now" after a milestone: bring the live preview to the front.
  onPlayPreview?: () => void;
  // Shown on a finished roadmap when the app is not published (or has
  // unpublished changes).
  roadmapPublishControl?: RoadmapPublishControl | null;
  // The "Post an update note" card under Lumine's reply (useUpdateNoteChat).
  updateNoteCard?: ReactNode;
  onAcceptFollowUpPrompt: () => void;
  // A model-switch card's "Just this once": retry on the lighter model
  // without saving it as the build's Lumine mode.
  onAcceptFollowUpPromptOnce?: () => void;
  onDismissFollowUpPrompt: () => void;
  onApproveToolRequest?: (modelId: string) => void;
  onDeclineToolRequest?: () => void;
  onThumbnailNudgeSelect?: (key: string) => void;
  onOpenBuildChatUpload: () => void;
  uploadInFlight: boolean;
  runtimeUploadsModalShown: boolean;
  runtimeUploadGroups: BuildRuntimeUploadGroup[];
  runtimeUploadsNextCursor: number | null;
  runtimeUploadsLoading: boolean;
  runtimeUploadsLoadingMore: boolean;
  runtimeUploadsLoadingBuildId: number | null;
  runtimeUploadsError: string;
  runtimeUploadDeletingId: number | null;
  onOpenRuntimeUploadsManager: () => void;
  onCloseRuntimeUploadsManager: () => void;
  onLoadMoreRuntimeUploads: () => void;
  onLoadMoreRuntimeUploadsForBuild: (buildId: number) => void;
  onDeleteRuntimeUpload: (
    asset: BuildRuntimeUploadAsset
  ) => Promise<void> | void;
  onCreateGeneratedRuntimeAsset: (
    options: BuildAgentAssetCreateOptions
  ) => Promise<BuildAgentAssetCreateResult>;
  twinkleCoins: number;
  purchasingGenerationReset: boolean;
  generationResetError: string;
  onPurchaseGenerationReset: () => Promise<void> | void;
  onStopGeneration: () => void;
  onFixRuntimeObservationMessage: (
    message: ChatMessage
  ) => Promise<boolean> | boolean;
  onDeleteMessage: (message: ChatMessage) => void;
  /** Set on phones, where the chat is a sheet over the app. */
  onSeeApp?: () => void;
  sheetSize?: 'half' | 'tall';
}

export type { BuildRuntimeUploadGroup };
