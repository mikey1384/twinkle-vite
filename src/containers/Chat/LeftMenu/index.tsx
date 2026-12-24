import React, { useMemo } from 'react';
import ChatSearchBox from './ChatSearchBox';
import Channels from './Channels';
import Collect from './Collect';
import Tabs from './Tabs';
import Subchannels from './Subchannels';
import PinnedTopics from './PinnedTopics';
import SharedMedia from '../SharedMedia';
import CrewHubPanel from '../CrewChat/CrewHubPanel';
import ChatQuickAccess from './QuickAccess';
import ChatFlatButton from '../FlatButton';
import Layout from './Layout';
import { NARROW_CONTROLS_INSET, narrowChannelsPanel } from './styles';
import usePlayerRooms from './hooks/usePlayerRooms';
import WorkshopMenuNote, { useWorkshopMenuNote } from './WorkshopMenuNote';
import {
  getOpenTopicId,
  getTopicNavigation,
  isLumineTeamChat
} from './helpers/topicNavigation';
import { getActivePlayerWorld } from '~/contexts/Chat/playerRooms';
import { COMPACT_CONTROLS_MEDIA_QUERY } from '../constants/layout';
import { css } from '@emotion/css';
import { useChatContext, useKeyContext } from '~/contexts';
import {
  AI_CARD_CHAT_TYPE,
  GENERAL_CHAT_ID,
  TRADE_CHAT_TYPE,
  VOCAB_CHAT_TYPE
} from '~/constants/defaultValues';
import { matchPath, useNavigate, useLocation } from 'react-router-dom';
import ErrorBoundary from '~/components/ErrorBoundary';

export default function LeftMenu({
  aiPersona = null,
  channelName,
  currentChannel,
  currentPathId,
  displayedThemeColor,
  isAIChat,
  loadingVocabulary,
  loadingAICardChat,
  onNewButtonClick,
  selectedChannelId,
  subchannelIds,
  subchannelObj,
  subchannelPath,
  onSetTopicSelectorModalShown
}: {
  aiPersona?: 'zero' | 'ciel' | null;
  channelName: string;
  currentChannel: any;
  currentPathId: string | number;
  displayedThemeColor: string;
  isAIChat: boolean;
  loadingVocabulary: boolean;
  loadingAICardChat: boolean;
  onNewButtonClick: () => void;
  selectedChannelId: number;
  subchannelIds: number[];
  subchannelObj: any;
  subchannelPath?: string;
  onSetTopicSelectorModalShown: (shown: boolean) => void;
}) {
  const collectType = useKeyContext((v) => v.myState.collectType);
  const userId = useKeyContext((v) => v.myState.userId);
  const playerRooms = usePlayerRooms(userId);
  const navigate = useNavigate();
  const location = useLocation();
  const vocabMatch = useMemo(
    () =>
      matchPath(
        {
          path: `/chat/${VOCAB_CHAT_TYPE}`
        },
        location.pathname
      ),
    [location.pathname]
  );
  const aiCardMatch = useMemo(
    () =>
      matchPath(
        {
          path: `/chat/${AI_CARD_CHAT_TYPE}`
        },
        location.pathname
      ),
    [location.pathname]
  );
  const tradeMatch = useMemo(
    () =>
      matchPath(
        {
          path: `/chat/${TRADE_CHAT_TYPE}`
        },
        location.pathname
      ),
    [location.pathname]
  );
  const chatType = useChatContext((v) => v.state.chatType);
  const subchannelsShown = useMemo(() => {
    return (
      !!subchannelIds?.length &&
      !chatType &&
      !(loadingVocabulary || loadingAICardChat)
    );
  }, [chatType, loadingVocabulary, loadingAICardChat, subchannelIds?.length]);

  const isTeamChat = isLumineTeamChat(currentChannel);
  const openTopicId = getOpenTopicId(currentChannel);
  const topicNavigation = useMemo(
    () =>
      getTopicNavigation({
        featuredTopicId:
          currentChannel?.twoPeople && !isAIChat
            ? null
            : currentChannel?.featuredTopicId,
        isTeamChat,
        lastTopicId: currentChannel?.lastTopicId,
        openTopicId,
        pinnedTopicIds: currentChannel?.pinnedTopicIds,
        topicObj: currentChannel?.topicObj
      }),
    [
      currentChannel?.twoPeople,
      currentChannel?.featuredTopicId,
      currentChannel?.lastTopicId,
      currentChannel?.pinnedTopicIds,
      currentChannel?.topicObj,
      isAIChat,
      isTeamChat,
      openTopicId
    ]
  );
  // a Bridge Builder crew's chat fills the empty "In this chat" column with
  // the crew hub (server marks the channel in settings.meetupCrewId)
  const crewHubId =
    !chatType && selectedChannelId === currentChannel?.id
      ? Number(currentChannel?.settings?.meetupCrewId || 0)
      : 0;
  const isPlayerChatRoom =
    !chatType &&
    getActivePlayerWorld(currentChannel, selectedChannelId) !== null;
  const isOwner = Number(currentChannel?.creatorId) === Number(userId);
  const canAddTopic =
    !isTeamChat && (isAIChat || (!currentChannel?.twoPeople && isOwner));
  const isTopicMenuAvailable =
    !isPlayerChatRoom &&
    (topicNavigation.isVisible ||
      (canAddTopic && topicNavigation.hasUnlistedTopic)) &&
    selectedChannelId === currentChannel?.id &&
    selectedChannelId !== GENERAL_CHAT_ID;
  const sharedMediaAvailable = !!userId && !chatType && !isAIChat &&
    !isPlayerChatRoom &&
    !loadingVocabulary && !loadingAICardChat &&
    selectedChannelId > 0 && selectedChannelId === currentChannel?.id &&
    selectedChannelId !== GENERAL_CHAT_ID;
  // Lumine Workshop help happens in the Zero and Ciel chats, so its one note
  // sits in their left menu, below the topics.
  const workshopNote = useWorkshopMenuNote(
    !chatType && selectedChannelId === currentChannel?.id ? aiPersona : null
  );

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu">
      <Layout
        controls={
          <>
            <div
              className={css`
                display: flex;
                flex-direction: column;
                padding: 1rem;
                border-bottom: 1px solid var(--ui-border);
                ${narrowChannelsPanel(`
                  gap: calc(6 * var(--px));
                  padding: calc(7 * var(--px)) ${NARROW_CONTROLS_INSET};
                  > button {
                    min-height: calc(36 * var(--px));
                    padding-inline: calc(8 * var(--px));
                    font-size: clamp(9px, 9.5cqi, calc(14 * var(--px)));
                    white-space: nowrap;
                  }
                `)}
                @media (pointer: coarse) {
                  > button { min-height: 44px; }
                }
                @media ${COMPACT_CONTROLS_MEDIA_QUERY} {
                  padding-top: 0.5rem;
                  padding-bottom: 0.5rem;
                }
              `}
            >
              <ChatFlatButton label="New Group" onClick={onNewButtonClick} />
              <ChatQuickAccess />
            </div>
          </>
        }
        collect={
          <Collect
            aiCardSelected={chatType === AI_CARD_CHAT_TYPE || loadingAICardChat}
            vocabSelected={chatType === VOCAB_CHAT_TYPE || loadingVocabulary}
            tradeSelected={chatType === TRADE_CHAT_TYPE}
            onClick={() => {
              if (vocabMatch || aiCardMatch || tradeMatch) return null;
              navigate(`/chat/${collectType || VOCAB_CHAT_TYPE}`);
            }}
          />
        }
        filters={
          <>
            <ChatSearchBox
              style={{
                marginTop: '1rem',
                zIndex: 5,
                width: '100%'
              }}
            />
            <Tabs playerRooms={playerRooms} style={{ marginBottom: 0 }} />
          </>
        }
        channelNavigation={
          crewHubId > 0 ||
          subchannelsShown ||
          isTopicMenuAvailable ||
          sharedMediaAvailable ||
          workshopNote ? (
            <>
              {crewHubId > 0 ? <CrewHubPanel crewId={crewHubId} /> : null}
              {subchannelsShown ? (
                <Subchannels
                  currentChannel={currentChannel}
                  currentPathId={currentPathId}
                  displayedThemeColor={displayedThemeColor}
                  subchannelIds={subchannelIds}
                  subchannelObj={subchannelObj}
                  selectedChannelId={selectedChannelId}
                  isTopicOpen={
                    selectedChannelId === currentChannel?.id && !!openTopicId
                  }
                  subchannelPath={subchannelPath}
                />
              ) : null}
              {isTopicMenuAvailable ? (
                <PinnedTopics
                  channelId={selectedChannelId}
                  navigation={topicNavigation}
                  channelName={channelName}
                  displayedThemeColor={displayedThemeColor}
                  selectedTab={currentChannel?.selectedTab}
                  selectedTopicId={currentChannel?.selectedTopicId}
                  isAIChat={isAIChat}
                  canAddTopic={canAddTopic}
                  canShowMore={!isOwner && !isAIChat && !isTeamChat}
                  isTeamChat={isTeamChat}
                  isHomeShown={!subchannelsShown && topicNavigation.isVisible}
                  onSetTopicSelectorModalShown={onSetTopicSelectorModalShown}
                  pathId={String(currentChannel?.pathId)}
                />
              ) : null}
              {sharedMediaAvailable && <SharedMedia
                key={`${userId}:${selectedChannelId}`}
                channelId={selectedChannelId}
                channelPath={String(currentChannel.pathId)}
                channelName={channelName}
                currentTopic={currentChannel?.selectedTab === 'topic' ? {
                  id: Number(currentChannel.selectedTopicId || currentChannel.featuredTopicId || 0),
                  title: String(currentChannel.topicObj?.[currentChannel.selectedTopicId || currentChannel.featuredTopicId]?.content || 'Current topic')
                } : undefined}
              />}
              {workshopNote ? (
                <WorkshopMenuNote note={workshopNote} />
              ) : null}
            </>
          ) : null
        }
        channels={<Channels currentPathId={currentPathId} playerRooms={playerRooms} />}
      />
    </ErrorBoundary>
  );
}
