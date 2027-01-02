import AiFrame from '~/components/Avatar/AiFrame';
import { mergeReply, queueMessages, resolveAskQueue } from './askQueue';
import { useAgentPresence } from './useAgentPresence';
import {
  buildAskLumineRequest,
  normalizeChannelMessage,
  type NativeChatEvent,
  isNewerLive,
  noteLiveUpdate
} from './channelMessages';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import { socket } from '~/constants/sockets/api';
import { onSocketAuthReady } from '~/helpers/socketAuthReady';
import {
  useAppContext,
  useChatContext,
  useKeyContext,
  useViewContext
} from '~/contexts';
import { trackTeamChatPanel } from '~/helpers/watchedTeamChats';
import useChatLastReadReconciler from '~/helpers/hooks/useChatLastReadReconciler';
import ChoiceMenu from '../ChoiceMenu';
import CliGuideModal from './CliGuideModal';
import { finishedLumineRepliesKey } from './lumineReplyHelpers';
import ProjectMessageRow from './ProjectMessageRow';
import ProjectMessageList from './ProjectMessageList';
import ProjectStrip from './ProjectStrip';
import StudioReplyBar from './StudioReplyBar';
import {
  applyProjectChannelUpdatedEvent,
  type ProjectChannelUpdatedSocketPayload
} from './publishStateHelpers';
import { useProjectChannelLumineStream } from './useProjectChannelLumineStream';
import {
  activationAvatarClass,
  activationBodyClass,
  activationCardClass,
  activationHeaderClass,
  activationLinkLabelClass,
  activationLinkSectionClass,
  activationPendingStatusClass,
  activationPrimaryBtnClass,
  activationRequestNoteInputClass,
  activationRequestWrapClass,
  activationSecondaryBtnClass,
  activationSubLabelClass,
  activationTitleClass,
  composerInputClass,
  composerWrapClass,
  errorBannerClass,
  lumineAvatarImgClass,
  projectChannelRootClass,
  sendBtnClass,
  studioComposerOuterClass,
  emptyTeamChatClass,
  teamChatNoteClass
} from './styles';
import useTeamPosting, {
  ALONE_NOTE
} from '~/components/TeamPosting/useTeamPosting';
import {
  getTeamChatRequestErrorInfo,
  isAlreadyActiveTeamChatError,
  resolveEmptyTeamChannelCardMode
} from '~/helpers/buildTeamChatRequestHelpers';
import type {
  AskLumineTargetOptions,
  LumineDutyMode,
  ProjectChannelCliDutySummary,
  ProjectChannelMessage,
  ProjectChannelProps,
  ProjectChannelState,
  ProjectChannelVoteKind
} from './types';

// P1 #9: Preserve each viewer's local viewerVotes when merging room-wide socket
// broadcasts; only authoritative HTTP responses overwrite viewerVotes.
export function mergeCanonicalMessage(
  messages: ProjectChannelMessage[],
  incoming: ProjectChannelMessage,
  preserveLocalViewerVotes = false
): ProjectChannelMessage[] {
  const idx = messages.findIndex((m) => m.id === incoming.id);
  if (idx >= 0) {
    const next = [...messages];
    next[idx] = mergeReply(messages[idx], incoming, preserveLocalViewerVotes);
    return next;
  }
  return [...messages, incoming].sort((a, b) => a.id - b.id);
}

function mergeChannelReply(
  state: ProjectChannelState,
  incoming: ProjectChannelMessage,
  preserveLocalViewerVotes: boolean
) {
  const key =
    state.activeReplies?.some((reply) => reply.id === incoming.id) &&
    !state.messages.some((row) => row.id === incoming.id)
      ? 'activeReplies'
      : 'messages';
  return {
    ...state,
    [key]: mergeCanonicalMessage(state[key] || [], incoming, preserveLocalViewerVotes)
  };
}

export default function ProjectChannel({
  surface,
  buildId,
  channelId,
  initialState = null,
  studioBridge,
  chatBridge,
  onUnlinked,
  className
}: ProjectChannelProps) {
  const navigate = useNavigate();
  const myUserId = useKeyContext((v) => v.myState.userId);
  const onUpsertProjectChannelSummary = useChatContext(
    (v) => v.actions.onUpsertProjectChannelSummary
  );
  const onUpdateChannelProjectMetadata = useChatContext(
    (v) => v.actions.onUpdateChannelProjectMetadata
  );
  const loadProjectChannel = useAppContext(
    (v) => v.requestHelpers.loadProjectChannel
  );
  const loadProjectChannelByChatId = useAppContext(
    (v) => v.requestHelpers.loadProjectChannelByChatId
  );
  const activateStudioProjectChannel = useAppContext(
    (v) => v.requestHelpers.activateStudioProjectChannel
  );
  const requestBuildTeamChat = useAppContext(
    (v) => v.requestHelpers.requestBuildTeamChat
  );
  const linkBuildProjectChannel = useAppContext(
    (v) => v.requestHelpers.linkBuildProjectChannel
  );
  const unlinkBuildProjectChannel = useAppContext(
    (v) => v.requestHelpers.unlinkBuildProjectChannel
  );
  const updateProjectChannelDutyMode = useAppContext(
    (v) => v.requestHelpers.updateProjectChannelDutyMode
  );
  const postProjectChannelMessage = useAppContext(
    (v) => v.requestHelpers.postProjectChannelMessage
  );
  const askLumineOnProjectChannelMessage = useAppContext(
    (v) => v.requestHelpers.askLumineOnProjectChannelMessage
  );
  const createProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.createProjectChannelProposal
  );
  const approveProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.approveProjectChannelProposal
  );
  const dismissProjectChannelProposal = useAppContext(
    (v) => v.requestHelpers.dismissProjectChannelProposal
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
  const cancelBuildChannelCliTask = useAppContext(
    (v) => v.requestHelpers.cancelBuildChannelCliTask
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

  const [state, setState] = useState<ProjectChannelState | null>(initialState);
  useAgentPresence(state, setState);
  const [loading, setLoading] = useState(!initialState);
  const [error, setError] = useState('');
  const [composerText, setComposerText] = useState('');
  const [replyTarget, setReplyTarget] = useState<ProjectChannelMessage | null>(
    null
  );
  const [sending, setSending] = useState(false);
  const composerInputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [panelShown, setPanelShown] = useState(false);
  const [dutySaving, setDutySaving] = useState(false);
  const [cliDutyBusy, setCliDutyBusy] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');
  const [requestNote, setRequestNote] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    () => initialState?.eligibleGroups?.[0]?.channelId || 0
  );
  const [cliGuideState, setCliGuideState] = useState<{
    open: boolean;
    agentLabel?: string | null;
  }>({ open: false, agentLabel: null });
  const studioBridgeRef = useRef(studioBridge);
  studioBridgeRef.current = studioBridge;
  const askingRef = useRef(new Set<number>());
  const openBuildIdRef = useRef(0);
  useEffect(() => {
    openBuildIdRef.current = state?.build.id || 0;
  }, [state?.build.id]);
  const refreshRef = useRef({
    target: '',
    last: 0,
    shown: 0,
    live: new Map<number, number>()
  });

  const refreshState = useCallback(async (quiet = false) => {
    if (!buildId && !channelId) return;
    const refresh = refreshRef.current;
    const target = [surface, buildId, channelId].join();
    const turn = ++refresh.last;
    refresh.target = target;
    // Late answers must not undo a newer one or land on another project.
    const isLate = () => refresh.target !== target || turn < refresh.shown;
    if (!quiet) {
      setLoading(true);
      setError('');
    }
    try {
      const data =
        surface === 'chat' && channelId
          ? await loadProjectChannelByChatId({ channelId })
          : buildId
            ? await loadProjectChannel({ buildId })
            : null;
      if (isLate()) return;
      refresh.shown = turn;
      if (data && data.build) {
        setState((prev) => {
          if (!prev || prev.link?.channelId !== data.link?.channelId) return data;
          const known = new Map(queueMessages(prev).map((row) => [row.id, row]));
          const keepNewer = (row: ProjectChannelMessage) =>
            (isNewerLive(refresh.live, row.id, turn) && known.get(row.id)) || row;
          return {
            ...data,
            messages: data.messages.map(keepNewer),
            ...(data.activeReplies
              ? { activeReplies: data.activeReplies.map(keepNewer) }
              : {})
          };
        });
        if (
          !data.link &&
          Array.isArray(data.eligibleGroups) &&
          data.eligibleGroups.length > 0
        ) {
          setSelectedGroupId(keepChosenGroup(data.eligibleGroups));
        }
      } else {
        setState(null);
      }
    } catch (err: any) {
      if (quiet || isLate()) return;
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to load Project Channel'
      );
    } finally {
      if (!quiet && refresh.target === target) setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- stable context helpers
  }, [buildId, channelId, surface]);

  // Replies that finished while this tab was offline sent no update here.
  const isLinked = Boolean(state?.link);
  useEffect(() => {
    if (!isLinked) return;
    return onSocketAuthReady(() => void refreshState(true));
  }, [refreshState, isLinked]);

  const activeBuildIdForReset = state?.build?.id || buildId || 0;
  const activeChannelIdForReset = state?.link?.channelId || channelId || 0;
  useEffect(() => {
    setReplyTarget(null);
    setRequestNote('');
  }, [activeBuildIdForReset, activeChannelIdForReset]);

  const linkedChannelId = Number(state?.link?.channelId || 0);
  useEffect(() => {
    if (surface !== 'studio' || loading || !linkedChannelId) return;
    const panel = panelRef.current;
    if (!panel) return;
    let untrack: (() => void) | null = null;
    const observer = new IntersectionObserver((entries) => {
      const shown = entries[entries.length - 1].isIntersecting;
      untrack?.();
      untrack = shown ? trackTeamChatPanel(linkedChannelId, panel) : null;
      setPanelShown(shown);
    });
    observer.observe(panel);
    return () => {
      untrack?.();
      observer.disconnect();
      setPanelShown(false);
    };
  }, [linkedChannelId, loading, surface]);

  // A reply that finished while the owner was away is read once they see it in
  // this panel. The chat's own unread state can't say so alone: the chat may not
  // be loaded, or a teammate's message may keep it unread.
  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const linkedChatIsUnread = useChatContext(
    (v) => Number(v.state.channelsObj?.[linkedChannelId]?.numUnreads || 0) > 0
  );
  const { reconcileSeenLumineReply } = useChatLastReadReconciler();
  const isOwner = Boolean(state?.permissions?.isFounder);
  const finishedReplies = finishedLumineRepliesKey(state?.messages || []);
  const seenRepliesRef = useRef('');
  useEffect(() => {
    if (!isOwner || !panelShown || !pageVisible || !finishedReplies) return;
    const seenReplies = `${linkedChannelId}:${finishedReplies}`;
    if (!linkedChatIsUnread && seenRepliesRef.current === seenReplies) return;
    seenRepliesRef.current = seenReplies;
    void reconcileSeenLumineReply(linkedChannelId).then((cleared) => {
      // Try again the next time the panel comes into view.
      if (!cleared && seenRepliesRef.current === seenReplies) {
        seenRepliesRef.current = '';
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- unstable helper
  }, [
    finishedReplies,
    isOwner,
    linkedChannelId,
    linkedChatIsUnread,
    pageVisible,
    panelShown
  ]);

  // Gaining or losing the CEO role changes who may ask Lumine here. The owner
  // made the change, perhaps in a window opened from here: keep it on screen.
  const viewerIsFounder = Boolean(state?.permissions?.isFounder);
  useEffect(() => {
    const targetBuildId = Number(state?.build?.id || 0);
    if (!targetBuildId) return;
    function handleCeoUpdated(update: { buildId?: number }) {
      if (Number(update?.buildId || 0) === targetBuildId) {
        void refreshState(viewerIsFounder);
      }
    }
    socket.on('build_ceo_updated', handleCeoUpdated);
    return () => {
      socket.off('build_ceo_updated', handleCeoUpdated);
    };
  }, [refreshState, state?.build?.id, viewerIsFounder]);

  // Keep an unlinked collaborator card synced when the founder turns on Team
  // Chat or decides the request from DM/Studio.
  useEffect(() => {
    const targetBuildId = Number(state?.build?.id || 0);
    if (!targetBuildId || state?.link || !socket) return;

    function handleTeamChatCreated(payload: {
      channel?: { projectChannel?: { buildId?: number } };
    }) {
      if (
        Number(payload?.channel?.projectChannel?.buildId || 0) ===
        targetBuildId
      ) {
        void refreshState();
      }
    }

    function handleTeamChatRequestUpdated(payload: {
      messageId?: number;
      request?: {
        rootBuildId?: number;
        requesterUserId?: number;
        status?: string;
      };
    }) {
      if (Number(payload?.request?.rootBuildId || 0) !== targetBuildId) return;
      if (payload?.request?.status === 'activated') {
        void refreshState();
        return;
      }
      if (payload?.request?.status === 'declined') {
        setState((prev) => {
          if (!prev || prev.link || !prev.pendingTeamChatRequest) return prev;
          const matchesMessage =
            Number(payload?.messageId || 0) > 0 &&
            Number(prev.pendingTeamChatRequest.messageId) ===
              Number(payload.messageId);
          const matchesRequester =
            Number(payload?.request?.requesterUserId || 0) ===
            Number(myUserId || 0);
          if (!matchesMessage && !matchesRequester) return prev;
          return { ...prev, pendingTeamChatRequest: null };
        });
      }
    }

    socket.on('project_channel_created', handleTeamChatCreated);
    socket.on('build_team_chat_request_updated', handleTeamChatRequestUpdated);
    return () => {
      socket.off('project_channel_created', handleTeamChatCreated);
      socket.off(
        'build_team_chat_request_updated',
        handleTeamChatRequestUpdated
      );
    };
  }, [myUserId, refreshState, state?.build?.id, state?.link]);

  useEffect(() => {
    if (initialState) {
      setState(initialState);
      setLoading(false);
      if (
        !initialState.link &&
        Array.isArray(initialState.eligibleGroups) &&
        initialState.eligibleGroups.length > 0
      ) {
        setSelectedGroupId(keepChosenGroup(initialState.eligibleGroups));
      }
      return;
    }
    void refreshState();
  }, [initialState, refreshState]);

  // P1 #9: Join Twinkle Chat socket room on surface="studio" and sync both
  // project_channel_message_updated and ordinary new_message_received events.
  useEffect(() => {
    const activeChannelId = state?.link?.channelId;
    if (!activeChannelId || !socket) return;

    if (surface === 'studio' && typeof socket.emit === 'function') {
      socket.emit('join_chat_group', activeChannelId);
    }

    function handleMessageUpdated(payload: {
      channelId?: number;
      message?: ProjectChannelMessage;
    }) {
      if (
        Number(payload?.channelId) !== Number(activeChannelId) ||
        !payload?.message
      ) {
        return;
      }
      const incoming = payload.message;
      noteLiveUpdate(refreshRef.current.live, payload, refreshRef.current.last);
      setState((prev) => {
        if (!prev) return prev;
        // An update to a message older than the loaded history belongs to a
        // page this member hasn't opened. Loading that page brings it current.
        const oldestId = prev.messages[0]?.id || 0;
        if (
          incoming.id < oldestId &&
          !prev.activeReplies?.some((reply) => reply.id === incoming.id)
        )
          return prev;
        return mergeChannelReply(prev, incoming, true);
      });
      if (
        incoming.meta?.proposalStatus === 'preview_ready' &&
        Number(incoming.meta?.artifactVersionId || 0) > 0
      ) {
        studioBridgeRef.current?.onArtifactVersionUpdated?.(
          Number(incoming.meta.artifactVersionId)
        );
      }
    }

    function handleNewNativeChatMessage(payload: NativeChatEvent) {
      const normalized = normalizeChannelMessage(payload, Number(activeChannelId));
      if (!normalized) return;
      setState((prev) => {
        // A native event carries no viewer votes or live state.
        if (!prev || prev.messages.some((m) => m.id === normalized.id) ||
            prev.activeReplies?.some((m) => m.id === normalized.id)) return prev;
        return mergeChannelReply(prev, normalized, true);
      });
    }

    function handleChannelUpdated(payload: ProjectChannelUpdatedSocketPayload) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      setState((prev) => applyProjectChannelUpdatedEvent(prev, payload));
    }

    function handleCliAgentsUpdated(payload: {
      buildId?: number;
      channelId?: number;
      cliDuty?: ProjectChannelCliDutySummary;
      lumineDutyMode?: LumineDutyMode;
      lumineCliActive?: boolean;
    }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (!payload?.cliDuty) return;
      setState((prev) =>
        prev && prev.permissions?.isFounder && prev.build.id === payload.buildId
          ? {
              ...prev,
              cliDuty: payload.cliDuty,
              ...(typeof payload.lumineCliActive === 'boolean'
                ? { lumineCliActive: payload.lumineCliActive }
                : {}),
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
      if (onUnlinked) {
        onUnlinked();
      } else {
        void refreshState();
      }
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
      setState((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.filter((m) => m.id !== deletedId),
              activeReplies: prev.activeReplies?.filter((m) => m.id !== deletedId)
            }
          : prev
      );
      setReplyTarget((prev) => (prev?.id === deletedId ? null : prev));
    }

    socket.on('project_channel_message_updated', handleMessageUpdated);
    socket.on('new_message_received', handleNewNativeChatMessage);
    socket.on('project_channel_updated', handleChannelUpdated);
    socket.on('project_channel_cli_agents_updated', handleCliAgentsUpdated);
    socket.on('project_channel_unlinked', handleChannelUnlinked);
    socket.on('chat_message_deleted', handleChatMessageDeleted);
    return () => {
      socket.off('project_channel_message_updated', handleMessageUpdated);
      socket.off('new_message_received', handleNewNativeChatMessage);
      socket.off('project_channel_updated', handleChannelUpdated);
      socket.off('project_channel_cli_agents_updated', handleCliAgentsUpdated);
      socket.off('project_channel_unlinked', handleChannelUnlinked);
      socket.off('chat_message_deleted', handleChatMessageDeleted);
    };
  }, [onUnlinked, refreshState, state?.link?.channelId, surface]);

  const allMessages = React.useMemo(() => queueMessages(state), [state]);
  const liveRunsByMessageId = useProjectChannelLumineStream({
    channelId: state?.link?.channelId || 0,
    subchannelId: state?.activeSubchannelId || 0,
    messages: allMessages
  });
  const askQueue = resolveAskQueue(allMessages, liveRunsByMessageId, state?.cliDuty);
  const hasActiveChannelRun = askQueue.count > 0;

  // Someone working alone keeps Lumine's own chat in front. If a teammate joins
  // while they work, it stays there until the project is opened again.
  const startedAlone = useRef(0);
  useEffect(() => {
    if (!state) return;
    if (state.teamChatDefault) startedAlone.current = state.build.id;
    studioBridge?.onStateLoaded?.(
      startedAlone.current === state.build.id
        ? { ...state, teamChatDefault: state.teamChatDefault || 'alone' }
        : state
    );
  }, [state, studioBridge]);

  const [postingCheck, setPostingCheck] = useState(0);
  const teamPosting = useTeamPosting({
    channelId: state?.link?.channelId || 0,
    lastOwnPostAt: [...(state?.messages || [])]
      .reverse()
      .find((row) => row.userId === myUserId && !row.meta)?.timeStamp,
    staleKey: postingCheck
  });

  async function handleActivateStudioChannel() {
    const targetBuildId = state?.build.id || buildId;
    if (!targetBuildId) return;
    setActionBusyId('activate-studio');
    setError('');
    try {
      const next = await activateStudioProjectChannel({
        buildId: targetBuildId,
        lumineDutyMode: state?.build.projectKind === 'movie' ? 'off' : undefined
      });
      if (next?.build) {
        setState(next);
        const bootstrapChannel =
          next.chatChannelBootstrap ||
          (next.channel && next.link
            ? {
                id: next.channel.id,
                pathId: next.channel.pathId,
                channelName: next.channel.channelName,
                creatorId: next.channel.ownerId,
                twoPeople: false,
                isClosed: true,
                isPublic: false,
                lastUpdated: Math.floor(Date.now() / 1000),
                numUnreads: 0,
                messageIds: next.messages?.length
                  ? [next.messages[next.messages.length - 1].id]
                  : [],
                messagesObj: next.messages?.length
                  ? {
                      [next.messages[next.messages.length - 1].id]: {
                        ...next.messages[next.messages.length - 1],
                        isLumineSender:
                          next.messages[next.messages.length - 1].meta?.kind ===
                            'lumine_reply' ||
                          next.messages[next.messages.length - 1].meta?.kind ===
                            'lumine_proposal' ||
                          next.messages[next.messages.length - 1].meta?.kind ===
                            'cli_reply',
                        projectChannelMeta:
                          next.messages[next.messages.length - 1].meta
                      }
                    }
                  : {},
                projectChannel: {
                  buildId: next.build.id,
                  buildTitle: next.build.title,
                  buildThumbnailUrl: next.build.thumbnailUrl,
                  channelKind: next.link.channelKind,
                  lumineDutyMode: next.link.lumineDutyMode,
                  buildOwnerId: next.build.ownerId
                }
              }
            : null);
        if (bootstrapChannel?.id) {
          onUpsertProjectChannelSummary({
            channel: bootstrapChannel,
            userId: myUserId
          });
          if (socket && typeof socket.emit === 'function') {
            socket.emit('join_chat_group', bootstrapChannel.id);
          }
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not start Team Channel'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleLinkExistingGroup() {
    const targetBuildId = state?.build.id || buildId;
    if (!targetBuildId || !selectedGroupId) return;
    setActionBusyId('link-group');
    setError('');
    try {
      const next = await linkBuildProjectChannel({
        buildId: targetBuildId,
        channelId: selectedGroupId
      });
      if (next?.build) {
        setState(next);
        if (next.channel?.id && next.link) {
          onUpdateChannelProjectMetadata({
            channelId: next.channel.id,
            projectChannel: {
              buildId: next.build.id,
              buildTitle: next.build.title,
              buildThumbnailUrl: next.build.thumbnailUrl,
              channelKind: next.link.channelKind,
              lumineDutyMode: next.link.lumineDutyMode,
              buildOwnerId: next.build.ownerId
            }
          });
        }
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not link chat group'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleUnlinkChannel() {
    if (!state?.build.id) return;
    const unlinkedChannelId = state.link?.channelId || 0;
    setActionBusyId('unlink');
    setError('');
    try {
      await unlinkBuildProjectChannel({ buildId: state.build.id });
      if (unlinkedChannelId > 0) {
        onUpdateChannelProjectMetadata({
          channelId: unlinkedChannelId,
          projectChannel: null
        });
      }
      if (onUnlinked) {
        onUnlinked();
      } else {
        await refreshState();
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not unlink Project Channel'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleRequestTeamChat(event: React.FormEvent) {
    event.preventDefault();
    if (!state?.build.id || actionBusyId === 'request-team-chat') return;
    setActionBusyId('request-team-chat');
    setError('');
    try {
      const trimmedNote = requestNote.trim();
      const res = await requestBuildTeamChat({
        buildId: state.build.id,
        ...(trimmedNote ? { note: trimmedNote } : {})
      });
      if (res?.pendingTeamChatRequest) {
        setRequestNote('');
        setState((prev) =>
          prev
            ? {
                ...prev,
                pendingTeamChatRequest: res.pendingTeamChatRequest
              }
            : prev
        );
      } else {
        await refreshState();
      }
    } catch (err: any) {
      if (isAlreadyActiveTeamChatError(err)) {
        setRequestNote('');
        await refreshState();
        return;
      }
      const { message } = getTeamChatRequestErrorInfo(err);
      setError(message || 'Failed to request Team Chat');
    } finally {
      setActionBusyId('');
    }
  }

  async function handleDutyModeChange(nextMode: LumineDutyMode) {
    if (!state?.build.id || dutySaving) return;
    setDutySaving(true);
    setError('');
    try {
      const res = await updateProjectChannelDutyMode({
        buildId: state.build.id,
        lumineDutyMode: nextMode
      });
      if (res?.lumineDutyMode) {
        setState((prev) =>
          prev && prev.link
            ? {
                ...prev,
                link: { ...prev.link, lumineDutyMode: res.lumineDutyMode }
              }
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to update Lumine On Duty'
      );
    } finally {
      setDutySaving(false);
    }
  }

  async function handleSendMessage(event: React.FormEvent) {
    event.preventDefault();
    const text = composerText.trim();
    if (!text || !state?.build.id || sending) return;
    const activeReplyTargetId = replyTarget?.id || null;
    setSending(true);
    setError('');
    try {
      const res = await postProjectChannelMessage({
        buildId: state.build.id,
        content: text,
        ...(activeReplyTargetId ? { targetMessageId: activeReplyTargetId } : {})
      });
      setComposerText('');
      setReplyTarget(null);
      // The first message made the chat itself.
      if (!state.link) return void (await refreshState(true));
      if (res?.message) {
        setState((prev) => {
          if (!prev) return prev;
          let next = mergeChannelReply(prev, res.message, false);
          const autoReplyMsg =
            res.proposalMessage || res.lumineAutoPrompt?.message || null;
          if (autoReplyMsg) {
            next = mergeChannelReply(next, autoReplyMsg, false);
          }
          return next;
        });
      }
      if (
        res?.lumineAutoPrompt?.triggered === false &&
        res?.lumineAutoPrompt?.errorMessage
      ) {
        setError(String(res.lumineAutoPrompt.errorMessage));
      }
    } catch (err: any) {
      if (err?.code === 'team_chat_posting_restricted') setPostingCheck(Date.now());
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to send message'
      );
    } finally {
      setSending(false);
    }
  }

  async function handleAskLumine(
    messageId: number,
    target?: AskLumineTargetOptions
  ) {
    // A second tap can land before the button turns off.
    if (!state?.build.id || askingRef.current.has(messageId)) return;
    askingRef.current.add(messageId);
    // An answer can take a while. It belongs to the chat it was asked in.
    const askedBuildId = state.build.id;
    const stillHere = () => openBuildIdRef.current === askedBuildId;
    setActionBusyId(`ask-${messageId}`);
    setError('');
    try {
      const res = await askLumineOnProjectChannelMessage(
        buildAskLumineRequest(askedBuildId, messageId, target)
      );
      if (res?.message) {
        setState((prev) =>
          prev?.build.id === askedBuildId
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
      // Server owns execution and streams live progress right into this channel.
    } catch (err: any) {
      if (stillHere()) setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not ask Lumine on this message'
      );
    } finally {
      askingRef.current.delete(messageId);
      setActionBusyId((id) => (id === `ask-${messageId}` ? '' : id));
    }
  }

  function applyCliDutyResult(res: any) {
    if (!res || !Array.isArray(res.agents)) return;
    const nextCliDuty: ProjectChannelCliDutySummary = {
      defaultCliAgentId: res.defaultCliAgentId ?? null,
      agents: res.agents
    };
    setState((prev) =>
      prev
        ? {
            ...prev,
            cliDuty: nextCliDuty,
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
  }

  async function handleSetDefaultRunner(defaultCliAgentId: number | null) {
    if (!state?.build.id || cliDutyBusy) return;
    setCliDutyBusy(true);
    setError('');
    try {
      const res = await setBuildChannelDefaultRunner({
        buildId: state.build.id,
        defaultCliAgentId
      });
      applyCliDutyResult(res);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not update default runner'
      );
    } finally {
      setCliDutyBusy(false);
    }
  }

  async function handleAssignCliAgent(input: {
    agentName: string;
    providerLabel?: string;
    dailyTaskLimit?: number | null;
    setAsDefault?: boolean;
  }) {
    if (!state?.build.id) return null;
    setCliDutyBusy(true);
    setError('');
    try {
      const res = await assignBuildChannelCliAgent({
        buildId: state.build.id,
        ...input
      });
      applyCliDutyResult(res);
      return res?.agent || null;
    } finally {
      setCliDutyBusy(false);
    }
  }

  async function handleUpdateCliAgent(input: {
    agentId: number;
    isEnabled?: boolean;
    dailyTaskLimit?: number | null;
  }) {
    if (!state?.build.id || cliDutyBusy) return;
    setCliDutyBusy(true);
    setError('');
    try {
      const res = await updateBuildChannelCliAgent({
        buildId: state.build.id,
        ...input
      });
      applyCliDutyResult(res);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not update CLI agent'
      );
    } finally {
      setCliDutyBusy(false);
    }
  }

  async function handleToggleShareholderAskSetting(
    allowShareholderAsk: boolean
  ) {
    if (!state?.build.id) return;
    setActionBusyId('sh-setting');
    setError('');
    try {
      const res = await setBuildShareholderAskSetting({
        buildId: state.build.id,
        allowShareholderAsk
      });
      if (res?.shareholderAsk) {
        setState((prev) =>
          prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not update shareholder request setting.'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleCreateShareholderAsk(messageId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`sh-create-${messageId}`);
    setError('');
    try {
      const res = await createBuildShareholderAsk({
        buildId: state.build.id,
        messageId
      });
      if (res?.shareholderAsk) {
        setState((prev) =>
          prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not create shareholder request.'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleVoteShareholderAsk(
    requestId: number,
    vote: 'yes' | 'no'
  ) {
    if (!state?.build.id) return;
    setActionBusyId(`sh-vote-${requestId}`);
    setError('');
    try {
      const res = await voteBuildShareholderAsk({
        buildId: state.build.id,
        requestId,
        vote
      });
      if (res?.shareholderAsk) {
        setState((prev) =>
          prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not submit your vote.'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleDecideShareholderAsk(
    requestId: number,
    decision: 'approve' | 'dismiss'
  ) {
    if (!state?.build.id) return;
    setActionBusyId(`sh-decide-${requestId}-${decision}`);
    setError('');
    try {
      const res = await decideBuildShareholderAsk({
        buildId: state.build.id,
        requestId,
        decision
      });
      if (res?.shareholderAsk) {
        setState((prev) =>
          prev ? { ...prev, shareholderAsk: res.shareholderAsk } : prev
        );
      }
      if (res?.message) {
        setState((prev) =>
          prev
            ? {
                ...prev,
                messages: prev.messages.some((m) => m.id === res.message.id)
                  ? prev.messages.map((m) =>
                      m.id === res.message.id ? res.message : m
                    )
                  : [...prev.messages, res.message]
              }
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not resolve this shareholder request.'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleRemoveCliAgent(agentId: number) {
    if (!state?.build.id || cliDutyBusy) return;
    setCliDutyBusy(true);
    setError('');
    try {
      const res = await removeBuildChannelCliAgent({
        buildId: state.build.id,
        agentId
      });
      applyCliDutyResult(res);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not unassign CLI agent'
      );
    } finally {
      setCliDutyBusy(false);
    }
  }

  async function handleFallbackCliTask(taskId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`fallback-${taskId}`);
    setError('');
    try {
      const res = await fallbackBuildChannelCliTask({
        buildId: state.build.id,
        taskId
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not switch to Built-in Lumine'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleCancelCliTask(taskId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`cancel-cli-${taskId}`);
    setError('');
    try {
      const res = await cancelBuildChannelCliTask({
        buildId: state.build.id,
        taskId
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not cancel CLI task'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleApproveProposal(messageId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`approve-${messageId}`);
    setError('');
    try {
      const res = await approveProjectChannelProposal({
        buildId: state.build.id,
        messageId
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not approve preview build'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleDismissProposal(messageId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`dismiss-${messageId}`);
    setError('');
    try {
      const res = await dismissProjectChannelProposal({
        buildId: state.build.id,
        messageId
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not cancel proposal'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleTryOptionB(sourceMessageId: number) {
    if (!state?.build.id) return;
    setActionBusyId(`optb-${sourceMessageId}`);
    setError('');
    try {
      const res = await createProjectChannelProposal({
        buildId: state.build.id,
        sourceMessageId,
        optionLabel: 'Option B'
      });
      const createdMsg = res?.message || res?.proposalMessage;
      if (createdMsg) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, createdMsg, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not generate Option B'
      );
    } finally {
      setActionBusyId('');
    }
  }

  async function handleToggleVote(
    messageId: number,
    voteKind: ProjectChannelVoteKind
  ) {
    if (!state?.build.id) return;
    setActionBusyId(`vote-${messageId}-${voteKind}`);
    setError('');
    try {
      const res = await toggleProjectChannelVote({
        buildId: state.build.id,
        messageId,
        voteKind
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? mergeChannelReply(prev, res.message, false)
            : prev
        );
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not update vote'
      );
    } finally {
      setActionBusyId('');
    }
  }

  function handleOpenStudio() {
    if (!state?.build.id) return;
    if (chatBridge?.onOpenStudio) {
      chatBridge.onOpenStudio(state.build.id);
    } else {
      navigate(`/build/${state.build.id}`);
    }
  }

  function handleOpenPlay() {
    if (!state?.build.id) return;
    if (chatBridge?.onOpenPlayModal) {
      chatBridge.onOpenPlayModal(state.build.id);
    } else {
      navigate(`/app/${state.build.id}`);
    }
  }

  function handleInspectPreview(artifactVersionId: number) {
    if (studioBridge?.onInspectPreviewVersion) {
      studioBridge.onInspectPreviewVersion(artifactVersionId);
    } else if (chatBridge?.onOpenPlayModal && state?.build.id) {
      chatBridge.onOpenPlayModal(state.build.id, artifactVersionId);
    } else if (state?.build.id) {
      navigate(`/build/${state.build.id}`);
    }
  }

  function handleInspectDiff(messageId: number, paths: string[]) {
    if (studioBridge?.onInspectDiff) {
      studioBridge.onInspectDiff(messageId, paths);
    } else if (state?.build.id) {
      navigate(`/build/${state.build.id}`);
    }
  }

  if (loading) {
    return (
      <div
        className={`${projectChannelRootClass}${className ? ` ${className}` : ''}`}
        style={{ padding: '1rem', color: '#64748b', fontSize: '0.9rem' }}
      >
        Loading Project Channel&hellip;
      </div>
    );
  }

  if (!state) {
    return null;
  }

  const isMovie = state.build.projectKind === 'movie';
  const archivedCount =
    studioBridge?.archivedForumThreadCount ??
    state.build.archivedForumThreadCount ??
    0;

  if (!state.link && state.teamChatDefault) {
    return (
      <div
        className={`${projectChannelRootClass}${className ? ` ${className}` : ''}`}
        style={{ height: 'auto' }}
        data-testid="empty-team-chat"
      >
        <div className={emptyTeamChatClass}>
          <h3>Team Chat</h3>
          <p>{ALONE_NOTE}</p>
          <p>Lumine stays quiet here until you ask.</p>
          {state.eligibleGroups.length > 0 ? (
            <details>
              <summary>Use a Twinkle Chat group instead</summary>
              {renderGroupLink()}
            </details>
          ) : null}
        </div>
        {error ? <div className={errorBannerClass}>{error}</div> : null}
        {renderComposer()}
      </div>
    );
  }

  if (!state.link) {
    return (
      <div
        className={`${projectChannelRootClass}${className ? ` ${className}` : ''}`}
        style={{ height: 'auto', background: 'transparent' }}
      >
        <div
          className={activationCardClass}
          data-testid="project-channel-opt-in-card"
        >
          <div className={activationHeaderClass}>
            <AiFrame ai="Lumine">
              <div className={activationAvatarClass}>
                <img
                  src={LUMINE_AVATAR_URL}
                  alt="Lumine"
                  loading="eager"
                  decoding="async"
                  onError={handleLumineAvatarError}
                  className={lumineAvatarImgClass}
                />
              </div>
            </AiFrame>
            <div style={{ minWidth: 0 }}>
              <div className={activationTitleClass}>Team Channel</div>
              <div className={activationSubLabelClass}>
                With Lumine &amp; Twinkle Chat
              </div>
            </div>
          </div>
          <p className={activationBodyClass}>
            {isMovie ? (
              'Talk through shots with your team in Studio and Twinkle Chat.'
            ) : (
              <>
                Chat with teammates and playtesters right here — Lumine stays
                quiet until you tap <strong>Ask Lumine</strong> on any message.
                Synced live with <strong>Twinkle Chat</strong>.{' '}
              </>
            )}
          </p>
          {error ? <div className={errorBannerClass}>{error}</div> : null}
          {state.permissions.isFounder ? (
            <>
              <button
                type="button"
                className={activationPrimaryBtnClass}
                disabled={actionBusyId === 'activate-studio'}
                onClick={handleActivateStudioChannel}
                data-testid="start-team-channel-btn"
              >
                <Icon icon="comments" />
                {actionBusyId === 'activate-studio'
                  ? 'Starting Team Channel...'
                  : 'Start Team Channel'}
              </button>
              {state.eligibleGroups.length > 0 ? renderGroupLink() : null}
            </>
          ) : (
            (() => {
              const emptyMode = resolveEmptyTeamChannelCardMode({
                isFounder: state.permissions.isFounder,
                isCollaborator: state.permissions.isCollaborator,
                canRequestTeamChat: state.canRequestTeamChat,
                projectKind: (
                  state.build as { projectKind?: string | null }
                ).projectKind,
                pendingTeamChatRequest: state.pendingTeamChatRequest
              });
              const ownerLabel = state.build.ownerUsername || 'the founder';
              if (
                emptyMode === 'collaborator_pending' &&
                state.pendingTeamChatRequest
              ) {
                return (
                  <div
                    className={activationRequestWrapClass}
                    data-testid="team-chat-request-pending"
                  >
                    <div className={activationPendingStatusClass}>
                      <Icon icon="clock" />
                      <span>Requested · Waiting for {ownerLabel}</span>
                    </div>
                    <button
                      type="button"
                      className={activationSecondaryBtnClass}
                      onClick={() =>
                        navigate(
                          `/chat/${state.pendingTeamChatRequest!.pathId}`
                        )
                      }
                      data-testid="open-owner-chat-btn"
                    >
                      <Icon icon="comments" style={{ flexShrink: 0 }} />
                      <span
                        style={{
                          minWidth: 0,
                          overflowWrap: 'anywhere',
                          textAlign: 'center'
                        }}
                      >
                        Open chat with {ownerLabel}
                      </span>
                    </button>
                  </div>
                );
              }
              if (emptyMode === 'collaborator_can_request') {
                return (
                  <form
                    className={activationRequestWrapClass}
                    onSubmit={handleRequestTeamChat}
                    data-testid="team-chat-request-form"
                  >
                    <input
                      type="text"
                      className={activationRequestNoteInputClass}
                      value={requestNote}
                      onChange={(e) => setRequestNote(e.target.value)}
                      maxLength={1000}
                      placeholder="Add a short note (optional)"
                      aria-label="Add a short note (optional)"
                      disabled={actionBusyId === 'request-team-chat'}
                      data-testid="team-chat-request-note-input"
                    />
                    <button
                      type="submit"
                      className={activationPrimaryBtnClass}
                      disabled={actionBusyId === 'request-team-chat'}
                      data-testid="request-team-chat-btn"
                    >
                      <Icon icon="comments" style={{ flexShrink: 0 }} />
                      <span
                        style={{
                          minWidth: 0,
                          overflowWrap: 'anywhere',
                          textAlign: 'center'
                        }}
                      >
                        {actionBusyId === 'request-team-chat'
                          ? `Asking ${ownerLabel}...`
                          : `Ask ${ownerLabel} to turn on Team Chat`}
                      </span>
                    </button>
                  </form>
                );
              }
              return (
                <div style={{ fontSize: '1.35rem', color: '#64748b' }}>
                  The founder hasn&rsquo;t turned on a Team Channel for this
                  project yet.
                </div>
              );
            })()
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      className={`${projectChannelRootClass}${className ? ` ${className}` : ''}`}
      data-project-channel-surface={surface}
    >
      <ProjectStrip
        surface={surface}
        state={state}
        viewerUserId={myUserId}
        cliDutyBusy={cliDutyBusy}
        dutySaving={dutySaving}
        onDutyModeChange={handleDutyModeChange}
        onSetDefaultRunner={handleSetDefaultRunner}
        onAssignCliAgent={handleAssignCliAgent}
        onUpdateCliAgent={handleUpdateCliAgent}
        onRemoveCliAgent={handleRemoveCliAgent}
        onOpenPlay={handleOpenPlay}
        onOpenStudio={handleOpenStudio}
        onOpenInChat={
          state.channel
            ? () => navigate(`/chat/${state.channel!.pathId}`)
            : undefined
        }
        onOpenCliGuide={() => setCliGuideState({ open: true, agentLabel: null })}
        onUnlink={
          state.permissions.canManageLink ? handleUnlinkChannel : undefined
        }
        onOpenArchivedForum={studioBridge?.onOpenArchivedForum}
        archivedForumThreadCount={archivedCount}
        studioTeamMenuItems={studioBridge?.studioTeamMenuItems}
        shareholderAskSettingBusy={actionBusyId === 'sh-setting'}
        onToggleShareholderAskSetting={
          state.permissions.isFounder
            ? handleToggleShareholderAskSetting
            : undefined
        }
      />

      {studioBridge?.studioTopNoticeSlot || null}
      {error ? <div className={errorBannerClass}>{error}</div> : null}

      <ProjectMessageList
        channelId={state.link?.channelId || 0}
        testId="project-channel-message-list"
      >
        {state.messages.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              color: '#64748b',
              fontSize: '1.35rem',
              padding: '1.6rem 0.8rem'
            }}
          >
            {isMovie && !state.permissions.canAskLumine ? (
              'Say hello or discuss your next shot.'
            ) : isMovie ? (
              <>
                Discuss your next shot. Tap <strong>Ask Lumine</strong> on any
                message for ideas.
              </>
            ) : (
              <>
                Say hello or chat with your team — tap{' '}
                <strong>Ask Lumine</strong> on any message when you want Lumine
                to jump in.
              </>
            )}
          </div>
        ) : (
          state.messages.map((msg) => (
            <ProjectMessageRow
              key={msg.id}
              surface={surface}
              message={msg}
              liveRun={liveRunsByMessageId.get(msg.id) || msg.liveRun}
              cliDuty={state.permissions.isFounder ? state.cliDuty : null}
              batteryOffers={
                state.permissions.isFounder ? state.batteryOffers : null
              }
              buildId={state.build.id}
              project={state.build}
              buildIsPublic={state.build.isPublic}
              publishedArtifactVersionId={state.build.publishedArtifactVersionId}
              ownerUserId={state.build.ownerId}
              ownerUsername={state.build.ownerUsername}
              isFounder={state.permissions.isFounder}
              isCeo={state.permissions.isCeo}
              canAskLumine={
                isMovie ? Boolean(state.permissions.canAskLumine) : undefined
              }
              viewerUserId={myUserId}
              shareholderAsk={state.shareholderAsk}
              onCreateShareholderAsk={handleCreateShareholderAsk}
              onVoteShareholderAsk={handleVoteShareholderAsk}
              onDecideShareholderAsk={handleDecideShareholderAsk}
              askQueue={askQueue}
              activeRunState={
                hasActiveChannelRun
                  ? 'running'
                  : studioBridge?.activeRunState
              }
              actionBusyId={actionBusyId}
              onAskLumine={
                (
                  isMovie
                    ? state.permissions.canAskLumine
                    : state.permissions.isFounder || state.permissions.isCeo
                )
                  ? handleAskLumine
                  : undefined
              }
              onApproveProposal={handleApproveProposal}
              onDismissProposal={handleDismissProposal}
              onFallbackCliTask={handleFallbackCliTask}
              onCancelCliTask={handleCancelCliTask}
              onWatchLumineCode={studioBridge?.onWatchLumineCode}
              onTryOptionB={handleTryOptionB}
              onHandToCli={() =>
                setCliGuideState({ open: true, agentLabel: null })
              }
              onOpenCliGuide={(agentLabel) =>
                setCliGuideState({ open: true, agentLabel })
              }
              onInspectPreview={handleInspectPreview}
              onInspectDiff={handleInspectDiff}
              onToggleVote={handleToggleVote}
              onReply={
                state.permissions.canWrite && !teamPosting.blocked
                  ? (targetMsg) => {
                      setReplyTarget(targetMsg);
                      composerInputRef.current?.focus();
                    }
                  : undefined
              }
            />
          ))
        )}
      </ProjectMessageList>

      {(state.teamChatDefault || teamPosting.posting) &&
      state.permissions.isFounder &&
      state.link.channelKind === 'studio_private' &&
      state.channel?.memberCount === 1 ? (
        <p className={teamChatNoteClass}>{ALONE_NOTE}</p>
      ) : null}
      {state.permissions.canWrite ? renderComposer() : null}

      <CliGuideModal
        isOpen={cliGuideState.open}
        buildId={state.build.id}
        projectTitle={state.build.title}
        agentLabel={cliGuideState.agentLabel}
        onClose={() => setCliGuideState({ open: false, agentLabel: null })}
      />
    </div>
  );

  function renderGroupLink() {
    if (!state) return null;
    return (
      <div className={activationLinkSectionClass}>
        <label
          htmlFor={`pc-link-group-${state.build.id}`}
          className={activationLinkLabelClass}
        >
          {state.teamChatDefault
            ? 'Choose one of your groups'
            : 'Or link an existing Twinkle Chat group'}
        </label>
        <ChoiceMenu
          id={`pc-link-group-${state.build.id}`}
          label="Choose a Twinkle Chat group to link"
          placeholder="Choose a group"
          value={selectedGroupId}
          disabled={actionBusyId === 'link-group'}
          choices={state.eligibleGroups.map((g) => ({
            value: g.channelId,
            label: g.channelName,
            detail: `${g.memberCount} ${
              g.memberCount === 1 ? 'member' : 'members'
            }`
          }))}
          onChange={setSelectedGroupId}
        />
        <button
          type="button"
          className={activationSecondaryBtnClass}
          disabled={actionBusyId === 'link-group' || !selectedGroupId}
          onClick={handleLinkExistingGroup}
          data-testid="link-existing-group-btn"
        >
          {actionBusyId === 'link-group'
            ? 'Linking Group...'
            : 'Link Existing Group'}
        </button>
      </div>
    );
  }

  function renderComposer() {
    if (!state) return null;
    return (
      <div className={studioComposerOuterClass}>
        {replyTarget ? (
          <StudioReplyBar
            replyTarget={replyTarget}
            isFounder={Boolean(
              !isMovie &&
                (state.permissions.isFounder || state.permissions.isCeo)
            )}
            cliDuty={state.permissions.isFounder ? state.cliDuty : null}
            onClear={() => setReplyTarget(null)}
          />
        ) : null}
        {teamPosting.notice ? (
          <p role="status" className={teamChatNoteClass}>
            {teamPosting.notice}
          </p>
        ) : (
          <form className={composerWrapClass} onSubmit={handleSendMessage}>
            <input
              ref={composerInputRef}
              type="text"
              className={composerInputClass}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={
                replyTarget
                  ? 'Write a reply...'
                  : state.teamChatDefault
                    ? 'Write in Team Chat...'
                    : 'Message your team...'
              }
              disabled={sending}
            />
            <button
              type="submit"
              className={sendBtnClass}
              disabled={sending || !composerText.trim()}
            >
              <Icon icon="paper-plane" />
              Send
            </button>
          </form>
        )}
      </div>
    );
  }
}

// A refresh in the background leaves the group somebody picked alone.
function keepChosenGroup(groups: { channelId: number }[]) {
  return (chosenId: number) =>
    groups.some(({ channelId }) => channelId === chosenId)
      ? chosenId
      : groups[0].channelId;
}
