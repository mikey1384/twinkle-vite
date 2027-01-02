import { useEffect } from 'react';
import { socket } from '~/constants/sockets/api';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { trackEvent } from '~/helpers/analytics';
import { relayChatMessage } from '~/helpers/chatMessageSend';
import { useChatContext } from '~/contexts';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';

interface Props {
  channelId: number;
  currentChannel: any;
  hasChessBoardState: boolean;
  hasOmokBoardState: boolean;
  index: number;
  isCallMsg: boolean;
  message: any;
  onAiUsagePolicyUpdate?: (policy?: any) => void;
  onOptimisticAiMessageSaveError?: (payload: {
    content?: string;
    error?: any;
    aiUsagePolicy?: any;
    channelId?: number;
    subchannelId?: number;
    topicId?: number;
  }) => void;
  onRemoveTempMessage: (v: any) => void;
  onSaveMessage: (v: any) => void;
  onSetMessageState: (v: any) => void;
  onSetUserState: (v: any) => void;
  onUpdateRecentChessMessage: (v: any) => void;
  onUpdateRecentOmokMessage: (v: any) => void;
  partner: any;
  saveChatMessage: (v: any) => Promise<any>;
  subjectId: number;
  subchannelId?: number;
  targetMessage: any;
  targetSubject: any;
  thinkHardState: any;
  userIsUploader: boolean;
  userId: number;
}

export default function useOptimisticSave({
  channelId,
  currentChannel,
  hasChessBoardState,
  hasOmokBoardState,
  index,
  isCallMsg,
  message,
  onAiUsagePolicyUpdate,
  onOptimisticAiMessageSaveError,
  onRemoveTempMessage,
  onSaveMessage,
  onSetMessageState,
  onSetUserState,
  onUpdateRecentChessMessage,
  onUpdateRecentOmokMessage,
  partner,
  saveChatMessage,
  subjectId,
  subchannelId,
  targetMessage,
  targetSubject,
  thinkHardState,
  userIsUploader,
  userId
}: Props) {
  const onChangeTopicSettings = useChatContext(
    (v) => v.actions.onChangeTopicSettings
  );
  const onSetChannelState = useChatContext((v) => v.actions.onSetChannelState);
  const projectChannelChat = useProjectChannelChat();
  useEffect(() => {
    if (!message.id && hasChessBoardState) {
      onUpdateRecentChessMessage({ channelId, message });
    }
    if (!message.id && hasOmokBoardState) {
      onUpdateRecentOmokMessage({ channelId, message });
    }
    if (
      userIsUploader &&
      !message.id &&
      !message.fileToUpload &&
      !message.isSubject &&
      !message.settings?.saveFailed &&
      (!(message.isNotification && !message.chessState) || isCallMsg)
    ) {
      handleSaveMessage(message);
    }

    async function handleSaveMessage(newMessage: {
      tempMessageId: number | string;
      userId: number;
      isChessMsg: boolean;
      isDrawOffer: boolean;
      isDraw: boolean;
      isAbort: boolean;
      isCallMsg: boolean;
      isReloadedSubject: boolean;
      isResign: boolean;
      isNotification?: boolean;
      chessState: any;
      omokState: any;
      content: string;
      channelId: number;
      gameWinnerId: number;
      rewardReason: string;
      rewardAmount: number;
      targetMessageId: number;
      timeStamp: number;
      subchannelId?: number;
      subjectId?: number;
      username?: string;
      profilePicUrl?: string;
      targetMessage?: any;
      crewAsk?: boolean;
      lumineAskIntent?: Record<string, any> | null;
      settings?: Record<string, any>;
    }) {
      const isCielChat = partner?.id === CIEL_TWINKLE_ID;
      const isZeroChat = partner?.id === ZERO_TWINKLE_ID;
      const { tempMessageId, lumineAskIntent } = newMessage;
      const post = {
        userId: newMessage.userId,
        content: newMessage.content,
        channelId: newMessage.channelId,
        chessState: newMessage.chessState,
        omokState: newMessage.omokState,
        isCallMsg: newMessage.isCallMsg,
        isChessMsg: newMessage.isChessMsg,
        isDrawOffer: newMessage.isDrawOffer,
        isDraw: newMessage.isDraw,
        isAbort: newMessage.isAbort,
        isResign: newMessage.isResign,
        isReloadedSubject: newMessage.isReloadedSubject,
        isNotification: !!newMessage.isNotification,
        gameWinnerId: newMessage.gameWinnerId,
        rewardReason: newMessage.rewardReason,
        rewardAmount: newMessage.rewardAmount,
        targetMessageId: newMessage.targetMessageId,
        timeStamp: newMessage.timeStamp,
        subjectId: newMessage.subjectId || 0,
        subchannelId: newMessage.subchannelId,
        // sent from the crew panel's Ask button fill (telemetry only)
        ...(newMessage.crewAsk ? { crewAsk: true } : {}),
        ...(newMessage.settings ? { settings: newMessage.settings } : {})
      };

      let savedMessage;
      try {
        savedMessage = await saveChatMessage({
          message: post,
          targetMessageId: targetMessage?.id,
          targetSubject,
          isCielChat,
          isZeroChat,
          thinkHard:
            (isCielChat &&
              (thinkHardState.ciel[subjectId] ?? thinkHardState.ciel.global)) ||
            (isZeroChat &&
              (thinkHardState.zero[subjectId] ?? thinkHardState.zero.global)),
          ...(lumineAskIntent ? { lumineAskIntent } : {})
        });
      } catch (error: any) {
        console.error('Failed to save optimistic chat message:', error);
        const isAIChat = isCielChat || isZeroChat;
        if (error?.aiUsagePolicy) {
          onAiUsagePolicyUpdate?.(error.aiUsagePolicy);
        }
        if (lumineAskIntent?.clientNonce) {
          projectChannelChat?.notifyAskIntentSaveFailed?.({
            clientNonce: String(lumineAskIntent.clientNonce),
            content: newMessage.content,
            channelId,
            subchannelId: newMessage.subchannelId,
            error
          });
          onRemoveTempMessage({
            channelId,
            subchannelId: newMessage.subchannelId,
            topicId: newMessage.subjectId || 0,
            tempMessageId
          });
          return;
        }
        // Not allowed to post in this topic (the rule changed, this tab was
        // behind, or a reply to the featured topic from the main chat): show
        // the topic's quiet line from the rule the server sent back, and keep
        // the unsent message in place with a plain note so nothing typed is
        // lost.
        if (error?.code === 'topic_posting_restricted') {
          const rule = error.topicPosting;
          if (rule?.topicId && rule.postingMode) {
            onChangeTopicSettings({
              channelId,
              topicId: Number(rule.topicId),
              isOwnerPostingOnly: rule.postingMode === 'owner',
              postingMode: rule.postingMode,
              postingSetBy: rule.postingSetBy,
              posters: Array.isArray(rule.posters) ? rule.posters : []
            });
          }
          onSetMessageState({
            channelId,
            messageId: tempMessageId,
            newState: {
              settings: {
                ...(message.settings || {}),
                saveFailed: true,
                saveFailedReason: 'topic_posting_restricted'
              }
            }
          });
          return;
        }
        // The same for a Team Chat's rules: read them again and keep the text.
        if (error?.code === 'team_chat_posting_restricted') {
          onSetChannelState({
            channelId,
            newState: { teamPostingCheck: Date.now() }
          });
          onSetMessageState({
            channelId,
            messageId: tempMessageId,
            newState: {
              settings: {
                ...(message.settings || {}),
                saveFailed: true,
                saveFailedReason: `team_posting_${error.teamPosting?.reason || 'closed'}`
              }
            }
          });
          return;
        }
        if (isAIChat) {
          onOptimisticAiMessageSaveError?.({
            content: newMessage.content,
            error,
            aiUsagePolicy: error?.aiUsagePolicy,
            channelId,
            subchannelId: newMessage.subchannelId,
            topicId: newMessage.subjectId || 0
          });
          onRemoveTempMessage({
            channelId,
            subchannelId: newMessage.subchannelId,
            topicId: newMessage.subjectId || 0,
            tempMessageId
          });
          return;
        }

        onSetMessageState({
          channelId,
          messageId: tempMessageId,
          newState: {
            settings: {
              ...(message.settings || {}),
              saveFailed: true,
              ...(error?.code === 'chat_accept_first'
                ? { saveFailedReason: 'chat_accept_first' }
                : error?.code === 'feature_locked'
                  ? { saveFailedReason: 'feature_locked' }
                  : {})
            }
          }
        });
        return;
      }

      const {
        messageId,
        timeStamp,
        netCoins,
        aiUsagePolicy,
        lumineAutoPrompt,
        askIntentReceipt
      } = savedMessage;

      const replyMessageFromServer =
        askIntentReceipt?.message || lumineAutoPrompt?.message || null;
      if (replyMessageFromServer && projectChannelChat?.onUpsertMessage) {
        projectChannelChat.onUpsertMessage(replyMessageFromServer);
      } else if (
        !askIntentReceipt &&
        lumineAutoPrompt?.triggered === false &&
        lumineAutoPrompt?.errorMessage &&
        projectChannelChat?.onShowActionError
      ) {
        projectChannelChat.onShowActionError(
          String(lumineAutoPrompt.errorMessage)
        );
      }

      const ackNonce = String(
        lumineAskIntent?.clientNonce || askIntentReceipt?.clientNonce || ''
      );
      if (ackNonce || askIntentReceipt) {
        projectChannelChat?.notifyAskIntentSaved?.({
          clientNonce: ackNonce,
          messageId: Number(messageId),
          receipt: askIntentReceipt || null
        });
      }

      if (!post.isNotification) {
        trackEvent('chat_message_send', {
          channel_type: isZeroChat
            ? 'ai_zero'
            : isCielChat
              ? 'ai_ciel'
              : currentChannel?.twoPeople
                ? 'dm'
                : 'group',
          has_attachment: false
        });
      }

      if (typeof netCoins === 'number') {
        onSetUserState({
          userId,
          newState: { twinkleCoins: netCoins }
        });
      }
      if (aiUsagePolicy) {
        onAiUsagePolicyUpdate?.(aiUsagePolicy);
      }
      onSaveMessage({
        messageId,
        subchannelId,
        index,
        channelId,
        timeStamp,
        topicId: subjectId || 0,
        tempMessageId
      });
      if (!post.isChessMsg) {
        relayChatMessage({
          socket,
          messageId,
          channelId: post.channelId,
          onUndelivered: () =>
            onSetMessageState({
              channelId,
              messageId,
              newState: { relayUndelivered: true }
            })
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
