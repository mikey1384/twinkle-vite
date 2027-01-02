import { BUILD_OWNERSHIP_CHANGED } from '~/helpers/buildOwnershipEvents';
import { leaveTeamChatCopy } from '~/helpers/teamMembership';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type {
  ChatPanelCommunicationMode,
  ChatPanelProps
} from './ChatPanel/types';
import CollaborationPanel from './CollaborationPanel';
import { NARROW_BREAKPOINT_PX } from '~/components/ArtifactWorkspace';
import ProjectChannel from '~/components/Build/ProjectChannel';
import {
  normalizeInitialStageTab,
  shouldCloseMobileSheetForInitialStageTab,
  stripInitialStageTabFromRouteState
} from './helpers/initialStageTab';
import type { WorkspaceViewMode } from '../PreviewPanel/constants/workspaceView';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import { scanBuildSecret } from '~/helpers/buildSecretScan';
import AppPeopleRow from './AppPeopleRow';
import AppSecretsSheet from './AppSecretsSheet';
import { BUILT_IN_AI_PROMPT, DraftSecretNotice } from './ChatPanel/SecretNotice';
import { pageClass } from './studioFrame';
import Header from './Header';
import VersionStartPanel from './VersionStartPanel';
import ForkHistoryModal from '~/components/Modals/BuildForkHistoryModal';
import useConfirmModal from '~/components/Modals/hooks/useConfirmModal';
import Modals from './Modals';
import Workspace from './Workspace';
import BranchActionModals from './BranchActionModals';
import ProjectFileDraftActionModal from './ProjectFileDraftActionModal';
import useRunIdentity, {
  getSharedBuildRunIdentityState,
  type SharedBuildRunIdentityState
} from './hooks/useRunIdentity';
import useBranches from './hooks/useBranches';
import useChatSync from './hooks/useChatSync';
import useChatUploads from './hooks/useChatUploads';
import {
  addBuildCommentFeedback,
  getBuildCommentFeedbackHandoff
} from '~/helpers/buildCommentFeedback';
import useGenerationReset from './hooks/useGenerationReset';
import useLumineModelSelection from './hooks/useLumineModelSelection';
import useLumineSettings from './hooks/useLumineSettings';
import useMutableState from './hooks/useMutableState';
import useMetadata from './hooks/useMetadata';
import usePublishing from './hooks/usePublishing';
import UpdateNoteDialog from '~/components/Build/UpdateNoteDialog';
import UpdateNoteChatCard from './ChatPanel/UpdateNoteChatCard';
import useUpdateNoteChat from './hooks/useUpdateNoteChat';
import useProjectFiles from './hooks/useProjectFiles';
import useRequests from './hooks/useRequests';
import useWorkspaceLayout from './hooks/useWorkspaceLayout';
import useRuntimeUploads from './hooks/useRuntimeUploads';
import useRunOrchestration from './hooks/useRunOrchestration';
import useRunRecovery from './hooks/useRunRecovery';
import useChatCommandActions from './hooks/useChatCommandActions';
import useBranchMainLumineFix from './hooks/useBranchMainLumineFix';
import useChatScrollControls from './hooks/useChatScrollControls';
import useCurrentRunIdentity from './hooks/useCurrentRunIdentity';
import useLocalChatMessages from './hooks/useLocalChatMessages';
import useQueuedRequests from './hooks/useQueuedRequests';
import useRunMessages from './hooks/useRunMessages';
import useRunFeedbackEvents from './hooks/useRunFeedbackEvents';
import useRuntimeFollowUp from './hooks/useRuntimeFollowUp';
import useRunStartActions from './hooks/useRunStartActions';
import useRunTerminalActions from './hooks/useRunTerminalActions';
import useSharedActiveRunReconciliation from './hooks/useSharedActiveRunReconciliation';
import useSharedRunReconciliation from './hooks/useSharedRunReconciliation';
import useSharedRunCleanup from './hooks/useSharedRunCleanup';
import useSharedTerminalRunReconciliation from './hooks/useSharedTerminalRunReconciliation';
import useWorkspaceCommunicationActions from './hooks/useWorkspaceCommunicationActions';
import {
  UPDATE_FROM_MAIN_CONFLICT_MARKERS_MESSAGE,
  getContributionConflictMarkerPaths
} from './CollaborationPanel/helpers/collaborationConflicts';
import { resolveLumineRunActivity } from '../PreviewPanel/LumineAtWork/activity';
import resolveCurrentBuildRunView from './helpers/resolveCurrentBuildRunView';
import type {
  PreviewPanelHandle,
  PreviewPanelProps
} from '../PreviewPanel/types';
import type { BuildLiveRunState } from '~/contexts/Build/reducer';
import type { BuildRuntimeExplorationPlan } from '../types/runtimeObservationTypes';
import { socket } from '~/constants/sockets/api';
import {
  useAppContext,
  useBuildContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import DeleteModal from '../DeleteModal';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import PreviewSavedVersionPill from '../Runtime/PreviewSavedVersionPill';
import { useBuildTeamLeave } from './useBuildTeamLeave';
import { Color } from '~/constants/css';
import {
  getBuildDisplayTitle,
  isBuildContributionFork
} from '~/helpers/buildRelationshipHelpers';
import {
  resolveBranchMainUpdateNoticeState,
  resolveBuildProjectLumineFixScope,
  shouldShowStandaloneBuildProjectLumineFix
} from '~/helpers/branchMainUpdateNotice';
import {
  applyRuntimeUploadUsageToCopilotPolicy,
  canEditBuildProject,
  normalizeBuildWorkspaceCommunicationMode,
  runsRootApp
} from './helpers/branches';
import {
  canInspectBuildProjectSource,
  shouldApplyBuildProjectLimitApproval
} from '~/helpers/buildProjectLimitApproval';
import {
  EMPTY_BUILD_PROJECT_FILES,
  normalizeProjectFilesForBuild,
  resolveIndexHtmlFromProjectFiles,
  serializedComparableValue
} from './helpers/projectFiles';
import { getLegacyThreeVendorPaths } from './helpers/threeVendorUpgrade';
import { resolveScopedPlanQuestion } from './helpers/promptBindings';
import {
  chatMessagesEqual,
  mergeChatMessagesWithBuildRun,
  mergeDisplayedChatMessages
} from './helpers/chatMessages';
import { BUILD_WORKSPACE_COMPACT_MEDIA_QUERY } from './constants';
import {
  lockAppShellScrollSurface,
  resetAppShellScroll
} from '~/helpers/appShellScroll';
import { getBuildWorkspacePath } from '~/helpers/buildNavigationHelpers';
import type {
  Build,
  BuildCopilotPolicy,
  BuildEditorProps,
  BuildEditorRouteState,
  BuildPlanAction,
  BuildPromptBinding,
  BuildRequestLimitsSnapshot,
  BuildRunEvent,
  ChatMessage,
  MobilePanelTab,
  MobilePanelTabIntent,
  QueuedBuildRequest
} from './types';
const DEDUPED_PROCESSING_RECOVERY_STATUS = 'Recovering live response...';
const BRANCH_MAIN_UPDATE_RECOVERY_TIMEOUT_MS = 15_000;
const BRANCH_MAIN_UPDATE_UNCONFIRMED_MESSAGE =
  'The update did not return a final result. Reload this branch to check its saved state before trying again.';

interface BranchMainUpdateState {
  checking: boolean;
  rootDrifted: boolean;
  loading: boolean;
  error: string;
}

export default function BuildEditor({
  build,
  chatMessages,
  copilotPolicy,
  isOwner,
  initialPrompt = '',
  initialPromptContext = '',
  forceInitialPrompt = false,
  initialDraft = '',
  initialNotice = '',
  seedGreeting = false,
  onMainRoleChanged,
  onUpdateBuild,
  onUpdateChatMessages,
  onUpdateCopilotPolicy,
  onProjectFilesDirtyChange,
  savedVersionNotice = null
}: BuildEditorProps) {
  // isOwner: runs this workspace (its owner, or the app's CEO on Main).
  // isAppOwner: owns it. Settings, secrets, unpublishing and deleting.
  const [secretsBuildId, setSecretsBuildId] = useState<number | null>(null);
  const [secretNoticeBuildId, setSecretNoticeBuildId] = useState<number | null>(null);
  const canEditCurrentBuildProject = isOwner && canEditBuildProject(build);
  const canInspectCurrentBuildProject = canInspectBuildProjectSource({
    canEditProject: canEditCurrentBuildProject,
    serverCanInspectSource: build.canInspectProjectSource
  });
  const currentBuildIsContributionFork = isBuildContributionFork(build);
  const userId = useKeyContext((v) => v.myState.userId);
  const isAppOwner = Number(userId || 0) > 0 && Number(build.userId) === Number(userId);
  const openAppSecrets =
    isAppOwner && build.contributionStatus === 'none'
      ? () => setSecretsBuildId(build.id)
      : undefined;
  const canEditCurrentBuildMetadata =
    isOwner && !currentBuildIsContributionFork && canEditBuildProject(build);
  const canEditCurrentBuildThumbnail = isOwner && canEditBuildProject(build);
  const location = useLocation();

  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const onSetOpenBuildTab = useViewContext((v) => v.actions.onSetOpenBuildTab);
  const buildWorkspacePath = useMemo(
    () =>
      getBuildWorkspacePath({
        id: build?.id,
        contributionBranchNumber: build?.contributionBranchNumber,
        contributionRootBuildId: build?.contributionRootBuildId
      }),
    [build?.id, build?.contributionBranchNumber, build?.contributionRootBuildId]
  );
  // opening the build workspace spawns a nav tab for it (same as the app tab)
  useEffect(() => {
    if (buildWorkspacePath && build?.title) {
      onSetOpenBuildTab({
        to: buildWorkspacePath,
        label: build.title,
        kind: 'workspace',
        ownerUserId: userId ?? null
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build?.title, buildWorkspacePath, userId]);
  const sharedBuildRun = useBuildContext(
    (v) => v.state.buildRuns[String(build.id)] || null
  );
  const buildWorkspaceUi = useBuildContext(
    (v) => v.state.buildWorkspaceUi[String(build.id)] || null
  );
  const getBuildRunIdentity: (
    buildId: number
  ) => SharedBuildRunIdentityState | null = useBuildContext(
    (v) => v.getBuildRunIdentity
  );
  const getLatestBuildRun: (buildId: number) => BuildLiveRunState | null =
    useBuildContext((v) => v.getLatestBuildRun);
  const onRegisterBuildRun = useBuildContext(
    (v) => v.actions.onRegisterBuildRun
  );
  const onUpdateBuildRunStatus = useBuildContext(
    (v) => v.actions.onUpdateBuildRunStatus
  );
  const onAppendBuildRunEvent = useBuildContext(
    (v) => v.actions.onAppendBuildRunEvent
  );
  const onCompleteBuildRun = useBuildContext(
    (v) => v.actions.onCompleteBuildRun
  );
  const onFailBuildRun = useBuildContext((v) => v.actions.onFailBuildRun);
  const onStopBuildRun = useBuildContext((v) => v.actions.onStopBuildRun);
  const onRemoveBuildRunMessage = useBuildContext(
    (v) => v.actions.onRemoveBuildRunMessage
  );
  const onClearBuildRun = useBuildContext((v) => v.actions.onClearBuildRun);
  const onSetBuildWorkspaceCommunicationMode = useBuildContext(
    (v) => v.actions.onSetBuildWorkspaceCommunicationMode
  );
  const onSetBuildWorkspaceScroll = useBuildContext(
    (v) => v.actions.onSetBuildWorkspaceScroll
  );
  const onSetBuildWorkspaceForumThread = useBuildContext(
    (v) => v.actions.onSetBuildWorkspaceForumThread
  );
  const navigate = useNavigate();
  useEffect(() => {
    function refreshOwnership(event: Event) {
      if (Number((event as CustomEvent).detail?.buildId) === Number(build.id)) {
        navigate(`/app/${build.id}`, { replace: true });
      }
    }
    window.addEventListener(BUILD_OWNERSHIP_CHANGED, refreshOwnership);
    return () =>
      window.removeEventListener(BUILD_OWNERSHIP_CHANGED, refreshOwnership);
  }, [build.id, navigate]);
  const onRemoveBuildStudioMyBuild = useBuildContext(
    (v) => v.actions.onRemoveBuildStudioMyBuild
  );
  const onRemoveBuildWorkspace = useBuildContext(
    (v) => v.actions.onRemoveBuildWorkspace
  );
  const routeState = (location.state || {}) as BuildEditorRouteState;
  const routeForumThreadId = Math.max(
    0,
    Math.floor(Number(routeState.forumThreadId || 0))
  );
  const routeOpenCollaborationSettings = Boolean(
    routeState.openCollaborationSettings
  );
  const routeOpenForkHistory = Boolean(routeState.openForkHistory);
  const routeOpenPeoplePanel = Boolean(routeState.openPeoplePanel);
  // Wordle skip-shield deep link: open straight onto the Lumine chat (the
  // mobile panel default) so "say hi to Lumine" is zero extra taps.
  const routeSayHiToLumine =
    new URLSearchParams(location.search).get('sayHi') === 'lumine';
  const routeOpenVersionsPanel = Boolean(routeState.openVersionsPanel);
  const routeInitialStageTab = normalizeInitialStageTab(
    routeState.initialStageTab
  );
  const initialStageTabIntentKey = routeInitialStageTab
    ? `${location.key}:${build.id}:${routeInitialStageTab}`
    : '';
  const initialStageTabIntent = useMemo(
    () =>
      routeInitialStageTab
        ? {
            tab: routeInitialStageTab,
            key: initialStageTabIntentKey
          }
        : null,
    [initialStageTabIntentKey, routeInitialStageTab]
  );
  const consumedInitialStageTabKeyRef = useRef('');
  const [isNarrowLayout, setIsNarrowLayout] = useState(
    () =>
      typeof window !== 'undefined' && window.innerWidth < NARROW_BREAKPOINT_PX
  );
  useEffect(() => {
    if (typeof window === 'undefined') return;
    function syncNarrowLayout() {
      setIsNarrowLayout(window.innerWidth < NARROW_BREAKPOINT_PX);
    }
    syncNarrowLayout();
    window.addEventListener('resize', syncNarrowLayout);
    return () => window.removeEventListener('resize', syncNarrowLayout);
  }, []);
  useLayoutEffect(() => {
    const unlockAppShellScrollSurface = lockAppShellScrollSurface();
    resetAppShellScroll();
    return unlockAppShellScrollSurface;
  }, [location.pathname]);
  const [forkHistoryBuildId, setForkHistoryBuildId] = useState(
    routeOpenForkHistory ? Number(build.id || 0) : 0
  );
  const teamLeave = useBuildTeamLeave({ build, userId });
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const todayAiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats.aiUsagePolicy as BuildRequestLimitsSnapshot | null
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  // A chat its owner is still alone in doesn't take Lumine's place.
  const initialProjectChannelId = Number(
    (!(build as any)?.projectChannelSummary?.alone &&
      (build as any)?.projectChannelSummary?.channelId) ||
      0
  );
  const [hasLinkedProjectChannel, setHasLinkedProjectChannel] = useState(
    () => initialProjectChannelId > 0
  );
  const [preferSoloLumineView, setPreferSoloLumineView] = useState(false);
  const [studioTeamModalOpen, setStudioTeamModalOpen] = useState(false);
  const [studioArchivedForumModalOpen, setStudioArchivedForumModalOpen] =
    useState(false);
  useEffect(() => {
    setHasLinkedProjectChannel(initialProjectChannelId > 0);
    setPreferSoloLumineView(false);
    setStudioTeamModalOpen(false);
    setStudioArchivedForumModalOpen(false);
  }, [build.id, initialProjectChannelId]);
  const {
    cleanupBuildChatReferenceUploads,
    createBuildChatAssistantNote,
    createBuildChatReferenceNote,
    createBuildChatReferenceDocuments,
    createBuildContributionFork,
    deleteBuild,
    deleteBuildChatMessage,
    deleteBuildRuntimeUpload,
    forkBuild,
    getBuildApiToken,
    listBuildRuntimeFiles,
    loadBuild,
    loadBuildContribution,
    loadBuildContributionMergeIntoMyBranch,
    loadBuildContributions,
    loadBuildContributors,
    loadBuildRuntimeUploads,
    loadBuildThumbnailOptions,
    mergeBuildContribution,
    mergeBuildContributionIntoMyBranch,
    onSetUserState,
    purchaseBuildGenerationReset,
    requestBuildProjectLimitIncrease,
    requestBuildStorageLimitIncrease,
    replaceBuildContributionIntoMyBranch,
    replaceMainWithBuildContribution,
    resetBuildContributionToMain,
    routeBuildChatUpload,
    saveFileData,
    unpublishBuild,
    updateBuildContributionFromMain,
    updateBuildLumineChatVisibility,
    updateBuildMetadata,
    updateBuildProjectFiles,
    generateBuildThumbnail,
    suggestBuildThumbnailToOwner,
    uploadBuildRuntimeFiles,
    uploadBuildThumbnail,
    uploadFile,
    updateBuildLumineModelPreference
  } = useRequests();
  const onUpdateTodayStatsRef = useRef(onUpdateTodayStats);
  onUpdateTodayStatsRef.current = onUpdateTodayStats;

  const [mobilePanelTabIntent, setMobilePanelTabIntent] =
    useState<MobilePanelTabIntent>(() => ({
      tab: getRouteMobilePanelTab({
        routeOpenPeoplePanel,
        routeSayHiToLumine,
        routeOpenVersionsPanel,
        routeInitialStageTab,
        build
      }),
      version: 0
    }));
  const [collaborationSettingsModalShown, setCollaborationSettingsModalShown] =
    useState(false);
  const [rewardDraftDirty, setRewardDraftDirty] = useState(false);
  const projectFilesDirtyRef = useRef(false);
  const onProjectFilesDirtyChangeRef = useRef(onProjectFilesDirtyChange);
  onProjectFilesDirtyChangeRef.current = onProjectFilesDirtyChange;
  // "New version · Reload" with unsaved edits: loading the saved version
  // discards them, so the viewer confirms first.
  const [savedVersionConfirmShown, setSavedVersionConfirmShown] =
    useState(false);
  function handleLoadSavedVersion() {
    if (!savedVersionNotice) return;
    if (projectFilesDirtyRef.current) {
      setSavedVersionConfirmShown(true);
      return;
    }
    savedVersionNotice.onLoad();
  }
  function handleConfirmLoadSavedVersion() {
    setSavedVersionConfirmShown(false);
    discardCurrentProjectFileDraft();
    projectFilesDirtyRef.current = false;
    onProjectFilesDirtyChangeRef.current?.({ unsavedEdits: false, saving: false });
    savedVersionNotice?.onLoad();
  }
  const [deleteModalShown, setDeleteModalShown] = useState(false);
  const [deleteInProgress, setDeleteInProgress] = useState(false);
  const [threeUpgradeNoticeDismissed, setThreeUpgradeNoticeDismissed] =
    useState(false);
  const [branchMainUpdateState, setBranchMainUpdateState] =
    useState<BranchMainUpdateState>({
      checking: false,
      rootDrifted: false,
      loading: false,
      error: ''
    });
  const [dismissedFollowUpPromptKey, setDismissedFollowUpPromptKey] =
    useState('');
  const branchMainUpdateCheckIdRef = useRef(0);
  const branchMainUpdateTarget = getBranchMainUpdateTarget({ build, userId });
  const branchMainUpdateRootBuildId = branchMainUpdateTarget?.rootBuildId || 0;
  const branchMainUpdateContributionBuildId =
    branchMainUpdateTarget?.contributionBuildId || 0;
  const communicationPanelShown =
    isOwner ||
    (!isOwner &&
      Boolean(userId) &&
      Boolean(build.canOpenContributionWorkspace));
  const {
    buildChatPanelWidth,
    buildWorkshopScale,
    handleWorkspaceResizeKeyDown,
    handleWorkspaceResizePointerDown,
    isDesktopWorkspaceLayout,
    workspaceShellRef,
    workspaceShellStyle
  } = useWorkspaceLayout({ communicationPanelShown });
  const chatEndRef = useRef<HTMLDivElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const previewPanelRef = useRef<PreviewPanelHandle | null>(null);
  const didInitialChatScrollRef = useRef(false);
  const didAutoPromptRef = useRef(false);
  const didAutoGreetingRef = useRef(false);
  const shouldAutoScrollRef = useRef(true);
  const pendingScrollBehaviorRef = useRef<ScrollBehavior>('auto');
  const scrollRafRef = useRef<number | null>(null);
  const handledSharedTerminalStateKeyRef = useRef('');
  const { handleChatScroll, maybeAutoScrollDuringStream, scrollChatToBottom } =
    useChatScrollControls({
      chatEndRef,
      chatScrollRef,
      pendingScrollBehaviorRef,
      scrollRafRef,
      shouldAutoScrollRef
    });
  const DEDUPED_PROCESSING_RECONCILE_INTERVAL_MS = 8000;
  const runOrchestration = useRunOrchestration<
    QueuedBuildRequest,
    BuildRunEvent
  >();
  const runIdentity = useRunIdentity();
  const sharedRunReconciliation = useSharedRunReconciliation();
  const currentSharedRunIdentityState =
    getSharedBuildRunIdentityState(sharedBuildRun);
  const {
    clearCurrentPageRunActivity,
    getCurrentActiveAssistantMessageId,
    getCurrentActiveRunRequestId,
    getCurrentActiveUserMessageId,
    getCurrentPageRunActivityRequestId,
    getCurrentRunMode,
    getCurrentRunRequestId,
    hasCurrentPageRunActivity,
    isRunActivityInFlight,
    markCurrentPageRunActivityActive
  } = useCurrentRunIdentity({
    currentSharedRunIdentityState,
    runIdentity,
    runOrchestration
  });
  const STALLED_RUN_RESUME_AFTER_MS = 25000;
  const STALLED_RUN_RECOVER_AFTER_MS = 60000;
  const {
    appendLocalRunEvent,
    flushBufferedRunStartEvents,
    flushBufferedRunStartEventsToPageFeedback,
    pageFeedbackEvents,
    resetPageFeedbackEvents
  } = useRunFeedbackEvents({
    getActiveBuildId: getActiveBuildRunFeedbackBuildId,
    getCurrentActiveRunRequestId,
    getCurrentSharedRunState: getCurrentSharedRunStateForFeedback,
    onAppendBuildRunEvent,
    runOrchestration
  });
  const {
    beginDedupedProcessingRecovery,
    markActiveBuildRunActivity,
    maybeStartSharedDedupedProcessingRecovery,
    requestStopForRecoveredBuildRun,
    resetDedupedProcessingReconcileState,
    scheduleDedupedProcessingReconcile
  } = useRunRecovery({
    buildId: build.id,
    currentSharedRunIdentityState,
    dedupedProcessingRecoveryStatus: DEDUPED_PROCESSING_RECOVERY_STATUS,
    dedupedProcessingReconcileIntervalMs:
      DEDUPED_PROCESSING_RECONCILE_INTERVAL_MS,
    getActiveBuildId: getActiveBuildRunFeedbackBuildId,
    getBuildRunIdentity,
    getCurrentPageRunActivityRequestId,
    getCurrentRunRequestId,
    hasCurrentPageRunActivity,
    onUpdateBuildRunStatus,
    runOrchestration,
    scrollChatToBottom,
    setMobilePanelTab,
    sharedBuildRun,
    stalledRunRecoverAfterMs: STALLED_RUN_RECOVER_AFTER_MS,
    stalledRunResumeAfterMs: STALLED_RUN_RESUME_AFTER_MS
  });
  const {
    enqueueLatestBuildRequest,
    maybeResumePausedQueueAfterSave,
    maybeStartNextQueuedRequest,
    releaseQueuedRequestsIfStopTargetAlreadySettled,
    releaseQueuedRequestsWaitingForStop
  } = useQueuedRequests({
    appendLocalRunEvent,
    currentSharedRunIdentityState,
    getActiveBuildId: getActiveBuildRunFeedbackBuildId,
    getBuildRunIdentity,
    getCurrentActiveUserMessageId,
    getLatestBuildRun,
    getLatestChatMessages: getLatestChatMessagesForQueue,
    handleStopGeneration: handleStopGenerationForQueue,
    hasCurrentPageRunActivity,
    isRunActivityInFlight,
    requestStopForRecoveredBuildRun,
    runIdentity,
    runOrchestration,
    startGeneration: startGenerationForQueue
  });
  const runtimeFollowUp = useRuntimeFollowUp({
    isOwner,
    onAppendLocalRunEvent: appendLocalRunEvent,
    onScrollChatToBottom: scrollChatToBottom
  });

  useEffect(() => {
    if (!isAppOwner || !routeOpenCollaborationSettings) return;
    setCollaborationSettingsModalShown(true);
    navigate(location.pathname, {
      replace: true,
      state: routeOpenPeoplePanel
        ? { openPeoplePanel: true }
        : routeOpenVersionsPanel
          ? { openVersionsPanel: true }
          : null
    });
  }, [
    isAppOwner,
    location.pathname,
    navigate,
    routeOpenCollaborationSettings,
    routeOpenPeoplePanel,
    routeOpenVersionsPanel
  ]);

  useEffect(() => {
    if (!routeOpenForkHistory) return;
    setForkHistoryBuildId(Number(build.id || 0));
  }, [build.id, routeOpenForkHistory]);

  const mergedPersistedAndLiveChatMessages = mergeChatMessagesWithBuildRun({
    persistedMessages: chatMessages,
    buildRun: sharedBuildRun
  });
  const {
    getLatestBuild,
    applyBuildUpdate,
    getLatestChatMessages,
    replaceChatMessages,
    getLatestCopilotPolicy,
    replaceCopilotPolicy
  } = useMutableState<Build, ChatMessage, BuildCopilotPolicy | null>({
    build,
    chatMessages: mergedPersistedAndLiveChatMessages,
    copilotPolicy,
    onUpdateBuild,
    onUpdateChatMessages,
    onUpdateCopilotPolicy,
    areChatMessagesEqual: chatMessagesEqual
  });
  const { syncChatMessagesFromServer } = useChatSync({
    applyBuildUpdate,
    buildId: build.id,
    getBuildRunIdentity,
    getCurrentActiveAssistantMessageId,
    getCurrentActiveRunRequestId,
    getCurrentActiveUserMessageId,
    getCurrentRunRequestId,
    getLatestBuild,
    getLatestChatMessages,
    loadBuild,
    markActiveBuildRunActivity,
    replaceChatMessages,
    replaceCopilotPolicy,
    runIdentity,
    setRequiresProjectFilesResyncBeforeSave:
      runOrchestration.setRequiresProjectFilesResyncBeforeSave
  });
  const {
    adoptPersistedBuildRunMessages,
    appendLocalBuildChatAssistantMessage,
    removeDeletedBuildRunMessage,
    removeLocalMessagesByIdentity,
    upsertLocalBuildChatAssistantMessage
  } = useLocalChatMessages({
    buildId: build.id,
    getCurrentSharedRunIdentityState: () =>
      getSharedBuildRunIdentityState(sharedBuildRun),
    getLatestChatMessages,
    hasCurrentPageRunActivity: runOrchestration.hasCurrentPageRunActivity,
    onForceChatAutoScroll: () => {
      shouldAutoScrollRef.current = true;
      scrollChatToBottom('smooth', { force: true });
    },
    onRemoveBuildRunMessage,
    replaceChatMessages,
    runIdentity
  });
  const {
    handleBuildCollaborationPatch,
    handleBuildWorkspaceCommunicationModeChange,
    handleBuildWorkspaceCommunicationScrollChange,
    handleBuildWorkspaceForumThreadChange,
    handleCloseCollaborationSettingsModal,
    handleOpenCollaborationSettingsModal
  } = useWorkspaceCommunicationActions({
    applyBuildUpdate,
    build,
    canEditCurrentBuildMetadata,
    getLatestBuild,
    locationPathname: location.pathname,
    navigate,
    onSetBuildWorkspaceCommunicationMode,
    onSetBuildWorkspaceForumThread,
    onSetBuildWorkspaceScroll,
    routeForumThreadId,
    routeState,
    setCollaborationSettingsModalShown
  });

  function applyCanonicalBuildPayload(
    buildPayload: any,
    expectedBuildId: number
  ) {
    if (
      !buildPayload?.build ||
      Number(buildPayload.build.id || 0) !== Number(expectedBuildId) ||
      Number(getLatestBuild()?.id || 0) !== Number(expectedBuildId)
    ) {
      return null;
    }
    const canonicalProjectFiles = Array.isArray(buildPayload.projectFiles)
      ? buildPayload.projectFiles
      : [];
    const canonicalBuild = {
      ...buildPayload.build,
      executionPlan: buildPayload.executionPlan || null,
      followUpPrompt: buildPayload.followUpPrompt || null,
      pendingToolApproval: buildPayload.pendingToolApproval || null,
      thumbnailNudge: buildPayload.thumbnailNudge || null,
      runtimeExplorationPlan: buildPayload.runtimeExplorationPlan || null,
      projectManifest: buildPayload.projectManifest || null,
      projectFiles: canonicalProjectFiles,
      projectFilesHash:
        typeof buildPayload.projectFilesHash === 'string'
          ? buildPayload.projectFilesHash
          : null
    };
    applyBuildUpdate(canonicalBuild);
    return canonicalBuild;
  }

  async function handleBuildReloadFromServer() {
    const expectedBuildId = Number(build.id || 0);
    await loadAndApplyCanonicalBuild(expectedBuildId, { fromWriter: true });
  }

  async function loadAndApplyCanonicalBuild(
    expectedBuildId: number,
    options: {
      fromWriter?: boolean;
      collapseKey?: string | null;
      maxRetries?: number;
      totalTimeoutMs?: number;
    }
  ) {
    const buildPayload = await loadBuild(expectedBuildId, options);
    return applyCanonicalBuildPayload(buildPayload, expectedBuildId);
  }

  function reconcileBuildFromWriter(expectedBuildId: number) {
    return loadAndApplyCanonicalBuild(expectedBuildId, {
      fromWriter: true,
      collapseKey: null,
      maxRetries: 0,
      totalTimeoutMs: BRANCH_MAIN_UPDATE_RECOVERY_TIMEOUT_MS
    });
  }
  const {
    availableVersions,
    availableVersionsLoading,
    branchMergeTargetOptions,
    branchNameDraft,
    canMergeCurrentBranch,
    canReplaceCurrentBranchTarget,
    canShowMergeCurrentBranch,
    canShowVersionStartActions,
    contributionActionError,
    contributionActionLoading,
    currentUserContributionBranch,
    deletingBranch,
    deletingBranchLoading,
    forking,
    handleBeforeContributionAction,
    handleBuildContributionMerge,
    canResetCurrentBranchToMain,
    handleCloseDeleteBranch,
    handleCloseReplaceMainConfirm,
    handleCloseResetBranchConfirm,
    handleContributionBranchCreated,
    handleCreateContribution,
    handleDeleteBranch,
    handleEditableProjectFilesStateChange,
    handleFork,
    handleLoadVersion,
    handleMergeBranchTargetChange,
    handleMergeCurrentBranch,
    handleOpenMainProject,
    handleOpenReplaceMainConfirm,
    handleOpenResetBranchConfirm,
    handleReplaceMainWithCurrentBranch,
    handleRequestDeleteBranch,
    handleResetBranchToMain,
    mergeBranchButtonLabel,
    mergeBranchTargetLabel,
    mergeBranchTargetTitle,
    mergeCurrentBranchShiny,
    replaceBranchButtonLabel,
    replaceBranchTargetLabel,
    refreshCurrentBranchMergeabilityForBuild,
    replaceMainConfirmShown,
    resetBranchConfirmShown,
    runtimeAssetTransferProgress,
    setBranchNameDraft,
    showContributionButton,
    showForkButton,
    syncAvailableBranchSummary
  } = useBranches({
    applyBuildUpdate,
    build,
    canEditCurrentBuildProject,
    currentBuildIsContributionFork,
    createBuildContributionFork,
    deleteBuild,
    forkBuild,
    getLatestBuild,
    isOwner,
    loadBuildContribution,
    loadBuildContributionMergeIntoMyBranch,
    loadBuildContributions,
    mergeBuildContribution,
    mergeBuildContributionIntoMyBranch,
    onProjectFilesDraftStateChange: (state) => {
      const draftDirty = Boolean(state.hasUnsavedChanges || state.saving);
      setRewardDraftDirty(draftDirty);
      projectFilesDirtyRef.current = draftDirty;
      onProjectFilesDirtyChangeRef.current?.({
        unsavedEdits: Boolean(state.hasUnsavedChanges),
        saving: Boolean(state.saving)
      });
      handleProjectFilesDraftStateChange(state);
    },
    prepareProjectFilesForContributionAction: (options) =>
      prepareProjectFilesForContributionAction(options),
    replaceBuildContributionIntoMyBranch,
    replaceMainWithBuildContribution,
    reconcileBuildFromWriter,
    resetBuildContributionToMain,
    userId
  });
  const currentViewerIsProjectOwner = currentBuildIsContributionFork
    ? runsRootApp(build, userId)
    : isOwner;
  const projectLumineFixScope = resolveBuildProjectLumineFixScope({
    currentBuildId: build.id,
    contributionRootBuildId: build.contributionRootBuildId,
    isContributionFork: currentBuildIsContributionFork,
    userId,
    isCurrentBuildOwner: isOwner,
    isProjectOwner: currentViewerIsProjectOwner,
    canOpenContributionWorkspace: Boolean(build.canOpenContributionWorkspace)
  });
  const branchMainLumineFix = useBranchMainLumineFix({
    active: projectLumineFixScope.active,
    buildId: projectLumineFixScope.rootBuildId,
    contributionBuildId: projectLumineFixScope.openContributionBuildId,
    onContributionUpdate: currentBuildIsContributionFork
      ? handleBuildCollaborationPatch
      : undefined,
    onApplied: handleBuildContributionMerge
  });
  const {
    buildThumbnailNudgePromptForDisplay,
    captureThumbnailFromPreview,
    descriptionModalShown,
    ensureBuildThumbnailBeforePublish,
    handleCloseDescriptionModal,
    handleCloseThumbnailModal,
    handleOpenDescriptionModal,
    handleOpenThumbnailModal,
    handlePreviewCaptureReadyChange,
    handleSaveMetadata,
    handleSaveThumbnail,
    handleSaveThumbnailAndSendToOwner,
    handleThumbnailNudgeSelect,
    canSendThumbnailToOwner,
    sendingThumbnailToOwner,
    thumbnailSentToOwnerAt,
    maybeAutoCaptureBranchThumbnailAfterProgressSave,
    savingDescription,
    savingThumbnail,
    thumbnailModalShown,
    thumbnailNudgeDismissed,
    thumbnailOptions,
    thumbnailOptionsLoading,
    thumbnailSaveError
  } = useMetadata({
    applyBuildUpdate,
    build,
    canEditCurrentBuildMetadata,
    canEditCurrentBuildThumbnail,
    generateBuildThumbnail,
    getLatestBuild,
    isOwner,
    loadBuildThumbnailOptions,
    previewPanelRef,
    suggestBuildThumbnailToOwner,
    syncAvailableBranchSummary,
    updateBuildMetadata,
    uploadBuildThumbnail
  });
  const { applyGenerateComplete, applyGenerateError, applyGenerateStopped } =
    useRunTerminalActions({
      appendLocalRunEvent,
      applyBuildUpdate,
      applyCopilotRequestLimitsSnapshot,
      beginDedupedProcessingRecovery,
      clearCurrentPageRunActivity,
      dedupedProcessingRecoveryStatus: DEDUPED_PROCESSING_RECOVERY_STATUS,
      enqueueLatestBuildRequest,
      getActiveBuildId: getActiveBuildRunFeedbackBuildId,
      getBuildRunIdentity,
      getCurrentActiveAssistantMessageId,
      getCurrentActiveUserMessageId,
      getCurrentRunMode,
      getCurrentRunRequestId,
      getLatestBuild,
      getLatestBuildRun,
      getLatestChatMessages,
      markActiveBuildRunActivity,
      markCurrentPageRunActivityActive,
      maybeAutoCaptureBranchThumbnailAfterProgressSave,
      maybeStartNextQueuedRequest,
      onCompleteBuildRun,
      onFailBuildRun,
      onStopBuildRun,
      onUpdateBuildRunStatus,
      releaseQueuedRequestsIfStopTargetAlreadySettled,
      releaseQueuedRequestsWaitingForStop,
      removeLocalMessagesByIdentity,
      replaceChatMessages,
      resetDedupedProcessingReconcileState,
      runIdentity,
      runOrchestration,
      runtimeFollowUp,
      scrollChatToBottom,
      setMobilePanelTab,
      syncAvailableBranchSummary,
      syncChatMessagesFromServer,
      upsertLocalBuildChatAssistantMessage
    });
  const {
    ensureProjectFilesPersistedBeforePublish,
    ensureProjectFilesPersistedBeforeLeaving,
    ensureProjectFilesPersistedBeforeRun,
    draftActionPrompt,
    handleApplyRestoredProjectFiles,
    handleProjectFilesDraftStateChange,
    handleReplaceCode,
    handleSaveProjectFiles,
    prepareProjectFilesForContributionAction,
    resolveProjectFilesDraftActionPrompt,
    resetProjectFilesDraftState
  } = useProjectFiles({
    applyBuildUpdate,
    build,
    discardProjectFilesDraft: discardCurrentProjectFileDraft,
    getLatestBuild,
    isOwner,
    maybeAutoCaptureBranchThumbnailAfterProgressSave,
    maybeResumePausedQueueAfterSave,
    onAppendLocalRunEvent: appendLocalRunEvent,
    onRefreshCurrentBranchMergeabilityForBuild:
      refreshCurrentBranchMergeabilityForBuild,
    onSyncAvailableBranchSummary: syncAvailableBranchSummary,
    onAdvanceProjectFilesDraftBase: rebaseCurrentProjectFileDraftBase,
    replaceCopilotPolicy,
    requiresProjectFilesResyncBeforeSave:
      runOrchestration.requiresProjectFilesResyncBeforeSave,
    setRequiresProjectFilesResyncBeforeSave:
      runOrchestration.setRequiresProjectFilesResyncBeforeSave,
    syncChatMessagesFromServer,
    updateBuildProjectFiles
  });
  const {
    handlePublish,
    handleUnpublish,
    publishing,
    rewardApprovalPrompt,
    release
  } = usePublishing({
    appendLocalRunEvent,
    applyBuildUpdate,
    build,
    canEditCurrentBuildMetadata,
    managesRewards: isAppOwner,
    ensureBuildThumbnailBeforePublish,
    ensureProjectFilesPersistedBeforePublish,
    hasUnsavedChanges: rewardDraftDirty,
    getLatestBuild,
    replaceCopilotPolicy,
    unpublishBuild
  });
  const {
    canManageLumineChatVisibility,
    lumineChatVisibilityChoiceRecorded,
    handleDismissLumineChatTeamNotice,
    handleSaveLumineChatVisibility,
    lumineChatTeamNotice,
    lumineChatVisibility,
    lumineChatVisibilityError,
    lumineChatVisibilitySettingsShown,
    savedLumineChatVisibility,
    savingLumineChatVisibility,
    setAcceptedContributorCount
  } = useLumineSettings({
    applyBuildUpdate,
    build,
    currentBuildIsContributionFork,
    getLatestBuild,
    isOwner: isAppOwner,
    loadBuildContributors,
    updateBuildLumineChatVisibility
  });
  const { getCurrentLumineModelSelection, lumineModelSelectionControl } =
    useLumineModelSelection({
      buildId: build.id,
      copilotPolicy,
      getLatestCopilotPolicy,
      isOwner: canEditCurrentBuildProject,
      replaceCopilotPolicy,
      updateBuildLumineModelPreference
    });
  const {
    generationResetError,
    handlePurchaseGenerationReset,
    purchasingGenerationReset
  } = useGenerationReset({
    buildId: build.id,
    isOwner,
    onApplyCopilotRequestLimitsSnapshot: applyCopilotRequestLimitsSnapshot,
    onSetUserState,
    purchaseBuildGenerationReset,
    replaceCopilotPolicy,
    userId
  });
  const {
    confirmModal: runtimeUploadConfirmModal,
    requestConfirm: requestRuntimeUploadConfirm
  } = useConfirmModal();
  const {
    currentBuildRuntimeAssets,
    handleCloseRuntimeUploadsManager,
    handleCreateGeneratedRuntimeAsset,
    handleDeleteRuntimeUploadManagerAsset,
    handleLoadMoreRuntimeUploads,
    handleLoadMoreRuntimeUploadsForBuild,
    handleOpenRuntimeUploadsManager,
    handleRuntimeUploadsSyncFromPreview,
    runtimeUploadGroups,
    runtimeUploadDeletingId,
    runtimeUploadsError,
    runtimeUploadsLoading,
    runtimeUploadsLoadingBuildId,
    runtimeUploadsLoadingMore,
    runtimeUploadsModalShown,
    runtimeUploadsNextCursor
  } = useRuntimeUploads({
    build,
    canEditCurrentBuildProject,
    deleteBuildRuntimeUpload,
    getBuildApiToken,
    getLatestBuild,
    getLatestCopilotPolicy,
    isOwner,
    listBuildRuntimeFiles,
    loadBuildRuntimeUploads,
    requestConfirm: requestRuntimeUploadConfirm,
    replaceCopilotPolicy,
    uploadBuildRuntimeFiles
  });
  const {
    buildChatDraftMessage,
    buildChatDraftApps,
    setBuildChatDraftApps,
    buildChatDraftFeedback,
    setBuildChatDraftFeedback,
    buildChatUploadFileObj,
    buildChatUploadInFlight,
    buildChatUploadModalShown,
    handleOpenBuildChatUpload,
    setBuildChatDraftMessage,
    setBuildChatUploadFileObj,
    setBuildChatUploadModalShown,
    startBuildChatUploadProcessing
  } = useChatUploads({
    onSecretDetected: handleSecretDetected,
    appendLocalBuildChatAssistantMessage,
    build,
    cleanupBuildChatReferenceUploads,
    createBuildChatAssistantNote,
    createBuildChatReferenceNote,
    createBuildChatReferenceDocuments,
    getLatestBuild,
    getLatestChatMessages,
    isOwner,
    isRunActivityInFlight,
    onForceChatAutoScroll: () => {
      shouldAutoScrollRef.current = true;
      scrollChatToBottom('smooth', { force: true });
    },
    replaceChatMessages,
    routeBuildChatUpload,
    saveFileData,
    sendBuildMessageText: sendBuildMessageTextForUploads,
    uploadFile,
    userId
  });

  function handlePreviewAiUsagePolicyUpdate(
    aiUsagePolicy: Record<string, any> | null | undefined
  ) {
    applyCopilotRequestLimitsSnapshot(
      aiUsagePolicy as BuildRequestLimitsSnapshot | null | undefined
    );
  }

  function applyCopilotRequestLimitsSnapshot(
    requestLimits: BuildRequestLimitsSnapshot | null | undefined
  ) {
    if (!requestLimits || typeof requestLimits !== 'object') return;
    const currentPolicy = getLatestCopilotPolicy();
    if (currentPolicy) {
      // Request-limit snapshots are canonical server responses. Merge them
      // into the workspace policy as well as the global battery display so
      // monotonic, build-specific gates cannot fall back to page-load state.
      replaceCopilotPolicy({
        ...currentPolicy,
        requestLimits: {
          ...currentPolicy.requestLimits,
          ...requestLimits
        }
      });
    }
    onUpdateTodayStatsRef.current({
      newStats: {
        aiUsagePolicy: requestLimits
      }
    });
  }

  async function handleRequestProjectLimitIncrease(selection: {
    files: boolean;
    size: boolean;
  }) {
    if (!selection.files && !selection.size) return;
    try {
      const result = await requestBuildProjectLimitIncrease({
        buildId: Number(build.id),
        ...selection
      });
      if (!result?.success || !result?.copilotPolicy) {
        throw new Error(result?.error || 'Could not send this request');
      }
      const currentPolicy = getLatestCopilotPolicy();
      if (!currentPolicy) return;
      if (
        !shouldApplyBuildProjectLimitApproval(
          result.copilotPolicy.projectLimitApproval,
          currentPolicy.projectLimitApproval
        )
      ) {
        return;
      }
      replaceCopilotPolicy(result.copilotPolicy);
    } catch (error) {
      console.error('Failed to request more project room:', error);
      throw error;
    }
  }

  async function handleRequestStorageLimitIncrease(requestedBytes: number) {
    const buildId = build.id;
    const result = await requestBuildStorageLimitIncrease({ buildId, requestedBytes });
    const approval = result?.storageLimitApproval;
    if (!result?.success || !approval) {
      throw new Error(result?.error || 'Could not send this request');
    }
    const currentPolicy = getLatestCopilotPolicy();
    if (!currentPolicy) return;
    if (getLatestBuild()?.id !== buildId) return;
    // The approval is per creator. Headroom includes this app’s Karma allowance.
    const usedBytes = Math.max(
      0,
      Number(approval.runtimeFileStorageBytes) || 0
    );
    const limitBytes = Math.max(
      0,
      Number(approval.maxRuntimeFileStorageBytes) || 0
    );
    const nextPolicy = applyRuntimeUploadUsageToCopilotPolicy(currentPolicy, {
      totalBytes: usedBytes,
      fileCount: Math.max(0, Number(approval.runtimeFileCount) || 0),
      maxRuntimeFileStorageBytes: limitBytes,
      remainingBytes: Math.max(limitBytes - usedBytes, 0)
    });
    if (nextPolicy) {
      replaceCopilotPolicy({ ...nextPolicy, storageLimitApproval: approval });
    }
  }

  const mergedChatMessages = mergeDisplayedChatMessages({
    baseMessages: mergedPersistedAndLiveChatMessages,
    supplementalMessages: runtimeFollowUp.runtimeObservationChatNotes
  });
  const currentBuildRunView = resolveCurrentBuildRunView({
    build,
    currentSharedRunIdentityState,
    dismissedFollowUpPromptKey,
    getCurrentActiveAssistantMessageId,
    getCurrentActiveRunRequestId,
    getCurrentActiveUserMessageId,
    getCurrentRunMode,
    hasCurrentPageRunActivity: runOrchestration.hasCurrentPageRunActivity(),
    sharedBuildRun
  });
  const { runMessages, sendToRun } = useRunMessages({
    buildId: Number(build.id),
    enabled: isOwner,
    getLatestChatMessages,
    replaceChatMessages
  });
  const { startGeneration, startGreetingGeneration } = useRunStartActions({
    onSecretDetected: handleSecretDetected,
    aiFeaturesDisabled: AI_FEATURES_DISABLED,
    appendLocalRunEvent,
    clearLocalFollowUpPrompt,
    ensureProjectFilesPersistedBeforeRun,
    flushBufferedRunStartEvents,
    flushBufferedRunStartEventsToPageFeedback,
    forceChatAutoScroll: () => {
      shouldAutoScrollRef.current = true;
      scrollChatToBottom('smooth', { force: true });
    },
    getLatestBuild,
    getLatestChatMessages,
    // The API policy owns the model default. If no canonical snapshot is
    // available yet, omit the override and let the API resolve its current
    // default instead of sending the client's fallback catalog.
    getLumineModelSelection: () =>
      getLatestCopilotPolicy() ? getCurrentLumineModelSelection() : null,
    isOwner,
    isRunActivityInFlight,
    markActiveBuildRunActivity,
    markCurrentPageRunActivityActive,
    onRegisterBuildRun,
    replaceChatMessages,
    resetDedupedProcessingReconcileState,
    runIdentity,
    runOrchestration,
    runtimeFollowUp,
    setBuildRuntimeExplorationPlanValue,
    setDismissedFollowUpPromptKey
  });
  const {
    handleAcceptFollowUpPrompt,
    handleApproveToolRequest,
    handleAskLumineToResolveMergeConflicts,
    handleAskLumineToUpgradeThreeVendor,
    handleCancelScopedPlan,
    handleContinueScopedPlan,
    handleRoadmapAction,
    handleDeclineToolRequest,
    handleDeleteMessage,
    handleDismissFollowUpPrompt,
    handleFixRuntimeObservationMessage,
    handleSendMessage,
    handleStopGeneration,
    sendBuildMessageText
  } = useChatCommandActions({
    onSecretDetected: handleSecretDetected,
    build,
    buildChatUploadInFlight,
    lumineModelSelectionControl,
    currentBuildIsContributionFork,
    currentBuildRunView,
    deleteBuildChatMessage,
    enqueueLatestBuildRequest,
    getBuildRunIdentity,
    getCurrentPageRunActivityRequestId,
    getLatestBuild,
    isOwner,
    isRunActivityInFlight,
    mergedChatMessages,
    navigate,
    onUpdateBuildRunStatus,
    removeDeletedBuildRunMessage,
    requestStopForRecoveredBuildRun,
    runOrchestration,
    runtimeFollowUp,
    scheduleDedupedProcessingReconcile,
    scrollChatToBottom,
    sendToRun,
    setDismissedFollowUpPromptKey,
    setMobilePanelTab,
    startGeneration,
    syncChatMessagesFromServer,
    userId
  });

  // The CEO role changed. On Main, EditorRoute reloads the workspace of whoever
  // gained or lost it; the owner's page only needs the new name.
  const handleCeoUpdatedRef = useRef<(update: any) => void>(() => {});
  handleCeoUpdatedRef.current = (update: any) => {
    const updatedBuildId = Number(update?.buildId || 0);
    if (!updatedBuildId) return;
    if (
      updatedBuildId !== Number(build.id) &&
      updatedBuildId !== Number(build.contributionRootBuildId || 0)
    ) {
      return;
    }
    if (updatedBuildId === Number(build.id)) {
      if (isAppOwner) void refreshCeo();
      return;
    }
    void handleBuildReloadFromServer();
  };
  useEffect(() => {
    function handleCeoUpdated(update: any) {
      handleCeoUpdatedRef.current(update);
    }
    socket.on('build_ceo_updated', handleCeoUpdated);
    return () => {
      socket.off('build_ceo_updated', handleCeoUpdated);
    };
  }, []);

  const ceoRefreshIdRef = useRef(0);
  async function refreshCeo() {
    const refreshId = ++ceoRefreshIdRef.current;
    const buildId = Number(build.id);
    const shownCeoId = Number(getLatestBuild()?.ceo?.userId || 0);
    let payload: any = null;
    try {
      payload = await loadBuild(buildId, {
        fromWriter: true,
        collapseKey: null
      });
    } catch (error: any) {
      // Offline or busy: nothing is known, so nothing changes.
      if (![403, 404, 409].includes(Number(error?.status))) return;
    }
    if (refreshId !== ceoRefreshIdRef.current) return;
    if (Number(getLatestBuild()?.id || 0) !== buildId) return;
    // Given away, perhaps in another tab: this page isn't the owner's any more.
    if (Number(payload?.build?.userId || 0) !== Number(userId)) {
      onMainRoleChanged();
      return;
    }
    // Saved here since: that is newer, and brings its own update.
    if (Number(getLatestBuild()?.ceo?.userId || 0) !== shownCeoId) return;
    handleBuildCollaborationPatch({ ceo: payload.build.ceo || null });
  }

  const endBuildCeo = useAppContext((v) => v.requestHelpers.endBuildCeo);
  const [stepDownConfirmShown, setStepDownConfirmShown] = useState(false);
  const [stepDownError, setStepDownError] = useState('');
  async function handleStepDownAsCeo() {
    setStepDownError('');
    try {
      await endBuildCeo({ buildId: Number(build.id), userId: Number(userId) });
    } catch (error: any) {
      setStepDownError(
        error?.message || 'Couldn’t step down. Please try again.'
      );
      return;
    }
    setStepDownConfirmShown(false);
    onMainRoleChanged();
  }

  // Server owns Project Channel Lumine execution & terminal settlement; keep
  // Build Studio's preview & file editor synced whenever a new artifact lands.
  const handleProjectChannelArtifactVersionUpdated = useCallback(() => {
    void handleBuildReloadFromServer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id]);

  useEffect(() => {
    if (!branchMainUpdateRootBuildId || !branchMainUpdateContributionBuildId) {
      branchMainUpdateCheckIdRef.current += 1;
      setBranchMainUpdateState((current) =>
        current.checking || current.rootDrifted || current.error
          ? {
              ...current,
              checking: false,
              rootDrifted: false,
              error: ''
            }
          : current
      );
      return;
    }
    const checkId = branchMainUpdateCheckIdRef.current + 1;
    branchMainUpdateCheckIdRef.current = checkId;
    let canceled = false;
    setBranchMainUpdateState((current) => ({
      ...current,
      checking: true,
      error: current.loading ? current.error : ''
    }));
    loadBuildContribution({
      buildId: branchMainUpdateRootBuildId,
      contributionBuildId: branchMainUpdateContributionBuildId
    })
      .then((result: any) => {
        if (canceled || branchMainUpdateCheckIdRef.current !== checkId) {
          return;
        }
        setBranchMainUpdateState((current) => ({
          ...current,
          checking: false,
          rootDrifted: Boolean(result?.rootDrifted),
          error: ''
        }));
      })
      .catch((error: any) => {
        if (canceled || branchMainUpdateCheckIdRef.current !== checkId) {
          return;
        }
        console.error('Failed to check branch main update state:', error);
        setBranchMainUpdateState((current) => ({
          ...current,
          checking: false
        }));
      });
    return () => {
      canceled = true;
    };
    // loadBuildContribution is a stable context request helper.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    branchMainUpdateContributionBuildId,
    branchMainUpdateRootBuildId,
    branchMainLumineFix.wasApplied,
    build.contributionBaseBuildUpdatedAt,
    build.contributionBaseFilesHash,
    build.contributionStatus
  ]);

  useEffect(() => {
    setDismissedFollowUpPromptKey('');
  }, [build.id]);

  useEffect(() => {
    setMobilePanelTabIntent((currentIntent) => ({
      tab: getRouteMobilePanelTab({
        routeOpenPeoplePanel,
        routeSayHiToLumine,
        routeOpenVersionsPanel,
        routeInitialStageTab,
        build: getLatestBuild()
      }),
      version: currentIntent.version + 1
    }));
    // Intentionally keyed on build.id only: route-open communication state is
    // cleared in place (replace-navigation) once the user changes panels, and
    // re-running then would yank them out of the panel they are using.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id]);

  useEffect(() => {
    if (
      !currentBuildRunView.streamingProjectFiles ||
      currentBuildRunView.streamingProjectFiles.length === 0
    ) {
      return;
    }
    const isCompactWorkspace =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(BUILD_WORKSPACE_COMPACT_MEDIA_QUERY).matches;
    if (!isCompactWorkspace) {
      setMobilePanelTabIntent((currentIntent) => ({
        tab: 'preview',
        version: currentIntent.version + 1
      }));
    }
  }, [currentBuildRunView.streamingProjectFiles]);

  useEffect(() => {
    if (!routeState.commentFeedback) return;
    const feedback = isOwner
      ? getBuildCommentFeedbackHandoff({
          value: routeState.commentFeedback,
          userId,
          buildId: build.id,
          rootBuildId: build.contributionRootBuildId
        })
      : null;
    if (feedback) {
      setBuildChatDraftFeedback((current) =>
        addBuildCommentFeedback(current, feedback)
      );
      setMobilePanelTab('lumine');
    }
    // Consume the handoff once. Back must not restore an attachment that the
    // creator already removed or sent.
    const nextState = { ...routeState };
    delete nextState.commentFeedback;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: Object.keys(nextState).length ? nextState : null
      }
    );
    // Navigation and communication actions use the current route/context.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build.id,
    build.contributionRootBuildId,
    userId,
    isOwner,
    routeState.commentFeedback
  ]);

  useEffect(() => {
    didInitialChatScrollRef.current = false;
    didAutoPromptRef.current = false;
    didAutoGreetingRef.current = false;
    shouldAutoScrollRef.current = true;
    runOrchestration.reset();
    resetPageFeedbackEvents();
    runtimeFollowUp.reset();
    runIdentity.resetRunMode();
    sharedRunReconciliation.reset();
    handledSharedTerminalStateKeyRef.current = '';
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id, runOrchestration, sharedRunReconciliation]);

  useSharedTerminalRunReconciliation({
    applyBuildUpdate,
    applyGenerateComplete,
    applyGenerateError,
    applyGenerateStopped,
    currentSharedRunIdentityState,
    getCurrentActiveRunRequestId,
    getLatestBuild,
    handledSharedTerminalStateKeyRef,
    maybeAutoCaptureBranchThumbnailAfterProgressSave,
    bumpRuntimeFollowUpRevision: runtimeFollowUp.bumpRuntimeFollowUpRevision,
    maybeStartNextQueuedRequest,
    releaseQueuedRequestsWaitingForStop,
    setPostCompleteSyncInFlight: runOrchestration.setPostCompleteSyncInFlight,
    setRequiresProjectFilesResyncBeforeSave:
      runOrchestration.setRequiresProjectFilesResyncBeforeSave,
    sharedBuildRun,
    syncChatMessagesFromServer,
    syncAvailableBranchSummary
  });

  useSharedActiveRunReconciliation({
    adoptPersistedBuildRunMessages,
    currentSharedRunIdentityState,
    dedupedProcessingRecoveryStatus: DEDUPED_PROCESSING_RECOVERY_STATUS,
    getCurrentRunRequestId,
    getLatestChatMessages,
    markActiveBuildRunActivity,
    markCurrentPageRunActivityActive,
    maybeAutoScrollDuringStream,
    maybeStartSharedDedupedProcessingRecovery,
    replaceChatMessages,
    resetDedupedProcessingReconcileState,
    runIdentity,
    runOrchestration,
    sharedBuildRun,
    sharedRunReconciliation
  });

  useSharedRunCleanup({
    buildId: build.id,
    chatMessages,
    isPostCompleteSyncInFlight: runOrchestration.isPostCompleteSyncInFlight,
    loadBuild,
    onClearBuildRun,
    runtimeFollowUpRevision: runtimeFollowUp.runtimeFollowUpRevision,
    sharedBuildRun,
    sharedRunReconciliation
  });

  useEffect(() => {
    const normalizedFiles = normalizeProjectFilesForBuild(
      build.projectFiles || [],
      build.code || ''
    );
    resetProjectFilesDraftState(normalizedFiles);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id]);

  function handleOpenDeleteModal() {
    setDeleteModalShown(true);
  }

  function handleCloseDeleteModal() {
    if (deleteInProgress) return;
    setDeleteModalShown(false);
  }

  async function handleConfirmDeleteBuild(confirmTitle: string) {
    if (deleteInProgress) return;
    setDeleteInProgress(true);
    try {
      const result = await deleteBuild({
        buildId: Number(build.id),
        confirmTitle
      });
      if (result?.success) {
        onRemoveBuildStudioMyBuild({
          buildId: Number(build.id),
          userId: Number(userId || 0)
        });
        onRemoveBuildWorkspace({ buildId: Number(build.id) });
        setDeleteModalShown(false);
        navigate('/build');
        return;
      }
    } catch (error) {
      console.error('Failed to delete build:', error);
    } finally {
      setDeleteInProgress(false);
    }
  }

  function handleDismissThreeUpgradeNotice() {
    setThreeUpgradeNoticeDismissed(true);
    try {
      localStorage.setItem(threeUpgradeDismissKey, '1');
    } catch {
      // Storage may be unavailable; the notice stays dismissed for the session.
    }
  }

  function discardCurrentProjectFileDraft() {
    const discardedFiles = previewPanelRef.current?.discardProjectFileDraft();
    if (Array.isArray(discardedFiles)) {
      return discardedFiles;
    }
    const activeBuild = getLatestBuild();
    return normalizeProjectFilesForBuild(
      activeBuild?.projectFiles || [],
      activeBuild?.code || ''
    ).map((file) => ({
      path: file.path,
      content: file.content
    }));
  }

  function rebaseCurrentProjectFileDraftBase(filesHash: string) {
    previewPanelRef.current?.rebaseProjectFileDraftBase(filesHash);
  }

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      resetDedupedProcessingReconcileState();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (didAutoPromptRef.current) return;
    if (AI_FEATURES_DISABLED) return;
    if (!isOwner) return;
    const prompt = initialPrompt.trim();
    if (!prompt) return;
    if (!forceInitialPrompt && getLatestChatMessages().length > 0) return;
    didAutoPromptRef.current = true;
    setMobilePanelTab('lumine');
    void startGeneration(prompt, {
      messageContext: initialPromptContext.trim() || null
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build.id,
    isOwner,
    initialPrompt,
    initialPromptContext,
    forceInitialPrompt
  ]);

  // An idea handed over unsent: the owner sees it in the box and sends it
  // when they choose; it never overwrites something they typed.
  const [entryNotice, setEntryNotice] = useState(initialNotice);
  const didInitialDraftRef = useRef(false);
  useEffect(() => {
    if (didInitialDraftRef.current || !isOwner) return;
    didInitialDraftRef.current = true;
    if (initialDraft.trim() && !buildChatDraftMessage.trim()) {
      if (scanBuildSecret(initialDraft)) handleSecretDetected();
      else setBuildChatDraftMessage(initialDraft.trim());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id, isOwner]);

  useEffect(() => {
    if (didAutoGreetingRef.current) return;
    if (AI_FEATURES_DISABLED) return;
    if (!isOwner) return;
    if (!seedGreeting) return;
    if (initialPrompt.trim()) return;
    if (getLatestChatMessages().length > 0) return;
    didAutoGreetingRef.current = true;
    void startGreetingGeneration();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id, initialPrompt, isOwner, seedGreeting]);

  useEffect(() => {
    if (didInitialChatScrollRef.current) return;
    if (mergedChatMessages.length === 0) return;
    if (!isDesktopWorkspaceLayout && mobilePanelTabIntent.tab !== 'lumine') {
      return;
    }
    if (!chatScrollRef.current && !chatEndRef.current) return;
    didInitialChatScrollRef.current = true;
    shouldAutoScrollRef.current = true;
    scrollChatToBottom('auto', { force: true });
    window.requestAnimationFrame(() => {
      shouldAutoScrollRef.current = true;
      scrollChatToBottom('auto', { force: true });
    });
  }, [
    mergedChatMessages.length,
    build.id,
    isDesktopWorkspaceLayout,
    mobilePanelTabIntent.tab,
    mobilePanelTabIntent.version,
    scrollChatToBottom
  ]);

  function getActiveBuildRunFeedbackBuildId() {
    return Number(getLatestBuild()?.id || build.id);
  }

  function getCurrentSharedRunStateForFeedback() {
    return getBuildRunIdentity(getActiveBuildRunFeedbackBuildId());
  }

  function getLatestChatMessagesForQueue() {
    return getLatestChatMessages();
  }

  function startGenerationForQueue(
    messageText: string,
    options?: {
      planAction?: BuildPlanAction | null;
      promptBinding?: BuildPromptBinding | null;
      messageContext?: string | null;
      existingUserMessageId?: number | null;
    }
  ) {
    return startGeneration(messageText, options);
  }

  function sendBuildMessageTextForUploads(
    messageText: string,
    options?: {
      planAction?: BuildPlanAction | null;
      promptBinding?: BuildPromptBinding | null;
      messageContext?: string | null;
      existingUserMessageId?: number | null;
      ignoreUploadInFlight?: boolean;
    }
  ) {
    return sendBuildMessageText(messageText, options);
  }

  async function handleUpdateCurrentBranchFromMain(options?: {
    stopActiveRun?: boolean;
  }) {
    if (branchMainUpdateState.loading) return;
    // While Lumine works on the branch, only the member's explicit "Stop
    // Lumine and update now" goes ahead (checked before any draft is saved).
    const stopActiveRun = Boolean(options?.stopActiveRun);
    if (isRunActivityInFlight() && !stopActiveRun) return;
    const target = getBranchMainUpdateTarget({
      build: getLatestBuild(),
      userId
    });
    if (!target) return;
    setBranchMainUpdateState((current) => ({
      ...current,
      loading: true,
      error: ''
    }));
    try {
      const preparedFiles = await prepareProjectFilesForContributionAction({
        action: 'update-from-main'
      });
      if (!preparedFiles.ready) return;
      const result = await updateBuildContributionFromMain({
        buildId: target.rootBuildId,
        contributionBuildId: target.contributionBuildId,
        ...(stopActiveRun ? { stopActiveRun: true } : {})
      });
      if (result?.code === 'build_contribution_conflict_markers_remaining') {
        await settleCurrentBranchMainUpdateFailure({
          target,
          error: {
            message:
              'This branch needs a Lumine fix before it can update from Main.'
          }
        });
        return;
      }
      if (!result?.success) {
        setBranchMainUpdateState((current) => ({
          ...current,
          error: result?.error || 'Failed to update from main'
        }));
        return;
      }
      handleBuildContributionMerge({
        build: result.contribution || null,
        projectFiles: Array.isArray(result.projectFiles)
          ? result.projectFiles
          : null,
        filesHash:
          typeof result.filesHash === 'string' ? result.filesHash : null
      });
      const conflictPaths = Array.isArray(result.conflicts)
        ? result.conflicts
            .map((conflict: any) => String(conflict?.path || '').trim())
            .filter(Boolean)
        : [];
      setBranchMainUpdateState((current) => ({
        ...current,
        rootDrifted: false,
        error:
          conflictPaths.length > 0
            ? UPDATE_FROM_MAIN_CONFLICT_MARKERS_MESSAGE
            : ''
      }));
    } catch (error: any) {
      await settleCurrentBranchMainUpdateFailure({ target, error });
    } finally {
      setBranchMainUpdateState((current) => ({
        ...current,
        loading: false
      }));
    }
  }

  async function settleCurrentBranchMainUpdateFailure({
    target,
    error
  }: {
    target: { rootBuildId: number; contributionBuildId: number };
    error: any;
  }) {
    let recovery: {
      confirmed: boolean;
      conflictPaths: string[];
      rootDrifted: boolean | null;
    } | null = null;
    try {
      recovery = await reconcileCurrentBranchMainUpdate(target);
    } catch (recoveryError) {
      console.error(
        'Failed to reconcile update-from-main from canonical state:',
        recoveryError
      );
    }
    setBranchMainUpdateState((current) => ({
      ...current,
      rootDrifted:
        recovery?.rootDrifted == null
          ? current.rootDrifted
          : recovery.rootDrifted,
      error: recovery?.confirmed
        ? recovery.conflictPaths.length > 0
          ? UPDATE_FROM_MAIN_CONFLICT_MARKERS_MESSAGE
          : ''
        : getUpdateFromMainErrorMessage(error)
    }));
  }

  async function reconcileCurrentBranchMainUpdate(target: {
    rootBuildId: number;
    contributionBuildId: number;
  }) {
    const [canonicalBuild, contributionState] = await Promise.all([
      reconcileBuildFromWriter(target.contributionBuildId),
      loadBuildContribution({
        buildId: target.rootBuildId,
        contributionBuildId: target.contributionBuildId,
        collapseKey: null,
        maxRetries: 0,
        totalTimeoutMs: BRANCH_MAIN_UPDATE_RECOVERY_TIMEOUT_MS
      }).catch(() => null)
    ]);
    if (!canonicalBuild) return null;
    const conflictPaths = getContributionConflictMarkerPaths(
      canonicalBuild.projectFiles
    );
    const rootDrifted =
      typeof contributionState?.rootDrifted === 'boolean'
        ? contributionState.rootDrifted
        : null;
    return {
      confirmed: conflictPaths.length > 0 || rootDrifted === false,
      conflictPaths,
      rootDrifted
    };
  }

  function handleStopGenerationForQueue(options?: {
    stopReason?: 'user' | 'replacement';
  }) {
    handleStopGeneration(options);
  }

  function setBuildRuntimeExplorationPlanValue(
    nextRuntimeExplorationPlan: BuildRuntimeExplorationPlan | null
  ) {
    const activeBuild = getLatestBuild();
    if (!activeBuild) return;
    if (
      serializedComparableValue(activeBuild.runtimeExplorationPlan ?? null) ===
      serializedComparableValue(nextRuntimeExplorationPlan)
    ) {
      return;
    }
    applyBuildUpdate({
      ...activeBuild,
      runtimeExplorationPlan: nextRuntimeExplorationPlan
    });
  }

  function clearLocalFollowUpPrompt() {
    const activeBuild = getLatestBuild();
    if (!activeBuild?.followUpPrompt) return;
    applyBuildUpdate({
      ...activeBuild,
      followUpPrompt: null
    });
  }

  const previewProjectFiles = Array.isArray(build.projectFiles)
    ? build.projectFiles
    : EMPTY_BUILD_PROJECT_FILES;
  const secretLocation = useMemo(() => {
    if (!isOwner) return null;
    const warning = build.projectManifest?.secretWarning;
    if (warning?.detected) return warning.files[0] || {};
    // Socket and history updates can supply files without warning metadata.
    const files = normalizeProjectFilesForBuild(
      build.projectFiles || [],
      build.code || ''
    );
    for (const file of files) {
      const hit = scanBuildSecret(file.content || '', file.path);
      if (hit) return 'file' in hit ? { path: hit.file, line: hit.line } : {};
    }
    return null;
  }, [isOwner, build.projectFiles, build.code, build.projectManifest?.secretWarning]);
  const shouldShowVersionStartPanel =
    !canEditCurrentBuildProject && mergedChatMessages.length === 0;
  const buildWorkspaceCommunicationMode =
    normalizeBuildWorkspaceCommunicationMode(
      buildWorkspaceUi?.communicationMode
    );
  const buildWorkspaceScrollTops = buildWorkspaceUi?.scrollTops || {};
  const mainProjectConflictMarkerPaths = useMemo(
    () => getContributionConflictMarkerPaths(build.projectFiles),
    [build.projectFiles]
  );
  // Scans every project file's content, so keep it off the render hot path.
  // Legacy single-file builds keep their app in build.code with no project
  // files, so scan the same normalized set the editor edits and previews.
  const legacyThreeVendorPaths = useMemo(
    () =>
      getLegacyThreeVendorPaths(
        normalizeProjectFilesForBuild(
          build.projectFiles || [],
          build.code || ''
        )
      ),
    [build.projectFiles, build.code]
  );
  const threeUpgradeDismissKey = `build-three-upgrade-dismissed:${build.id}`;
  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(threeUpgradeDismissKey) === '1';
    } catch {
      dismissed = false;
    }
    setThreeUpgradeNoticeDismissed(dismissed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [build.id]);
  const branchMainUpdateNoticeState = resolveBranchMainUpdateNoticeState({
    rootDrifted: branchMainUpdateState.rootDrifted,
    fixChecking: branchMainLumineFix.checking,
    hasLumineFix: Boolean(branchMainLumineFix.fix),
    lumineFixStatus: branchMainLumineFix.fix?.status || '',
    lumineFixBlocksBranchSync: branchMainLumineFix.fix?.blocksBranchSync,
    lumineFixTargetsCurrentBranch: Boolean(
      build.contributionStatus === 'merging' &&
      branchMainLumineFix.fix &&
      branchMainLumineFix.contributionBuildId ===
        branchMainUpdateContributionBuildId
    ),
    lumineFixWasApplied: branchMainLumineFix.wasApplied,
    branchHasConflictMarkers: Boolean(
      branchMainUpdateTarget && mainProjectConflictMarkerPaths.length > 0
    ),
    updateError: branchMainUpdateState.error
  });
  const branchMainLumineFixControl =
    branchMainUpdateNoticeState.showLumineFix && branchMainLumineFix.fix
      ? {
          fix: branchMainLumineFix.fix,
          details: branchMainLumineFix.details,
          selectedModel: branchMainLumineFix.selectedModel,
          loading: branchMainLumineFix.loading,
          error: branchMainLumineFix.error,
          canSponsor: branchMainLumineFix.canSponsor,
          onOpenSponsor: branchMainLumineFix.openSponsor,
          onSelectModel: branchMainLumineFix.setSelectedModel,
          onSponsor: branchMainLumineFix.sponsor
        }
      : null;
  const branchWorkspaceLumineFixControl =
    branchMainUpdateNoticeState.showBranchLumineFix &&
    mainProjectConflictMarkerPaths.length > 0
      ? {
          loading: currentBuildRunView.generating,
          onFix: () => {
            void handleAskLumineToResolveMergeConflicts(
              mainProjectConflictMarkerPaths
            );
          }
        }
      : null;
  const projectLumineFixControl = {
    checking: branchMainLumineFix.checking,
    contributionBuildId: branchMainLumineFix.contributionBuildId,
    fix: branchMainLumineFix.fix,
    details: branchMainLumineFix.details,
    selectedModel: branchMainLumineFix.selectedModel,
    loading: branchMainLumineFix.loading,
    error: branchMainLumineFix.error,
    canSponsor: branchMainLumineFix.canSponsor,
    applyCanonicalUpdate: branchMainLumineFix.applyCanonicalUpdate,
    onOpenSponsor: branchMainLumineFix.openSponsor,
    onSelectModel: branchMainLumineFix.setSelectedModel,
    onSponsor: branchMainLumineFix.sponsor,
    onApply: branchMainLumineFix.apply
  };
  const standaloneProjectLumineFixNoticeControl =
    shouldShowStandaloneBuildProjectLumineFix({
      hasLumineFix: Boolean(branchMainLumineFixControl),
      isCurrentBuildOwner: isOwner,
      isProjectOwner: currentViewerIsProjectOwner
    }) && branchMainLumineFixControl
      ? {
          shown: true,
          canUpdate: false,
          loading: false,
          error: '',
          lumineFixBlocksBranchSync: Boolean(
            branchMainLumineFix.fix?.blocksBranchSync
          ),
          lumineFixTargetsCurrentBranch: false,
          lumineFixControl: branchMainLumineFixControl,
          branchLumineFixControl: null,
          onUpdate: handleUpdateCurrentBranchFromMain
        }
      : null;
  const branchMainUpdateNoticeControl = branchMainUpdateTarget
    ? {
        shown: branchMainUpdateNoticeState.shown,
        canUpdate: branchMainUpdateNoticeState.canUpdate,
        loading: branchMainUpdateState.loading,
        lumineRunActive: currentBuildRunView.generating,
        error: branchMainUpdateNoticeState.error,
        lumineFixBlocksBranchSync:
          branchMainUpdateNoticeState.lumineFixBlocksBranchSync,
        lumineFixTargetsCurrentBranch:
          branchMainUpdateNoticeState.lumineFixTargetsCurrentBranch,
        lumineFixControl: branchMainLumineFixControl,
        branchLumineFixControl: branchWorkspaceLumineFixControl,
        onUpdate: handleUpdateCurrentBranchFromMain,
        onReload: () => reconcileBuildFromWriter(Number(build.id))
      }
    : standaloneProjectLumineFixNoticeControl;
  const versionNavigationPanel = (
    <VersionStartPanel
      rootBuildId={Number(build.contributionRootBuildId || 0)}
      activeBuildId={Number(build.id || 0)}
      activeBuildTitle={build.title}
      currentUserId={userId}
      rootProjectTitle={build.rootBuildTitle || getBuildDisplayTitle(build)}
      versionOwnerUsername={build.username}
      isOwnBranch={Number(build.userId || 0) === Number(userId || 0)}
      isProjectOwner={isOwner && !currentBuildIsContributionFork}
      branchName={branchNameDraft}
      forking={forking}
      canStartVersion={canShowVersionStartActions}
      canFork={showForkButton}
      versions={availableVersions}
      versionsLoading={availableVersionsLoading}
      deletingBranchId={deletingBranch?.id || null}
      pendingCollaborationRequestCount={
        isAppOwner ? build.pendingCollaborationRequestCount : 0
      }
      releaseStatus={build.releaseStatus || null}
      publishing={publishing}
      mainProjectConflictMarkerPaths={mainProjectConflictMarkerPaths}
      status={build.contributionStatus || null}
      onBranchNameChange={setBranchNameDraft}
      onStartVersion={handleCreateContribution}
      onLoadVersion={handleLoadVersion}
      onDeleteBranch={handleRequestDeleteBranch}
      onFork={handleFork}
      onFixMergeConflicts={() => {
        void handleAskLumineToResolveMergeConflicts(
          mainProjectConflictMarkerPaths
        );
      }}
      onOpenTeamPanel={() => handleCommunicationPanelChange('people')}
      onUpdatePublishedApp={handlePublish}
      initialScrollTop={buildWorkspaceScrollTops.versions || 0}
      onScrollTopChange={(scrollTop) =>
        handleBuildWorkspaceCommunicationScrollChange('versions', scrollTop)
      }
    />
  );
  const versionsPanelShown =
    currentBuildIsContributionFork ||
    canShowVersionStartActions ||
    showForkButton ||
    availableVersionsLoading ||
    availableVersions.length > 0;
  const luminePanelOverride = shouldShowVersionStartPanel
    ? versionNavigationPanel
    : null;
  const versionsPanel =
    versionsPanelShown && !luminePanelOverride ? versionNavigationPanel : null;
  const preferredCommunicationMode: ChatPanelCommunicationMode =
    routeOpenPeoplePanel
      ? 'people'
      : routeOpenVersionsPanel
        ? 'versions'
        : buildWorkspaceCommunicationMode;
  const updateNoteChat = useUpdateNoteChat({
    buildId: Number(build.id || 0),
    enabled: Boolean(isOwner && !currentBuildIsContributionFork && build.isPublic),
    messages: mergedChatMessages
  });
  const chatPanelProps: Omit<ChatPanelProps, 'className' | 'workshopScale'> = {
    preferredCommunicationMode,
    onCommunicationModeChange: handleCommunicationPanelChange,
    communicationScrollTops: buildWorkspaceScrollTops,
    onCommunicationScrollChange: handleBuildWorkspaceCommunicationScrollChange,
    showMainProjectNavigation: currentBuildIsContributionFork,
    onOpenMainProject: handleOpenMainProject,
    luminePanelOverride,
    versionsPanel,
    lumineTabLabel: luminePanelOverride ? 'Branches' : 'Lumine',
    lumineTabIcon: luminePanelOverride ? 'code-branch' : 'sparkles',
    lumineChatVisibilityControl: canManageLumineChatVisibility
      ? {
          value: lumineChatVisibility,
          savedValue: savedLumineChatVisibility,
          loading: savingLumineChatVisibility,
          error: lumineChatVisibilityError,
          onSave: handleSaveLumineChatVisibility,
          teamNotice: lumineChatTeamNotice,
          choiceRecorded: lumineChatVisibilityChoiceRecorded,
          onDismissTeamNotice: handleDismissLumineChatTeamNotice
        }
      : null,
    lumineModelSelectionControl: copilotPolicy
      ? lumineModelSelectionControl
      : null,
    mainUpdateNoticeControl: branchMainUpdateNoticeControl,
    branchSendToOwnerBuild: build,
    threeUpgradeNoticeControl:
      canEditCurrentBuildProject &&
      !threeUpgradeNoticeDismissed &&
      legacyThreeVendorPaths.length > 0
        ? {
            shown: true,
            onUpgrade: () =>
              handleAskLumineToUpgradeThreeVendor(legacyThreeVendorPaths),
            onDismiss: handleDismissThreeUpgradeNotice
          }
        : null,
    peoplePanel: (
      <CollaborationPanel
        build={build}
        embedded
        isOwner={isAppOwner}
        onBuildPatch={handleBuildCollaborationPatch}
        onBuildReload={handleBuildReloadFromServer}
        onContributionBranchCreated={handleContributionBranchCreated}
        onCanonicalMerge={handleBuildContributionMerge}
        onVersionProjectFilesUpdate={handleBuildContributionMerge}
        onBeforeContributionAction={handleBeforeContributionAction}
        onAskLumineToResolveConflicts={handleAskLumineToResolveMergeConflicts}
        mainUpdateNoticeControl={branchMainUpdateNoticeControl}
        lumineRunActive={currentBuildRunView.generating}
        projectLumineFixControl={projectLumineFixControl}
        onAcceptedContributorCountChange={setAcceptedContributorCount}
        onOpenCollaborationSettings={handleOpenCollaborationSettingsModal}
        initialScrollTop={buildWorkspaceScrollTops.people || 0}
        onScrollTopChange={(scrollTop) =>
          handleBuildWorkspaceCommunicationScrollChange('people', scrollTop)
        }
        initialSelectedForumThreadId={
          routeForumThreadId || buildWorkspaceUi?.selectedForumThreadId || 0
        }
        onSelectedForumThreadChange={handleBuildWorkspaceForumThreadChange}
        onProjectChannelArtifactVersionUpdated={
          handleProjectChannelArtifactVersionUpdated
        }
        onInspectProjectChannelPreview={() => {
          previewPanelRef.current?.showPreview();
          setMobilePanelTab('preview');
        }}
        onInspectProjectChannelDiff={(_messageId, paths) => {
          previewPanelRef.current?.showChanges(paths[0]);
          setMobilePanelTab('preview');
        }}
        onWatchProjectChannelLumineCode={
          isNarrowLayout && canInspectCurrentBuildProject
            ? handleWatchLumineCodeInStudio
            : undefined
        }
        onProjectChannelLinked={() => {
          setHasLinkedProjectChannel(true);
          setPreferSoloLumineView(false);
        }}
      />
    ),
    unifiedProjectChannelActive:
      !currentBuildIsContributionFork &&
      hasLinkedProjectChannel &&
      !preferSoloLumineView,
    onReturnToTeamChannel:
      !currentBuildIsContributionFork &&
      hasLinkedProjectChannel &&
      preferSoloLumineView
        ? () => setPreferSoloLumineView(false)
        : undefined,
    unifiedProjectChannelPanel: !currentBuildIsContributionFork ? (
      <ProjectChannel
        surface="studio"
        buildId={build.id}
        onUnlinked={() => setHasLinkedProjectChannel(false)}
        studioBridge={{
          activeRunState: currentBuildRunView.generating ? 'running' : 'idle',
          archivedForumThreadCount: Number(
            (build as any)?.archivedForumThreadCount || 0
          ),
          onStateLoaded: (loadedState) => {
            if (loadedState?.link?.channelId && !loadedState.teamChatDefault) {
              setHasLinkedProjectChannel(true);
            }
          },
          onArtifactVersionUpdated: handleProjectChannelArtifactVersionUpdated,
          onInspectPreviewVersion: () => {
            previewPanelRef.current?.showPreview();
            setMobilePanelTab('preview');
          },
          onInspectDiff: (_messageId, paths) => {
            previewPanelRef.current?.showChanges(paths[0]);
            setMobilePanelTab('preview');
          },
          onWatchLumineCode:
            isNarrowLayout && canInspectCurrentBuildProject
              ? handleWatchLumineCodeInStudio
              : undefined,
          onOpenArchivedForum:
            Number((build as any)?.archivedForumThreadCount || 0) > 0
              ? () => setStudioArchivedForumModalOpen(true)
              : undefined,
          studioTopNoticeSlot: (
            <AppPeopleRow
              flush
              build={build}
              onBuildPatch={handleBuildCollaborationPatch}
            />
          ),
          studioTeamMenuItems: [
            {
              key: 'team-invites',
              label: (
                <>
                  <Icon icon="users" />
                  <span>Team &amp; Invites</span>
                </>
              ),
              onClick: () => setStudioTeamModalOpen(true)
            },
            ...(canEditCurrentBuildProject
              ? [
                  {
                    key: 'version-history',
                    label: (
                      <>
                        <Icon icon="clock-rotate-left" />
                        <span>Version history</span>
                      </>
                    ),
                    onClick: () => {
                      setMobilePanelTab('preview');
                      previewPanelRef.current?.openHistory();
                    }
                  }
                ]
              : []),
            {
              key: 'solo-lumine-view',
              label: (
                <>
                  <Icon icon="sparkles" />
                  <span>Solo Lumine History</span>
                </>
              ),
              onClick: () => setPreferSoloLumineView(true)
            }
          ]
        }}
      />
    ) : undefined,
    messages: mergedChatMessages,
    executionPlan: currentBuildRunView.executionPlan,
    scopedPlanQuestion: resolveScopedPlanQuestion(
      currentBuildRunView.executionPlan
    ),
    followUpPrompt: currentBuildRunView.followUpPrompt,
    pendingToolApproval: currentBuildRunView.pendingToolApproval,
    thumbnailNudgePrompt:
      currentBuildRunView.thumbnailNudge &&
      !thumbnailNudgeDismissed &&
      canEditCurrentBuildThumbnail &&
      !String(build.thumbnailUrl || '').trim()
        ? buildThumbnailNudgePromptForDisplay()
        : null,
    runMode: currentBuildRunView.runMode,
    generating: currentBuildRunView.generating,
    generatingStatus: currentBuildRunView.status,
    assistantStatusSteps: currentBuildRunView.assistantStatusSteps,
    runQueue: currentBuildRunView.queue,
    runMessages,
    requestId: currentBuildRunView.requestId,
    agentContext: currentBuildRunView.agentContext,
    lifecycle: currentBuildRunView.lifecycle,
    copilotPolicy,
    aiUsagePolicy: todayAiUsagePolicy,
    pageFeedbackEvents,
    runEvents: currentBuildRunView.runEvents,
    runError: currentBuildRunView.error,
    activeStreamMessageIds: currentBuildRunView.activeStreamMessageIds,
    isOwner: canEditCurrentBuildProject,
    buildId: build.id,
    chatScrollRef,
    chatEndRef,
    onChatScroll: handleChatScroll,
    draftMessage: buildChatDraftMessage,
    draftAppReferences: buildChatDraftApps,
    onDraftAppReferencesChange: setBuildChatDraftApps,
    draftCommentFeedback: buildChatDraftFeedback,
    onDraftCommentFeedbackChange: setBuildChatDraftFeedback,
    secretNoticeShown: secretNoticeBuildId === build.id,
    onDismissSecretNotice: () => setSecretNoticeBuildId(null),
    onSecretDetected: handleSecretDetected,
    onOpenAppSecrets: openAppSecrets,
    onDraftMessageChange: (value) => {
      setSecretNoticeBuildId(null);
      setBuildChatDraftMessage(value);
    },
    entryNotice: isOwner ? entryNotice : '',
    onDismissEntryNotice: () => setEntryNotice(''),
    onSendMessage: handleSendMessage,
    onContinueScopedPlan: handleContinueScopedPlan,
    onCancelScopedPlan: handleCancelScopedPlan,
    onRoadmapAction: handleRoadmapAction,
    onPlayPreview: handlePlayRoadmapPreview,
    roadmapPublishControl:
      canEditCurrentBuildMetadata &&
      (!build.isPublic || build.releaseStatus?.hasUnpublishedChanges)
        ? {
            label: build.isPublic ? 'Update your published game' : 'Publish it',
            busy: publishing,
            onPublish: handlePublish
          }
        : null,
    updateNoteCard:
      updateNoteChat.draft || updateNoteChat.posted ? (
        <UpdateNoteChatCard
          draft={updateNoteChat.draft}
          posting={updateNoteChat.posting}
          error={updateNoteChat.error}
          posted={updateNoteChat.posted}
          onPost={(content) => void updateNoteChat.handlePost(content)}
          onDismiss={() => void updateNoteChat.handleDismiss()}
        />
      ) : null,
    onAcceptFollowUpPrompt: () => handleAcceptFollowUpPrompt(),
    onAcceptFollowUpPromptOnce: () =>
      handleAcceptFollowUpPrompt({ keepSavedModel: true }),
    onDismissFollowUpPrompt: handleDismissFollowUpPrompt,
    onApproveToolRequest: handleApproveToolRequest,
    onDeclineToolRequest: handleDeclineToolRequest,
    onThumbnailNudgeSelect: handleThumbnailNudgeSelect,
    onOpenBuildChatUpload: handleOpenBuildChatUpload,
    uploadInFlight: buildChatUploadInFlight,
    runtimeUploadsModalShown,
    runtimeUploadGroups,
    runtimeUploadsNextCursor,
    runtimeUploadsLoading,
    runtimeUploadsLoadingMore,
    runtimeUploadsLoadingBuildId,
    runtimeUploadsError,
    runtimeUploadDeletingId,
    onOpenRuntimeUploadsManager: handleOpenRuntimeUploadsManager,
    onCloseRuntimeUploadsManager: handleCloseRuntimeUploadsManager,
    onLoadMoreRuntimeUploads: handleLoadMoreRuntimeUploads,
    onLoadMoreRuntimeUploadsForBuild: handleLoadMoreRuntimeUploadsForBuild,
    onDeleteRuntimeUpload: handleDeleteRuntimeUploadManagerAsset,
    onCreateGeneratedRuntimeAsset: handleCreateGeneratedRuntimeAsset,
    twinkleCoins: Number(twinkleCoins) || 0,
    purchasingGenerationReset,
    generationResetError,
    onPurchaseGenerationReset: handlePurchaseGenerationReset,
    onStopGeneration: handleStopGeneration,
    onFixRuntimeObservationMessage: handleFixRuntimeObservationMessage,
    onDeleteMessage: handleDeleteMessage
  };
  const previewPanelProps: Omit<PreviewPanelProps, 'className'> = {
    build,
    code: build.code,
    projectFiles: previewProjectFiles,
    draftSecretNotice: secretLocation ? (
      <DraftSecretNotice {...secretLocation} onOpen={openAppSecrets} />
    ) : null,
    streamingProjectFiles: currentBuildRunView.streamingProjectFiles,
    streamingFocusFilePath: currentBuildRunView.streamingFocusFilePath,
    isOwner: canEditCurrentBuildProject,
    codeWorkspaceAvailable: canInspectCurrentBuildProject,
    lumineRunActive: currentBuildRunView.generating,
    lumineActivity: resolveLumineRunActivity({
      runEvents: currentBuildRunView.runEvents,
      queue: currentBuildRunView.queue,
      assistantStatusSteps: currentBuildRunView.assistantStatusSteps,
      terminalState: currentBuildRunView.terminalState
    }),
    capabilitySnapshot: build.capabilitySnapshot || null,
    maxProjectFileLines: copilotPolicy?.limits?.maxFileLines ?? null,
    runtimeExplorationPlan: currentBuildRunView.runtimeExplorationPlan,
    onReplaceCode: handleReplaceCode,
    onApplyRestoredProjectFiles: handleApplyRestoredProjectFiles,
    onSaveProjectFiles: (files, options) =>
      handleSaveProjectFiles(files, {
        resumePausedQueue: true,
        ...options
      }),
    onEditableProjectFilesStateChange: handleEditableProjectFilesStateChange,
    onRuntimeObservationChange: runtimeFollowUp.handleRuntimeObservationChange,
    onRuntimeUploadsSync: handleRuntimeUploadsSyncFromPreview,
    onAiUsagePolicyUpdate: handlePreviewAiUsagePolicyUpdate,
    onOpenRuntimeUploadsManager: handleOpenRuntimeUploadsManager,
    currentBuildRuntimeAssets,
    onCaptureReadyChange: handlePreviewCaptureReadyChange
  };

  return (
    <div className={pageClass}>
      <Header
        onOpenAppSecrets={openAppSecrets}
        build={build}
        forking={forking}
        canEditMetadata={canEditCurrentBuildMetadata}
        canEditThumbnail={canEditCurrentBuildThumbnail}
        isOwner={isOwner}
        isAppOwner={isAppOwner}
        publishing={publishing}
        savingThumbnail={savingThumbnail}
        showContributionButton={showContributionButton}
        contributionActionError={contributionActionError}
        contributionActionLoading={contributionActionLoading}
        runtimeAssetTransferProgress={runtimeAssetTransferProgress}
        canMergeBranch={canMergeCurrentBranch}
        showMergeBranch={canShowMergeCurrentBranch}
        mergeBranchDisabled={!canMergeCurrentBranch}
        mergeBranchShiny={mergeCurrentBranchShiny}
        mergeBranchButtonLabel={mergeBranchButtonLabel}
        mergeBranchTargetId={Number(currentUserContributionBranch?.id || 0)}
        mergeBranchTargetLabel={mergeBranchTargetLabel}
        mergeBranchTargetOptions={branchMergeTargetOptions}
        mergeBranchTargetTitle={mergeBranchTargetTitle}
        showReplaceBranch={canReplaceCurrentBranchTarget}
        replaceBranchDisabled={!canReplaceCurrentBranchTarget}
        replaceBranchButtonLabel={replaceBranchButtonLabel}
        showResetBranchToMain={canResetCurrentBranchToMain}
        showForkButton={showForkButton}
        onContribute={handleCreateContribution}
        onFork={handleFork}
        onMergeBranch={handleMergeCurrentBranch}
        onReplaceMainBranch={handleOpenReplaceMainConfirm}
        onResetBranchToMain={handleOpenResetBranchConfirm}
        onMergeBranchTargetChange={handleMergeBranchTargetChange}
        onOpenCollaborationSettings={handleOpenCollaborationSettingsModal}
        onOpenDescriptionModal={handleOpenDescriptionModal}
        onOpenThumbnailModal={handleOpenThumbnailModal}
        onSaveRewardCode={ensureProjectFilesPersistedBeforePublish}
        onSaveBeforeLeaving={ensureProjectFilesPersistedBeforeLeaving}
        onRewardProposalAccepted={handleBuildReloadFromServer}
        release={release}
        rewardApprovalPrompt={rewardApprovalPrompt}
        reviewRequestLimits={{
          copilotPolicy,
          onRequestProjectLimitIncrease: handleRequestProjectLimitIncrease,
          onRequestStorageLimitIncrease: handleRequestStorageLimitIncrease
        }}
        hasUnsavedRewardChanges={rewardDraftDirty}
        rewardsBeingPrepared={currentBuildRunView.generating}
        onTogglePublish={handlePublish}
        onUnpublish={handleUnpublish}
        onDelete={
          isAppOwner && !currentBuildIsContributionFork
            ? handleOpenDeleteModal
            : undefined
        }
        onStepDownAsCeo={
          build.viewerIsCeo ? () => setStepDownConfirmShown(true) : undefined
        }
        canLeaveTeam={teamLeave.canLeaveTeam}
        onLeaveTeam={teamLeave.openLeaveConfirm}
      />
      {release.updateDialog ? (
        <UpdateNoteDialog {...release.updateDialog} />
      ) : null}
      {forkHistoryBuildId ? (
        <ForkHistoryModal
          buildId={forkHistoryBuildId}
          isOpen
          onClose={() => setForkHistoryBuildId(0)}
        />
      ) : null}
      {deleteModalShown ? (
        <DeleteModal
          buildTitle={String(build.title || '')}
          loading={deleteInProgress}
          onHide={handleCloseDeleteModal}
          onSubmit={handleConfirmDeleteBuild}
        />
      ) : null}
      {stepDownConfirmShown ? (
        <ConfirmModal
          title="Step down as CEO?"
          description={
            stepDownError ||
            'Only the owner can make you CEO again. You stay on the team.'
          }
          descriptionFontSize="1.6rem"
          confirmButtonColor="danger"
          confirmButtonLabel="Step down"
          onHide={() => {
            setStepDownConfirmShown(false);
            setStepDownError('');
          }}
          onConfirm={handleStepDownAsCeo}
        />
      ) : null}
      {teamLeave.leaveConfirmShown ? (
        <ConfirmModal
          title="Leave team?"
          descriptionFontSize="1.6rem"
          confirmButtonColor="danger"
          confirmButtonLabel="Leave team"
          disabled={teamLeave.leaving}
          onHide={teamLeave.closeLeaveConfirm}
          onConfirm={teamLeave.handleLeaveTeam}
          description={
            <div style={{ textAlign: 'center', lineHeight: 1.5 }}>
              {teamLeave.teamMembership
                ? leaveTeamChatCopy
                : 'Your team branches will transfer to the Build owner, and you’ll lose access to this team’s branches, forum, and activity.'}
              {teamLeave.leaveError ? (
                <div
                  style={{
                    marginTop: '1rem',
                    color: Color.red(),
                    fontSize: '1.3rem'
                  }}
                >
                  {teamLeave.leaveError}
                </div>
              ) : null}
            </div>
          }
        />
      ) : null}
      {savedVersionNotice ? (
        <PreviewSavedVersionPill
          placement="fixed"
          onReload={handleLoadSavedVersion}
        />
      ) : null}
      {savedVersionConfirmShown && savedVersionNotice ? (
        <ConfirmModal
          title="Load the new version?"
          descriptionFontSize="1.6rem"
          confirmButtonLabel="Load new version"
          onHide={() => setSavedVersionConfirmShown(false)}
          onConfirm={handleConfirmLoadSavedVersion}
          description={
            <div style={{ textAlign: 'center', lineHeight: 1.5 }}>
              A newer version was saved. Loading it removes the changes you
              haven&apos;t saved here.
            </div>
          }
        />
      ) : null}
      <Workspace
        secretsSheet={
          openAppSecrets && secretsBuildId === build.id ? (
            <AppSecretsSheet
              key={build.id}
              buildId={build.id}
              onClose={() => setSecretsBuildId(null)}
              onUseAI={() => {
                setSecretsBuildId(null);
                setSecretNoticeBuildId(null);
                setBuildChatDraftMessage(BUILT_IN_AI_PROMPT);
                setMobilePanelTab('lumine');
              }}
            />
          ) : null
        }
        buildChatPanelWidth={buildChatPanelWidth}
        buildWorkshopScale={buildWorkshopScale}
        chatPanelProps={chatPanelProps}
        communicationPanelShown={communicationPanelShown}
        isDesktopWorkspaceLayout={isDesktopWorkspaceLayout}
        initialStageTabIntent={initialStageTabIntent}
        onConsumeInitialStageTabIntent={handleConsumeInitialStageTabIntent}
        mobilePanelTabIntent={mobilePanelTabIntent}
        onMobilePanelTabChange={setMobilePanelTab}
        onWorkspaceResizeKeyDown={handleWorkspaceResizeKeyDown}
        onWorkspaceResizePointerDown={handleWorkspaceResizePointerDown}
        showMainProjectNavigation={currentBuildIsContributionFork}
        onOpenMainProject={handleOpenMainProject}
        previewPanelProps={previewPanelProps}
        previewPanelRef={previewPanelRef}
        workspaceShellRef={workspaceShellRef}
        workspaceShellStyle={workspaceShellStyle}
      />
      {studioTeamModalOpen ? (
        <Modal
          modalKey="BuildStudioTeamSheetModal"
          isOpen
          onClose={() => setStudioTeamModalOpen(false)}
          size="lg"
          title="Team & Collaboration"
          closeOnBackdropClick
          footer={
            <Button
              variant="ghost"
              onClick={() => setStudioTeamModalOpen(false)}
            >
              Done
            </Button>
          }
        >
          <div style={{ maxHeight: '72vh', overflowY: 'auto', width: '100%' }}>
            <CollaborationPanel
              build={build}
              embedded
              hideProjectChannel
              isOwner={isAppOwner}
              onBuildPatch={handleBuildCollaborationPatch}
              onBuildReload={handleBuildReloadFromServer}
              onContributionBranchCreated={handleContributionBranchCreated}
              onCanonicalMerge={handleBuildContributionMerge}
              onVersionProjectFilesUpdate={handleBuildContributionMerge}
              onBeforeContributionAction={handleBeforeContributionAction}
              onAskLumineToResolveConflicts={
                handleAskLumineToResolveMergeConflicts
              }
              mainUpdateNoticeControl={branchMainUpdateNoticeControl}
              lumineRunActive={currentBuildRunView.generating}
              projectLumineFixControl={projectLumineFixControl}
              onAcceptedContributorCountChange={setAcceptedContributorCount}
              onOpenCollaborationSettings={handleOpenCollaborationSettingsModal}
              initialScrollTop={buildWorkspaceScrollTops.people || 0}
              onScrollTopChange={(scrollTop) =>
                handleBuildWorkspaceCommunicationScrollChange(
                  'people',
                  scrollTop
                )
              }
              initialSelectedForumThreadId={
                routeForumThreadId ||
                buildWorkspaceUi?.selectedForumThreadId ||
                0
              }
              onSelectedForumThreadChange={handleBuildWorkspaceForumThreadChange}
            />
          </div>
        </Modal>
      ) : null}
      {studioArchivedForumModalOpen ? (
        <CollaborationPanel
          build={build}
          embedded
          hideProjectChannel
          archivedForumModalOnly
          onCloseArchivedForumModal={() =>
            setStudioArchivedForumModalOpen(false)
          }
          isOwner={isAppOwner}
          onBuildPatch={handleBuildCollaborationPatch}
          onBuildReload={handleBuildReloadFromServer}
          onCanonicalMerge={handleBuildContributionMerge}
          initialSelectedForumThreadId={
            routeForumThreadId || buildWorkspaceUi?.selectedForumThreadId || 0
          }
          onSelectedForumThreadChange={handleBuildWorkspaceForumThreadChange}
        />
      ) : null}
      <Modals
        build={build}
        canEditMetadata={canEditCurrentBuildMetadata}
        canEditThumbnail={canEditCurrentBuildThumbnail}
        buildChatDraftMessage={buildChatDraftMessage}
        buildChatUploadFileObj={buildChatUploadFileObj}
        buildChatUploadModalShown={buildChatUploadModalShown}
        buildDescription={build.description}
        buildTitle={getBuildDisplayTitle(build)}
        canShowLumineChatVisibilitySetting={lumineChatVisibilitySettingsShown}
        collaborationSettingsModalShown={collaborationSettingsModalShown}
        descriptionModalShown={descriptionModalShown}
        isOwner={isOwner}
        isAppOwner={isAppOwner}
        savingDescription={savingDescription}
        savingThumbnail={savingThumbnail}
        thumbnailInitialImageUrl={
          build.thumbnailUrl || getLatestBuild()?.thumbnailUrl || null
        }
        thumbnailModalShown={thumbnailModalShown}
        thumbnailOptions={thumbnailOptions}
        thumbnailOptionsLoading={thumbnailOptionsLoading}
        thumbnailSaveError={thumbnailSaveError}
        onCaptureThumbnailFromPreview={captureThumbnailFromPreview}
        onCompleteBuildChatUpload={() => {
          setBuildChatUploadFileObj(null);
        }}
        onCustomUploadSubmit={({ files, caption }) =>
          startBuildChatUploadProcessing(files, {
            messageText: caption,
            historyUserNoteText: caption,
            consumeComposerDraft: true
          })
        }
        onHideBuildChatUploadFileModal={() => setBuildChatUploadFileObj(null)}
        onHideBuildChatUploadModal={() => setBuildChatUploadModalShown(false)}
        onHideCollaborationSettingsModal={handleCloseCollaborationSettingsModal}
        onHideDescriptionModal={handleCloseDescriptionModal}
        onHideThumbnailModal={handleCloseThumbnailModal}
        onBuildCollaborationPatch={handleBuildCollaborationPatch}
        onSaveThumbnail={handleSaveThumbnail}
        onSaveThumbnailAndSendToOwner={handleSaveThumbnailAndSendToOwner}
        canSendThumbnailToOwner={canSendThumbnailToOwner}
        sendingThumbnailToOwner={sendingThumbnailToOwner}
        thumbnailSentToOwnerAt={thumbnailSentToOwnerAt}
        thumbnailOwnerUsername={build.rootBuildUsername}
        onSelectBuildChatUploadFile={(file) => {
          setBuildChatUploadModalShown(false);
          setBuildChatUploadFileObj(file);
        }}
        onSelectBuildChatUploadFiles={(files) => {
          setBuildChatUploadModalShown(false);
          setBuildChatUploadFileObj(files);
        }}
        onSubmitBuildMetadata={handleSaveMetadata}
      />
      <BranchActionModals
        activeBuildTitle={build.title}
        deletingBranch={deletingBranch}
        deletingBranchLoading={deletingBranchLoading}
        replaceMainConfirmShown={replaceMainConfirmShown}
        replaceBranchButtonLabel={replaceBranchButtonLabel}
        replaceBranchTargetLabel={replaceBranchTargetLabel}
        resetBranchConfirmShown={resetBranchConfirmShown}
        resetStopsLumineRun={currentBuildRunView.generating}
        onCloseDeleteBranch={handleCloseDeleteBranch}
        onCloseReplaceMainConfirm={handleCloseReplaceMainConfirm}
        onCloseResetBranchConfirm={handleCloseResetBranchConfirm}
        onDeleteBranch={handleDeleteBranch}
        onReplaceMainWithCurrentBranch={handleReplaceMainWithCurrentBranch}
        onResetBranchToMain={handleResetBranchToMain}
      />
      <ProjectFileDraftActionModal
        prompt={draftActionPrompt}
        onChoose={resolveProjectFilesDraftActionPrompt}
      />
      {runtimeUploadConfirmModal}
    </div>
  );

  function handleWatchLumineCodeInStudio() {
    previewPanelRef.current?.showCode();
    setMobilePanelTab('preview');
  }

  function handleConsumeInitialStageTabIntent(
    consumedKey: string,
    options?: { applied: boolean }
  ) {
    if (consumedInitialStageTabKeyRef.current === consumedKey) return;
    consumedInitialStageTabKeyRef.current = consumedKey;
    if (
      options?.applied &&
      shouldCloseMobileSheetForInitialStageTab(routeInitialStageTab)
    ) {
      setMobilePanelTab('preview');
      if (routeState.initialStageTab === 'history' && canEditCurrentBuildProject) {
        previewPanelRef.current?.openHistory();
      }
    }
    if (routeState.initialStageTab === undefined) return;
    navigate(
      {
        pathname: location.pathname,
        search: location.search,
        hash: location.hash
      },
      {
        replace: true,
        state: stripInitialStageTabFromRouteState(routeState)
      }
    );
  }

  // "Play it now" on a finished roadmap milestone: show the live preview
  // (the Preview tab on phones) and focus it so keys go to the game.
  function handlePlayRoadmapPreview() {
    if (!isDesktopWorkspaceLayout) {
      setMobilePanelTab('preview');
    }
    window.requestAnimationFrame(() => {
      previewPanelRef.current?.showPreview();
    });
  }

  function setMobilePanelTab(tab: MobilePanelTab) {
    if (mobilePanelTabIsCommunication(tab)) {
      handleCommunicationPanelChange(tab);
    } else {
      setMobilePanelTabIntent((currentIntent) => ({
        tab,
        version: currentIntent.version + 1
      }));
    }
    if (tab === 'lumine' && !isDesktopWorkspaceLayout) {
      shouldAutoScrollRef.current = true;
      scrollChatToBottom('auto', { force: true });
      window.requestAnimationFrame(() => {
        shouldAutoScrollRef.current = true;
        scrollChatToBottom('auto', { force: true });
      });
    }
  }

  function handleSecretDetected() {
    setBuildChatDraftMessage('');
    setSecretNoticeBuildId(build.id);
    setMobilePanelTab('lumine');
  }

  function handleCommunicationPanelChange(mode: ChatPanelCommunicationMode) {
    handleBuildWorkspaceCommunicationModeChange(mode);
    setMobilePanelTabIntent((currentIntent) => ({
      tab: mode,
      version: currentIntent.version + 1
    }));
  }
}

function getDefaultMobilePanelTab(build: {
  projectFiles?: Array<{ path: string; content?: string }> | null;
  code?: string | null;
}): MobilePanelTab {
  const hasPreviewContent = Boolean(
    resolveIndexHtmlFromProjectFiles(
      Array.isArray(build?.projectFiles) ? build.projectFiles : [],
      build?.code || ''
    ).trim()
  );
  return hasPreviewContent ? 'preview' : 'lumine';
}

function getRouteMobilePanelTab({
  routeOpenPeoplePanel,
  routeOpenVersionsPanel,
  routeSayHiToLumine = false,
  routeInitialStageTab = null,
  build
}: {
  routeOpenPeoplePanel: boolean;
  routeOpenVersionsPanel: boolean;
  routeSayHiToLumine?: boolean;
  routeInitialStageTab?: WorkspaceViewMode | null;
  build: {
    projectFiles?: Array<{ path: string; content?: string }> | null;
    code?: string | null;
  };
}): MobilePanelTab {
  if (routeSayHiToLumine) return 'lumine';
  if (routeOpenPeoplePanel) return 'people';
  if (routeOpenVersionsPanel) return 'versions';
  if (shouldCloseMobileSheetForInitialStageTab(routeInitialStageTab)) {
    return 'preview';
  }
  return getDefaultMobilePanelTab(build);
}

function mobilePanelTabIsCommunication(
  tab: MobilePanelTab
): tab is ChatPanelCommunicationMode {
  return tab === 'lumine' || tab === 'versions' || tab === 'people';
}

function getBranchMainUpdateTarget({
  build,
  userId
}: {
  build: Build;
  userId?: number | null;
}) {
  if (!isBuildContributionFork(build)) return null;
  const normalizedUserId = Number(userId || 0);
  const contributorUserId =
    Number(build.contributionContributorId || build.userId || 0) || 0;
  if (!normalizedUserId || contributorUserId !== normalizedUserId) {
    return null;
  }
  const status = String(build.contributionStatus || '').trim();
  if (status !== 'draft' && status !== 'merging' && status !== 'merged') {
    return null;
  }
  const rootBuildId = Number(build.contributionRootBuildId || 0);
  const contributionBuildId = Number(build.id || 0);
  if (!rootBuildId || !contributionBuildId) return null;
  return {
    rootBuildId,
    contributionBuildId
  };
}

function getUpdateFromMainErrorMessage(error: any) {
  if (error?.isTransportError) {
    return BRANCH_MAIN_UPDATE_UNCONFIRMED_MESSAGE;
  }
  return (
    error?.response?.data?.error ||
    error?.message ||
    'Failed to update from main'
  );
}
