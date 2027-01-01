import {
  TeamChatLumineAccessContext,
  TeamChatLumineChannel,
  teamChatLumineAccess,
  teamChatLumineChannel
} from './teamChatLumineAccess';
import { useAgentPresence, useBranchAgents } from './useAgentPresence';
import { personalBranchBuildId } from './branchCli';
import {
  buildAskLumineRequest,
  normalizeChannelMessage,
  type NativeChatEvent
} from './channelMessages';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import CliGuideModal from './CliGuideModal';
import InPlacePreviewModal from './InPlacePreviewModal';
import { errorBannerClass } from './styles';
import { computeLumineCliActiveFromCliDuty } from './lumineSidebarBadgeHelpers';
import {
  applyProjectChannelUpdatedEvent,
  type ProjectChannelUpdatedSocketPayload
} from './publishStateHelpers';
import { useProjectChannelLumineStream } from './useProjectChannelLumineStream';
import { buildWatchLumineCodeRouteTarget } from './watchLumineCodeHelpers';
import type {
  AskLumineTargetOptions,
  LumineDutyMode,
  ProjectChannelCliAgent,
  ProjectChannelCliDutySummary,
  ProjectChannelLiveRunState,
  ProjectChannelMessage,
  ProjectChannelState,
  ProjectChannelVoteKind,
  ShareholderAskChannelState,
  ShareholderAskVoteChoice,
  TeamBatteryOffersViewerPayload,
  TeamChatAskIntentReceipt
} from './types';

export interface TeamChatAskIntentOutcomeListener {
  onSaved?: (payload: {
    clientNonce: string;
    messageId: number;
    receipt: TeamChatAskIntentReceipt | null;
  }) => void;
  onSaveFailed?: (payload: {
    clientNonce: string;
    content: string;
    channelId: number;
    subchannelId?: number;
    error?: any;
  }) => void;
}

import { mergeReply, queueMessages, resolveAskQueue } from './askQueue';

export interface ProjectChannelChatContextValue {
  askQueue: ReturnType<typeof resolveAskQueue>;
  state: ProjectChannelState;
  activeSubchannelId: number;
  viewerUserId: number;
  messagesById: Map<number, ProjectChannelMessage>;
  liveRunsByMessageId: Map<number, ProjectChannelLiveRunState>;
  hasActiveLumineRun: boolean;
  actionBusyId: string;
  actionError: string;
  onClearActionError: () => void;
  onShowActionError: (message: string) => void;
  onUpsertMessage: (message: ProjectChannelMessage) => void;
  registerAskIntentOutcomeListener: (
    listener: TeamChatAskIntentOutcomeListener
  ) => () => void;
  notifyAskIntentSaved: (payload: {
    clientNonce: string;
    messageId: number;
    receipt: TeamChatAskIntentReceipt | null;
  }) => void;
  notifyAskIntentSaveFailed: (payload: {
    clientNonce: string;
    content: string;
    channelId: number;
    subchannelId?: number;
    error?: any;
  }) => void;
  onRetryAskIntent: (input: {
    intentId: number;
    targetRunner?: 'builtin' | 'cli' | null;
    targetAgentId?: number | null;
    queueDraft?: boolean;
  }) => Promise<TeamChatAskIntentReceipt | null>;
  onReconcileAskIntentByNonce: (input: {
    clientNonce: string;
    subchannelId?: number;
  }) => Promise<{ found: boolean; receipt?: TeamChatAskIntentReceipt } | null>;
  dutySaving: boolean;
  cliDutyBusy: boolean;
  branchAgentsFailed?: boolean;
  refreshBranchAgents?: () => void;
  onDutyModeChange: (mode: LumineDutyMode) => void;
  onSetDefaultRunner: (defaultCliAgentId: number | null) => Promise<void>;
  onAssignCliAgent: (input: {
    agentName: string;
    providerLabel?: string;
    dailyTaskLimit?: number | null;
    setAsDefault?: boolean;
  }) => Promise<ProjectChannelCliAgent | null>;
  onUpdateCliAgent: (input: {
    agentId: number;
    isEnabled?: boolean;
    dailyTaskLimit?: number | null;
  }) => Promise<void>;
  onRemoveCliAgent: (agentId: number) => Promise<void>;
  onLoadBatteryOffers: () => Promise<TeamBatteryOffersViewerPayload | null>;
  onCreateBatteryOffer: (input: {
    capEnergyUnits: number;
    percent: number;
  }) => Promise<void>;
  onRevokeBatteryOffer: (offerId: number) => Promise<void>;
  onToggleShareholderAskSetting: (allowShareholderAsk: boolean) => Promise<void>;
  onCreateShareholderAsk: (messageId: number) => Promise<void>;
  onVoteShareholderAsk: (
    requestId: number,
    vote: ShareholderAskVoteChoice
  ) => Promise<void>;
  onDecideShareholderAsk: (
    requestId: number,
    decision: 'approve' | 'dismiss'
  ) => Promise<void>;
  onOpenPlay: () => void;
  onOpenStudio: () => void;
  onWatchLumineCode: () => void;
  onOpenInPlacePreview: (
    tab?: 'preview' | 'code' | 'changes',
    paths?: string[],
    versionLabel?: string
  ) => void;
  onUnlink?: () => void;
  onAskLumine: (messageId: number, target?: AskLumineTargetOptions) => void;
  onApproveProposal: (messageId: number) => void;
  onDismissProposal: (messageId: number) => void;
  onFallbackCliTask: (taskId: number) => void;
  onCancelCliTask: (taskId: number) => void;
  onTryOptionB: (sourceMessageId: number) => void;
  onHandToCli: (message: ProjectChannelMessage) => void;
  onOpenCliGuide: (agentLabel?: string | null) => void;
  onInspectPreview: (artifactVersionId: number) => void;
  onInspectDiff: (messageId: number, paths: string[]) => void;
  onToggleVote: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
  onReply: (text: string, targetMessageId: number) => Promise<void>;
}

const ProjectChannelChatContext =
  createContext<ProjectChannelChatContextValue | null>(null);

export function useProjectChannelChat() {
  return useContext(ProjectChannelChatContext);
}

function mergeMessagePreservingLocalVotes(
  prevMap: Map<number, ProjectChannelMessage>,
  incoming: ProjectChannelMessage,
  preserveLocalViewerVotes: boolean
) {
  const next = new Map(prevMap);
  next.set(incoming.id, mergeReply(next.get(incoming.id), incoming, preserveLocalViewerVotes));
  return next;
}

export function ProjectChannelChatProvider({
  initialState,
  activeSubchannelId = 0,
  onUnlinked,
  children
}: {
  initialState: ProjectChannelState | null;
  activeSubchannelId?: number;
  onUnlinked: () => void;
  children: React.ReactNode;
}) {
  const normalizedSubchannelId = Math.max(
    0,
    Math.floor(Number(activeSubchannelId || 0))
  );
  const navigate = useNavigate();
  const viewerUserId = useKeyContext((v) => v.myState.userId);
  const onUpdateChannelProjectMetadata = useChatContext(
    (v) => v.actions.onUpdateChannelProjectMetadata
  );
  const updateProjectChannelDutyMode = useAppContext(
    (v) => v.requestHelpers.updateProjectChannelDutyMode
  );
  const unlinkBuildProjectChannel = useAppContext(
    (v) => v.requestHelpers.unlinkBuildProjectChannel
  );
  const postProjectChannelMessage = useAppContext(
    (v) => v.requestHelpers.postProjectChannelMessage
  );
  const askLumineOnProjectChannelMessage = useAppContext(
    (v) => v.requestHelpers.askLumineOnProjectChannelMessage
  );
  const approveProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.approveProjectChannelProposal
  );
  const dismissProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.dismissProjectChannelProposal
  );
  const createProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.createProjectChannelProposal
  );
  const toggleProjectChannelVote = useAppContext(
    (v) => v.requestHelpers.toggleProjectChannelVote
  );
  const assignBuildChannelCliAgent = useAppContext(
    (v) => v.requestHelpers.assignBuildChannelCliAgent
  );
  const updateBuildChannelCliAgent = useAppContext(
    (v) => v.requestHelpers.updateBuildChannelCliAgent
  );
  const removeBuildChannelCliAgent = useAppContext(
    (v) => v.requestHelpers.removeBuildChannelCliAgent
  );
  const setBuildChannelDefaultRunner = useAppContext(
    (v) => v.requestHelpers.setBuildChannelDefaultRunner
  );
  const fallbackBuildChannelCliTask = useAppContext(
    (v) => v.requestHelpers.fallbackBuildChannelCliTask
  );
  const loadBuildChannelShareholderAsks = useAppContext(
    (v) => v.requestHelpers.loadBuildChannelShareholderAsks
  );
  const loadProjectChannelByChatId = useAppContext(
    (v) => v.requestHelpers.loadProjectChannelByChatId
  );
  const setBuildShareholderAskSetting = useAppContext(
    (v) => v.requestHelpers.setBuildShareholderAskSetting
  );
  const createBuildShareholderAsk = useAppContext(
    (v) => v.requestHelpers.createBuildShareholderAsk
  );
  const voteBuildShareholderAsk = useAppContext(
    (v) => v.requestHelpers.voteBuildShareholderAsk
  );
  const decideBuildShareholderAsk = useAppContext(
    (v) => v.requestHelpers.decideBuildShareholderAsk
  );
  const cancelBuildChannelCliTask = useAppContext(
    (v) => v.requestHelpers.cancelBuildChannelCliTask
  );
  const retryBuildChannelAskIntent = useAppContext(
    (v) => v.requestHelpers.retryBuildChannelAskIntent
  );
  const reconcileBuildChannelAskIntentByNonce = useAppContext(
    (v) => v.requestHelpers.reconcileBuildChannelAskIntentByNonce
  );
  const loadBuildChannelBatteryOffers = useAppContext(
    (v) => v.requestHelpers.loadBuildChannelBatteryOffers
  );
  const createBuildChannelBatteryOffer = useAppContext(
    (v) => v.requestHelpers.createBuildChannelBatteryOffer
  );
  const revokeBuildChannelBatteryOffer = useAppContext(
    (v) => v.requestHelpers.revokeBuildChannelBatteryOffer
  );
  const askIntentListenersRef = useRef<Set<TeamChatAskIntentOutcomeListener>>(
    new Set()
  );
  const registerAskIntentOutcomeListener = useCallback(
    (listener: TeamChatAskIntentOutcomeListener) => {
      askIntentListenersRef.current.add(listener);
      return () => {
        askIntentListenersRef.current.delete(listener);
      };
    },
    []
  );
  const notifyAskIntentSaved = useCallback(
    (payload: {
      clientNonce: string;
      messageId: number;
      receipt: TeamChatAskIntentReceipt | null;
    }) => {
      for (const listener of askIntentListenersRef.current) {
        listener.onSaved?.(payload);
      }
    },
    []
  );
  const notifyAskIntentSaveFailed = useCallback(
    (payload: {
      clientNonce: string;
      content: string;
      channelId: number;
      subchannelId?: number;
      error?: any;
    }) => {
      for (const listener of askIntentListenersRef.current) {
        listener.onSaveFailed?.(payload);
      }
    },
    []
  );

  const [state, setState] = useState<ProjectChannelState | null>(initialState);
  const branchId = personalBranchBuildId(state, viewerUserId, normalizedSubchannelId);
  const isMain = !normalizedSubchannelId && !state?.roomPermissions?.isBranchRoom;
  useAgentPresence(isMain ? state : null, setState);
  const {
    duty: branchDuty, failed: branchAgentsFailed,
    apply: applyBranchDuty, refresh: refreshBranchAgents
  } = useBranchAgents(branchId, viewerUserId);
  const roomDuty = isMain ? state?.cliDuty : branchDuty;
  const [messagesById, setMessagesById] = useState<
    Map<number, ProjectChannelMessage>
  >(() => new Map(queueMessages(initialState).map((m) => [m.id, m])));
  const [dutySaving, setDutySaving] = useState(false);
  const [cliDutyBusy, setCliDutyBusy] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');
  const askingRef = useRef(new Set<number>());
  const [actionError, setActionError] = useState('');
  const [cliGuideState, setCliGuideState] = useState<{
    open: boolean;
    agentLabel?: string | null;
  }>({ open: false, agentLabel: null });
  const [inPlacePortalContainer, setInPlacePortalContainer] =
    useState<HTMLDivElement | null>(null);
  const [inPlacePreview, setInPlacePreview] = useState<{
    open: boolean;
    tab: 'preview' | 'code' | 'changes';
    paths: string[];
    versionLabel?: string;
    artifactVersionId?: number | null;
  }>({ open: false, tab: 'preview', paths: [] });

  const prevInitialChannelIdRef = useRef<number>(
    Number(initialState?.link?.channelId || 0)
  );

  useEffect(() => {
    const nextChannelId = Number(initialState?.link?.channelId || 0);
    const prevChannelId = prevInitialChannelIdRef.current;
    prevInitialChannelIdRef.current = nextChannelId;
    setState(initialState);
    setMessagesById(
      new Map(queueMessages(initialState).map((m) => [m.id, m]))
    );
    setActionError('');
    if (!initialState?.link || (prevChannelId > 0 && prevChannelId !== nextChannelId)) {
      setInPlacePreview((prev) => (prev.open ? { ...prev, open: false } : prev));
      setCliGuideState((prev) =>
        prev.open ? { open: false, agentLabel: null } : prev
      );
    }
  }, [initialState]);

  const activeChannelId = state?.link?.channelId || 0;
  const activeChannelIdRef = useRef(activeChannelId);
  useEffect(() => {
    activeChannelIdRef.current = activeChannelId;
    setActionBusyId('');
  }, [activeChannelId]);
  const activeBuildId = state?.build?.id || 0;
  const cliBuildId = isMain ? activeBuildId : branchId;

  const syncSidebarCliDuty = useCallback(
    (nextState: ProjectChannelState | null) => {
      if (!nextState?.link || !nextState?.build) return;
      const resolvedLumineCliActive =
        nextState.permissions?.isFounder && nextState.cliDuty
          ? computeLumineCliActiveFromCliDuty(nextState.cliDuty)
          : Boolean(nextState.lumineCliActive);
      onUpdateChannelProjectMetadata({
        channelId: nextState.link.channelId,
        projectChannel: {
          // projectKind stays as the server gave it: it is only sent to
          // people Lumine Movies is open to
          buildId: nextState.build.id,
          buildTitle: nextState.build.title,
          buildThumbnailUrl: nextState.build.thumbnailUrl,
          channelKind: nextState.link.channelKind,
          lumineDutyMode: nextState.link.lumineDutyMode,
          buildOwnerId: nextState.build.ownerId,
          lumineCliActive: resolvedLumineCliActive,
          ...(nextState.permissions?.isFounder && nextState.cliDuty
            ? { cliDuty: nextState.cliDuty }
            : {})
        }
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    []
  );

  useEffect(() => {
    if (isMain && state?.link) {
      syncSidebarCliDuty(state);
    }
  }, [isMain, state, syncSidebarCliDuty]);

  useEffect(() => {
    if (!activeChannelId || !socket) return;

    function handleMessageUpdated(payload: {
      channelId?: number;
      subchannelId?: number;
      message?: ProjectChannelMessage;
    }) {
      if (
        Number(payload?.channelId) !== Number(activeChannelId) ||
        !payload?.message
      ) {
        return;
      }
      const msgSubchannelId = Math.max(
        0,
        Math.floor(
          Number(payload.subchannelId ?? payload.message.subchannelId ?? 0)
        )
      );
      if (msgSubchannelId !== normalizedSubchannelId) {
        return;
      }
      setMessagesById((prev) =>
        mergeMessagePreservingLocalVotes(prev, payload.message!, true)
      );
    }

    function handleChannelUpdated(payload: ProjectChannelUpdatedSocketPayload) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      setState((prev) => applyProjectChannelUpdatedEvent(prev, payload));
    }

    function handleNewMessageReceived(payload: NativeChatEvent) {
      const normalized = normalizeChannelMessage(payload, Number(activeChannelId));
      if (!normalized) return;
      if (Number(normalized.subchannelId || 0) !== normalizedSubchannelId) {
        return;
      }
      setMessagesById((prev) => {
        if (prev.has(normalized.id)) return prev;
        return mergeMessagePreservingLocalVotes(prev, normalized, true);
      });
    }

    function handleCliAgentsUpdated(payload: {
      buildId?: number;
      channelId?: number;
      cliDuty?: ProjectChannelCliDutySummary;
      lumineDutyMode?: LumineDutyMode;
      lumineCliActive?: boolean;
    }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (!cliBuildId || Number(payload.buildId) !== cliBuildId || !payload.cliDuty) return;
      if (!isMain) return applyBranchDuty(payload.cliDuty);
      const nextLumineCliActive =
        typeof payload.lumineCliActive === 'boolean'
          ? payload.lumineCliActive
          : computeLumineCliActiveFromCliDuty(payload.cliDuty);
      setState((prev) =>
        prev && prev.permissions?.isFounder
          ? {
              ...prev,
              cliDuty: payload.cliDuty,
              lumineCliActive: nextLumineCliActive,
              link: prev.link
                ? {
                    ...prev.link,
                    defaultCliAgentId: payload.cliDuty!.defaultCliAgentId,
                    ...(payload.lumineDutyMode
                      ? { lumineDutyMode: payload.lumineDutyMode }
                      : {})
                  }
                : prev.link
            }
          : prev
      );
    }

    function handleChannelUnlinked(payload: { channelId?: number }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      onUnlinked();
    }

    function handleChatMessageDeleted(payload: {
      channelId?: number;
      messageId?: number;
    }) {
      const deletedId = Number(payload?.messageId || 0);
      if (
        Number(payload?.channelId) !== Number(activeChannelId) ||
        deletedId <= 0
      ) {
        return;
      }
      setMessagesById((prev) => {
        if (!prev.has(deletedId)) return prev;
        const next = new Map(prev);
        next.delete(deletedId);
        return next;
      });
    }

    function handleBatteryOfferUpdated(payload: {
      channelId?: number;
      buildId?: number;
    }) {
      if (
        Number(payload?.channelId) !== Number(activeChannelId) ||
        normalizedSubchannelId > 0 ||
        !activeBuildId
      ) {
        return;
      }
      void loadBuildChannelBatteryOffers({ buildId: activeBuildId })
        .then((res: TeamBatteryOffersViewerPayload) => {
          if (res && typeof res === 'object' && Array.isArray(res.offers)) {
            setState((prev) => (prev ? { ...prev, batteryOffers: res } : prev));
          }
        })
        .catch(() => null);
    }

    function handleShareholderAskUpdated(payload: {
      channelId?: number;
      buildId?: number;
    }) {
      if (
        Number(payload?.channelId) !== Number(activeChannelId) ||
        normalizedSubchannelId > 0 ||
        !activeBuildId
      ) {
        return;
      }
      void loadBuildChannelShareholderAsks({ buildId: activeBuildId })
        .then((res: ShareholderAskChannelState) => {
          if (res && typeof res === 'object' && Array.isArray(res.requests)) {
            setState((prev) =>
              prev ? { ...prev, shareholderAsk: res } : prev
            );
          }
        })
        .catch(() => null);
    }

    socket.on('project_channel_message_updated', handleMessageUpdated);
    socket.on('project_channel_updated', handleChannelUpdated);
    socket.on('project_channel_cli_agents_updated', handleCliAgentsUpdated);
    socket.on('project_channel_battery_offer_updated', handleBatteryOfferUpdated);
    socket.on('project_channel_shareholder_ask_updated', handleShareholderAskUpdated);
    socket.on('project_channel_unlinked', handleChannelUnlinked);
    socket.on('new_message_received', handleNewMessageReceived);
    socket.on('chat_message_deleted', handleChatMessageDeleted);
    return () => {
      socket.off('project_channel_message_updated', handleMessageUpdated);
      socket.off('project_channel_updated', handleChannelUpdated);
      socket.off('project_channel_cli_agents_updated', handleCliAgentsUpdated);
      socket.off('project_channel_battery_offer_updated', handleBatteryOfferUpdated);
      socket.off('project_channel_shareholder_ask_updated', handleShareholderAskUpdated);
      socket.off('project_channel_unlinked', handleChannelUnlinked);
      socket.off('new_message_received', handleNewMessageReceived);
      socket.off('chat_message_deleted', handleChatMessageDeleted);
    };
  }, [
    applyBranchDuty,
    cliBuildId,
    isMain,
    activeBuildId,
    activeChannelId,
    loadBuildChannelBatteryOffers,
    loadBuildChannelShareholderAsks,
    normalizedSubchannelId,
    onUnlinked
  ]);

  // Gaining or losing the CEO role changes who may ask Lumine here.
  useEffect(() => {
    if (!activeBuildId || !activeChannelId) return;
    let cancelled = false;
    async function handleCeoUpdated(update: { buildId?: number }) {
      if (Number(update?.buildId || 0) !== Number(activeBuildId)) return;
      const latest = await loadProjectChannelByChatId({
        channelId: activeChannelId,
        subchannelId: normalizedSubchannelId
      }).catch(() => null);
      if (cancelled || !latest?.permissions) return;
      setState((prev) =>
        prev
          ? {
              ...prev,
              build: latest.build,
              permissions: latest.permissions,
              roomPermissions: latest.roomPermissions,
              cliDuty: latest.cliDuty,
              batteryOffers: latest.batteryOffers,
              shareholderAsk: latest.shareholderAsk,
              lumineCliActive: latest.lumineCliActive
            }
          : prev
      );
    }
    socket.on('build_ceo_updated', handleCeoUpdated);
    return () => {
      cancelled = true;
      socket.off('build_ceo_updated', handleCeoUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable helper
  }, [activeBuildId, activeChannelId, normalizedSubchannelId]);

  const handleDutyModeChange = useCallback(
    async (nextMode: LumineDutyMode) => {
      if (dutySaving || !activeBuildId) return;
      setDutySaving(true);
      try {
        const res = await updateProjectChannelDutyMode({
          buildId: activeBuildId,
          lumineDutyMode: nextMode
        });
        if (res?.lumineDutyMode) {
          setState((prev) =>
            prev?.link
              ? {
                  ...prev,
                  link: { ...prev.link, lumineDutyMode: res.lumineDutyMode }
                }
              : prev
          );
        }
      } finally {
        setDutySaving(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, dutySaving]
  );

  const handleUnlink = useCallback(async () => {
    if (!state?.permissions.canManageLink || !activeBuildId) return;
    await unlinkBuildProjectChannel({ buildId: activeBuildId });
    onUnlinked();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
  }, [
    activeBuildId,
    onUnlinked,
    state?.permissions.canManageLink
  ]);

  const handleOpenInPlacePreview = useCallback(
    (
      tab: 'preview' | 'code' | 'changes' = 'preview',
      paths: string[] = [],
      versionLabel?: string,
      artifactVersionId?: number | null
    ) => {
      setInPlacePreview({
        open: true,
        tab,
        paths,
        versionLabel,
        artifactVersionId: artifactVersionId || null
      });
    },
    []
  );

  const handleWatchLumineCode = useCallback(() => {
    if (!activeBuildId) return;
    setInPlacePreview((prev) => (prev.open ? { ...prev, open: false } : prev));
    const target = buildWatchLumineCodeRouteTarget(activeBuildId);
    navigate(target.pathname, { state: target.state });
  }, [activeBuildId, navigate]);

  const orderedMessages = useMemo(
    () => Array.from(messagesById.values()).sort((a, b) => a.id - b.id),
    [messagesById]
  );

  const liveRunsByMessageId = useProjectChannelLumineStream({
    channelId: activeChannelId,
    messages: orderedMessages
  });

  const askQueue = useMemo(
    () => resolveAskQueue(orderedMessages, liveRunsByMessageId, roomDuty),
    [liveRunsByMessageId, orderedMessages, roomDuty]
  );
  const hasActiveLumineRun = askQueue.count > 0;

  const handleSendInPlaceMessage = useCallback(
    async (text: string, targetMessageId?: number | null) => {
      if (!postProjectChannelMessage || !activeBuildId) return;
      const res = await postProjectChannelMessage({
        buildId: activeBuildId,
        content: text,
        ...(targetMessageId ? { targetMessageId } : {})
      });
      if (res?.message) {
        setMessagesById((prev) =>
          mergeMessagePreservingLocalVotes(prev, res.message, false)
        );
      }
      const autoReplyMsg =
        res?.proposalMessage || res?.lumineAutoPrompt?.message || null;
      if (autoReplyMsg) {
        setMessagesById((prev) =>
          mergeMessagePreservingLocalVotes(prev, autoReplyMsg, false)
        );
      }
      if (
        res?.lumineAutoPrompt?.triggered === false &&
        res?.lumineAutoPrompt?.errorMessage
      ) {
        setActionError(String(res.lumineAutoPrompt.errorMessage));
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId]
  );

  const handleUpsertMessage = useCallback((message: ProjectChannelMessage) => {
    setMessagesById((prev) =>
      mergeMessagePreservingLocalVotes(prev, message, false)
    );
  }, []);

  const applyCliDutyResponse = useCallback((res: any) => {
    if (!res || !Array.isArray(res.agents)) return;
    if (!isMain) return applyBranchDuty(res);
    const nextCliDuty: ProjectChannelCliDutySummary = {
      defaultCliAgentId: res.defaultCliAgentId ?? null,
      agents: res.agents
    };
    const nextLumineCliActive =
      typeof res.lumineCliActive === 'boolean'
        ? res.lumineCliActive
        : computeLumineCliActiveFromCliDuty(nextCliDuty);
    setState((prev) =>
      prev && prev.build.id === cliBuildId && !prev.roomPermissions?.isBranchRoom
        ? {
            ...prev,
            cliDuty: nextCliDuty,
            lumineCliActive: nextLumineCliActive,
            link: prev.link
              ? {
                  ...prev.link,
                  defaultCliAgentId: nextCliDuty.defaultCliAgentId,
                  ...(res.lumineDutyMode
                    ? { lumineDutyMode: res.lumineDutyMode }
                    : {})
                }
              : prev.link
          }
        : prev
    );
  }, [applyBranchDuty, cliBuildId, isMain]);

  const handleSetDefaultRunner = useCallback(
    async (defaultCliAgentId: number | null) => {
      if (!isMain || !cliBuildId || cliDutyBusy) return;
      setCliDutyBusy(true);
      setActionError('');
      try {
        const res = await setBuildChannelDefaultRunner({
          buildId: cliBuildId,
          defaultCliAgentId
        });
        applyCliDutyResponse(res);
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not update default runner.'
        );
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [cliBuildId, applyCliDutyResponse, cliDutyBusy, isMain]
  );

  const handleAssignCliAgent = useCallback(
    async (input: {
      agentName: string;
      providerLabel?: string;
      dailyTaskLimit?: number | null;
      setAsDefault?: boolean;
    }) => {
      if (!cliBuildId) return null;
      setCliDutyBusy(true);
      setActionError('');
      try {
        const res = await assignBuildChannelCliAgent({
          ...input,
          buildId: cliBuildId,
          setAsDefault: isMain && input.setAsDefault
        });
        applyCliDutyResponse(res);
        return res?.agent || null;
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [cliBuildId, applyCliDutyResponse, isMain]
  );

  const handleUpdateCliAgent = useCallback(
    async (input: {
      agentId: number;
      isEnabled?: boolean;
      dailyTaskLimit?: number | null;
    }) => {
      if (!cliBuildId || cliDutyBusy) return;
      setCliDutyBusy(true);
      setActionError('');
      try {
        const res = await updateBuildChannelCliAgent({
          ...input,
          buildId: cliBuildId
        });
        applyCliDutyResponse(res);
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not update CLI agent.'
        );
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [cliBuildId, applyCliDutyResponse, cliDutyBusy]
  );

  const handleRemoveCliAgent = useCallback(
    async (agentId: number) => {
      if (!cliBuildId || cliDutyBusy) return;
      setCliDutyBusy(true);
      setActionError('');
      try {
        const res = await removeBuildChannelCliAgent({
          buildId: cliBuildId,
          agentId
        });
        applyCliDutyResponse(res);
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not unassign CLI agent.'
        );
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [cliBuildId, applyCliDutyResponse, cliDutyBusy]
  );

  const handleLoadBatteryOffers = useCallback(async () => {
    if (!activeBuildId || normalizedSubchannelId > 0) return null;
    try {
      const res = (await loadBuildChannelBatteryOffers({
        buildId: activeBuildId
      })) as TeamBatteryOffersViewerPayload;
      if (res && typeof res === 'object' && Array.isArray(res.offers)) {
        setState((prev) => (prev ? { ...prev, batteryOffers: res } : prev));
        return res;
      }
      return null;
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
  }, [activeBuildId, normalizedSubchannelId]);

  const handleCreateBatteryOffer = useCallback(
    async ({ capEnergyUnits, percent }: { capEnergyUnits: number; percent: number }) => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setCliDutyBusy(true);
      setActionError('');
      try {
        await createBuildChannelBatteryOffer({
          buildId: activeBuildId,
          capEnergyUnits,
          percent
        });
        await handleLoadBatteryOffers();
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, handleLoadBatteryOffers, normalizedSubchannelId]
  );

  const handleRevokeBatteryOffer = useCallback(
    async (offerId: number) => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setCliDutyBusy(true);
      setActionError('');
      try {
        await revokeBuildChannelBatteryOffer({
          buildId: activeBuildId,
          offerId
        });
        await handleLoadBatteryOffers();
      } finally {
        setCliDutyBusy(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, handleLoadBatteryOffers, normalizedSubchannelId]
  );

  const handleToggleShareholderAskSetting = useCallback(
    async (allowShareholderAsk: boolean) => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setActionBusyId('sh-setting');
      setActionError('');
      try {
        const res = await setBuildShareholderAskSetting({
          buildId: activeBuildId,
          allowShareholderAsk
        });
        if (res?.shareholderAsk) {
          setState((prev) =>
            prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
          );
        }
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not update shareholder request setting.'
        );
      } finally {
        setActionBusyId('');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, normalizedSubchannelId]
  );

  const handleCreateShareholderAsk = useCallback(
    async (messageId: number) => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setActionBusyId(`sh-create-${messageId}`);
      setActionError('');
      try {
        const res = await createBuildShareholderAsk({
          buildId: activeBuildId,
          messageId
        });
        if (res?.shareholderAsk) {
          setState((prev) =>
            prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
          );
        }
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not create shareholder request.'
        );
      } finally {
        setActionBusyId('');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, normalizedSubchannelId]
  );

  const handleVoteShareholderAsk = useCallback(
    async (requestId: number, vote: ShareholderAskVoteChoice) => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setActionBusyId(`sh-vote-${requestId}`);
      setActionError('');
      try {
        const res = await voteBuildShareholderAsk({
          buildId: activeBuildId,
          requestId,
          vote
        });
        if (res?.shareholderAsk) {
          setState((prev) =>
            prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
          );
        }
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not submit your vote.'
        );
      } finally {
        setActionBusyId('');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, normalizedSubchannelId]
  );

  const handleDecideShareholderAsk = useCallback(
    async (requestId: number, decision: 'approve' | 'dismiss') => {
      if (!activeBuildId || normalizedSubchannelId > 0) return;
      setActionBusyId(`sh-decide-${requestId}-${decision}`);
      setActionError('');
      try {
        const res = await decideBuildShareholderAsk({
          buildId: activeBuildId,
          requestId,
          decision
        });
        if (res?.shareholderAsk) {
          setState((prev) =>
            prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
          );
        }
        if (res?.message) {
          setMessagesById((prev) =>
            mergeMessagePreservingLocalVotes(prev, res.message, false)
          );
        }
      } catch (err: any) {
        setActionError(
          err?.response?.data?.error ||
            err?.message ||
            'Could not resolve this shareholder request.'
        );
      } finally {
        setActionBusyId('');
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
    [activeBuildId, normalizedSubchannelId]
  );

  const contextValue = useMemo<ProjectChannelChatContextValue | null>(() => {
    if (!state?.link) return null;
    const buildId = state.build.id;
    const activeTargetBuildId =
      state.activeBranch &&
      Number(state.activeBranch.subchannelId) === normalizedSubchannelId
        ? Number(state.activeBranch.branchBuildId)
        : buildId;
    return {
      state: isMain ? state : { ...state, cliDuty: roomDuty, lumineCliActive: false },
      branchAgentsFailed,
      refreshBranchAgents: branchId ? refreshBranchAgents : undefined,
      activeSubchannelId: normalizedSubchannelId,
      viewerUserId,
      messagesById,
      liveRunsByMessageId,
      hasActiveLumineRun,
      askQueue,
      actionBusyId,
      actionError,
      onClearActionError: () => setActionError(''),
      onShowActionError: (msg: string) => setActionError(msg),
      onUpsertMessage: handleUpsertMessage,
      registerAskIntentOutcomeListener,
      notifyAskIntentSaved,
      notifyAskIntentSaveFailed,
      onRetryAskIntent: async ({
        intentId,
        targetRunner,
        targetAgentId,
        queueDraft
      }: {
        intentId: number;
        targetRunner?: 'builtin' | 'cli' | null;
        targetAgentId?: number | null;
        queueDraft?: boolean;
      }) => {
        setActionBusyId(`retry-intent-${intentId}`);
        setActionError('');
        try {
          const res = await retryBuildChannelAskIntent({
            buildId,
            intentId,
            targetRunner,
            targetAgentId,
            queueDraft
          });
          const replyMsg = res?.message || res?.askIntentReceipt?.message;
          if (replyMsg) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, replyMsg, false)
            );
          }
          return (res?.askIntentReceipt as TeamChatAskIntentReceipt) || null;
        } catch (err: any) {
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not retry Lumine right now.'
          );
          return null;
        } finally {
          setActionBusyId('');
        }
      },
      onReconcileAskIntentByNonce: async ({
        clientNonce,
        subchannelId = 0
      }: {
        clientNonce: string;
        subchannelId?: number;
      }) => {
        try {
          const res = await reconcileBuildChannelAskIntentByNonce({
            buildId,
            clientNonce,
            subchannelId
          });
          if (res?.receipt?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.receipt.message, false)
            );
          }
          return res || null;
        } catch (err: any) {
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not check message delivery right now.'
          );
          return null;
        }
      },
      dutySaving,
      cliDutyBusy,
      onDutyModeChange: handleDutyModeChange,
      onSetDefaultRunner: handleSetDefaultRunner,
      onAssignCliAgent: handleAssignCliAgent,
      onUpdateCliAgent: handleUpdateCliAgent,
      onRemoveCliAgent: handleRemoveCliAgent,
      onLoadBatteryOffers: handleLoadBatteryOffers,
      onCreateBatteryOffer: handleCreateBatteryOffer,
      onRevokeBatteryOffer: handleRevokeBatteryOffer,
      onToggleShareholderAskSetting: handleToggleShareholderAskSetting,
      onCreateShareholderAsk: handleCreateShareholderAsk,
      onVoteShareholderAsk: handleVoteShareholderAsk,
      onDecideShareholderAsk: handleDecideShareholderAsk,
      onOpenPlay: () => navigate(`/app/${buildId}`),
      onOpenStudio: () => navigate(`/build/${activeTargetBuildId}`),
      onWatchLumineCode: handleWatchLumineCode,
      onOpenInPlacePreview: handleOpenInPlacePreview,
      onReply: handleSendInPlaceMessage,
      onUnlink:
        normalizedSubchannelId === 0 && state.permissions.canManageLink
          ? handleUnlink
          : undefined,
      onAskLumine: async (
        messageId: number,
        target?: AskLumineTargetOptions
      ) => {
        // A second tap can land before the button turns off.
        if (askingRef.current.has(messageId)) return;
        askingRef.current.add(messageId);
        // An answer can take a while. It belongs to the chat it was asked in.
        const stillHere = () => activeChannelIdRef.current === activeChannelId;
        setActionBusyId(`ask-${messageId}`);
        setActionError('');
        try {
          const res = await askLumineOnProjectChannelMessage(
            buildAskLumineRequest(buildId, messageId, {
              ...target,
              ...(normalizedSubchannelId > 0
                ? { subchannelId: normalizedSubchannelId }
                : {})
            })
          );
          if (res?.message && stillHere()) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
          // Server owns execution and streams live progress right into /chat;
          // stay right here instead of forcing navigation to /build.
        } catch (err: any) {
          console.error('[ProjectChannel] Ask Lumine failed:', err);
          if (stillHere()) setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not ask Lumine right now. Please try again.'
          );
        } finally {
          askingRef.current.delete(messageId);
          setActionBusyId((id) => (id === `ask-${messageId}` ? '' : id));
        }
      },
      onFallbackCliTask: async (taskId: number) => {
        setActionBusyId(`fallback-${taskId}`);
        setActionError('');
        try {
          const res = await fallbackBuildChannelCliTask({
            buildId,
            taskId
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
        } catch (err: any) {
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not switch to Built-in Lumine right now.'
          );
        } finally {
          setActionBusyId('');
        }
      },
      onCancelCliTask: async (taskId: number) => {
        setActionBusyId(`cancel-cli-${taskId}`);
        setActionError('');
        try {
          const res = await cancelBuildChannelCliTask({
            buildId,
            taskId
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
        } catch (err: any) {
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not cancel CLI task right now.'
          );
        } finally {
          setActionBusyId('');
        }
      },
      onApproveProposal: async (messageId: number) => {
        setActionBusyId(`approve-${messageId}`);
        setActionError('');
        try {
          const res = await approveProjectChannelProposal({
            buildId,
            messageId
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
        } catch (err: any) {
          console.error('[ProjectChannel] Approve proposal failed:', err);
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not approve preview build right now.'
          );
        } finally {
          setActionBusyId('');
        }
      },
      onDismissProposal: async (messageId: number) => {
        setActionBusyId(`dismiss-${messageId}`);
        setActionError('');
        try {
          const res = await dismissProjectChannelProposal({
            buildId,
            messageId
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
        } catch (err: any) {
          console.error('[ProjectChannel] Dismiss proposal failed:', err);
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not cancel right now.'
          );
        } finally {
          setActionBusyId('');
        }
      },
      onTryOptionB: async (sourceMessageId: number) => {
        setActionBusyId(`optb-${sourceMessageId}`);
        setActionError('');
        try {
          const res = await createProjectChannelProposal({
            buildId,
            sourceMessageId,
            optionLabel: 'Option B'
          });
          const createdMsg = res?.message || res?.proposalMessage;
          if (createdMsg) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, createdMsg, false)
            );
          }
        } catch (err: any) {
          console.error('[ProjectChannel] Option B failed:', err);
          setActionError(
            err?.response?.data?.error ||
              err?.message ||
              'Could not generate Option B right now.'
          );
        } finally {
          setActionBusyId('');
        }
      },
      onHandToCli: () => setCliGuideState({ open: true, agentLabel: null }),
      onOpenCliGuide: (agentLabel?: string | null) =>
        setCliGuideState({ open: true, agentLabel }),
      onInspectPreview: (artifactVersionId: number) =>
        handleOpenInPlacePreview(
          'preview',
          [],
          undefined,
          artifactVersionId || null
        ),
      onInspectDiff: (_messageId: number, paths: string[]) =>
        handleOpenInPlacePreview('changes', paths),
      onToggleVote: async (
        messageId: number,
        voteKind: ProjectChannelVoteKind
      ) => {
        setActionBusyId(`vote-${messageId}-${voteKind}`);
        try {
          const res = await toggleProjectChannelVote({
            buildId,
            messageId,
            voteKind
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
        } finally {
          setActionBusyId('');
        }
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
  }, [
    actionBusyId,
    actionError,
    branchAgentsFailed,
    branchId,
    refreshBranchAgents,
    roomDuty,
    isMain,
    cliDutyBusy,
    dutySaving,
    handleAssignCliAgent,
    handleDutyModeChange,
    handleLoadBatteryOffers,
    handleCreateBatteryOffer,
    handleRevokeBatteryOffer,
    handleToggleShareholderAskSetting,
    handleCreateShareholderAsk,
    handleVoteShareholderAsk,
    handleDecideShareholderAsk,
    handleOpenInPlacePreview,
    handleSendInPlaceMessage,
    handleRemoveCliAgent,
    handleSetDefaultRunner,
    handleUnlink,
    handleUpdateCliAgent,
    handleUpsertMessage,
    handleWatchLumineCode,
    hasActiveLumineRun,
    askQueue,
    liveRunsByMessageId,
    messagesById,
    navigate,
    normalizedSubchannelId,
    state,
    viewerUserId
  ]);

  return (
    <ProjectChannelChatContext.Provider value={contextValue}>
      <TeamChatLumineChannel.Provider
        value={
          normalizedSubchannelId === 0
            ? teamChatLumineChannel(state, viewerUserId)
            : null
        }
      >
        <TeamChatLumineAccessContext.Provider
          value={teamChatLumineAccess(state, viewerUserId, normalizedSubchannelId)}
        >
          {children}
        </TeamChatLumineAccessContext.Provider>
      </TeamChatLumineChannel.Provider>
      {actionError ? (
        <div
          role="alert"
          data-testid="pc-chat-action-error"
          className={errorBannerClass}
          style={{
            position: 'fixed',
            bottom: '8.4rem',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 1200,
            maxWidth: 'min(92vw, 520px)',
            display: 'flex',
            alignItems: 'center',
            gap: '1rem',
            boxShadow: '0 8px 24px rgba(15, 23, 42, 0.14)'
          }}
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
            style={{
              border: 'none',
              background: 'transparent',
              color: 'inherit',
              fontWeight: 800,
              cursor: 'pointer',
              padding: '0 0.25rem'
            }}
          >
            &times;
          </button>
        </div>
      ) : null}
      {state?.link && contextValue ? (
        <>
          <InPlacePreviewModal
            isOpen={inPlacePreview.open}
            initialTab={inPlacePreview.tab}
            focusPaths={inPlacePreview.paths}
            versionLabel={inPlacePreview.versionLabel}
            artifactVersionId={inPlacePreview.artifactVersionId}
            state={state}
            messages={orderedMessages.filter(
              (m) =>
                state.messages.some((row) => row.id === m.id) ||
                // Skip updates to messages older than the loaded history.
                (m.id >= (state.messages[0]?.id || 0) &&
                  !state.activeReplies?.some((reply) => reply.id === m.id))
            )}
            liveRunsByMessageId={liveRunsByMessageId}
            askQueue={askQueue}
            activeRunState={hasActiveLumineRun ? 'running' : 'idle'}
            actionBusyId={actionBusyId}
            onPortalContainerChange={setInPlacePortalContainer}
            onClose={() =>
              setInPlacePreview((prev) => ({ ...prev, open: false }))
            }
            onOpenFullStudio={(intent) => {
              setInPlacePreview((prev) => ({ ...prev, open: false }));
              navigate(`/build/${state.build.id}`, {
                state: intent ? { initialStageTab: intent } : null
              });
            }}
            onWatchLumineCode={contextValue.onWatchLumineCode}
            onOpenPlay={() => {
              setInPlacePreview((prev) => ({ ...prev, open: false }));
              navigate(`/app/${state.build.id}`);
            }}
            onAskLumine={contextValue.onAskLumine}
            onApproveProposal={contextValue.onApproveProposal}
            onDismissProposal={contextValue.onDismissProposal}
            onFallbackCliTask={contextValue.onFallbackCliTask}
            onCancelCliTask={contextValue.onCancelCliTask}
            onTryOptionB={contextValue.onTryOptionB}
            onHandToCli={contextValue.onHandToCli}
            onOpenCliGuide={contextValue.onOpenCliGuide}
            onToggleVote={contextValue.onToggleVote}
            onSendMessage={
              state.permissions.canWrite ? handleSendInPlaceMessage : undefined
            }
          />
          <CliGuideModal
            isOpen={cliGuideState.open}
            buildId={state.build.id}
            projectTitle={state.build.title}
            agentLabel={cliGuideState.agentLabel}
            portalTarget={
              inPlacePreview.open ? inPlacePortalContainer : undefined
            }
            onClose={() => setCliGuideState({ open: false, agentLabel: null })}
          />
        </>
      ) : null}
    </ProjectChannelChatContext.Provider>
  );
}
