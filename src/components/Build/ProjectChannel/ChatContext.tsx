import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';
import { useNavigate } from 'react-router-dom';
import { socket } from '~/constants/sockets/api';
import { useAppContext } from '~/contexts';
import CliGuideModal from './CliGuideModal';
import InPlacePreviewModal from './InPlacePreviewModal';
import type {
  LumineDutyMode,
  ProjectChannelMessage,
  ProjectChannelState,
  ProjectChannelVoteKind
} from './types';

export interface ProjectChannelChatContextValue {
  state: ProjectChannelState;
  messagesById: Map<number, ProjectChannelMessage>;
  actionBusyId: string;
  dutySaving: boolean;
  onDutyModeChange: (mode: LumineDutyMode) => void;
  onOpenPlay: () => void;
  onOpenStudio: () => void;
  onOpenInPlacePreview: (
    tab?: 'preview' | 'code' | 'changes',
    paths?: string[],
    versionLabel?: string
  ) => void;
  onUnlink?: () => void;
  onAskLumine: (messageId: number) => void;
  onApproveProposal: (messageId: number) => void;
  onDismissProposal: (messageId: number) => void;
  onTryOptionB: (sourceMessageId: number) => void;
  onHandToCli: (message: ProjectChannelMessage) => void;
  onOpenCliGuide: (agentLabel?: string | null) => void;
  onInspectPreview: (artifactVersionId: number) => void;
  onInspectDiff: (messageId: number, paths: string[]) => void;
  onToggleVote: (messageId: number, voteKind: ProjectChannelVoteKind) => void;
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
  const existing = next.get(incoming.id);
  next.set(incoming.id, {
    ...incoming,
    votes: {
      ...incoming.votes,
      viewerVotes:
        preserveLocalViewerVotes && existing
          ? existing.votes.viewerVotes
          : incoming.votes.viewerVotes
    }
  });
  return next;
}

export function ProjectChannelChatProvider({
  initialState,
  onUnlinked,
  children
}: {
  initialState: ProjectChannelState | null;
  onUnlinked: () => void;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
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

  const [state, setState] = useState<ProjectChannelState | null>(initialState);
  const [messagesById, setMessagesById] = useState<
    Map<number, ProjectChannelMessage>
  >(() => new Map((initialState?.messages || []).map((m) => [m.id, m])));
  const [dutySaving, setDutySaving] = useState(false);
  const [actionBusyId, setActionBusyId] = useState('');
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

  useEffect(() => {
    setState(initialState);
    setMessagesById(
      new Map((initialState?.messages || []).map((m) => [m.id, m]))
    );
    if (!initialState?.link) {
      setInPlacePreview((prev) => (prev.open ? { ...prev, open: false } : prev));
    }
  }, [initialState]);

  const activeChannelId = state?.link?.channelId || 0;
  const activeBuildId = state?.build?.id || 0;

  useEffect(() => {
    if (!activeChannelId || !socket) return;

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
      setMessagesById((prev) =>
        mergeMessagePreservingLocalVotes(prev, payload.message!, true)
      );
    }

    function handleChannelUpdated(payload: {
      channelId?: number;
      lumineDutyMode?: LumineDutyMode;
    }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      if (payload?.lumineDutyMode) {
        setState((prev) =>
          prev?.link
            ? {
                ...prev,
                link: { ...prev.link, lumineDutyMode: payload.lumineDutyMode! }
              }
            : prev
        );
      }
    }

    function handleNewMessageReceived(payload: {
      channelId?: number;
      message?: any;
    }) {
      const msg = payload?.message;
      const incomingChannelId = Number(payload?.channelId || msg?.channelId || 0);
      if (incomingChannelId !== Number(activeChannelId) || !msg?.id) return;
      const msgId = Number(msg.id);
      setMessagesById((prev) => {
        if (prev.has(msgId)) return prev;
        const normalized: ProjectChannelMessage = {
          id: msgId,
          channelId: incomingChannelId,
          userId: Number(msg.userId || 0),
          username: String(msg.username || 'Member'),
          profilePicUrl: msg.profilePicUrl || null,
          content: String(msg.content || ''),
          timeStamp: Number(msg.timeStamp || Math.floor(Date.now() / 1000)),
          isNotification: Boolean(msg.isNotification),
          meta: msg.projectChannelMeta || null,
          votes: {
            upvote_idea: 0,
            playtest_fixed: 0,
            playtest_bug: 0,
            viewerVotes: []
          }
        };
        return mergeMessagePreservingLocalVotes(prev, normalized, true);
      });
    }

    function handleChannelUnlinked(payload: { channelId?: number }) {
      if (Number(payload?.channelId) !== Number(activeChannelId)) return;
      onUnlinked();
    }

    socket.on('project_channel_message_updated', handleMessageUpdated);
    socket.on('project_channel_updated', handleChannelUpdated);
    socket.on('project_channel_unlinked', handleChannelUnlinked);
    socket.on('new_message_received', handleNewMessageReceived);
    return () => {
      socket.off('project_channel_message_updated', handleMessageUpdated);
      socket.off('project_channel_updated', handleChannelUpdated);
      socket.off('project_channel_unlinked', handleChannelUnlinked);
      socket.off('new_message_received', handleNewMessageReceived);
    };
  }, [activeChannelId, onUnlinked]);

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
    [activeBuildId, dutySaving, updateProjectChannelDutyMode]
  );

  const handleUnlink = useCallback(async () => {
    if (!state?.permissions.canManageLink || !activeBuildId) return;
    await unlinkBuildProjectChannel({ buildId: activeBuildId });
    onUnlinked();
  }, [
    activeBuildId,
    onUnlinked,
    state?.permissions.canManageLink,
    unlinkBuildProjectChannel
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

  const orderedMessages = useMemo(
    () => Array.from(messagesById.values()).sort((a, b) => a.id - b.id),
    [messagesById]
  );

  const handleSendInPlaceMessage = useCallback(
    async (text: string) => {
      if (!postProjectChannelMessage || !activeBuildId) return;
      const res = await postProjectChannelMessage({
        buildId: activeBuildId,
        content: text
      });
      if (res?.message) {
        setMessagesById((prev) =>
          mergeMessagePreservingLocalVotes(prev, res.message, false)
        );
      }
      if (res?.proposalMessage) {
        setMessagesById((prev) =>
          mergeMessagePreservingLocalVotes(prev, res.proposalMessage, false)
        );
      }
    },
    [activeBuildId, postProjectChannelMessage]
  );

  const contextValue = useMemo<ProjectChannelChatContextValue | null>(() => {
    if (!state?.link) return null;
    const buildId = state.build.id;
    return {
      state,
      messagesById,
      actionBusyId,
      dutySaving,
      onDutyModeChange: handleDutyModeChange,
      onOpenPlay: () => navigate(`/app/${buildId}`),
      onOpenStudio: () => navigate(`/build/${buildId}`),
      onOpenInPlacePreview: handleOpenInPlacePreview,
      onUnlink: state.permissions.canManageLink ? handleUnlink : undefined,
      onAskLumine: async (messageId: number) => {
        setActionBusyId(`ask-${messageId}`);
        try {
          const res = await askLumineOnProjectChannelMessage({
            buildId,
            messageId
          });
          if (res?.message) {
            setMessagesById((prev) =>
              mergeMessagePreservingLocalVotes(prev, res.message, false)
            );
          }
          if (res?.message?.id && res?.runRequestId && res?.buildPrompt) {
            navigate(`/build/${buildId}`, {
              state: {
                approvedProjectChannelBuild: {
                  messageId: res.message.id,
                  buildPrompt: res.buildPrompt,
                  runRequestId: res.runRequestId
                }
              }
            });
          }
        } catch (err) {
          console.error('[ProjectChannel] Ask Lumine failed:', err);
        } finally {
          setActionBusyId('');
        }
      },
      onApproveProposal: async (messageId: number) => {
        setActionBusyId(`approve-${messageId}`);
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
          if (res?.runRequestId && res?.buildPrompt) {
            navigate(`/build/${buildId}`, {
              state: {
                approvedProjectChannelBuild: {
                  messageId,
                  buildPrompt: res.buildPrompt,
                  runRequestId: res.runRequestId
                }
              }
            });
          }
        } finally {
          setActionBusyId('');
        }
      },
      onDismissProposal: async (messageId: number) => {
        setActionBusyId(`dismiss-${messageId}`);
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
        } finally {
          setActionBusyId('');
        }
      },
      onTryOptionB: async (sourceMessageId: number) => {
        setActionBusyId(`optb-${sourceMessageId}`);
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
          if (createdMsg?.id && res?.runRequestId && res?.buildPrompt) {
            navigate(`/build/${buildId}`, {
              state: {
                approvedProjectChannelBuild: {
                  messageId: createdMsg.id,
                  buildPrompt: res.buildPrompt,
                  runRequestId: res.runRequestId
                }
              }
            });
          }
        } catch (err) {
          console.error('[ProjectChannel] Option B failed:', err);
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
          artifactVersionId ? `v${artifactVersionId}` : undefined,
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
  }, [
    actionBusyId,
    approveProjectChannelProposal,
    askLumineOnProjectChannelMessage,
    createProjectChannelProposal,
    dismissProjectChannelProposal,
    dutySaving,
    handleDutyModeChange,
    handleOpenInPlacePreview,
    handleUnlink,
    messagesById,
    navigate,
    state,
    toggleProjectChannelVote
  ]);

  return (
    <ProjectChannelChatContext.Provider value={contextValue}>
      {children}
      {state?.link && contextValue ? (
        <>
          <InPlacePreviewModal
            isOpen={inPlacePreview.open}
            initialTab={inPlacePreview.tab}
            focusPaths={inPlacePreview.paths}
            versionLabel={inPlacePreview.versionLabel}
            artifactVersionId={inPlacePreview.artifactVersionId}
            state={state}
            messages={orderedMessages}
            actionBusyId={actionBusyId}
            onPortalContainerChange={setInPlacePortalContainer}
            onClose={() =>
              setInPlacePreview((prev) => ({ ...prev, open: false }))
            }
            onOpenFullStudio={() => {
              setInPlacePreview((prev) => ({ ...prev, open: false }));
              navigate(`/build/${state.build.id}`);
            }}
            onOpenPlay={() => {
              setInPlacePreview((prev) => ({ ...prev, open: false }));
              navigate(`/app/${state.build.id}`);
            }}
            onAskLumine={contextValue.onAskLumine}
            onApproveProposal={contextValue.onApproveProposal}
            onDismissProposal={contextValue.onDismissProposal}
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
