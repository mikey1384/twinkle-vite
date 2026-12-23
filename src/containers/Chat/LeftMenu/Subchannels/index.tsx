import React, { memo, useMemo, useState } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import Subchannel from './Subchannel';
import { Link } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { resolveColorValue } from '~/theme/resolveColor';
import { chatSubnavRowClass } from '../../containers';
import { contextGroupClass, contextRowClass } from '../styles';
import {
  getMainSubchannelLabel,
  isTeamChatSubchannelChannel,
  partitionSubchannelsForDisplay,
  shouldReportSingleSubchannelError
} from './subchannelDisplayHelpers';

const archivedToggleBtnClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  width: calc(100% - 1.2rem);
  margin: 0.45rem 0.6rem 0.2rem;
  padding: 0.45rem 0.65rem;
  border: 1px solid ${Color.borderGray()};
  border-radius: 8px;
  background: ${Color.wellGray(0.45)};
  color: ${Color.darkerGray()};
  font-size: 1.15rem;
  font-weight: 700;
  cursor: pointer;
  text-align: left;
  &:disabled {
    cursor: default;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not(:disabled) {
      background: ${Color.highlightGray()};
    }
  }
  @media (max-width: ${mobileMaxWidth}), (pointer: coarse) {
    min-height: 44px;
    padding: 0.65rem 0.75rem;
  }
`;

function SubChannels({
  currentChannel,
  currentPathId,
  displayedThemeColor,
  isTopicOpen,
  selectedChannelId,
  subchannelIds,
  subchannelObj,
  subchannelPath
}: {
  currentChannel: any;
  currentPathId: string | number;
  displayedThemeColor: string;
  isTopicOpen: boolean;
  selectedChannelId: number;
  subchannelIds: number[];
  subchannelObj: any;
  subchannelPath?: string;
}) {
  const viewerUserId = useKeyContext((v) => v.myState.userId);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const chatUnreadRole = useRoleColor('chatUnread', {
    fallback: 'logoBlue'
  });
  const reportError = useAppContext((v) => v.requestHelpers.reportError);
  const updateLastTopicId = useAppContext(
    (v) => v.requestHelpers.updateLastTopicId
  );
  const onUpdateLastSubchannelPath = useChatContext(
    (v) => v.actions.onUpdateLastSubchannelPath
  );
  const subchannels = useMemo(() => {
    const result = [];
    for (const subchannelId of subchannelIds) {
      const subchannel = subchannelObj[subchannelId];
      if (subchannel) {
        result.push(subchannel);
      }
    }
    const isTeamChat = isTeamChatSubchannelChannel({
      selectedChannelId,
      currentChannel,
      subchannels: result
    });
    if (
      shouldReportSingleSubchannelError({
        selectedChannelId,
        subchannelCount: result.length,
        isTeamChat
      })
    ) {
      reportError({
        componentPath: 'LeftMenu/Subchannels',
        message: `Only one subchannel in channel ${selectedChannelId}.\n\nSubchannelIds: ${JSON.stringify(
          subchannelIds
        )}\n\nSubchannelObj Keys: ${JSON.stringify(Object.keys(subchannelObj))}`
      });
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId, subchannelIds, subchannelObj, currentChannel?.projectChannel]);

  const isTeamChat = useMemo(
    () =>
      isTeamChatSubchannelChannel({
        selectedChannelId,
        currentChannel,
        subchannels
      }),
    [selectedChannelId, currentChannel, subchannels]
  );

  const mainLabel = useMemo(
    () =>
      getMainSubchannelLabel({
        selectedChannelId,
        isTeamChat
      }),
    [selectedChannelId, isTeamChat]
  );

  const { activeSubchannels, archivedBranchSubchannels } = useMemo(
    () => partitionSubchannelsForDisplay(subchannels),
    [subchannels]
  );

  const hasSelectedArchived = useMemo(
    () =>
      Boolean(
        subchannelPath &&
          archivedBranchSubchannels.some((s) => s.path === subchannelPath)
      ),
    [archivedBranchSubchannels, subchannelPath]
  );
  const showArchivedList = archivedOpen || hasSelectedArchived;

  const currentChannelNumUnreads = useMemo(() => {
    return currentChannel?.numUnreads || 0;
  }, [currentChannel?.numUnreads]);
  const isMainOpen = !subchannelPath && !isTopicOpen;
  const badgeShown = useMemo(() => {
    return currentChannelNumUnreads > 0 && !!subchannelPath;
  }, [currentChannelNumUnreads, subchannelPath]);
  const chatUnreadColor = useMemo(
    () => chatUnreadRole.getColor() || Color.logoBlue(),
    [chatUnreadRole]
  );
  const borderColor = useMemo(
    () =>
      resolveColorValue(displayedThemeColor, 0.5) ??
      resolveColorValue('logoBlue', 0.5) ??
      Color.logoBlue(0.5),
    [displayedThemeColor]
  );

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu/Subchannels">
      <div
        aria-label={isTeamChat ? 'Team Chat Rooms' : 'Subchannels'}
        tabIndex={0}
        className={cx(css`
          margin-top: 1rem;
          border: 1px solid var(--chat-panel-border, ${borderColor});
          border-radius: 10px;
          padding: 0.5rem 0;
          margin-inline: 1rem;
          display: flex;
          flex-direction: column;
          flex: 0 1 auto;
          min-height: min(8rem, 35%);
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior-y: contain;
          scrollbar-width: thin;
          &:not(:last-child) {
            max-height: 45%;
          }
          a {
            flex-shrink: 0;
            @media (hover: hover) and (pointer: fine) {
              &:hover {
                text-decoration: none;
              }
            }
          }
        `, contextGroupClass)}
      >
        <Link
          title={mainLabel}
          className={cx(chatSubnavRowClass, contextRowClass, isMainOpen && 'active')}
          aria-current={isMainOpen ? 'page' : undefined}
          onClick={() => {
            onUpdateLastSubchannelPath({
              channelId: selectedChannelId,
              path: ''
            });
            if (isTopicOpen) {
              updateLastTopicId({
                channelId: selectedChannelId,
                topicId: 0
              }).catch(() => {});
            }
          }}
          to={`/chat/${currentPathId}`}
        >
            <Icon icon="home" />
              <span className="chat-context-label">
                {mainLabel}
              </span>
              {badgeShown && (
                <div
                  role="img"
                  aria-label="Unread messages"
                  style={{
                    background: chatUnreadColor,
                    display: 'flex',
                    color: '#fff',
                    fontWeight: 'bold',
                    minWidth: '1.1rem',
                    flexShrink: 0,
                    height: '1.1rem',
                    borderRadius: '50%',
                    lineHeight: 1,
                    justifyContent: 'center',
                    alignItems: 'center'
                  }}
                />
              )}
        </Link>
        {activeSubchannels.map((subchannel) => {
          return (
            <Subchannel
              key={subchannel.id}
              chatUnreadColor={chatUnreadColor}
              currentPathId={currentPathId}
              selectedChannelId={selectedChannelId}
              subchannel={subchannel}
              subchannelPath={subchannelPath}
              viewerUserId={viewerUserId}
              onUpdateLastSubchannelPath={onUpdateLastSubchannelPath}
            />
          );
        })}
        {archivedBranchSubchannels.length > 0 && (
          <>
            <button
              type="button"
              className={archivedToggleBtnClass}
              aria-expanded={showArchivedList}
              disabled={hasSelectedArchived}
              title={
                hasSelectedArchived
                  ? 'Switch to an active room to collapse archived branches'
                  : undefined
              }
              onClick={() => {
                if (!hasSelectedArchived) {
                  setArchivedOpen((prev) => !prev);
                }
              }}
            >
              <span>Archived ({archivedBranchSubchannels.length})</span>
              {!hasSelectedArchived ? (
                <Icon icon={showArchivedList ? 'chevron-up' : 'chevron-down'} />
              ) : null}
            </button>
            {showArchivedList &&
              archivedBranchSubchannels.map((subchannel) => (
                <Subchannel
                  key={subchannel.id}
                  chatUnreadColor={chatUnreadColor}
                  currentPathId={currentPathId}
                  selectedChannelId={selectedChannelId}
                  subchannel={subchannel}
                  subchannelPath={subchannelPath}
                  viewerUserId={viewerUserId}
                  onUpdateLastSubchannelPath={onUpdateLastSubchannelPath}
                />
              ))}
          </>
        )}
      </div>
    </ErrorBoundary>
  );
}

export default memo(SubChannels);
