import React, { useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import ChatFilterBar from './Bar';
import { isTopicListed } from '../../../../LeftMenu/helpers/topicNavigation';
import TopicSelectorModal from '../../../../Modals/TopicSelectorModal';
import { useAppContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';
import { useNavigate, useParams } from 'react-router-dom';

export default function ChatFilter({
  canChangeTopic,
  channelId,
  channelName,
  creatorId,
  canChangeSubject,
  isTwoPeopleChat,
  isAIChannel,
  isSearchActive,
  isTeamChat,
  featuredTopicId,
  onSaveScrollPositionForAll,
  onSearch,
  onSetBuyTopicModalShown,
  onSetIsSearchActive,
  pathId,
  pinnedTopicIds,
  themeColor,
  searchText,
  selectedTab,
  style,
  onSetTopicSelectorModalShown,
  topicSelectorModalShown,
  topicHistory,
  currentTopicIndex,
  topicObj,
  topicId
}: {
  canChangeTopic: boolean;
  channelId: number;
  channelName: string;
  creatorId: number;
  canChangeSubject: string;
  isTwoPeopleChat: boolean;
  isAIChannel: boolean;
  isSearchActive: boolean;
  isTeamChat: boolean;
  featuredTopicId: number;
  onSaveScrollPositionForAll?: () => void;
  onSearch: (text: string) => void;
  onSetTopicSelectorModalShown: (shown: boolean) => void;
  onSetBuyTopicModalShown: (shown: boolean) => void;
  onSetIsSearchActive: (info: {
    channelId: number;
    isToggle?: boolean;
    isActive?: boolean;
  }) => void;
  pathId: string;
  pinnedTopicIds: number[];
  themeColor: string;
  searchText: string;
  selectedTab: string;
  style?: React.CSSProperties;
  topicSelectorModalShown: boolean;
  topicHistory: number[];
  currentTopicIndex: number;
  topicId: number;
  topicObj: Record<string, any>;
}) {
  const navigate = useNavigate();
  const { subchannelPath } = useParams();
  const userId = useKeyContext((v) => v.myState.userId);
  const updateLastTopicId = useAppContext(
    (v) => v.requestHelpers.updateLastTopicId
  );
  const currentTopicTitle = useMemo(() => {
    if (topicObj?.[topicId]) {
      return topicObj[topicId]?.content || '';
    }
    return '';
  }, [topicId, topicObj]);
  const openTopicId = selectedTab === 'topic' ? topicId : 0;
  const unlistedTopicIds = useMemo(
    () =>
      Object.values(topicObj || {})
        .filter((topic) => !isTopicListed({ openTopicId, topic }))
        .map((topic) => Number(topic.id)),
    [openTopicId, topicObj]
  );
  const currentTopic = useMemo(() => {
    return topicObj?.[topicId] || {};
  }, [topicId, topicObj]);

  return (
    <ErrorBoundary componentPath="Chat/Body/MessageContainer/ChannelHeader/ChatFilter">
      <div
        style={style}
        className={css`
          display: flex;
          justify-content: flex-end;
        `}
      >
        <ChatFilterBar
          isOwner={Number(creatorId) === Number(userId)}
          isSearchActive={isSearchActive}
          themeColor={themeColor}
          channelId={channelId}
          canChangeTopic={canChangeTopic}
          channelName={channelName}
          isTeamChat={isTeamChat}
          onSaveScrollPositionForAll={onSaveScrollPositionForAll}
          onShowTopicSelectorModal={() => onSetTopicSelectorModalShown(true)}
          searchText={searchText}
          selectedTab={selectedTab}
          onSearch={onSearch}
          onSetBuyTopicModalShown={onSetBuyTopicModalShown}
          topic={currentTopicTitle}
          topicHistory={topicHistory}
          currentTopicIndex={currentTopicIndex}
          topicId={topicId}
          onSetIsSearchActive={onSetIsSearchActive}
          pathId={pathId}
        />
      </div>
      {topicSelectorModalShown && !isTeamChat && (
        <TopicSelectorModal
          channelId={channelId}
          channelName={channelName}
          creatorId={creatorId}
          isTwoPeopleChat={isTwoPeopleChat}
          isAIChannel={isAIChannel}
          displayedThemeColor={themeColor}
          canChangeSubject={canChangeSubject}
          featuredTopic={
            unlistedTopicIds.includes(Number(featuredTopicId))
              ? undefined
              : topicObj?.[featuredTopicId]
          }
          unlistedTopicIds={unlistedTopicIds}
          currentTopic={currentTopic}
          onSelectTopic={handleSelectTopic}
          onHide={() => onSetTopicSelectorModalShown(false)}
          pathId={pathId}
          pinnedTopicIds={pinnedTopicIds}
        />
      )}
    </ErrorBoundary>
  );

  function handleSelectTopic(topicId: number) {
    if (selectedTab !== 'topic') {
      onSaveScrollPositionForAll?.();
    }
    updateLastTopicId({
      channelId,
      topicId
    });
    navigate(
      `/chat/${pathId}${
        subchannelPath ? `/${subchannelPath}` : ''
      }/topic/${topicId}`
    );
    onSetTopicSelectorModalShown(false);
  }
}
