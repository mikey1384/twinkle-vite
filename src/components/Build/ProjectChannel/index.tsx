import { useAgentPresence } from './useAgentPresence';
import { readTeamSuggestion } from './TeamBranchSuggestion';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import CliGuideModal from './CliGuideModal';
import ProjectMessageRow from './ProjectMessageRow';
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
  activationPrimaryBtnClass,
  activationSecondaryBtnClass,
  activationSelectClass,
  activationSubLabelClass,
  activationTitleClass,
  composerInputClass,
  composerWrapClass,
  errorBannerClass,
  lumineAvatarImgClass,
  messageListClass,
  projectChannelRootClass,
  sendBtnClass,
  studioComposerOuterClass
} from './styles';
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
    const existing = messages[idx];
    const next = [...messages];
    next[idx] = {
      ...incoming,
      votes: {
        ...incoming.votes,
        viewerVotes: preserveLocalViewerVotes
          ? existing.votes.viewerVotes
          : incoming.votes.viewerVotes
      }
    };
    return next;
  }
  return [...messages, incoming].sort((a, b) => a.id - b.id);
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
  const [dutySaving, setDutySaving] = useState(false);
  const [cliDutyBusy, setCliDutyBusy] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<number>(
    () => initialState?.eligibleGroups?.[0]?.channelId || 0
  );
  const [cliGuideState, setCliGuideState] = useState<{
    open: boolean;
    agentLabel?: string | null;
  }>({ open: false, agentLabel: null });
  const listRef = useRef<HTMLDivElement | null>(null);
  const studioBridgeRef = useRef(studioBridge);
  studioBridgeRef.current = studioBridge;
  const autoScrolledChannelIdRef = useRef<number>(0);
  const stickToBottomRef = useRef<boolean>(true);

  const refreshState = useCallback(async () => {
    if (!buildId && !channelId) return;
    setLoading(true);
    setError('');
    try {
      const data =
        surface === 'chat' && channelId
          ? await loadProjectChannelByChatId({ channelId })
          : buildId
            ? await loadProjectChannel({ buildId })
            : null;
      if (data && data.build) {
        setState(data);
        if (
          !data.link &&
          Array.isArray(data.eligibleGroups) &&
          data.eligibleGroups.length > 0
        ) {
          setSelectedGroupId(data.eligibleGroups[0].channelId);
        }
      } else {
        setState(null);
      }
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Failed to load Project Channel'
      );
    } finally {
      setLoading(false);
    }
  }, [
    buildId,
    channelId,
    loadProjectChannel,
    loadProjectChannelByChatId,
    surface
  ]);

  const activeBuildIdForReset = state?.build?.id || buildId || 0;
  const activeChannelIdForReset = state?.link?.channelId || channelId || 0;
  useEffect(() => {
    setReplyTarget(null);
  }, [activeBuildIdForReset, activeChannelIdForReset]);

  useEffect(() => {
    if (initialState) {
      setState(initialState);
      setLoading(false);
      if (
        !initialState.link &&
        Array.isArray(initialState.eligibleGroups) &&
        initialState.eligibleGroups.length > 0
      ) {
        setSelectedGroupId(initialState.eligibleGroups[0].channelId);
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
      setState((prev) =>
        prev
          ? {
              ...prev,
              messages: mergeCanonicalMessage(prev.messages, incoming, true)
            }
          : prev
      );
      if (
        incoming.meta?.proposalStatus === 'preview_ready' &&
        Number(incoming.meta?.artifactVersionId || 0) > 0
      ) {
        studioBridgeRef.current?.onArtifactVersionUpdated?.(
          Number(incoming.meta.artifactVersionId)
        );
      }
    }

    function handleNewNativeChatMessage(payload: {
      channel?: { id?: number };
      message?: {
        id?: number;
        channelId?: number;
        userId?: number;
        username?: string;
        profilePicUrl?: string | null;
        content?: string;
        timeStamp?: number;
        isNotification?: boolean;
        targetMessageId?: number | null;
        targetMessage?: ProjectChannelMessage['targetMessage'];
        rootType?: string;
        settings?: unknown;
        branchSuggestion?: ProjectChannelMessage['branchSuggestion'];
        projectChannelMeta?: ProjectChannelMessage['meta'];
      };
    }) {
      const msg = payload?.message;
      const msgChannelId = Number(msg?.channelId || payload?.channel?.id || 0);
      if (!msg?.id || msgChannelId !== Number(activeChannelId)) return;
      const normalized: ProjectChannelMessage = {
        id: Number(msg.id),
        channelId: msgChannelId,
        userId: Number(msg.userId || 0),
        username: String(msg.username || 'Member'),
        profilePicUrl: msg.profilePicUrl || null,
        content: String(msg.content || ''),
        timeStamp: Number(msg.timeStamp || 0),
        isNotification: Boolean(msg.isNotification),
        targetMessageId:
          msg.targetMessageId != null && Number(msg.targetMessageId) > 0
            ? Number(msg.targetMessageId)
            : null,
        targetMessage: msg.targetMessage || null,
        branchSuggestion: readTeamSuggestion(msg),
          meta: msg.projectChannelMeta || null,
        votes: {
          upvote_idea: 0,
          playtest_fixed: 0,
          playtest_bug: 0,
          viewerVotes: []
        }
      };
      setState((prev) => {
        if (!prev) return prev;
        // Skip if already present with full metadata
        if (prev.messages.some((m) => m.id === normalized.id)) return prev;
        return {
          ...prev,
          messages: mergeCanonicalMessage(prev.messages, normalized, true)
        };
      });
    }

    function handleChannelUpdated(payload: ProjectChannelUpdatedSocketPayload) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      setState((prev) => applyProjectChannelUpdatedEvent(prev, payload));
    }

    function handleCliAgentsUpdated(payload: {
      channelId?: number;
      cliDuty?: ProjectChannelCliDutySummary;
      lumineDutyMode?: LumineDutyMode;
      lumineCliActive?: boolean;
    }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (!payload?.cliDuty) return;
      setState((prev) =>
        prev && prev.permissions?.isFounder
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
              messages: prev.messages.filter((m) => m.id !== deletedId)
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

  const liveRunsByMessageId = useProjectChannelLumineStream({
    channelId: state?.link?.channelId || 0,
    messages: state?.messages || []
  });
  const hasActiveChannelRun =
    Boolean(
      state?.messages.some((m) => m.meta?.proposalStatus === 'building')
    ) || liveRunsByMessageId.size > 0;

  // Opus Gate 1 P1: Auto-scroll the Studio message list to the latest message
  // on initial load and when new messages arrive while near the bottom, without
  // yanking the user back down when reading earlier history.
  const activeChannelIdForScroll = state?.link?.channelId || 0;
  const messageCountForScroll = state?.messages.length || 0;
  useEffect(() => {
    const el = listRef.current;
    if (!el || !activeChannelIdForScroll || messageCountForScroll === 0) {
      return;
    }
    const isInitialForChannel =
      autoScrolledChannelIdRef.current !== activeChannelIdForScroll;
    if (isInitialForChannel || stickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      autoScrolledChannelIdRef.current = activeChannelIdForScroll;
      stickToBottomRef.current = true;
    }
  }, [activeChannelIdForScroll, messageCountForScroll]);

  function handleMessageListScroll() {
    const el = listRef.current;
    if (!el) return;
    stickToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 96;
  }

  useEffect(() => {
    if (state) {
      studioBridge?.onStateLoaded?.(state);
    }
  }, [state, studioBridge]);

  async function handleActivateStudioChannel() {
    const targetBuildId = state?.build.id || buildId;
    if (!targetBuildId) return;
    setActionBusyId('activate-studio');
    setError('');
    try {
      const next = await activateStudioProjectChannel({
        buildId: targetBuildId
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
                isClass: false,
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
      if (res?.message) {
        setState((prev) => {
          if (!prev) return prev;
          let nextMsgs = mergeCanonicalMessage(prev.messages, res.message, false);
          const autoReplyMsg =
            res.proposalMessage || res.lumineAutoPrompt?.message || null;
          if (autoReplyMsg) {
            nextMsgs = mergeCanonicalMessage(nextMsgs, autoReplyMsg, false);
          }
          return { ...prev, messages: nextMsgs };
        });
      }
      if (
        res?.lumineAutoPrompt?.triggered === false &&
        res?.lumineAutoPrompt?.errorMessage
      ) {
        setError(String(res.lumineAutoPrompt.errorMessage));
      }
    } catch (err: any) {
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
    if (!state?.build.id) return;
    setActionBusyId(`ask-${messageId}`);
    setError('');
    try {
      const res = await askLumineOnProjectChannelMessage({
        buildId: state.build.id,
        messageId,
        ...(target?.targetRunner ? { targetRunner: target.targetRunner } : {}),
        ...(target?.targetAgentId ? { targetAgentId: target.targetAgentId } : {})
      });
      if (res?.message) {
        setState((prev) =>
          prev
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
            : prev
        );
      }
      // Server owns execution and streams live progress right into this channel.
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not ask Lumine on this message'
      );
    } finally {
      setActionBusyId('');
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, createdMsg, false)
              }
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
            ? {
                ...prev,
                messages: mergeCanonicalMessage(prev.messages, res.message, false)
              }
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

  const archivedCount =
    studioBridge?.archivedForumThreadCount ??
    state.build.archivedForumThreadCount ??
    0;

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
            <div style={{ minWidth: 0 }}>
              <div className={activationTitleClass}>Team Channel</div>
              <div className={activationSubLabelClass}>
                With Lumine &amp; Twinkle Chat
              </div>
            </div>
          </div>
          <p className={activationBodyClass}>
            Chat with teammates and playtesters right here — Lumine stays quiet
            until you tap <strong>Ask Lumine</strong> on any message. Synced
            live with <strong>Twinkle Chat</strong>.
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
              {state.eligibleGroups.length > 0 ? (
                <div className={activationLinkSectionClass}>
                  <label
                    htmlFor={`pc-link-group-${state.build.id}`}
                    className={activationLinkLabelClass}
                  >
                    Or link an existing Twinkle Chat group
                  </label>
                  <select
                    id={`pc-link-group-${state.build.id}`}
                    aria-label="Choose a Twinkle Chat Group to link"
                    className={activationSelectClass}
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(Number(e.target.value))}
                  >
                    {state.eligibleGroups.map((g) => (
                      <option key={g.channelId} value={g.channelId}>
                        {g.channelName} ({g.memberCount}{' '}
                        {g.memberCount === 1 ? 'member' : 'members'})
                      </option>
                    ))}
                  </select>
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
              ) : null}
            </>
          ) : (
            <div style={{ fontSize: '1.35rem', color: '#64748b' }}>
              The founder hasn&rsquo;t turned on a Team Channel for this project
              yet.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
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
      />

      {studioBridge?.studioTopNoticeSlot || null}
      {error ? <div className={errorBannerClass}>{error}</div> : null}

      <div
        ref={listRef}
        className={messageListClass}
        data-testid="project-channel-message-list"
        onScroll={handleMessageListScroll}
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
            Say hello or chat with your team — tap <strong>Ask Lumine</strong>{' '}
            on any message when you want Lumine to jump in.
          </div>
        ) : (
          state.messages.map((msg) => (
            <ProjectMessageRow
              key={msg.id}
              surface={surface}
              message={msg}
              liveRun={liveRunsByMessageId.get(msg.id) || msg.liveRun}
              cliDuty={state.permissions.isFounder ? state.cliDuty : null}
              buildId={state.build.id}
              buildIsPublic={state.build.isPublic}
              publishedArtifactVersionId={state.build.publishedArtifactVersionId}
              ownerUsername={state.build.ownerUsername}
              isFounder={state.permissions.isFounder}
              activeRunState={
                hasActiveChannelRun
                  ? 'running'
                  : studioBridge?.activeRunState
              }
              actionBusyId={actionBusyId}
              onAskLumine={
                state.permissions.isFounder ? handleAskLumine : undefined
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
                state.permissions.canWrite
                  ? (targetMsg) => {
                      setReplyTarget(targetMsg);
                      composerInputRef.current?.focus();
                    }
                  : undefined
              }
            />
          ))
        )}
      </div>

      {state.permissions.canWrite ? (
        <div className={studioComposerOuterClass}>
          {replyTarget ? (
            <StudioReplyBar
              replyTarget={replyTarget}
              isFounder={state.permissions.isFounder}
              cliDuty={state.permissions.isFounder ? state.cliDuty : null}
              onClear={() => setReplyTarget(null)}
            />
          ) : null}
          <form className={composerWrapClass} onSubmit={handleSendMessage}>
            <input
              ref={composerInputRef}
              type="text"
              className={composerInputClass}
              value={composerText}
              onChange={(e) => setComposerText(e.target.value)}
              placeholder={
                replyTarget ? 'Write a reply...' : 'Message your team...'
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
        </div>
      ) : null}

      <CliGuideModal
        isOpen={cliGuideState.open}
        buildId={state.build.id}
        projectTitle={state.build.title}
        agentLabel={cliGuideState.agentLabel}
        onClose={() => setCliGuideState({ open: false, agentLabel: null })}
      />
    </div>
  );
}
