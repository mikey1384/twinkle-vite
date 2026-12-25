import React, {
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import GoToBottomButton from '~/components/Buttons/ChatGoToBottomButton';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import NewMessagesButton from '~/components/Buttons/NewMessagesButton';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import Loading from '~/components/Loading';
import MessagesSkeleton from './MessagesSkeleton';
import Message from '../../Message';
import { canGroupChatMessages } from '../../Message/helpers/messageGrouping';
import LocalContext from '../../Context';
import { MessageHeights } from '~/constants/state';
import { v1 as uuidv1 } from 'uuid';
import { useNavigate } from 'react-router-dom';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { isMobile, parseChannelPath } from '~/helpers';
import { addEvent, removeEvent } from '~/helpers/listenerHelpers';
import { rewardReasons } from '~/constants/defaultValues';
import { socket } from '~/constants/sockets/api';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { emitAcceptedChatGroupMembership } from '~/helpers/chatGroupMembership';
import {
  countConfirmedRealtimeMessageArrivals,
  getChatMessageIdentity
} from './newMessageIndicator';
import {
  createChatFollower,
  isFollowingChatBottom
} from './helpers/followChatBottom';
import LumineDialoguePhase from './LumineDialoguePhase';
import PlayerHistoryRow, { historyRowClass } from './PlayerHistoryRow';
import PlayerHistoryTop from './PlayerHistoryTop';
import usePlayerFocusReveal, { playerFocusKey } from './usePlayerFocusReveal';
import usePlayerHistory from './usePlayerHistory';
import {
  mergeTimeline,
  newestGameMessages,
  toGameEntry,
  toRoomEntry
} from '~/contexts/Chat/playerTimeline';
import {
  collectAtlasRegionOptions,
  getActivePlayerWorld,
  isSameGamePlace,
  matchesPlayerRegionFilter,
  playerRegionLabel,
  type PlayerRegionOption
} from '~/contexts/Chat/playerRooms';
import { getMessageWorldOrigin } from '~/helpers/generalChatFeed';
import { Color } from '~/constants/css';
import { css } from '@emotion/css';
import { useChatPins } from '../../Pins/context';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';

const deviceIsMobile = isMobile(navigator);

export default function DisplayedMessages({
  pageLoading,
  chessTarget,
  boardCountdownObj,
  currentChannel,
  displayedThemeColor,
  groupObjs,
  onSetGroupObjs,
  isAICardModalShown,
  isSearchActive,
  loadMoreShownAtBottom,
  isRestrictedChannel,
  isConnecting,
  isReconnecting,
  isLoadingChannel,
  isLoadingTopicMessages,
  isSearching,
  ChatInputRef,
  MessagesRef,
  MessageToScrollToFromAll,
  MessageToScrollToFromTopic,
  onAcceptRewind,
  onCancelRewindRequest,
  onChessModalShown,
  onChessSpoilerClick,
  onOmokModalShown,
  onOmokSpoilerClick,
  onDeclineRewind,
  onMessageSubmit,
  onAiUsagePolicyUpdate,
  onOptimisticAiMessageSaveError,
  onSetAICardModalCardId,
  onSetDeleteModal,
  onSetSubjectMsgsModalShown,
  onSetTransactionModalShown,
  onScrollToBottom,
  onReplyTargetSelected,
  onSetVisibleMessageId,
  onClearPlayerRegion,
  onObservedAtlasRegionsChange,
  selectedPlayerRegion = '',
  partner,
  searchText,
  selectedTab,
  subchannel
}: {
  pageLoading: boolean;
  chessTarget: any;
  boardCountdownObj: Record<
    number,
    Partial<Record<'chess' | 'omok', number | null>>
  >;
  currentChannel: any;
  displayedThemeColor: string;
  loadMoreShownAtBottom: boolean;
  groupObjs: any;
  onSetGroupObjs: (v: any) => void;
  isAICardModalShown: boolean;
  isSearchActive: boolean;
  isRestrictedChannel: boolean;
  isConnecting: boolean;
  isReconnecting: boolean;
  isLoadingChannel: boolean;
  isLoadingTopicMessages: boolean;
  isSearching: boolean;
  ChatInputRef: React.RefObject<any>;
  MessagesRef: React.RefObject<any>;
  MessageToScrollToFromAll: any;
  MessageToScrollToFromTopic: any;
  onAcceptRewind: (chessState: any) => void;
  onCancelRewindRequest: () => void;
  onChessModalShown: () => void;
  onChessSpoilerClick: (senderId: number) => void;
  onOmokModalShown: () => void;
  onOmokSpoilerClick: (senderId: number) => void;
  onDeclineRewind: () => void;
  onMessageSubmit: (message: any) => void;
  onAiUsagePolicyUpdate?: (policy?: any) => void;
  onOptimisticAiMessageSaveError?: (payload: {
    content?: string;
    error?: any;
    aiUsagePolicy?: any;
    channelId?: number;
    subchannelId?: number;
    topicId?: number;
  }) => void;
  onSetAICardModalCardId: (cardId: number) => void;
  onSetDeleteModal: (obj: {
    shown: boolean;
    fileName: string;
    filePath: string;
    messageId: number;
  }) => void;
  onSetSubjectMsgsModalShown: (obj: {
    shown: boolean;
    subjectId: number;
    content: string;
  }) => void;
  onSetTransactionModalShown: (shown: boolean) => void;
  onScrollToBottom: () => void;
  onReplyTargetSelected: (target: any) => void;
  onSetVisibleMessageId?: (messageId: number) => void;
  onClearPlayerRegion?: () => void;
  onObservedAtlasRegionsChange?: (regions: PlayerRegionOption[]) => void;
  selectedPlayerRegion?: string;
  partner?: {
    id: number;
    username: string;
  };
  searchText: string;
  selectedTab: string;
  subchannel: Record<string, any>;
}) {
  const pins = useChatPins();
  const projectChannelChat = useProjectChannelChat();
  const navigate = useNavigate();
  const {
    actions: {
      onGetRanks,
      onLoadMoreMessages,
      onSetChessTarget,
      onSetUserState,
      onSubmitMessage,
      onUpdateChannelPathIdHash
    },
    requests: {
      acceptInvitation,
      loadMoreChatMessages,
      loadRankings,
      updateUserXP,
      updateUserCoins
    },
    state: { channelPathIdHash, selectedChannelId }
  } = useContext(LocalContext);
  const banned = useKeyContext((v) => v.myState.banned);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const userId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const username = useKeyContext((v) => v.myState.username);
  const loadTopicMessages = useAppContext(
    (v) => v.requestHelpers.loadTopicMessages
  );
  const loadMoreRecentTopicMessages = useAppContext(
    (v) => v.requestHelpers.loadMoreRecentTopicMessages
  );
  const searchChatMessages = useAppContext(
    (v) => v.requestHelpers.searchChatMessages
  );
  const onLoadMoreTopicMessages = useChatContext(
    (v) => v.actions.onLoadMoreTopicMessages
  );
  const onLoadMoreRecentTopicMessages = useChatContext(
    (v) => v.actions.onLoadMoreRecentTopicMessages
  );
  const onLoadMoreSearchedMessages = useChatContext(
    (v) => v.actions.onLoadMoreSearchedMessages
  );
  const {
    messageIds = [],
    messagesObj = {},
    messagesLoadMoreButton = false,
    searchedLoadMoreButton = false,
    searchedMessageIds = [],
    twoPeople
  } = currentChannel;
  const loadMoreThemeName = useMemo(
    () => (twoPeople ? profileTheme : displayedThemeColor || profileTheme),
    [displayedThemeColor, profileTheme, twoPeople]
  );
  const { colorKey: loadMoreButtonColor } = useRoleColor('loadMoreButton', {
    themeName: loadMoreThemeName,
    fallback: 'lightBlue'
  });

  const visibleMessageIndexRef = useRef(10);
  useEffect(() => {
    visibleMessageIndexRef.current = 10;
  }, [selectedChannelId, subchannel?.id, selectedTab]);
  const [showGoToBottom, setShowGoToBottom] = useState(false);
  const [unseenMessageCount, setUnseenMessageCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadingMoreRecent, setLoadingMoreRecent] = useState(false);
  const MessagesDomRef = useRef<Record<string, any>>({});
  const loadMoreButtonLock = useRef(false);
  const prevScrollPosition = useRef(null);
  const isChessCountdownActive = useMemo(
    () => !!boardCountdownObj[selectedChannelId]?.chess,
    [boardCountdownObj, selectedChannelId]
  );
  const isOmokCountdownActive = useMemo(
    () => !!boardCountdownObj[selectedChannelId]?.omok,
    [boardCountdownObj, selectedChannelId]
  );

  const appliedTopicId = useMemo(() => {
    return currentChannel.selectedTopicId || currentChannel.featuredTopicId;
  }, [currentChannel.featuredTopicId, currentChannel.selectedTopicId]);

  const messages = useMemo(() => {
    if (pins?.history) return pins.history.messages;
    let displayedMessageIds = [];
    if (selectedTab === 'topic') {
      if (isSearchActive) {
        displayedMessageIds =
          currentChannel.topicObj?.[appliedTopicId]?.searchedMessageIds || [];
      } else {
        displayedMessageIds =
          currentChannel.topicObj?.[appliedTopicId]?.messageIds || [];
      }
    } else if (subchannel?.messageIds) {
      displayedMessageIds = subchannel.messageIds;
    } else {
      displayedMessageIds = isSearchActive ? searchedMessageIds : messageIds;
    }
    let displayedMessagesObj: Record<string, any> = {};
    if (subchannel?.messagesObj) {
      displayedMessagesObj = subchannel.messagesObj;
    } else {
      displayedMessagesObj = messagesObj;
    }
    return pickMessages(displayedMessageIds, displayedMessagesObj);
  }, [
    pins?.history,
    appliedTopicId,
    currentChannel.topicObj,
    messageIds,
    messagesObj,
    selectedTab,
    subchannel?.messageIds,
    subchannel?.messagesObj,
    isSearchActive,
    searchedMessageIds
  ]);

  const playerWorld = useMemo(
    () =>
      userId && !banned?.chat
        ? getActivePlayerWorld(currentChannel, selectedChannelId)
        : null,
    [banned?.chat, currentChannel, selectedChannelId, userId]
  );
  // An older game message opens on its own, like an older pinned message.
  const playerFocus = (playerWorld && pins?.playerHistory) || null;
  const liveGame = usePlayerHistory({
    userId,
    world: playerWorld,
    channelId: selectedChannelId
  });
  const focusedGame = usePlayerHistory({
    userId,
    world: playerFocus && playerWorld,
    channelId: selectedChannelId,
    focus: playerFocus
  });
  const highlightedGameKey = usePlayerFocusReveal({
    focus: playerFocus,
    // Its line is on screen only once the list itself is.
    status: pageLoading || isSearching ? 'loading' : focusedGame.status,
    rowsRef: MessagesDomRef,
    onMissing: pins?.leaveHistory
  });
  // The room's own messages and the ones typed in the game, as one list. It
  // is kept up while a pin, a search or a topic covers it.
  const liveTimeline = useMemo(
    () =>
      playerWorld &&
      mergeTimeline(
        {
          entries: pickMessages(messageIds, messagesObj).map(toRoomEntry),
          hasOlder: messagesLoadMoreButton
        },
        {
          entries: liveGame.loaded.map((row) =>
            toGameEntry(row, playerWorld, selectedChannelId)
          ),
          hasOlder: liveGame.status === 'loading' || !!liveGame.nextCursor
        },
        liveGame.blockedIds
      ),
    [
      liveGame.blockedIds,
      liveGame.loaded,
      liveGame.nextCursor,
      liveGame.status,
      messageIds,
      messagesLoadMoreButton,
      messagesObj,
      playerWorld,
      selectedChannelId
    ]
  );
  const focusedTimeline = useMemo(
    () =>
      playerFocus &&
      playerWorld && {
        entries: focusedGame.messages.map((row) =>
          toGameEntry(row, playerWorld, selectedChannelId)
        ),
        behind: { room: false, game: !!focusedGame.nextCursor }
      },
    [
      focusedGame.messages,
      focusedGame.nextCursor,
      playerFocus,
      playerWorld,
      selectedChannelId
    ]
  );
  const liveTimelineShown =
    !pins?.history &&
    !isSearchActive &&
    !subchannel?.id &&
    selectedTab === 'all';
  // An opened message shows over a search too, as an opened pin does.
  const gameTimeline =
    focusedTimeline || (liveTimelineShown ? liveTimeline : null);
  const shownGame = playerFocus ? focusedGame : liveGame;
  const roomEntries = useMemo(() => messages.map(toRoomEntry), [messages]);
  const entries = gameTimeline?.entries || roomEntries;

  useEffect(() => {
    // A page that is loading must not shorten the list of regions.
    if (playerWorld !== 'atlas' || liveGame.status === 'loading') return;
    onObservedAtlasRegionsChange?.(
      collectAtlasRegionOptions(liveGame.messages)
    );
  }, [
    liveGame.messages,
    liveGame.status,
    onObservedAtlasRegionsChange,
    playerWorld
  ]);

  // Before every other effect that scrolls, so the follower sees them all.
  const followerRef = useRef<ReturnType<typeof createChatFollower> | null>(
    null
  );
  useLayoutEffect(() => {
    if (!MessagesRef.current) return;
    const follower = createChatFollower(MessagesRef.current, () =>
      setUnseenMessageCount(0)
    );
    followerRef.current = follower;
    return follower.disconnect;
  }, [MessagesRef]);
  useLayoutEffect(() => {
    followerRef.current?.reset();
  }, [
    appliedTopicId,
    isSearchActive,
    isSearching,
    pageLoading,
    selectedChannelId,
    selectedTab,
    subchannel?.id
  ]);
  const newestLoaded = !pins?.history && !loadMoreShownAtBottom;
  useLayoutEffect(() => {
    followerRef.current?.setLive(newestLoaded);
  }, [newestLoaded]);

  const wasPlayerFocus = useRef(false);
  useEffect(() => {
    if (playerFocus) onClearPlayerRegion?.();
    // A pin opened from here scrolls to its own message.
    else if (wasPlayerFocus.current && !pins?.history && !pins?.liveReveal)
      onScrollToBottom();
    wasPlayerFocus.current = !!playerFocus;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerFocus?.key]);

  const pinJumpKey = pins?.history?.jumpKey;
  const wasInPinHistory = useRef(false);
  const pinScrollAnchor = useRef<{ id: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const anchor = pinScrollAnchor.current;
    const container = MessagesRef.current;
    if (!anchor || !container) return;
    const target = MessagesDomRef.current[anchor.id];
    if (target && pins?.history) {
      container.scrollTop += target.getBoundingClientRect().top - anchor.top;
    }
    pinScrollAnchor.current = null;
  }, [pins?.history, MessagesRef]);
  useEffect(() => {
    if (!pins) return;
    const view = pins.historyView;
    view.current = {
      captureScrollAnchor: capturePinScrollAnchor,
      isHeldBack: (messageId) =>
        !!liveTimeline &&
        selectedTab === 'all' &&
        !subchannel?.id &&
        !liveTimeline.entries.some(
          ({ message, row }) => !row && Number(message.id) === messageId
        )
    };
    return () => {
      view.current = null;
    };
  });
  // A jump that already reaches the newest messages hands off to the live
  // list: reveal the requested message there once it is rendered (or land on
  // the newest messages if the live list has not loaded it).
  const pinLiveReveal = pins?.liveReveal || null;
  const pinHistoryShown = !!pins?.history;
  useEffect(() => {
    if (!pinLiveReveal || pinHistoryShown) return;
    const frame = requestAnimationFrame(() => {
      const target = MessagesDomRef.current[pinLiveReveal.messageId];
      if (target) {
        target.scrollIntoView({ block: 'center' });
        target.focus({ preventScroll: true });
      } else {
        onScrollToBottom();
      }
      pins?.clearLiveReveal(pinLiveReveal.key);
    });
    return () => cancelAnimationFrame(frame);
    // Keyed by the reveal request; pins/onScrollToBottom are read fresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinLiveReveal?.key, pinHistoryShown]);
  useEffect(() => {
    if (pins?.history) {
      wasInPinHistory.current = true;
      const target = MessagesDomRef.current[pins.history.messageId];
      if (target) {
        const frame = requestAnimationFrame(() => {
          target.scrollIntoView({ block: 'center' });
          target.focus({ preventScroll: true });
        });
        return () => cancelAnimationFrame(frame);
      }
    } else if (wasInPinHistory.current) {
      wasInPinHistory.current = false;
      // A live reveal positions the list itself.
      if (!pins?.liveReveal) onScrollToBottom();
    }
    // Only a deliberate jump should re-center, not pagination or edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinJumpKey]);

  // Count arrivals by diffing the newest edge of the list instead of relying
  // on per-message mount effects: messages that land in the same React commit
  // would otherwise register as one. Only realtime arrivals carry isNewMessage
  // (stamped in RECEIVE_MESSAGE), so canonical loads never count.
  const prevNewestMessageIdRef = useRef<number | string | null>(null);
  const unseenMessageScopeKey = `${selectedChannelId}:${selectedTab}:${
    selectedTab === 'topic' ? appliedTopicId || 0 : subchannel?.id || 0
  }:${isSearchActive ? 'search' : 'live'}:${
    // Older messages that come into view with these are not arrivals.
    playerWorld
      ? `${liveGame.status}:${liveGame.blockedIds.size}:${playerFocus?.key || 0}:${!!pins?.history}`
      : ''
  }`;
  const prevUnseenMessageScopeKeyRef = useRef(unseenMessageScopeKey);
  useEffect(() => {
    const shown = entries.map((entry) => entry.message);
    const newestMessageId = getChatMessageIdentity(shown[0]);
    if (prevUnseenMessageScopeKeyRef.current !== unseenMessageScopeKey) {
      prevUnseenMessageScopeKeyRef.current = unseenMessageScopeKey;
      prevNewestMessageIdRef.current = newestMessageId;
      setUnseenMessageCount(0);
      return;
    }
    const prevNewestMessageId = prevNewestMessageIdRef.current;
    prevNewestMessageIdRef.current = newestMessageId;
    if (isFollowingChatBottom(MessagesRef.current)) return;
    const arrivedCount = countConfirmedRealtimeMessageArrivals({
      messages: shown,
      previousNewestMessageId: prevNewestMessageId,
      viewerUserId: userId
    });
    if (arrivedCount > 0) {
      setUnseenMessageCount((count) => count + arrivedCount);
    }
  }, [MessagesRef, entries, unseenMessageScopeKey, userId]);

  const loadMoreButtonShown = useMemo(() => {
    if (pins?.history) return pins.history.hasOlder;
    if (selectedTab === 'topic') {
      return isSearchActive
        ? currentChannel.topicObj?.[appliedTopicId]?.searchedLoadMoreButtonShown
        : currentChannel.topicObj?.[appliedTopicId]?.loadMoreButtonShown;
    }
    if (subchannel) {
      return subchannel?.loadMoreButtonShown;
    }
    return isSearchActive ? searchedLoadMoreButton : messagesLoadMoreButton;
  }, [
    pins?.history,
    appliedTopicId,
    currentChannel.topicObj,
    messagesLoadMoreButton,
    searchedLoadMoreButton,
    selectedTab,
    subchannel,
    isSearchActive
  ]);

  const handleAcceptGroupInvitation = useCallback(
    async (invitationChannelPath: string) => {
      const invitationChannelId =
        channelPathIdHash[invitationChannelPath] ||
        parseChannelPath(invitationChannelPath);
      if (!channelPathIdHash[invitationChannelPath]) {
        onUpdateChannelPathIdHash({
          channelId: invitationChannelId,
          pathId: invitationChannelPath
        });
      }
      const response = await acceptInvitation(invitationChannelId, true);
      if (response?.teamRequested) return 'requested';
      if (response?.channel?.id === invitationChannelId) {
        emitAcceptedChatGroupMembership({
          response,
          memberId: userId,
          fallbackMember: { id: userId, username, profilePicUrl },
          socket
        });
        navigate(`/chat/${invitationChannelPath}`);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentChannel?.creatorId, selectedChannelId, userId]
  );

  // The oldest loaded message, where the next older page has to join on.
  const roomEdge = `${userId}:${selectedChannelId}:${subchannel?.id || 0}:${
    messages[messages.length - 1]?.id || 0
  }`;
  const roomEdgeRef = useRef(roomEdge);
  useLayoutEffect(() => {
    roomEdgeRef.current = roomEdge;
    // A page still on its way when this list closes belongs to nothing.
    return () => {
      roomEdgeRef.current = '';
    };
  }, [roomEdge]);
  const handleLoadMore = useCallback(async () => {
    if (pins?.history) {
      await handleLoadPinHistory('older');
      return;
    }
    if (
      !loadMoreButtonShown ||
      loadMoreButtonLock.current ||
      messages.length === 0
    ) {
      return;
    }

    const lastMessageId = messages[messages.length - 1]?.id;
    if (!lastMessageId) return;

    const topicId = selectedTab === 'topic' ? appliedTopicId : undefined;
    loadMoreButtonLock.current = true;
    setLoadingMore(true);
    prevScrollPosition.current = MessagesRef.current?.scrollTop;

    const loadMoreActions = {
      search: async () => {
        const { messageIds, messagesObj, loadMoreButton } =
          await searchChatMessages({
            channelId: selectedChannelId,
            topicId,
            text: searchText,
            lastId: lastMessageId
          });
        onLoadMoreSearchedMessages({
          channelId: selectedChannelId,
          topicId,
          messageIds,
          messagesObj,
          loadMoreShown: loadMoreButton
        });
      },
      topic: async () => {
        const { messages, messagesHydrated, loadMoreShown, topicObj } =
          await loadTopicMessages({
            channelId: selectedChannelId,
            topicId: appliedTopicId,
            lastMessageId: lastMessageId
          });
        onLoadMoreTopicMessages({
          channelId: selectedChannelId,
          messages,
          messagesHydrated,
          loadMoreShown,
          topicObj,
          topicId: appliedTopicId
        });
      },
      default: async () => {
        const { messageIds, messagesObj, loadedChannelId, loadedSubchannelId } =
          await loadMoreChatMessages({
            userId,
            messageId: lastMessageId,
            channelId: selectedChannelId,
            subchannelId: subchannel?.id
          });
        // The chat was read again in the meantime, or another one or another
        // account is open. This page no longer follows what is loaded.
        if (roomEdgeRef.current !== roomEdge) return;
        onLoadMoreMessages({
          messageIds,
          messagesObj,
          loadedChannelId,
          loadedSubchannelId
        });
      }
    };

    try {
      if (isSearchActive) {
        await loadMoreActions.search();
      } else if (selectedTab === 'topic' && appliedTopicId) {
        await loadMoreActions.topic();
      } else {
        await loadMoreActions.default();
      }
    } catch (error) {
      console.error(error);
    } finally {
      loadMoreButtonLock.current = false;
      setLoadingMore(false);

      if (deviceIsMobile) {
        setTimeout(() => {
          MessagesRef.current &&
            (MessagesRef.current.scrollTop = prevScrollPosition.current);
        }, 50);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    pins,
    loadMoreButtonShown,
    messages,
    MessagesRef,
    isSearchActive,
    selectedTab,
    appliedTopicId,
    selectedChannelId,
    searchText,
    userId,
    subchannel?.id
  ]);

  // A game's chat loads whichever of its two sources ends the list.
  const olderShown = gameTimeline
    ? gameTimeline.behind.room || gameTimeline.behind.game
    : loadMoreButtonShown;
  function handleLoadOlder() {
    if (!gameTimeline || gameTimeline.behind.room) void handleLoadMore();
    if (gameTimeline?.behind.game) shownGame.loadEarlier();
  }

  const handleLoadMoreRecentMessages = useCallback(async () => {
    if (messages.length === 0) return;
    setLoadingMoreRecent(true);

    const prevScrollHeight = MessagesRef.current?.scrollHeight;
    const prevScrollTop = MessagesRef.current?.scrollTop;

    try {
      const messageId = messages[0]?.id;
      if (!messageId) {
        setLoadingMoreRecent(false);
        return;
      }
      const topicId = selectedTab === 'topic' ? appliedTopicId : undefined;
      const { messages: recentMessages, loadMoreShownAtBottom } =
        await loadMoreRecentTopicMessages({
          channelId: selectedChannelId,
          topicId,
          lastMessageId: messageId
        });
      onLoadMoreRecentTopicMessages({
        channelId: selectedChannelId,
        messages: recentMessages,
        topicId,
        loadMoreShownAtBottom
      });
      setTimeout(
        () => {
          if (MessagesRef.current) {
            const newScrollHeight = MessagesRef.current.scrollHeight;
            const heightDifference = prevScrollHeight - newScrollHeight;
            MessagesRef.current.scrollTop = prevScrollTop + heightDifference;
          }
        },
        deviceIsMobile ? 50 : 0
      );
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingMoreRecent(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedTopicId, messages, selectedChannelId, selectedTab]);

  const handleUpdateRankings = useCallback(async () => {
    const {
      all,
      top30s,
      allMonthly,
      top30sMonthly,
      myMonthlyRank,
      myAllTimeRank,
      myAllTimeXP,
      myMonthlyXP
    } = await loadRankings();
    onGetRanks({
      all,
      top30s,
      allMonthly,
      top30sMonthly,
      myMonthlyRank,
      myAllTimeRank,
      myAllTimeXP,
      myMonthlyXP,
      userId
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const handleRewardMessageSubmit = useCallback(
    async ({
      amount,
      reasonId,
      message
    }: {
      amount: number;
      reasonId: string;
      message: any;
    }) => {
      onMessageSubmit({
        content: rewardReasons[reasonId].message,
        rewardAmount: amount,
        rewardReason: reasonId,
        target: message,
        topicId: message.subjectId,
        selectedTab,
        subchannelId: subchannel?.id
      });
      const { coins } = await updateUserCoins({
        amount,
        action: 'reward',
        target: 'chat',
        targetId: message.id,
        type: 'decrease'
      });
      await updateUserXP({
        amount,
        action: 'reward',
        target: 'chat',
        targetId: message.id,
        type: 'increase',
        userId: message.userId
      });
      onSetUserState({ userId, newState: { twinkleCoins: coins } });
      handleUpdateRankings();
      return Promise.resolve();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handleUpdateRankings, subchannel?.id, selectedTab]
  );
  const handleSetChessTarget = useCallback(
    ({
      channelId,
      messageId,
      chessState
    }: {
      channelId: number;
      messageId: number;
      chessState: any;
    }) => {
      onSetChessTarget({
        channelId,
        messageId,
        subchannelId: subchannel?.id,
        target: chessState
      });
      ChatInputRef.current?.focus();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [subchannel?.id]
  );
  const handleRequestChessRewind = useCallback(
    async (chessTarget: any) => {
      const messageId = uuidv1();
      onSubmitMessage({
        messageId,
        message: {
          userId,
          chessState: chessTarget,
          profilePicUrl,
          username,
          isNotification: true,
          content: 'proposed a new game from this position',
          channelId: selectedChannelId
        }
      });
      onScrollToBottom();
    }, // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessTarget, selectedChannelId]
  );

  useEffect(() => {
    const MessagesContainer = MessagesRef.current;
    addEvent(MessagesContainer, 'scroll', handleScroll);

    return function cleanUp() {
      removeEvent(MessagesContainer, 'scroll', handleScroll);
    };

    function handleScroll() {
      const {
        scrollTop = 0,
        scrollHeight = 0,
        offsetHeight = 0
      } = MessagesRef.current || {};

      const distanceFromTop = scrollHeight - offsetHeight + scrollTop;
      if (distanceFromTop < 3) {
        handleLoadOlder();
      }

      // A detached pin window that already reaches the latest messages hands
      // back to live chat once the user scrolls down to the bottom.
      if (
        pins?.history &&
        !pins.history.hasNewer &&
        !pins.historyLoading &&
        Math.abs(scrollTop) < 3
      ) {
        pins.returnToLive();
      }

      if (!pins?.history && loadMoreShownAtBottom && !loadingMoreRecent) {
        const scrolledToBottom = Math.abs(scrollTop) < 3;
        if (scrolledToBottom) {
          handleLoadMoreRecentMessages();
        }
      }

      setShowGoToBottom(scrollTop < -10000);
    }
  });

  const prevSelectedTabRef = useRef(selectedTab);
  const prevMessageRefsRef = useRef<{
    all: number | null;
    topic: number | null;
  }>({
    all: MessageToScrollToFromAll.current,
    topic: MessageToScrollToFromTopic.current
  });

  useEffect(() => {
    const prevTab = prevSelectedTabRef.current;
    const prevAllRef = prevMessageRefsRef.current.all;
    const prevTopicRef = prevMessageRefsRef.current.topic;

    prevSelectedTabRef.current = selectedTab;
    prevMessageRefsRef.current = {
      all: MessageToScrollToFromAll.current,
      topic: MessageToScrollToFromTopic.current
    };

    const tabChanged = prevTab !== selectedTab;
    const currentMessageToScrollTo =
      selectedTab === 'topic'
        ? MessageToScrollToFromTopic.current
        : MessageToScrollToFromAll.current;
    const prevRef = selectedTab === 'topic' ? prevTopicRef : prevAllRef;

    const refJustSet = prevRef === null && currentMessageToScrollTo !== null;
    if (pins?.history) return;
    if (refJustSet && !tabChanged) return;

    if (!currentMessageToScrollTo) return;

    function attemptScroll() {
      const domRef = MessagesDomRef.current?.[currentMessageToScrollTo];
      if (domRef) {
        domRef.scrollIntoView({ block: 'center' });
        setTimeout(() => {
          domRef.scrollIntoView({ block: 'center' });
        }, 10);

        if (selectedTab === 'topic') {
          MessageToScrollToFromTopic.current = null;
        } else {
          MessageToScrollToFromAll.current = null;
        }
        return true;
      }
      return false;
    }

    if (!attemptScroll()) {
      const delays = [50, 150, 300];
      let attempt = 0;

      function retryScroll() {
        if (!attemptScroll() && attempt < delays.length) {
          setTimeout(retryScroll, delays[attempt]);
          attempt++;
        }
      }

      requestAnimationFrame(retryScroll);
    }
  }, [
    MessageToScrollToFromAll,
    MessageToScrollToFromTopic,
    MessagesRef,
    pins?.history,
    selectedTab,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    messagesObj[MessageToScrollToFromTopic.current]?.isLoaded,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    messagesObj[MessageToScrollToFromAll.current]?.isLoaded,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    messages[0]?.id
  ]);

  // Stable callbacks for Message component - prevents re-renders of all messages
  const handleSetMessageToScrollTo = useCallback(
    (messageId: number) => {
      MessageToScrollToFromAll.current = messageId;
      MessageToScrollToFromTopic.current = messageId;
    },
    [MessageToScrollToFromAll, MessageToScrollToFromTopic]
  );

  const handleReplyClick = useCallback(
    (target: any) => {
      onReplyTargetSelected(target);
      ChatInputRef.current?.focus();
    },
    [onReplyTargetSelected, ChatInputRef]
  );

  const handleSetVisibleMessageIndex = useCallback((index: number) => {
    visibleMessageIndexRef.current = index;
  }, []);

  const handleSetMessageHeightObj = useCallback(
    ({ messageId, height }: { messageId: number; height: number }) => {
      MessageHeights[messageId] = height;
    },
    []
  );

  const handleShowSubjectMsgsModal = useCallback(
    ({ subjectId, content }: { subjectId: number; content: string }) => {
      onSetSubjectMsgsModalShown({
        shown: true,
        subjectId,
        content
      });
    },
    [onSetSubjectMsgsModalShown]
  );

  const visibleEntries = useMemo(() => {
    if (!gameTimeline || !selectedPlayerRegion || playerFocus) return entries;
    return entries.filter(({ message }) =>
      matchesPlayerRegionFilter(
        getMessageWorldOrigin(message?.settings)?.landmarkId,
        selectedPlayerRegion
      )
    );
  }, [entries, gameTimeline, playerFocus, selectedPlayerRegion]);

  // Only the live chat knows a player's newest message: a pin, a search or a
  // topic shows a part of it, and a region filter can hide a newer one.
  const newestGameKeys = useMemo(
    () => newestGameMessages(liveTimelineShown && !playerFocus ? entries : []),
    [entries, liveTimelineShown, playerFocus]
  );

  const activeRegionLabel =
    playerWorld && selectedPlayerRegion
      ? playerRegionLabel(playerWorld, selectedPlayerRegion)
      : '';

  return (
    <ErrorBoundary componentPath="Chat/Body/MessagesContainer/DisplayedMessages">
      <div
        style={{
          flex: '1 1 0',
          height: '100%',
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column-reverse',
          overflowY: 'scroll'
        }}
        ref={MessagesRef}
      >
        {pageLoading && isLoadingTopicMessages && !isSearching && !isReconnecting ? (
          // a topic's first page: the shape of messages, not an empty pane
          <MessagesSkeleton />
        ) : pageLoading || isSearching ? (
          <div style={{ position: 'absolute', top: '20%', width: '100%' }}>
            <Loading
              text={
                isReconnecting
                  ? 'Reconnecting...'
                  : isLoadingChannel || isConnecting
                    ? `Loading...`
                    : ''
              }
            />
          </div>
        ) : (
          <>
            <div
              style={{
                position: 'absolute',
                bottom: '1rem',
                display: 'flex',
                justifyContent: 'center',
                width: '100%',
                zIndex: 1000
              }}
            >
              {pins?.history || playerFocus ? (
                <Button
                  size="sm"
                  shape="pill"
                  color={displayedThemeColor || profileTheme}
                  uppercase={false}
                  onClick={pins?.leaveHistory}
                >
                  Back to latest <Icon icon="arrow-down" />
                </Button>
              ) : unseenMessageCount > 0 ? (
                <NewMessagesButton
                  count={unseenMessageCount}
                  theme={displayedThemeColor}
                  onClick={() => {
                    setUnseenMessageCount(0);
                    onScrollToBottom();
                  }}
                />
              ) : showGoToBottom ? (
                <GoToBottomButton
                  theme={displayedThemeColor}
                  onClick={() => {
                    onScrollToBottom();
                    setShowGoToBottom(false);
                  }}
                />
              ) : null}
            </div>
            {(pins?.history
              ? pins.history.hasNewer
              : loadMoreShownAtBottom) && (
              <LoadMoreButton
                filled
                disabled={isLoadingTopicMessages}
                style={{ marginBottom: '1rem', marginTop: '1rem' }}
                label={pins?.history ? 'Newer messages' : undefined}
                loading={
                  pins?.history ? pins.historyLoading : loadingMoreRecent
                }
                onClick={
                  pins?.history
                    ? () => handleLoadPinHistory('newer')
                    : handleLoadMoreRecentMessages
                }
                color={loadMoreButtonColor}
              />
            )}
            <LumineDialoguePhase
              messages={messages}
              partner={partner}
              selectedChannelId={selectedChannelId}
              topicId={
                selectedTab === 'topic'
                  ? Number(appliedTopicId || 0) || null
                  : null
              }
              scopeVisible={
                !pins?.history && !isSearchActive && !subchannel?.id
              }
            />
            {visibleEntries.map((entry, index) => {
              const { key, message, row } = entry;
              const previous = visibleEntries[index + 1]?.message;
              const next = visibleEntries[index - 1]?.message;
              const isGrouped =
                !isSearchActive &&
                canGroupChatMessages(previous, message, {
                  previousProjectMeta: projectChannelChat?.messagesById.get(
                    Number(previous?.id || 0)
                  )?.meta,
                  currentProjectMeta: projectChannelChat?.messagesById.get(
                    Number(message?.id || 0)
                  )?.meta
                });
              const samePlace = isSameGamePlace(
                message?.settings,
                previous?.settings
              );
              if (row && playerWorld) {
                return (
                  <article
                    key={key}
                    ref={(ref) => {
                      MessagesDomRef.current[key] = ref;
                    }}
                    tabIndex={
                      playerFocus && key === playerFocusKey(playerFocus)
                        ? -1
                        : undefined
                    }
                    data-player-history-key={key}
                    data-message-grouped={isGrouped}
                    aria-label={`Message from ${row.username}`}
                    className={historyRowClass}
                    style={
                      highlightedGameKey === key
                        ? { background: 'var(--tw-accent-tint, #eaf3fe)' }
                        : undefined
                    }
                  >
                    <PlayerHistoryRow
                      row={row}
                      settings={message.settings}
                      userId={userId}
                      world={playerWorld}
                      channelId={selectedChannelId}
                      displayedThemeColor={displayedThemeColor}
                      isGrouped={isGrouped}
                      samePlace={samePlace}
                      canJoin={newestGameKeys.has(key)}
                    />
                  </article>
                );
              }
              return message.id || message.tempMessageId ? (
                <div
                  tabIndex={
                    pins?.history?.messageId === message.id ? -1 : undefined
                  }
                  data-chat-message-id={message.id}
                  aria-disabled={isReconnecting}
                  style={{
                    width: '100%',
                    background:
                      pins?.highlightId === message.id
                        ? 'rgba(65, 140, 235, 0.12)'
                        : undefined,
                    boxShadow:
                      pins?.highlightId === message.id
                        ? 'inset 3px 0 #418ceb'
                        : undefined,
                    outline: 'none',
                    transition: 'background 0.35s ease, box-shadow 0.35s ease',
                    pointerEvents: isReconnecting ? 'none' : undefined
                  }}
                  onClickCapture={(event) => {
                    if (!isReconnecting) return;
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onSubmitCapture={(event) => {
                    if (!isReconnecting) return;
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  key={key}
                  ref={(ref) => {
                    MessagesDomRef.current[
                      message.id || message.tempMessageId
                    ] = ref;
                  }}
                >
                  <Message
                    groupWithPrevious={isGrouped}
                    samePlace={samePlace}
                    canJoinSender={newestGameKeys.has(key)}
                    nextMessageHasTopic={
                      !!(next?.subjectId || next?.isSubject)
                    }
                    prevMessageHasTopic={
                      !!(previous?.subjectId || previous?.isSubject)
                    }
                    channelId={selectedChannelId}
                    isChessCountdownActive={isChessCountdownActive}
                    isOmokCountdownActive={isOmokCountdownActive}
                    groupObjs={groupObjs}
                    onSetGroupObjs={onSetGroupObjs}
                    partner={partner}
                    currentChannel={currentChannel}
                    displayedThemeColor={displayedThemeColor}
                    isAICardModalShown={isAICardModalShown}
                    index={index}
                    isOneOfVisibleMessages={
                      index <= 10 ||
                      (index <= visibleMessageIndexRef.current + 10 &&
                        index >= visibleMessageIndexRef.current - 10)
                    }
                    isLastMsg={index === 0}
                    isNotification={!!message.isNotification}
                    isBanned={!!banned?.chat}
                    isRestricted={isRestrictedChannel}
                    loading={pageLoading}
                    onSetMessageToScrollTo={handleSetMessageToScrollTo}
                    message={message}
                    onAcceptGroupInvitation={handleAcceptGroupInvitation}
                    onChessBoardClick={onChessModalShown}
                    onChessSpoilerClick={onChessSpoilerClick}
                    onOmokBoardClick={onOmokModalShown}
                    onOmokSpoilerClick={onOmokSpoilerClick}
                    onCancelRewindRequest={onCancelRewindRequest}
                    onAcceptRewind={onAcceptRewind}
                    onDeclineRewind={onDeclineRewind}
                    onAiUsagePolicyUpdate={onAiUsagePolicyUpdate}
                    onOptimisticAiMessageSaveError={
                      onOptimisticAiMessageSaveError
                    }
                    onDelete={handleShowDeleteModal}
                    onReplyClick={handleReplyClick}
                    onRequestRewind={handleRequestChessRewind}
                    onRewardMessageSubmit={handleRewardMessageSubmit}
                    onSetAICardModalCardId={onSetAICardModalCardId}
                    onSetChessTarget={handleSetChessTarget}
                    onSetTransactionModalShown={onSetTransactionModalShown}
                    onSetVisibleMessageIndex={handleSetVisibleMessageIndex}
                    onSetVisibleMessageId={onSetVisibleMessageId}
                    onSetMessageHeightObj={handleSetMessageHeightObj}
                    onShowSubjectMsgsModal={handleShowSubjectMsgsModal}
                  />
                </div>
              ) : null;
            })}
            {gameTimeline && shownGame.status === 'loading' ? (
              <MessagesSkeleton />
            ) : olderShown ? (
              <div style={gameTimeline ? { overflowAnchor: 'none' } : undefined}>
                <div style={{ width: '100%', height: '1rem' }} />
                <div
                  style={{
                    marginBottom: '1rem',
                    display: 'flex',
                    justifyContent: 'center',
                    width: '100%'
                  }}
                >
                  <LoadMoreButton
                    filled
                    color={loadMoreButtonColor}
                    label={pins?.history ? 'Older messages' : undefined}
                    loading={
                      pins?.history
                        ? pins.historyLoading
                        : loadingMore ||
                          (!!gameTimeline && shownGame.loadingMore)
                    }
                    onClick={handleLoadOlder}
                  />
                </div>
              </div>
            ) : !gameTimeline ? (
              <div style={{ paddingTop: '20rem' }} />
            ) : null}
            {gameTimeline && playerWorld && shownGame.status !== 'loading' && (
              <PlayerHistoryTop
                world={playerWorld}
                history={shownGame}
                hasOlder={olderShown}
                isEmpty={visibleEntries.length === 0}
                selectedRegion={playerFocus ? '' : selectedPlayerRegion}
                onRetry={shownGame.retry}
                onClearRegionFilter={onClearPlayerRegion}
              />
            )}
            {gameTimeline &&
              shownGame.status !== 'loading' &&
              selectedPlayerRegion &&
              olderShown &&
              visibleEntries.length === 0 && (
                <div
                  role="status"
                  className={css`
                    display: flex;
                    flex-wrap: wrap;
                    align-items: center;
                    justify-content: center;
                    gap: 0.7rem;
                    margin: 1.4rem auto;
                    padding: 0.8rem 1.2rem;
                    border-radius: 8px;
                    border: 1px solid var(--tw-line, ${Color.borderGray(0.65)});
                    background: var(--tw-surface-2, ${Color.whiteGray()});
                    color: var(--tw-muted, ${Color.darkerGray()});
                    font-size: 1.3rem;
                    button {
                      display: inline-flex;
                      align-items: center;
                      min-height: 36px;
                      padding: 0.5rem 1rem;
                      border-radius: 8px;
                      border: 1px solid var(--tw-line, ${Color.borderGray(0.85)});
                      background: var(--tw-surface, ${Color.white()});
                      color: var(--tw-ink, ${Color.blackGray()});
                      font: inherit;
                      font-weight: 600;
                      cursor: pointer;
                      &:focus-visible {
                        outline: 2px solid ${Color.logoBlue()};
                        outline-offset: 2px;
                      }
                      @media (hover: hover) and (pointer: fine) {
                        &:hover {
                          background: ${Color.highlightGray(0.75)};
                        }
                      }
                      @media (pointer: coarse) {
                        min-height: 44px;
                      }
                    }
                  `}
                >
                  <span>No recent messages in {activeRegionLabel}.</span>
                  {onClearPlayerRegion ? (
                    <button type="button" onClick={onClearPlayerRegion}>
                      Show all regions
                    </button>
                  ) : null}
                </div>
              )}
          </>
        )}
      </div>
    </ErrorBoundary>
  );

  async function handleLoadPinHistory(direction: 'older' | 'newer') {
    if (!pins?.history || pins.historyLoading) return;
    // The controller captures the scroll anchor right before it commits the
    // page, so scrolling during the request is never undone.
    await pins.loadHistory(direction);
  }
  // Remember the first visible message's position so the layout effect can
  // restore it after the pin window changes (pagination, in-place refresh).
  function capturePinScrollAnchor() {
    const container = MessagesRef.current;
    if (container && pins?.history) {
      const bounds = container.getBoundingClientRect();
      const visible = pins.history.messages
        .map((message) => ({
          id: Number(message.id),
          bounds: MessagesDomRef.current[message.id]?.getBoundingClientRect()
        }))
        .filter(
          (row) =>
            row.bounds?.bottom > bounds.top && row.bounds?.top < bounds.bottom
        )
        .sort((a, b) => a.bounds.top - b.bounds.top)[0];
      pinScrollAnchor.current = visible
        ? { id: visible.id, top: visible.bounds.top }
        : null;
    }
  }
  function handleShowDeleteModal({
    fileName,
    filePath,
    messageId
  }: {
    fileName: string;
    filePath: string;
    messageId: number;
  }) {
    onSetDeleteModal({
      shown: true,
      fileName,
      filePath,
      messageId
    });
  }
}

// Newest first, as stored. A message that is listed twice shows once.
function pickMessages(
  messageIds: readonly any[],
  messagesObj: Record<string, any>
): any[] {
  return [...new Set(messageIds)]
    .map((messageId) => messagesObj[messageId])
    .filter(Boolean);
}
