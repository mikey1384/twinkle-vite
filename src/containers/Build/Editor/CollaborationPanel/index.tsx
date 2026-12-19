import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import ProjectChannel from '~/components/Build/ProjectChannel';
import { useAppContext, useBuildContext, useKeyContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { mobileMaxWidth } from '~/constants/css';
import { getBuildWorkspacePath } from '~/helpers/buildNavigationHelpers';
import { useContributionInviteStatusUpdater } from '~/helpers/hooks/useContributionInviteStatusUpdater';
import { normalizeBuildCollaborationMode } from '~/helpers/buildProjectHelpers';
import BranchMainUpdateNotice from '../BranchMainUpdateNotice';
import BranchSubmitToOwnerPanel from '../BranchSubmitToOwnerPanel';
import { getBranchSubmitToOwnerTarget } from '~/helpers/branchSubmitToOwnerHelpers';
import ContributionDetail from './ContributionDetail';
import Forum from './Forum';
import OwnerContributionsPanel from './OwnerContributionsPanel';
import OwnerTeamPanel from './OwnerTeamPanel';
import Toolbar from './Toolbar';
import {
  UPDATE_FROM_MAIN_CONFLICT_MARKERS_MESSAGE,
  canClearConflictMarkerActionError,
  getContributionConflictMarkerPaths,
  stringArraysEqual
} from './helpers/collaborationConflicts';
import {
  compareBuildForumActivityPositions,
  normalizePanelForumThreadId,
  normalizePanelScrollTop,
  parseBuildForumActivityPosition
} from './helpers/panelState';
import {
  createRuntimeAssetTransferOperationId,
  normalizeRuntimeAssetTransferProgressPayload,
  type RuntimeAssetTransferProgressPayload
} from '../helpers/runtimeAssetTransferProgress';
import { isBuildContributionOwnerReview } from '../helpers/branches';
import type {
  BuildCollaborationMode,
  BuildCollaborationRequest,
  BuildContributionAccess,
  BuildContributionFileDiff,
  BuildContributionStatus,
  BuildContributorInvite,
  BuildForumActivityPosition,
  BuildForumReply,
  BuildForumThread,
  BuildLike,
  CollaborationPanelProps
} from './types';
import { SITE_NAME } from '~/constants/siteBrand';

const panelClass = css`
  border-bottom: 1px solid var(--ui-border);
  background: #fff;
  padding: 0.65rem 1.8rem;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.8rem 1rem;
  }
`;

const embeddedPanelClass = css`
  height: 100%;
  min-height: 0;
  overflow: hidden;
  border-bottom: 0;
  padding: 0.85rem;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
`;

const expandedBodyClass = css`
  border-top: 1px solid rgba(148, 163, 184, 0.28);
  padding-top: 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-height: 0;
  overflow: auto;
`;

const embeddedBodyStackClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  height: 100%;
  min-height: 0;
`;

const studioProjectChannelCardClass = css`
  display: flex;
  flex-direction: column;
  height: clamp(360px, 60vh, 620px);
  min-height: 340px;
  border: 1px solid var(--chat-panel-border, #e2e8f0);
  border-radius: 12px;
  overflow: hidden;
  flex-shrink: 0;
`;

const studioEmbeddedProjectChannelCardClass = css`
  display: flex;
  flex-direction: column;
  flex: 0 0 auto;
  min-width: 0;
  width: 100%;
`;

const splitClass = css`
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
`;

export default function CollaborationPanel({
  build,
  embedded = false,
  isOwner,
  onBuildPatch,
  onBuildReload,
  onContributionBranchCreated,
  onCanonicalMerge,
  onVersionProjectFilesUpdate,
  onAcceptedContributorCountChange,
  onBeforeContributionAction,
  onAskLumineToResolveConflicts,
  mainUpdateNoticeControl,
  lumineRunActive = false,
  projectLumineFixControl,
  onOpenCollaborationSettings,
  initialScrollTop = 0,
  onScrollTopChange,
  initialSelectedForumThreadId = 0,
  onSelectedForumThreadChange,
  onProjectChannelArtifactVersionUpdated,
  onInspectProjectChannelPreview,
  onInspectProjectChannelDiff,
  onWatchProjectChannelLumineCode,
  onProjectChannelLinked,
  hideProjectChannel = false,
  archivedForumModalOnly = false,
  onCloseArchivedForumModal
}: CollaborationPanelProps) {
  const navigate = useNavigate();
  const [archivedForumModalShown, setArchivedForumModalShown] = useState(false);
  const userId = useKeyContext((v) => v.myState.userId);
  const isContributionFork =
    normalizeContributionStatus(build.contributionStatus) !== 'none';
  const rootBuildId = isContributionFork
    ? Number(build.contributionRootBuildId || 0)
    : Number(build.id || 0);
  const contributionBuildId = isContributionFork ? Number(build.id || 0) : 0;
  const updateBuildCollaboration = useAppContext(
    (v) => v.requestHelpers.updateBuildCollaboration
  );
  const loadBuildContributions = useAppContext(
    (v) => v.requestHelpers.loadBuildContributions
  );
  const loadBuildContributors = useAppContext(
    (v) => v.requestHelpers.loadBuildContributors
  );
  const loadBuildCollaborationRequests = useAppContext(
    (v) => v.requestHelpers.loadBuildCollaborationRequests
  );
  const acceptBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.acceptBuildCollaborationRequest
  );
  const rejectBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.rejectBuildCollaborationRequest
  );
  const hideBuildCollaborationRequest = useAppContext(
    (v) => v.requestHelpers.hideBuildCollaborationRequest
  );
  const revokeBuildContributor = useAppContext(
    (v) => v.requestHelpers.revokeBuildContributor
  );
  const loadBuildContribution = useAppContext(
    (v) => v.requestHelpers.loadBuildContribution
  );
  const mergeBuildContribution = useAppContext(
    (v) => v.requestHelpers.mergeBuildContribution
  );
  const replaceMainWithBuildContribution = useAppContext(
    (v) => v.requestHelpers.replaceMainWithBuildContribution
  );
  const updateBuildContributionFromMain = useAppContext(
    (v) => v.requestHelpers.updateBuildContributionFromMain
  );
  const completeBuildContributionMerge = useAppContext(
    (v) => v.requestHelpers.completeBuildContributionMerge
  );
  const loadBuildContributionForumThreads = useAppContext(
    (v) => v.requestHelpers.loadBuildContributionForumThreads
  );
  const createBuildContributionForumThread = useAppContext(
    (v) => v.requestHelpers.createBuildContributionForumThread
  );
  const loadBuildContributionForumThread = useAppContext(
    (v) => v.requestHelpers.loadBuildContributionForumThread
  );
  const createBuildContributionForumReply = useAppContext(
    (v) => v.requestHelpers.createBuildContributionForumReply
  );
  const deleteBuildContributionForumThread = useAppContext(
    (v) => v.requestHelpers.deleteBuildContributionForumThread
  );
  const deleteBuildContributionForumReply = useAppContext(
    (v) => v.requestHelpers.deleteBuildContributionForumReply
  );
  const likeBuildContributionForumThread = useAppContext(
    (v) => v.requestHelpers.likeBuildContributionForumThread
  );
  const likeBuildContributionForumReply = useAppContext(
    (v) => v.requestHelpers.likeBuildContributionForumReply
  );
  const forumViewerKey = getBuildForumViewerKey(userId);
  const buildWorkspaceForumCache = useBuildContext((v) => {
    const forumCache =
      v.state.buildWorkspaceUi[String(build.id)]?.forumCache || null;
    return isBuildForumCacheForViewer(forumCache, forumViewerKey)
      ? forumCache
      : null;
  });
  const forumInvalidationVersion = useBuildContext((v) =>
    Number(v.state.forumInvalidationVersions[String(rootBuildId)] || 0)
  );
  const cacheBuildWorkspaceForumThreads = useBuildContext(
    (v) => v.actions.onSetBuildWorkspaceForumThreads
  );
  const cacheBuildWorkspaceForumThreadDetail = useBuildContext(
    (v) => v.actions.onSetBuildWorkspaceForumThreadDetail
  );
  const removeCachedBuildWorkspaceForumThread = useBuildContext(
    (v) => v.actions.onRemoveBuildWorkspaceForumThread
  );
  const clearCachedBuildWorkspaceForumCache = useBuildContext(
    (v) => v.actions.onClearBuildWorkspaceForumCache
  );
  const applyContributionInviteStatus = useContributionInviteStatusUpdater();

  const canModerateForum = isOwner && !isContributionFork;
  const isRootOwner =
    Number(build.rootBuildUserId || 0) === Number(userId || 0);
  const forumScopeKey = getBuildForumScopeKey({
    contributionBuildId,
    scope: !isContributionFork ? 'all' : 'branch'
  });
  const forumScopeIdentity = getBuildForumScopeIdentity({
    buildId: build.id,
    viewerKey: forumViewerKey,
    scopeKey: forumScopeKey
  });
  const initialForumThreadId = normalizePanelForumThreadId(
    initialSelectedForumThreadId
  );
  const cachedForumThreads = getCachedForumThreads(
    buildWorkspaceForumCache,
    forumScopeKey
  );
  const forumScopeCached = hasCachedForumScope(
    buildWorkspaceForumCache,
    forumScopeKey
  );
  const canShowPanel = isOwner || isContributionFork || embedded;
  const [collaborationMode, setCollaborationMode] =
    useState<BuildCollaborationMode>(
      normalizeBuildCollaborationMode(build.collaborationMode)
    );
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [contributors, setContributors] = useState<BuildContributorInvite[]>(
    []
  );
  const [collaborationRequests, setCollaborationRequests] = useState<
    BuildCollaborationRequest[]
  >([]);
  const [showHiddenCollaborationRequests, setShowHiddenCollaborationRequests] =
    useState(false);
  const [loadingCollaborationRequests, setLoadingCollaborationRequests] =
    useState(false);
  const [contributions, setContributions] = useState<BuildLike[]>([]);
  const [loadingContributions, setLoadingContributions] = useState(false);
  const [selectedContributionId, setSelectedContributionId] = useState(0);
  const [selectedContribution, setSelectedContribution] =
    useState<BuildLike | null>(null);
  const [changedFiles, setChangedFiles] = useState<BuildContributionFileDiff[]>(
    []
  );
  const [branchRootDrifted, setBranchRootDrifted] = useState(false);
  const [selectedPaths, setSelectedPaths] = useState<string[]>([]);
  const [previewPath, setPreviewPath] = useState('');
  const [actionLoading, setActionLoading] = useState('');
  const [actionError, setActionError] = useState('');
  const [runtimeAssetTransferProgress, setRuntimeAssetTransferProgress] =
    useState<RuntimeAssetTransferProgressPayload | null>(null);
  const runtimeAssetTransferOperationIdRef = useRef('');
  const [replaceMainConfirmShown, setReplaceMainConfirmShown] = useState(false);
  const [conflictMarkerPaths, setConflictMarkerPaths] = useState<string[]>([]);
  const [requestActionError, setRequestActionError] = useState('');
  const [forumThreads, setForumThreads] = useState<BuildForumThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<BuildForumThread | null>(
    null
  );
  const [threadReplies, setThreadReplies] = useState<BuildForumReply[]>([]);
  const forumThreadsRef = useRef<BuildForumThread[]>([]);
  const selectedThreadRef = useRef<BuildForumThread | null>(null);
  const threadRepliesRef = useRef<BuildForumReply[]>([]);
  const [threadTitleInput, setThreadTitleInput] = useState('');
  const [threadBodyInput, setThreadBodyInput] = useState('');
  const [replyInput, setReplyInput] = useState('');
  const [replyTarget, setReplyTarget] = useState<BuildForumReply | null>(null);
  const [recentlyCreatedForumThreadId, setRecentlyCreatedForumThreadId] =
    useState(0);
  const embeddedScrollRef = useRef<HTMLDivElement | null>(null);
  const restoreScrollKeyRef = useRef('');
  const initialScrollTopRef = useRef(initialScrollTop);
  const onScrollTopChangeRef = useRef(onScrollTopChange);
  const initialSelectedForumThreadIdRef = useRef(
    normalizePanelForumThreadId(initialSelectedForumThreadId)
  );
  const onSelectedForumThreadChangeRef = useRef(onSelectedForumThreadChange);
  const scrollSaveTimeoutRef = useRef<number | null>(null);
  const recentlyCreatedForumThreadTimeoutRef = useRef<number | null>(null);
  const pendingScrollTopRef = useRef<number | null>(null);
  const pendingForumThreadLoadRef = useRef(0);
  const activeForumScopeIdentityRef = useRef(forumScopeIdentity);
  const lastHydratedForumScopeIdentityRef = useRef(forumScopeIdentity);
  const confirmedForumScopeIdentityRef = useRef('');
  const lastRefreshedForumScopeIdentityRef = useRef('');
  const lastRefreshedForumThreadIdentityRef = useRef('');
  const lastHandledForumInvalidationVersionRef = useRef(
    forumInvalidationVersion
  );
  const forumScopeMutationVersionsRef = useRef<Record<string, number>>({});
  const forumThreadMutationVersionsRef = useRef<Record<string, number>>({});
  const lastSavedScrollTopRef = useRef(
    normalizePanelScrollTop(initialScrollTop)
  );
  initialScrollTopRef.current = initialScrollTop;
  onScrollTopChangeRef.current = onScrollTopChange;
  initialSelectedForumThreadIdRef.current = normalizePanelForumThreadId(
    initialSelectedForumThreadId
  );
  onSelectedForumThreadChangeRef.current = onSelectedForumThreadChange;
  const [forumLoading, setForumLoading] = useState(false);
  const [forumActionLoading, setForumActionLoading] = useState('');
  const [forumError, setForumError] = useState('');
  const [panelExpanded, setPanelExpanded] = useState(false);
  const contentExpanded = embedded || panelExpanded;
  const forumRendered = Boolean(
    canShowPanel &&
    contentExpanded &&
    (embedded || !isOwner || isContributionFork || !selectedContribution)
  );
  const forumRenderedRef = useRef(forumRendered);
  const panelMountedRef = useRef(false);
  const previousForumRenderedRef = useRef(forumRendered);
  const forumActivityPositionByScopeRef = useRef<
    Record<string, BuildForumActivityPosition>
  >({});
  const lastMarkedForumPositionByScopeRef = useRef<
    Record<string, BuildForumActivityPosition>
  >({});
  const forumMarkInFlightByScopeRef = useRef<
    Record<string, BuildForumActivityPosition>
  >({});
  const selectedPreviewFile = useMemo(
    () => changedFiles.find((file) => file.path === previewPath) || null,
    [changedFiles, previewPath]
  );
  const projectFileConflictMarkerPaths = useMemo(
    () => getContributionConflictMarkerPaths(build.projectFiles),
    [build.projectFiles]
  );
  const changedFileConflictPaths = useMemo(
    () =>
      changedFiles
        .filter((file) => file.mergeStatus === 'conflict')
        .map((file) => file.path),
    [changedFiles]
  );
  const activeConflictMarkerPaths =
    conflictMarkerPaths.length > 0
      ? conflictMarkerPaths
      : changedFileConflictPaths;
  const rootConflictMarkerPaths =
    projectFileConflictMarkerPaths.length > 0
      ? projectFileConflictMarkerPaths
      : isOwner && !isContributionFork
        ? conflictMarkerPaths
        : [];
  const conflictMarkerPathsForLumine =
    isOwner && !isContributionFork
      ? rootConflictMarkerPaths
      : activeConflictMarkerPaths;
  const reviewContributions = useMemo(
    () =>
      contributions.filter((contribution) => {
        const status = normalizeContributionStatus(
          contribution.contributionStatus
        );
        return status !== 'none';
      }),
    [contributions]
  );
  const acceptedContributorCount = useMemo(
    () =>
      contributors.filter(
        (contributor) => Number(contributor.acceptedAt || 0) > 0
      ).length,
    [contributors]
  );
  activeForumScopeIdentityRef.current = forumScopeIdentity;
  const canInviteContributors = true;
  const contributorsCardShown = true;
  const ownerCollaborationIdentity = `${rootBuildId}:${Number(
    userId || 0
  )}:${isOwner && !isContributionFork ? 'owner' : 'other'}`;
  const collaborationRequestViewIdentity = `${ownerCollaborationIdentity}:${
    showHiddenCollaborationRequests ? 'hidden' : 'visible'
  }`;
  const activeOwnerCollaborationIdentityRef = useRef(
    ownerCollaborationIdentity
  );
  const activeCollaborationRequestViewIdentityRef = useRef(
    collaborationRequestViewIdentity
  );
  const contributorLoadSequenceRef = useRef(0);
  const collaborationRequestLoadSequenceRef = useRef(0);
  activeOwnerCollaborationIdentityRef.current = ownerCollaborationIdentity;
  activeCollaborationRequestViewIdentityRef.current =
    collaborationRequestViewIdentity;

  useEffect(() => {
    panelMountedRef.current = true;
    return () => {
      panelMountedRef.current = false;
      forumRenderedRef.current = false;
    };
  }, []);

  useEffect(() => {
    forumRenderedRef.current = forumRendered;
  }, [forumRendered]);

  useEffect(() => {
    setCollaborationMode(
      normalizeBuildCollaborationMode(build.collaborationMode)
    );
  }, [build.collaborationMode]);

  useEffect(() => {
    function handleRuntimeAssetTransferProgress(payload: any) {
      const progress = normalizeRuntimeAssetTransferProgressPayload(payload);
      if (
        !progress ||
        progress.operationId !== runtimeAssetTransferOperationIdRef.current
      ) {
        return;
      }
      setRuntimeAssetTransferProgress(progress);
    }

    socket.on(
      'build_runtime_asset_transfer_progress',
      handleRuntimeAssetTransferProgress
    );
    return () => {
      socket.off(
        'build_runtime_asset_transfer_progress',
        handleRuntimeAssetTransferProgress
      );
    };
  }, []);

  useEffect(() => {
    function handleLumineFixUpdated(payload: any) {
      if (Number(payload?.rootBuildId || 0) !== rootBuildId) return;
      const contribution =
        payload?.contribution && typeof payload.contribution === 'object'
          ? payload.contribution
          : null;
      const contributionId = Number(contribution?.id || 0);
      if (!contributionId) return;
      setContributions((current) =>
        current.map((entry) =>
          Number(entry.id) === contributionId
            ? { ...entry, ...contribution }
            : entry
        )
      );
      setSelectedContribution((current) =>
        Number(current?.id || 0) === contributionId
          ? { ...(current as BuildLike), ...contribution }
          : current
      );
    }

    socket.on('build_contribution_lumine_fix_updated', handleLumineFixUpdated);
    return () => {
      socket.off(
        'build_contribution_lumine_fix_updated',
        handleLumineFixUpdated
      );
    };
  }, [rootBuildId]);

  const collaborationEventRef = useRef<(payload: any) => void>(() => {});
  collaborationEventRef.current = (payload: any) => {
    if (Number(payload?.buildId || 0) !== Number(rootBuildId || 0)) return;
    const isMyLeave =
      payload?.inviteStatus === 'left' &&
      Number(payload?.invite?.userId || 0) === Number(userId || 0);
    if (isMyLeave && !isRootOwner) {
      applyContributionInviteStatus({
        invite: payload?.invite,
        inviteId: Number(payload?.invite?.id || payload?.inviteId || 0),
        status: 'left',
        eventTimeMs: Number(payload?.eventTimeMs || Date.now())
      });
      navigate('/build', {
        state: { buildTeamLeaveMessage: 'You left the team.' }
      });
      return;
    }
    const transferredBranchIds = Array.isArray(payload?.transferredBranchIds)
      ? payload.transferredBranchIds
          .map((branchId: any) => Number(branchId || 0))
          .filter(
            (branchId: number) => Number.isFinite(branchId) && branchId > 0
          )
      : [];
    if (
      isRootOwner &&
      isContributionFork &&
      transferredBranchIds.includes(Number(build.id || 0))
    ) {
      void onBuildReload?.();
      return;
    }
    if (isOwner && !isContributionFork) {
      void reloadContributors();
      void reloadCollaborationRequests(showHiddenCollaborationRequests);
      if (!embedded) {
        void reloadContributions();
      }
    }
  };
  useEffect(() => {
    function handleCollaborationUpdated(payload: any) {
      collaborationEventRef.current(payload);
    }
    socket.on('build_collaboration_updated', handleCollaborationUpdated);
    return () => {
      socket.off('build_collaboration_updated', handleCollaborationUpdated);
    };
  }, []);

  useEffect(() => {
    if (!Array.isArray(build.projectFiles)) return;
    setConflictMarkerPaths((currentPaths) =>
      stringArraysEqual(currentPaths, projectFileConflictMarkerPaths)
        ? currentPaths
        : projectFileConflictMarkerPaths
    );
    if (projectFileConflictMarkerPaths.length > 0) return;
    setActionError((currentError) =>
      canClearConflictMarkerActionError(currentError) ? '' : currentError
    );
  }, [build.projectFiles, projectFileConflictMarkerPaths]);

  useEffect(() => {
    if (!canShowPanel) return;
    if (isOwner && !isContributionFork) {
      if (!embedded) {
        void reloadContributions();
      }
      void reloadCollaborationRequests(showHiddenCollaborationRequests);
      void reloadContributors();
    }
    if (isContributionFork && rootBuildId && contributionBuildId) {
      setSelectedContributionId(contributionBuildId);
      void reloadContributionDetail(contributionBuildId);
    }
    // request helpers are stable context helpers; do not include them in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build.id,
    canShowPanel,
    contributionBuildId,
    embedded,
    isContributionFork,
    isOwner,
    rootBuildId,
    showHiddenCollaborationRequests,
    userId
  ]);

  useEffect(() => {
    if (!canShowPanel) return;
    const forumScopeChanged =
      lastHydratedForumScopeIdentityRef.current !== forumScopeIdentity;
    lastHydratedForumScopeIdentityRef.current = forumScopeIdentity;
    if (forumScopeChanged) {
      setForumLoading(false);
      setForumActionLoading('');
      setForumError('');
    }
    if (isContributionFork && (!rootBuildId || !contributionBuildId)) {
      if (forumScopeChanged) {
        replaceForumThreadsFromCache([]);
        clearSelectedForumThread();
        setReplyTarget(null);
      }
      return;
    }
    if (!forumScopeCached) {
      if (
        forumScopeChanged ||
        forumThreadsRef.current.length > 0 ||
        selectedThreadRef.current
      ) {
        replaceForumThreadsFromCache([]);
        clearSelectedForumThread();
        setReplyTarget(null);
      }
      refreshForumScopeFromServer();
      return;
    }
    const forumScopeAccessConfirmed =
      confirmedForumScopeIdentityRef.current === forumScopeIdentity;
    if (!forumScopeAccessConfirmed) {
      if (
        forumScopeChanged ||
        forumThreadsRef.current.length > 0 ||
        selectedThreadRef.current
      ) {
        replaceForumThreadsFromCache([]);
        clearSelectedForumThread();
        setReplyTarget(null);
      }
      refreshForumScopeFromServer();
      return;
    }
    replaceForumThreadsFromCache(cachedForumThreads);
    if (initialForumThreadId > 0) {
      const cachedThreadDetail = getCachedForumThreadDetail(
        buildWorkspaceForumCache,
        initialForumThreadId
      );
      if (cachedThreadDetail) {
        replaceSelectedThreadFromCache(
          cachedThreadDetail.thread,
          cachedThreadDetail.replies
        );
        setReplyTarget(null);
        refreshForumThreadFromServer(initialForumThreadId);
        refreshForumScopeFromServer();
        return;
      }
      if (
        forumScopeChanged ||
        (pendingForumThreadLoadRef.current !== initialForumThreadId &&
          Number(selectedThreadRef.current?.id || 0) !== initialForumThreadId)
      ) {
        void handleOpenForumThread(initialForumThreadId, {
          persistSelection: false
        });
      }
      refreshForumScopeFromServer();
      return;
    }
    if (forumScopeChanged || selectedThreadRef.current) {
      clearSelectedForumThread();
      setReplyTarget(null);
    }
    refreshForumScopeFromServer();
    // request helpers are stable context helpers; do not include them in deps.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    build.id,
    canShowPanel,
    contributionBuildId,
    forumScopeCached,
    forumScopeIdentity,
    initialForumThreadId,
    isContributionFork,
    rootBuildId
  ]);

  useEffect(() => {
    const wasRendered = previousForumRenderedRef.current;
    previousForumRenderedRef.current = forumRendered;
    if (!forumRendered || wasRendered) return;
    const position =
      forumActivityPositionByScopeRef.current[forumScopeIdentity];
    if (position) {
      void acknowledgeForumScopeViewed({
        contributionBuildId: isContributionFork ? contributionBuildId : 0,
        position,
        scope: isContributionFork ? undefined : 'all',
        scopeIdentity: forumScopeIdentity
      });
      return;
    }
    refreshForumScopeFromServer({ force: true });
    // request helpers and context actions are stable; do not include them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contributionBuildId,
    forumRendered,
    forumScopeIdentity,
    isContributionFork,
    rootBuildId
  ]);

  useEffect(() => {
    if (!forumRendered) return;
    const position =
      forumActivityPositionByScopeRef.current[forumScopeIdentity];
    if (!position) return;
    void acknowledgeForumScopeViewed({
      contributionBuildId: isContributionFork ? contributionBuildId : 0,
      position,
      scope: isContributionFork ? undefined : 'all',
      scopeIdentity: forumScopeIdentity
    });
    // Run after the Forum's thread state commits, so a newly hydrated position
    // cannot be acknowledged before the Forum containing it is rendered.
    // Request helpers and context actions are stable; do not include them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    contributionBuildId,
    forumRendered,
    forumScopeIdentity,
    forumThreads,
    isContributionFork,
    rootBuildId
  ]);

  useEffect(() => {
    if (
      !canShowPanel ||
      lastHandledForumInvalidationVersionRef.current ===
        forumInvalidationVersion
    ) {
      return;
    }
    lastHandledForumInvalidationVersionRef.current = forumInvalidationVersion;
    markForumScopeMutated();
    refreshForumScopeFromServer({ force: true });
    const selectedThreadId = Number(selectedThreadRef.current?.id || 0);
    if (selectedThreadId > 0) {
      markForumThreadMutated(selectedThreadId);
      refreshForumThreadFromServer(selectedThreadId, { force: true });
    }
    // request helpers and context actions are stable; do not include them.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canShowPanel, forumInvalidationVersion, forumScopeIdentity]);

  useEffect(() => {
    if (!embedded) return;
    const scrollTop = normalizePanelScrollTop(initialScrollTopRef.current);
    const restoreKey = [
      build.id,
      forumThreads.length,
      selectedThread?.id || 0,
      threadReplies.length,
      collaborationRequests.length,
      contributors.length
    ].join(':');
    if (restoreScrollKeyRef.current === restoreKey) return;
    restoreScrollKeyRef.current = restoreKey;
    const frame = window.requestAnimationFrame(() => {
      const container = embeddedScrollRef.current;
      if (!container) return;
      container.scrollTo({ top: scrollTop, left: 0, behavior: 'auto' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    build.id,
    collaborationRequests.length,
    contributors.length,
    embedded,
    forumThreads.length,
    selectedThread?.id,
    threadReplies.length
  ]);

  useEffect(() => {
    return () => {
      if (scrollSaveTimeoutRef.current !== null) {
        window.clearTimeout(scrollSaveTimeoutRef.current);
        scrollSaveTimeoutRef.current = null;
      }
      if (recentlyCreatedForumThreadTimeoutRef.current !== null) {
        window.clearTimeout(recentlyCreatedForumThreadTimeoutRef.current);
        recentlyCreatedForumThreadTimeoutRef.current = null;
      }
      const pendingScrollTop = pendingScrollTopRef.current;
      pendingScrollTopRef.current = null;
      if (pendingScrollTop !== null) {
        commitScrollTop(pendingScrollTop);
      }
    };
  }, []);

  function handleEmbeddedScroll(event: React.UIEvent<HTMLDivElement>) {
    scheduleScrollTopSave(event.currentTarget.scrollTop || 0);
  }

  function scheduleScrollTopSave(scrollTop: number) {
    pendingScrollTopRef.current = scrollTop;
    if (scrollSaveTimeoutRef.current !== null) {
      window.clearTimeout(scrollSaveTimeoutRef.current);
    }
    scrollSaveTimeoutRef.current = window.setTimeout(() => {
      scrollSaveTimeoutRef.current = null;
      const pendingScrollTop = pendingScrollTopRef.current;
      pendingScrollTopRef.current = null;
      if (pendingScrollTop !== null) {
        commitScrollTop(pendingScrollTop);
      }
    }, 160);
  }

  function commitScrollTop(scrollTop: number) {
    const normalizedScrollTop = normalizePanelScrollTop(scrollTop);
    if (lastSavedScrollTopRef.current === normalizedScrollTop) return;
    lastSavedScrollTopRef.current = normalizedScrollTop;
    onScrollTopChangeRef.current?.(normalizedScrollTop);
  }

  function commitSelectedForumThreadId(threadId: number) {
    onSelectedForumThreadChangeRef.current?.(
      normalizePanelForumThreadId(threadId)
    );
  }

  function refreshForumScopeFromServer(options: { force?: boolean } = {}) {
    if (
      !options.force &&
      lastRefreshedForumScopeIdentityRef.current === forumScopeIdentity
    ) {
      return;
    }
    lastRefreshedForumScopeIdentityRef.current = forumScopeIdentity;
    void reloadForumThreads(isContributionFork ? contributionBuildId : 0);
  }

  function refreshForumThreadFromServer(
    threadId: number,
    options: { force?: boolean } = {}
  ) {
    const threadRefreshIdentity = getBuildForumThreadRefreshIdentity({
      scopeIdentity: forumScopeIdentity,
      threadId
    });
    if (
      !options.force &&
      lastRefreshedForumThreadIdentityRef.current === threadRefreshIdentity
    ) {
      return;
    }
    lastRefreshedForumThreadIdentityRef.current = threadRefreshIdentity;
    void handleOpenForumThread(threadId, {
      onlyIfSelected: true,
      persistSelection: false,
      showLoading: false
    });
  }

  function getForumScopeMutationVersion(scopeIdentity = forumScopeIdentity) {
    return Number(forumScopeMutationVersionsRef.current[scopeIdentity] || 0);
  }

  function markForumScopeMutated(scopeIdentity = forumScopeIdentity) {
    forumScopeMutationVersionsRef.current[scopeIdentity] =
      getForumScopeMutationVersion(scopeIdentity) + 1;
  }

  function getForumThreadMutationVersion(threadId: number) {
    const threadKey = getBuildForumThreadMutationKey(threadId);
    return Number(forumThreadMutationVersionsRef.current[threadKey] || 0);
  }

  function markForumThreadMutated(threadId: number) {
    const threadKey = getBuildForumThreadMutationKey(threadId);
    forumThreadMutationVersionsRef.current[threadKey] =
      getForumThreadMutationVersion(threadId) + 1;
  }

  function replaceForumThreadsFromServer(
    nextThreads: BuildForumThread[],
    nextScopeKey = forumScopeKey
  ) {
    replaceForumThreadsFromCache(nextThreads);
    cacheBuildWorkspaceForumThreads({
      buildId: build.id,
      viewerKey: forumViewerKey,
      scopeKey: nextScopeKey,
      threads: nextThreads
    });
  }

  function replaceForumThreadsFromMutation(nextThreads: BuildForumThread[]) {
    replaceForumThreadsFromCache(nextThreads);
    refreshForumScopeFromServer({ force: true });
  }

  function replaceForumThreadsFromCache(nextThreads: BuildForumThread[]) {
    forumThreadsRef.current = nextThreads;
    setForumThreads(nextThreads);
  }

  function replaceSelectedThreadFromServer(
    nextThread: BuildForumThread | null,
    nextReplies: BuildForumReply[]
  ) {
    replaceSelectedThreadFromCache(nextThread, nextReplies);
    if (!nextThread) return;
    cacheBuildWorkspaceForumThreadDetail({
      buildId: build.id,
      viewerKey: forumViewerKey,
      thread: nextThread,
      replies: nextReplies
    });
  }

  function replaceSelectedThreadFromCache(
    nextThread: BuildForumThread | null,
    nextReplies: BuildForumReply[]
  ) {
    selectedThreadRef.current = nextThread;
    threadRepliesRef.current = nextReplies;
    setSelectedThread(nextThread);
    setThreadReplies(nextReplies);
  }

  function clearSelectedForumThread() {
    replaceSelectedThreadFromCache(null, []);
  }

  function clearForumStateAfterDeniedAccess() {
    if (confirmedForumScopeIdentityRef.current === forumScopeIdentity) {
      confirmedForumScopeIdentityRef.current = '';
    }
    replaceForumThreadsFromCache([]);
    clearSelectedForumThread();
    setReplyTarget(null);
    commitSelectedForumThreadId(0);
    clearCachedBuildWorkspaceForumCache({
      buildId: build.id,
      viewerKey: forumViewerKey
    });
  }

  function appendForumReplyFromServer(nextReply: BuildForumReply) {
    const replyId = Number(nextReply?.id || 0);
    if (!replyId) {
      const nextReplies = [...threadRepliesRef.current, nextReply];
      threadRepliesRef.current = nextReplies;
      setThreadReplies(nextReplies);
      return;
    }
    let replyExists = false;
    const nextReplies = threadRepliesRef.current.map((reply) => {
      if (Number(reply?.id || 0) !== replyId) return reply;
      replyExists = true;
      return nextReply;
    });
    if (!replyExists) {
      nextReplies.push(nextReply);
    }
    threadRepliesRef.current = nextReplies;
    setThreadReplies(nextReplies);
  }

  function patchForumThreadInCurrentList(nextThread: BuildForumThread) {
    const nextThreadId = Number(nextThread.id || 0);
    if (!nextThreadId) return;
    const nextThreads = forumThreadsRef.current.map((thread) =>
      Number(thread.id || 0) === nextThreadId ? nextThread : thread
    );
    replaceForumThreadsFromCache(nextThreads);
  }

  if (!canShowPanel) return null;

  if (archivedForumModalOnly) {
    return (
      <Modal
        modalKey="ArchivedBuildForumModal"
        isOpen
        size="lg"
        title="Archived Build Forum (Read-Only)"
        closeOnBackdropClick
        onClose={() => onCloseArchivedForumModal?.()}
        footer={
          <Button
            variant="ghost"
            onClick={() => onCloseArchivedForumModal?.()}
          >
            Close
          </Button>
        }
      >
        <div style={{ width: '100%', textAlign: 'left' }}>{renderForum()}</div>
      </Modal>
    );
  }

  const canonicalArchivedForumCount = Math.max(
    Number((build as any).archivedForumThreadCount || 0),
    forumThreads.length
  );

  return (
    <>
      <section
        className={
          embedded ? `${panelClass} ${embeddedPanelClass}` : panelClass
        }
      >
        <Toolbar
          collaborationMode={collaborationMode}
          contributionStatus={build.contributionStatus}
          embedded={embedded}
          forumThreadCount={canonicalArchivedForumCount}
          onOpenArchivedForum={
            canonicalArchivedForumCount > 0
              ? () => setArchivedForumModalShown(true)
              : undefined
          }
          isContributionFork={isContributionFork}
          isOwner={isOwner}
          panelExpanded={panelExpanded}
          reviewContributionCount={reviewContributions.length}
          savingSettings={savingSettings}
          settingsError={settingsError}
          onCollaborationModeChange={setCollaborationMode}
          onSaveSettings={handleSaveSettings}
          onToggleExpanded={() => setPanelExpanded((current) => !current)}
        />

        {contentExpanded ? (
          <div
            ref={embedded ? embeddedScrollRef : undefined}
            className={expandedBodyClass}
            onScroll={embedded ? handleEmbeddedScroll : undefined}
          >
            {embedded ? (
              renderEmbeddedBody()
            ) : (
              <>
                {isOwner && !isContributionFork ? (
                  <>
                    {renderOwnerTeamPanel({ showPrompt: false })}
                    {renderProjectChannel()}
                    {renderOwnerContributions(false)}
                  </>
                ) : (
                  <div className={splitClass}>{renderProjectChannel()}</div>
                )}
              </>
            )}
          </div>
        ) : null}
      </section>
      {archivedForumModalShown ? (
        <Modal
          modalKey="ArchivedBuildForumModal"
          isOpen
          size="lg"
          title="Archived Build Forum (Read-Only)"
          closeOnBackdropClick
          onClose={() => setArchivedForumModalShown(false)}
          footer={
            <Button
              variant="ghost"
              onClick={() => setArchivedForumModalShown(false)}
            >
              Close
            </Button>
          }
        >
          <div style={{ width: '100%', textAlign: 'left' }}>
            {renderForum()}
          </div>
        </Modal>
      ) : null}
      {replaceMainConfirmShown ? (
        <ConfirmModal
          title="Replace Main?"
          descriptionFontSize="1.1rem"
          confirmButtonColor="orange"
          confirmButtonLabel="Replace Main"
          onHide={() =>
            actionLoading ? null : setReplaceMainConfirmShown(false)
          }
          onConfirm={handleReplaceMainWithContribution}
          description={
            <div
              style={{
                width: '100%',
                textAlign: 'left',
                lineHeight: 1.5
              }}
            >
              <p>
                This will make Main identical to{' '}
                <b>{selectedContribution?.title || 'this branch'}</b>.
              </p>
              <p>
                Any Main changes that are not in this branch will be
                overwritten. {SITE_NAME} will not combine the two versions.
              </p>
              <p>The branch will be marked as merged after Main is replaced.</p>
            </div>
          }
        />
      ) : null}
    </>
  );

  function renderProjectChannel() {
    if (hideProjectChannel || !rootBuildId) return null;
    const archivedForumThreadCount = Math.max(
      Number((build as any).archivedForumThreadCount || 0),
      forumThreads.length
    );
    return (
      <div
        className={
          embedded
            ? studioEmbeddedProjectChannelCardClass
            : studioProjectChannelCardClass
        }
      >
        <ProjectChannel
          surface="studio"
          buildId={rootBuildId}
          studioBridge={{
            activeRunState: lumineRunActive ? 'running' : 'idle',
            archivedForumThreadCount,
            onStateLoaded: (loadedState) => {
              if (loadedState?.link?.channelId) {
                onProjectChannelLinked?.();
              }
            },
            onArtifactVersionUpdated: onProjectChannelArtifactVersionUpdated,
            onInspectPreviewVersion: onInspectProjectChannelPreview,
            onInspectDiff: onInspectProjectChannelDiff,
            onWatchLumineCode: onWatchProjectChannelLumineCode,
            onOpenArchivedForum:
              archivedForumThreadCount > 0
                ? () => setArchivedForumModalShown(true)
                : undefined
          }}
        />
      </div>
    );
  }

  function renderEmbeddedBody() {
    if (isOwner && !isContributionFork) {
      const hasPendingRequests = collaborationRequests.length > 0;
      return (
        <div className={embeddedBodyStackClass}>
          {hasPendingRequests
            ? renderOwnerTeamPanel({
                showJoinRequests: true,
                showPrompt: false,
                showTeamManagement: false
              })
            : null}
          {renderProjectChannel()}
          {renderOwnerTeamPanel({ showJoinRequests: !hasPendingRequests })}
        </div>
      );
    }
    if (!isContributionFork) {
      return (
        <div className={embeddedBodyStackClass}>
          {renderStandaloneProjectLumineFixNotice()}
          {renderProjectChannel()}
        </div>
      );
    }
    const ownerReview = isBuildContributionOwnerReview({
      rootBuildUserId: build.rootBuildUserId,
      userId
    });
    return (
      <div className={embeddedBodyStackClass}>
        {renderContributionDetail(ownerReview)}
        {renderSubmitToOwnerPanel()}
        {renderProjectChannel()}
      </div>
    );
  }

  function renderStandaloneProjectLumineFixNotice() {
    if (!mainUpdateNoticeControl?.shown) return null;
    return (
      <BranchMainUpdateNotice
        canUpdate={mainUpdateNoticeControl.canUpdate}
        loading={mainUpdateNoticeControl.loading}
        error={mainUpdateNoticeControl.error}
        lumineFixBlocksBranchSync={
          mainUpdateNoticeControl.lumineFixBlocksBranchSync
        }
        lumineFixTargetsCurrentBranch={
          mainUpdateNoticeControl.lumineFixTargetsCurrentBranch
        }
        lumineFixControl={mainUpdateNoticeControl.lumineFixControl}
        branchLumineFixControl={mainUpdateNoticeControl.branchLumineFixControl}
        lumineRunActive={mainUpdateNoticeControl.lumineRunActive}
        onUpdate={mainUpdateNoticeControl.onUpdate}
      />
    );
  }

  // A sibling of the detail panel, not a child: that panel only renders when
  // the branch needs attention (drift, conflicts, errors), and handing work to
  // the owner is exactly what a contributor does on a perfectly healthy branch.
  function renderSubmitToOwnerPanel() {
    const target = getBranchSubmitToOwnerTarget({ build, userId });
    if (!target) return null;
    return (
      <BranchSubmitToOwnerPanel
        rootBuildId={target.rootBuildId}
        branchBuildId={target.branchBuildId}
        hasWorkToSend={target.hasWorkToSend}
        revisionHash={target.revisionHash}
        ownerUserId={target.ownerUserId}
        ownerProfilePicUrl={target.ownerProfilePicUrl}
        ownerUsername={target.ownerUsername}
        submittedAt={target.submittedAt}
      />
    );
  }

  function renderOwnerTeamPanel({
    showJoinRequests = true,
    showPrompt = true,
    showTeamManagement = true
  } = {}) {
    return (
      <OwnerTeamPanel
        acceptedContributorCount={acceptedContributorCount}
        actionLoading={actionLoading}
        build={build}
        canInviteContributors={canInviteContributors}
        collaborationRequests={collaborationRequests}
        contributors={contributors}
        contributorsCardShown={contributorsCardShown}
        loadingCollaborationRequests={loadingCollaborationRequests}
        requestActionError={requestActionError}
        rootBuildId={rootBuildId}
        showHiddenCollaborationRequests={showHiddenCollaborationRequests}
        showJoinRequests={showJoinRequests}
        showPrompt={showPrompt}
        showTeamManagement={showTeamManagement}
        onAcceptRequest={handleAcceptCollaborationRequest}
        onHideRequest={handleHideCollaborationRequest}
        onInvited={reloadContributors}
        onOpenCollaborationSettings={onOpenCollaborationSettings}
        onRejectRequest={handleRejectCollaborationRequest}
        onRemoveContributor={handleRevokeContributor}
        onToggleHiddenRequests={() => {
          setLoadingCollaborationRequests(true);
          setShowHiddenCollaborationRequests((current) => !current);
        }}
      />
    );
  }

  function renderOwnerContributions(showCommentsFallback = false) {
    const emptyFallback = showCommentsFallback ? renderProjectChannel() : null;
    return (
      <OwnerContributionsPanel
        emptyFallback={emptyFallback}
        loading={loadingContributions}
        reviewContributions={reviewContributions}
        selectedContribution={selectedContribution}
        selectedContributionId={selectedContributionId}
        selectedContributionDetail={renderContributionDetail(true)}
        onSelectContribution={handleSelectContribution}
      />
    );
  }

  async function handleSaveSettings() {
    if (savingSettings) return;
    setSavingSettings(true);
    setSettingsError('');
    try {
      const result = await updateBuildCollaboration({
        buildId: build.id,
        collaborationMode,
        contributionAccess:
          getContributionAccessForCollaborationMode(collaborationMode)
      });
      if (result?.build) {
        onBuildPatch(result.build);
      }
    } catch (error: any) {
      setSettingsError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to save team settings'
      );
    } finally {
      setSavingSettings(false);
    }
  }

  async function reloadContributions() {
    if (!rootBuildId) return;
    setLoadingContributions(true);
    try {
      const result = await loadBuildContributions(rootBuildId);
      setContributions(
        Array.isArray(result?.contributions) ? result.contributions : []
      );
    } catch (error) {
      console.error('Failed to load build contributions:', error);
    } finally {
      setLoadingContributions(false);
    }
  }

  async function reloadContributors() {
    if (!rootBuildId) return;
    const loadSequence = ++contributorLoadSequenceRef.current;
    const loadIdentity = ownerCollaborationIdentity;
    try {
      const result = await loadBuildContributors(rootBuildId);
      if (
        !panelMountedRef.current ||
        activeOwnerCollaborationIdentityRef.current !== loadIdentity ||
        loadSequence !== contributorLoadSequenceRef.current
      ) {
        return;
      }
      const nextContributors = Array.isArray(result?.contributors)
        ? result.contributors
        : [];
      setContributors(nextContributors);
      onAcceptedContributorCountChange?.(
        nextContributors.filter(
          (contributor: BuildContributorInvite) =>
            Number(contributor.acceptedAt || 0) > 0
        ).length
      );
    } catch (error) {
      console.error('Failed to load build contributors:', error);
    }
  }

  async function reloadCollaborationRequests(hidden: boolean) {
    if (!rootBuildId || !isOwner || isContributionFork) return;
    const loadSequence = ++collaborationRequestLoadSequenceRef.current;
    const loadIdentity = `${ownerCollaborationIdentity}:${
      hidden ? 'hidden' : 'visible'
    }`;
    setLoadingCollaborationRequests(true);
    try {
      const result = await loadBuildCollaborationRequests({
        buildId: rootBuildId,
        hidden
      });
      const nextRequests = Array.isArray(result?.requests)
        ? result.requests
        : [];
      if (
        !panelMountedRef.current ||
        activeCollaborationRequestViewIdentityRef.current !== loadIdentity ||
        loadSequence !== collaborationRequestLoadSequenceRef.current
      ) {
        return;
      }
      setCollaborationRequests(nextRequests);
      if (!hidden) {
        patchPendingCollaborationRequestCount(
          getVisiblePendingCollaborationRequestCount(nextRequests)
        );
      }
    } catch (error) {
      console.error('Failed to load build collaboration requests:', error);
    } finally {
      if (
        panelMountedRef.current &&
        activeCollaborationRequestViewIdentityRef.current === loadIdentity &&
        loadSequence === collaborationRequestLoadSequenceRef.current
      ) {
        setLoadingCollaborationRequests(false);
      }
    }
  }

  function getVisiblePendingCollaborationRequestCount(
    requests = collaborationRequests
  ) {
    return requests.filter(
      (request) =>
        request.status === 'pending' && Number(request.ownerHidden || 0) === 0
    ).length;
  }

  function patchPendingCollaborationRequestCount(count: number) {
    onBuildPatch({
      pendingCollaborationRequestCount: Math.max(
        0,
        Math.floor(Number(count) || 0)
      )
    });
  }

  async function handleAcceptCollaborationRequest(requestId: number) {
    if (
      !rootBuildId ||
      !requestId ||
      actionLoading ||
      loadingCollaborationRequests
    ) {
      return;
    }
    setActionLoading(`accept-request-${requestId}`);
    setRequestActionError('');
    try {
      const result = await acceptBuildCollaborationRequest({
        buildId: rootBuildId,
        requestId
      });
      if (result?.build) {
        onBuildPatch(result.build);
      }
      if (result?.defaultBranch) {
        onContributionBranchCreated?.(result.defaultBranch);
        void reloadContributions();
      }
      await Promise.all([
        reloadCollaborationRequests(showHiddenCollaborationRequests),
        reloadContributors()
      ]);
    } catch (error: any) {
      setRequestActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to accept join request'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function handleRejectCollaborationRequest(requestId: number) {
    if (
      !rootBuildId ||
      !requestId ||
      actionLoading ||
      loadingCollaborationRequests
    ) {
      return;
    }
    setActionLoading(`reject-request-${requestId}`);
    setRequestActionError('');
    try {
      await rejectBuildCollaborationRequest({
        buildId: rootBuildId,
        requestId
      });
      await reloadCollaborationRequests(showHiddenCollaborationRequests);
    } catch (error: any) {
      setRequestActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to reject join request'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function handleHideCollaborationRequest(requestId: number) {
    if (
      !rootBuildId ||
      !requestId ||
      actionLoading ||
      loadingCollaborationRequests
    ) {
      return;
    }
    setActionLoading(`hide-request-${requestId}`);
    setRequestActionError('');
    try {
      await hideBuildCollaborationRequest({
        buildId: rootBuildId,
        requestId
      });
      await reloadCollaborationRequests(showHiddenCollaborationRequests);
    } catch (error: any) {
      setRequestActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to hide join request'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function handleRevokeContributor(contributorUserId: number) {
    if (!rootBuildId || contributorUserId <= 0) return;
    try {
      await revokeBuildContributor({
        buildId: rootBuildId,
        userId: contributorUserId
      });
      await reloadContributors();
    } catch (error) {
      console.error('Failed to revoke build contributor:', error);
    }
  }

  async function handleSelectContribution(nextContributionBuildId: number) {
    setSelectedContributionId(nextContributionBuildId);
    await reloadContributionDetail(nextContributionBuildId);
  }

  function handlePreviewContribution(nextContributionBuildId: number) {
    if (!nextContributionBuildId) return;
    const contribution = contributions.find(
      (entry) => Number(entry.id) === Number(nextContributionBuildId)
    );
    navigate(
      getBuildWorkspacePath(
        contribution || {
          id: nextContributionBuildId,
          contributionRootBuildId: rootBuildId
        }
      ),
      {
        state: {
          openVersionsPanel: true
        }
      }
    );
  }

  async function reloadContributionDetail(nextContributionBuildId: number) {
    if (!rootBuildId || !nextContributionBuildId) return;
    setActionError('');
    try {
      const result = await loadBuildContribution({
        buildId: rootBuildId,
        contributionBuildId: nextContributionBuildId
      });
      const nextFiles = Array.isArray(result?.diff?.changedFiles)
        ? result.diff.changedFiles
        : [];
      setSelectedContribution(result?.contribution || null);
      setChangedFiles(nextFiles);
      setBranchRootDrifted(Boolean(result?.rootDrifted));
      if (projectFileConflictMarkerPaths.length === 0) {
        setConflictMarkerPaths([]);
      }
      setSelectedPaths(
        nextFiles.map((file: BuildContributionFileDiff) => file.path)
      );
      setPreviewPath(nextFiles[0]?.path || '');
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to load branch'
      );
    }
  }

  function beginRuntimeAssetTransferProgress() {
    const operationId = createRuntimeAssetTransferOperationId();
    runtimeAssetTransferOperationIdRef.current = operationId;
    setRuntimeAssetTransferProgress({
      operationId,
      sourceBuildId: 0,
      sourceUserId: 0,
      targetBuildId: 0,
      targetUserId: 0,
      status: 'running',
      phase: 'preparing',
      copiedAssets: 0,
      totalAssets: 0,
      copiedBytes: 0,
      totalBytes: 0,
      progressPercent: 2,
      message: 'Preparing runtime assets'
    });
    return operationId;
  }

  function clearRuntimeAssetTransferProgress() {
    runtimeAssetTransferOperationIdRef.current = '';
    setRuntimeAssetTransferProgress(null);
  }

  async function handleMergeContribution() {
    if (!rootBuildId || !selectedContributionId || actionLoading) return;
    setActionLoading('merge');
    setActionError('');
    const assetTransferOperationId = beginRuntimeAssetTransferProgress();
    try {
      const preparedFiles = onBeforeContributionAction
        ? await onBeforeContributionAction('merge')
        : { ready: true };
      if (!preparedFiles.ready) return;
      const result = await mergeBuildContribution({
        buildId: rootBuildId,
        contributionBuildId: selectedContributionId,
        assetTransferOperationId,
        filePaths: selectedPaths
      });
      if (result?.success) {
        projectLumineFixControl?.applyCanonicalUpdate(result);
        const canonicalConflictPaths =
          result.mergeConflictsWritten && Array.isArray(result.conflicts)
            ? result.conflicts
                .map((conflict: any) => String(conflict?.path || '').trim())
                .filter(Boolean)
            : [];
        setConflictMarkerPaths(canonicalConflictPaths);
        onCanonicalMerge({
          build: result.build || null,
          projectFiles: Array.isArray(result.projectFiles)
            ? result.projectFiles
            : null,
          filesHash:
            typeof result.filesHash === 'string' ? result.filesHash : null
        });
        if (result.contribution) {
          setSelectedContribution(result.contribution);
          setContributions((current) =>
            current.map((entry) =>
              entry.id === selectedContributionId
                ? { ...entry, ...result.contribution }
                : entry
            )
          );
        }
      }
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to merge branch'
      );
    } finally {
      setActionLoading('');
      clearRuntimeAssetTransferProgress();
    }
  }

  async function handleReplaceMainWithContribution() {
    if (!rootBuildId || !selectedContributionId || actionLoading) return;
    setActionLoading('replace-main');
    setActionError('');
    const assetTransferOperationId = beginRuntimeAssetTransferProgress();
    try {
      const preparedFiles = onBeforeContributionAction
        ? await onBeforeContributionAction('replace')
        : { ready: true };
      if (!preparedFiles.ready) return;
      const result = await replaceMainWithBuildContribution({
        buildId: rootBuildId,
        contributionBuildId: selectedContributionId,
        assetTransferOperationId
      });
      if (result?.success) {
        projectLumineFixControl?.applyCanonicalUpdate(result);
        onCanonicalMerge({
          build: result.build || null,
          projectFiles: Array.isArray(result.projectFiles)
            ? result.projectFiles
            : null,
          filesHash:
            typeof result.filesHash === 'string' ? result.filesHash : null
        });
        if (result.contribution) {
          setSelectedContribution(result.contribution);
          setContributions((current) =>
            current.map((entry) =>
              entry.id === selectedContributionId
                ? { ...entry, ...result.contribution }
                : entry
            )
          );
        }
        setChangedFiles([]);
        setSelectedPaths([]);
        setConflictMarkerPaths([]);
      } else {
        setActionError(result?.error || 'Failed to replace main');
      }
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to replace main'
      );
    } finally {
      setActionLoading('');
      clearRuntimeAssetTransferProgress();
      setReplaceMainConfirmShown(false);
    }
  }

  async function handleUpdateVersionFromMain(options?: {
    stopActiveRun?: boolean;
  }) {
    if (!rootBuildId || !contributionBuildId || actionLoading) return;
    // While Lumine works on the branch, only an explicit "Stop Lumine and
    // update now" goes ahead (checked before any draft is saved).
    const stopActiveRun = Boolean(options?.stopActiveRun);
    if (
      (lumineRunActive || mainUpdateNoticeControl?.lumineRunActive) &&
      !stopActiveRun
    ) {
      return;
    }
    setActionLoading('update-from-main');
    setActionError('');
    const assetTransferOperationId = beginRuntimeAssetTransferProgress();
    try {
      const preparedFiles = onBeforeContributionAction
        ? await onBeforeContributionAction('update-from-main')
        : { ready: true };
      if (!preparedFiles.ready) return;
      const result = await updateBuildContributionFromMain({
        buildId: rootBuildId,
        contributionBuildId,
        assetTransferOperationId,
        ...(stopActiveRun ? { stopActiveRun: true } : {})
      });
      if (result?.code === 'build_contribution_conflict_markers_remaining') {
        const markerPaths = Array.isArray(result.conflictMarkerPaths)
          ? result.conflictMarkerPaths
          : [];
        setConflictMarkerPaths(markerPaths);
        setActionError(
          'Main needs a Lumine fix before this branch can update.'
        );
        return;
      }
      if (result?.success) {
        setBranchRootDrifted(false);
        if (result.contribution) {
          onBuildPatch(result.contribution);
          setSelectedContribution(result.contribution);
        }
        onVersionProjectFilesUpdate?.({
          build: result.contribution || null,
          projectFiles: Array.isArray(result.projectFiles)
            ? result.projectFiles
            : null,
          filesHash:
            typeof result.filesHash === 'string' ? result.filesHash : null
        });
        setChangedFiles([]);
        setSelectedPaths([]);
        setPreviewPath('');
        if (Array.isArray(result.conflicts) && result.conflicts.length > 0) {
          setConflictMarkerPaths(
            result.conflicts
              .map((conflict: any) => String(conflict?.path || '').trim())
              .filter(Boolean)
          );
          setActionError(UPDATE_FROM_MAIN_CONFLICT_MARKERS_MESSAGE);
        } else {
          setConflictMarkerPaths([]);
        }
      }
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to update from main'
      );
    } finally {
      setActionLoading('');
      clearRuntimeAssetTransferProgress();
    }
  }

  async function handleCompleteContributionMerge() {
    if (!rootBuildId || !selectedContributionId || actionLoading) return;
    setActionLoading('complete-merge');
    setActionError('');
    try {
      const preparedFiles = onBeforeContributionAction
        ? await onBeforeContributionAction('complete-merge')
        : { ready: true };
      if (!preparedFiles.ready) return;
      const result = await completeBuildContributionMerge({
        buildId: rootBuildId,
        contributionBuildId: selectedContributionId
      });
      if (result?.code === 'build_contribution_conflict_markers_remaining') {
        const markerPaths = Array.isArray(result.conflictMarkerPaths)
          ? result.conflictMarkerPaths
          : [];
        setConflictMarkerPaths(markerPaths);
        setActionError('This merge needs a Lumine fix before it can finish.');
        return;
      }
      if (result?.code === 'build_contribution_lumine_fix_required') {
        setActionError('This merge is waiting for its Lumine fix.');
        return;
      }
      if (result?.success) {
        projectLumineFixControl?.applyCanonicalUpdate(result);
        setConflictMarkerPaths([]);
        onCanonicalMerge({
          build: result.build || null,
          projectFiles: Array.isArray(result.projectFiles)
            ? result.projectFiles
            : null,
          filesHash:
            typeof result.filesHash === 'string' ? result.filesHash : null
        });
        if (result.contribution) {
          setSelectedContribution(result.contribution);
          setContributions((current) =>
            current.map((entry) =>
              entry.id === selectedContributionId
                ? { ...entry, ...result.contribution }
                : entry
            )
          );
        }
      }
    } catch (error: any) {
      const markerPaths = error?.response?.data?.conflictMarkerPaths;
      if (Array.isArray(markerPaths)) {
        setConflictMarkerPaths(markerPaths);
      }
      setActionError(
        error?.response?.data?.code === 'build_contribution_lumine_fix_required'
          ? 'This merge is waiting for its Lumine fix.'
          : Array.isArray(markerPaths) && markerPaths.length > 0
            ? 'This merge needs a Lumine fix before it can finish.'
            : error?.response?.data?.error ||
              error?.message ||
              'Failed to finish this merge'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function handleAskLumineToResolveConflicts() {
    if (!onAskLumineToResolveConflicts || actionLoading) return;
    setActionLoading('ask-lumine-conflicts');
    setActionError('');
    try {
      const started = await onAskLumineToResolveConflicts(
        conflictMarkerPathsForLumine
      );
      if (!started) {
        setActionError('Lumine could not start right now. Try again soon.');
      }
    } catch (error: any) {
      setActionError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to ask Lumine for help'
      );
    } finally {
      setActionLoading('');
    }
  }

  async function reloadForumThreads(nextContributionBuildId: number) {
    if (!rootBuildId) return;
    const nextScopeKey = getBuildForumScopeKey({
      contributionBuildId: nextContributionBuildId || 0,
      scope: !isContributionFork && !nextContributionBuildId ? 'all' : 'branch'
    });
    const requestForumScopeIdentity = getBuildForumScopeIdentity({
      buildId: build.id,
      viewerKey: forumViewerKey,
      scopeKey: nextScopeKey
    });
    const requestScopeMutationVersion = getForumScopeMutationVersion(
      requestForumScopeIdentity
    );
    setForumLoading(true);
    setForumError('');
    try {
      const result = await loadBuildContributionForumThreads({
        buildId: rootBuildId,
        contributionBuildId: nextContributionBuildId || null,
        scope:
          !isContributionFork && !nextContributionBuildId ? 'all' : undefined
      });
      const nextThreads = Array.isArray(result?.threads) ? result.threads : [];
      if (
        !panelMountedRef.current ||
        activeForumScopeIdentityRef.current !== requestForumScopeIdentity ||
        getForumScopeMutationVersion(requestForumScopeIdentity) !==
          requestScopeMutationVersion
      ) {
        return;
      }
      confirmedForumScopeIdentityRef.current = requestForumScopeIdentity;
      const selectedThreadId = Number(selectedThreadRef.current?.id || 0);
      const persistedThreadId = selectedThreadId
        ? 0
        : initialSelectedForumThreadIdRef.current;
      const selectedThreadStillExists =
        selectedThreadId > 0 &&
        nextThreads.some(
          (thread: BuildForumThread) => Number(thread.id) === selectedThreadId
        );
      const persistedThreadStillExists =
        persistedThreadId > 0 &&
        nextThreads.some(
          (thread: BuildForumThread) => Number(thread.id) === persistedThreadId
        );
      replaceForumThreadsFromServer(nextThreads, nextScopeKey);
      const forumActivityPosition = parseBuildForumActivityPosition(
        result?.forumActivityPosition
      );
      if (forumActivityPosition) {
        forumActivityPositionByScopeRef.current[requestForumScopeIdentity] =
          forumActivityPosition;
      }
      if (selectedThreadId > 0 && !selectedThreadStillExists) {
        clearSelectedForumThread();
        setReplyTarget(null);
        commitSelectedForumThreadId(0);
      }
      if (persistedThreadStillExists) {
        lastRefreshedForumThreadIdentityRef.current =
          getBuildForumThreadRefreshIdentity({
            scopeIdentity: forumScopeIdentity,
            threadId: persistedThreadId
          });
        await handleOpenForumThread(persistedThreadId, {
          persistSelection: false,
          showLoading: false
        });
      } else if (persistedThreadId > 0) {
        commitSelectedForumThreadId(0);
      }
    } catch (error: any) {
      if (
        !panelMountedRef.current ||
        activeForumScopeIdentityRef.current !== requestForumScopeIdentity ||
        getForumScopeMutationVersion(requestForumScopeIdentity) !==
          requestScopeMutationVersion
      ) {
        return;
      }
      if (isForumAccessDeniedError(error)) {
        clearForumStateAfterDeniedAccess();
      }
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to load team forum'
      );
    } finally {
      if (
        panelMountedRef.current &&
        activeForumScopeIdentityRef.current === requestForumScopeIdentity
      ) {
        setForumLoading(false);
      }
    }
  }

  async function acknowledgeForumScopeViewed({
    contributionBuildId: _viewedContributionBuildId,
    position,
    scope: _scope,
    scopeIdentity
  }: {
    contributionBuildId: number;
    position: BuildForumActivityPosition;
    scope?: 'all';
    scopeIdentity: string;
  }) {
    if (!rootBuildId || !panelMountedRef.current || !forumRenderedRef.current) {
      return;
    }
    const lastMarkedPosition =
      lastMarkedForumPositionByScopeRef.current[scopeIdentity];
    if (
      lastMarkedPosition &&
      compareBuildForumActivityPositions(lastMarkedPosition, position) >= 0
    ) {
      return;
    }
    const inFlightPosition = forumMarkInFlightByScopeRef.current[scopeIdentity];
    if (
      inFlightPosition &&
      compareBuildForumActivityPositions(inFlightPosition, position) >= 0
    ) {
      return;
    }
    // P2 #15: Build Forum writes are retired (410 Gone); no longer call
    // PUT /:buildId/contribution-forum-viewed. Keep local scope marker only.
    lastMarkedForumPositionByScopeRef.current[scopeIdentity] = position;
    return;
  }

  async function handleCreateForumThread() {
    if (!rootBuildId || !threadTitleInput.trim() || forumActionLoading) {
      return;
    }
    setForumActionLoading('create-thread');
    setForumError('');
    try {
      const result = await createBuildContributionForumThread({
        buildId: rootBuildId,
        contributionBuildId: isContributionFork ? contributionBuildId : null,
        title: threadTitleInput.trim(),
        body: threadBodyInput.trim()
      });
      if (result?.thread) {
        markForumScopeMutated();
        replaceForumThreadsFromMutation([
          result.thread,
          ...forumThreadsRef.current.filter(
            (thread) => Number(thread.id) !== Number(result.thread.id)
          )
        ]);
        clearSelectedForumThread();
        commitSelectedForumThreadId(0);
        markForumThreadPosted(result.thread.id);
        setThreadTitleInput('');
        setThreadBodyInput('');
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to create topic'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  function markForumThreadPosted(threadId: number) {
    setRecentlyCreatedForumThreadId(threadId);
    if (recentlyCreatedForumThreadTimeoutRef.current !== null) {
      window.clearTimeout(recentlyCreatedForumThreadTimeoutRef.current);
    }
    recentlyCreatedForumThreadTimeoutRef.current = window.setTimeout(() => {
      recentlyCreatedForumThreadTimeoutRef.current = null;
      setRecentlyCreatedForumThreadId((currentThreadId) =>
        Number(currentThreadId) === Number(threadId) ? 0 : currentThreadId
      );
    }, 3200);
  }

  async function handleOpenForumThread(
    threadId: number,
    options?: {
      onlyIfSelected?: boolean;
      persistSelection?: boolean;
      showLoading?: boolean;
    }
  ) {
    if (!rootBuildId || !threadId) return;
    const requestForumScopeIdentity = forumScopeIdentity;
    const requestMutationVersion = getForumThreadMutationVersion(threadId);
    pendingForumThreadLoadRef.current = threadId;
    const showLoading = options?.showLoading !== false;
    if (showLoading) {
      setForumActionLoading(`load-thread-${threadId}`);
    }
    setForumError('');
    try {
      const result = await loadBuildContributionForumThread({
        buildId: rootBuildId,
        threadId
      });
      if (
        activeForumScopeIdentityRef.current !== requestForumScopeIdentity ||
        getForumThreadMutationVersion(threadId) !== requestMutationVersion ||
        (options?.onlyIfSelected &&
          (Number(selectedThreadRef.current?.id || 0) !== Number(threadId) ||
            (pendingForumThreadLoadRef.current > 0 &&
              pendingForumThreadLoadRef.current !== Number(threadId))))
      ) {
        return;
      }
      replaceSelectedThreadFromServer(
        result?.thread || null,
        Array.isArray(result?.replies) ? result.replies : []
      );
      if (result?.thread) {
        lastRefreshedForumThreadIdentityRef.current =
          getBuildForumThreadRefreshIdentity({
            scopeIdentity: requestForumScopeIdentity,
            threadId: result.thread.id || threadId
          });
      }
      setReplyTarget(null);
      if (options?.persistSelection !== false) {
        commitSelectedForumThreadId(result?.thread?.id || threadId);
      }
    } catch (error: any) {
      if (
        activeForumScopeIdentityRef.current !== requestForumScopeIdentity ||
        getForumThreadMutationVersion(threadId) !== requestMutationVersion ||
        (options?.onlyIfSelected &&
          (Number(selectedThreadRef.current?.id || 0) !== Number(threadId) ||
            (pendingForumThreadLoadRef.current > 0 &&
              pendingForumThreadLoadRef.current !== Number(threadId))))
      ) {
        return;
      }
      setForumError(
        error?.response?.data?.error || error?.message || 'Failed to open topic'
      );
    } finally {
      if (pendingForumThreadLoadRef.current === threadId) {
        pendingForumThreadLoadRef.current = 0;
      }
      if (
        showLoading &&
        activeForumScopeIdentityRef.current === requestForumScopeIdentity
      ) {
        setForumActionLoading('');
      }
    }
  }

  function handleOpenForumThreadBranch(thread: BuildForumThread) {
    const branchId =
      Number(thread.branchId || 0) || Number(thread.contributionBuildId || 0);
    const branchNumber = Number(thread.branchContributionBranchNumber || 0);
    if (!rootBuildId || !branchId || !branchNumber) return;
    navigate(
      getBuildWorkspacePath({
        id: branchId,
        contributionRootBuildId: rootBuildId,
        contributionBranchNumber: branchNumber
      }),
      {
        state: {
          openPeoplePanel: true,
          forumThreadId: Number(thread.id || 0)
        }
      }
    );
  }

  async function handleCreateForumReply() {
    if (
      !rootBuildId ||
      !selectedThread?.id ||
      !replyInput.trim() ||
      forumActionLoading
    ) {
      return;
    }
    setForumActionLoading('create-reply');
    setForumError('');
    try {
      const result = await createBuildContributionForumReply({
        buildId: rootBuildId,
        threadId: selectedThread.id,
        body: replyInput.trim(),
        replyToReplyId: replyTarget?.id || null
      });
      if (result?.reply || result?.thread) {
        markForumScopeMutated();
        markForumThreadMutated(selectedThread.id);
      }
      if (result?.reply) {
        appendForumReplyFromServer(result.reply);
        setReplyInput('');
        setReplyTarget(null);
      }
      if (result?.thread) {
        replaceSelectedThreadFromServer(
          result.thread,
          threadRepliesRef.current
        );
        patchForumThreadInCurrentList(result.thread);
      }
      if (result?.reply || result?.thread) {
        refreshForumScopeFromServer({ force: true });
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error || error?.message || 'Failed to reply'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  async function handleDeleteForumThread(threadId: number) {
    if (!rootBuildId || !threadId || forumActionLoading) return;
    setForumActionLoading(`delete-thread-${threadId}`);
    setForumError('');
    try {
      const result = await deleteBuildContributionForumThread({
        buildId: rootBuildId,
        threadId
      });
      if (result?.success) {
        markForumScopeMutated();
        markForumThreadMutated(threadId);
        const nextThreads = forumThreadsRef.current.filter(
          (thread) => Number(thread.id) !== Number(threadId)
        );
        replaceForumThreadsFromMutation(nextThreads);
        removeCachedBuildWorkspaceForumThread({
          buildId: build.id,
          viewerKey: forumViewerKey,
          threadId
        });
        if (Number(selectedThreadRef.current?.id || 0) === Number(threadId)) {
          clearSelectedForumThread();
          setReplyTarget(null);
          commitSelectedForumThreadId(0);
        } else if (
          Number(initialSelectedForumThreadIdRef.current || 0) ===
          Number(threadId)
        ) {
          commitSelectedForumThreadId(0);
        }
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to delete topic'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  async function handleDeleteForumReply(replyId: number) {
    if (!rootBuildId || !selectedThread?.id || !replyId || forumActionLoading) {
      return;
    }
    setForumActionLoading(`delete-reply-${replyId}`);
    setForumError('');
    try {
      const result = await deleteBuildContributionForumReply({
        buildId: rootBuildId,
        threadId: selectedThread.id,
        replyId
      });
      if (result?.success) {
        if (Number(replyTarget?.id || 0) === Number(replyId)) {
          setReplyTarget(null);
        }
        markForumScopeMutated();
        markForumThreadMutated(selectedThread.id);
        refreshForumScopeFromServer({ force: true });
        await handleOpenForumThread(selectedThread.id);
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to delete reply'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  async function handleToggleForumThreadLike(threadId: number) {
    if (!rootBuildId || !threadId || forumActionLoading) return;
    setForumActionLoading(`like-thread-${threadId}`);
    setForumError('');
    try {
      const result = await likeBuildContributionForumThread({
        buildId: rootBuildId,
        threadId
      });
      if (result?.success) {
        markForumScopeMutated();
        markForumThreadMutated(threadId);
        const likeCount = Number(result.likeCount || 0);
        const likedByViewer = Boolean(result.likedByViewer);
        const nextThreads = forumThreadsRef.current.map((thread) =>
          Number(thread.id) === Number(threadId)
            ? { ...thread, likeCount, likedByViewer }
            : thread
        );
        replaceForumThreadsFromServer(nextThreads);
        if (Number(selectedThreadRef.current?.id || 0) === Number(threadId)) {
          replaceSelectedThreadFromServer(
            {
              ...(selectedThreadRef.current as BuildForumThread),
              likeCount,
              likedByViewer
            },
            threadRepliesRef.current
          );
        }
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to update like'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  async function handleToggleForumReplyLike(replyId: number) {
    if (!rootBuildId || !selectedThread?.id || !replyId || forumActionLoading) {
      return;
    }
    setForumActionLoading(`like-reply-${replyId}`);
    setForumError('');
    try {
      const result = await likeBuildContributionForumReply({
        buildId: rootBuildId,
        threadId: selectedThread.id,
        replyId
      });
      if (result?.success) {
        markForumScopeMutated();
        markForumThreadMutated(selectedThread.id);
        const nextReplies = threadRepliesRef.current.map((reply) =>
          Number(reply.id) === Number(replyId)
            ? {
                ...reply,
                likeCount: Number(result.likeCount || 0),
                likedByViewer: Boolean(result.likedByViewer)
              }
            : reply
        );
        if (
          Number(selectedThreadRef.current?.id || 0) ===
          Number(selectedThread.id)
        ) {
          replaceSelectedThreadFromServer(
            selectedThreadRef.current as BuildForumThread,
            nextReplies
          );
        }
      }
    } catch (error: any) {
      setForumError(
        error?.response?.data?.error ||
          error?.message ||
          'Failed to update like'
      );
    } finally {
      setForumActionLoading('');
    }
  }

  function handleForumNewsAction(
    thread: BuildForumThread,
    action: 'branch' | 'main' | 'app'
  ) {
    if (!rootBuildId) return;
    if (action === 'branch') {
      const branchId = Number(thread.subjectBuildId || 0);
      const branchNumber = Number(thread.subjectBranchNumber || 0);
      if (!branchId || !branchNumber) return;
      navigate(
        getBuildWorkspacePath({
          id: branchId,
          contributionRootBuildId: rootBuildId,
          contributionBranchNumber: branchNumber
        })
      );
      return;
    }
    if (action === 'main') {
      navigate(`/build/${rootBuildId}`, {
        state: { skipDefaultContributionBranchRedirect: true }
      });
      return;
    }
    navigate(`/app/${rootBuildId}`);
  }

  function toggleSelectedPath(path: string) {
    setSelectedPaths((current) =>
      current.includes(path)
        ? current.filter((entry) => entry !== path)
        : [...current, path]
    );
  }

  function renderContributionDetail(ownerReview: boolean) {
    const activeContribution = selectedContribution || build;
    const contributionStatus = normalizeContributionStatus(
      activeContribution.contributionStatus
    );
    const contributionCanMerge = contributionStatus === 'draft';
    const contributionCanReplaceMain =
      contributionStatus === 'draft' || contributionStatus === 'merged';
    const hasSelectedTrackedLumineFix = Boolean(
      projectLumineFixControl?.fix &&
      projectLumineFixControl.contributionBuildId === activeContribution.id
    );
    const canUpdateFromMain =
      !ownerReview &&
      branchRootDrifted &&
      (contributionStatus === 'draft' || contributionStatus === 'merged') &&
      Number(activeContribution.contributionContributorId || 0) ===
        Number(userId || 0);
    const branchOwnerNeedsAttention =
      !ownerReview &&
      (mainUpdateNoticeControl
        ? mainUpdateNoticeControl.shown
        : canUpdateFromMain ||
          activeConflictMarkerPaths.length > 0 ||
          actionError);
    const detailConflictMarkerPaths = ownerReview
      ? rootConflictMarkerPaths
      : activeConflictMarkerPaths;
    if (!ownerReview && !branchOwnerNeedsAttention) {
      return null;
    }
    return (
      <ContributionDetail
        activeConflictMarkerPaths={detailConflictMarkerPaths}
        activeContributionId={activeContribution.id}
        actionError={actionError}
        actionLoading={actionLoading}
        canAskLumineToResolveConflicts={Boolean(onAskLumineToResolveConflicts)}
        canCompleteConflictMerge={
          ownerReview &&
          contributionStatus === 'merging' &&
          !projectLumineFixControl?.checking &&
          !hasSelectedTrackedLumineFix
        }
        canUpdateFromMain={canUpdateFromMain}
        lumineRunActive={lumineRunActive}
        changedFiles={changedFiles}
        contributionCanMerge={contributionCanMerge}
        contributionCanReplaceMain={contributionCanReplaceMain}
        contributionStatus={contributionStatus}
        mainUpdateNoticeControl={mainUpdateNoticeControl}
        projectLumineFixControl={projectLumineFixControl}
        ownerReview={ownerReview}
        runtimeAssetTransferProgress={runtimeAssetTransferProgress}
        selectedPaths={selectedPaths}
        selectedPreviewFile={selectedPreviewFile}
        onAskLumineToResolveConflicts={handleAskLumineToResolveConflicts}
        onCompleteContributionMerge={handleCompleteContributionMerge}
        onMergeContribution={handleMergeContribution}
        onPreviewContribution={handlePreviewContribution}
        onPreviewPathChange={setPreviewPath}
        onReplaceMain={() => setReplaceMainConfirmShown(true)}
        onToggleSelectedPath={toggleSelectedPath}
        onUpdateVersionFromMain={handleUpdateVersionFromMain}
      />
    );
  }

  function renderForum() {
    return (
      <Forum
        actionLoading={forumActionLoading}
        bodyInput={threadBodyInput}
        canModerate={canModerateForum}
        error={forumError}
        isBranchScope={isContributionFork}
        loading={forumLoading}
        recentlyCreatedThreadId={recentlyCreatedForumThreadId}
        replyInput={replyInput}
        replyTarget={replyTarget}
        replies={threadReplies}
        selectedThread={selectedThread}
        showScopeTags={!isContributionFork}
        threads={forumThreads}
        titleInput={threadTitleInput}
        userId={userId}
        onBackToThreads={() => {
          clearSelectedForumThread();
          setReplyInput('');
          setReplyTarget(null);
          commitSelectedForumThreadId(0);
        }}
        onBodyInputChange={setThreadBodyInput}
        onCreateReply={handleCreateForumReply}
        onCreateThread={handleCreateForumThread}
        onDeleteReply={handleDeleteForumReply}
        onDeleteThread={handleDeleteForumThread}
        onNewsAction={handleForumNewsAction}
        onOpenThreadBranch={handleOpenForumThreadBranch}
        onOpenThread={(threadId) => {
          void handleOpenForumThread(threadId);
        }}
        onReplyInputChange={setReplyInput}
        onReplyTargetChange={setReplyTarget}
        onTitleInputChange={setThreadTitleInput}
        onToggleReplyLike={handleToggleForumReplyLike}
        onToggleThreadLike={handleToggleForumThreadLike}
      />
    );
  }
}

function getContributionAccessForCollaborationMode(
  _mode: BuildCollaborationMode
): BuildContributionAccess {
  return 'invite_only';
}

function getBuildForumScopeKey({
  contributionBuildId,
  scope
}: {
  contributionBuildId: number;
  scope: 'all' | 'branch';
}) {
  if (scope === 'all') return 'scope:all';
  return `branch:${Math.max(0, Math.floor(Number(contributionBuildId || 0)))}`;
}

function getBuildForumViewerKey(userId: number | null) {
  const normalizedUserId = Math.max(0, Math.floor(Number(userId || 0)));
  return normalizedUserId > 0 ? `user:${normalizedUserId}` : 'anonymous';
}

function isBuildForumCacheForViewer(cache: any, viewerKey: string) {
  return Boolean(cache && String(cache.viewerKey || '') === viewerKey);
}

function getBuildForumScopeIdentity({
  buildId,
  viewerKey,
  scopeKey
}: {
  buildId: number;
  viewerKey: string;
  scopeKey: string;
}) {
  return `${Math.max(0, Math.floor(Number(buildId || 0)))}:${viewerKey}:${scopeKey}`;
}

function getBuildForumThreadRefreshIdentity({
  scopeIdentity,
  threadId
}: {
  scopeIdentity: string;
  threadId: number;
}) {
  return `${scopeIdentity}:thread:${normalizePanelForumThreadId(threadId)}`;
}

function getBuildForumThreadMutationKey(threadId: number) {
  return String(normalizePanelForumThreadId(threadId));
}

function getCachedForumThreads(
  cache: any,
  scopeKey: string
): BuildForumThread[] {
  const threads = cache?.scopes?.[scopeKey]?.threads;
  return Array.isArray(threads) ? threads : [];
}

function hasCachedForumScope(cache: any, scopeKey: string) {
  return Boolean(cache?.scopes?.[scopeKey]);
}

function getCachedForumThreadDetail(
  cache: any,
  threadId: number
): { thread: BuildForumThread; replies: BuildForumReply[] } | null {
  const normalizedThreadId = Math.max(0, Math.floor(Number(threadId || 0)));
  if (!normalizedThreadId) return null;
  const detail = cache?.threadsById?.[String(normalizedThreadId)] || null;
  if (!detail?.thread) return null;
  return {
    thread: detail.thread,
    replies: Array.isArray(detail.replies) ? detail.replies : []
  };
}

function isForumAccessDeniedError(error: any) {
  const status = Number(error?.status || error?.response?.status || 0);
  return status === 403 || status === 404;
}

function normalizeContributionStatus(value: unknown): BuildContributionStatus {
  const normalized = String(value || '').trim();
  if (
    normalized === 'draft' ||
    normalized === 'merging' ||
    normalized === 'merged'
  ) {
    return normalized;
  }
  return 'none';
}
