import React, {
  memo,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import MessageBody from './MessageBody';
import LoadingPlaceholder from '~/components/LoadingPlaceholder';
import ErrorBoundary from '~/components/ErrorBoundary';
import SystemErrorMessage from './MessageBody/SystemErrorMessage';
import SocialTogetherCard from './MessageBody/SocialTogetherCard';
import {
  newestKnownSocialTogetherCard,
  type SocialTogetherCardData
} from '~/helpers/socialTogetherCard';
import LocalContext from '../Context';
import { css } from '@emotion/css';
import { useInView } from 'react-intersection-observer';
import { useAppContext, useChatContext } from '~/contexts';
import { useContentState, useLazyLoad } from '~/helpers/hooks';
import { MessageHeights } from '~/constants/state';
import { loadChatMessageInBatch } from './messageLoadBatch';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import { buildChatReplyTargetFromProjectMessage } from '~/components/Build/ProjectChannel/lumineReplyHelpers';
import ProjectMessageRow from '~/components/Build/ProjectChannel/ProjectMessageRow';
import { chatMessageWrapperClass } from '~/components/Build/ProjectChannel/styles';

function Message({
  channelId,
  isChessCountdownActive,
  isOmokCountdownActive,
  partner,
  currentChannel,
  displayedThemeColor,
  groupObjs,
  groupWithPrevious = false,
  onSetGroupObjs,
  index,
  isAICardModalShown,
  isLastMsg,
  isOneOfVisibleMessages,
  isNotification,
  isRestricted,
  isBanned,
  loading,
  message,
  message: { rootId, rootType, userId },
  nextMessageHasTopic,
  prevMessageHasTopic,
  onAcceptGroupInvitation,
  onChessBoardClick,
  onCancelRewindRequest,
  onAcceptRewind,
  onDeclineRewind,
  onDelete,
  onChessSpoilerClick,
  onOmokBoardClick,
  onOmokSpoilerClick,
  onReceiveNewMessage,
  onAiUsagePolicyUpdate,
  onOptimisticAiMessageSaveError,
  onReplyClick,
  onRequestRewind,
  onRewardMessageSubmit,
  onSetAICardModalCardId,
  onSetChessTarget,
  onSetMessageHeightObj,
  onSetTransactionModalShown,
  onSetVisibleMessageIndex,
  onSetVisibleMessageId,
  onSetMessageToScrollTo,
  onShowSubjectMsgsModal,
  zIndex
}: {
  channelId: number;
  isChessCountdownActive?: boolean;
  isOmokCountdownActive?: boolean;
  partner: any;
  currentChannel: any;
  displayedThemeColor: string;
  groupObjs: any;
  groupWithPrevious?: boolean;
  onSetGroupObjs: (v: any) => void;
  index: number;
  isAICardModalShown: boolean;
  isLastMsg: boolean;
  isOneOfVisibleMessages: boolean;
  isNotification: boolean;
  isRestricted: boolean;
  isBanned: boolean;
  loading: boolean;
  message: {
    id: number;
    isLoaded?: boolean;
    rootId?: number | null;
    rootType?: string | null;
    userId?: number;
    isNotification?: boolean;
    timeStamp?: number;
    settings?: {
      hasError?: boolean;
      errorType?: 'moderation' | 'general' | 'declined' | 'output_limit';
      saveFailed?: boolean;
      saveFailedReason?: string;
      aiGenerationStatus?: string;
      // the shared-moment card (rootType 'socialTogether')
      socialTogether?: SocialTogetherCardData;
      aiGenerationStartedAt?: number;
    };
  };
  nextMessageHasTopic: boolean;
  prevMessageHasTopic: boolean;
  onAcceptGroupInvitation: (v: any) => void;
  onChessBoardClick: () => void;
  onCancelRewindRequest: () => void;
  onAcceptRewind: (v: any) => void;
  onDeclineRewind: () => void;
  onDelete: (v: any) => void;
  onChessSpoilerClick: (v: number) => void;
  onOmokBoardClick: () => void;
  onOmokSpoilerClick: (v: number) => void;
  onReceiveNewMessage: () => void;
  onAiUsagePolicyUpdate?: (policy?: any) => void;
  onOptimisticAiMessageSaveError?: (payload: {
    content?: string;
    error?: any;
    aiUsagePolicy?: any;
    channelId?: number;
    subchannelId?: number;
    topicId?: number;
  }) => void;
  onReplyClick: (target: any) => void;
  onRequestRewind: (v: any) => void;
  onSetAICardModalCardId: (v: any) => void;
  onSetChessTarget: (v: any) => void;
  onSetMessageHeightObj: (v: { messageId: number; height: number }) => void;
  onSetTransactionModalShown: (v: boolean) => void;
  onSetVisibleMessageIndex: (v: number) => void;
  onSetVisibleMessageId?: (v: number) => void;
  onSetMessageToScrollTo: (v: number) => void;
  onRewardMessageSubmit: (v: any) => void;
  onShowSubjectMsgsModal: (v: any) => void;
  zIndex?: number;
}) {
  const loadChatMessage = useAppContext(
    (v) => v.requestHelpers.loadChatMessage
  );
  const loadChatMessages = useAppContext(
    (v) => v.requestHelpers.loadChatMessages
  );
  const {
    actions: { onSetMessageState }
  } = useContext(LocalContext);

  const {
    thumbUrl: recentThumbUrl,
    isEditing,
    started
  } = useContentState({
    contentType: 'chat',
    contentId: message?.id
  });
  const [ComponentRef, inView] = useInView();
  const PanelRef = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    if (inView) {
      onSetVisibleMessageIndex(index);
      if (onSetVisibleMessageId && message?.id) {
        onSetVisibleMessageId(message.id);
      }
    }
  }, [
    index,
    onSetVisibleMessageIndex,
    onSetVisibleMessageId,
    inView,
    message?.id
  ]);

  useEffect(() => {
    if (!message?.isLoaded && message?.id && !message?.isNotification) {
      (async function init() {
        try {
          const data = await loadChatMessageInBatch({
            messageId: message?.id,
            loadBatch: loadChatMessages,
            loadSingle: loadChatMessage
          });
          onSetMessageState({
            channelId,
            messageId: message?.id,
            newState: { ...data, isLoaded: true }
          });
        } catch (_error) {
          setLoadFailed(true);
        }
      })();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message?.isLoaded, message?.isNotification, message?.id]);

  const isVisible = useLazyLoad({
    id: `message-${channelId}-${message?.id}`,
    PanelRef,
    inView,
    onSetPlaceholderHeight: (height: number) => {
      onSetMessageHeightObj({
        messageId: message?.id,
        height
      });
    }
  });

  const contentShown = useMemo(
    () => isVisible || inView || started || !MessageHeights[message?.id],
    [isVisible, inView, message?.id, started]
  );

  const isApprovalRequest = useMemo(() => {
    return rootType === 'approval' && !!rootId;
  }, [rootId, rootType]);

  const isModificationNotice = useMemo(() => {
    return rootType === 'modification' && !!rootId;
  }, [rootId, rootType]);

  const onSetReplyTarget = useChatContext((v) => v.actions.onSetReplyTarget);
  const projectChannelChat = useProjectChannelChat();
  const projectChannelMsg =
    projectChannelChat && message?.id
      ? projectChannelChat.messagesById.get(Number(message.id)) || null
      : null;

  const isAIMessage = useMemo(() => {
    return (
      userId === Number(ZERO_TWINKLE_ID) || userId === Number(CIEL_TWINKLE_ID)
    );
  }, [userId]);

  const aiName = useMemo(() => {
    if (userId === Number(ZERO_TWINKLE_ID)) return 'Zero';
    if (userId === Number(CIEL_TWINKLE_ID)) return 'Ciel';
    return 'the AI assistant';
  }, [userId]);

  const aiMessageHasError = useMemo(() => {
    if (!isAIMessage || !message?.id) return false;
    return message?.settings?.hasError === true;
  }, [isAIMessage, message?.id, message?.settings]);

  const errorType = useMemo(() => {
    return message?.settings?.errorType;
  }, [message?.settings?.errorType]);

  const isOneOnOneAIChat = useMemo(() => {
    if (!currentChannel?.twoPeople) return false;
    return (
      partner?.id === Number(ZERO_TWINKLE_ID) ||
      partner?.id === Number(CIEL_TWINKLE_ID)
    );
  }, [currentChannel?.twoPeople, partner?.id]);

  let renderedContent: React.ReactNode = null;
  // The shared-moment notice ("You and KenGo played Baduk together") is a
  // Twinkle notice: it stands on its own, with no sender or name; its only
  // actions (Play again, Report) are its own.
  // A page loaded over HTTP can carry an older revision than a live update
  // that already arrived; the newest revision wins.
  const socialTogetherCard =
    rootType === 'socialTogether' && rootId
      ? newestKnownSocialTogetherCard(message?.settings?.socialTogether)
      : null;

  if (loadFailed) {
    renderedContent = null;
  } else if (socialTogetherCard) {
    renderedContent = (
      <ErrorBoundary componentPath="Chat/Message/index">
        <div
          className={css`
            width: 100%;
          `}
          ref={ComponentRef}
        >
          <div
            className={css`
              width: 100%;
            `}
            ref={PanelRef}
          >
            <SocialTogetherCard card={socialTogetherCard} />
          </div>
        </div>
      </ErrorBoundary>
    );
  } else if (aiMessageHasError) {
    renderedContent = (
      <ErrorBoundary componentPath="Chat/Message/index">
        <div
          className={css`
            width: 100%;
          `}
          ref={ComponentRef}
        >
          <div
            className={css`
              width: 100%;
            `}
            ref={PanelRef}
          >
            <SystemErrorMessage
              canDelete={isOneOnOneAIChat}
              onDelete={isOneOnOneAIChat ? handleDeleteErrorMessage : undefined}
              aiName={aiName}
              errorType={errorType}
            />
          </div>
        </div>
      </ErrorBoundary>
    );
  } else {
    renderedContent = (
      <ErrorBoundary componentPath="Chat/Message/index">
        <div
          className={css`
            width: 100%;
          `}
          ref={ComponentRef}
        >
          <div
            className={css`
              width: 100%;
            `}
            ref={PanelRef}
          >
            {!message?.isLoaded && !message?.isNotification ? (
              <LoadingPlaceholder />
            ) : projectChannelMsg?.meta && projectChannelChat ? (
              <div className={chatMessageWrapperClass}>
                <ProjectMessageRow
                  surface="chat"
                  message={projectChannelMsg}
                  liveRun={
                    projectChannelChat.liveRunsByMessageId.get(
                      projectChannelMsg.id
                    ) || projectChannelMsg.liveRun
                  }
                  cliDuty={projectChannelChat.state.cliDuty}
                  ownerUsername={projectChannelChat.state.build.ownerUsername}
                  isFounder={projectChannelChat.state.permissions.isFounder}
                  activeRunState={
                    projectChannelChat.hasActiveLumineRun ? 'running' : 'idle'
                  }
                  actionBusyId={projectChannelChat.actionBusyId}
                  onAskLumine={
                    projectChannelChat.state.permissions.isFounder
                      ? projectChannelChat.onAskLumine
                      : undefined
                  }
                  onApproveProposal={projectChannelChat.onApproveProposal}
                  onDismissProposal={projectChannelChat.onDismissProposal}
                  onFallbackCliTask={projectChannelChat.onFallbackCliTask}
                  onCancelCliTask={projectChannelChat.onCancelCliTask}
                  onTryOptionB={projectChannelChat.onTryOptionB}
                  onHandToCli={projectChannelChat.onHandToCli}
                  onOpenCliGuide={projectChannelChat.onOpenCliGuide}
                  onInspectPreview={projectChannelChat.onInspectPreview}
                  onInspectDiff={projectChannelChat.onInspectDiff}
                  onToggleVote={projectChannelChat.onToggleVote}
                  onReply={
                    !isBanned && !isRestricted
                      ? (targetProjectMsg) => {
                          const target = buildChatReplyTargetFromProjectMessage(
                            targetProjectMsg,
                            message
                          );
                          onSetReplyTarget({
                            channelId,
                            subchannelId: (message as { subchannelId?: number })
                              ?.subchannelId,
                            target
                          });
                          onReplyClick(target);
                        }
                      : undefined
                  }
                />
              </div>
            ) : contentShown || isOneOfVisibleMessages ? (
              <MessageBody
                groupWithPrevious={groupWithPrevious && !isAIMessage}
                channelId={channelId}
                isChessCountdownActive={isChessCountdownActive}
                isOmokCountdownActive={isOmokCountdownActive}
                partner={partner}
                currentChannel={currentChannel}
                displayedThemeColor={displayedThemeColor}
                isAICardModalShown={isAICardModalShown}
                isAIMessage={isAIMessage}
                isCielMessage={userId === Number(CIEL_TWINKLE_ID)}
                isApprovalRequest={isApprovalRequest}
                isModificationNotice={isModificationNotice}
                groupObjs={groupObjs}
                onSetGroupObjs={onSetGroupObjs}
                message={message}
                nextMessageHasTopic={nextMessageHasTopic}
                prevMessageHasTopic={prevMessageHasTopic}
                onDelete={onDelete}
                index={index}
                isBanned={isBanned}
                isEditing={isEditing}
                isLastMsg={isLastMsg}
                isNotification={isNotification}
                isRestricted={isRestricted}
                loading={loading}
                onAcceptGroupInvitation={onAcceptGroupInvitation}
                onChessBoardClick={onChessBoardClick}
                onChessSpoilerClick={onChessSpoilerClick}
                onOmokBoardClick={onOmokBoardClick}
                onOmokSpoilerClick={onOmokSpoilerClick}
                onCancelRewindRequest={onCancelRewindRequest}
                onAcceptRewind={onAcceptRewind}
                onDeclineRewind={onDeclineRewind}
                onReceiveNewMessage={onReceiveNewMessage}
                onAiUsagePolicyUpdate={onAiUsagePolicyUpdate}
                onOptimisticAiMessageSaveError={onOptimisticAiMessageSaveError}
                onReplyClick={onReplyClick}
                onRequestRewind={onRequestRewind}
                onSetAICardModalCardId={onSetAICardModalCardId}
                onSetChessTarget={onSetChessTarget}
                onSetMessageToScrollTo={onSetMessageToScrollTo}
                onSetTransactionModalShown={onSetTransactionModalShown}
                onRewardMessageSubmit={onRewardMessageSubmit}
                onShowSubjectMsgsModal={onShowSubjectMsgsModal}
                recentThumbUrl={recentThumbUrl}
                zIndex={zIndex}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  display: 'block',
                  paddingTop: MessageHeights[message?.id] || 0
                }}
              />
            )}
          </div>
        </div>
      </ErrorBoundary>
    );
  }

  return renderedContent;

  function handleDeleteErrorMessage() {
    onDelete({ messageId: message?.id });
  }
}

export default memo(Message);
