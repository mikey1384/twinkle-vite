import React, { useMemo, useRef, useTransition } from 'react';
import BackForwardButtons from './BackForwardButtons';
import { css } from '@emotion/css';
import {
  innerBorderRadius,
  borderRadius,
  mobileMaxWidth
} from '~/constants/css';
import { useAppContext, useChatContext } from '~/contexts';
import Icon from '~/components/Icon';
import SearchInput from './SearchInput';
import { useOutsideClick } from '~/helpers/hooks';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import { isMobile } from '~/helpers';
import ScopedTheme from '~/theme/ScopedTheme';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { useNavigate, useParams } from 'react-router-dom';

const deviceIsMobile = isMobile(navigator);

export default function ChatFilterBar({
  canChangeTopic,
  channelId,
  channelName,
  isOwner,
  isSearchActive,
  isTeamChat,
  onSaveScrollPositionForAll,
  onSearch,
  onShowTopicSelectorModal,
  onSetBuyTopicModalShown,
  onSetIsSearchActive,
  searchText,
  selectedTab = 'all',
  themeColor = 'logoBlue',
  topicHistory,
  currentTopicIndex,
  topic,
  topicId,
  pathId
}: {
  canChangeTopic: boolean;
  channelId: number;
  channelName: string;
  isOwner: boolean;
  isSearchActive: boolean;
  isTeamChat: boolean;
  onSaveScrollPositionForAll?: () => void;
  onSearch: (text: string) => void;
  onShowTopicSelectorModal: () => void;
  onSetBuyTopicModalShown: (shown: boolean) => void;
  onSetIsSearchActive: (info: {
    channelId: number;
    isToggle?: boolean;
    isActive?: boolean;
  }) => void;
  searchText: string;
  selectedTab: string;
  themeColor: string;
  topicHistory: number[];
  currentTopicIndex: number;
  topic: string;
  topicId: number;
  pathId: string;
}) {
  const navigate = useNavigate();
  const { subchannelPath } = useParams();
  const searchInputRef = useRef(null);
  const searchButtonRef = useRef(null);
  const topicButtonRef = useRef(null);
  const normalizedTheme = useMemo(() => themeColor || 'logoBlue', [themeColor]);
  const { color: chatTopicColor, themeName } = useRoleColor('chatTopic', {
    themeName: normalizedTheme,
    fallback: normalizedTheme
  });
  const { color: chatTopicTextColor } = useRoleColor('chatTopicText', {
    themeName,
    fallback: 'white'
  });
  const chatTopicColorVar = useMemo(
    () => `var(--role-chatTopic-color, ${chatTopicColor})`,
    [chatTopicColor]
  );
  const chatTopicTextColorVar = useMemo(
    () => `var(--role-chatTopicText-color, ${chatTopicTextColor})`,
    [chatTopicTextColor]
  );
  const updateLastTopicId = useAppContext(
    (v) => v.requestHelpers.updateLastTopicId
  );
  const onSetChannelState = useChatContext((v) => v.actions.onSetChannelState);
  const [, startTransition] = useTransition();

  useOutsideClick(
    [searchInputRef, searchButtonRef, topicButtonRef],
    () => {
      if (!stringIsEmpty(searchText)) {
        return;
      }
      onSetIsSearchActive({
        channelId,
        isActive: false
      });
    },
    { enabled: isSearchActive, closeOnScroll: deviceIsMobile }
  );

  return (
    <ScopedTheme
      theme={themeName}
      roles={['chatTopic', 'chatTopicText']}
      style={{ minWidth: 0, maxWidth: '100%' }}
    >
      <div
        className={css`
          display: flex;
          flex-direction: column;
          min-height: 4rem;
          min-width: 0;
        `}
      >
        <div
          className={css`
            display: flex;
            gap: 1.5rem;
            width: 100%;
            min-width: 0;
            height: 4rem;
            flex: 0 0 auto;
            align-items: center;
            font-size: 1.5rem;
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.2rem;
              gap: 0.8rem;
            }
          `}
        >
          {/* A Lumine team chat has no topics: only its name, until the
              project header takes over. */}
          {isTeamChat ? (
            <strong
              className={css`
                flex: 1 1 auto;
                min-width: 0;
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
              `}
            >
              {channelName}
            </strong>
          ) : (
            <>
              <div
                className={css`
                  height: 100%;
                  flex: 0 0 auto;
                  padding: 0 1.2rem;
                  border-radius: ${borderRadius};
                  display: flex;
                  align-items: center;
                  background: #fff;
                  cursor: pointer;
                  touch-action: manipulation;
                  border: 1px solid var(--ui-border);
                  box-shadow: 0 12px 20px -16px rgba(15, 23, 42, 0.16);
                  transition:
                    background 0.18s ease,
                    color 0.18s ease,
                    border-color 0.18s ease,
                    box-shadow 0.18s ease,
                    transform 0.06s ease;
                  ${
                    selectedTab === 'all'
                      ? `background-color: ${chatTopicColorVar};`
                      : ''
                  };
                  ${
                    selectedTab === 'all' ? `color: ${chatTopicTextColorVar};` : ''
                  };
                  &:hover {
                    color: ${chatTopicTextColorVar};
                    background-color: ${chatTopicColorVar};
                    box-shadow: 0 16px 26px -18px rgba(15, 23, 42, 0.22);
                    transform: translateY(-1px);
                  }
                  @media (max-width: ${mobileMaxWidth}) {
                    padding: 0;
                    border-radius: ${innerBorderRadius};
                  }
                `}
                onClick={() => handleTabClick('all')}
              >
                <span
                  className={css`
                    padding: 1rem;
                    font-weight: bold;
                  `}
                >
                  All
                </span>
              </div>
              <div
                className={css`
                  height: 100%;
                  flex: 1 1 auto;
                  min-width: 0;
                  border-radius: ${borderRadius};
                  display: flex;
                  align-items: center;
                  background: #fff;
                  border: 1px solid var(--ui-border);
                  box-shadow: 0 12px 20px -16px rgba(15, 23, 42, 0.16);
                  transition:
                    box-shadow 0.18s ease,
                    transform 0.06s ease;
                  @media (max-width: ${mobileMaxWidth}) {
                    border-radius: ${innerBorderRadius};
                  }
                `}
              >
                <div
                  className={css`
                    display: none;
                    flex: 0 0 auto;
                    @media (min-width: ${mobileMaxWidth}) {
                      display: flex;
                    }
                  `}
                >
                  <BackForwardButtons
                    channelId={channelId}
                    topicHistory={topicHistory}
                    currentTopicIndex={currentTopicIndex}
                    pathId={pathId}
                  />
                </div>
                {topic && (
                  <div
                    ref={topicButtonRef}
                    title={topic}
                    onClick={() => {
                      handleTabClick('topic');
                    }}
                    className={css`
                      cursor: pointer;
                      touch-action: manipulation;
                      background: #fff;
                      height: 100%;
                      min-width: 0;
                      flex: 1 1 auto;
                      display: flex;
                      align-items: center;
                      ${
                        selectedTab === 'topic'
                          ? `background-color: ${chatTopicColorVar};`
                          : ''
                      }
                      ${
                        selectedTab === 'topic'
                          ? `color: ${chatTopicTextColorVar};`
                          : ''
                      }
                  &:hover {
                        color: ${chatTopicTextColorVar};
                        background-color: ${chatTopicColorVar};
                      }
                      max-width: 20vw;
                      @media (max-width: ${mobileMaxWidth}) {
                        border-top-left-radius: ${innerBorderRadius};
                        border-bottom-left-radius: ${innerBorderRadius};
                      }
                    `}
                  >
                    <span
                      className={`unselectable ${css`
                        padding: 0.5rem 1.5rem;
                        min-width: 0;
                        font-weight: bold;
                        white-space: nowrap;
                        overflow: hidden;
                        text-overflow: ellipsis;
                      `}`}
                    >
                      {topic}
                    </span>
                  </div>
                )}
                {canChangeTopic ? (
                  <div
                    className={css`
                      cursor: pointer;
                      touch-action: manipulation;
                      display: flex;
                      justify-content: center;
                      align-items: center;
                      height: 100%;
                      flex: 0 0 auto;
                      padding: 0 1.2rem;
                      &:hover {
                        color: #007bff;
                      }
                    `}
                    onClick={onShowTopicSelectorModal}
                  >
                    <Icon icon="caret-down" />
                    {!topic ? (
                      <span
                        className={css`
                          font-weight: bold;
                          margin-left: 1rem;
                        `}
                      >
                        Topics
                      </span>
                    ) : (
                      ''
                    )}
                  </div>
                ) : isOwner ? (
                  <div
                    className={css`
                      cursor: pointer;
                      touch-action: manipulation;
                      display: flex;
                      font-weight: bold;
                      justify-content: center;
                      align-items: center;
                      height: 100%;
                      min-width: 0;
                      padding: 0 1.2rem;
                      &:hover {
                        color: #007bff;
                      }
                    `}
                    onClick={() => onSetBuyTopicModalShown(true)}
                  >
                    <Icon icon="caret-down" />
                    <span
                      className={css`
                        font-weight: bold;
                        margin-left: 1rem;
                        overflow: hidden;
                        white-space: nowrap;
                        text-overflow: ellipsis;
                      `}
                    >
                      Enable Topics
                    </span>
                  </div>
                ) : (
                  <div
                    title="Topics Not Enabled"
                    className={css`
                      cursor: not-allowed;
                      display: flex;
                      font-weight: bold;
                      justify-content: center;
                      align-items: center;
                      color: #ccc;
                      height: 100%;
                      min-width: 0;
                      padding: 0 1.2rem;
                    `}
                  >
                    <span
                      className={css`
                        overflow: hidden;
                        white-space: nowrap;
                        text-overflow: ellipsis;
                      `}
                    >
                      Topics Not Enabled
                    </span>
                  </div>
                )}
              </div>
            </>
          )}
          <div
            ref={searchButtonRef}
            className={css`
              height: 100%;
              flex: 0 0 auto;
              padding: 0 1.2rem;
              border-radius: ${borderRadius};
              display: flex;
              align-items: center;
              background: #fff;
              cursor: pointer;
              touch-action: manipulation;
              border: 1px solid var(--ui-border);
              box-shadow: 0 12px 20px -16px rgba(15, 23, 42, 0.16);
              transition:
                background 0.18s ease,
                color 0.18s ease,
                border-color 0.18s ease,
                box-shadow 0.18s ease,
                transform 0.06s ease;
              ${isSearchActive ? `background-color: var(--chat-bg);` : ''};
              ${isSearchActive ? `color: var(--chat-text);` : ''};
              @media (max-width: ${mobileMaxWidth}) {
                border-radius: ${innerBorderRadius};
              }
            `}
            onClick={() =>
              onSetIsSearchActive({
                channelId,
                isToggle: true
              })
            }
          >
            <Icon icon="search" />
          </div>
        </div>
        {isSearchActive && (
          <div ref={searchInputRef}>
            <SearchInput searchText={searchText} onChange={onSearch} />
          </div>
        )}
      </div>
    </ScopedTheme>
  );

  function handleTabClick(tabName: string) {
    if (selectedTab === 'topic' && tabName === 'topic' && !isSearchActive) {
      return onShowTopicSelectorModal();
    }
    if (tabName === 'topic') {
      if (selectedTab !== 'topic') {
        onSaveScrollPositionForAll?.();
      }
      // Fire-and-forget: don't block UI on this API call
      updateLastTopicId({
        channelId,
        topicId
      }).catch(() => {});
      navigate(
        `/chat/${pathId}${
          subchannelPath ? `/${subchannelPath}` : ''
        }/topic/${topicId}`
      );
      return;
    }
    startTransition(() => {
      onSetChannelState({
        channelId,
        newState: {
          selectedTab: tabName,
          isSearchActive: false
        }
      });
    });
    if (tabName === 'all') {
      navigate(`/chat/${pathId}${subchannelPath ? `/${subchannelPath}` : ''}`);
    }
  }
}
