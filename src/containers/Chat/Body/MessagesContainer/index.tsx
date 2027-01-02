import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import { v1 as uuidv1 } from 'uuid';
import {
  GENERAL_CHAT_PATH_ID,
  AI_CARD_CHAT_TYPE,
  TRADE_CHAT_TYPE,
  VOCAB_CHAT_TYPE,
  CIEL_TWINKLE_ID,
  ZERO_TWINKLE_ID,
  GENERAL_CHAT_ID,
  CHAT_AI_GENERATION_RECONCILE_AFTER_MS
} from '~/constants/defaultValues';
import { socket } from '~/constants/sockets/api';
import { getLumineChatKind } from '~/contexts/Chat/lumineChats';
import { isFollowingChatBottom } from './helpers/followChatBottom';
import { isMobile, parseChannelPath } from '~/helpers';
import { trackEvent } from '~/helpers/analytics';
import { getChatProjectionActivityRevision } from '~/helpers/chatUnreadActivity';
import { getChatTopicProjectionIds } from '~/helpers/chatTopicProjection';
import { isChatUnavailable, unavailableChat } from '~/helpers/chatUnavailable';
import {
  clearAttachedConceptLab,
  getAttachedConceptLab
} from '~/helpers/conceptLabStore';
import {
  CHAT_CATCH_UP_DEADLINE_MS,
  CHAT_RECOVERY_RETRY_REQUEUE_LIMIT,
  CHAT_RECOVERY_RETRY_REQUEUE_MS,
  ChatProjectionActivityRaceError,
  clearTerminalChatRecovery,
  getTerminalChatRecoveryState,
  nextChatRecoveryId,
  publishTerminalChatRecovery,
  requestCanonicalChatRebuild,
  shouldEscalateSelectedChannelRecovery,
  subscribeToTerminalChatRecovery
} from '~/helpers/chatSelectedChannelRecovery';
import { recordChatBootstrapEvent } from '~/helpers/chatBootstrapDebug';
import { useNavigate } from 'react-router-dom';
import {
  useAppContext,
  useChatContext,
  useHomeContext,
  useInputContext,
  useKeyContext
} from '~/contexts';
import { User } from '~/types';
import CallScreens from './CallScreens';
import Content from './Content';
import TeamPostingModal from '~/components/TeamPosting/TeamPostingModal';
import useTeamPosting, { ALONE_NOTE } from '~/components/TeamPosting/useTeamPosting';
import { isLumineTeamChat } from '../../LeftMenu/helpers/topicNavigation';
import Modals from './Modals';
import type {
  DeleteModalState,
  MessagesContainerProps,
  SubjectMsgsModalState
} from './types';
import useMessageInputBridge from './hooks/useMessageInputBridge';
import {
  CREW_CHAT_ASK_EVENT,
  isCrewAskSend,
  type CrewChatAskDetail
} from '../../CrewChat/crewAsk';
import useMessageSearch from './hooks/useMessageSearch';
import useBoardTimers from './hooks/useBoardTimers';
import useGameMoveHandlers from './hooks/useGameMoveHandlers';
import LocalContext from '../../Context';
import { ReplyTargetEnvironmentContext } from '../../Message/MessageBody/ReplyTargetEnvironment';
import {
  getCanonicalAiGenerationStartedAt,
  isCanonicalAiGenerationConfirmed
} from '~/contexts/Chat/aiGenerationState';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import {
  dropPrefetchedTopicMessages,
  takePrefetchedTopicMessages
} from '../../topicPrefetch';
import { reloadPageWithTrace } from '~/helpers/clientTraceBus';
import {
  collectAtlasRegionOptions,
  FIRESTAR_REGION_OPTIONS,
  getActivePlayerWorld,
  type PlayerRegionOption
} from '~/contexts/Chat/playerRooms';
import { getMessageWorldOrigin } from '~/helpers/generalChatFeed';
import {
  formatTopicPostersLine,
  loadTopicPostingWithRetry,
  topicPostingAccess
} from '../../topicPosting';
const deviceIsMobile = isMobile(navigator);
const CHAT_CATCH_UP_STATUS_GRACE_PERIOD_MS = 750;

export default function MessagesContainer({
  channelName,
  partner,
  currentChannel,
  currentPathId,
  displayedThemeColor,
  isAICardModalShown,
  MessagesRef,
  onSetAICardModalCardId,
  subchannelId,
  subchannelPath,
  topicSelectorModalShown,
  onScrollToBottom,
  onSetTopicSelectorModalShown
}: MessagesContainerProps) {
  const reportError = useAppContext((v) => v.requestHelpers.reportError);
  const declineChessRewind = useAppContext(
    (v) => v.requestHelpers.declineChessRewind
  );
  const editCanChangeTopic = useAppContext(
    (v) => v.requestHelpers.editCanChangeTopic
  );
  const cancelChessRewind = useAppContext(
    (v) => v.requestHelpers.cancelChessRewind
  );
  const rewindChessMove = useAppContext(
    (v) => v.requestHelpers.rewindChessMove
  );
  const searchChatMessages = useAppContext(
    (v) => v.requestHelpers.searchChatMessages
  );
  const loadTopicMessages = useAppContext(
    (v) => v.requestHelpers.loadTopicMessages
  );
  const loadChatSubject = useAppContext(
    (v) => v.requestHelpers.loadChatSubject
  );
  const loadChatMessage = useAppContext(
    (v) => v.requestHelpers.loadChatMessage
  );
  const saveChatMessage = useAppContext(
    (v) => v.requestHelpers.saveChatMessage
  );
  const loadTopicPosting = useAppContext(
    (v) => v.requestHelpers.loadTopicPosting
  );
  const onChangeTopicSettings = useChatContext(
    (v) => v.actions.onChangeTopicSettings
  );
  const onLoadTopicMessages = useChatContext(
    (v) => v.actions.onLoadTopicMessages
  );
  const onRecoverSelectedChannel = useChatContext(
    (v) => v.actions.onRecoverSelectedChannel
  );
  const pendingChessModalChannelId = useChatContext(
    (v) => v.state.pendingChessModalChannelId
  );
  const onSetPendingChessModalChannelId = useChatContext(
    (v) => v.actions.onSetPendingChessModalChannelId
  );
  const pendingOmokModalChannelId = useChatContext(
    (v) => v.state.pendingOmokModalChannelId
  );
  const onSetPendingOmokModalChannelId = useChatContext(
    (v) => v.actions.onSetPendingOmokModalChannelId
  );
  const onApplyCanonicalChatSidebarState = useChatContext(
    (v) => v.actions.onApplyCanonicalChatSidebarState
  );
  const onChangeChannelOwner = useChatContext(
    (v) => v.actions.onChangeChannelOwner
  );
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const onSetChannelState = useChatContext((v) => v.actions.onSetChannelState);
  const navigate = useNavigate();
  const {
    actions: {
      onDeleteMessage,
      onEditChannelSettings,
      onEnterComment,
      onLeaveChannel,
      onReceiveMessageOnDifferentChannel,
      onCreateNewDMChannel,
      onRegisterSaveScrollPositionForAll,
      onSeachChatMessages,
      onSetChessTarget,
      onSetChessModalShown,
      onSetOmokModalShown,
      onSetCreatingNewDMChannel,
      onSetMessageState,
      onSetReplyTarget,
      onSetWordleModalShown,
      onSubmitMessage,
      onUpdateChannelPathIdHash,
      onUpdateLastChessMessageId,
      onUpdateLastChessMoveViewerId,
      onUpdateLastOmokMessageId,
      onUpdateLastOmokMoveViewerId,
      onUpdateRecentChessMessage,
      onUpdateRecentOmokMessage
    },
    requests: {
      changeChannelOwner,
      deleteChatMessage,
      editChannelSettings,
      hideChat,
      leaveChannel,
      loadChatChannel,
      putFavoriteChannel,
      sendInvitationMessage,
      startNewDMChannel
    },
    state: {
      channelOnCall,
      chessModalShown,
      omokModalShown,
      creatingNewDMChannel,
      reconnecting,
      selectedChannelId,
      aiCallChannelId,
      socketConnected,
      wordleModalShown
    }
  } = useContext(LocalContext);
  const banned = useKeyContext((v) => v.myState.banned);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const userId = useKeyContext((v) => v.myState.userId);
  const isAdmin = useKeyContext((v) => v.myState.isAdmin);
  const username = useKeyContext((v) => v.myState.username);
  const {
    currentTransactionId,
    isReloadRequired = false,
    isRespondingToSubject = false,
    subchannelIds = [],
    subchannelObj,
    wordleGuesses = [],
    wordleSolution,
    wordleWordLevel,
    wordleAttemptState,
    wordleStats = {},
    legacyTopicObj = {},
    selectedTab = 'all'
  } = currentChannel;
  const textForThisChannel = useInputContext(
    (v) => v.state['chat' + selectedChannelId]?.text || ''
  );
  const activeAiGenerationMessageId = Number(
    currentChannel.currentlyStreamingAIMsgId || 0
  );
  const activeAiGenerationMessage =
    currentChannel.messagesObj?.[activeAiGenerationMessageId];
  const activeAiGenerationStartedAt = getCanonicalAiGenerationStartedAt(
    activeAiGenerationMessage
  );
  const activeAiGenerationSubchannelId = Number(
    activeAiGenerationMessage?.subchannelId || 0
  );
  const activeAiGenerationTopicId = Number(
    activeAiGenerationMessage?.subjectId || 0
  );

  useEffect(() => {
    if (!activeAiGenerationMessageId) return;

    let disposed = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedule = (delayMs: number) => {
      timer = setTimeout(reconcileFromServer, Math.max(1000, delayMs));
    };
    schedule(
      activeAiGenerationStartedAt
        ? activeAiGenerationStartedAt * 1000 +
            CHAT_AI_GENERATION_RECONCILE_AFTER_MS -
            Date.now()
        : 1000
    );

    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
    };

    async function reconcileFromServer() {
      try {
        const canonicalMessage = await loadChatMessage({
          messageId: activeAiGenerationMessageId,
          fromWriter: true
        });
        if (disposed) return;
        if (isCanonicalAiGenerationConfirmed(canonicalMessage)) {
          schedule(30_000);
          return;
        }
        onSetMessageState({
          channelId: selectedChannelId,
          messageId: activeAiGenerationMessageId,
          newState: { ...canonicalMessage, isLoaded: true }
        });
      } catch (error: any) {
        if (!disposed && Number(error?.status || 0) === 404) {
          onDeleteMessage({
            channelId: selectedChannelId,
            messageId: activeAiGenerationMessageId,
            subchannelId: activeAiGenerationSubchannelId,
            topicId: activeAiGenerationTopicId
          });
          return;
        }
        if (!disposed) schedule(30_000);
      }
    }
  }, [
    activeAiGenerationMessageId,
    activeAiGenerationStartedAt,
    activeAiGenerationSubchannelId,
    activeAiGenerationTopicId,
    loadChatMessage,
    onDeleteMessage,
    onSetMessageState,
    selectedChannelId
  ]);

  const [inviteUsersModalShown, setInviteUsersModalShown] = useState(false);
  const [selectVideoModalShown, setSelectVideoModalShown] = useState(false);
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    shown: false,
    fileName: '',
    filePath: '',
    messageId: null
  });
  const [subjectMsgsModal, setSubjectMsgsModal] =
    useState<SubjectMsgsModalState>({
      shown: false,
      subjectId: 0,
      content: ''
    });
  const [groupObjs, setGroupObjs] = useState<any>({});
  const [transactionModalShown, setTransactionModalShown] = useState(false);
  const [buyTopicModalShown, setBuyTopicModalShown] = useState(false);
  const [settingsModalShown, setSettingsModalShown] = useState(false);
  const [leaveConfirmModalShown, setLeaveConfirmModalShown] = useState(false);
  const [selectNewOwnerModalShown, setSelectNewOwnerModalShown] =
    useState(false);
  const [hideModalShown, setHideModalShown] = useState(false);
  const [selectedPlayerRegion, setSelectedPlayerRegion] = useState('');
  const [observedAtlasRegions, setObservedAtlasRegions] = useState<
    PlayerRegionOption[]
  >([]);
  const [isLoadingTopicMessages, setIsLoadingTopicMessages] = useState(false);
  const onSetGroupMemberState = useHomeContext(
    (v) => v.actions.onSetGroupMemberState
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [isLeaving, setIsLeaving] = useState(false);
  const [selectingNewOwner, setSelectingNewOwner] = useState(false);
  const leavingRef = useRef(false);
  const selectingNewOwnerRef = useRef(false);
  const ownerTransferProgressRef = useRef<{
    key: string;
    state: any;
    applied: boolean;
    relayed: boolean;
  } | null>(null);
  const MessageToScrollToFromAll = useRef<number | null>(null);
  const MessageToScrollToFromTopic = useRef<number | null>(null);
  const ChatInputRef: React.RefObject<any> = useRef(null);
  const favoritingRef = useRef(false);
  const selectedChannelIdRef = useRef(selectedChannelId);
  selectedChannelIdRef.current = selectedChannelId;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;
  useEffect(() => {
    ownerTransferProgressRef.current = null;
    setSelectedPlayerRegion('');
    setObservedAtlasRegions([]);
  }, [userId, selectedChannelId]);
  const shouldScrollToBottomRef = useRef(true);
  const visibleMessageIdRef = useRef<number | null>(null);
  const { boardCountdownObj, clearBoardCountdown, setLatestBoardMessageId } =
    useBoardTimers({
      currentChannel,
      onSetChessModalShown,
      onSetOmokModalShown,
      selectedChannelId
    });

  const subchannel = useMemo(() => {
    if (!subchannelPath) {
      return null;
    }
    for (const subchannelId of subchannelIds) {
      if (subchannelObj[subchannelId]?.path === subchannelPath) {
        return subchannelObj[subchannelId];
      }
    }
    return null;
  }, [subchannelPath, subchannelIds, subchannelObj]);

  const appliedLegacyTopicObj = useMemo(() => {
    if (subchannelId) {
      return subchannel?.legacyTopicObj || {};
    }
    return legacyTopicObj;
  }, [subchannel?.legacyTopicObj, subchannelId, legacyTopicObj]);

  const appliedIsRespondingToSubject = useMemo(() => {
    if (subchannelId) {
      return subchannel?.isRespondingToSubject;
    }
    return isRespondingToSubject;
  }, [isRespondingToSubject, subchannel?.isRespondingToSubject, subchannelId]);

  const chessTarget = useMemo(
    () => subchannelId ? subchannel?.chessTarget : currentChannel?.chessTarget,
    [currentChannel?.chessTarget, subchannel?.chessTarget, subchannelId]
  );

  const replyTarget = useMemo(() => {
    if (subchannelId) {
      return subchannel?.replyTarget;
    }
    return currentChannel?.replyTarget;
  }, [currentChannel?.replyTarget, subchannel?.replyTarget, subchannelId]);

  const replyTargetRef = useRef<any>(null);
  useEffect(() => {
    replyTargetRef.current = replyTarget;
  }, [replyTarget]);

  const isCielChannel = useMemo(
    () => partner?.id === CIEL_TWINKLE_ID,
    [partner?.id]
  );
  const isZeroChannel = useMemo(
    () => partner?.id === ZERO_TWINKLE_ID,
    [partner?.id]
  );

  const isRestrictedChannel = useMemo(
    () => subchannel?.isRestricted && !isAdmin,
    [isAdmin, subchannel?.isRestricted]
  );

  const selectedChannelIsOnCall = useMemo(
    () => selectedChannelId === channelOnCall.id,
    [channelOnCall.id, selectedChannelId]
  );

  const selectedChannelIsOnAICall = useMemo(
    () => selectedChannelId === aiCallChannelId,
    [aiCallChannelId, selectedChannelId]
  );

  const {
    handleAiUsagePolicyUpdate,
    handleOptimisticAiMessageSaveError,
    handleRegisterAiMessageSaveError,
    handleRegisterAiUsagePolicyUpdate,
    handleRegisterMessageInputSetText,
    messageInputSetTextRef
  } = useMessageInputBridge({
    selectedChannelId,
    subchannelId
  });

  const selectedChannelIdAndPathIdNotSynced = useMemo(() => {
    const pathId = Number(currentPathId);
    return (
      !isNaN(pathId) &&
      pathId !== 0 &&
      parseChannelPath(pathId) !== selectedChannelId
    );
  }, [currentPathId, selectedChannelId]);

  const topicObj = useMemo(() => {
    if (currentChannel.topicObj) {
      return currentChannel.topicObj;
    }
    return {};
  }, [currentChannel.topicObj]);

  const subjectId = useMemo(
    () => appliedLegacyTopicObj?.id,
    [appliedLegacyTopicObj]
  );

  const appliedTopicId = useMemo(
    () =>
      currentChannel.selectedTopicId ||
      subjectId ||
      currentChannel.featuredTopicId,
    [currentChannel.selectedTopicId, currentChannel.featuredTopicId, subjectId]
  );
  const { handleSearch, searchText, searching } = useMessageSearch({
    appliedTopicId,
    onSeachChatMessages,
    searchChatMessages,
    selectedChannelId,
    selectedTab
  });

  const currentlySelectedTopic = useMemo(() => {
    if (topicObj[appliedTopicId]) {
      return topicObj[appliedTopicId];
    }
    return null;
  }, [appliedTopicId, topicObj]);

  // Who can post in this topic (Topic Settings); '' when you can.
  const topicPostingState = useMemo(
    () =>
      currentlySelectedTopic && selectedTab === 'topic'
        ? topicPostingAccess({
            topic: currentlySelectedTopic,
            userId,
            channelOwnerId: Number(currentChannel.creatorId),
            isTwoPeople: !!currentChannel.twoPeople
          })
        : 'allowed',
    [
      currentlySelectedTopic,
      selectedTab,
      userId,
      currentChannel.creatorId,
      currentChannel.twoPeople
    ]
  );
  // A chosen-members topic that arrived without its list: read it from the
  // server rather than guess, with retries; if it still can't be read, let
  // the member type (the server still decides) with a small note.
  const [postingCheckFailedKey, setPostingCheckFailedKey] = useState('');
  const postingCheckKey = `${selectedChannelId}:${appliedTopicId}`;
  const postingCheckFailed =
    topicPostingState === 'unknown' && postingCheckFailedKey === postingCheckKey;
  useEffect(() => {
    if (topicPostingState !== 'unknown' || !appliedTopicId) return;
    let canceled = false;
    const key = postingCheckKey;
    (async () => {
      const data: any = await loadTopicPostingWithRetry({
        load: () =>
          loadTopicPosting({
            channelId: selectedChannelId,
            topicId: appliedTopicId
          }),
        isCanceled: () => canceled
      });
      if (canceled) return;
      if (!data) {
        setPostingCheckFailedKey(key);
        return;
      }
      onChangeTopicSettings({
        channelId: selectedChannelId,
        topicId: appliedTopicId,
        isOwnerPostingOnly: data.postingMode === 'owner',
        postingMode: data.postingMode,
        postingSetBy: data.postingSetBy,
        posters: Array.isArray(data.posters)
          ? data.posters.map(({ id, username }: any) => ({ id, username }))
          : []
      });
    })();
    return () => {
      canceled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicPostingState, appliedTopicId, selectedChannelId]);
  const topicPostingChecking =
    topicPostingState === 'unknown' && !postingCheckFailed;
  const topicPostingNotice = useMemo(() => {
    if (topicPostingState === 'allowed' || postingCheckFailed) return '';
    if (topicPostingState === 'unknown') {
      return 'Checking who can post in this topic…';
    }
    const isTwoPeople = !!currentChannel.twoPeople;
    const channelOwnerName = (currentChannel.members || []).find(
      (member: any) => Number(member?.id) === Number(currentChannel.creatorId)
    )?.username;
    return formatTopicPostersLine({
      topic: currentlySelectedTopic,
      channelOwnerId: Number(currentChannel.creatorId),
      channelOwnerName,
      isTwoPeople
    });
  }, [
    topicPostingState,
    postingCheckFailed,
    currentlySelectedTopic,
    currentChannel.creatorId,
    currentChannel.twoPeople,
    currentChannel.members
  ]);

  // Who can post in this Team Chat, or in the branch room that is open.
  const teamPosting = useTeamPosting({
    channelId: isLumineTeamChat(currentChannel) ? selectedChannelId : 0,
    subchannelId: Number(subchannelId || 0),
    lastOwnPostAt: lastOwnMessageAt(subchannel || currentChannel, userId),
    staleKey: currentChannel.teamPostingCheck
  });
  const [branchPostingModalShown, setBranchPostingModalShown] = useState(false);
  const closedNotice = topicPostingNotice || teamPosting.notice;
  // The old switch, where the server has no newer rule for this chat.
  const isOwnerPostingOnly =
    !teamPosting.posting && !!currentChannel.isOwnerPostingOnly;

  // The tab and topic shown above this chat, for Zero and Ciel; never the
  // messages themselves or a game board.
  useAgentScreenState(
    'chatTopic',
    {
      channelId: selectedChannelId || null,
      selectedTab,
      topicId: appliedTopicId || null,
      topicTitle: currentlySelectedTopic?.content
        ? String(currentlySelectedTopic.content).slice(0, 500)
        : appliedLegacyTopicObj?.content
          ? String(appliedLegacyTopicObj.content).slice(0, 500)
          : null,
      subchannelPath: subchannelPath || null
    },
    { background: true }
  );

  const isAIChannel = useMemo(() => {
    return isZeroChannel || isCielChannel;
  }, [isZeroChannel, isCielChannel]);

  const pageLoading = useMemo(() => {
    if (
      isAIChannel &&
      !selectedChannelIdAndPathIdNotSynced &&
      !creatingNewDMChannel &&
      currentPathId !== VOCAB_CHAT_TYPE &&
      currentPathId !== AI_CARD_CHAT_TYPE &&
      currentPathId !== TRADE_CHAT_TYPE
    ) {
      if (selectedTab === 'all') {
        return !currentChannel?.loaded;
      }
      return !currentlySelectedTopic?.loaded;
    }
    if (
      creatingNewDMChannel ||
      selectedChannelIdAndPathIdNotSynced ||
      currentPathId === VOCAB_CHAT_TYPE ||
      currentPathId === AI_CARD_CHAT_TYPE ||
      currentPathId === TRADE_CHAT_TYPE
    ) {
      return true;
    }
    if (subchannelPath) {
      return !subchannel?.loaded;
    }
    if (selectedTab === 'all') {
      return !currentChannel?.loaded;
    }
    return !currentlySelectedTopic?.loaded;
  }, [
    isAIChannel,
    creatingNewDMChannel,
    selectedChannelIdAndPathIdNotSynced,
    currentPathId,
    subchannelPath,
    selectedTab,
    currentlySelectedTopic?.loaded,
    currentChannel?.loaded,
    subchannel?.loaded
  ]);

  const [, setTerminalChatRecoveryRevision] = useState(0);

  useEffect(
    () =>
      subscribeToTerminalChatRecovery(() => {
        setTerminalChatRecoveryRevision((revision) => revision + 1);
      }),
    []
  );

  const selectedTerminalChatRecovery = getTerminalChatRecoveryState({
    channelId: selectedChannelId,
    userId
  });
  const chatRecoveryBlocksInteraction =
    (reconnecting || isReloadRequired) && !selectedTerminalChatRecovery;
  const catchUpStatusPending = chatRecoveryBlocksInteraction && !pageLoading;
  const [catchUpStatusDelayElapsed, setCatchUpStatusDelayElapsed] =
    useState(false);

  useEffect(() => {
    if (!catchUpStatusPending) {
      setCatchUpStatusDelayElapsed(false);
      return;
    }
    const catchUpStatusTimer = window.setTimeout(() => {
      setCatchUpStatusDelayElapsed(true);
    }, CHAT_CATCH_UP_STATUS_GRACE_PERIOD_MS);
    return () => clearTimeout(catchUpStatusTimer);
  }, [catchUpStatusPending]);

  // Wall-clock backstop. Every recovery loop is meant to end in success or a
  // terminal state, but a bind acknowledgement that never arrives, a retry
  // timer that cancels itself, or an invalidation cycle can hold the gate
  // with nothing left running. Past the deadline the member gets the last
  // confirmed messages and a Retry; if nothing is in flight, ask for a fresh
  // canonical rebuild right away so the common case heals without a tap.
  const retryChatRecoveryTimerRef = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (retryChatRecoveryTimerRef.current) {
        clearTimeout(retryChatRecoveryTimerRef.current);
        retryChatRecoveryTimerRef.current = null;
      }
    },
    []
  );
  useEffect(() => {
    if (!catchUpStatusPending) {
      return;
    }
    const deadlineTimer = window.setTimeout(() => {
      const recoveryId = nextChatRecoveryId();
      const rebuildAccepted = requestCanonicalChatRebuild({
        channelId: selectedChannelId,
        failedAttempts: 0,
        recoveryId,
        reason: 'request_failure',
        userId
      });
      recordChatBootstrapEvent('chat-catch-up-deadline-exceeded', {
        channelId: selectedChannelId,
        deadlineMs: CHAT_CATCH_UP_DEADLINE_MS,
        rebuildAccepted,
        reconnecting,
        isReloadRequired,
        recoveryId,
        userId
      });
      publishTerminalChatRecovery({
        channelId: selectedChannelId,
        failedAttempts: 0,
        occurredAt: Date.now(),
        recoveryId,
        reason: 'recovery_deadline_exceeded',
        userId
      });
    }, CHAT_CATCH_UP_DEADLINE_MS);
    return () => clearTimeout(deadlineTimer);
    // The deadline measures one continuous gated stretch; re-arming on every
    // reconnecting/isReloadRequired flip would reset it mid-stall.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catchUpStatusPending, selectedChannelId, userId]);

  // Keep the canonical interaction gate immediate, but avoid flashing a
  // transient status pill for a recovery that finishes in under one beat.
  const catchUpStatusShown = catchUpStatusPending && catchUpStatusDelayElapsed;

  useEffect(() => {
    const topicMessageIds =
      currentChannel.topicObj?.[appliedTopicId]?.messageIds || [];

    const isTargetMessageIncluded = topicMessageIds.includes(
      MessageToScrollToFromTopic.current
    );
    const isTopicTab = selectedTab === 'topic';

    const topicNeedsInitialLoad = !currentlySelectedTopic?.loaded;
    const targetMessageNotLoaded =
      MessageToScrollToFromTopic.current && !isTargetMessageIncluded;
    const loadMoreShownAtBottomButNoTargetMessage =
      currentlySelectedTopic?.loadMoreShownAtBottom &&
      !MessageToScrollToFromTopic.current;

    const shouldLoadTopic =
      isTopicTab &&
      appliedTopicId &&
      (topicNeedsInitialLoad ||
        targetMessageNotLoaded ||
        loadMoreShownAtBottomButNoTargetMessage);

    if (shouldLoadTopic) {
      loadTopicMessagesAndUpdate(MessageToScrollToFromTopic.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    appliedTopicId,
    selectedChannelId,
    selectedTab,
    currentChannel.selectedTopicId,
    currentChannel.featuredTopicId,
    currentlySelectedTopic?.loaded
  ]);

  // The crew panel's Ask Ciel / Ask Zero: the call goes into this chat's
  // message box for the member to send (CrewChat/crewAsk.ts). The fill is
  // remembered until the next send, to mark that message as a button call.
  const crewAskFillRef = useRef<{ channelId: number; text: string } | null>(
    null
  );
  useEffect(() => {
    function handleCrewChatAsk(event: Event) {
      const detail = (event as CustomEvent<CrewChatAskDetail>).detail;
      if (!detail || Number(detail.channelId) !== Number(selectedChannelId)) {
        return;
      }
      crewAskFillRef.current = {
        channelId: Number(detail.channelId),
        text: detail.text
      };
      messageInputSetTextRef.current?.(detail.text);
      ChatInputRef.current?.focus();
    }
    window.addEventListener(CREW_CHAT_ASK_EVENT, handleCrewChatAsk);
    return () =>
      window.removeEventListener(CREW_CHAT_ASK_EVENT, handleCrewChatAsk);
  }, [messageInputSetTextRef, selectedChannelId]);

  useEffect(() => {
    if (!deviceIsMobile) {
      ChatInputRef.current?.focus();
    }
    const hasMessageToScrollTo =
      (selectedTab !== 'topic' && MessageToScrollToFromAll.current) ||
      (selectedTab === 'topic' && MessageToScrollToFromTopic.current);

    if (hasMessageToScrollTo) {
      shouldScrollToBottomRef.current = false;
    } else {
      shouldScrollToBottomRef.current = true;
    }
  }, [selectedTab, selectedChannelId]);

  useEffect(() => {
    if (selectedChannelId === channelOnCall.id) {
      onScrollToBottom();
    }
  }, [channelOnCall, onScrollToBottom, selectedChannelId]);

  useEffect(() => {
    if (!pageLoading && shouldScrollToBottomRef.current) {
      onScrollToBottom();
      shouldScrollToBottomRef.current = false;
    }
  }, [pageLoading, onScrollToBottom, selectedTab]);

  useEffect(() => {
    onSetChessModalShown(false);
    if (selectedChannelId !== GENERAL_CHAT_ID) {
      onSetWordleModalShown(false);
    }
    setTransactionModalShown(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId]);

  useEffect(() => {
    if (wordleModalShown) {
      ChatInputRef.current.blur();
    }
  }, [wordleModalShown]);

  useEffect(() => {
    if (!isReloadRequired) return;
    const recoveryId = nextChatRecoveryId();
    let cancelled = false;
    let failedAttempts = 0;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    void reload();

    async function reload() {
      let channelRequestConfirmed = false;
      try {
        const expectedActivityRevision =
          getChatProjectionActivityRevision(selectedChannelId);
        recordChatBootstrapEvent('selected-channel-recovery-request-start', {
          channelId: selectedChannelId,
          expectedActivityRevision,
          failedAttempts,
          recoveryId,
          userId
        });
        const compactGeneralTopics = selectedChannelId === GENERAL_CHAT_ID;
        const channelData = await loadChatChannel({
          channelId: selectedChannelId,
          subchannelPath: subchannelPath || undefined,
          // Every selected-channel message cache touched by reconnect recovery
          // is replaced by a fully hydrated writer-backed page. Topic recovery
          // also loads its canonical topic page below.
          hydrateMessages: true,
          // isReloadRequired is produced when navigation outruns a canonical
          // bootstrap or when reconnect recovery intentionally preserves the
          // last confirmed selected projection. This follow-up owns the atomic
          // replacement, so a replica read could reintroduce the stale state we
          // just gated interaction to repair.
          fromWriter: true,
          bounded: true,
          recoveryId,
          compactGeneralTopics,
          topicIds: compactGeneralTopics
            ? getChatTopicProjectionIds({
                pathname: window.location.pathname,
                channel: currentChannel
              })
            : []
        });
        if (
          cancelled ||
          selectedChannelIdRef.current !== selectedChannelId ||
          userIdRef.current !== userId
        ) {
          return;
        }
        if (
          getChatProjectionActivityRevision(selectedChannelId) !==
          expectedActivityRevision
        ) {
          throw new ChatProjectionActivityRaceError();
        }
        if (!channelData?.channel?.id) {
          throw new Error(
            'Canonical chat channel recovery returned no channel'
          );
        }
        channelRequestConfirmed = true;
        const canonicalChannelId = Number(channelData.channel.id);
        if (canonicalChannelId !== selectedChannelId) {
          if (currentChannel?.playerWorld && canonicalChannelId === GENERAL_CHAT_ID) {
            onSetChannelState(unavailableChat(selectedChannelId, currentPathId));
            return;
          }
          if (
            canonicalChannelId !== GENERAL_CHAT_ID ||
            selectedChannelId === GENERAL_CHAT_ID
          ) {
            throw new Error(
              'Canonical chat channel recovery returned a different channel'
            );
          }
        }

        const canonicalSubchannelId = Number(
          channelData.currentSubchannelId || 0
        );
        const subjectData = await loadChatSubject({
          channelId: canonicalChannelId,
          subchannelId: canonicalSubchannelId || undefined,
          fromWriter: true,
          bounded: true,
          recoveryId
        });
        const selectedTopicId = Number(
          currentChannel.selectedTopicId ||
            subjectData?.id ||
            currentChannel.featuredTopicId ||
            0
        );
        const canonicalTopicExists = Boolean(
          selectedTopicId &&
            (Number(subjectData?.id || 0) === selectedTopicId ||
              channelData.channel.topicObj?.[selectedTopicId])
        );
        const topicData =
          canonicalChannelId === selectedChannelId &&
          selectedTab === 'topic' &&
          canonicalTopicExists
            ? await loadTopicMessages({
                channelId: canonicalChannelId,
                topicId: selectedTopicId,
                fromWriter: true,
                bounded: true,
                recoveryId
              })
            : null;
        if (
          cancelled ||
          selectedChannelIdRef.current !== selectedChannelId ||
          userIdRef.current !== userId
        ) {
          return;
        }
        if (
          getChatProjectionActivityRevision(selectedChannelId) !==
          expectedActivityRevision
        ) {
          throw new ChatProjectionActivityRaceError();
        }

        onRecoverSelectedChannel({
          channelData,
          subjectData,
          topicData: topicData
            ? {
                channelId: canonicalChannelId,
                topicId: selectedTopicId,
                ...topicData
              }
            : null,
          userId
        });
        recordChatBootstrapEvent('selected-channel-recovery-complete', {
          channelId: selectedChannelId,
          expectedActivityRevision,
          observedActivityRevision:
            getChatProjectionActivityRevision(selectedChannelId),
          recoveryId,
          userId
        });
        clearTerminalChatRecovery({
          channelId: selectedChannelId,
          userId
        });
        for (const member of channelData.channel.members || []) {
          onSetUserState({
            userId: member.id,
            newState: member
          });
        }
        if (canonicalChannelId !== selectedChannelId) {
          // GET /chat/channel intentionally canonicalizes an inaccessible
          // requested channel to General with HTTP 200. Apply that confirmed
          // response atomically, then repair the route; waiting only for
          // 403/404 leaves the URL pointing at a channel the user no longer
          // belongs to.
          onUpdateSelectedChannelId(GENERAL_CHAT_ID);
          navigate(`/chat/${GENERAL_CHAT_PATH_ID}`, { replace: true });
          return;
        }
      } catch (error) {
        if (cancelled) return;
        failedAttempts += 1;
        const status = Number((error as { status?: number })?.status || 0);
        if (
          (status === 403 || status === 404) &&
          !channelRequestConfirmed &&
          selectedChannelId !== GENERAL_CHAT_ID &&
          selectedChannelIdRef.current === selectedChannelId &&
          userIdRef.current === userId
        ) {
          // The channel request itself says this channel is no longer part of
          // the user's canonical projection. A later subject/topic 403 or 404
          // is only a race inside this recovery chain and must retry the whole
          // selected projection rather than ejecting the user from the group.
          if (isChatUnavailable(error) || currentChannel?.playerWorld) {
            onSetChannelState(unavailableChat(selectedChannelId, currentPathId));
            return;
          }
          onUpdateSelectedChannelId(GENERAL_CHAT_ID);
          navigate(`/chat/${GENERAL_CHAT_PATH_ID}`, { replace: true });
          return;
        }
        const failureReason =
          error instanceof ChatProjectionActivityRaceError
            ? 'projection_activity_race'
            : 'request_failure';
        recordChatBootstrapEvent('selected-channel-recovery-failed', {
          channelId: selectedChannelId,
          failedAttempts,
          recoveryId,
          reason: failureReason,
          status: status || null,
          userId
        });
        if (shouldEscalateSelectedChannelRecovery(failedAttempts)) {
          const rebuildAccepted = requestCanonicalChatRebuild({
            channelId: selectedChannelId,
            failedAttempts,
            recoveryId,
            reason: failureReason,
            userId
          });
          recordChatBootstrapEvent(
            rebuildAccepted
              ? 'selected-channel-recovery-rebuild-accepted'
              : 'selected-channel-recovery-rebuild-unavailable',
            {
              channelId: selectedChannelId,
              failedAttempts,
              recoveryId,
              reason: failureReason,
              userId
            }
          );
          if (rebuildAccepted) return;
          publishTerminalChatRecovery({
            channelId: selectedChannelId,
            failedAttempts,
            occurredAt: Date.now(),
            recoveryId,
            reason: 'canonical_rebuild_unavailable',
            userId
          });
          return;
        }
        console.error('Failed to recover selected chat channel:', error);
        const delay = Math.min(1000 * 2 ** (failedAttempts - 1), 10000);
        retryTimer = setTimeout(() => {
          retryTimer = null;
          void reload();
        }, delay);
      }
    }
    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    currentChannel.featuredTopicId,
    currentChannel.legacyTopicObj?.id,
    currentChannel.selectedTopicId,
    isReloadRequired,
    selectedChannelId,
    selectedTab,
    subchannelPath,
    userId
  ]);

  useEffect(() => {
    onSetReplyTarget({ channelId: selectedChannelId, target: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTab, currentChannel?.selectedTopicId, selectedChannelId]);

  useEffect(() => {
    favoritingRef.current = false;
  }, [selectedChannelId]);

  const handleChessModalShown = useCallback(() => {
    if (banned?.chess) {
      return;
    }
    const channelId = currentChannel?.id;
    const currentCountdown = boardCountdownObj[channelId]?.chess;
    if (currentCountdown !== 0) {
      onSetReplyTarget({ channelId, target: null });
      onSetChessModalShown(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banned?.chess, boardCountdownObj, currentChannel?.id]);

  useEffect(() => {
    if (pendingChessModalChannelId == null) return;
    if (Number(pendingChessModalChannelId) !== Number(selectedChannelId)) {
      onSetPendingChessModalChannelId(null);
      return;
    }
    if (banned?.chess) {
      onSetPendingChessModalChannelId(null);
      return;
    }
    if (currentChannel?.id == null || !currentChannel?.twoPeople || !partner) {
      return;
    }

    const currentCountdown = boardCountdownObj[selectedChannelId]?.chess;
    onSetPendingChessModalChannelId(null);
    if (currentCountdown === 0) return;
    onSetReplyTarget({ channelId: selectedChannelId, target: null });
    onSetChessModalShown(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    banned?.chess,
    boardCountdownObj,
    currentChannel?.id,
    currentChannel?.twoPeople,
    partner?.id,
    pendingChessModalChannelId,
    selectedChannelId
  ]);

  const handleOmokModalShown = useCallback(() => {
    if (banned?.chess) {
      return;
    }
    const channelId = currentChannel?.id;
    const currentCountdown = boardCountdownObj[channelId]?.omok;
    if (currentCountdown !== 0) {
      onSetReplyTarget({ channelId, target: null });
      onSetOmokModalShown(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banned?.chess, boardCountdownObj, currentChannel?.id]);

  useEffect(() => {
    if (pendingOmokModalChannelId == null) return;
    if (Number(pendingOmokModalChannelId) !== Number(selectedChannelId)) {
      onSetPendingOmokModalChannelId(null);
      return;
    }
    if (banned?.chess) {
      onSetPendingOmokModalChannelId(null);
      return;
    }
    if (currentChannel?.id == null || !currentChannel?.twoPeople || !partner) {
      return;
    }

    const currentCountdown = boardCountdownObj[selectedChannelId]?.omok;
    onSetPendingOmokModalChannelId(null);
    if (currentCountdown === 0) return;
    onSetReplyTarget({ channelId: selectedChannelId, target: null });
    onSetOmokModalShown(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    banned?.chess,
    boardCountdownObj,
    currentChannel?.id,
    currentChannel?.twoPeople,
    partner?.id,
    pendingOmokModalChannelId,
    selectedChannelId
  ]);

  const handleWordleModalShown = useCallback(() => {
    const channelId = currentChannel?.id;
    onSetReplyTarget({ channelId, target: null });
    onSetWordleModalShown(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentChannel?.id]);

  const handleSaveScrollPositionForAll = useCallback(() => {
    // If user is at the bottom, don't save a scroll position
    // This allows the default "scroll to bottom" behavior to work when returning
    if (isFollowingChatBottom(MessagesRef.current)) {
      MessageToScrollToFromAll.current = null;
      return;
    }
    if (visibleMessageIdRef.current) {
      MessageToScrollToFromAll.current = visibleMessageIdRef.current;
    }
  }, [MessagesRef]);

  const handleSetVisibleMessageId = useCallback((messageId: number) => {
    visibleMessageIdRef.current = messageId;
  }, []);

  useEffect(() => {
    // Register the save scroll position function with the parent context
    onRegisterSaveScrollPositionForAll?.(handleSaveScrollPositionForAll);
    return () => {
      onRegisterSaveScrollPositionForAll?.(null);
    };
  }, [onRegisterSaveScrollPositionForAll, handleSaveScrollPositionForAll]);

  const handleHideChat = useCallback(async () => {
    const requestUserId = userId;
    const { channelVisibility, quickAccess } =
      await hideChat(selectedChannelId);
    onApplyCanonicalChatSidebarState({
      channelVisibility,
      quickAccess,
      userId: requestUserId
    });
    setHideModalShown(false);
    navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, selectedChannelId, userId]);

  const handleSubmitChessTargetMessage = useCallback(
    async ({
      content,
      selectedTab,
      subchannelId,
      topicId
    }: {
      content: string;
      selectedTab: string;
      subchannelId?: number;
      topicId?: number;
    }) => {
      const messageId = uuidv1();
      const discussionTopicId = selectedTab === 'topic'
        ? topicId || appliedTopicId
        : null;
      onSubmitMessage({
        messageId,
        message: {
          userId,
          chessState: chessTarget,
          profilePicUrl,
          username,
          content,
          channelId: selectedChannelId,
          subjectId: discussionTopicId
        },
        selectedTab,
        subchannelId,
        topicId: discussionTopicId
      });
      onScrollToBottom();
      onSetChessTarget({ channelId: selectedChannelId, subchannelId, target: null });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessTarget, selectedChannelId, appliedTopicId, profilePicUrl, userId, username]
  );

  const { handleConfirmChessMove, handleConfirmOmokMove } = useGameMoveHandlers(
    {
      clearBoardCountdown,
      currentChannel,
      handleAiUsagePolicyUpdate,
      navigate,
      onCreateNewDMChannel,
      onScrollToBottom,
      onSetChessModalShown,
      onSetOmokModalShown,
      onSetReplyTarget,
      onSubmitMessage,
      onUpdateChannelPathIdHash,
      onUpdateLastChessMessageId,
      onUpdateLastChessMoveViewerId,
      onUpdateLastOmokMessageId,
      onUpdateLastOmokMoveViewerId,
      onUpdateRecentChessMessage,
      onUpdateRecentOmokMessage,
      partner,
      profilePicUrl,
      reportError,
      saveChatMessage,
      selectedChannelId,
      setLatestBoardMessageId,
      startNewDMChannel,
      userId,
      username
    }
  );

  const handleDelete = useCallback(async () => {
    const { messageId } = deleteModal;
    const { deletionEvent } = await deleteChatMessage({ messageId });
    if (deletionEvent) {
      onDeleteMessage(deletionEvent);
    }
    setDeleteModal({
      shown: false,
      fileName: '',
      filePath: '',
      messageId: null
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appliedTopicId, deleteModal, selectedChannelId, subchannelId]);

  const handleEditSettings = useCallback(
    async ({
      editedChannelName,
      editedDescription,
      editedIsClosed,
      editedIsPublic,
      editedCanChangeSubject,
      editedOnlyOwnerCanPost,
      editedTheme,
      newThumbPath,
      canApply
    }: {
      editedChannelName: string;
      editedDescription: string;
      editedIsClosed: boolean;
      editedIsPublic: boolean;
      editedCanChangeSubject: boolean;
      editedOnlyOwnerCanPost: boolean;
      editedTheme: string;
      newThumbPath: string;
      canApply?: () => boolean;
    }) => {
      const { channelSettings } = await editChannelSettings({
        channelName: editedChannelName,
        description: editedDescription,
        isClosed: editedIsClosed,
        isPublic: editedIsPublic,
        channelId: selectedChannelId,
        canChangeSubject: editedCanChangeSubject,
        isOwnerPostingOnly: editedOnlyOwnerCanPost,
        theme: editedTheme,
        newThumbPath
      });
      if (
        canApply?.() === false ||
        selectedChannelIdRef.current !== selectedChannelId ||
        userIdRef.current !== userId
      ) return;
      onEditChannelSettings({
        ...channelSettings,
        newThumbPath: channelSettings.thumbPath
      });
      setSettingsModalShown(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedChannelId, userId]
  );

  const handleInviteUsersDone = useCallback(
    async ({
      users,
      canApply
    }: {
      users: any[];
      canApply?: () => boolean;
    }) => {
      const recipientIds = [];
      for (const user of users) {
        if (!user.id) {
          reportError({
            componentPath: 'MessagesContainer/index',
            message: `handleInviteUsersDone: User is trying to invite people to their channel but at least one of their user ID is missing. Channel ID was: ${selectedChannelId}`
          });
          return reloadPageWithTrace('chat-invite-missing-user-id');
        }
        recipientIds.push(user.id);
      }
      const { channels, messages } = await sendInvitationMessage({
        recipients: recipientIds,
        origin: selectedChannelId
      });
      if (canApply?.() === false) return;
      for (let i = 0; i < channels.length; i++) {
        onReceiveMessageOnDifferentChannel({
          message: messages[i],
          channel: channels[i].channel,
          pageVisible: true,
          usingChat: true,
          isMyMessage: true
        });
      }
      if (canApply?.() !== false) setInviteUsersModalShown(false);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedChannelId]
  );

  const handleLeaveChannel = useCallback(async (
    canApply?: () => boolean, teamBuildId?: number
  ) => {
    if (!leavingRef.current) {
      try {
        setIsLeaving(true);
        leavingRef.current = true;
        const leaveState = await leaveChannel(selectedChannelId, teamBuildId);
        if (
          !leaveState ||
          canApply?.() === false ||
          selectedChannelIdRef.current !== selectedChannelId ||
          userIdRef.current !== userId
        ) return;
        onLeaveChannel({
          channelId: selectedChannelId,
          userId,
          favoriteState: leaveState.favoriteState
        });
        // Rolling-deploy bridge for an older API. Current servers broadcast
        // the canonical membership transition after committing it.
        if (
          !Object.prototype.hasOwnProperty.call(leaveState, 'membershipChanged')
        ) {
          socket.emit('leave_chat_channel', {
            channelId: selectedChannelId,
            userId,
            username,
            profilePicUrl
          });
        }
        onSetGroupMemberState({
          groupId: selectedChannelId,
          action: 'remove',
          memberId: userId
        });
        navigate(`/chat/${GENERAL_CHAT_PATH_ID}`);
        setLeaveConfirmModalShown(false);
      } catch (error) {
        console.error(error);
        throw error;
      } finally {
        setIsLeaving(false);
        leavingRef.current = false;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profilePicUrl, selectedChannelId, userId, username]);

  const handleLeaveConfirm = useCallback(async () => {
    try {
      if (Number(currentChannel.creatorId) === Number(userId)) {
        setLeaveConfirmModalShown(false);
        if (currentChannel.members.length === 1) {
          await handleLeaveChannel();
        } else {
          setSelectNewOwnerModalShown(true);
        }
      } else {
        await handleLeaveChannel();
      }
    } catch (error) {
      console.error(error);
      throw error;
    }
  }, [
    currentChannel?.creatorId,
    currentChannel?.members?.length,
    handleLeaveChannel,
    userId
  ]);

  const handleCancelRewindRequest = useCallback(async () => {
    await cancelChessRewind(selectedChannelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId]);

  const handleAcceptRewind = useCallback(
    async (chessState: any) => {
      await rewindChessMove({
        channelId: selectedChannelId,
        chessState
      });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedChannelId]
  );

  const handleDeclineRewind = useCallback(async () => {
    await declineChessRewind(selectedChannelId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId]);

  const handleFavoriteClick = useCallback(async () => {
    if (!favoritingRef.current) {
      favoritingRef.current = true;
      const requestUserId = userId;
      try {
        const favoriteState = await putFavoriteChannel(selectedChannelId);
        onApplyCanonicalChatSidebarState({
          quickAccess: favoriteState.quickAccess,
          favoriteState,
          userId: requestUserId
        });
        favoritingRef.current = false;
      } catch (error) {
        console.error(error);
        favoritingRef.current = false;
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId, userId]);

  const handleMessageSubmit = useCallback(
    async ({
      content,
      rewardAmount,
      rewardReason,
      target,
      topicId,
      selectedTab,
      subchannelId,
      lumineAskIntent
    }: {
      content: string;
      rewardAmount?: number;
      rewardReason?: string;
      target: string;
      topicId?: number;
      selectedTab: string;
      subchannelId?: number;
      lumineAskIntent?: Record<string, any> | null;
    }) => {
      if (chessTarget && !target && !appliedIsRespondingToSubject) {
        return handleSubmitChessTargetMessage({ content, selectedTab, subchannelId, topicId });
      }
      const isFirstDirectMessage = selectedChannelId === 0;
      if (isFirstDirectMessage) {
        if (creatingNewDMChannel) return;
        if (!partner?.id) {
          reportError({
            componentPath: 'MessagesContainer/index',
            message: `handleMessageSubmit: User is trying to send the first message to someone but recipient ID is missing. Content of the message was "${content}," and pathId was ${
              currentPathId ? `"${currentPathId}"` : 'empty'
            }`
          });
          return reloadPageWithTrace('chat-dm-missing-recipient');
        }
        onSetCreatingNewDMChannel(true);
        try {
          const {
            alreadyExists,
            channel,
            message,
            pathId,
            aiUsagePolicy,
            quickAccess
          } = await startNewDMChannel({
            content,
            userId,
            recipientId: partner?.id
          });
          if (alreadyExists) {
            return reloadPageWithTrace('chat-dm-already-exists');
          }
          if (aiUsagePolicy) {
            handleAiUsagePolicyUpdate(aiUsagePolicy);
          }
          socket.emit('join_chat_group', message.channelId);
          socket.emit('send_bi_chat_invitation', {
            userId: partner?.id,
            members: currentChannel.members,
            pathId,
            message
          });
          onUpdateChannelPathIdHash({ channelId: channel.id, pathId });
          navigate(`/chat/${pathId}`, { replace: true });
          onCreateNewDMChannel({
            channel,
            message,
            quickAccess,
            userId,
            withoutMessage: true
          });
          trackEvent('chat_message_send', {
            channel_type:
              partner?.id === ZERO_TWINKLE_ID
                ? 'ai_zero'
                : partner?.id === CIEL_TWINKLE_ID
                  ? 'ai_ciel'
                  : 'dm',
            has_attachment: false,
            is_first_message: true
          });
          return Promise.resolve();
        } catch (error: any) {
          if (error?.aiUsagePolicy) {
            handleAiUsagePolicyUpdate(error.aiUsagePolicy);
          }
          return Promise.reject(error);
        } finally {
          onSetCreatingNewDMChannel(false);
        }
      }
      const isTopicMessage =
        selectedTab === 'topic' || appliedIsRespondingToSubject;
      const crewAskFill = crewAskFillRef.current;
      crewAskFillRef.current = null;
      const crewAsk =
        !!crewAskFill &&
        crewAskFill.channelId === Number(selectedChannelId) &&
        isCrewAskSend({ filledText: crewAskFill.text, content });
      const attachedLab = getAttachedConceptLab(Number(selectedChannelId));
      if (attachedLab) {
        clearAttachedConceptLab(Number(selectedChannelId));
      }
      const message = {
        userId,
        username,
        profilePicUrl,
        content,
        channelId: selectedChannelId,
        subjectId: isTopicMessage ? topicId || appliedTopicId : null,
        ...(crewAsk ? { crewAsk: true } : {}),
        ...(lumineAskIntent ? { lumineAskIntent } : {}),
        ...(attachedLab
          ? {
              settings: {
                activeLabContext: attachedLab
              }
            }
          : {})
      };
      const messageId = uuidv1();

      onSubmitMessage({
        isRespondingToSubject: appliedIsRespondingToSubject,
        messageId,
        message,
        replyTarget: target,
        rewardReason,
        rewardAmount,
        selectedTab,
        topicId: isTopicMessage ? topicId : null,
        subchannelId
      });
      onSetReplyTarget({
        channelId: selectedChannelId,
        subchannelId,
        target: null
      });
      onScrollToBottom();
      return Promise.resolve();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      chessTarget,
      creatingNewDMChannel,
      appliedIsRespondingToSubject,
      appliedTopicId,
      handleSubmitChessTargetMessage,
      profilePicUrl,
      partner?.id,
      selectedTab,
      selectedChannelId,
      subjectId,
      userId,
      username
    ]
  );

  const handleSelectNewOwner = useCallback(
    async ({ newOwner, andLeave, canApply, onTransferred }: {
      newOwner: User;
      andLeave?: boolean;
      canApply?: () => boolean;
      onTransferred?: () => void;
    }) => {
      if (selectingNewOwnerRef.current) throw new Error('An ownership change is already pending');
      const isCurrent = () => canApply?.() !== false &&
        selectedChannelIdRef.current === selectedChannelId &&
        userIdRef.current === userId;
      if (!isCurrent()) return;
      setSelectingNewOwner(true);
      selectingNewOwnerRef.current = true;
      try {
        const key = [userId, selectedChannelId, newOwner.id].join(':');
        let progress = ownerTransferProgressRef.current;
        if (progress?.key !== key) {
          const state = await changeChannelOwner({ channelId: selectedChannelId, newOwner });
          if (!isCurrent()) return;
          if (!state || typeof state !== 'object' || Array.isArray(state)) {
            throw new Error('Invalid ownership response');
          }
          progress = { key, state, applied: false, relayed: false };
          ownerTransferProgressRef.current = progress;
        }
        const ownerState = progress.state;
        onTransferred?.();
        const canonicalNewOwner = ownerState.newOwner || newOwner;
        if (!progress.applied) {
          onChangeChannelOwner({
            channelId: selectedChannelId,
            creatorId: Number(ownerState.creatorId || canonicalNewOwner.id),
            message: ownerState.message,
            newOwner: canonicalNewOwner
          });
          progress.applied = true;
        }
        // Rolling-deploy bridge for an older API response. Current servers
        // broadcast the persisted canonical message themselves.
        if (!progress.relayed && !Object.prototype.hasOwnProperty.call(ownerState, 'changed')) {
          socket.emit('new_chat_message', {
            message: {
              id: ownerState.messageId,
              channelId: selectedChannelId,
              userId,
              username,
              profilePicUrl,
              content: ownerState.notificationMsg,
              isNotification: true,
              notificationType: 'owner_change',
              newOwner: canonicalNewOwner
            },
            channel: {
              id: selectedChannelId,
              channelName,
              pathId: currentChannel.pathId
            }
          });
          progress.relayed = true;
        }

        if (andLeave) {
          await handleLeaveChannel(isCurrent);
        }
        if (isCurrent()) ownerTransferProgressRef.current = null;
      } finally {
        setSelectingNewOwner(false);
        selectingNewOwnerRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      currentChannel?.pathId,
      channelName,
      handleLeaveChannel,
      profilePicUrl,
      selectedChannelId,
      userId,
      username
    ]
  );

  const isSearchActive = useMemo(() => {
    if (currentChannel.selectedTab === 'all' || !currentChannel.selectedTab) {
      return currentChannel.isSearchActive;
    }
    if (currentChannel.selectedTab === 'topic' && currentChannel.topicObj) {
      return currentChannel.topicObj[currentChannel.selectedTopicId]
        ?.isSearchActive;
    }
    return false;
  }, [
    currentChannel.isSearchActive,
    currentChannel.selectedTab,
    currentChannel.selectedTopicId,
    currentChannel.topicObj
  ]);

  const loadMoreShownAtBottom = useMemo(() => {
    if (isLoadingTopicMessages) return false;
    if (selectedTab === 'topic') {
      return (
        currentChannel.topicObj?.[appliedTopicId]?.loadMoreShownAtBottom &&
        !isSearchActive
      );
    }
    return false;
  }, [
    appliedTopicId,
    currentChannel.topicObj,
    isLoadingTopicMessages,
    selectedTab,
    isSearchActive
  ]);

  const activePlayerWorld = useMemo(
    () => getActivePlayerWorld(currentChannel, selectedChannelId),
    [currentChannel, selectedChannelId]
  );

  const playerRegionOptions = useMemo<readonly PlayerRegionOption[]>(() => {
    if (!activePlayerWorld) return [];
    if (activePlayerWorld === 'firestar') return FIRESTAR_REGION_OPTIONS;
    const liveOrigins: Array<{
      landmarkId?: string | null;
      landmarkLabel?: string | null;
    }> = [];
    for (const id of currentChannel?.messageIds || []) {
      const msg = currentChannel?.messagesObj?.[id];
      const origin = getMessageWorldOrigin(msg?.settings);
      if (origin?.landmarkId) {
        liveOrigins.push({
          landmarkId: origin.landmarkId,
          landmarkLabel: origin.landmarkLabel
        });
      }
    }
    for (const option of observedAtlasRegions) {
      liveOrigins.push({
        landmarkId: option.id,
        landmarkLabel: option.label
      });
    }
    return collectAtlasRegionOptions(liveOrigins);
  }, [
    activePlayerWorld,
    currentChannel?.messageIds,
    currentChannel?.messagesObj,
    observedAtlasRegions
  ]);

  const handleClearPlayerRegion = useCallback(() => {
    setSelectedPlayerRegion('');
  }, []);

  const channelHeaderProps = {
    currentChannel,
    displayedThemeColor,
    isAIChannel,
    isSearchActive,
    onInputFocus: () => ChatInputRef.current?.focus(),
    onSaveScrollPositionForAll: handleSaveScrollPositionForAll,
    onSetInviteUsersModalShown: setInviteUsersModalShown,
    onSetLeaveConfirmModalShown: (shown: boolean) => {
      if (shown && currentChannel.projectChannel?.teamMembership) {
        // The paired channel requires its own server-bound team confirmation.
        if (
          Number(currentChannel.id) === Number(selectedChannelId) &&
          Number(currentChannel.creatorId) !== Number(userId)
        ) void handleLeaveChannel(undefined, currentChannel.projectChannel.buildId);
        return;
      }
      setLeaveConfirmModalShown(shown);
    },
    onSetBuyTopicModalShown: setBuyTopicModalShown,
    onSetSettingsModalShown: setSettingsModalShown,
    // a branch's owner decides who can post in its room
    onManageBranchPosting:
      teamPosting.posting?.canManage && teamPosting.posting.subchannelId > 0
        ? () => setBranchPostingModalShown(true)
        : undefined,
    onSetTopicSelectorModalShown,
    onSearch: handleSearch,
    playerRegionOptions,
    onSelectPlayerRegion: setSelectedPlayerRegion,
    selectedPlayerRegion,
    searchText,
    selectedChannelId,
    topicSelectorModalShown,
    subchannel,
    onFavoriteClick: handleFavoriteClick,
    onSetHideModalShown: setHideModalShown,
    partner
  };

  const displayedMessagesProps = {
    pageLoading,
    loadMoreShownAtBottom,
    isLoadingTopicMessages,
    isReconnecting: chatRecoveryBlocksInteraction,
    isConnecting: !selectedChannelIdAndPathIdNotSynced,
    isLoadingChannel: !currentChannel?.loaded,
    chessTarget,
    boardCountdownObj,
    currentChannel,
    displayedThemeColor,
    groupObjs,
    onSetGroupObjs: setGroupObjs,
    isAICardModalShown,
    isRestrictedChannel:
      !!isRestrictedChannel ||
      !!topicPostingNotice ||
      teamPosting.blocked ||
      (isOwnerPostingOnly &&
        selectedTab !== 'topic' &&
        currentChannel.creatorId !== userId),
    isSearching: searching,
    isSearchActive,
    ChatInputRef,
    MessagesRef,
    MessageToScrollToFromAll,
    MessageToScrollToFromTopic,
    onAcceptRewind: handleAcceptRewind,
    onCancelRewindRequest: handleCancelRewindRequest,
    onChessModalShown: handleChessModalShown,
    onChessSpoilerClick: handleChessSpoilerClick,
    onOmokModalShown: handleOmokModalShown,
    onOmokSpoilerClick: handleOmokSpoilerClick,
    onDeclineRewind: handleDeclineRewind,
    onMessageSubmit: handleMessageSubmit,
    onAiUsagePolicyUpdate: handleAiUsagePolicyUpdate,
    onOptimisticAiMessageSaveError: handleOptimisticAiMessageSaveError,
    onReplyTargetSelected: (target: any) => {
      replyTargetRef.current = target;
    },
    onSetAICardModalCardId,
    onSetDeleteModal: setDeleteModal,
    onSetSubjectMsgsModalShown: setSubjectMsgsModal,
    onSetTransactionModalShown: setTransactionModalShown,
    onScrollToBottom,
    onSetVisibleMessageId: handleSetVisibleMessageId,
    onClearPlayerRegion: handleClearPlayerRegion,
    onObservedAtlasRegionsChange: setObservedAtlasRegions,
    selectedPlayerRegion,
    partner,
    searchText,
    selectedTab,
    subchannel
  };

  const messageInputProps = {
    currentTransactionId,
    selectedChannelId,
    isZeroChannel,
    isCielChannel,
    isRestrictedChannel: !!isRestrictedChannel,
    isBanned:
      isZeroChannel || isCielChannel ? !!banned?.aiChat : !!banned?.chat,
    isOwner: Number(currentChannel.creatorId) === Number(userId),
    topicPostingNotice: closedNotice,
    topicPostingChecking: topicPostingChecking || teamPosting.waiting,
    noticeOnMain: !!teamPosting.notice,
    topicPostingCheckFailed: postingCheckFailed,
    isOwnerPostingOnly,
    teamChatNote:
      teamPosting.posting &&
      currentChannel.projectChannel?.channelKind === 'studio_private' &&
      Number(currentChannel.creatorId) === Number(userId) &&
      currentChannel.allMemberIds?.length === 1
        ? ALONE_NOTE
        : '',
    innerRef: ChatInputRef,
    currentlyStreamingAIMsgId: currentChannel.currentlyStreamingAIMsgId,
    loading: pageLoading || chatRecoveryBlocksInteraction,
    socketConnected,
    isRespondingToSubject: appliedIsRespondingToSubject,
    isTwoPeopleChannel: currentChannel.twoPeople,
    // Lumine team chats have a crowded input bar, so it leaves out the video and
    // Wand buttons. A chat opened by link has no data yet: wait for it, so the
    // buttons don't flash in a team chat.
    videoAndWandHidden:
      getLumineChatKind(currentChannel) === 'team' ||
      (Number(selectedChannelId) > 0 && !currentChannel.id),
    isCrewChannel: Number(currentChannel.settings?.meetupCrewId || 0) > 0,
    onChessButtonClick: handleChessModalShown,
    onOmokButtonClick: handleOmokModalShown,
    onScrollToBottom,
    onWordleButtonClick: handleWordleModalShown,
    onMessageSubmit: async ({
      message,
      subchannelId,
      selectedTab,
      topicId,
      lumineAskIntent
    }: {
      message: string;
      subchannelId?: number;
      selectedTab?: string;
      topicId?: number;
      lumineAskIntent?: Record<string, any> | null;
    }) => {
      if (loadMoreShownAtBottom) {
        await loadTopicMessagesAndUpdate();
      }
      await handleMessageSubmit({
        content: message,
        subchannelId,
        selectedTab: selectedTab || 'all',
        topicId,
        target: replyTargetRef.current || replyTarget,
        lumineAskIntent
      });
    },
    onSelectVideoButtonClick: () => setSelectVideoModalShown(true),
    onSetTransactionModalShown: setTransactionModalShown,
    onRegisterSetText: handleRegisterMessageInputSetText,
    onRegisterAiUsagePolicyUpdate: handleRegisterAiUsagePolicyUpdate,
    onRegisterAiMessageSaveError: handleRegisterAiMessageSaveError,
    recipientId: partner?.id,
    recipientUsername: partner?.username,
    chessTarget,
    replyTarget,
    selectedTab,
    subchannelId: subchannel?.id,
    topicId: appliedTopicId,
    legacyTopicObj: appliedLegacyTopicObj
  };

  const replyTargetEnvironment = useMemo(
    () => ({
      channelId: selectedChannelId,
      displayedThemeColor,
      selectedTab,
      currentTransactionId,
      partner,
      groupObjs,
      onSetGroupObjs: setGroupObjs,
      isAICardModalShown,
      onSetAICardModalCardId,
      onSetTransactionModalShown: setTransactionModalShown,
      onChessBoardClick: handleChessModalShown,
      chessGameState: currentChannel?.gameState?.chess || {},
      latestChessBoardMessageId: currentChannel?.latestChessBoardMessageId,
      onCancelRewindRequest: handleCancelRewindRequest,
      onAcceptRewind: handleAcceptRewind,
      onDeclineRewind: handleDeclineRewind,
      onRequestRewind: (chessState: any) => {
        onSubmitMessage({
          messageId: uuidv1(),
          message: {
            userId,
            chessState,
            profilePicUrl,
            username,
            isNotification: true,
            content: 'proposed a new game from this position',
            channelId: selectedChannelId
          }
        });
        onScrollToBottom();
      }
    }),
    // Context action helpers are stable by contract and stay out of dependencies.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      selectedChannelId,
      displayedThemeColor,
      selectedTab,
      currentTransactionId,
      partner,
      groupObjs,
      isAICardModalShown,
      onSetAICardModalCardId,
      handleChessModalShown,
      currentChannel?.gameState?.chess,
      currentChannel?.latestChessBoardMessageId,
      handleCancelRewindRequest,
      handleAcceptRewind,
      handleDeclineRewind,
      userId,
      profilePicUrl,
      username,
      onScrollToBottom
    ]
  );

  return (
    <ErrorBoundary componentPath="MessagesContainer/index">
      <ReplyTargetEnvironmentContext.Provider value={replyTargetEnvironment}>
      <CallScreens
        partner={partner}
        selectedChannelIsOnAICall={selectedChannelIsOnAICall}
        selectedChannelIsOnCall={selectedChannelIsOnCall}
      />
      <Content
        catchUpStatusShown={catchUpStatusShown}
        catchUpTerminalError={!!selectedTerminalChatRecovery}
        subchannel={subchannel}
        channelHeaderProps={channelHeaderProps}
        displayedMessagesProps={displayedMessagesProps}
        messageInputKey={selectedChannelId}
        messageInputProps={messageInputProps}
        onCall={
          selectedChannelIsOnCall || (selectedChannelIsOnAICall && !!partner)
        }
        onRetryCatchUp={() => handleRetryChatRecovery()}
      />
      {branchPostingModalShown && teamPosting.posting?.canManage && (
        <TeamPostingModal
          key={`${selectedChannelId}:${teamPosting.posting.subchannelId}`}
          posting={teamPosting.posting}
          members={currentChannel.members || []}
          onPosting={teamPosting.apply}
          onHide={() => setBranchPostingModalShown(false)}
        />
      )}
      <Modals
        boardCountdownObj={boardCountdownObj}
        buyTopicModalShown={buyTopicModalShown}
        channelName={channelName}
        chessModalShown={chessModalShown}
        currentChannel={currentChannel}
        currentTransactionId={currentTransactionId}
        deleteModal={deleteModal}
        displayedThemeColor={displayedThemeColor}
        editCanChangeTopic={editCanChangeTopic}
        groupObjs={groupObjs}
        hideModalShown={hideModalShown}
        inputText={textForThisChannel}
        inviteUsersModalShown={inviteUsersModalShown}
        isAICardModalShown={isAICardModalShown}
        isLeaving={isLeaving}
        leaveConfirmModalShown={leaveConfirmModalShown}
        omokModalShown={omokModalShown}
        partner={partner}
        selectNewOwnerModalShown={!!selectNewOwnerModalShown}
        selectVideoModalShown={selectVideoModalShown}
        selectingNewOwner={selectingNewOwner}
        selectedChannelId={selectedChannelId}
        settingsModalShown={settingsModalShown}
        socketConnected={socketConnected}
        subjectMsgsModal={subjectMsgsModal}
        transactionModalShown={transactionModalShown}
        userId={userId}
        wordleAttemptState={wordleAttemptState}
        wordleGuesses={wordleGuesses}
        wordleModalShown={wordleModalShown}
        wordleSolution={wordleSolution}
        wordleStats={wordleStats}
        wordleWordLevel={wordleWordLevel}
        onAcceptRewind={handleAcceptRewind}
        onBuyTopicDone={() => setBuyTopicModalShown(false)}
        onCancelRewindRequest={handleCancelRewindRequest}
        onChessSpoilerClick={handleChessSpoilerClick}
        onConfirmChessMove={handleConfirmChessMove}
        onConfirmDelete={handleDelete}
        onConfirmHideChat={handleHideChat}
        onConfirmLeave={handleLeaveConfirm}
        onConfirmOmokMove={handleConfirmOmokMove}
        onDeclineRewind={handleDeclineRewind}
        onHideChessModal={() => onSetChessModalShown(false)}
        onHideDeleteModal={() =>
          setDeleteModal({
            shown: false,
            fileName: '',
            filePath: '',
            messageId: null
          })
        }
        onHideHideModal={() => setHideModalShown(false)}
        onHideInviteUsersModal={() => setInviteUsersModalShown(false)}
        onHideLeaveConfirmModal={() => setLeaveConfirmModalShown(false)}
        onHideOmokModal={() => onSetOmokModalShown(false)}
        onHideSelectNewOwnerModal={() => setSelectNewOwnerModalShown(false)}
        onHideSelectVideoModal={() => setSelectVideoModalShown(false)}
        onHideSettingsModal={() => setSettingsModalShown(false)}
        onHideSubjectMessagesModal={() =>
          setSubjectMsgsModal({
            shown: false,
            subjectId: 0,
            content: ''
          })
        }
        onHideTransactionModal={() => setTransactionModalShown(false)}
        onHideWordleModal={() => onSetWordleModalShown(false)}
        onInviteUsersDone={handleInviteUsersDone}
        onMessageTextSelected={(text) => {
          messageInputSetTextRef.current?.(text);
        }}
        onOmokSpoilerClick={handleOmokSpoilerClick}
        onScrollToBottom={onScrollToBottom}
        onSelectNewOwner={handleSelectNewOwner}
        onSetAICardModalCardId={onSetAICardModalCardId}
        onSetGroupObjs={setGroupObjs}
        onSetTopicVideoComment={(text) => {
          onEnterComment({
            contentType: 'chat',
            contentId: selectedChannelId,
            targetKey: subchannelId,
            text
          });
        }}
        onSettingsDone={handleEditSettings}
      />
      </ReplyTargetEnvironmentContext.Provider>
    </ErrorBoundary>
  );

  function handleRetryChatRecovery(requeueCount = 0) {
    if (!selectedTerminalChatRecovery) return;
    if (retryChatRecoveryTimerRef.current) {
      clearTimeout(retryChatRecoveryTimerRef.current);
      retryChatRecoveryTimerRef.current = null;
    }
    const recoveryId = nextChatRecoveryId();
    const rebuildAccepted = requestCanonicalChatRebuild({
      channelId: selectedChannelId,
      failedAttempts: selectedTerminalChatRecovery.failedAttempts,
      recoveryId,
      reason: 'request_failure',
      userId
    });
    recordChatBootstrapEvent(
      rebuildAccepted
        ? 'terminal-chat-recovery-retry-accepted'
        : 'terminal-chat-recovery-retry-unavailable',
      {
        channelId: selectedChannelId,
        failedAttempts: selectedTerminalChatRecovery.failedAttempts,
        recoveryId,
        requeueCount,
        userId
      }
    );
    if (!rebuildAccepted) {
      // The handler refuses while a bootstrap is in flight or the socket is
      // mid-reconnect. Ask again shortly instead of a button that does
      // nothing; a completed bootstrap clears the terminal state itself.
      if (requeueCount < CHAT_RECOVERY_RETRY_REQUEUE_LIMIT) {
        retryChatRecoveryTimerRef.current = window.setTimeout(() => {
          retryChatRecoveryTimerRef.current = null;
          handleRetryChatRecovery(requeueCount + 1);
        }, CHAT_RECOVERY_RETRY_REQUEUE_MS);
      }
      return;
    }
    clearTerminalChatRecovery({
      channelId: selectedChannelId,
      recoveryId: selectedTerminalChatRecovery.recoveryId,
      userId
    });
  }

  async function loadTopicMessagesAndUpdate(
    messageIdToScrollTo?: number | null
  ) {
    setIsLoadingTopicMessages(true);
    // a jump to a message loads its own page; a stale prefetch must not linger
    if (messageIdToScrollTo) {
      dropPrefetchedTopicMessages(selectedChannelId, appliedTopicId);
    }
    try {
      const {
        messages,
        messagesHydrated,
        loadMoreShown,
        loadMoreShownAtBottom,
        topicObj
      } =
        // the first page may already be on its way (topicPrefetch.ts)
        ((!messageIdToScrollTo &&
          (await takePrefetchedTopicMessages(selectedChannelId, appliedTopicId))) ||
          (await loadTopicMessages({
            messageIdToScrollTo,
            channelId: selectedChannelId,
            topicId: appliedTopicId
          })));

      onLoadTopicMessages({
        channelId: selectedChannelId,
        messages,
        messagesHydrated,
        loadMoreShown,
        loadMoreShownAtBottom,
        topicObj,
        topicId: appliedTopicId
      });
    } catch (error) {
      console.error('Error loading topic messages:', error);
    } finally {
      setIsLoadingTopicMessages(false);
    }
  }

  function handleChessSpoilerClick(senderId: number) {
    socket.emit('start_chess_timer', {
      currentChannel: {
        id: selectedChannelId,
        channelName,
        members: currentChannel.members,
        twoPeople: currentChannel.twoPeople,
        pathId: currentChannel.pathId
      },
      selectedChannelId,
      targetUserId: userId,
      winnerId: senderId,
      isResign: false
    });
    onSetChessModalShown(true);
  }

  function handleOmokSpoilerClick(senderId: number) {
    socket.emit('start_chess_timer', {
      currentChannel: {
        id: selectedChannelId,
        channelName,
        members: currentChannel.members,
        twoPeople: currentChannel.twoPeople,
        pathId: currentChannel.pathId
      },
      selectedChannelId,
      targetUserId: userId,
      winnerId: senderId,
      isResign: false,
      gameType: 'omok'
    });
    onSetOmokModalShown(true);
  }
}

// When this person's newest message in the room was sent, for slow mode.
function lastOwnMessageAt(room: any, userId: number) {
  for (const id of room?.messageIds || []) {
    const message = room.messagesObj?.[id];
    if (
      Number(message?.userId) === Number(userId) &&
      !message.isNotification &&
      !message.isLumineSender &&
      !message.settings?.saveFailed
    ) {
      return Number(message.timeStamp || 0);
    }
  }
  return 0;
}
