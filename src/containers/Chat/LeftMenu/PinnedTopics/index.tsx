import React, { memo, useContext, useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import TopicItem from './TopicItem';
import Icon from '~/components/Icon';
import LocalContext from '../../Context';
import { useAppContext, useChatContext } from '~/contexts';
import { prefetchTopicMessages } from '../../topicPrefetch';
import { css, cx } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { resolveColorValue } from '~/theme/resolveColor';
import { useNavigate, useParams } from 'react-router-dom';
import type { TopicNavigation } from '../helpers/topicNavigation';
import { contextGroupClass } from '../styles';

const buttonStyle = css`
  flex-shrink: 0;
  min-height: 36px;
  margin: 1rem 1rem 0.5rem 1rem;
  padding: 0.7rem 1.4rem;
  font-size: 1.4rem;
  color: ${Color.darkerGray()};
  background: #f1f5f9;
  font-family: var(--tw-font-ui);
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
  transition:
    background-color 140ms ease,
    border-color 140ms ease,
    transform 100ms ease,
    box-shadow 140ms ease;
  &:focus {
    outline: none;
  }
  &:focus-visible {
    outline: 2px solid #94a3b8;
    outline-offset: 2px;
  }
  @container chat-context (max-width: 180px) {
    margin: 0.6rem 0.4rem;
    padding: 0.7rem 0.3rem;
    font-size: max(13px, 1.3rem);
  }
@media (width > 1512px) { @container chat-context (max-width: 18rem) {
    margin: 0.6rem 0.4rem;
    padding: 0.7rem 0.3rem;
    font-size: max(13px, 1.3rem);
  } }
  @media (pointer: coarse) {
    min-height: 44px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.highlightGray()};
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    min-height: 36px;
    margin: 0.3rem 0.4rem;
    padding: 0.5rem 0.4rem;
    font-size: max(12px, 1.2rem);
  }
`;

function PinnedTopics({
  channelId,
  navigation,
  channelName,
  displayedThemeColor,
  isAIChat,
  canAddTopic,
  canShowMore,
  isHomeShown,
  isTeamChat,
  selectedTab,
  selectedTopicId,
  onSetTopicSelectorModalShown,
  pathId
}: {
  selectedTab: string;
  channelId: number;
  navigation: TopicNavigation;
  channelName: string;
  displayedThemeColor: string;
  isAIChat: boolean;
  canAddTopic: boolean;
  canShowMore: boolean;
  isHomeShown: boolean;
  isTeamChat: boolean;
  selectedTopicId: number;
  onSetTopicSelectorModalShown: (v: boolean) => void;
  pathId: string;
}) {
  const navigate = useNavigate();
  const { subchannelPath } = useParams();
  const {
    actions: { onSaveScrollPositionForAll }
  } = useContext(LocalContext);
  const loadTopicMessages = useAppContext(
    (v) => v.requestHelpers.loadTopicMessages
  );
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const updateLastTopicId = useAppContext(
    (v) => v.requestHelpers.updateLastTopicId
  );

  const {
    featuredTopic,
    appliedFeaturedTopicId,
    pinnedTopics,
    lastTopic,
    additionalTopics,
    isVisible: hasTopics
  } = navigation;
  const borderColor = useMemo(
    () =>
      resolveColorValue(displayedThemeColor, 0.5) ??
      resolveColorValue('logoBlue', 0.5) ??
      Color.logoBlue(0.5),
    [displayedThemeColor]
  );
  const aiButtonClass = useMemo(() => {
    if (!isAIChat) return '';
    const themedBackground =
      resolveColorValue(displayedThemeColor) ?? Color.logoBlue();
    const themedHover =
      resolveColorValue(displayedThemeColor, 0.8) ?? Color.logoBlue(0.8);
    const themedBorder =
      resolveColorValue(displayedThemeColor, 0.7) ?? Color.logoBlue(0.7);
    return css`
      background: var(--tw-accent, ${themedBackground});
      border: 1px solid var(--tw-accent-lip, ${themedBorder});
      border-bottom: 3px solid var(--tw-accent-lip, ${themedBorder});
      border-radius: 10px;
      color: var(--tw-accent-fg, ${Color.white()});
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.85rem;
      box-shadow: 0 2px 5px rgba(15, 23, 42, 0.12);
      @media (hover: hover) and (pointer: fine) {
        &:hover {
          background: var(--tw-accent-hover, ${themedHover});
          box-shadow: 0 3px 8px rgba(15, 23, 42, 0.16);
        }
      }
      &:active {
        transform: translateY(1px);
        border-bottom-width: 1px;
      }
      @media (max-width: ${mobileMaxWidth}) {
        gap: 0.5rem;
      }
    `;
  }, [displayedThemeColor, isAIChat]);
  const aiIconClassName = useMemo(
    () =>
      isAIChat
        ? css`
            color: ${Color.white()};
            filter: drop-shadow(0 0 0.15rem rgba(0, 0, 0, 0.3));
          `
        : '',
    [isAIChat]
  );

  if (!hasTopics && !canAddTopic) return null;

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu/PinnedTopics">
      <div
        className={cx(
          css`
            margin-top: 1rem;
            width: CALC(100% - 2rem);
            /* With no topics the add button stands alone, without the box. */
            border: ${hasTopics
              ? `1px solid var(--chat-panel-border, ${borderColor})`
              : 0};
            border-radius: 10px;
            display: flex;
            flex-direction: column;
            /* Only as tall as its topics, so the add/manage button sits right
               under the last one; with many topics the list scrolls and the
               button stays in view. */
            flex: 0 1 auto;
            min-height: 0;
            padding: 0.5rem 0;
            margin-inline: 1rem;
            margin-bottom: 0;
          `,
          contextGroupClass
        )}
      >
        {hasTopics && (
          <div
            aria-label="Pinned topics"
            tabIndex={0}
            className={css`
              width: 100%;
              flex: 0 1 auto;
              min-height: 0;
              overflow-y: auto;
              overflow-x: hidden;
              overscroll-behavior-y: contain;
              scrollbar-width: thin;
              transition: height 0.3s ease-in-out;
              @media (max-width: 1023px) {
                flex: 0 0 auto;
                overflow: visible;
              }
              a {
                &:hover {
                  text-decoration: none;
                }
              }
            `}
          >
            {isHomeShown && (
              <TopicItem
                icon="home"
                onClick={handleMainNavClick}
                isSelected={selectedTab !== 'topic'}
              >
                {channelName}
              </TopicItem>
            )}
            {featuredTopic && (
              <TopicItem
                icon="star"
                onClick={() => handleTopicNavClick(appliedFeaturedTopicId)}
                onIntent={() => handleTopicIntent(appliedFeaturedTopicId)}
                isSelected={
                  selectedTab === 'topic' &&
                  selectedTopicId === appliedFeaturedTopicId
                }
              >
                {featuredTopic.content}
              </TopicItem>
            )}
            {pinnedTopics.map((topic) => (
              <TopicItem
                key={topic.subjectId || topic.id}
                icon="thumb-tack"
                isSelected={
                  selectedTab === 'topic' &&
                  selectedTopicId === (topic.subjectId || topic.id)
                }
                onClick={() => handleTopicNavClick(topic.subjectId || topic.id)}
                onIntent={() => handleTopicIntent(topic.subjectId || topic.id)}
              >
                {topic.content}
              </TopicItem>
            ))}
            {lastTopic && (
              <TopicItem
                icon="left-to-line"
                onClick={() =>
                  handleTopicNavClick(lastTopic.subjectId || lastTopic.id)
                }
                onIntent={() =>
                  handleTopicIntent(lastTopic.subjectId || lastTopic.id)
                }
                isSelected={
                  selectedTab === 'topic' &&
                  selectedTopicId === (lastTopic.subjectId || lastTopic.id)
                }
              >
                {lastTopic.content}
              </TopicItem>
            )}
            {/* a team chat has no topic window: every used topic is a row */}
            {isTeamChat &&
              additionalTopics.map((topic) => (
                <TopicItem
                  key={topic.subjectId || topic.id}
                  icon="comments"
                  isSelected={
                    selectedTab === 'topic' &&
                    selectedTopicId === (topic.subjectId || topic.id)
                  }
                  onClick={() =>
                    handleTopicNavClick(topic.subjectId || topic.id)
                  }
                  onIntent={() =>
                    handleTopicIntent(topic.subjectId || topic.id)
                  }
                >
                  {topic.content}
                </TopicItem>
              ))}
          </div>
        )}
        {additionalTopics.length > 0 && canShowMore && (
          <button
            type="button"
            className={buttonStyle}
            onClick={() => onSetTopicSelectorModalShown(true)}
          >
            Show more...
          </button>
        )}
        {canAddTopic && (
          <button
            type="button"
            aria-label={isAIChat ? 'Manage AI topics' : 'Add a topic'}
            title={isAIChat ? 'Manage AI topics' : 'Add a topic'}
            className={cx(buttonStyle, aiButtonClass)}
            onClick={handleAddTopicClick}
          >
            {isAIChat ? (
              <>
                <Icon icon="robot" size="lg" className={aiIconClassName} />
                <Icon icon="plus" size="sm" className={aiIconClassName} />
                <Icon icon="gear" size="lg" className={aiIconClassName} />
              </>
            ) : (
              <>
                <Icon icon="plus" />
                {/* alone in the menu, a bare plus wouldn't say what it adds */}
                {!hasTopics && (
                  <span style={{ marginLeft: '0.6rem' }}>Add a topic</span>
                )}
              </>
            )}
          </button>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleMainNavClick() {
    updateLastTopicId({
      channelId,
      topicId: 0
    });
    navigate(`/chat/${pathId}${subchannelPath ? `/${subchannelPath}` : ''}`);
  }

  // start loading a topic not opened yet as soon as it is about to be
  function handleTopicIntent(topicId: number) {
    if (selectedTab === 'topic' && selectedTopicId === topicId) return;
    if (channelsObj?.[channelId]?.topicObj?.[topicId]?.loaded) return;
    prefetchTopicMessages(loadTopicMessages, { channelId, topicId });
  }

  function handleTopicNavClick(topicId: number) {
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
  }

  function handleAddTopicClick() {
    onSetTopicSelectorModalShown(true);
  }
}

export default memo(PinnedTopics);
