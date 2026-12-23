import { defaultChatSubject } from '../../../../constants/chatTopics';

interface TopicNavigationOptions {
  isTeamChat?: boolean;
  openTopicId?: number | null;
  featuredTopicId?: number | null;
  lastTopicId?: number;
  pinnedTopicIds?: number[] | null;
  topicObj?: Record<string, any> | null;
}

// A Lumine app's team chat. These have no topics.
export function isLumineTeamChat(channel: any) {
  return !!channel?.projectChannel;
}

export function getOpenTopicId(channel: any): number {
  return channel?.selectedTab === 'topic'
    ? Number(channel.selectedTopicId || channel.featuredTopicId || 0)
    : 0;
}

// The blank "Welcome!" topic stays out of every list until someone posts in
// it. `hasMessages` comes from the server for that topic only; while it is
// missing the topic shows, except in a team chat.
export function isTopicListed({
  isTeamChat,
  openTopicId,
  topic
}: {
  isTeamChat?: boolean;
  openTopicId?: number | null;
  topic: any;
}) {
  if (topic?.content !== defaultChatSubject) return true;
  if (openTopicId && Number(topic.subjectId || topic.id) === openTopicId) {
    return true;
  }
  if (topic.hasMessages || topic.messageIds?.length) return true;
  return !isTeamChat && topic.hasMessages !== false;
}

// The topic named in the bar above the chat: the open one, else the last one
// opened, else the featured one.
export function getHeaderTopicId(channel: any): number {
  const listing = {
    isTeamChat: isLumineTeamChat(channel),
    openTopicId: getOpenTopicId(channel)
  };
  const topicId = [
    channel?.selectedTopicId,
    channel?.lastTopicId,
    channel?.featuredTopicId
  ].find(
    (id) => id && isTopicListed({ ...listing, topic: channel.topicObj?.[id] })
  );
  return topicId || 0;
}

export function getTopicNavigation({
  featuredTopicId,
  isTeamChat,
  lastTopicId,
  openTopicId,
  pinnedTopicIds,
  topicObj
}: TopicNavigationOptions) {
  const allTopics = Object.entries(topicObj || {});
  const topics: Record<string, any> = Object.fromEntries(
    allTopics.filter(([, topic]) =>
      isTopicListed({ isTeamChat, openTopicId, topic })
    )
  );
  const pinnedIds = pinnedTopicIds || [];
  // posting outside a topic can leave an entry without a title
  const topicKeys = Object.keys(topics).filter(
    (key) => key !== 'null' && topics[key]?.content
  );
  const latestTopic = topicKeys.length
    ? topics[topicKeys[topicKeys.length - 1]]
    : null;
  const featuredTopic = featuredTopicId
    ? topics[featuredTopicId] || null
    : latestTopic?.content
      ? latestTopic
      : null;
  const appliedFeaturedTopicId = featuredTopic?.subjectId || featuredTopic?.id;
  const pinnedTopics = pinnedIds
    .map((topicId) => topics[topicId])
    .filter(
      (topic) =>
        !!topic && (topic.subjectId || topic.id) !== appliedFeaturedTopicId
    );
  const openedTopic =
    lastTopicId &&
    lastTopicId !== appliedFeaturedTopicId &&
    !pinnedIds.includes(lastTopicId)
      ? topics[lastTopicId] || null
      : null;
  // When the featured topic is an unused Welcome!, the newest topic stands in,
  // so the menu never hides topics people do use.
  const lastTopic =
    openedTopic ||
    (!featuredTopic && !pinnedTopics.length && latestTopic) ||
    null;
  const shownLastTopicId = lastTopic?.subjectId || lastTopic?.id;
  const additionalTopics = Object.values(topics).filter((topic) => {
    const topicId = topic?.subjectId || topic?.id;
    return (
      !!topic?.content &&
      !!topicId &&
      !pinnedIds.includes(topicId) &&
      topicId !== appliedFeaturedTopicId &&
      topicId !== shownLastTopicId
    );
  });

  return {
    featuredTopic,
    appliedFeaturedTopicId,
    pinnedTopics,
    lastTopic,
    additionalTopics,
    hasUnlistedTopic: Object.keys(topics).length < allTopics.length,
    isVisible: !!featuredTopic || pinnedTopics.length > 0 || !!lastTopic
  };
}

export type TopicNavigation = ReturnType<typeof getTopicNavigation>;
