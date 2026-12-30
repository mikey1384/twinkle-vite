import React, { useContext, useCallback, useMemo, useRef } from 'react';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css, cx } from '@emotion/css';
import { addCommasToNumber, stringIsEmpty } from '~/helpers/stringHelpers';
import { useAppContext, useKeyContext, useChatContext } from '~/contexts';
import {
  VOCAB_CHAT_TYPE,
  AI_CARD_CHAT_TYPE,
  TRADE_CHAT_TYPE
} from '~/constants/defaultValues';
import ChatReactionEmoji from '~/components/ChatReactionEmoji';
import { emojiTokensToText } from '~/helpers/twinkleEmoji';
import { getChatReaction } from '~/constants/chatReactions';
import { Link, useNavigate } from 'react-router-dom';
import LocalContext from '../../Context';
import ErrorBoundary from '~/components/ErrorBoundary';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { canonicalUnreadBadgeIsShown } from '~/helpers/chatUnreadProjection';
import { socialCardPreview } from '~/helpers/socialTogetherCard';
import { chatChannelRowClass } from '../../containers';
import { PLAYER_CHAT_TOKENS } from '../../PlayerChannel/tokens';
import {
  countCanonicalPlayerRowOnline,
  formatPlayerRoomName,
  type PlayerChannelSummary
} from '~/contexts/Chat/playerRooms';
import { isPlayerWorld } from '~/contexts/Chat/worldFrame';
import Icon from '~/components/Icon';
import type { ProjectChannelSidebarSummary } from '~/components/Build/ProjectChannel/types';

const deletedLabel = 'Deleted';

const studioChannelRowClass = css`
  background-color: rgba(238, 242, 255, 0.55);
  box-shadow: inset 3px 0 0 #4f46e5;
  &[aria-current='page'] {
    background-color: #e0e7ff;
    box-shadow: inset 3px 0 0 #4f46e5;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not([aria-current='page']) {
      background-color: rgba(224, 231, 255, 0.72);
    }
  }
`;

const studioThumbClass = css`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  object-fit: cover;
  border: 1px solid rgba(79, 70, 229, 0.22);
  display: block;
`;

const studioFallbackTileClass = css`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  background-color: #4f46e5;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
`;

const studioTitleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
`;

const studioMicroPillClass = css`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background-color: #eef2ff;
  border: 1px solid #c7d2fe;
  color: #4338ca;
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.01em;
  @container chat-channels (max-width: 180px) {
    display: none;
  }
  @media (width > 1512px) {
    @container chat-channels (max-width: 18rem) {
      display: none;
    }
  }
`;

const movieChannelRowClass = css`
  background-color: rgba(255, 241, 246, 0.6);
  box-shadow: inset 3px 0 0 #c2185b;
  &[aria-current='page'] {
    background-color: #ffe0ec;
    box-shadow: inset 3px 0 0 #c2185b;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not([aria-current='page']) {
      background-color: rgba(255, 224, 236, 0.72);
    }
  }
`;

const movieFallbackTileClass = css`
  background-color: #c2185b;
`;

const movieMicroPillClass = css`
  background-color: #fff1f6;
  border-color: #f8bbd0;
  color: #a3004b;
`;

const playerChannelRowClass = css`
  background-color: ${PLAYER_CHAT_TOKENS.rowTint};
  box-shadow: inset 3px 0 0 ${PLAYER_CHAT_TOKENS.accent};
  &[aria-current='page'] {
    background-color: ${PLAYER_CHAT_TOKENS.rowSelectedTint};
    box-shadow: inset 3px 0 0 ${PLAYER_CHAT_TOKENS.accent};
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover:not([aria-current='page']) {
      background-color: ${PLAYER_CHAT_TOKENS.rowHoverTint};
    }
  }
`;

const playerThumbClass = css`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  object-fit: cover;
  border: 1px solid ${PLAYER_CHAT_TOKENS.thumbBorder};
  display: block;
`;

const playerFallbackTileClass = css`
  width: 28px;
  height: 28px;
  border-radius: 8px;
  flex-shrink: 0;
  background-color: ${PLAYER_CHAT_TOKENS.accent};
  color: ${Color.white()};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.25rem;
`;

const playerThumbWrapClass = css`
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
`;

const playerOnlineDotClass = css`
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: ${Color.emerald()};
  box-shadow: 0 0 0 2px #ffffff;
  pointer-events: none;
`;

const playerMicroPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  flex-shrink: 0;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background-color: ${PLAYER_CHAT_TOKENS.pillBg};
  border: 1px solid ${PLAYER_CHAT_TOKENS.pillBorder};
  color: ${PLAYER_CHAT_TOKENS.pillText};
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.25;
  letter-spacing: 0.01em;
  @container chat-channels (max-width: 180px) {
    display: none;
  }
  @media (width > 1512px) {
    @container chat-channels (max-width: 18rem) {
      display: none;
    }
  }
`;

function isLuminePreviewMessage(message?: {
  isLumineSender?: boolean;
  projectChannelMeta?: { kind?: string } | null;
}) {
  if (!message) return false;
  if (message.isLumineSender) return true;
  const kind = message.projectChannelMeta?.kind;
  return (
    kind === 'lumine_reply' ||
    kind === 'lumine_proposal' ||
    kind === 'cli_reply'
  );
}

export default function Channel({
  customChannelNames,
  currentPathId,
  channel: {
    id: channelId,
    channelName,
    messageIds = [],
    messagesObj = {},
    twoPeople,
    members,
    numUnreads,
    settings = {},
    partnerUsername,
    pathId,
    playerWorld,
    playerChannel = null,
    projectChannel = null,
    subchannelObj = {}
  },
  channel,
  chatType,
  isKindShown = true,
  selectedChannelId
}: {
  customChannelNames: {
    [key: number]: string;
  };
  currentPathId?: string | number;
  channel: {
    id: number;
    channelName?: string;
    messageIds?: number[];
    messagesObj?: {
      [key: number]: {
        id: number;
        [key: string]: any;
      };
    };
    twoPeople?: boolean;
    members?: { id: number; username: string }[];
    numUnreads?: number;
    settings?: Record<string, any>;
    partnerUsername?: string;
    pathId?: number;
    playerWorld?: string;
    playerChannel?: PlayerChannelSummary | null;
    projectChannel?: ProjectChannelSidebarSummary | null;
    subchannelObj?: object;
  };
  chatType?: string;
  // off under a Lumine heading, which already says what the chat is
  isKindShown?: boolean;
  selectedChannelId?: number;
}) {
  const ChannelRef = useRef(channel);
  const {
    state: { chatStatus, lastSubchannelPaths }
  } = useContext(LocalContext);
  const reportError = useAppContext((v) => v.requestHelpers.reportError);
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const chatUnreadRole = useRoleColor('chatUnread', {
    fallback: 'logoBlue'
  });
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const generalChatRole = useRoleColor('generalChat', {
    fallback: 'logoBlue'
  });
  const chatUnreadColor = useMemo(
    () => chatUnreadRole.getColor() || Color.logoBlue(),
    [chatUnreadRole]
  );
  const generalChatColor = useMemo(
    () => generalChatRole.getColor() || Color.logoBlue(),
    [generalChatRole]
  );
  const effectivePlayerWorld = playerChannel?.worldKey ?? playerWorld;
  const effectiveChannelName = useMemo(() => {
    const rawName = customChannelNames[channelId] || channelName;
    return effectivePlayerWorld
      ? formatPlayerRoomName(effectivePlayerWorld, rawName)
      : rawName;
  }, [channelName, customChannelNames, channelId, effectivePlayerWorld]);
  const pathIdMatches = useMemo(
    () => Number(pathId) === Number(currentPathId),
    [currentPathId, pathId]
  );
  const selected = useMemo(() => {
    if (
      currentPathId === VOCAB_CHAT_TYPE ||
      chatType === VOCAB_CHAT_TYPE ||
      currentPathId === AI_CARD_CHAT_TYPE ||
      chatType === AI_CARD_CHAT_TYPE ||
      currentPathId === TRADE_CHAT_TYPE ||
      chatType === TRADE_CHAT_TYPE
    ) {
      return false;
    }
    if (pathIdMatches || channelId === selectedChannelId) {
      return true;
    }
    return false;
  }, [currentPathId, chatType, pathIdMatches, channelId, selectedChannelId]);
  const lastMessage: {
    [key: string]: any;
  } = useMemo(() => {
    const lastMessageId = Number(messageIds?.[0]) || 0;
    let mostRecentMessage = messagesObj?.[lastMessageId];
    let mostRecentMessageId = mostRecentMessage ? lastMessageId : 0;
    if (Object.values(subchannelObj).length > 0) {
      for (const subchannel of Object.values(subchannelObj)) {
        const candidateId = Number(subchannel?.messageIds?.[0]) || 0;
        const candidate = subchannel?.messagesObj?.[candidateId];
        if (candidate && candidateId > mostRecentMessageId) {
          mostRecentMessageId = candidateId;
          mostRecentMessage = candidate;
        }
      }
    }
    return mostRecentMessage;
  }, [messageIds, messagesObj, subchannelObj]);

  const otherMember = useMemo(() => {
    return twoPeople
      ? members
          ?.filter(({ id: memberId }) => memberId !== userId)
          ?.map(({ username }) => username)?.[0]
      : undefined;
  }, [members, twoPeople, userId]);

  const totalNumUnreads = useMemo(() => {
    let result = Number(numUnreads || 0);
    for (const subchannel of Object.values(subchannelObj)) {
      result += Number(subchannel.numUnreads || 0);
    }
    return result;
  }, [numUnreads, subchannelObj]);

  const PreviewMessage = useMemo(() => {
    const lastMessageTimeStamp = Number((lastMessage as any)?.timeStamp) || 0;
    let loadedSettings: any = settings;
    if (typeof loadedSettings === 'string') {
      try {
        loadedSettings = JSON.parse(loadedSettings);
      } catch {
        loadedSettings = {};
      }
    }
    if (!loadedSettings || typeof loadedSettings !== 'object') {
      loadedSettings = {};
    }
    const lastReaction = loadedSettings?.lastReaction || null;
    const lastReactionTimeStamp = Number(lastReaction?.timeStamp) || 0;
    const lastReactionUserId =
      typeof lastReaction?.userId === 'number' ? lastReaction.userId : null;
    const lastReactionType = typeof lastReaction?.reaction === 'string'
      ? lastReaction.reaction : '';

    if (twoPeople && lastReactionType && lastReactionTimeStamp >= lastMessageTimeStamp) {
      const reactorName =
        typeof lastReactionUserId === 'number'
          ? lastReactionUserId === userId
            ? 'You'
            : twoPeople
            ? partnerUsername || otherMember
            : members?.find((member) => member.id === lastReactionUserId)
                ?.username
          : null;
      const reactionDefinition = getChatReaction(lastReactionType);
      return (
        <span>
          {reactorName || 'Someone'} reacted{' '}
          {reactionDefinition ? (
            <span role="img" aria-label={reactionDefinition.label}>
              <ChatReactionEmoji reaction={lastReactionType} size={18} />
            </span>
          ) : (
            lastReactionType
          )}
        </span>
      );
    }

    return renderPreviewMessage(lastMessage || {});
    function renderPreviewMessage({
      content,
      fileName,
      gameWinnerId,
      userId: senderId,
      username: senderName,
      isAbort,
      isDraw,
      omokState,
      rewardAmount,
      rootType,
      targetMessage,
      transferId,
      transactionId,
      notificationType,
      newOwner,
      isLumineSender,
      projectChannelMeta
    }: {
      content?: string;
      fileName?: string;
      gameWinnerId?: number;
      userId?: number;
      username?: string;
      isAbort?: boolean;
      isDraw?: boolean;
      omokState?: any;
      rewardAmount?: number;
      rootType?: string;
      targetMessage?: {
        username: string;
      };
      transferId?: number;
      transactionId?: number;
      notificationType?: string;
      newOwner?: {
        username: string;
      };
      isLumineSender?: boolean;
      projectChannelMeta?: { kind?: string } | null;
    }) {
      const lumineSender = isLuminePreviewMessage({
        isLumineSender,
        projectChannelMeta
      });
      const messageSender = lumineSender
        ? 'Lumine'
        : senderId
          ? senderId === userId
            ? 'You'
            : senderName
          : '';
      if (rewardAmount) {
        return (
          <span>
            {messageSender}: rewarded {targetMessage?.username}{' '}
            {addCommasToNumber(rewardAmount)} XP
          </span>
        );
      }
      if (fileName && stringIsEmpty(content)) {
        return (
          <span>
            {messageSender}: {`"${fileName}"`}
          </span>
        );
      }

      const isOmokGame = Boolean(omokState) || /omok/i.test(content || '');
      if (isAbort) {
        return (
          <span>
            {isOmokGame ? 'omok match was aborted' : 'chess match was aborted'}
          </span>
        );
      }
      if (isDraw) {
        return (
          <span>
            {isOmokGame
              ? 'omok match ended in a draw'
              : 'chess match ended in a draw'}
          </span>
        );
      }
      if (typeof gameWinnerId === 'number') {
        if (gameWinnerId === 0) {
          return (
            <span>
              {isOmokGame
                ? 'The omok match ended in a draw'
                : 'The chess match ended in a draw'}
            </span>
          );
        }
        return gameWinnerId === userId ? (
          <span>
            {isOmokGame
              ? 'You won the omok match!'
              : 'You won the chess match!'}
          </span>
        ) : (
          <span>
            {isOmokGame
              ? 'You lost the omok match'
              : 'You lost the chess match'}
          </span>
        );
      }
      if (transferId) {
        return <span>new transfer notification</span>;
      }
      if (rootType === 'approval') {
        return <span>{messageSender}: requested approval</span>;
      }
      if (rootType === 'meetupQuest') {
        return <span>{messageSender}: meetup quest review</span>;
      }
      if (rootType === 'meetupStory') {
        return <span>{messageSender}: a Bridge Builder story to review</span>;
      }
      if (rootType === 'meetupQuestSlot') {
        return <span>{messageSender}: set up your meetup slot</span>;
      }
      if (rootType === 'meetupBranch') {
        return <span>{messageSender}: a new branch to check</span>;
      }
      if (rootType === 'meetupQuestCrew') {
        return <span>{messageSender}: started the crew chat</span>;
      }
      if (rootType === 'meetupTeacherRequest') {
        return <span>{messageSender}: a meetup grown-up request</span>;
      }
      if (rootType === 'meetupQuestInvite') {
        return <span>{messageSender}: invited you to a meetup crew</span>;
      }
      // The shared-moment notice is nobody's message: no sender in front.
      if (rootType === 'socialTogether') {
        return <span>{socialCardPreview(String(content || ''))}</span>;
      }
      if (transactionId) {
        return (
          <span>
            {content
              ? `${messageSender}: ${content.slice(0, 100)}`
              : 'Trade notification'}
          </span>
        );
      }
      if (notificationType === 'owner_change' && newOwner) {
        return (
          <span>
            {messageSender}: transferred ownership to {newOwner.username}
          </span>
        );
      }
      // The card is the message; a note is optional and secondary.
      if (rootType === 'buildTitleSuggestion') {
        return <span>{messageSender}: suggested a new name</span>;
      }
      if (rootType === 'buildTeamChatRequest') {
        return <span>{messageSender}: asked to turn on Team Chat</span>;
      }
      if (messageSender && content) {
        const truncatedContent =
          content.startsWith('/spoiler ') || content.startsWith('/secret ')
            ? 'Secret Message'
            : emojiTokensToText(content).slice(0, 100);
        return <span>{`${messageSender}: ${truncatedContent}`}</span>;
      }
      // The note on a submission is optional, and the card carries the message
      // either way. Without this the owner's channel list shows a blank line
      // for a submission whose sender chose not to write anything.
      if (rootType === 'buildContributionSubmission') {
        return <span>{messageSender}: sent changes</span>;
      }
      if (rootType === 'buildThumbnailSuggestion') {
        return <span>{messageSender}: suggested a thumbnail</span>;
      }
      if (rootType === 'buildProjectLimitRequest') {
        return <span>{messageSender}: requested more project room</span>;
      }
      if (rootType === 'buildReviewRequest') {
        return <span>{messageSender}: asked Mikey to approve something</span>;
      }
      if (rootType === 'movieShotRequest') {
        return <span>{messageSender}: asked to film a shot</span>;
      }
      if (rootType === 'buildRewardReview') {
        return (
          <span>{messageSender}: sent an app for XP & Coin reward review</span>
        );
      }
      if (rootType === 'aiCardOffer') {
        return <span>{messageSender}: made an offer on a card</span>;
      }
      return <span>{'\u00a0'}</span>;
    }
  }, [
    lastMessage,
    members,
    otherMember,
    partnerUsername,
    settings,
    twoPeople,
    userId
  ]);

  const ChannelName = useMemo(() => {
    // For DMs, prefer pre-computed partnerUsername (computed at load time with known userId)
    // This avoids issues when userId is temporarily undefined during app initialization
    if (twoPeople && partnerUsername) {
      return partnerUsername;
    }
    const result = otherMember || effectiveChannelName;
    if (!result) {
      if (process.env.NODE_ENV === 'development') return `(${deletedLabel})`;
      reportError({
        componentPath: 'Chat/LeftMenu/Channel',
        message: `Channel name was rendered as "Deleted." Channel data is as follows: ${JSON.stringify(
          ChannelRef.current
        )}`
      });
    }
    return result || `(${deletedLabel})`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveChannelName, otherMember, partnerUsername, twoPeople]);

  const lastSubchannelPath = useMemo(
    () => lastSubchannelPaths[channelId],
    [channelId, lastSubchannelPaths]
  );

  const handleChannelClick = useCallback(async () => {
    if (pathIdMatches && !chatType && channelId === selectedChannelId) return;
    if (pathId) {
      onUpdateSelectedChannelId(channelId);
      return navigate(
        `/chat/${pathId}${lastSubchannelPath ? `/${lastSubchannelPath}` : ''}`
      );
    }
    navigate('/chat/new');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pathIdMatches,
    chatType,
    pathId,
    navigate,
    channelId,
    lastSubchannelPath,
    selectedChannelId
  ]);

  // The active row is already the user's reading surface, so its unread badge
  // would be a contradictory navigation cue. Keep the canonical count intact
  // while the writer-backed read acknowledgement settles; only suppress its
  // presentation for the currently active channel.
  const badgeShown =
    !selected && canonicalUnreadBadgeIsShown(totalNumUnreads);

  const hasProjectChannel = Boolean(projectChannel?.buildId);
  const isMovieChannel = projectChannel?.projectKind === 'movie';
  const hasPlayerChannel =
    !hasProjectChannel &&
    Boolean(playerChannel?.buildId || isPlayerWorld(effectivePlayerWorld));
  const hasSpecialChannelRow = hasProjectChannel || hasPlayerChannel;
  const playerOnlineCount = useMemo(
    () =>
      hasPlayerChannel
        ? countCanonicalPlayerRowOnline({
            channel,
            chatStatus,
            viewerId: userId
          })
        : 0,
    [channel, chatStatus, hasPlayerChannel, userId]
  );

  return (
    <ErrorBoundary componentPath="Chat/LeftMenu/Channels/Channel">
      <Link
        title={ChannelName}
        data-project-channel-row={hasProjectChannel ? 'true' : undefined}
        data-player-channel-row={hasPlayerChannel ? 'true' : undefined}
        className={cx(
          chatChannelRowClass,
          hasProjectChannel && studioChannelRowClass,
          isMovieChannel && movieChannelRowClass,
          hasPlayerChannel && playerChannelRowClass,
          css`
            @container chat-channels (max-width: 180px) {
              height: auto;
              min-height: 56px;
              padding: 0.8rem 0.6rem;
            }
            @media (width > 1512px) {
              @container chat-channels (max-width: 18rem) {
                height: auto;
                min-height: 56px;
                padding: 0.8rem 0.6rem;
              }
            }
          `
        )}
        to={pathId ? `/chat/${pathId}${lastSubchannelPath ? `/${lastSubchannelPath}` : ''}` : '/chat/new'}
        aria-current={selected ? 'page' : undefined}
        onClick={(event) => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          handleChannelClick();
        }}
      >
        <div
          style={{
            display: 'flex',
            height: '100%',
            gap: '0.8rem',
            alignItems: 'center'
          }}
        >
          {hasProjectChannel ? (
            projectChannel?.buildThumbnailUrl ? (
              <img
                src={projectChannel.buildThumbnailUrl}
                alt={projectChannel.buildTitle || ChannelName}
                className={studioThumbClass}
              />
            ) : (
              <span
                className={cx(
                  studioFallbackTileClass,
                  isMovieChannel && movieFallbackTileClass
                )}
                aria-hidden="true"
              >
                <Icon icon={isMovieChannel ? 'film' : 'sparkles'} />
              </span>
            )
          ) : hasPlayerChannel ? (
            <span className={playerThumbWrapClass}>
              {playerChannel?.buildThumbnailUrl ? (
                <img
                  src={playerChannel.buildThumbnailUrl}
                  alt={playerChannel.displayName || ChannelName}
                  className={playerThumbClass}
                />
              ) : (
                <span className={playerFallbackTileClass} aria-hidden="true">
                  <Icon
                    icon={effectivePlayerWorld === 'firestar' ? 'cubes' : 'globe'}
                  />
                </span>
              )}
              {playerOnlineCount > 0 ? (
                <span
                  className={playerOnlineDotClass}
                  data-player-online-dot="true"
                  aria-hidden="true"
                />
              ) : null}
            </span>
          ) : null}
          <div
            style={{
              display: 'flex',
              flex: 1,
              minWidth: 0,
              height: '100%',
              whiteSpace: 'nowrap',
              flexDirection: 'column',
              justifyContent: 'space-between'
            }}
          >
            <div className={hasSpecialChannelRow ? studioTitleRowClass : undefined}>
              <p
                style={{
                  color:
                    channelId === 2
                      ? generalChatColor
                      : ChannelName === `(${deletedLabel})`
                      ? Color.lighterGray()
                      : undefined,
                  fontWeight: 'bold',
                  margin: 0,
                  padding: 0,
                  textOverflow: 'ellipsis',
                  overflow: 'hidden',
                  minWidth: 0,
                  flex: hasSpecialChannelRow ? '0 1 auto' : undefined
                }}
                className={css`
                  font-size: 1.6rem;
                  line-height: normal;
                  @media (max-width: ${mobileMaxWidth}) {
                    font-size: max(14px, 1.5rem);
                  }
                  @container chat-channels (max-width: 180px) {
                    font-size: max(14px, 1.4rem);
                    line-height: 1.3;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                  }
@media (width > 1512px) { @container chat-channels (max-width: 18rem) {
                    font-size: max(14px, 1.4rem);
                    line-height: 1.3;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                  } }
                `}
              >
                {ChannelName}
              </p>
              {!isKindShown ? null : hasProjectChannel ? (
                <span
                  className={cx(
                    studioMicroPillClass,
                    isMovieChannel && movieMicroPillClass
                  )}
                >
                  {isMovieChannel ? 'Movie' : 'Studio'}
                </span>
              ) : hasPlayerChannel ? (
                <span className={playerMicroPillClass}>
                  <Icon
                    icon="play"
                    style={{ fontSize: '8.5px' }}
                    aria-hidden="true"
                  />
                  <span>Player</span>
                </span>
              ) : null}
            </div>
            <div
              className={css`
                color: ${badgeShown ? '#334155' : 'var(--chat-secondary-text, #526176)'};
                font-size: max(12px, 1.3rem);
                line-height: 1.5;
              `}
              style={{
                width: '100%',
                textOverflow: 'ellipsis',
                overflow: 'hidden'
              }}
            >
              {PreviewMessage}
            </div>
          </div>
          {badgeShown && (
            <div
              role="img"
              aria-label="Unread messages"
              style={{
                background: chatUnreadColor,
                display: 'flex',
                color: '#fff',
                fontWeight: 'bold',
                flexShrink: 0,
                minWidth: 12,
                height: 12,
                borderRadius: '50%',
                lineHeight: 1,
                justifyContent: 'center',
                alignItems: 'center'
              }}
            />
          )}
        </div>
      </Link>
    </ErrorBoundary>
  );
}
