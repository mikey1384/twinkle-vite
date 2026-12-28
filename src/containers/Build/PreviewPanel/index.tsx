import { LandOfferEditor } from '~/components/LandTrade';
import WorldInbox from '~/components/WorldInbox';
import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext, useKeyContext, useViewContext } from '~/contexts';
import { socialWalkupStore } from '~/helpers/socialWalkups';
import useBuildAudioMuted from '~/helpers/useBuildAudioMuted';
import { css } from '@emotion/css';
import useConfirmModal from '~/components/Modals/hooks/useConfirmModal';
import type { BuildCapabilitySnapshot } from '../types/capabilityTypes';
import type {
  BuildRuntimeExplorationPlan,
  BuildRuntimeObservationState
} from '../types/runtimeObservationTypes';
import GuestRestrictionBanner from './GuestRestrictionBanner';
import {
  buildEditableProjectFiles,
  buildProjectExplorerEntries,
  getPreferredIndexPath,
  normalizeProjectFilePath,
  serializeEditableProjectFiles
} from './helpers/projectFiles';
import CodeWorkspacePane from './CodeWorkspacePane';
import {
  LiveCodeEditor,
  SourceDiffView
} from '~/components/ArtifactWorkspace';
import { useFrameManager } from './hooks/useFrameManager';
import {
  buildEmptyRuntimeObservationState,
  ensureBuildApiToken,
  normalizeRuntimeExplorationPlan,
  useHostBridge
} from './hooks/useHostBridge';
import {
  buildPreviewBaseSrc,
  hasPersistedBuildPreviewContent,
  useRuntimePreviewSrc,
  useWorkspacePreviewSrc
} from './hooks/useSource';
import { getBuildPreviewMessageTargetOrigin } from '~/helpers/buildPreviewOriginHelpers';
import { type BuildAgentAssetCreateOptions } from '~/containers/Build/helpers/agentWorkspaceAssets';
import type {
  EditableProjectFile,
  PreviewBootStatus,
  PreviewPanelHandle,
  PreviewFrameRetiredHandler,
  PreviewPanelProps
} from './types';
import type { BuildLiveSafetyStopRequest, LandTradeRequest, WorldInboxRequest } from './types/previewHostBridgeTypes';
import VersionHistoryModal from './VersionHistoryModal';
import useHostConfirmations from './hooks/useHostConfirmations';
import WorldTradeModalHost, {
  type WorldTradeModalRequest,
  type WorldTradeModalResult
} from './WorldTradeModalHost';
import { isOfficialTwinkleWorldBuild } from '~/helpers/sitePresenceFeed';
import { ADMIN_USER_ID } from '~/constants/defaultValues';
import {
  EMPTY_PREVIEW_RUNTIME_UPLOAD_ASSETS,
  PREVIEW_HIDDEN_SUSPEND_DELAY_MS,
  createPreviewRevision,
  getRuntimeIssueStackPreview,
  resolveRuntimeIssueProjectFilePath,
  type PreviewLifecycleState
} from './helpers/previewHelpers';
import { createIframeFocusController } from '~/helpers/iframeFocus';
import { modalStack } from '~/helpers/modalStack';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';
import {
  socialLaunchFocusKey,
  startRuntimeFrameFocusHandoff
} from './helpers/runtimeFrameFocus';
import {
  type BuildViewerAgeTier,
  resolveViewerAgeTier
} from './helpers/previewBridgeAuth';
import PreviewStage, { BuildLiveHostSafetyControls } from './PreviewStage';
import BuildInstanceOverlay from './BuildInstanceOverlay';
import useBuildInstanceOverlay from './hooks/useBuildInstanceOverlay';
import ProjectFileInputs from './ProjectFileInputs';
import AgentManualPaneLoader from './AgentManualPaneLoader';
import { createPortal } from 'react-dom';
import WorkspaceToolbar from './WorkspaceToolbar';
import {
  AppHelperBadge,
  AppHelperModal,
  AppHelperToolbarButton
} from './AppHelperControl';
import useAppHelperPairing from './hooks/useAppHelperPairing';
import type {
  AppHelperBridge,
  AppHelperEvents,
  AppHelperRelayState
} from './types/appHelperTypes';
import {
  workspaceViewOptions,
  type WorkspaceViewMode
} from './constants/workspaceView';
import useAppRequests from './hooks/useAppRequests';
import useAppFrameKeyboard from './hooks/useAppFrameKeyboard';
import useProjectFileActions from './hooks/useProjectFileActions';
import useProjectFileUploads from './hooks/useProjectFileUploads';
import useProjectAssets from './hooks/useProjectAssets';
import useVersionHistory from './hooks/useVersionHistory';
import { BUILD_WORKSPACE_COMPACT_MEDIA_QUERY } from '../Editor/constants';
import { getAppInfoRelease } from '~/helpers/buildAppInfo';
import { isLandVisitTarget } from '~/helpers/landLinks';
import { getBuildPreviewCodeSignature } from '../helpers/previewVersion';
import useLumineWorkSignals from './LumineAtWork/useLumineWorkSignals';
import {
  describeLumineWork,
  LUMINE_KEEPS_WORKING_NOTE,
  resolveLumineWorkMode
} from './LumineAtWork/activity';
const GUEST_RESTRICTION_BANNER_TEXT =
  'Some features were restricted because this app uses user-only data. Sign in to access those parts.';

const panelClass = css`
  flex: 1 1 0;
  height: 100%;
  width: 100%;
  min-height: 0;
  min-width: 0;
  display: grid;
  grid-template-rows: auto 1fr;
  background: #fff;
  gap: 0;
  overflow: hidden;
`;

const runtimePanelClass = css`
  flex: 1 1 0;
  height: 100%;
  width: 100%;
  min-height: 0;
  min-width: 0;
  display: grid;
  grid-template-rows: 1fr;
  background: #fff;
  overflow: hidden;
`;

const instanceChildPanelClass = css`
  flex: 1 1 auto;
  width: 100%;
  height: 100%;
`;

const PreviewPanel = React.forwardRef<PreviewPanelHandle, PreviewPanelProps>(
  function PreviewPanelInner(
    {
      className,
      build,
      code,
      projectFiles,
      draftSecretNotice,
      streamingProjectFiles = null,
      streamingFocusFilePath = null,
      isOwner,
      codeWorkspaceAvailable = isOwner,
      lumineRunActive = false,
      lumineActivity = null,
      onReplaceCode,
      onApplyRestoredProjectFiles,
      onSaveProjectFiles,
      runtimeOnly = false,
      appLifecycleSource = null,
      captureScratch = null,
      requireSignedPreviewAccess = false,
      runtimeHostVisible = true,
      preventFrameSuspend = false,
      audioMuted = false,
      capabilitySnapshot = null,
      appMcpSessionId = null,
      appHelperEnabled = false,
      appHelperToolbarSlot = null,
      appHelperCompact = false,
      appHelperHideIdleButton = false,
      maxProjectFileLines = null,
      onEditableProjectFilesStateChange,
      runtimeExplorationPlan = null,
      onRuntimeObservationChange,
      onRuntimeUploadsSync,
      onAiUsagePolicyUpdate,
      onOpenRuntimeUploadsManager,
      currentBuildRuntimeAssets = EMPTY_PREVIEW_RUNTIME_UPLOAD_ASSETS,
      previewSrcOverride = null,
      mountContext = null,
      launchTarget = null,
      viewerOverride = null,
      rewardProposalReviewId = null,
      rewardReviewPreview = null,
      onCaptureReadyChange,
      isInstance = false,
      instanceEntryParams = null,
      onExitInstance,
      onEscapeInstance,
      onInstanceFrameReady,
      onPreviewBootStatusChange,
      hideToolbar = false,
      controlledViewMode,
      onViewModeChange
    }: PreviewPanelProps,
    ref
  ) {
    const navigate = useNavigate();
    const pageVisible = useViewContext((v) => v.state.pageVisible);
    // useNavigate changes identity with declarative-router locations. Keep it
    // behind a stable ref so ordinary SPA navigation does not tear down the
    // host bridge's live world/chat subscriptions and runtime sessions.
    const navigateHostContentRef = useRef<(url: string) => void>(
      () => undefined
    );
    navigateHostContentRef.current = (url: string) => {
      try {
        document.exitPointerLock?.();
      } catch {
        // Ignore environments without pointer lock
      }
      const destination = new URL(url);
      navigate(
        `${destination.pathname}${destination.search}${destination.hash}`
      );
    };
    const [internalViewMode, setInternalViewMode] =
      useState<WorkspaceViewMode>('preview');
    const viewMode = controlledViewMode ?? internalViewMode;
    const viewModeRef = useRef<WorkspaceViewMode>(viewMode);
    viewModeRef.current = viewMode;
    const onViewModeChangeRef = useRef(onViewModeChange || null);
    onViewModeChangeRef.current = onViewModeChange || null;
    const setViewMode = useCallback(
      (
        next:
          | WorkspaceViewMode
          | ((prev: WorkspaceViewMode) => WorkspaceViewMode)
      ) => {
        const resolved =
          typeof next === 'function' ? next(viewModeRef.current) : next;
        if (controlledViewMode === undefined) {
          setInternalViewMode(resolved);
        }
        onViewModeChangeRef.current?.(resolved);
      },
      [controlledViewMode]
    );
    const previewRootRef = useRef<HTMLDivElement | null>(null);
    const instancePanelRef = useRef<PreviewPanelHandle | null>(null);
    const onRuntimeObservationChangeRef = useRef(
      onRuntimeObservationChange || null
    );
    const onRuntimeUploadsSyncRef = useRef(onRuntimeUploadsSync || null);
    const onAiUsagePolicyUpdateRef = useRef(onAiUsagePolicyUpdate || null);
    const onEditableProjectFilesStateChangeRef = useRef(
      onEditableProjectFilesStateChange || null
    );
    const availableWorkspaceViewOptions = useMemo(
      () =>
        workspaceViewOptions.filter((option) => {
          if (
            (option.value === 'code' || option.value === 'changes') &&
            !codeWorkspaceAvailable
          ) {
            return false;
          }
          return true;
        }),
      [codeWorkspaceAvailable]
    );
    const [editableProjectFiles, setEditableProjectFiles] = useState<
      EditableProjectFile[]
    >(() => buildEditableProjectFiles({ code, projectFiles }));
    const [
      hasLocalEditableProjectFileChanges,
      setHasLocalEditableProjectFileChanges
    ] = useState(false);
    const [activeFilePath, setActiveFilePath] = useState('/index.html');
    const [newFilePath, setNewFilePath] = useState('');
    const [renamePathInput, setRenamePathInput] = useState('/index.html');
    const [selectedFolderPath, setSelectedFolderPath] = useState<string | null>(
      null
    );
    const [folderMoveTargetPath, setFolderMoveTargetPath] = useState('');
    const [collapsedFolders, setCollapsedFolders] = useState<
      Record<string, boolean>
    >({});
    const [savingProjectFiles, setSavingProjectFiles] = useState(false);
    const [downloadingProjectArchive, setDownloadingProjectArchive] =
      useState(false);
    const [projectFileError, setProjectFileError] = useState('');
    const [projectFileSaveError, setProjectFileSaveError] = useState('');
    const [guestRestrictionBannerVisible, setGuestRestrictionBannerVisible] =
      useState(false);

    useEffect(() => {
      const viewModeAvailable = availableWorkspaceViewOptions.some(
        (option) => option.value === viewMode
      );
      if (!viewModeAvailable) {
        setViewMode('preview');
      }
    }, [availableWorkspaceViewOptions, setViewMode, viewMode]);
    const [runtimeObservationState, setRuntimeObservationState] =
      useState<BuildRuntimeObservationState>(() =>
        buildEmptyRuntimeObservationState({
          buildId: build.id,
          codeSignature: null
        })
      );
    const [previewLifecycleState, setPreviewLifecycleState] =
      useState<PreviewLifecycleState>(() =>
        runtimeHostVisible === false ? 'suspended' : 'active'
      );
    const buildRef = useRef(build);
    const projectFileInputRef = useRef<HTMLInputElement | null>(null);
    const projectFolderInputRef = useRef<HTMLInputElement | null>(null);
    const projectAssetInputRef = useRef<HTMLInputElement | null>(null);
    const editableProjectFilesRef = useRef<EditableProjectFile[]>(
      buildEditableProjectFiles({ code, projectFiles })
    );
    // Save base bound to the current draft buffer: the server-issued files
    // hash captured whenever the buffer is (re)seeded from persisted files.
    // While the user diverges from that snapshot this stays put, so saves keep
    // proving the base their edits actually derive from.
    const draftBaseFilesHashRef = useRef<string | null>(
      typeof build?.projectFilesHash === 'string'
        ? build.projectFilesHash
        : null
    );
    const savingProjectFilesRef = useRef(false);
    const downloadingProjectArchiveRef = useRef(false);
    const wasShowingStreamingCodeRef = useRef(false);
    const streamingAutoFollowEnabledRef = useRef(false);
    const autoReturnToPreviewPendingRef = useRef(false);
    const lastStreamingFocusFilePathRef = useRef<string | null>(null);
    const runtimeObservationStateRef = useRef<BuildRuntimeObservationState>(
      buildEmptyRuntimeObservationState({
        buildId: build.id,
        codeSignature: null
      })
    );
    const isOwnerRef = useRef(isOwner);
    const userIdRef = useRef<number | null>(null);
    const usernameRef = useRef<string | null>(null);
    const profilePicUrlRef = useRef<string | null>(null);
    const ageTierRef = useRef<BuildViewerAgeTier>('kid');
    const guestSessionIdRef = useRef<string | null>(null);

    const persistedProjectFiles = useMemo(
      () => buildEditableProjectFiles({ code, projectFiles }),
      [code, projectFiles]
    );
    const streamedProjectFiles = useMemo(
      () =>
        Array.isArray(streamingProjectFiles) && streamingProjectFiles.length > 0
          ? buildEditableProjectFiles({
              code,
              projectFiles: streamingProjectFiles
            })
          : null,
      [code, streamingProjectFiles]
    );
    const persistedProjectFilesSignature = useMemo(
      () => serializeEditableProjectFiles(persistedProjectFiles),
      [persistedProjectFiles]
    );
    const previewProjectFilesRevision = useMemo(
      () => createPreviewRevision(persistedProjectFilesSignature),
      [persistedProjectFilesSignature]
    );
    const editableProjectFilesSignature = useMemo(
      () => serializeEditableProjectFiles(editableProjectFiles),
      [editableProjectFiles]
    );
    const hasUnsavedProjectFileChanges =
      hasLocalEditableProjectFileChanges &&
      editableProjectFilesSignature !== persistedProjectFilesSignature;
    const deferredEditableProjectFiles = useDeferredValue(editableProjectFiles);
    const previewProjectFiles = hasUnsavedProjectFileChanges
      ? deferredEditableProjectFiles
      : persistedProjectFiles;
    const isShowingStreamingCode =
      Boolean(streamedProjectFiles && streamedProjectFiles.length > 0) &&
      !hasUnsavedProjectFileChanges;
    const displayedProjectFiles = isShowingStreamingCode
      ? streamedProjectFiles || persistedProjectFiles
      : hasUnsavedProjectFileChanges
        ? editableProjectFiles
        : persistedProjectFiles;
    const projectFilesForParent = useMemo(
      () =>
        (hasUnsavedProjectFileChanges
          ? editableProjectFiles
          : persistedProjectFiles
        ).map((file) => ({
          path: file.path,
          content: file.content
        })),
      [
        editableProjectFiles,
        hasUnsavedProjectFileChanges,
        persistedProjectFiles
      ]
    );
    const activeFile = useMemo(
      () =>
        displayedProjectFiles.find((file) => file.path === activeFilePath) ||
        displayedProjectFiles[0] ||
        null,
      [displayedProjectFiles, activeFilePath]
    );
    const latestRuntimeObservationIssue = useMemo(
      () =>
        runtimeObservationState.issues[
          runtimeObservationState.issues.length - 1
        ] || null,
      [runtimeObservationState.issues]
    );
    const latestRuntimeObservationProjectFilePath = useMemo(
      () =>
        resolveRuntimeIssueProjectFilePath({
          issue: latestRuntimeObservationIssue,
          files: displayedProjectFiles
        }),
      [displayedProjectFiles, latestRuntimeObservationIssue]
    );
    const latestRuntimeObservationStackPreview = useMemo(
      () =>
        latestRuntimeObservationIssue
          ? getRuntimeIssueStackPreview(latestRuntimeObservationIssue)
          : '',
      [latestRuntimeObservationIssue]
    );

    function openRuntimeIssueProjectFile(path: string) {
      if (!codeWorkspaceAvailable) return;
      setViewMode('code');
      setActiveFilePath(path);
      setSelectedFolderPath(null);
      setRenamePathInput(path);
      setProjectFileError('');
      setProjectFileSaveError('');
    }

    function openProjectFileUploadPicker() {
      if (
        !isOwner ||
        !codeWorkspaceAvailable ||
        areProjectFileMutationsLocked()
      ) {
        return;
      }
      if (viewMode !== 'code') {
        setViewMode('code');
      }
      projectFileInputRef.current?.click();
    }

    function openProjectFolderImportPicker() {
      if (
        !isOwner ||
        !codeWorkspaceAvailable ||
        areProjectFileMutationsLocked()
      ) {
        return;
      }
      if (viewMode !== 'code') {
        setViewMode('code');
      }
      projectFolderInputRef.current?.click();
    }

    function openProjectAssetUploadPicker() {
      if (
        !isOwner ||
        !codeWorkspaceAvailable ||
        areProjectFileMutationsLocked()
      ) {
        return;
      }
      if (viewMode !== 'code') {
        setViewMode('code');
      }
      projectAssetInputRef.current?.click();
    }

    async function captureThumbnail() {
      const previewPath = await resolveFreshCapturePreviewPath();
      if (!previewPath) {
        throw new Error('Preview is unavailable right now');
      }
      const result = await captureBuildThumbnailPreview({
        buildId: build.id,
        previewPath
      });
      const imageUrl = String(result?.imageUrl || '').trim();
      if (imageUrl) {
        return imageUrl;
      }
      throw new Error(
        String(result?.error || 'Failed to capture preview thumbnail')
      );
    }

    async function resolveFreshCapturePreviewPath() {
      const preferredOverride = String(
        normalizedPreviewSrcOverride || ''
      ).trim();
      if (preferredOverride) {
        return await withFreshPreviewAccessToken(preferredOverride);
      }

      const basePreviewSrc = buildPreviewBaseSrc(build);
      if (!previewAuth.userIdRef.current) {
        return basePreviewSrc;
      }

      const token = await ensureBuildApiToken(['preview:read'], previewAuth);
      const separator = basePreviewSrc.includes('?') ? '&' : '?';
      return `${basePreviewSrc}${separator}buildApiToken=${encodeURIComponent(token)}`;
    }

    async function withFreshPreviewAccessToken(rawPreviewPath: string) {
      try {
        const parsedUrl = new URL(rawPreviewPath, window.location.href);
        if (
          !parsedUrl.pathname.startsWith('/build/preview/') ||
          !previewAuth.userIdRef.current
        ) {
          return parsedUrl.toString();
        }
        const token = await ensureBuildApiToken(['preview:read'], previewAuth);
        parsedUrl.searchParams.set('buildApiToken', token);
        return parsedUrl.toString();
      } catch {
        return rawPreviewPath;
      }
    }

    function discardProjectFileDraft() {
      const nextFiles = persistedProjectFiles.map((file) => ({
        path: file.path,
        content: file.content
      }));
      editableProjectFilesRef.current = nextFiles;
      setEditableProjectFiles(nextFiles);
      setHasLocalEditableProjectFileChanges(false);
      draftBaseFilesHashRef.current =
        typeof buildRef.current?.projectFilesHash === 'string'
          ? buildRef.current.projectFilesHash
          : null;
      setProjectFileError('');
      setProjectFileSaveError('');
      setActiveFilePath((prev) => {
        const hasPrev = nextFiles.some((file) => file.path === prev);
        if (hasPrev) return prev;
        return (
          getPreferredIndexPath(nextFiles) ||
          nextFiles[0]?.path ||
          '/index.html'
        );
      });
      return nextFiles;
    }

    function rebaseDraftBaseFilesHash(filesHash: string) {
      draftBaseFilesHashRef.current = filesHash;
    }

    useImperativeHandle(ref, () => ({
      showPreview() {
        setViewMode('preview');
        window.requestAnimationFrame(() => {
          const frame = previewRootRef.current?.querySelector('iframe');
          if (!frame) return;
          frame.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          try {
            frame.focus({ preventScroll: true });
          } catch {
            frame.focus();
          }
        });
      },
      showCode(filePath?: string) {
        if (!codeWorkspaceAvailable) return;
        if (isShowingStreamingCode) {
          streamingAutoFollowEnabledRef.current = true;
        }
        setViewMode('code');
        if (filePath) {
          setActiveFilePath(normalizeProjectFilePath(filePath));
        }
      },
      showChanges(filePath?: string) {
        if (!codeWorkspaceAvailable) return;
        setViewMode('changes');
        if (filePath) {
          setActiveFilePath(normalizeProjectFilePath(filePath));
        }
      },
      openHistory() {
        setHistoryOpen(true);
      },
      openAppReport() {
        // an app opened inside this one is what the player is looking at
        if (instancePanelRef.current) instancePanelRef.current.openAppReport();
        else openAppReportRef.current();
      },
      reloadPreview() {
        handleRetryPreviewBoot();
        setPreviewAccessRetryNonce((nonce) => nonce + 1);
      },
      openProjectFileUploadPicker,
      openProjectFolderImportPicker,
      openProjectAssetUploadPicker,
      discardProjectFileDraft,
      rebaseProjectFileDraftBase: rebaseDraftBaseFilesHash,
      captureThumbnail,
      async uploadGeneratedProjectAsset(options: BuildAgentAssetCreateOptions) {
        return await createAgentProjectAsset(options);
      }
    }));

    useEffect(() => {
      const folderInput = projectFolderInputRef.current;
      if (!folderInput) return;
      folderInput.setAttribute('webkitdirectory', '');
      folderInput.setAttribute('directory', '');
    }, []);
    const persistedFileContentByPath = useMemo(() => {
      const byPath = new Map<string, string>();
      for (const file of persistedProjectFiles) {
        byPath.set(file.path, file.content);
      }
      return byPath;
    }, [persistedProjectFiles]);
    const projectExplorerEntries = useMemo(
      () =>
        buildProjectExplorerEntries({
          files: displayedProjectFiles,
          collapsedFolders
        }),
      [displayedProjectFiles, collapsedFolders]
    );

    const keyUserId = useKeyContext((v) => v.myState.userId);
    const [memberAudioMuted] = useBuildAudioMuted(keyUserId);
    const keyUsername = useKeyContext((v) => v.myState.username);
    const keyProfilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
    const keyUnlockedAchievementIds = useKeyContext(
      (v) => v.myState.unlockedAchievementIds
    );
    const resolvedUserId =
      typeof viewerOverride?.id === 'number' ? viewerOverride.id : keyUserId;
    // Achievements are only known for the signed-in user; a previewed override viewer stays 'kid'.
    const resolvedAgeTier: BuildViewerAgeTier =
      keyUserId && resolvedUserId === keyUserId
        ? resolveViewerAgeTier(keyUnlockedAchievementIds)
        : 'kid';
    const previewViewerKey = resolvedUserId
      ? `user:${resolvedUserId}`
      : 'guest';
    const resolvedUsername =
      typeof viewerOverride?.username === 'string'
        ? viewerOverride.username
        : keyUsername;
    const resolvedProfilePicUrl =
      typeof viewerOverride?.profilePicUrl === 'string'
        ? viewerOverride.profilePicUrl
        : keyProfilePicUrl;
    const normalizedPreviewSrcOverride = useMemo(() => {
      const normalized = String(previewSrcOverride || '').trim();
      return normalized || null;
    }, [previewSrcOverride]);
    const {
      captureBuildThumbnailPreview,
      deleteBuildRuntimeFileRef,
      downloadBuildProjectArchive,
      getBuildApiTokenRef,
      listBuildArtifactsRef,
      listBuildArtifactVersionsRef,
      listBuildRuntimeFilesRef,
      onOpenSigninModal,
      previewRequestRefs,
      restoreBuildArtifactVersionRef,
      uploadBuildRuntimeFilesRef
    } = useAppRequests({ rewardProposalReviewId, rewardReviewPreview });

    const buildApiTokenRef = useRef<{
      buildId?: number;
      userId?: number;
      token: string;
      scopes: string[];
      expiresAt: number;
    } | null>(null);
    const onPreviewFrameRetiredRef = useRef<PreviewFrameRetiredHandler | null>(
      null
    );
    const onPreviewFrameBridgeConfirmedRef = useRef<
      ((frame: 'primary' | 'secondary') => void) | null
    >(null);
    const hydratedBuildIdRef = useRef<number | null>(null);
    const capabilitySnapshotRef = useRef<BuildCapabilitySnapshot | null>(
      capabilitySnapshot
    );
    const runtimeExplorationPlanRef =
      useRef<BuildRuntimeExplorationPlan | null>(
        normalizeRuntimeExplorationPlan(runtimeExplorationPlan)
      );
    const effectivePreviewHostVisibleRef = useRef(runtimeHostVisible !== false);
    const previewAuth = useRef({
      buildRef,
      isOwnerRef,
      userIdRef,
      usernameRef,
      profilePicUrlRef,
      ageTierRef,
      guestSessionIdRef,
      buildApiTokenRef,
      getBuildApiTokenRef,
      setGuestRestrictionBannerVisible: (
        next: React.SetStateAction<boolean>
      ) => {
        setGuestRestrictionBannerVisible((prev) => {
          const resolved = typeof next === 'function' ? next(prev) : next;
          return resolved && !effectivePreviewHostVisibleRef.current
            ? prev
            : resolved;
        });
      }
    }).current;
    buildRef.current = build;
    isOwnerRef.current = isOwner;
    userIdRef.current = resolvedUserId || null;
    usernameRef.current = resolvedUsername || null;
    profilePicUrlRef.current = resolvedProfilePicUrl || null;
    ageTierRef.current = resolvedAgeTier;
    const {
      confirmModal: projectFileConfirmModal,
      requestConfirm: requestProjectFileConfirm
    } = useConfirmModal();
    const {
      confirmModal: restoreVersionConfirmModal,
      requestConfirm: requestRestoreVersionConfirm
    } = useConfirmModal();
    const {
      activeBuildLiveSafetyHostSessions,
      setActiveBuildLiveSafetyHostSessions,
      requestBuildLiveSafetyStopRef,
      requestBuildImageGenerationConfirmationRef,
      requestBuildMusicGenerationConfirmationRef,
      requestBuildCoinConfirmationRef,
      requestBuildAppLinkRef,
      requestAppChatReportRef,
      appReportHostRef,
      openAppReportRef,
      requestBuildMediaActionConfirmationRef,
      requestCardCraftSelectionRef,
      aiCardSummonHostRef,
      hostConfirmationModals
    } = useHostConfirmations({ build, keyUserId, previewRootRef });
    const {
      areProjectFileMutationsLocked,
      ensureBuildApiTokenForBuild,
      getProjectFileCaseCollisionError,
      handleAddProjectFile,
      handleDeleteProjectFile,
      handleDownloadProjectArchive,
      handleEditableFileContentChange,
      handleMoveSelectedFolder,
      handleRenameOrMoveActiveFile,
      handleSaveEditableProjectFiles,
      handleSelectFolder,
      isActiveBuildId,
      projectFilesLocked,
      saveEditableProjectFilesWithTracking,
      setEditableFiles,
      toggleFolderCollapsed
    } = useProjectFileActions({
      activeFile,
      build,
      buildApiTokenRef,
      buildRef,
      getDraftBaseFilesHash: () => draftBaseFilesHashRef.current,
      downloadingProjectArchive,
      downloadingProjectArchiveRef,
      downloadBuildProjectArchive,
      editableProjectFiles,
      editableProjectFilesRef,
      folderMoveTargetPath,
      getBuildApiTokenRef,
      hasUnsavedProjectFileChanges,
      isOwner,
      isShowingStreamingCode,
      newFilePath,
      onSaveProjectFiles,
      rebaseDraftBaseFilesHash,
      renamePathInput,
      requestConfirm: requestProjectFileConfirm,
      savingProjectFiles,
      savingProjectFilesRef,
      selectedFolderPath,
      userId: resolvedUserId || null,
      setActiveFilePath,
      setCollapsedFolders,
      setDownloadingProjectArchive,
      setEditableProjectFiles,
      setFolderMoveTargetPath,
      setHasLocalEditableProjectFileChanges,
      setNewFilePath,
      setProjectFileError,
      setProjectFileSaveError,
      setRenamePathInput,
      setSavingProjectFiles,
      setSelectedFolderPath
    });
    const {
      cleanupRestoredRuntimeAssets,
      createAgentProjectAsset,
      handleUploadProjectAssets,
      syncCurrentBuildRuntimeUploads,
      workspaceRuntimeAssets
    } = useProjectAssets({
      areProjectFileMutationsLocked,
      buildId: build.id,
      codeWorkspaceAvailable,
      currentBuildRuntimeAssets,
      deleteBuildRuntimeFileRef,
      ensureBuildApiTokenForBuild,
      isActiveBuildId,
      isOwner,
      listBuildRuntimeFilesRef,
      onOpenRuntimeUploadsManager,
      onRuntimeUploadsSyncRef,
      runtimeOnly,
      setProjectFileError,
      uploadBuildRuntimeFilesRef
    });
    const { handleImportProjectFolder, handleUploadProjectFiles } =
      useProjectFileUploads({
        areProjectFileMutationsLocked,
        buildId: build.id,
        cleanupRestoredRuntimeAssets,
        code,
        editableProjectFilesRef,
        ensureBuildApiTokenForBuild,
        getDraftBaseFilesHash: () => draftBaseFilesHashRef.current,
        getProjectFileCaseCollisionError,
        isActiveBuildId,
        isOwner,
        persistedProjectFiles,
        requestConfirm: requestProjectFileConfirm,
        saveEditableProjectFilesWithTracking,
        selectedFolderPath,
        setActiveFilePath,
        setEditableFiles,
        setNewFilePath,
        setProjectFileError,
        setSelectedFolderPath,
        syncCurrentBuildRuntimeUploads,
        uploadBuildRuntimeFilesRef
      });
    const {
      historyOpen,
      loadingVersions,
      restoreError,
      restoringVersionId,
      setHistoryOpen,
      versions,
      handleRestoreVersion
    } = useVersionHistory({
      build,
      buildRef,
      isOwnerRef,
      listBuildArtifactsRef,
      listBuildArtifactVersionsRef,
      lumineRunActive: Boolean(lumineRunActive),
      onApplyRestoredProjectFiles,
      onReplaceCode,
      requestRestoreConfirm: requestRestoreVersionConfirm,
      restoreBuildArtifactVersionRef,
      setActiveFilePath,
      setEditableProjectFiles,
      setHasLocalEditableProjectFileChanges,
      setProjectFileError
    });
    const resolvedCapabilitySnapshot = useMemo(() => {
      if (!capabilitySnapshot) return null;
      return {
        ...capabilitySnapshot,
        build: {
          ...capabilitySnapshot.build,
          isPublic: Boolean(build.isPublic)
        }
      };
    }, [build.isPublic, capabilitySnapshot]);
    const resolvedRuntimeExplorationPlan = useMemo(
      () => normalizeRuntimeExplorationPlan(runtimeExplorationPlan),
      [runtimeExplorationPlan]
    );

    const hasPersistedPreviewContent = useMemo(
      () =>
        hasPersistedBuildPreviewContent({
          build,
          code,
          persistedProjectFiles,
          previewSrcOverride: normalizedPreviewSrcOverride
        }),
      [build, code, normalizedPreviewSrcOverride, persistedProjectFiles]
    );

    const hasRuntimePreview = useMemo(() => {
      if (!runtimeOnly) return false;
      return hasPersistedPreviewContent;
    }, [hasPersistedPreviewContent, runtimeOnly]);

    const [runtimeAccessError, setRuntimeAccessError] = useState<string | null>(
      null
    );
    const [workspaceAccessError, setWorkspaceAccessError] = useState<
      string | null
    >(null);
    const [previewAccessRetryNonce, setPreviewAccessRetryNonce] = useState(0);
    const runtimePreviewSrc = useRuntimePreviewSrc({
      build,
      enabled: runtimeOnly && hasRuntimePreview,
      previewSrcOverride: normalizedPreviewSrcOverride,
      appMcpSessionId,
      isInstance,
      instanceEntryParams,
      requireSignedAccess: requireSignedPreviewAccess,
      onAccessError: setRuntimeAccessError,
      retryNonce: previewAccessRetryNonce,
      userId: resolvedUserId || null,
      previewAuth
    });

    const workspacePreviewSrc = useWorkspacePreviewSrc({
      onAccessError: setWorkspaceAccessError,
      retryNonce: previewAccessRetryNonce,
      build,
      runtimeOnly,
      enabled:
        !runtimeOnly && viewMode === 'preview' && hasPersistedPreviewContent,
      previewRevision: previewProjectFilesRevision,
      viewMode,
      userId: resolvedUserId || null,
      previewAuth
    });
    const previewCodeSignature = getBuildPreviewCodeSignature(
      build,
      previewProjectFilesRevision
    );
    const onExitInstanceRef = useRef<
      ((payload?: Record<string, unknown>) => void) | null
    >(onExitInstance || null);
    onExitInstanceRef.current = onExitInstance || null;
    const onEscapeInstanceRef = useRef<(() => void) | null>(
      onEscapeInstance || null
    );
    onEscapeInstanceRef.current = onEscapeInstance || null;
    const onInstanceFrameReadyRef = useRef<(() => void) | null>(
      onInstanceFrameReady || null
    );
    onInstanceFrameReadyRef.current = onInstanceFrameReady || null;
    const parentPreviewVisible =
      runtimeHostVisible !== false && (runtimeOnly || viewMode === 'preview');
    const canHostBuildInstance =
      !isInstance &&
      !mountContext &&
      !viewerOverride &&
      !captureScratch &&
      !appMcpSessionId &&
      !rewardProposalReviewId &&
      !rewardReviewPreview &&
      activeBuildLiveSafetyHostSessions.length === 0 &&
      parentPreviewVisible;
    const restoreParentInstanceFocusRef = useRef<(() => void) | null>(null);
    const {
      activeInstance,
      enterInstanceHostRef,
      flushPendingInstanceResolution,
      handleReturnClick,
      handleChildExitInstance,
      handleChildEscapeInstance,
      handleChildFrameReady
    } = useBuildInstanceOverlay({
      enabled: canHostBuildInstance,
      parentBuildId: Number(build.id),
      viewerUserId: resolvedUserId || null,
      parentHostVisible: parentPreviewVisible,
      onRestoreParentFocus: () => restoreParentInstanceFocusRef.current?.()
    });
    const instanceOverlayActive = Boolean(activeInstance);
    const previewHostEnabled = runtimeHostVisible !== false;
    const previewHostVisible = previewHostEnabled;
    const previewAudioMuted = audioMuted || memberAudioMuted;
    const effectivePreviewHostVisible =
      previewHostVisible && !instanceOverlayActive;
    effectivePreviewHostVisibleRef.current = effectivePreviewHostVisible;
    // Only Twinkle-owned visibility may pause, mute, or retire the iframe.
    // Browser tab and desktop switches leave the active app running and audible;
    // the browser remains responsible for native background throttling.
    // While an enterInstance overlay is active, the parent iframe stays mounted
    // (never suspended/unloaded) so coordinates, WebGL state, and chunks stay
    // intact for instant return.
    const previewFrameSuspended =
      !preventFrameSuspend &&
      !instanceOverlayActive &&
      !previewHostEnabled &&
      previewLifecycleState === 'suspended';

    useEffect(() => {
      if (previewHostVisible) {
        setPreviewLifecycleState('active');
        return;
      }

      setPreviewLifecycleState((currentState) =>
        currentState === 'active' ? 'background' : 'suspended'
      );
      const suspendTimeout = window.setTimeout(() => {
        setPreviewLifecycleState((currentState) =>
          currentState === 'background' ? 'suspended' : currentState
        );
      }, PREVIEW_HIDDEN_SUSPEND_DELAY_MS);

      return () => {
        window.clearTimeout(suspendTimeout);
      };
    }, [build.id, previewCodeSignature, previewHostVisible]);

    const {
      activePreviewFrame,
      handlePreviewFrameLoad,
      messageTargetFrameRef,
      navigatePreviewFrameRef,
      previewBootError,
      previewCodeSignatureRef,
      previewFrameMetaRef,
      previewFrameReady,
      previewFrameSources,
      previewFrameSourcesRef,
      previewSrc,
      previewTransitioning,
      previewTransitioningRef,
      primaryIframeRef,
      retryPreviewFrame,
      secondaryIframeRef
    } = useFrameManager({
      buildId: build.id,
      runtimeOnly,
      hasPublicAddress: Boolean(build.publicAddress?.url),
      watchdogActive:
        effectivePreviewHostVisible &&
        pageVisible &&
        hasPersistedPreviewContent &&
        (runtimeOnly || viewMode === 'preview'),
      previewCodeSignature,
      runtimePreviewSrc: previewFrameSuspended ? null : runtimePreviewSrc,
      viewerKey: previewViewerKey,
      workspacePreviewSrc: previewFrameSuspended || draftSecretNotice
        ? null
        : normalizedPreviewSrcOverride || workspacePreviewSrc,
      onPreviewFrameRetiredRef,
      onPreviewFrameBridgeConfirmedRef
    });
    restoreParentInstanceFocusRef.current = () => {
      const frame =
        activePreviewFrame === 'secondary'
          ? secondaryIframeRef.current
          : primaryIframeRef.current;
      if (!frame) return;
      try {
        frame.focus({ preventScroll: true });
      } catch {
        frame.focus();
      }
    };

    const onPreviewBootStatusChangeRef = useRef(
      onPreviewBootStatusChange || null
    );
    onPreviewBootStatusChangeRef.current = onPreviewBootStatusChange || null;
    const lastReportedBootStatusRef = useRef<PreviewBootStatus | null>(null);
    const activeAccessError = runtimeOnly
      ? !runtimePreviewSrc
        ? runtimeAccessError
        : null
      : !workspacePreviewSrc
        ? workspaceAccessError
        : null;
    const canonicalPreviewBootStatus: PreviewBootStatus | null =
      activeAccessError || previewBootError
        ? 'failed'
        : previewFrameReady[activePreviewFrame]
          ? 'ready'
          : previewSrc || previewFrameSources[activePreviewFrame]
            ? 'loading'
            : null;
    useEffect(() => {
      if (!canonicalPreviewBootStatus) return;
      if (lastReportedBootStatusRef.current === canonicalPreviewBootStatus) {
        return;
      }
      lastReportedBootStatusRef.current = canonicalPreviewBootStatus;
      onPreviewBootStatusChangeRef.current?.(canonicalPreviewBootStatus);
    }, [canonicalPreviewBootStatus]);

    function handleRetryPreviewBoot() {
      const tokenState = buildApiTokenRef.current;
      if (
        tokenState &&
        Number(tokenState.expiresAt || 0) * 1000 <= Date.now() + 30_000
      ) {
        buildApiTokenRef.current = null;
        setPreviewAccessRetryNonce((nonce) => nonce + 1);
      }
      retryPreviewFrame();
    }

    useEffect(() => {
      if (
        isInstance &&
        (!hasRuntimePreview ||
          previewFrameReady.primary ||
          previewBootError ||
          runtimeAccessError)
      ) {
        onInstanceFrameReadyRef.current?.();
      }
    }, [
      hasRuntimePreview,
      isInstance,
      previewBootError,
      previewFrameReady.primary,
      runtimeAccessError
    ]);

    useEffect(() => {
      const focusController = createIframeFocusController({
        cancelScheduledCheck: (checkId) => window.clearTimeout(checkId),
        documentHasFocus: () => document.hasFocus(),
        getActiveElement: () => document.activeElement,
        getOwnedFrames: () => [
          primaryIframeRef.current,
          secondaryIframeRef.current
        ],
        restoreWindowFocus: () => {
          window.dispatchEvent(new Event('focus'));
        },
        scheduleCheck: (callback) => window.setTimeout(callback, 0)
      });

      window.addEventListener('blur', focusController.handleWindowBlur);
      return () => {
        window.removeEventListener('blur', focusController.handleWindowBlur);
        focusController.dispose();
      };
    }, [primaryIframeRef, secondaryIframeRef]);

    // A live app takes the keyboard as soon as it is ready on screen, and
    // again when a social match is delivered to it (an accepted challenge,
    // a drop-in, a match that became ready while watching): WASD / J / K
    // reach the game without a click first. Never while the member is
    // typing in a field or using a modal or drawer.
    const runtimeFrameFocusReady =
      runtimeOnly &&
      effectivePreviewHostVisible &&
      pageVisible &&
      Boolean(previewFrameReady[activePreviewFrame]);
    const launchFocusKey = runtimeOnly
      ? socialLaunchFocusKey(launchTarget)
      : null;
    const socialFocusBuildId =
      runtimeOnly && appLifecycleSource === 'published'
        ? Number(build.id) || 0
        : 0;
    const socialMatchFocusKey = useSyncExternalStore(
      socialWalkupStore.subscribe,
      () =>
        socialFocusBuildId
          ? socialWalkupStore.get(socialFocusBuildId).match?.matchKey || null
          : null
    );
    // One handoff per reveal / launch / delivered match. The keep-alive layer
    // may still be flipping from hidden to visible on the first frame (focus
    // on a hidden frame is a silent no-op), so the handoff retries a few
    // animation frames until the frame is rendered and focus has landed.
    useEffect(() => {
      if (!runtimeFrameFocusReady) return;
      return startRuntimeFrameFocusHandoff({
        getFrame: () =>
          activePreviewFrame === 'secondary'
            ? secondaryIframeRef.current
            : primaryIframeRef.current,
        getActiveElement: () => document.activeElement,
        getOpenModalCount: () => modalStack.getOpenCount(),
        requestFrame: (callback) => window.requestAnimationFrame(callback),
        cancelFrame: (handle) => window.cancelAnimationFrame(handle),
        // Feature Health: the handoff ran out of attempts (counts only).
        onGiveUp: (reason) =>
          reportFeatureHealth({
            feature: 'netcode_runtime',
            outcome: 'focus_handoff_failed',
            detail: socialMatchFocusKey ? `${reason}:social` : reason
          })
      });
    }, [
      activePreviewFrame,
      launchFocusKey,
      primaryIframeRef,
      runtimeFrameFocusReady,
      secondaryIframeRef,
      socialMatchFocusKey
    ]);

    const runtimePreviewFrameSrc = runtimeOnly
      ? previewFrameSources.primary
      : null;
    const runtimePreviewFrameNonce = runtimeOnly
      ? previewFrameMetaRef.current.primary.messageNonce
      : null;
    const shouldShowRuntimePreviewStage = Boolean(
      runtimePreviewFrameSrc || previewSrc
    );
    const shouldMountRuntimePreviewFrame = Boolean(
      runtimePreviewFrameSrc && runtimePreviewFrameNonce
    );
    const shouldShowWorkspacePreviewStage = Boolean(
      previewHostVisible ||
      previewFrameSources.primary ||
      previewFrameSources.secondary ||
      previewSrc
    );
    // Lumine at work (Mikey 11-24): while Lumine builds, or while there is
    // nothing to preview yet, the preview area shows pixel Lumine at her desk
    // instead of an empty frame or "Preview file not found". A working
    // preview stays in view with a small Lumine in the corner.
    const lumineWorkSignals = useLumineWorkSignals({
      running: Boolean(lumineRunActive),
      streamingProjectFiles,
      streamingFocusFilePath,
      terminalState: lumineActivity?.terminalState ?? null
    });
    const previewHasContent = previewProjectFiles.some((file) =>
      Boolean(String(file.content || '').trim())
    );
    const lumineBusy = Boolean(lumineRunActive) || lumineWorkSignals.lingering;
    // The full scene only where there is no working preview to look at; the
    // celebration after a run plays in the corner over an existing preview.
    const lumineStageShown =
      !runtimeOnly &&
      (!previewHasContent ||
        (lumineBusy && !previewFrameReady[activePreviewFrame]));
    const lumineWorkMode = resolveLumineWorkMode({
      running: Boolean(lumineRunActive),
      activity: lumineActivity,
      writingRecently: lumineWorkSignals.writingRecently
    });
    const lumineScene = runtimeOnly
      ? null
      : {
          stage: lumineStageShown,
          corner: lumineBusy && !lumineStageShown,
          mode: lumineWorkMode,
          saveSignal: lumineWorkSignals.saveSignal,
          note:
            lumineRunActive && !lumineWorkSignals.lingering
              ? LUMINE_KEEPS_WORKING_NOTE
              : null,
          ...describeLumineWork({
            mode: lumineWorkMode,
            lingering: lumineWorkSignals.lingering,
            label: lumineActivity?.label ?? null,
            focusFilePath: streamingFocusFilePath,
            isOwner
          })
        };

    useEffect(() => {
      const activePreviewNonce =
        previewFrameMetaRef.current[activePreviewFrame]?.messageNonce || null;
      setRuntimeObservationState((prev) => {
        const nextIssues = activePreviewNonce
          ? prev.issues.filter(
              (issue) => issue.previewNonce === activePreviewNonce
            )
          : [];
        if (nextIssues.length === prev.issues.length) {
          return prev;
        }
        return {
          ...prev,
          issues: nextIssues,
          updatedAt: Date.now()
        };
      });
    }, [
      activePreviewFrame,
      previewFrameReady.primary,
      previewFrameReady.secondary,
      previewFrameMetaRef
    ]);

    useEffect(() => {
      if (!onCaptureReadyChange) return;
      const ready =
        pageVisible &&
        previewHostVisible &&
        !previewFrameSuspended &&
        Boolean(previewSrc) &&
        previewFrameReady[activePreviewFrame] &&
        !previewTransitioning;
      onCaptureReadyChange(ready, {
        codeSignature: previewCodeSignature || null,
        previewSrc: previewSrc || null
      });
    }, [
      activePreviewFrame,
      onCaptureReadyChange,
      pageVisible,
      previewFrameSuspended,
      previewFrameReady,
      previewHostVisible,
      previewCodeSignature,
      previewSrc,
      previewTransitioning
    ]);

    const prevInstanceOverlayActiveRef = useRef(false);
    useEffect(() => {
      if (!previewSrc) {
        if (!instanceOverlayActive) {
          flushPendingInstanceResolution();
        }
        return;
      }
      const visibilityReason =
        instanceOverlayActive || prevInstanceOverlayActiveRef.current
          ? 'instance'
          : 'host';
      prevInstanceOverlayActiveRef.current = instanceOverlayActive;
      const message = {
        source: 'twinkle-parent',
        type: 'host-visibility:update',
        payload: {
          visible: previewHostVisible && !instanceOverlayActive,
          reason: visibilityReason
        }
      };
      const previewFrames = [
        {
          frame: 'primary' as const,
          window: primaryIframeRef.current?.contentWindow || null
        },
        {
          frame: 'secondary' as const,
          window: secondaryIframeRef.current?.contentWindow || null
        }
      ];
      for (const { frame, window: targetWindow } of previewFrames) {
        if (!targetWindow) continue;
        const frameSource =
          frame === 'primary'
            ? previewFrameSources.primary
            : previewFrameSources.secondary;
        const frameMessageNonce =
          frame === 'primary'
            ? previewFrameMetaRef.current.primary.bridgeConfirmed
              ? previewFrameMetaRef.current.primary.messageNonce
              : null
            : previewFrameMetaRef.current.secondary.bridgeConfirmed
              ? previewFrameMetaRef.current.secondary.messageNonce
              : null;
        const targetOrigin = getBuildPreviewMessageTargetOrigin(frameSource);
        targetWindow.postMessage(
          {
            ...message,
            previewNonce: frameMessageNonce
          },
          targetOrigin
        );
        // When a kept-alive iframe becomes visible again after a social match
        // became ready while hidden, re-deliver matchReady cleanly (the SDK
        // deduplicates by matchKey so it fires at most once).
        if (
          effectivePreviewHostVisible &&
          runtimeOnly &&
          appLifecycleSource === 'published' &&
          Number(resolvedUserId) > 0 &&
          Number(build?.id) > 0
        ) {
          const pendingMatch = socialWalkupStore.get(Number(build.id)).match;
          if (pendingMatch && Date.now() - pendingMatch.at < 120_000) {
            targetWindow.postMessage(
              {
                source: 'twinkle-parent',
                type: 'social:event',
                payload: {
                  type: 'matchReady',
                  buildId: Number(build.id),
                  ...pendingMatch
                },
                previewNonce: frameMessageNonce
              },
              targetOrigin
            );
          }
        }
      }
      if (!instanceOverlayActive) {
        flushPendingInstanceResolution();
      }
    }, [
      appLifecycleSource,
      build.id,
      flushPendingInstanceResolution,
      previewSrc,
      previewFrameReady.primary,
      previewFrameReady.secondary,
      previewFrameSources.primary,
      previewFrameSources.secondary,
      previewFrameMetaRef,
      primaryIframeRef,
      previewHostVisible,
      effectivePreviewHostVisible,
      instanceOverlayActive,
      resolvedUserId,
      runtimeOnly,
      secondaryIframeRef
    ]);

    const appHelperRelayStateRef = useRef<AppHelperRelayState>({
      announcement: null,
      paired: null
    });
    const appHelperBridgeRef = useRef<AppHelperBridge | null>(null);
    const appHelperEventsRef = useRef<AppHelperEvents | null>(null);
    // Same rule as Twinkle.app.getInfo: published only for the app page's own
    // run of exactly the published release.
    const appHelperRelease = getAppInfoRelease({
      runtimeOnly,
      previewSrcOverride: normalizedPreviewSrcOverride,
      currentArtifactVersionId: build.currentArtifactVersionId,
      publishedArtifactVersionId: build.publishedArtifactVersionId
    });
    const appHelperSource: 'published' | 'workspace' = appHelperRelease.source;
    const appHelper = useAppHelperPairing({
      buildId: Number(build.id),
      userId: resolvedUserId || null,
      source: appHelperSource,
      artifactVersionId: appHelperRelease.artifactVersionId,
      enabled:
        !appMcpSessionId &&
        (runtimeOnly ? appHelperEnabled && Boolean(appHelperToolbarSlot) : true),
      relayStateRef: appHelperRelayStateRef,
      bridgeRef: appHelperBridgeRef,
      eventsRef: appHelperEventsRef
    });

    const handleAppTextEntry = useAppFrameKeyboard({
      activePreviewFrame,
      runtimeFrameFocusReady,
      previewFrameMetaRef,
      previewFrameSources,
      primaryIframeRef,
      secondaryIframeRef
    });
    const onAppTextEntryRef = useRef(handleAppTextEntry);
    onAppTextEntryRef.current = handleAppTextEntry;
    const isOfficialWorldHost =
      !isInstance &&
      isOfficialTwinkleWorldBuild(build, { adminUserId: ADMIN_USER_ID });
    const [landTrade, setLandTrade] = useState<LandTradeRequest | null>(null);
    const openLandTradeRef = useRef<((request: LandTradeRequest) => void) | null>(null);
    const [inbox, setInbox] = useState<WorldInboxRequest | null>(null);
    const openWorldInboxRef = useRef<((request: WorldInboxRequest) => void) | null>(null);
    const canOpenInbox = isOfficialWorldHost && effectivePreviewHostVisible && !!resolvedUserId;
    openWorldInboxRef.current = canOpenInbox && !landTrade ? setInbox : null;
    openLandTradeRef.current = canOpenInbox && !inbox && !landTrade ? setLandTrade : null;
    useEffect(() => {
      if (!canOpenInbox || landTrade?.viewerId !== Number(resolvedUserId)) setLandTrade(null);
    }, [canOpenInbox, resolvedUserId, landTrade]);
    useEffect(() => () => landTrade?.release(false), [landTrade]);
    useEffect(() => {
      if (!canOpenInbox || inbox?.viewerId !== Number(resolvedUserId)) setInbox(null);
    }, [canOpenInbox, resolvedUserId, inbox]);
    const [activeWorldTrade, setActiveWorldTrade] = useState<{
      request: WorldTradeModalRequest;
      resolve: (result: WorldTradeModalResult) => void;
    } | null>(null);
    const activeWorldTradeRef = useRef(activeWorldTrade);
    activeWorldTradeRef.current = activeWorldTrade;
    const requestWorldTrade = useCallback(
      (request: WorldTradeModalRequest) =>
        new Promise<WorldTradeModalResult>((resolve) => {
          try {
            document.exitPointerLock?.();
          } catch {
            // Ignore environments without pointer lock
          }
          if (activeWorldTradeRef.current) {
            activeWorldTradeRef.current.resolve({ status: 'cancelled' });
          }
          setActiveWorldTrade({ request, resolve });
        }),
      []
    );
    const requestWorldTradeRef = useRef<
      ((request: WorldTradeModalRequest) => Promise<WorldTradeModalResult>) | null
    >(null);
    requestWorldTradeRef.current = isOfficialWorldHost
      ? requestWorldTrade
      : null;
    useEffect(() => {
      return () => {
        if (activeWorldTradeRef.current) {
          activeWorldTradeRef.current.resolve({ status: 'cancelled' });
          activeWorldTradeRef.current = null;
        }
      };
    }, []);

    useHostBridge({
      runtimeOnly,
      previewHostVisible: effectivePreviewHostVisible,
      instanceOverlayActive,
      appLifecycleSource,
      captureScratch,
      previewSrcOverride: normalizedPreviewSrcOverride,
      appMcpSessionId,
      appHelperRelayStateRef,
      appHelperBridgeRef,
      appHelperEventsRef,
      buildId: build.id,
      buildIsPublic: build.isPublic,
      isOwner,
      userId: resolvedUserId || null,
      username: resolvedUsername || null,
      ageTier: resolvedAgeTier,
      profilePicUrl: resolvedProfilePicUrl || null,
      resolvedCapabilitySnapshot,
      resolvedRuntimeExplorationPlan,
      audioMuted: previewAudioMuted,
      mountContext,
      launchTarget,
      capabilitySnapshotRef,
      runtimeExplorationPlanRef,
      messageTargetFrameRef,
      navigateHostContentRef,
      navigatePreviewFrameRef,
      previewCodeSignatureRef,
      previewFrameMetaRef,
      previewFrameReady,
      previewFrameSources,
      previewFrameSourcesRef,
      previewTransitioningRef,
      onPreviewFrameRetiredRef,
      onPreviewFrameBridgeConfirmedRef,
      primaryIframeRef,
      secondaryIframeRef,
      setRuntimeObservationState,
      previewAuth,
      requestRefs: previewRequestRefs,
      runtimeUploadsSyncRef: onRuntimeUploadsSyncRef,
      onAiUsagePolicyUpdateRef,
      requestBuildImageGenerationConfirmationRef,
      requestBuildMusicGenerationConfirmationRef,
      requestBuildMediaActionConfirmationRef,
      requestBuildCoinConfirmationRef,
      requestBuildAppLinkRef,
      requestAppChatReportRef,
      appReportHostRef,
      requestCardCraftSelectionRef,
      aiCardSummonHostRef,
      isInstance,
      enterInstanceHostRef,
      onExitInstanceRef,
      onEscapeInstanceRef,
      onBuildLiveSafetyHostSessionsChange: setActiveBuildLiveSafetyHostSessions,
      requestBuildLiveSafetyStopRef,
      onAppTextEntryRef,
      openLandTradeRef,
      openWorldInboxRef,
      requestWorldTradeRef
    });

    useEffect(() => {
      const nextState = buildEmptyRuntimeObservationState({
        buildId: build.id,
        codeSignature: previewCodeSignature
      });
      runtimeObservationStateRef.current = nextState;
      setRuntimeObservationState(nextState);
    }, [build.id, previewCodeSignature]);

    useEffect(() => {
      runtimeObservationStateRef.current = runtimeObservationState;
      onRuntimeObservationChangeRef.current?.(runtimeObservationState);
    }, [runtimeObservationState]);

    useEffect(() => {
      onRuntimeObservationChangeRef.current =
        onRuntimeObservationChange || null;
    }, [onRuntimeObservationChange]);

    useEffect(() => {
      onRuntimeUploadsSyncRef.current = onRuntimeUploadsSync || null;
    }, [onRuntimeUploadsSync]);

    useEffect(() => {
      onAiUsagePolicyUpdateRef.current = onAiUsagePolicyUpdate || null;
    }, [onAiUsagePolicyUpdate]);

    useEffect(() => {
      onEditableProjectFilesStateChangeRef.current =
        onEditableProjectFilesStateChange || null;
    }, [onEditableProjectFilesStateChange]);

    useEffect(() => {
      buildRef.current = build;
    }, [build]);

    useEffect(() => {
      isOwnerRef.current = isOwner;
    }, [isOwner]);

    useEffect(() => {
      userIdRef.current = resolvedUserId || null;
    }, [resolvedUserId]);

    useEffect(() => {
      usernameRef.current = resolvedUsername || null;
    }, [resolvedUsername]);

    useEffect(() => {
      profilePicUrlRef.current = resolvedProfilePicUrl || null;
    }, [resolvedProfilePicUrl]);

    useEffect(() => {
      buildApiTokenRef.current = null;
    }, [build.id, resolvedUserId]);

    useEffect(() => {
      if (resolvedUserId) {
        setGuestRestrictionBannerVisible(false);
      }
    }, [resolvedUserId]);

    useEffect(() => {
      capabilitySnapshotRef.current = resolvedCapabilitySnapshot;
    }, [resolvedCapabilitySnapshot]);

    useEffect(() => {
      runtimeExplorationPlanRef.current = resolvedRuntimeExplorationPlan;
    }, [resolvedRuntimeExplorationPlan]);

    useEffect(() => {
      editableProjectFilesRef.current = editableProjectFiles;
    }, [editableProjectFiles]);

    useEffect(() => {
      const shouldHydrateForBuild =
        hydratedBuildIdRef.current === null ||
        hydratedBuildIdRef.current !== build.id;
      if (!shouldHydrateForBuild) return;
      hydratedBuildIdRef.current = build.id;
      setEditableProjectFiles(persistedProjectFiles);
      setHasLocalEditableProjectFileChanges(false);
      draftBaseFilesHashRef.current =
        typeof buildRef.current?.projectFilesHash === 'string'
          ? buildRef.current.projectFilesHash
          : null;
      setActiveFilePath(
        getPreferredIndexPath(persistedProjectFiles) ||
          persistedProjectFiles[0]?.path ||
          '/index.html'
      );
      setProjectFileError('');
      setNewFilePath('');
      setRenamePathInput('/index.html');
      setSelectedFolderPath(null);
      setFolderMoveTargetPath('');
      setCollapsedFolders({});
      setProjectFileSaveError('');
      wasShowingStreamingCodeRef.current = false;
      streamingAutoFollowEnabledRef.current = false;
      autoReturnToPreviewPendingRef.current = false;
      lastStreamingFocusFilePathRef.current = null;
    }, [build.id, persistedProjectFiles, persistedProjectFilesSignature]);

    useEffect(() => {
      if (hasUnsavedProjectFileChanges) return;
      setEditableProjectFiles(persistedProjectFiles);
      setHasLocalEditableProjectFileChanges(false);
      draftBaseFilesHashRef.current =
        typeof buildRef.current?.projectFilesHash === 'string'
          ? buildRef.current.projectFilesHash
          : null;
      setActiveFilePath((prev) => {
        const hasPrev = persistedProjectFiles.some(
          (file) => file.path === prev
        );
        if (hasPrev) return prev;
        return (
          getPreferredIndexPath(persistedProjectFiles) ||
          persistedProjectFiles[0]?.path ||
          '/index.html'
        );
      });
    }, [
      persistedProjectFiles,
      persistedProjectFilesSignature,
      hasUnsavedProjectFileChanges,
      build.projectFilesHash
    ]);

    useEffect(() => {
      const justStartedStreaming =
        isShowingStreamingCode && !wasShowingStreamingCodeRef.current;
      const justStoppedStreaming =
        !isShowingStreamingCode && wasShowingStreamingCodeRef.current;
      wasShowingStreamingCodeRef.current = isShowingStreamingCode;

      if (justStartedStreaming) {
        const isCompactWorkspace =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia(BUILD_WORKSPACE_COMPACT_MEDIA_QUERY).matches;

        streamingAutoFollowEnabledRef.current = true;
        autoReturnToPreviewPendingRef.current = false;
        // Keep the live simulator visible in compact workspace while Lumine streams code.
        if (!isCompactWorkspace && viewMode !== 'code') {
          setViewMode('code');
        }
      } else if (justStoppedStreaming) {
        streamingAutoFollowEnabledRef.current = false;
        autoReturnToPreviewPendingRef.current = true;
        lastStreamingFocusFilePathRef.current = null;
      }
    }, [isShowingStreamingCode, setViewMode, viewMode]);

    useEffect(() => {
      if (runtimeOnly) return;
      if (isShowingStreamingCode) return;
      if (!autoReturnToPreviewPendingRef.current) return;
      autoReturnToPreviewPendingRef.current = false;
      if (viewMode !== 'preview') {
        setViewMode('preview');
      }
    }, [isShowingStreamingCode, runtimeOnly, setViewMode, viewMode]);

    useEffect(() => {
      if (!isShowingStreamingCode || !streamingFocusFilePath) return;
      const nextPath = normalizeProjectFilePath(streamingFocusFilePath);
      if (lastStreamingFocusFilePathRef.current === nextPath) return;
      lastStreamingFocusFilePathRef.current = nextPath;
      if (!streamingAutoFollowEnabledRef.current) return;
      setActiveFilePath((prev) => {
        const exists = displayedProjectFiles.some(
          (file) => file.path === nextPath
        );
        if (!exists) return prev;
        return nextPath;
      });
    }, [displayedProjectFiles, isShowingStreamingCode, streamingFocusFilePath]);

    useEffect(() => {
      onEditableProjectFilesStateChangeRef.current?.({
        files: projectFilesForParent,
        hasUnsavedChanges: hasUnsavedProjectFileChanges,
        saving: savingProjectFiles,
        draftBaseFilesHash: draftBaseFilesHashRef.current
      });
    }, [
      projectFilesForParent,
      hasUnsavedProjectFileChanges,
      savingProjectFiles,
      build.projectFilesHash
    ]);

    useEffect(() => {
      setRenamePathInput(activeFile?.path || '/index.html');
    }, [activeFile?.path]);

    useEffect(() => {
      if (!selectedFolderPath) {
        setFolderMoveTargetPath('');
        return;
      }
      setFolderMoveTargetPath(selectedFolderPath);
    }, [selectedFolderPath]);

    function handleViewModeChange(nextMode: WorkspaceViewMode) {
      if (nextMode === viewMode) return;
      if (
        (nextMode === 'code' || nextMode === 'changes') &&
        !codeWorkspaceAvailable
      ) {
        return;
      }
      if (isShowingStreamingCode) {
        streamingAutoFollowEnabledRef.current = nextMode === 'code';
      }
      setViewMode(nextMode);
    }

    async function handleBuildLiveSafetyStop(
      request: BuildLiveSafetyStopRequest
    ) {
      const stop = requestBuildLiveSafetyStopRef.current;
      if (!stop) throw new Error('Live safety is unavailable.');
      await stop(request);
    }

    const loadBuildArtifactVersionFiles = useAppContext(
      (v) => v.requestHelpers.loadBuildArtifactVersionFiles
    );
    const [previousSavedVersionState, setPreviousSavedVersionState] = useState<{
      key: string;
      filesByPath: Record<string, string>;
    } | null>(null);
    const previousSavedVersionKey = `${build.id}:${build.currentArtifactVersionId || 0}:${persistedProjectFilesSignature.length}`;

    // P1 #5: Lazily load the actual prior saved artifact version's files when
    // opening the Changes tab with no local unsaved edits, so SourceDiffView
    // diffs against the real previous saved version instead of an empty string.
    useEffect(() => {
      if (
        runtimeOnly ||
        viewMode !== 'changes' ||
        isShowingStreamingCode ||
        hasUnsavedProjectFileChanges ||
        !codeWorkspaceAvailable ||
        !loadBuildArtifactVersionFiles ||
        previousSavedVersionState?.key === previousSavedVersionKey
      ) {
        return;
      }
      let cancelled = false;
      async function fetchPreviousSavedVersion() {
        try {
          let artifactId = Number(build.primaryArtifactId || 0);
          if (!artifactId && listBuildArtifactsRef.current) {
            const artifactsRes = await listBuildArtifactsRef.current(build.id);
            artifactId = Number(artifactsRes?.artifacts?.[0]?.id || 0);
          }
          if (!artifactId || !listBuildArtifactVersionsRef.current) {
            if (!cancelled) {
              setPreviousSavedVersionState({
                key: previousSavedVersionKey,
                filesByPath: {}
              });
            }
            return;
          }
          const versionsRes = await listBuildArtifactVersionsRef.current({
            buildId: build.id,
            artifactId,
            limit: 6
          });
          const versionRows = Array.isArray(versionsRes?.versions)
            ? versionsRes.versions
            : [];
          const currentVerId = Number(build.currentArtifactVersionId || 0);
          const currentIdx = currentVerId
            ? versionRows.findIndex((v: any) => Number(v?.id) === currentVerId)
            : 0;
          const prevVersion =
            currentIdx >= 0 ? versionRows[currentIdx + 1] : versionRows[1];
          if (!prevVersion?.id) {
            if (!cancelled) {
              setPreviousSavedVersionState({
                key: previousSavedVersionKey,
                filesByPath: {}
              });
            }
            return;
          }
          const filesRes = await loadBuildArtifactVersionFiles({
            buildId: build.id,
            artifactId,
            versionId: Number(prevVersion.id)
          });
          if (cancelled) return;
          const filesByPath: Record<string, string> = {};
          if (Array.isArray(filesRes?.files)) {
            for (const f of filesRes.files) {
              if (f?.path) {
                filesByPath[normalizeProjectFilePath(f.path)] = String(
                  f.content || ''
                );
              }
            }
          }
          setPreviousSavedVersionState({
            key: previousSavedVersionKey,
            filesByPath
          });
        } catch {
          if (!cancelled) {
            setPreviousSavedVersionState({
              key: previousSavedVersionKey,
              filesByPath: {}
            });
          }
        }
      }
      void fetchPreviousSavedVersion();
      return () => {
        cancelled = true;
      };
    }, [
      build.currentArtifactVersionId,
      build.id,
      build.primaryArtifactId,
      codeWorkspaceAvailable,
      hasUnsavedProjectFileChanges,
      isShowingStreamingCode,
      listBuildArtifactVersionsRef,
      listBuildArtifactsRef,
      loadBuildArtifactVersionFiles,
      previousSavedVersionKey,
      previousSavedVersionState?.key,
      runtimeOnly,
      viewMode
    ]);

    const previousFilesContentByPath = useMemo(() => {
      const map: Record<string, string> = {};
      if (Array.isArray(build.previousProjectFiles)) {
        for (const f of build.previousProjectFiles) {
          if (f?.path) {
            map[normalizeProjectFilePath(f.path)] = String(f.content || '');
          }
        }
      }
      if (
        previousSavedVersionState?.key === previousSavedVersionKey &&
        previousSavedVersionState.filesByPath
      ) {
        for (const [p, content] of Object.entries(
          previousSavedVersionState.filesByPath
        )) {
          map[p] = content;
        }
      }
      return map;
    }, [
      build.previousProjectFiles,
      previousSavedVersionKey,
      previousSavedVersionState
    ]);

    return (
      <div
        ref={previewRootRef}
        className={`${runtimeOnly || hideToolbar ? runtimePanelClass : panelClass}${className ? ` ${className}` : ''}`}
      >
        <ProjectFileInputs
          projectAssetInputRef={projectAssetInputRef}
          projectFileInputRef={projectFileInputRef}
          projectFolderInputRef={projectFolderInputRef}
          onImportProjectFolder={(fileList) => {
            void handleImportProjectFolder(fileList);
          }}
          onUploadProjectAssets={(fileList) => {
            void handleUploadProjectAssets(fileList);
          }}
          onUploadProjectFiles={(fileList) => {
            void handleUploadProjectFiles(fileList);
          }}
        />
        {!runtimeOnly && !hideToolbar && (
          <WorkspaceToolbar
            isOwner={isOwner}
            viewMode={viewMode}
            viewOptions={availableWorkspaceViewOptions}
            appHelperButton={<AppHelperToolbarButton pairing={appHelper} />}
            onOpenHistory={() => setHistoryOpen(true)}
            onViewModeChange={handleViewModeChange}
          />
        )}
        {!runtimeOnly && viewMode !== 'manual' && draftSecretNotice}
        {(runtimeOnly || hideToolbar) && appHelperToolbarSlot
          ? createPortal(
              <AppHelperToolbarButton
                pairing={appHelper}
                compact={appHelperCompact}
                hideWhenIdle={appHelperHideIdleButton}
              />,
              appHelperToolbarSlot
            )
          : null}
        <AppHelperModal pairing={appHelper} />

        <div
          className={css`
            flex: 1;
            position: relative;
            overflow: hidden;
            background: #fff;
            min-height: 0;
          `}
        >
          <BuildLiveHostSafetyControls
            sessions={activeBuildLiveSafetyHostSessions}
            onStop={handleBuildLiveSafetyStop}
          />
          <AppHelperBadge pairing={appHelper} />
          {runtimeOnly ? (
            <PreviewStage
              audioMuted={previewAudioMuted}
              isInstance={isInstance}
              activePreviewFrame={activePreviewFrame}
              codeWorkspaceAvailable={codeWorkspaceAvailable}
              isOwner={isOwner}
              latestRuntimeObservationIssue={latestRuntimeObservationIssue}
              latestRuntimeObservationProjectFilePath={
                latestRuntimeObservationProjectFilePath
              }
              latestRuntimeObservationStackPreview={
                latestRuntimeObservationStackPreview
              }
              previewFrameMetaRef={previewFrameMetaRef}
              previewFrameReady={previewFrameReady}
              previewFrameSources={previewFrameSources}
              previewTransitioning={previewTransitioning}
              primaryIframeRef={primaryIframeRef}
              runtimePreviewFrameNonce={runtimePreviewFrameNonce}
              runtimePreviewFrameSrc={runtimePreviewFrameSrc}
              secondaryIframeRef={secondaryIframeRef}
              shouldMountRuntimePreviewFrame={shouldMountRuntimePreviewFrame}
              shouldShowRuntimePreviewStage={shouldShowRuntimePreviewStage}
              shouldShowWorkspacePreviewStage={shouldShowWorkspacePreviewStage}
              accessError={!runtimePreviewSrc ? runtimeAccessError : null}
              onRetryAccess={() =>
                setPreviewAccessRetryNonce((nonce) => nonce + 1)
              }
              previewBootError={previewBootError}
              onRetryPreviewBoot={handleRetryPreviewBoot}
              publicAddress={build.publicAddress || null}
              variant="runtime"
              onOpenRuntimeIssueProjectFile={openRuntimeIssueProjectFile}
              onPreviewFrameLoad={handlePreviewFrameLoad}
            />
          ) : viewMode === 'preview' && draftSecretNotice ? (
            <button
              type="button"
              className={css`
                display: block;
                margin: 2rem auto;
                font-size: 1.5rem;
                cursor: pointer;
              `}
              onClick={() => handleViewModeChange('code')}
            >
              Open code
            </button>
          ) : viewMode === 'preview' ? (
            <PreviewStage
              audioMuted={previewAudioMuted}
              activePreviewFrame={activePreviewFrame}
              codeWorkspaceAvailable={codeWorkspaceAvailable}
              isOwner={isOwner}
              latestRuntimeObservationIssue={latestRuntimeObservationIssue}
              latestRuntimeObservationProjectFilePath={
                latestRuntimeObservationProjectFilePath
              }
              latestRuntimeObservationStackPreview={
                latestRuntimeObservationStackPreview
              }
              previewFrameMetaRef={previewFrameMetaRef}
              previewFrameReady={previewFrameReady}
              previewFrameSources={previewFrameSources}
              previewTransitioning={previewTransitioning}
              primaryIframeRef={primaryIframeRef}
              runtimePreviewFrameNonce={runtimePreviewFrameNonce}
              runtimePreviewFrameSrc={runtimePreviewFrameSrc}
              secondaryIframeRef={secondaryIframeRef}
              shouldMountRuntimePreviewFrame={shouldMountRuntimePreviewFrame}
              shouldShowRuntimePreviewStage={shouldShowRuntimePreviewStage}
              shouldShowWorkspacePreviewStage={shouldShowWorkspacePreviewStage}
              accessError={!workspacePreviewSrc ? workspaceAccessError : null}
              onRetryAccess={() =>
                setPreviewAccessRetryNonce((nonce) => nonce + 1)
              }
              previewBootError={previewBootError}
              onRetryPreviewBoot={handleRetryPreviewBoot}
              publicAddress={build.publicAddress || null}
              variant="workspace"
              lumineScene={lumineScene}
              onOpenRuntimeIssueProjectFile={openRuntimeIssueProjectFile}
              onPreviewFrameLoad={handlePreviewFrameLoad}
            />
          ) : viewMode === 'manual' ? (
            <AgentManualPaneLoader
              capabilitySnapshot={resolvedCapabilitySnapshot}
            />
          ) : viewMode === 'changes' ? (
            isShowingStreamingCode ? (
              <LiveCodeEditor
                files={displayedProjectFiles}
                persistedFileContentByPath={persistedFileContentByPath}
                activeFilePath={activeFilePath}
                following={streamingAutoFollowEnabledRef.current}
                onSelectFile={(path) => {
                  streamingAutoFollowEnabledRef.current = false;
                  setActiveFilePath(path);
                }}
              />
            ) : (
              <div
                data-testid="build-studio-changes-pane"
                className={css`
                  height: 100%;
                  min-height: 0;
                  display: flex;
                  flex-direction: column;
                  background: #ffffff;
                `}
              >
                {displayedProjectFiles.length > 0 ? (
                  <div
                    className={css`
                      display: flex;
                      align-items: center;
                      gap: 0.55rem;
                      padding: 0.7rem 1rem;
                      border-bottom: 1px solid var(--chat-panel-border, #e2e8f0);
                      background: #f8fafc;
                      overflow-x: auto;
                      flex-shrink: 0;
                    `}
                  >
                    {displayedProjectFiles.map((file) => {
                      const prevContent = hasUnsavedProjectFileChanges
                        ? (persistedFileContentByPath.get(file.path) ?? '')
                        : (previousFilesContentByPath[file.path] ??
                          persistedFileContentByPath.get(file.path) ??
                          '');
                      const changed = prevContent !== file.content;
                      return (
                        <button
                          key={file.path}
                          type="button"
                          onClick={() => setActiveFilePath(file.path)}
                          className={css`
                            padding: 0.42rem 0.9rem;
                            border-radius: 999px;
                            border: 1px solid
                              ${file.path === activeFile?.path
                                ? '#60a5fa'
                                : '#cbd5e1'};
                            background: ${file.path === activeFile?.path
                              ? '#eff6ff'
                              : '#ffffff'};
                            color: ${file.path === activeFile?.path
                              ? '#1d4ed8'
                              : '#334155'};
                            font-size: 1.2rem;
                            font-weight: 700;
                            cursor: pointer;
                            white-space: nowrap;
                          `}
                        >
                          {file.path.replace(/^\//, '')}
                          {changed ? ' •' : ''}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <div
                  className={css`
                    flex: 1 1 0;
                    min-height: 0;
                    height: 100%;
                    display: flex;
                    flex-direction: column;
                    overflow: hidden;
                  `}
                >
                  <SourceDiffView
                    previousCode={
                      activeFile
                        ? hasUnsavedProjectFileChanges
                          ? (persistedFileContentByPath.get(activeFile.path) ??
                            '')
                          : (previousFilesContentByPath[activeFile.path] ??
                            persistedFileContentByPath.get(activeFile.path) ??
                            '')
                        : ''
                    }
                    currentCode={activeFile?.content || ''}
                    filePath={activeFile?.path || '/index.html'}
                    previousLabel={
                      hasUnsavedProjectFileChanges
                        ? 'Saved version'
                        : 'Previous version'
                    }
                    currentLabel={
                      hasUnsavedProjectFileChanges
                        ? 'Unsaved edits'
                        : 'Current version'
                    }
                    emptyMessage="No file changes yet — edit a file or let Lumine build a preview to inspect changes here."
                  />
                </div>
              </div>
            )
          ) : (
            <CodeWorkspacePane
              displayedProjectFiles={displayedProjectFiles}
              projectExplorerEntries={projectExplorerEntries}
              selectedFolderPath={selectedFolderPath}
              folderMoveTargetPath={folderMoveTargetPath}
              newFilePath={newFilePath}
              activeFilePath={activeFilePath}
              activeFile={activeFile}
              renamePathInput={renamePathInput}
              isOwner={isOwner}
              isShowingStreamingCode={isShowingStreamingCode}
              hasUnsavedProjectFileChanges={hasUnsavedProjectFileChanges}
              savingProjectFiles={savingProjectFiles}
              downloadingProjectArchive={downloadingProjectArchive}
              projectFilesLocked={projectFilesLocked}
              projectFileError={projectFileError}
              projectFileSaveError={projectFileSaveError}
              maxProjectFileLines={maxProjectFileLines ?? 500}
              currentBuildRuntimeAssets={workspaceRuntimeAssets}
              streamingAutoFollowEnabled={streamingAutoFollowEnabledRef.current}
              persistedFileContentByPath={persistedFileContentByPath}
              onNewFilePathChange={setNewFilePath}
              onAddProjectFile={handleAddProjectFile}
              onOpenProjectFileUploadPicker={openProjectFileUploadPicker}
              onOpenProjectFolderImportPicker={openProjectFolderImportPicker}
              onOpenProjectAssetUploadPicker={openProjectAssetUploadPicker}
              onOpenRuntimeUploadsManager={() => {
                onOpenRuntimeUploadsManager?.();
              }}
              onFolderMoveTargetPathChange={setFolderMoveTargetPath}
              onMoveSelectedFolder={handleMoveSelectedFolder}
              onSelectFolder={handleSelectFolder}
              onToggleFolderCollapsed={toggleFolderCollapsed}
              onSelectFile={(path) => {
                if (isShowingStreamingCode) {
                  streamingAutoFollowEnabledRef.current = false;
                }
                setActiveFilePath(path);
                setSelectedFolderPath(null);
                setProjectFileError('');
                setProjectFileSaveError('');
              }}
              onDeleteProjectFile={handleDeleteProjectFile}
              onRenamePathInputChange={setRenamePathInput}
              onRenameOrMoveActiveFile={handleRenameOrMoveActiveFile}
              onSaveEditableProjectFiles={handleSaveEditableProjectFiles}
              onDownloadProjectArchive={handleDownloadProjectArchive}
              onDismissProjectFileError={() => {
                setProjectFileError('');
                setProjectFileSaveError('');
              }}
              onActiveFileContentChange={handleEditableFileContentChange}
            />
          )}
        </div>
        <GuestRestrictionBanner
          visible={
            guestRestrictionBannerVisible &&
            effectivePreviewHostVisible &&
            !isLandVisitTarget(build?.id, launchTarget)
          }
          userId={resolvedUserId}
          message={GUEST_RESTRICTION_BANNER_TEXT}
          onOpenSigninModal={onOpenSigninModal}
          onDismiss={() => setGuestRestrictionBannerVisible(false)}
        />
        {!runtimeOnly && (
          <VersionHistoryModal
            isOpen={historyOpen}
            loadingVersions={loadingVersions}
            versions={versions}
            restoringVersionId={restoringVersionId}
            restoreError={restoreError}
            onClose={() => setHistoryOpen(false)}
            onRestoreVersion={handleRestoreVersion}
          />
        )}
        {projectFileConfirmModal}
        {restoreVersionConfirmModal}
        {hostConfirmationModals}
        {canOpenInbox && landTrade && landTrade.viewerId === Number(resolvedUserId) && (
          <LandOfferEditor {...landTrade} onClose={(sent) => {
            landTrade.release(sent);
            setLandTrade(null);
          }} />
        )}
        {canOpenInbox && inbox && inbox.viewerId === Number(resolvedUserId) && (
          <WorldInbox {...inbox} onClose={() => setInbox(null)} />
        )}
        {isOfficialWorldHost && activeWorldTrade ? (
          <WorldTradeModalHost
            request={activeWorldTrade.request}
            onResolve={(result) => {
              const current = activeWorldTradeRef.current;
              activeWorldTradeRef.current = null;
              setActiveWorldTrade(null);
              current?.resolve(result);
            }}
          />
        ) : null}
        {activeInstance ? (
          <BuildInstanceOverlay
            parentTitle={String(build.title || '')}
            targetTitle={
              activeInstance.title ||
              String(activeInstance.build?.title || 'App')
            }
            loading={!activeInstance.build || !activeInstance.frameReady}
            onReturn={handleReturnClick}
          >
            {activeInstance.build ? (
              <PreviewPanel
                ref={instancePanelRef}
                key={activeInstance.sessionKey}
                className={instanceChildPanelClass}
                build={activeInstance.build}
                code={activeInstance.code}
                projectFiles={activeInstance.projectFiles}
                isOwner={false}
                runtimeOnly
                isInstance
                instanceEntryParams={activeInstance.params}
                onExitInstance={handleChildExitInstance}
                onEscapeInstance={handleChildEscapeInstance}
                onInstanceFrameReady={() =>
                  handleChildFrameReady(activeInstance.sessionKey)
                }
                appLifecycleSource={null}
                requireSignedPreviewAccess={false}
                runtimeHostVisible
                preventFrameSuspend
                audioMuted={previewAudioMuted}
                capabilitySnapshot={activeInstance.capabilitySnapshot}
                onReplaceCode={() => {}}
                onApplyRestoredProjectFiles={() => {}}
                onSaveProjectFiles={async () => ({ success: false })}
              />
            ) : null}
          </BuildInstanceOverlay>
        ) : null}
      </div>
    );
  }
);

PreviewPanel.displayName = 'PreviewPanel';

export default PreviewPanel;
