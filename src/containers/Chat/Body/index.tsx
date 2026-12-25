import React, { useContext, useMemo } from 'react';
import MessagesContainer from './MessagesContainer';
import Collect from './Collect';
import ErrorBoundary from '~/components/ErrorBoundary';
import LocalContext from '../Context';
import { mobileMaxWidth } from '~/constants/css';
import { css, cx } from '@emotion/css';
import {
  VOCAB_CHAT_TYPE,
  AI_CARD_CHAT_TYPE,
  TRADE_CHAT_TYPE
} from '~/constants/defaultValues';
import { User } from '~/types';
import { chatPanelClass } from '../containers';

export default function Body({
  channelName,
  partner,
  currentChannel,
  currentPathId,
  displayedThemeColor,
  isAICardModalShown,
  onSetAICardModalCardId,
  onScrollToBottom,
  MessagesRef,
  subchannelId,
  subchannelPath,
  topicSelectorModalShown,
  onSetTopicSelectorModalShown
}: {
  channelName?: string;
  partner?: User;
  currentChannel: any;
  currentPathId: string | number;
  displayedThemeColor: string;
  isAICardModalShown: boolean;
  onSetAICardModalCardId: (v: number) => void;
  onScrollToBottom: () => void;
  MessagesRef: React.RefObject<any>;
  subchannelId?: number;
  subchannelPath?: string;
  topicSelectorModalShown: boolean;
  onSetTopicSelectorModalShown: (v: boolean) => void;
}) {
  const {
    state: { chatType, loadingVocabulary, loadingAICardChat }
  } = useContext(LocalContext);
  const isUsingCollectSection = useMemo(
    () =>
      chatType === VOCAB_CHAT_TYPE ||
      chatType === AI_CARD_CHAT_TYPE ||
      chatType === TRADE_CHAT_TYPE,
    [chatType]
  );
  const isTradeSection = chatType === TRADE_CHAT_TYPE;

  return (
    <ErrorBoundary componentPath="Chat/Body/index">
      <div
        data-chat-panel="conversation"
        className={cx(chatPanelClass, css`
          height: 100%;
          width: ${isTradeSection ? '82vw' : isUsingCollectSection ? '62vw' : '66vw'};
          padding: 0;
          position: relative;
          @media (min-width: 768px) {
            flex: 1 1 0;
            min-width: 0;
            width: auto;
          }
          @media (max-width: 900px) {
            ${!isUsingCollectSection
              ? 'display: flex; flex-direction: column;'
              : ''}
          }
          @media (max-width: ${mobileMaxWidth}) {
            width: 100vw;
            touch-action: pan-x pan-y;
          }
        `)}
      >
        {isUsingCollectSection ? (
          <Collect
            loadingVocabulary={loadingVocabulary}
            loadingAICardChat={loadingAICardChat}
            chatType={chatType}
            displayedThemeColor={displayedThemeColor}
          />
        ) : (
          <MessagesContainer
            key={currentChannel.id + subchannelPath}
            currentPathId={currentPathId}
            displayedThemeColor={displayedThemeColor}
            channelName={channelName}
            partner={partner}
            currentChannel={currentChannel}
            isAICardModalShown={isAICardModalShown}
            onScrollToBottom={onScrollToBottom}
            MessagesRef={MessagesRef}
            onSetAICardModalCardId={onSetAICardModalCardId}
            subchannelId={subchannelId}
            subchannelPath={subchannelPath}
            topicSelectorModalShown={topicSelectorModalShown}
            onSetTopicSelectorModalShown={onSetTopicSelectorModalShown}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
