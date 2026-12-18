import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '~/components/Icon';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import CliGuideModal from './CliGuideModal';
import ProjectMessageRow from './ProjectMessageRow';
import ProjectStrip from './ProjectStrip';
import {
  activationCardClass,
  approvePrimaryBtnClass,
  composerInputClass,
  composerWrapClass,
  errorBannerClass,
  messageListClass,
  projectChannelRootClass,
  secondaryActionBtnClass,
  sendBtnClass,
  subtleBtnClass
} from './styles';
import type {
  LumineDutyMode,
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

  const [state, setState] = useState<ProjectChannelState | null>(initialState);
  const [loading, setLoading] = useState(!initialState);
  const [error, setError] = useState('');
  const [composerText, setComposerText] = useState('');
  const [sending, setSending] = useState(false);
  const [dutySaving, setDutySaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');
  const [selectedGroupId, setSelectedGroupId] = useState<number>(0);
  const [cliGuideState, setCliGuideState] = useState<{
    open: boolean;
    agentLabel?: string | null;
  }>({ open: false, agentLabel: null });
  const listRef = useRef<HTMLDivElement | null>(null);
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

  useEffect(() => {
    if (initialState) {
      setState(initialState);
      setLoading(false);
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
      setState((prev) =>
        prev
          ? {
              ...prev,
              messages: mergeCanonicalMessage(
                prev.messages,
                payload.message!,
                true
              )
            }
          : prev
      );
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

    function handleChannelUpdated(payload: {
      channelId?: number;
      lumineDutyMode?: LumineDutyMode;
    }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (payload?.lumineDutyMode) {
        setState((prev) =>
          prev && prev.link
            ? {
                ...prev,
                link: { ...prev.link, lumineDutyMode: payload.lumineDutyMode! }
              }
            : prev
        );
      }
    }

    function handleChannelUnlinked(payload: { channelId?: number }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (onUnlinked) {
        onUnlinked();
      } else {
        void refreshState();
      }
    }

    socket.on('project_channel_message_updated', handleMessageUpdated);
    socket.on('new_message_received', handleNewNativeChatMessage);
    socket.on('project_channel_updated', handleChannelUpdated);
    socket.on('project_channel_unlinked', handleChannelUnlinked);
    return () => {
      socket.off('project_channel_message_updated', handleMessageUpdated);
      socket.off('new_message_received', handleNewNativeChatMessage);
      socket.off('project_channel_updated', handleChannelUpdated);
      socket.off('project_channel_unlinked', handleChannelUnlinked);
    };
  }, [onUnlinked, refreshState, state?.link?.channelId, surface]);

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
      if (next?.build) setState(next);
    } catch (err: any) {
      setError(
        err?.response?.data?.error ||
          err?.message ||
          'Could not start Project Channel'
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
      if (next?.build) setState(next);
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
    setActionBusyId('unlink');
    setError('');
    try {
      await unlinkBuildProjectChannel({ buildId: state.build.id });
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
    setSending(true);
    setError('');
    try {
      const res = await postProjectChannelMessage({
        buildId: state.build.id,
        content: text
      });
      setComposerText('');
      if (res?.message) {
        setState((prev) => {
          if (!prev) return prev;
          let nextMsgs = mergeCanonicalMessage(prev.messages, res.message, false);
          if (res.proposalMessage) {
            nextMsgs = mergeCanonicalMessage(
              nextMsgs,
              res.proposalMessage,
              false
            );
          }
          return { ...prev, messages: nextMsgs };
        });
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
      if (res?.runRequestId && res?.buildPrompt) {
        if (studioBridge?.onLaunchApprovedBuild) {
          studioBridge.onLaunchApprovedBuild({
            messageId,
            runRequestId: res.runRequestId,
            buildPrompt: res.buildPrompt
          });
        } else if (surface === 'chat') {
          navigate(`/build/${state.build.id}`, {
            state: {
              approvedProjectChannelBuild: {
                messageId,
                runRequestId: res.runRequestId,
                buildPrompt: res.buildPrompt
              }
            }
          });
        }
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
      if (res?.proposalMessage) {
        setState((prev) =>
          prev
            ? {
                ...prev,
                messages: mergeCanonicalMessage(
                  prev.messages,
                  res.proposalMessage,
                  false
                )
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
      >
        <div className={activationCardClass}>
          <div style={{ fontWeight: 800, fontSize: '1.05rem' }}>
            Team Project Channel
          </div>
          <p style={{ margin: 0, color: '#475569', fontSize: '0.92rem' }}>
            Bring teammates, playtesters, Lumine, and{' '}
            <code>lumine-cli</code> into one shared live channel synced between{' '}
            <strong>Build Studio</strong> and <strong>Twinkle Chat</strong>.
          </p>
          {error ? <div className={errorBannerClass}>{error}</div> : null}
          {state.permissions.isFounder ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
              <button
                type="button"
                className={approvePrimaryBtnClass}
                disabled={actionBusyId === 'activate-studio'}
                onClick={handleActivateStudioChannel}
              >
                <Icon icon="comments" />
                {actionBusyId === 'activate-studio'
                  ? 'Creating Studio Channel...'
                  : 'Start Private Studio Channel'}
              </button>
              {state.eligibleGroups.length > 0 ? (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <select
                    aria-label="Choose a Twinkle Chat Group to link"
                    value={selectedGroupId}
                    onChange={(e) => setSelectedGroupId(Number(e.target.value))}
                    style={{
                      flex: '1 1 180px',
                      padding: '0.45rem 0.65rem',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      background: '#ffffff'
                    }}
                  >
                    {state.eligibleGroups.map((g) => (
                      <option key={g.channelId} value={g.channelId}>
                        {g.channelName} ({g.memberCount} members)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={secondaryActionBtnClass}
                    disabled={actionBusyId === 'link-group' || !selectedGroupId}
                    onClick={handleLinkExistingGroup}
                  >
                    Link Existing Group
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <div style={{ fontSize: '0.88rem', color: '#64748b' }}>
              The founder hasn&rsquo;t activated a shared Project Channel for
              this build yet.
            </div>
          )}
          {archivedCount > 0 && studioBridge?.onOpenArchivedForum ? (
            <div>
              <button
                type="button"
                className={subtleBtnClass}
                onClick={studioBridge.onOpenArchivedForum}
              >
                Archived Forum ({archivedCount})
              </button>
            </div>
          ) : null}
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
        dutySaving={dutySaving}
        onDutyModeChange={handleDutyModeChange}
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
              fontSize: '0.9rem',
              padding: '1.5rem 0.5rem'
            }}
          >
            Say hello, drop an idea, or mention <strong>@Lumine</strong> when
            Lumine is on duty.
          </div>
        ) : (
          state.messages.map((msg) => (
            <ProjectMessageRow
              key={msg.id}
              message={msg}
              ownerUsername={state.build.ownerUsername}
              isFounder={state.permissions.isFounder}
              actionBusyId={actionBusyId}
              onApproveProposal={handleApproveProposal}
              onDismissProposal={handleDismissProposal}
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
            />
          ))
        )}
      </div>

      {state.permissions.canWrite ? (
        <form className={composerWrapClass} onSubmit={handleSendMessage}>
          <input
            type="text"
            className={composerInputClass}
            value={composerText}
            onChange={(e) => setComposerText(e.target.value)}
            placeholder={
              state.link.lumineDutyMode === 'team_mention' ||
              (state.link.lumineDutyMode === 'owner_only' &&
                state.permissions.isFounder)
                ? `Message ${state.channel?.channelName || state.build.title} or @Lumine...`
                : `Message ${state.channel?.channelName || state.build.title}...`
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
