import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import CreateNewChat from './Modals/CreateNewChat';
import LeftMenu from './LeftMenu';
import RightMenu from './RightMenu';
import Body from './Body';
import ChatPinsProvider from './Pins';
import Loading from '~/components/Loading';
import InvalidPage from '~/components/InvalidPage';
import Button from '~/components/Button';
import PleaseLogIn from './PleaseLogIn';
import LocalContext from './Context';
import LoadingBackground from './LoadingBackground';
import AICardModal from '~/components/Modals/AICardModal';
import queryString from 'query-string';
import {
  isNewerLive,
  noteLiveUpdate,
  olderSuggestionCursor,
  suggestionCardUpdates
} from '~/components/Build/ProjectChannel/channelMessages';
import { isMobile, isTablet, parseChannelPath } from '~/helpers';
import {
  SOCKET_BIND_ACK_TIMEOUT_MS,
  onSocketAuthReady,
  waitForSocketAuthReady
} from '~/helpers/socketAuthReady';
import { recordChatBootstrapEvent } from '~/helpers/chatBootstrapDebug';
import { stringIsEmpty } from '~/helpers/stringHelpers';
import useChatLastReadReconciler from '~/helpers/hooks/useChatLastReadReconciler';
import { useChatMembership } from '~/helpers/hooks/useChatMembership';
import { Color } from '~/constants/css';
import { aiCardScrollHeight, vocabScrollHeight } from '~/constants/state';
import { socket } from '~/constants/sockets/api';
import { emitLatestState } from '~/helpers/socketStateEmit';
import { chatPanelClass, chatWorkspaceClass } from './containers';
import { isChatUnavailable, unavailableChat } from '~/helpers/chatUnavailable';
import { formatPlayerRoomName } from '~/contexts/Chat/playerRooms';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  useAppContext,
  useContentContext,
  useInputContext,
  useNotiContext,
  useViewContext,
  useChatContext,
  useKeyContext
} from '~/contexts';
import {
  GENERAL_CHAT_ID,
  GENERAL_CHAT_PATH_ID,
  AI_CARD_CHAT_TYPE,
  TRADE_CHAT_TYPE,
  VOCAB_CHAT_TYPE,
  ZERO_TWINKLE_ID,
  CIEL_TWINKLE_ID
} from '~/constants/defaultValues';
import ErrorBoundary from '~/components/ErrorBoundary';
import useChatQuickAccessRefresh from '~/helpers/hooks/useChatQuickAccessRefresh';
import { emitAcceptedChatGroupMembership } from '~/helpers/chatGroupMembership';
import { enterRoutedTopic } from './topicRoute';
import { shareInFlight } from './inFlightRequests';
import { getChatTopicProjectionIds } from '~/helpers/chatTopicProjection';
import { SITE_NAME } from '~/constants/siteBrand';
import { followChatBottom } from './Body/MessagesContainer/helpers/followChatBottom';
import { ProjectChannelChatProvider } from '~/components/Build/ProjectChannel/ChatContext';
import type { ProjectChannelState } from '~/components/Build/ProjectChannel/types';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';

const loadingPromises: Record<string, Promise<any> | undefined> = {};
const deviceIsMobile = isMobile(navigator);
const deviceIsTablet = isTablet(navigator);

interface ChatSubchannel {
  id?: number | string;
  path?: string;
  loaded?: boolean;
  [key: string]: any;
}

export default function Main({
  chatOff,
  currentPathId = '',
  onFileUpload
}: {
  // a parent turned chats off: Word Master and AI Cards without the chat list
  chatOff?: boolean;
  currentPathId?: number | string;
  onFileUpload: (file: File) => void;
}) {
  const {
    subchannelPath,
    topicId
  }: {
    subchannelPath?: string;
    topicId?: string;
  } = useParams();
  const { search, pathname } = useLocation();
  const isMounted = useRef(true);
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const refreshChatQuickAccess = useChatQuickAccessRefresh();
  const lastChatPath = useKeyContext((v) => v.myState.lastChatPath);
  const navigate = useNavigate();
  const userObj = useAppContext((v) => v.user.state.userObj);
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { acceptInvitation, leaveChannel, membershipModal } = useChatMembership();
  const changeChannelOwner = useAppContext(
    (v) => v.requestHelpers.changeChannelOwner
  );
  const checkChatAccessible = useAppContext(
    (v) => v.requestHelpers.checkChatAccessible
  );
  const createNewChat = useAppContext((v) => v.requestHelpers.createNewChat);
  const deleteChatMessage = useAppContext(
    (v) => v.requestHelpers.deleteChatMessage
  );
  const editChannelSettings = useAppContext(
    (v) => v.requestHelpers.editChannelSettings
  );
  const editChatMessage = useAppContext(
    (v) => v.requestHelpers.editChatMessage
  );
  const hideChatAttachment = useAppContext(
    (v) => v.requestHelpers.hideChatAttachment
  );
  const hideChat = useAppContext((v) => v.requestHelpers.hideChat);
  const loadChatChannel = useAppContext(
    (v) => v.requestHelpers.loadChatChannel
  );
  const loadProjectChannelByChatId = useAppContext(
    (v) => v.requestHelpers.loadProjectChannelByChatId
  );
  const loadSubchannel = useAppContext((v) => v.requestHelpers.loadSubchannel);
  const loadChatSubject = useAppContext(
    (v) => v.requestHelpers.loadChatSubject
  );
  const loadMoreChatMessages = useAppContext(
    (v) => v.requestHelpers.loadMoreChatMessages
  );
  const loadRankings = useAppContext((v) => v.requestHelpers.loadRankings);
  const loadAICardFeeds = useAppContext(
    (v) => v.requestHelpers.loadAICardFeeds
  );
  const loadVocabularyFeeds = useAppContext(
    (v) => v.requestHelpers.loadVocabularyFeeds
  );
  const postChatReaction = useAppContext(
    (v) => v.requestHelpers.postChatReaction
  );
  const putFavoriteChannel = useAppContext(
    (v) => v.requestHelpers.putFavoriteChannel
  );
  const removeChatReaction = useAppContext(
    (v) => v.requestHelpers.removeChatReaction
  );
  const reloadChatSubject = useAppContext(
    (v) => v.requestHelpers.reloadChatSubject
  );
  const saveChatMessage = useAppContext(
    (v) => v.requestHelpers.saveChatMessage
  );
  const searchChatSubject = useAppContext(
    (v) => v.requestHelpers.searchChatSubject
  );
  const sendInvitationMessage = useAppContext(
    (v) => v.requestHelpers.sendInvitationMessage
  );
  const setChessMoveViewTimeStamp = useAppContext(
    (v) => v.requestHelpers.setChessMoveViewTimeStamp
  );
  const setOmokMoveViewTimeStamp = useAppContext(
    (v) => v.requestHelpers.setOmokMoveViewTimeStamp
  );
  const startNewDMChannel = useAppContext(
    (v) => v.requestHelpers.startNewDMChannel
  );
  const updateLastChannelId = useAppContext(
    (v) => v.requestHelpers.updateLastChannelId
  );
  const updateLastTopicId = useAppContext(
    (v) => v.requestHelpers.updateLastTopicId
  );
  const updateUserXP = useAppContext((v) => v.requestHelpers.updateUserXP);
  const updateUserCoins = useAppContext(
    (v) => v.requestHelpers.updateUserCoins
  );
  const uploadChatTopic = useAppContext(
    (v) => v.requestHelpers.uploadChatTopic
  );
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const updateCollectType = useAppContext(
    (v) => v.requestHelpers.updateCollectType
  );
  const onSetCollectType = useAppContext(
    (v) => v.user.actions.onSetCollectType
  );
  const onEnterComment = useInputContext((v) => v.actions.onEnterComment);
  const allFavoriteChannelIds = useChatContext(
    (v) => v.state.allFavoriteChannelIds
  );
  const chatType = useChatContext((v) => v.state.chatType);
  const chatStatus: {
    id: number;
    isOnline: boolean;
  }[] = useChatContext((v) => v.state.chatStatus);
  const chessModalShown = useChatContext((v) => v.state.chessModalShown);
  const omokModalShown = useChatContext((v) => v.state.omokModalShown);
  const aiCallChannelId = useChatContext((v) => v.state.aiCallChannelId);
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const onUpdateMessageSettings = useChatContext(
    (v) => v.actions.onUpdateMessageSettings
  );
  const channelsObjRef = useRef(channelsObj);
  channelsObjRef.current = channelsObj;
  const channelPathIdHash = useChatContext((v) => v.state.channelPathIdHash);
  const lastSubchannelPaths = useChatContext(
    (v) => v.state.lastSubchannelPaths
  );
  const channelOnCall = useChatContext((v) => v.state.channelOnCall);
  const creatingNewDMChannel = useChatContext(
    (v) => v.state.creatingNewDMChannel
  );
  const filesBeingUploaded = useChatContext((v) => v.state.filesBeingUploaded);
  const homeChannelIds = useChatContext((v) => v.state.homeChannelIds);
  const loadingVocabulary = useChatContext((v) => v.state.loadingVocabulary);
  const loadingAICardChat = useChatContext((v) => v.state.loadingAICardChat);
  const loaded = useChatContext((v) => v.state.loaded);
  const loadedForUserId = useChatContext((v) => v.state.loadedForUserId);
  const reconnecting = useChatContext((v) => v.state.reconnecting);
  const selectedChannelId = useChatContext((v) => v.state.selectedChannelId);
  const selectedSubchannelId = useChatContext(
    (v) => v.state.selectedSubchannelId
  );
  const subjectSearchResults = useChatContext(
    (v) => v.state.subjectSearchResults
  );
  const visitedChannelIds = useChatContext((v) => v.state.visitedChannelIds);
  const onSetWordleModalShown = useChatContext(
    (v) => v.actions.onSetWordleModalShown
  );
  const wordleModalShown = useChatContext((v) => v.state.wordleModalShown);
  const onAddBookmarkedMessage = useChatContext(
    (v) => v.actions.onAddBookmarkedMessage
  );
  const onClearSubjectSearchResults = useChatContext(
    (v) => v.actions.onClearSubjectSearchResults
  );
  const onCreateNewChannel = useChatContext(
    (v) => v.actions.onCreateNewChannel
  );
  const onSetOnlineUsers = useChatContext((v) => v.actions.onSetOnlineUsers);
  const onDeleteMessage = useChatContext((v) => v.actions.onDeleteMessage);
  const onEditChannelSettings = useChatContext(
    (v) => v.actions.onEditChannelSettings
  );
  const onEditMessage = useChatContext((v) => v.actions.onEditMessage);
  const onEnterChannelWithId = useChatContext(
    (v) => v.actions.onEnterChannelWithId
  );
  const onEnterEmptyChat = useChatContext((v) => v.actions.onEnterEmptyChat);
  const onSetIsSearchActive = useChatContext(
    (v) => v.actions.onSetIsSearchActive
  );
  const onUpdateLatestPathId = useChatContext(
    (v) => v.actions.onUpdateLatestPathId
  );
  const onHideAttachment = useChatContext((v) => v.actions.onHideAttachment);
  const onLeaveChannel = useChatContext((v) => v.actions.onLeaveChannel);
  const onLoadChatSubject = useChatContext((v) => v.actions.onLoadChatSubject);
  const onLoadMoreMessages = useChatContext(
    (v) => v.actions.onLoadMoreMessages
  );
  const onLoadVocabulary = useChatContext((v) => v.actions.onLoadVocabulary);
  const onLoadAICardChat = useChatContext((v) => v.actions.onLoadAICardChat);
  const onNotifyThatMemberLeftChannel = useChatContext(
    (v) => v.actions.onNotifyThatMemberLeftChannel
  );
  const onReceiveMessageOnDifferentChannel = useChatContext(
    (v) => v.actions.onReceiveMessageOnDifferentChannel
  );
  const onReloadChatSubject = useChatContext(
    (v) => v.actions.onReloadChatSubject
  );
  const onRemoveTempMessage = useChatContext(
    (v) => v.actions.onRemoveTempMessage
  );
  const onSeachChatMessages = useChatContext(
    (v) => v.actions.onSeachChatMessages
  );
  const onSaveMessage = useChatContext((v) => v.actions.onSaveMessage);
  const onCreateNewDMChannel = useChatContext(
    (v) => v.actions.onCreateNewDMChannel
  );
  const onSetChessModalShown = useChatContext(
    (v) => v.actions.onSetChessModalShown
  );
  const onSetOmokModalShown = useChatContext(
    (v) => v.actions.onSetOmokModalShown
  );
  const onSetChessTarget = useChatContext((v) => v.actions.onSetChessTarget);
  const onSetIsRespondingToSubject = useChatContext(
    (v) => v.actions.onSetIsRespondingToSubject
  );
  const onSetLoadingVocabulary = useChatContext(
    (v) => v.actions.onSetLoadingVocabulary
  );
  const onSetLoadingAICardChat = useChatContext(
    (v) => v.actions.onSetLoadingAICardChat
  );
  const onSetChannelState = useChatContext((v) => v.actions.onSetChannelState);
  const onEnterTopic = useChatContext((v) => v.actions.onEnterTopic);
  const onSetMessageState = useChatContext((v) => v.actions.onSetMessageState);
  const onSetChessGameState = useChatContext(
    (v) => v.actions.onSetChessGameState
  );
  const onSetCreatingNewDMChannel = useChatContext(
    (v) => v.actions.onSetCreatingNewDMChannel
  );
  const onSetReplyTarget = useChatContext((v) => v.actions.onSetReplyTarget);
  const onSetSubchannel = useChatContext((v) => v.actions.onSetSubchannel);
  const onShowIncoming = useChatContext((v) => v.actions.onShowIncoming);
  const onSubmitMessage = useChatContext((v) => v.actions.onSubmitMessage);
  const onSearchChatSubject = useChatContext(
    (v) => v.actions.onSearchChatSubject
  );
  const onTrimMessages = useChatContext((v) => v.actions.onTrimMessages);
  const onTrimSubchannelMessages = useChatContext(
    (v) => v.actions.onTrimSubchannelMessages
  );
  const onUpdateChannelPathIdHash = useChatContext(
    (v) => v.actions.onUpdateChannelPathIdHash
  );
  const onUpdateVisitedChannel = useChatContext(
    (v) => v.actions.onUpdateVisitedChannel
  );
  const { reconcileChannelLastRead, reconcileSubchannelLastRead } =
    useChatLastReadReconciler();
  const onUpdateChatType = useChatContext((v) => v.actions.onUpdateChatType);
  const onUpdateLastChessMessageId = useChatContext(
    (v) => v.actions.onUpdateLastChessMessageId
  );
  const onUpdateLastChessMoveViewerId = useChatContext(
    (v) => v.actions.onUpdateLastChessMoveViewerId
  );
  const onUpdateRecentChessMessage = useChatContext(
    (v) => v.actions.onUpdateRecentChessMessage
  );
  const onUpdateLastOmokMessageId = useChatContext(
    (v) => v.actions.onUpdateLastOmokMessageId
  );
  const onUpdateLastOmokMoveViewerId = useChatContext(
    (v) => v.actions.onUpdateLastOmokMoveViewerId
  );
  const onUpdateRecentOmokMessage = useChatContext(
    (v) => v.actions.onUpdateRecentOmokMessage
  );
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const onUploadChatTopic = useChatContext((v) => v.actions.onUploadChatTopic);

  const onSetEmbeddedUrl = useContentContext((v) => v.actions.onSetEmbeddedUrl);
  const onSetActualDescription = useContentContext(
    (v) => v.actions.onSetActualDescription
  );
  const onSetActualTitle = useContentContext((v) => v.actions.onSetActualTitle);
  const onSetMediaStarted = useContentContext(
    (v) => v.actions.onSetMediaStarted
  );
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const onSetSiteUrl = useContentContext((v) => v.actions.onSetSiteUrl);
  const onSetThumbUrl = useContentContext((v) => v.actions.onSetThumbUrl);

  const pageVisible = useViewContext((v) => v.state.pageVisible);
  const allRanks = useNotiContext((v) => v.state.allRanks);
  const socketConnected = useNotiContext((v) => v.state.socketConnected);
  const onGetRanks = useNotiContext((v) => v.actions.onGetRanks);
  const [aiCardModalCardId, setAICardModalCardId] = useState<number | null>(
    null
  );
  const [creatingChat, setCreatingChat] = useState(false);
  const [checkingPath, setCheckingPath] = useState<number>();
  const creatingChatRequest = useRef(false);
  const [createNewChatModalShown, setCreateNewChatModalShown] = useState(
    () => new URLSearchParams(search).get('createGroup') === '1'
  );
  useEffect(() => {
    if (new URLSearchParams(search).get('createGroup') === '1') setCreateNewChatModalShown(true);
  }, [search]);
  const [topicSelectorModalShown, setTopicSelectorModalShown] = useState(false);
  const userIdRef = useRef(userId);
  const usernameRef = useRef(username);
  const profilePicUrlRef = useRef(profilePicUrl);
  const prevPathId: React.RefObject<any> = useRef('');
  const currentPathIdRef = useRef(currentPathId);
  const MessagesRef: React.RefObject<any> = useRef(null);
  const currentSelectedChannelIdRef = useRef(selectedChannelId);
  const prevTopicId = useRef(topicId);
  const prevRoutedUserId = useRef<number | null>(userId || null);
  const activeParamsRef = useRef({
    pathId: currentPathId,
    subchannelPath,
    topicId
  });
  const currentChannel: {
    id: number;
    pathId: number | string;
    members: any[];
    subchannelObj: {
      [key: string]: ChatSubchannel;
    };
    theme: string;
    subchannelIds: number[];
    twoPeople: boolean;
    selectedTab?: string;
    selectedTopicId?: number;
    featuredTopicId?: number;
  } = useMemo(
    () => channelsObj[selectedChannelId] || {},
    [channelsObj, selectedChannelId]
  );
  const currentChannelIdForProject = Number(currentChannel?.id || 0);
  const currentSubchannelIdForProject = Number(selectedSubchannelId || 0);
  const routedId =
    Number(currentPathId) > 0 ? parseChannelPath(currentPathId) : 0;
  const channelUnavailable = !!channelsObj[selectedChannelId]?.channelUnavailable;
  const checkingAccess =
    routedId > 0 &&
    (routedId !== selectedChannelId || checkingPath === routedId);
  const hideConversation = !chatType && (checkingAccess || channelUnavailable);
  const canHaveProjectChannel =
    !chatType &&
    currentChannelIdForProject > 0 &&
    currentChannelIdForProject !== GENERAL_CHAT_ID &&
    !currentChannel?.twoPeople;
  const [linkedProjectChannel, setLinkedProjectChannel] =
    useState<ProjectChannelState | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLinkedProjectChannel(null);
    if (!canHaveProjectChannel || !loadProjectChannelByChatId) {
      return;
    }
    let lastTurn = 0;
    let shownTurn = 0;
    const live = new Map<number, number>();
    const noteLive = (payload: any) => noteLiveUpdate(live, payload, lastTurn);
    const load = async (reconnecting: boolean, retriesLeft = 2) => {
      const turn = ++lastTurn;
      const target = {
        channelId: currentChannelIdForProject,
        subchannelId: currentSubchannelIdForProject
      };
      let next: ProjectChannelState | null = null;
      const cards: ProjectChannelState['messages'] = [];
      try {
        const data = await loadProjectChannelByChatId(target);
        if (data?.link && data.build) next = data;
        if (cancelled || turn < shownTurn) return;
        // This replaces what the socket already showed, so an answer that was
        // overtaken on its way is asked for again.
        if (
          reconnecting &&
          retriesLeft > 0 &&
          next?.messages.some((message) => isNewerLive(live, message.id, turn))
        ) {
          void load(true, retriesLeft - 1);
          return;
        }
        shownTurn = turn;
        setLinkedProjectChannel(next);
        cards.push(...(next?.messages || []));
        // Suggested changes are only in Main.
        const beforeMessageId =
          reconnecting && next && !target.subchannelId
            ? olderSuggestionCursor(
                next.messages,
                channelsObjRef.current[target.channelId]?.messagesObj
              )
            : 0;
        if (next && beforeMessageId) {
          const older = await loadProjectChannelByChatId({
            ...target,
            beforeMessageId,
            limit: 80
          }).catch(() => null);
          cards.push(...(older?.messages || []));
        }
      } catch {
        return;
      }
      // An older answer that comes back late must not undo a newer one.
      if (cancelled || turn < shownTurn) return;
      suggestionCardUpdates(
        target.channelId,
        cards.filter((card) => !isNewerLive(live, card.id, turn))
      ).forEach(onUpdateMessageSettings);
    };
    socket.on('project_channel_message_updated', noteLive);
    void load(false);
    // Replies that finished while this tab was offline sent no update here.
    const stopListening = onSocketAuthReady(() => void load(true));
    return () => {
      cancelled = true;
      socket.off('project_channel_message_updated', noteLive);
      stopListening();
    };
  }, [
    canHaveProjectChannel,
    currentChannelIdForProject,
    currentSubchannelIdForProject,
    loadProjectChannelByChatId,
    onUpdateMessageSettings
  ]);

  const matchingLinkedProjectChannel =
    linkedProjectChannel?.link &&
    Number(linkedProjectChannel.link.channelId) === currentChannelIdForProject
      ? linkedProjectChannel
      : null;
  const chatReadyForCurrentUser =
    !!userId && loaded && loadedForUserId === userId;
  const prevSubchannelPath = useRef(subchannelPath);
  const loaderGateSignatureRef = useRef('');

  const wordleModalShownRef = useRef(false);
  const saveScrollPositionForAllRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    wordleModalShownRef.current = wordleModalShown;
  }, [wordleModalShown]);

  useEffect(() => {
    activeParamsRef.current = {
      pathId: currentPathId,
      subchannelPath,
      topicId
    };
  }, [currentPathId, subchannelPath, topicId]);

  useEffect(() => {
    const gateDetails = {
      userId: userId || null,
      loaded,
      loadedForUserId: loadedForUserId || null,
      reconnecting,
      selectedChannelId: selectedChannelId || null,
      currentPathId: currentPathId || null,
      pathname,
      chatReadyForCurrentUser,
      loaderVisible: !!userId && !chatReadyForCurrentUser
    };
    const gateSignature = JSON.stringify(gateDetails);
    if (loaderGateSignatureRef.current === gateSignature) return;
    loaderGateSignatureRef.current = gateSignature;
    recordChatBootstrapEvent('chat-loader-gate', gateDetails);
  }, [
    chatReadyForCurrentUser,
    currentPathId,
    loaded,
    loadedForUserId,
    pathname,
    reconnecting,
    selectedChannelId,
    userId
  ]);

  useEffect(() => {
    const { cardId } = queryString.parse(search);
    if (cardId) {
      setAICardModalCardId(Number(cardId));
    } else {
      setAICardModalCardId(null);
    }
  }, [search]);

  useEffect(() => {
    return function cleanUp() {
      if (wordleModalShownRef.current) {
        onSetWordleModalShown(false);
      }
      onSetChessModalShown(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (
      userId &&
      (chatType === VOCAB_CHAT_TYPE || chatType === AI_CARD_CHAT_TYPE)
    ) {
      updateCollectType(chatType);
      onSetCollectType(chatType);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatType, userId]);

  useEffect(() => {
    // A mounted Chat route is not proof that its messages were seen. Mobile
    // Safari keeps the route mounted while the tab/app is hidden, so only a
    // visible scope may advance the canonical read watermark. Including
    // visibility in this effect also makes returning to the same group perform
    // the acknowledgement that a path/channel-only effect would skip.
    if (!pageVisible || !chatReadyForCurrentUser || !selectedChannelId || channelUnavailable)
      return;
    const routedChannelId =
      currentPathId && !isNaN(Number(currentPathId))
        ? parseChannelPath(currentPathId)
        : 0;
    if (routedChannelId !== selectedChannelId) return;

    if (subchannelPath) {
      if (!selectedSubchannelId) return;
      void reconcileSubchannelLastRead({
        channelId: selectedChannelId,
        subchannelId: selectedSubchannelId
      });
      return;
    }

    // selectedSubchannelId is synchronized from the routed path. Wait for an
    // old subchannel selection to clear before marking Main as read.
    if (selectedSubchannelId) return;
    void reconcileChannelLastRead(selectedChannelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    chatReadyForCurrentUser,
    channelUnavailable,
    currentPathId,
    pageVisible,
    selectedChannelId,
    selectedSubchannelId,
    subchannelPath
  ]);

  useEffect(() => {
    if (currentPathId && !isNaN(Number(currentPathId))) {
      const channelId = parseChannelPath(currentPathId);
      if (currentSelectedChannelIdRef.current !== channelId) {
        onUpdateSelectedChannelId(channelId);
      }
    }
    currentPathIdRef.current = currentPathId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPathId]);

  const isUsingCollect = useMemo(() => {
    return (
      currentPathId === VOCAB_CHAT_TYPE ||
      currentPathId === AI_CARD_CHAT_TYPE ||
      currentPathId === TRADE_CHAT_TYPE
    );
  }, [currentPathId]);

  const isUsingCollectRef = useRef(isUsingCollect);

  useEffect(() => {
    if (!userId) {
      prevRoutedUserId.current = null;
    }
  }, [userId]);

  useEffect(() => {
    isUsingCollectRef.current = !!isUsingCollect;
    if (isUsingCollect && userId) {
      prevRoutedUserId.current = userId || null;
      prevPathId.current = currentPathId;
      prevSubchannelPath.current = '';
      onUpdateLatestPathId(null);
      if (currentPathId === VOCAB_CHAT_TYPE) {
        handleEnterVocabulary();
      } else if (currentPathId === TRADE_CHAT_TYPE) {
        handleEnterTrade();
      } else {
        handleEnterAICardChat();
      }
    } else {
      const numberedPathId = Number(currentPathId);
      if (numberedPathId) {
        onUpdateLatestPathId(Number(currentPathId));
      }
      if (!stringIsEmpty(currentPathId as string)) {
        onUpdateChatType(null);
      }
      if (currentPathId === 'new') {
        prevRoutedUserId.current = userId || null;
        prevPathId.current = currentPathId;
        prevSubchannelPath.current = '';
        if (homeChannelIds.includes(0)) {
          onEnterEmptyChat();
        } else {
          navigate(`/chat`, { replace: true });
        }
      } else if (
        ((currentPathId &&
          Number(currentPathId) !== Number(prevPathId.current)) ||
          (subchannelPath && subchannelPath !== prevSubchannelPath.current) ||
          topicId !== prevTopicId.current ||
          userId !== prevRoutedUserId.current) &&
        userId &&
        chatReadyForCurrentUser
      ) {
        const isChannelChange =
          Number(currentPathId) !== Number(prevPathId.current);
        prevRoutedUserId.current = userId || null;
        prevPathId.current = currentPathId;
        prevSubchannelPath.current = subchannelPath || '';
        prevTopicId.current = topicId;
        handleChannelEnter({
          pathId: currentPathId,
          subchannelPath,
          topicId,
          isChannelChange
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isUsingCollect,
    chatReadyForCurrentUser,
    subchannelPath,
    lastChatPath,
    navigate,
    userId,
    selectedSubchannelId,
    topicId,
    currentPathId
  ]);

  useEffect(() => {
    currentSelectedChannelIdRef.current = selectedChannelId;
  }, [selectedChannelId]);

  useEffect(() => {
    if (
      chatReadyForCurrentUser &&
      !prevPathId.current &&
      !isNaN(currentChannel.pathId as number) &&
      Number(currentChannel.pathId) !== Number(currentPathId)
    ) {
      navigate(`/chat/${currentChannel.pathId}`, { replace: true });
    }
  }, [chatReadyForCurrentUser, currentPathId, currentChannel.pathId, navigate]);

  useEffect(() => {
    if (
      chatType === VOCAB_CHAT_TYPE &&
      !prevPathId.current &&
      !!currentPathId &&
      currentPathId !== VOCAB_CHAT_TYPE
    ) {
      navigate(`/chat/${VOCAB_CHAT_TYPE}`, { replace: true });
    } else if (
      chatType === AI_CARD_CHAT_TYPE &&
      !prevPathId.current &&
      !!currentPathId &&
      currentPathId !== AI_CARD_CHAT_TYPE
    ) {
      navigate(`/chat/${AI_CARD_CHAT_TYPE}`, { replace: true });
    } else if (
      chatType === TRADE_CHAT_TYPE &&
      !prevPathId.current &&
      !!currentPathId &&
      currentPathId !== TRADE_CHAT_TYPE
    ) {
      navigate(`/chat/${TRADE_CHAT_TYPE}`, { replace: true });
    }
  }, [chatType, currentPathId, navigate]);

  useEffect(() => {
    if (!currentPathId) {
      if (chatType === VOCAB_CHAT_TYPE) {
        prevPathId.current = VOCAB_CHAT_TYPE;
        navigate(`/chat/${VOCAB_CHAT_TYPE}`, { replace: true });
      } else if (chatType === AI_CARD_CHAT_TYPE) {
        prevPathId.current = AI_CARD_CHAT_TYPE;
        navigate(`/chat/${AI_CARD_CHAT_TYPE}`, { replace: true });
      } else if (chatType === TRADE_CHAT_TYPE) {
        prevPathId.current = TRADE_CHAT_TYPE;
        navigate(`/chat/${TRADE_CHAT_TYPE}`, { replace: true });
      } else if (
        chatReadyForCurrentUser &&
        !isNaN(currentChannel.pathId as number)
      ) {
        prevPathId.current = currentChannel.pathId;
        navigate(`/chat/${currentChannel.pathId}`, { replace: true });
      } else if (userId && !chatReadyForCurrentUser) {
        return;
      } else {
        const fallbackChatPath =
          lastChatPath && lastChatPath !== '/'
            ? lastChatPath
            : `/${GENERAL_CHAT_PATH_ID}`;
        prevPathId.current = fallbackChatPath.slice(1);
        navigate(`/chat${fallbackChatPath}`, { replace: true });
      }
    }
  }, [
    chatType,
    chatReadyForCurrentUser,
    currentChannel.pathId,
    currentPathId,
    lastChatPath,
    navigate,
    pathname,
    subchannelPath,
    userId
  ]);

  useEffect(() => {
    userIdRef.current = userId;
  }, [userId]);

  useEffect(() => {
    usernameRef.current = username;
  }, [username]);

  useEffect(() => {
    profilePicUrlRef.current = profilePicUrl;
  }, [profilePicUrl]);

  const handleRegisterSaveScrollPositionForAll = useCallback(
    (saveFunction: (() => void) | null) => {
      saveScrollPositionForAllRef.current = saveFunction;
    },
    []
  );

  const handleSaveScrollPositionForAll = useCallback(() => {
    saveScrollPositionForAllRef.current?.();
  }, []);

  const handleEnterVocabulary = useCallback(async () => {
    if (chatType === VOCAB_CHAT_TYPE) return;
    onUpdateChatType(VOCAB_CHAT_TYPE);
    vocabScrollHeight.current = 0;
    onSetLoadingVocabulary(true);

    const maxRetries = 3;
    const retryCooldown = 1000;
    let success = false;

    await retryLoadVocabulary();

    async function retryLoadVocabulary(retryCount = 0) {
      try {
        const {
          vocabFeeds,
          wordsObj,
          collectorRankings,
          monthlyVocabRankings,
          yearlyVocabRankings,
          currentYear,
          currentMonth
        } = await loadVocabularyFeeds();
        if (currentPathIdRef.current === VOCAB_CHAT_TYPE) {
          onLoadVocabulary({
            vocabFeeds,
            wordsObj,
            collectorRankings,
            monthlyVocabRankings,
            yearlyVocabRankings,
            currentYear,
            currentMonth
          });
        }
        success = true;
      } catch (error) {
        if (retryCount < maxRetries) {
          console.error(
            `Attempt ${retryCount + 1} failed, retrying in ${
              retryCooldown / 1000
            } seconds...`,
            error
          );
          await new Promise((resolve) => setTimeout(resolve, retryCooldown));
          return retryLoadVocabulary(retryCount + 1);
        } else {
          console.error('All attempts failed:', error);
        }
      } finally {
        if (success || retryCount >= maxRetries) {
          onSetLoadingVocabulary(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatType]);

  const handleEnterTrade = useCallback(() => {
    if (chatType === TRADE_CHAT_TYPE) return;
    onUpdateChatType(TRADE_CHAT_TYPE);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatType]);

  const handleEnterAICardChat = useCallback(async () => {
    if (chatType === AI_CARD_CHAT_TYPE) return;
    onUpdateChatType(AI_CARD_CHAT_TYPE);
    aiCardScrollHeight.current = 0;
    onSetLoadingAICardChat(true);

    const maxRetries = 3;
    const retryCooldown = 1000;
    let success = false;

    await retryLoadAICardChat();

    async function retryLoadAICardChat(retryCount = 0) {
      try {
        const {
          cardFeeds,
          cardObj,
          loadMoreShown,
          mostRecentOfferTimeStamp,
          numCardSummonedToday
        } = await loadAICardFeeds();
        if (currentPathIdRef.current === AI_CARD_CHAT_TYPE) {
          onLoadAICardChat({
            cardFeeds,
            cardObj,
            loadMoreShown,
            mostRecentOfferTimeStamp,
            numCardSummonedToday
          });
        }
        success = true;
      } catch (error) {
        if (retryCount < maxRetries) {
          console.error(
            `Attempt ${retryCount + 1} failed, retrying in ${
              retryCooldown / 1000
            } seconds...`,
            error
          );
          await new Promise((resolve) => setTimeout(resolve, retryCooldown));
          return retryLoadAICardChat(retryCount + 1);
        } else {
          console.error('All attempts failed:', error);
        }
      } finally {
        if (success || retryCount >= maxRetries) {
          onSetLoadingAICardChat(false);
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatType]);

  const partner = useMemo(() => {
    return currentChannel?.twoPeople
      ? currentChannel?.members?.filter(
          (member) => Number(member.id) !== userId
        )?.[0]
      : null;
  }, [currentChannel?.members, currentChannel?.twoPeople, userId]);

  const isAIChat = useMemo(() => {
    return partner?.id === ZERO_TWINKLE_ID || partner?.id === CIEL_TWINKLE_ID;
  }, [partner?.id]);

  const currentChannelName = useMemo(() => {
    if (partner?.username) return partner.username;
    const ch = channelsObj[selectedChannelId];
    return ch?.playerWorld
      ? formatPlayerRoomName(ch.playerWorld, ch.channelName)
      : ch?.channelName;
  }, [partner, channelsObj, selectedChannelId]);

  // Which chat the user has open (channel, who it is with, which section),
  // for Zero and Ciel; never message contents or a game board.
  useAgentScreenState(
    'chat',
    selectedChannelId || chatType
      ? {
          channelId: selectedChannelId || null,
          pathId: currentChannel?.pathId ?? null,
          channelName: currentChannelName
            ? String(currentChannelName).slice(0, 500)
            : null,
          isDirectMessage: !!currentChannel?.twoPeople,
          isAIChat,
          chatType: chatType || 'default',
          subchannelPath: subchannelPath || null
        }
      : null,
    { background: true }
  );

  useEffect(() => {
    socket.on('member_left', handleMemberLeft);

    async function handleMemberLeft({
      channelId,
      leaver
    }: {
      channelId: number;
      leaver: {
        userId: number;
        username: string;
        profilePicUrl: string;
      };
    }) {
      if (
        pageVisible &&
        channelId === selectedChannelId &&
        !selectedSubchannelId
      ) {
        void reconcileChannelLastRead(channelId);
      }
      const { userId, username, profilePicUrl } = leaver;
      onNotifyThatMemberLeftChannel({
        channelId,
        userId,
        username,
        profilePicUrl
      });
    }

    return function cleanUp() {
      socket.off('member_left', handleMemberLeft);
    };
  });

  useEffect(() => {
    emitLatestState(socket, 'change_away_status', pageVisible);
    return function cleanUp() {
      if (selectedChannelId) {
        if (selectedSubchannelId) {
          onTrimSubchannelMessages({
            channelId: selectedChannelId,
            subchannelId: selectedSubchannelId
          });
        } else {
          onTrimMessages(selectedChannelId);
        }
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedSubchannelId, selectedChannelId]);

  const currentOnlineUsers = useMemo(() => {
    const result: any = {};
    for (const user of Object.values(chatStatus)) {
      if (user?.isOnline) {
        result[user.id] = user;
      }
    }
    return result;
  }, [chatStatus]);

  // Also re-runs on reconnect, not just on channel change: the channel's call
  // data and - for General - the recent-offline list are only refreshed here,
  // and both go stale while the socket is down. The app-wide presence snapshot
  // taken at bind time reconciles who is online but carries no lastActive, so
  // without this the members who went offline during the disconnect would be
  // dropped from the online list without ever showing up as recently offline.
  useEffect(() => {
    if (!chatReadyForCurrentUser || !selectedChannelId || !socketConnected || channelUnavailable) {
      return;
    }
    const requestUserId = Number(userId || 0);
    const requestChannelId = Number(selectedChannelId);
    if (!requestUserId || !requestChannelId) return;
    let canceled = false;
    // The server answers check_online_users as the bound user, so this has to
    // wait for the bind that follows a reconnect; an unbound request fails the
    // channel access check and comes back empty. The wait matches the bind
    // acknowledgement deadline - a bind that never lands disconnects the
    // socket, which re-runs this effect on the next connect.
    waitForSocketAuthReady(requestUserId, SOCKET_BIND_ACK_TIMEOUT_MS)
      .then(() => {
        if (
          canceled ||
          Number(userIdRef.current || 0) !== requestUserId ||
          Number(currentSelectedChannelIdRef.current || 0) !== requestChannelId
        ) {
          return;
        }
        socket.emit('join_chat_group', requestChannelId);
        const requestedAt = Date.now();
        socket.emit(
          'check_online_users',
          requestChannelId,
          ({ channelId, onlineUsers, recentOfflineUsers }: any) => {
            if (
              canceled ||
              Number(userIdRef.current || 0) !== requestUserId ||
              Number(currentSelectedChannelIdRef.current || 0) !==
                requestChannelId ||
              Number(channelId) !== requestChannelId
            ) {
              return;
            }
            onSetOnlineUsers({
              userId: requestUserId,
              onlineUsers,
              recentOfflineUsers,
              requestedAt
            });
          }
        );
      })
      .catch(() => {});
    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatReadyForCurrentUser, selectedChannelId, socketConnected, userId, channelUnavailable]);

  const handleCreateNewChannel = useCallback(
    async ({
      userId,
      channelName,
      isClosed,
      isPublic = false,
      canApply
    }: {
      userId: number;
      channelName: string;
      isClosed: boolean;
      isPublic?: boolean;
      canApply?: () => boolean;
    }) => {
      if (creatingChatRequest.current) return;
      creatingChatRequest.current = true;
      setCreatingChat(true);
      try {
        const created = await createNewChat({
          userId,
          channelName,
          isClosed,
          isPublic
        });
        const { message, members, pathId, favoriteState } = created;
        if (!isMounted.current || Number(userIdRef.current) !== Number(userId) || canApply?.() === false) return;
        // The server's canonical flags win over what the form sent. A worker
        // from before public groups omits them (and ignores isPublic): the
        // channel is stored as private, never as the requested state, until
        // its detail confirms the real flags.
        const confirmed =
          typeof created?.isPublic === 'boolean' &&
          typeof created?.isClosed === 'boolean';
        onCreateNewChannel({
          userId,
          message,
          isClosed: typeof created?.isClosed === 'boolean' ? created.isClosed : isClosed,
          isPublic: typeof created?.isPublic === 'boolean' ? created.isPublic : false,
          members,
          pathId,
          favoriteState
        });
        if (!confirmed) {
          void hydrateCreatedChannelVisibility(message.channelId, userId);
        }
        socket.emit('join_chat_group', message.channelId);
        navigate(`/chat/${pathId}`);
        setCreateNewChatModalShown(false);
      } finally {
        creatingChatRequest.current = false;
        if (isMounted.current) setCreatingChat(false);
      }

      async function hydrateCreatedChannelVisibility(
        channelId: number,
        requestUserId: number
      ) {
        try {
          const data = await loadChatChannel({
            channelId,
            skipUpdateChannelId: true
          });
          const channel = data?.channel;
          if (
            !isMounted.current ||
            Number(userIdRef.current) !== Number(requestUserId) ||
            !channel ||
            Number(channel.id) !== Number(channelId)
          ) {
            return;
          }
          onSetChannelState({
            channelId,
            newState: {
              isPublic: Boolean(channel.isPublic),
              isClosed: Boolean(channel.isClosed)
            }
          });
        } catch {
          // Opening the channel loads its detail again.
        }
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const displayedThemeColor = useMemo(() => {
    if (currentChannel.theme) {
      return currentChannel.theme;
    }
    if (
      selectedChannelId === GENERAL_CHAT_ID ||
      currentChannel?.twoPeople ||
      isUsingCollect
    ) {
      return profileTheme;
    }
    return 'logoBlue';
  }, [
    currentChannel.theme,
    currentChannel?.twoPeople,
    isUsingCollect,
    profileTheme,
    selectedChannelId
  ]);

  useEffect(() => {
    isMounted.current = true;
    return function cleanUp() {
      isMounted.current = false;
    };
  }, []);

  return (
    <LocalContext.Provider
      value={{
        actions: {
          onClearSubjectSearchResults,
          onDeleteMessage,
          onAddBookmarkedMessage,
          onEditChannelSettings,
          onEditMessage,
          onEnterChannelWithId,
          onEnterComment,
          onGetRanks,
          onHideAttachment,
          onLeaveChannel,
          onLoadChatSubject,
          onLoadMoreMessages,
          onReceiveMessageOnDifferentChannel,
          onReloadChatSubject,
          refreshChatQuickAccess,
          onRemoveTempMessage,
          onSaveMessage,
          onSearchChatSubject,
          onCreateNewDMChannel,
          onSeachChatMessages,
          onSetActualDescription,
          onSetActualTitle,
          onSetChessModalShown,
          onSetOmokModalShown,
          onSetChessGameState,
          onSetChessTarget,
          onSetCreatingNewDMChannel,
          onSetEmbeddedUrl,
          onSetIsEditing,
          onSetIsRespondingToSubject,
          onSetIsSearchActive,
          onSetMediaStarted,
          onSetMessageState,
          onRegisterSaveScrollPositionForAll:
            handleRegisterSaveScrollPositionForAll,
          onSaveScrollPositionForAll: handleSaveScrollPositionForAll,
          onSetReplyTarget,
          onSetSiteUrl,
          onSetThumbUrl,
          onSetUserState,
          onSetWordleModalShown,
          onShowIncoming,
          onSubmitMessage,
          onUpdateLastChessMessageId,
          onUpdateLastChessMoveViewerId,
          onUpdateRecentChessMessage,
          onUpdateLastOmokMessageId,
          onUpdateLastOmokMoveViewerId,
          onUpdateRecentOmokMessage,
          onUploadChatTopic,
          onUpdateChannelPathIdHash
        },
        requests: {
          acceptInvitation,
          changeChannelOwner,
          deleteChatMessage,
          editChatMessage,
          editChannelSettings,
          hideChatAttachment,
          hideChat,
          leaveChannel,
          loadChatChannel,
          loadMoreChatMessages,
          loadChatSubject,
          loadRankings,
          parseChannelPath,
          postChatReaction,
          putFavoriteChannel,
          removeChatReaction,
          reloadChatSubject,
          saveChatMessage,
          searchChatSubject,
          sendInvitationMessage,
          setChessMoveViewTimeStamp,
          setOmokMoveViewTimeStamp,
          startNewDMChannel,
          updateUserCoins,
          updateUserXP,
          uploadChatTopic,
          uploadThumb
        },
        state: {
          aiCallChannelId,
          allFavoriteChannelIds,
          allRanks,
          channelOnCall,
          channelPathIdHash,
          chatType,
          chatStatus,
          chessModalShown,
          omokModalShown,
          creatingNewDMChannel,
          filesBeingUploaded,
          lastSubchannelPaths,
          loadingAICardChat,
          loadingVocabulary,
          reconnecting,
          selectedChannelId,
          socketConnected,
          subjectSearchResults,
          userObj,
          wordleModalShown
        },
        onFileUpload
      }}
    >
      <ErrorBoundary componentPath="Chat/Main">
        {membershipModal}
        {userId ? (
          chatReadyForCurrentUser ? (
            <ChatPinsProvider
              channelId={chatType ? 0 : Number(selectedChannelId || 0)}
              subchannelId={Number(selectedSubchannelId || 0)}
              topicId={
                currentChannel.selectedTab === 'topic'
                  ? Number(currentChannel.selectedTopicId || currentChannel.featuredTopicId || 0)
                  : 0
              }
            >
              <ProjectChannelChatProvider
                initialState={matchingLinkedProjectChannel}
                activeSubchannelId={currentSubchannelIdForProject}
                onUnlinked={() => setLinkedProjectChannel(null)}
              >
                <div
                  data-chat-workspace
                  data-trade-full-pane={
                    chatType === TRADE_CHAT_TYPE ? 'true' : undefined
                  }
                  className={chatWorkspaceClass}
                >
                {createNewChatModalShown && (
                  <CreateNewChat
                    creatingChat={creatingChat}
                    onHide={() => setCreateNewChatModalShown(false)}
                    onDone={handleCreateNewChannel}
                  />
                )}
                {chatOff ? null : <LeftMenu
                  aiPersona={
                    partner?.id === CIEL_TWINKLE_ID
                      ? 'ciel'
                      : partner?.id === ZERO_TWINKLE_ID
                        ? 'zero'
                        : null
                  }
                  channelName={currentChannelName}
                  currentPathId={currentPathId}
                  currentChannel={currentChannel}
                  displayedThemeColor={displayedThemeColor}
                  isAIChat={isAIChat}
                  loadingVocabulary={loadingVocabulary}
                  loadingAICardChat={loadingAICardChat}
                  onNewButtonClick={() => setCreateNewChatModalShown(true)}
                  selectedChannelId={selectedChannelId}
                  subchannelIds={currentChannel.subchannelIds}
                  subchannelObj={currentChannel.subchannelObj}
                  subchannelPath={subchannelPath}
                  onSetTopicSelectorModalShown={setTopicSelectorModalShown}
                />}
                {hideConversation ? (
                  <div
                    data-chat-panel="conversation"
                    className={chatPanelClass}
                    style={{
                      flex: 1,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '1rem',
                      background: 'var(--tw-well, #f5f7fa)'
                    }}
                  >
                    {checkingAccess ? (
                      <Loading text="Opening chat…" />
                    ) : (
                      <InvalidPage
                        compact
                        title="Chat Unavailable"
                        text="This chat is unavailable."
                        role="status"
                        action={
                          <Button
                            onClick={() =>
                              handleChannelEnter({
                                pathId: currentPathId,
                                subchannelPath,
                                topicId,
                                isChannelChange: true
                              })
                            }
                          >
                            Try again
                          </Button>
                        }
                      />
                    )}
                  </div>
                ) : (
                  <Body
                    key={selectedChannelId}
                    displayedThemeColor={displayedThemeColor}
                    channelName={currentChannelName}
                    partner={partner}
                    currentChannel={currentChannel}
                    currentPathId={currentPathId}
                    subchannelId={selectedSubchannelId}
                    subchannelPath={subchannelPath}
                    topicSelectorModalShown={topicSelectorModalShown}
                    onScrollToBottom={handleScrollToBottom}
                    onSetTopicSelectorModalShown={setTopicSelectorModalShown}
                    isAICardModalShown={!!aiCardModalCardId}
                    MessagesRef={MessagesRef}
                    onSetAICardModalCardId={setAICardModalCardId}
                  />
                )}
                {!hideConversation && chatType !== TRADE_CHAT_TYPE && (
                  <RightMenu
                    channelOnCall={channelOnCall}
                    channelName={currentChannelName}
                    currentChannel={currentChannel}
                    currentOnlineUsers={currentOnlineUsers}
                    displayedThemeColor={displayedThemeColor}
                    isZeroChat={partner?.id === ZERO_TWINKLE_ID}
                    isCielChat={partner?.id === CIEL_TWINKLE_ID}
                    selectedChannelId={selectedChannelId}
                    onScrollToBottom={handleScrollToBottom}
                  />
                )}
                </div>
              </ProjectChannelChatProvider>
            </ChatPinsProvider>
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                position: 'relative'
              }}
            >
              <LoadingBackground />
              <div
                style={{
                  width: '100%',
                  height: 'CALC(100% - 5rem)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  zIndex: 2
                }}
              >
                <Loading
                  style={{
                    marginTop: '-10rem',
                    fontWeight: 'bold',
                    color: Color.black(),
                    textShadow: `2px 2px 4px ${Color.darkerGray(0.7)}`
                  }}
                  text={`Loading ${SITE_NAME} Chat...`}
                />
              </div>
            </div>
          )
        ) : (
          <PleaseLogIn />
        )}
        {aiCardModalCardId && (
          <AICardModal
            cardId={aiCardModalCardId}
            modalOverModal
            onHide={() => {
              if (search.includes('cardId')) {
                navigate('..');
              }
              setAICardModalCardId(null);
            }}
          />
        )}
      </ErrorBoundary>
    </LocalContext.Provider>
  );

  async function handleChannelEnter({
    pathId,
    subchannelPath,
    topicId,
    isChannelChange
  }: {
    pathId: string | number;
    subchannelPath?: string;
    topicId?: string;
    isChannelChange?: boolean;
  }) {
    const requestUserId = Number(userIdRef.current || 0);
    if (!requestUserId || !pathId) {
      return;
    }

    const channelId = parseChannelPath(pathId);
    const channelVisited = visitedChannelIds[channelId];
    if (!channelVisited) {
      onUpdateVisitedChannel(channelId);
    }
    const requestKey = `${requestUserId}:${channelId}-${
      subchannelPath || ''
    }-${topicId || ''}`;

    const isStale = () => {
      const curr = activeParamsRef.current;
      return (
        Number(userIdRef.current || 0) !== requestUserId ||
        String(curr.pathId) !== String(pathId) ||
        curr.subchannelPath !== subchannelPath ||
        curr.topicId !== topicId
      );
    };

    const requested = channelsObj[channelId];
    let keepPath = !!(requested?.playerWorld || requested?.channelUnavailable);
    if (keepPath && isChannelChange) setCheckingPath(channelId);
    const unavailable = () => {
      if (isStale() || !isMounted.current) return;
      onSetChannelState(unavailableChat(channelId, pathId));
      if (currentSelectedChannelIdRef.current !== channelId) {
        onUpdateSelectedChannelId(channelId);
      }
    };
    // shareInFlight stores the entry before cleanup can run (an entry that
    // finishes without awaiting used to stay cached and block re-entering it).
    return shareInFlight(loadingPromises, requestKey, async () => {
      if (isStale()) return;
      onUpdateChatType(null);

      // Switching topics or subchannels inside the chat that is already open
      // and loaded needs no access round trip first (it held up every topic
      // switch by ~250-450ms before the messages were even asked for); the
      // server still checks access on each read.
      const insideOpenChat =
        !isChannelChange &&
        Boolean(channelsObj[channelId]?.loaded) &&
        currentSelectedChannelIdRef.current === channelId;
      const access = insideOpenChat
        ? { isAccessible: true, isPublic: false, stayOnPath: false }
        : await checkChatAccessible(pathId).catch(() => null);
      if (isStale()) return;
      if (!access) return unavailable();
      const { isAccessible, isPublic, stayOnPath } = access;
      keepPath ||= !!stayOnPath;

      if (!isAccessible) {
        if (isPublic) {
          if (!channelPathIdHash[pathId]) {
            onUpdateChannelPathIdHash({ channelId, pathId });
          }
          const response = await acceptInvitation(channelId);
          if (isStale() || !isMounted.current) return;
          if (!response) {
            if (keepPath) return unavailable();
            // A direct URL has already selected the unopened channel. Restore
            // a usable chat without adding the declined link to history.
            onUpdateSelectedChannelId(GENERAL_CHAT_ID);
            navigate(`/chat/${GENERAL_CHAT_PATH_ID}`, { replace: true });
            return;
          }

          if (response.channel.id === channelId) {
            emitAcceptedChatGroupMembership({
              response,
              memberId: requestUserId,
              fallbackMember: {
                id: requestUserId,
                username: usernameRef.current,
                profilePicUrl: profilePicUrlRef.current
              },
              socket
            });
          }
        } else {
          if (keepPath) return unavailable();
          const existingChannel = channelsObj[channelId];
          const isAIDM =
            existingChannel?.twoPeople &&
            existingChannel?.members?.some(
              (m: { id: number }) =>
                m.id === ZERO_TWINKLE_ID || m.id === CIEL_TWINKLE_ID
            );
          if (!isAIDM) {
            onUpdateSelectedChannelId(GENERAL_CHAT_ID);
            navigate(
              `/chat${userIdRef.current ? `/${GENERAL_CHAT_PATH_ID}` : ''}`,
              {
                replace: true
              }
            );
            return;
          }
          // For AI DM channels, don't redirect - they should always be accessible
        }
      }

      if (!channelPathIdHash[pathId]) {
        onUpdateChannelPathIdHash({ channelId, pathId });
      }

      if (channelsObj[channelId]?.loaded && !stayOnPath) {
        if (currentSelectedChannelIdRef.current !== channelId) {
          onUpdateSelectedChannelId(channelId);
        }

        if (subchannelPath) {
          const targetSubchannel = getTargetSubchannel({
            channelId,
            subchannelPath
          });
          const targetSubchannelId = Number(targetSubchannel?.id || 0);
          if (!targetSubchannelId) {
            return;
          }
          const subchannelLoaded = targetSubchannel?.loaded;
          if (!subchannelLoaded) {
            const subchannel = await loadSubchannel({
              hydrateMessages: true,
              channelId,
              subchannelId: targetSubchannelId
            });
            if (isStale()) return;

            if (subchannel.notFound) {
              return;
            }
            onSetSubchannel({ channelId, subchannel });
          }
        }

        if (topicId) {
          const subjectId = Number(topicId);
          enterRoutedTopic({
            channelId,
            topicId: subjectId,
            onEnterTopic,
            onSetChannelState,
            updateLastTopicId
          });
        } else {
          if (
            isChannelChange &&
            channelsObj[channelId].lastTopicId &&
            channelVisited &&
            channelsObj[channelId].selectedTab === 'topic'
          ) {
            const lastTopicId = channelsObj[channelId].lastTopicId;
            const newPath = `/chat/${pathId}${
              subchannelPath ? `/${subchannelPath}` : ''
            }/topic/${lastTopicId}`;
            navigate(newPath, { replace: true });
          } else {
            onSetChannelState({
              channelId,
              newState: { selectedTab: 'all', isSearchActive: false }
            });
          }
        }

        if (lastChatPath !== `/${pathId}`) {
          updateLastChannelId(channelId);
        }
        return;
      }

      const compactGeneralTopics = channelId === GENERAL_CHAT_ID;
      const data = await loadChatChannel({
        channelId,
        subchannelPath,
        // complete messages in the same reply: no message on screen then
        // asks for itself (20 single requests after every chat opened)
        hydrateMessages: true,
        compactGeneralTopics,
        topicIds: compactGeneralTopics
          ? getChatTopicProjectionIds({
              pathname,
              channel: channelsObj[channelId]
            })
          : []
      });
      if (isStale()) return;

      const pathIdMismatch =
        !isNaN(Number(currentPathIdRef.current)) &&
        data.channel.pathId !== Number(currentPathIdRef.current);

      if (pathIdMismatch && keepPath && data.channel.id === GENERAL_CHAT_ID) {
        return unavailable();
      }
      if (pathIdMismatch || isUsingCollectRef.current) {
        return;
      }

      onEnterChannelWithId({ data, userId: requestUserId });
      for (const member of data?.channel?.members || []) {
        onSetUserState({
          userId: member.id,
          newState: member
        });
      }

      const hasSubchannels =
        Object.keys(data?.channel?.subchannelObj || {}).length > 0;
      const isEnteringSubchannel = subchannelPath && hasSubchannels;

      if (topicId) {
        const subjectId = Number(topicId);
        enterRoutedTopic({
          channelId,
          topicId: subjectId,
          onEnterTopic,
          onSetChannelState,
          updateLastTopicId
        });
      } else {
        onSetChannelState({
          channelId,
          newState: { selectedTab: 'all', isSearchActive: false }
        });
      }

      if (isMounted.current) {
        navigate(
          `/chat/${data?.channel?.pathId}${
            isEnteringSubchannel ? `/${subchannelPath}` : ''
          }${topicId ? `/topic/${topicId}` : ''}`,
          { replace: true }
        );
      }
    }).catch((error) => {
      if (isStale() || !isMounted.current) return;
      if (isChatUnavailable(error) || keepPath) return unavailable();
      throw error;
    }).finally(() => {
      if (isMounted.current && !isStale()) setCheckingPath(undefined);
    });
  }

  function getTargetSubchannel({
    channelId,
    subchannelPath
  }: {
    channelId: number;
    subchannelPath?: string;
  }) {
    if (!subchannelPath) {
      return null;
    }
    const subchannelObj = (channelsObj[channelId]?.subchannelObj ||
      {}) as Record<string, ChatSubchannel>;
    return (
      Object.values(subchannelObj).find(
        (subchannel) => subchannel?.path === subchannelPath
      ) || null
    );
  }

  async function handleScrollToBottom() {
    if (MessagesRef.current) {
      // Now, not on the scroll event: a message sent with this scroll renders
      // before that event arrives.
      followChatBottom(MessagesRef.current);
      if (deviceIsMobile || deviceIsTablet) {
        (MessagesRef.current || {}).scrollTop = 0;
        (MessagesRef.current || {}).scrollTop = 1000;
        if (deviceIsTablet) {
          await new Promise((resolve) => setTimeout(resolve, 10));
          const lastMessage = MessagesRef.current?.lastElementChild;
          if (lastMessage) {
            lastMessage.scrollIntoView({ block: 'end' });
          }
        }
      }
      (MessagesRef.current || {}).scrollTop = 0;
    }
  }
}
