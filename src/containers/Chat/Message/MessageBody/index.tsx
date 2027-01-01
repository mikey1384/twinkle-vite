import AiFrame from '~/components/Avatar/AiFrame';
import { useCanAskTeamLumine } from '~/components/Build/ProjectChannel/teamChatLumineAccess';
import { readMovieTake } from '~/components/Build/ProjectChannel/channelMessages';
import TeamBranchSuggestion, {readTeamSuggestion} from '~/components/Build/ProjectChannel/TeamBranchSuggestion';
import React, {
  memo,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import moment from 'moment';
import ProfilePic from '~/components/ProfilePic';
import Icon from '~/components/Icon';
import UsernameText from '~/components/Texts/UsernameText';
import {
  handleLumineAvatarError,
  LUMINE_AVATAR_URL
} from '~/components/ZeroPic/lumineAvatar';
import LumineLink from '~/components/ZeroPic/LumineLink';
import ErrorBoundary from '~/components/ErrorBoundary';
import { fetchURLFromText } from '~/helpers/stringHelpers';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useToast } from '~/contexts/Toast';
import { useMyLevel } from '~/helpers/hooks';
import { Color, mobileMaxWidth } from '~/constants/css';
import { LOADING_INDICATOR_GRACE_PERIOD_MS } from '~/constants/ui';
import { css } from '@emotion/css';
import { isSupermod } from '~/helpers';
import {
  MIKEY_USER_ID,
  CIEL_TWINKLE_ID,
  ZERO_TWINKLE_ID,
  GENERAL_CHAT_ID,
  BookmarkView
} from '~/constants/defaultValues';
import {
  getLatestBoardMessageId,
  getLatestGameBoundaryMessageId,
  isChessDiscussionPosition
} from '~/containers/Chat/helpers/gameMessageIds';
import MessageRewardModal from '../../Modals/MessageRewardModal';
import LocalContext from '../../Context';
import TransactionDetails from '../../TransactionDetails';
import { MessageStyle } from '../../Styles';
import { chatAuthorClass, chatCompactTimestampClass } from '../../typography';
import ActionButtons from './ActionButtons';
import WebsiteSuggestion from './WebsiteSuggestion';
import Content from './Content';
import GameOverMessage from './GameOverMessage';
import TopicMessagePreview from './TopicMessagePreview';
import TopicStartNotification from './TopicStartNotification';
import TransferMessage from './TransferMessage';
import Reactions from './Reactions';
import AICardOfferMessage from './AICardOfferMessage';
import SponsoredHelpCard, { SponsoredHelpStartChip } from './SponsoredHelpCard';
import {
  SPONSORED_HELP_GROUP_ROOT_TYPE,
  SPONSORED_HELP_ROOT_TYPE,
  readSponsoredHelpCardView,
  readSponsoredHelpView
} from '~/helpers/sponsoredHelp';
import WandCard from '~/components/SponsoredHelp/WandCard';
import { parseMessageSettings } from './messageSettings';
import AskedAboutChip from './AskedAboutChip';
import WorldOriginBanner from './WorldOriginBanner';
import AlertActions from './AlertActions';
import { normalizeAICardOfferMessagePayload } from '~/helpers/aiCardOfferNotice';
import { normalizeMarketSale } from '~/helpers/marketSaleNotice';
import MarketSaleMessage from './MarketSaleMessage';
import type { MessageBodyProps } from './types';
import useOptimisticSave from './hooks/useOptimisticSave';
import WordleResult from './WordleResult';
import BlockedMessageNotice from './BlockedMessageNotice';
import ReportMessageModal from '~/components/ChatSafety/ReportMessageModal';
import useBlockedUsers from '~/helpers/hooks/useBlockedUsers';
import type {
  PendingReactionMutation,
  PendingReactionMutations
} from './Reactions/types';
import {
  canUseGenericChatMessageActions,
  canReplyToChatMessage,
  canReactToChatMessage,
  getChatMessageKind,
  isInteractiveCardMessage,
  isSenderDeleteOnlyBuildSuggestionMessage
} from '~/helpers/chatMessageCapabilities';
import InteractiveCardFrame from './InteractiveCardFrame';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import AskLumineSplitButton from '~/components/Build/ProjectChannel/AskLumineSplitButton';
import ProjectChannelLumineBody from '~/components/Build/ProjectChannel/ProjectChannelLumineBody';
import ShareholderAskCard from '~/components/Build/ProjectChannel/ShareholderAskCard';
import { findShareholderRequestForMessage } from '~/components/Build/ProjectChannel/shareholderAskHelpers';
import {
  buildChatReplyTargetFromProjectMessage,
  isLumineProjectChannelMeta
} from '~/components/Build/ProjectChannel/lumineReplyHelpers';
import {
  builderAiTagClass,
  lumineAvatarImgClass,
  lumineChatAvatarClass,
  viaCliBadgeClass,
  votePillClass,
  voteRowClass
} from '~/components/Build/ProjectChannel/styles';

function MessageBody({
  channelId,
  isChessCountdownActive,
  isOmokCountdownActive,
  partner,
  currentChannel,
  displayedThemeColor,
  groupObjs,
  groupWithPrevious = false,
  samePlace,
  canJoinSender,
  index,
  isAIMessage,
  isCielMessage,
  isAICardModalShown,
  isApprovalRequest,
  isEditing,
  isModificationNotice,
  isLastMsg,
  isNotification,
  isRestricted,
  isBanned,
  loading,
  message,
  message: {
    id: messageId,
    chessState,
    omokState,
    content,
    fileToUpload,
    fileName,
    filePath,
    gameWinnerId,
    invitePath,
    isAbort,
    isDraw,
    isDrawOffer,
    isReloadedSubject,
    isSubject,
    moveViewTimeStamp,
    rewardAmount,
    subchannelId,
    subjectId,
    thumbUrl,
    timeStamp,
    uploaderLevel,
    userId,
    transferDetails,
    transactionDetails,
    wordleResult,
    isResign
  },
  nextMessageHasTopic,
  prevMessageHasTopic,
  onAcceptGroupInvitation,
  onChessBoardClick,
  onCancelRewindRequest,
  onAcceptRewind,
  onDeclineRewind,
  onDelete,
  onChessSpoilerClick,
  onOmokBoardClick,
  onOmokSpoilerClick,
  onAiUsagePolicyUpdate,
  onOptimisticAiMessageSaveError,
  onReplyClick,
  onRequestRewind,
  onRewardMessageSubmit,
  onSetAICardModalCardId,
  onSetMessageToScrollTo,
  onSetGroupObjs,
  onSetChessTarget,
  onSetTransactionModalShown,
  onShowSubjectMsgsModal,
  recentThumbUrl,
  zIndex
}: MessageBodyProps) {
  const chessThemeVersion = useChatContext((v) => v.state.chessThemeVersion);
  const rewardColor = useKeyContext((v) => v.theme.reward.color);
  const myId = useKeyContext((v) => v.myState.userId);
  const myUsername = useKeyContext((v) => v.myState.username);
  const myProfilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const level = useKeyContext((v) => v.myState.level);

  const bookmarkChatMessage = useAppContext(
    (v) => v.requestHelpers.bookmarkChatMessage
  );
  const thinkHardState = useChatContext((v) => v.state.thinkHard);
  const onApplyCanonicalChatReaction = useChatContext(
    (v) => v.actions.onApplyCanonicalChatReaction
  );
  const showToast = useToast();
  const { canDelete, canEdit, canReward } = useMyLevel();
  const spoilerClickedRef = useRef(false);
  const pendingReactionMutationsRef = useRef<PendingReactionMutations>({});
  const pendingReactionIndicatorTimersRef = useRef<
    Record<string, ReturnType<typeof setTimeout>>
  >({});
  const [highlighted, setHighlighted] = useState(false);
  const [reactionsMenuShown, setReactionsMenuShown] = useState(false);
  const [visiblePendingReactionMutations, setVisiblePendingReactionMutations] =
    useState<PendingReactionMutations>({});
  const [messageRewardModalShown, setMessageRewardModalShown] = useState(false);
  const [reportModalShown, setReportModalShown] = useState(false);
  const [blockedMessageRevealed, setBlockedMessageRevealed] = useState(false);
  const blockList = useBlockedUsers();
  const projectChannelChat = useProjectChannelChat();
  const messageSubchannelId = Number(
    subchannelId ?? projectChannelChat?.activeSubchannelId ?? 0
  );
  const canAskTeamLumine = useCanAskTeamLumine(channelId, messageSubchannelId);
  const canManageMainSuggestion = Boolean(
    projectChannelChat?.state?.roomPermissions?.canMergeToMain ??
      (messageSubchannelId === 0 && projectChannelChat?.state?.permissions?.isFounder)
  );
  const projectChannelMsg =
    projectChannelChat && Number(messageId || 0) > 0
      ? projectChannelChat.messagesById.get(Number(messageId)) || null
      : null;
  const teamSuggestion = readTeamSuggestion(message || {}) || projectChannelMsg?.branchSuggestion;
  const projectChannelMeta = projectChannelMsg?.meta || null;
  const isProjectChannelLumine = Boolean(
    message?.isLumineSender || isLumineProjectChannelMeta(projectChannelMeta)
  );
  const isLumineBuilding =
    isProjectChannelLumine &&
    projectChannelMeta?.proposalStatus === 'building';
  const isViaLumineCli = projectChannelMeta?.origin === 'lumine_cli';
  const cliAgentLabel = projectChannelMeta?.cliMeta?.agentLabel || null;
  // In a direct chat you blocked, nothing can be sent either way, so the
  // message offers no reaction or reply (Report stays).
  const directChatBlocked =
    !!currentChannel?.twoPeople &&
    Number(partner?.id) > 0 &&
    blockList.blockedIds.has(Number(partner?.id));
  const extractedUrl = useMemo(() => fetchURLFromText(content), [content]);

  const {
    actions: {
      onAddBookmarkedMessage,
      onEditMessage,
      onHideAttachment,
      onSaveMessage,
      onRemoveTempMessage,
      onSetMessageState,
      onSetIsEditing,
      onSetReplyTarget,
      onUpdateLastChessMessageId,
      onUpdateLastChessMoveViewerId,
      onUpdateRecentChessMessage,
      onUpdateLastOmokMessageId,
      onUpdateLastOmokMoveViewerId,
      onUpdateRecentOmokMessage,
      refreshChatQuickAccess
    },
    requests: {
      editChatMessage,
      hideChatAttachment,
      saveChatMessage,
      setChessMoveViewTimeStamp,
      setOmokMoveViewTimeStamp,
      postChatReaction,
      removeChatReaction
    },
    state: { filesBeingUploaded, socketConnected }
  } = useContext(LocalContext);
  const user = useAppContext((v) => v.user.state.userObj[userId]) || {};
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const { username: memberName, profilePicUrl: memberProfilePicUrl } = user;
  const userIsUploader = useMemo(() => myId === userId, [myId, userId]);
  const isAIChat = useMemo(() => {
    return partner?.id === ZERO_TWINKLE_ID || partner?.id === CIEL_TWINKLE_ID;
  }, [partner?.id]);
  const capabilityMessage = {
    ...message,
    isNotification: isNotification || message.isNotification
  };
  // A card (a trade, a game result, a Build card, a notice) takes Reply and
  // reactions only; a member's own words take every action.
  const isInteractiveCard = isInteractiveCardMessage(capabilityMessage);
  const genericActionsAllowed =
    canUseGenericChatMessageActions(capabilityMessage) && !isInteractiveCard;
  const isDeleteOnlyBuildSuggestion = isSenderDeleteOnlyBuildSuggestionMessage({
    message,
    actorUserId: myId
  });
  const canReply = canReplyToChatMessage(capabilityMessage) && !isLumineBuilding;
  const canReact = canReactToChatMessage(capabilityMessage);
  // Any member's message except your own; server-issued cards and notices
  // are not member speech and take no report. A sponsored help button is the
  // exception: its words are the sender's own request, so it is reportable.
  // Project Channel Lumine messages store the founder's userId on msg_chats,
  // so allow the founder to report Lumine AI messages too.
  const canReport =
    !!messageId &&
    !!myId &&
    Number(userId) > 0 &&
    (Number(userId) !== Number(myId) || isProjectChannelLumine) &&
    (genericActionsAllowed ||
      message?.rootType === SPONSORED_HELP_ROOT_TYPE ||
      message?.rootType === SPONSORED_HELP_GROUP_ROOT_TYPE);

  useEffect(() => {
    const pendingReactionIndicatorTimers =
      pendingReactionIndicatorTimersRef.current;
    return () => {
      for (const timer of Object.values(pendingReactionIndicatorTimers)) {
        clearTimeout(timer);
      }
    };
  }, []);

  const userCanDeleteThis = useMemo(() => {
    if (isDeleteOnlyBuildSuggestion) {
      return true;
    }
    if (!genericActionsAllowed || isDrawOffer) {
      return false;
    }

    const hasEditOrDeletePermission = canEdit || canDelete;
    const isGeneralChannel = channelId === GENERAL_CHAT_ID;
    const hasRequiredLevel = level > uploaderLevel;
    const hasPermission =
      hasEditOrDeletePermission &&
      (isGeneralChannel || isSupermod(level)) &&
      hasRequiredLevel;

    return hasPermission || userIsUploader || isAIMessage;
  }, [
    canDelete,
    canEdit,
    channelId,
    genericActionsAllowed,
    isAIMessage,
    isDeleteOnlyBuildSuggestion,
    isDrawOffer,
    level,
    uploaderLevel,
    userIsUploader
  ]);

  const userCanEditThis = useMemo(() => {
    if (isProjectChannelLumine) {
      return false;
    }
    return (
      !rewardAmount &&
      !invitePath &&
      !isDrawOffer &&
      genericActionsAllowed &&
      ((canEdit &&
        level > uploaderLevel &&
        (channelId === GENERAL_CHAT_ID || isSupermod(level))) ||
        userIsUploader ||
        isAIMessage)
    );
  }, [
    canEdit,
    channelId,
    genericActionsAllowed,
    invitePath,
    isAIMessage,
    isDrawOffer,
    isProjectChannelLumine,
    level,
    rewardAmount,
    uploaderLevel,
    userIsUploader
  ]);

  const userCanRewardThis = useMemo(
    () =>
      !isProjectChannelLumine &&
      genericActionsAllowed &&
      canReward &&
      level > uploaderLevel &&
      myId !== userId,
    [
      canReward,
      genericActionsAllowed,
      isProjectChannelLumine,
      level,
      myId,
      uploaderLevel,
      userId
    ]
  );

  const [uploadStatus = {}] = useMemo(
    () =>
      filesBeingUploaded[
        channelId + (subchannelId ? `/${subchannelId}` : '')
      ]?.filter(
        ({ filePath: path }: { filePath: string }) => path === filePath
      ) || [],
    [channelId, filePath, filesBeingUploaded, subchannelId]
  );

  const { username, profilePicUrl, targetMessage, targetSubject, isCallMsg } =
    message;
  let appliedUsername = memberName || username;
  let appliedProfilePicUrl = memberProfilePicUrl || profilePicUrl;

  const hasOmokBoardState = useMemo(() => Boolean(omokState), [omokState]);
  const isChessDiscussion = isChessDiscussionPosition(chessState);
  const hasChessBoardState = Boolean(chessState && !isChessDiscussion);
  const aiCardOfferDetails = useMemo(() => {
    if (message?.rootType !== 'aiCardOffer') return null;
    const payload = parseMessageSettings(message?.settings)?.aiCardOffer;
    return normalizeAICardOfferMessagePayload(payload);
  }, [message?.rootType, message?.settings]);
  const marketSale = useMemo(
    () =>
      message?.rootType === 'marketSale'
        ? normalizeMarketSale(
            parseMessageSettings(message?.settings)?.marketSale
          )
        : null,
    [message?.rootType, message?.settings]
  );
  const gameTypeForMessage = useMemo(() => {
    if (hasOmokBoardState) return 'omok';
    if (hasChessBoardState) return 'chess';
    if (message.gameType === 'omok') return 'omok';
    if (message.gameType === 'chess') return 'chess';
    const lowerCaseContent = (content || '').toLowerCase();
    if (lowerCaseContent.includes('omok')) return 'omok';
    if (lowerCaseContent.includes('chess')) return 'chess';
    return 'chess';
  }, [content, hasChessBoardState, hasOmokBoardState, message.gameType]);

  const isTerminalGameMessage = useMemo(
    () => typeof gameWinnerId === 'number' || isDraw || isAbort || isResign,
    [gameWinnerId, isDraw, isAbort, isResign]
  );
  const isTerminalOmokMessage = useMemo(
    () => isTerminalGameMessage && gameTypeForMessage === 'omok',
    [gameTypeForMessage, isTerminalGameMessage]
  );
  const isTerminalChessMessage = useMemo(
    () => isTerminalGameMessage && gameTypeForMessage === 'chess',
    [gameTypeForMessage, isTerminalGameMessage]
  );

  if (fileToUpload && !userId) {
    userId = myId;
    appliedUsername = myUsername;
    appliedProfilePicUrl = myProfilePicUrl;
  }

  useOptimisticSave({
    channelId,
    currentChannel,
    hasChessBoardState,
    hasOmokBoardState,
    index,
    isCallMsg,
    message,
    onAiUsagePolicyUpdate,
    onOptimisticAiMessageSaveError,
    onRemoveTempMessage,
    onSaveMessage,
    onSetMessageState,
    onSetUserState,
    onUpdateRecentChessMessage,
    onUpdateRecentOmokMessage,
    partner,
    saveChatMessage,
    subjectId,
    subchannelId,
    targetMessage,
    targetSubject,
    thinkHardState,
    userIsUploader,
    userId
  });

  useEffect(() => {
    if (typeof messageId === 'number' && hasOmokBoardState) {
      onUpdateLastOmokMessageId({
        channelId,
        messageId,
        ...(isTerminalOmokMessage ? { terminalMessageId: messageId } : {})
      });
    } else if (typeof messageId === 'number' && hasChessBoardState) {
      onUpdateLastChessMessageId({
        channelId,
        messageId,
        ...(isTerminalChessMessage ? { terminalMessageId: messageId } : {})
      });
    } else if (isTerminalGameMessage) {
      if (gameTypeForMessage === 'omok') {
        onUpdateLastOmokMessageId({
          channelId,
          messageId: null,
          terminalMessageId: messageId
        });
      } else {
        onUpdateLastChessMessageId({
          channelId,
          messageId: null,
          terminalMessageId: messageId
        });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    channelId,
    gameTypeForMessage,
    hasOmokBoardState,
    hasChessBoardState,
    isTerminalChessMessage,
    isTerminalGameMessage,
    isTerminalOmokMessage,
    messageId
  ]);

  const chessSpoilerOff = useMemo(() => {
    if (isChessCountdownActive) {
      return true;
    }

    const userMadeThisMove = chessState?.move?.by === myId;
    const latestBoardMessageId = getLatestBoardMessageId(
      currentChannel,
      'chess'
    );
    const latestBoundaryMessageId = getLatestGameBoundaryMessageId(
      currentChannel,
      'chess'
    );
    const userIsTheLastMoveViewer =
      currentChannel?.lastChessMoveViewerId === myId &&
      messageId === latestBoardMessageId;

    if (
      userMadeThisMove ||
      userIsTheLastMoveViewer ||
      !!moveViewTimeStamp ||
      (typeof messageId === 'number' &&
        typeof latestBoundaryMessageId === 'number' &&
        messageId < latestBoundaryMessageId)
    ) {
      return true;
    }

    return false;
  }, [
    chessState?.move?.by,
    currentChannel,
    isChessCountdownActive,
    messageId,
    moveViewTimeStamp,
    myId
  ]);

  const omokSpoilerOff = useMemo(() => {
    if (isOmokCountdownActive) {
      return true;
    }

    const userMadeThisMove = omokState?.move?.by === myId;
    const latestBoardMessageId = getLatestBoardMessageId(
      currentChannel,
      'omok'
    );
    const latestBoundaryMessageId = getLatestGameBoundaryMessageId(
      currentChannel,
      'omok'
    );
    const userIsTheLastMoveViewer =
      currentChannel?.lastOmokMoveViewerId === myId &&
      messageId === latestBoardMessageId;

    if (
      userMadeThisMove ||
      userIsTheLastMoveViewer ||
      !!moveViewTimeStamp ||
      (typeof messageId === 'number' &&
        typeof latestBoundaryMessageId === 'number' &&
        messageId < latestBoundaryMessageId)
    ) {
      return true;
    }

    return false;
  }, [
    currentChannel,
    isOmokCountdownActive,
    messageId,
    moveViewTimeStamp,
    myId,
    omokState?.move?.by
  ]);

  const displayedTimeStamp = useMemo(
    () => moment.unix(timeStamp).format('lll'),
    [timeStamp]
  );
  const compactTimeStamp = useMemo(
    () => moment.unix(timeStamp).format('HH:mm'),
    [timeStamp]
  );
  const isGrouped = groupWithPrevious && !isEditing && !isProjectChannelLumine;

  const isCurrentlyStreaming = useMemo(
    () =>
      currentChannel?.currentlyStreamingAIMsgId &&
      currentChannel.currentlyStreamingAIMsgId === messageId,
    [currentChannel?.currentlyStreamingAIMsgId, messageId]
  );

  // Cards stored as notifications (a reward review, an approval request, a
  // crew invitation) take Reply and reactions through isInteractiveCard;
  // system lines, call logs and game boards are neither generic nor cards.
  const isMenuButtonsAllowed = useMemo(
    () =>
      !!messageId &&
      (genericActionsAllowed ||
        isDeleteOnlyBuildSuggestion ||
        isInteractiveCard) &&
      !isEditing &&
      !fileToUpload,
    [
      fileToUpload,
      genericActionsAllowed,
      isDeleteOnlyBuildSuggestion,
      isEditing,
      isInteractiveCard,
      messageId
    ]
  );

  const isTopicPostNotification = useMemo(() => {
    if (
      currentChannel?.id === GENERAL_CHAT_ID ||
      currentChannel?.selectedTab === 'topic'
    ) {
      return false;
    }
    return !!message.isSubject;
  }, [currentChannel?.id, currentChannel?.selectedTab, message.isSubject]);

  const isTopicMessagePreview = useMemo(() => {
    if (currentChannel?.selectedTab === 'topic') {
      return false;
    }
    if (currentChannel?.id === GENERAL_CHAT_ID) {
      return false;
    }
    return !!targetSubject;
  }, [currentChannel?.id, currentChannel?.selectedTab, targetSubject]);

  const handleChessSpoilerClick = useCallback(async () => {
    if (spoilerClickedRef.current) return;
    spoilerClickedRef.current = true;
    onSetReplyTarget({ channelId: currentChannel.id, target: null });
    try {
      await setChessMoveViewTimeStamp({ channelId, message });
      onUpdateLastChessMoveViewerId({ channelId, viewerId: myId });
      onChessSpoilerClick(userId);
    } catch (error) {
      console.error(error);
    } finally {
      spoilerClickedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, message, userId]);

  const handleOmokSpoilerClick = useCallback(async () => {
    if (spoilerClickedRef.current) return;
    spoilerClickedRef.current = true;
    onSetReplyTarget({ channelId: currentChannel.id, target: null });
    try {
      await setOmokMoveViewTimeStamp({ channelId, message });
      onUpdateLastOmokMoveViewerId({ channelId, viewerId: myId });
      onOmokSpoilerClick(userId);
    } catch (error) {
      console.error(error);
    } finally {
      spoilerClickedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, message, userId]);

  const handleHideAttachment = useCallback(async () => {
    const canonicalState = await hideChatAttachment(messageId);
    onHideAttachment(canonicalState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId, messageId, subchannelId]);

  const handleEditCancel = useCallback(() => {
    onSetIsEditing({
      contentId: messageId,
      contentType: 'chat',
      isEditing: false
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messageId]);

  const handleEditDone = useCallback(
    async (editedMessage: string) => {
      const { messageUpdate, subjectChanged } = await editChatMessage({
        editedMessage,
        messageId,
        isSubject: !!isSubject || !!isReloadedSubject,
        subjectId
      });
      onEditMessage({ ...messageUpdate, subjectChanged });
      handleEditCancel();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [handleEditCancel, isReloadedSubject, isSubject, messageId, subjectId]
  );

  async function reconcileCanonicalReactionResponse({
    response,
    ownerUserId
  }: {
    response: any;
    ownerUserId: number;
  }) {
    const responseMessageId = Number(response?.messageId || 0);
    const responseChannelId = Number(response?.channelId || 0);
    const reactionStateRevision = Number(response?.reactionStateRevision || 0);
    if (
      responseMessageId !== Number(messageId) ||
      responseChannelId <= 0 ||
      reactionStateRevision <= 0 ||
      !Array.isArray(response?.reactions)
    ) {
      return false;
    }
    onApplyCanonicalChatReaction({
      update: response,
      ownerUserId,
      pageVisible: true,
      usingChat: true,
      shouldTrackUnreadActivity: false
    });

    const dmRecencyChanged =
      response.changed &&
      response.twoPeople &&
      response.channelActivity?.changed;
    if (dmRecencyChanged) {
      try {
        await refreshChatQuickAccess({ automaticOnly: true });
      } catch (error) {
        console.error(error);
      }
    }
    return true;
  }

  async function handleAddReaction(reaction: string) {
    if (directChatBlocked) return;
    await submitReactionMutation({ mutation: 'add', reaction });
  }

  async function handleRemoveReaction(reaction: string) {
    await submitReactionMutation({ mutation: 'remove', reaction });
  }

  // Use the full member roster for the website pilot.
  const ideaSubchannel = currentChannel.subchannelObj?.[subchannelId];
  const isWebsiteGroup = myId === MIKEY_USER_ID && channelId === 106 && Boolean(currentChannel.isPublic);
  const eligibleIdea =
    isWebsiteGroup &&
    isMenuButtonsAllowed &&
    genericActionsAllowed &&
    !isBanned &&
    !isRestricted &&
    !isAIMessage &&
    !isProjectChannelLumine &&
    !isAIChat &&
    currentChannel.id === channelId &&
    !currentChannel.isHidden &&
    !currentChannel.isClosed &&
    !currentChannel.twoPeople &&
    currentChannel.allMemberIds?.includes(myId) &&
    (!subchannelId ||
      (Number(ideaSubchannel?.rootChannelId) === channelId &&
        !ideaSubchannel.isRestricted)) &&
    Number.isSafeInteger(messageId) &&
    messageId > 0 &&
    Number(userId) > 0 &&
    !message.isDeleted &&
    !message.rootType &&
    !isSubject &&
    !isReloadedSubject &&
    !rewardAmount &&
    typeof content === 'string' &&
    content.trim() &&
    getChatMessageKind(capabilityMessage) === 'message';

  const lumineReplyTarget = useMemo(() => {
    if (!isProjectChannelLumine) return null;
    if (projectChannelMsg) {
      return buildChatReplyTargetFromProjectMessage(projectChannelMsg, message);
    }
    return {
      ...message,
      username: 'Lumine',
      profilePicUrl: null,
      isLumineSender: true,
      thumbUrl: thumbUrl || recentThumbUrl,
      timeStamp
    };
  }, [
    isProjectChannelLumine,
    message,
    projectChannelMsg,
    recentThumbUrl,
    thumbUrl,
    timeStamp
  ]);

  const actionButtons = (
    <ActionButtons
      currentChannelId={currentChannel.id}
      dropdownShown={highlighted}
      fileName={fileName}
      filePath={filePath}
      isAIChat={isAIChat}
      isAIMessage={isAIMessage}
      isProjectChannelLumine={isProjectChannelLumine}
      replyTargetOverride={lumineReplyTarget}
      isBanned={isBanned}
      isCielMessage={isCielMessage}
      isCurrentlyStreaming={!!isCurrentlyStreaming}
      isMenuButtonsAllowed={isMenuButtonsAllowed}
      isDeleteOnlyBuildSuggestion={isDeleteOnlyBuildSuggestion}
      isInteractiveCard={isInteractiveCard}
      canReply={canReply && !directChatBlocked}
      canReact={canReact}
      canReport={canReport}
      directChatBlocked={directChatBlocked}
      isRestricted={isRestricted}
      message={message}
      messageId={messageId}
      myId={myId}
      onAddReaction={handleAddReaction}
      onBookmark={handleBookmarkMessage}
      onDelete={onDelete}
      onDropdownShown={setHighlighted}
      onOpenRewardModal={() => setMessageRewardModalShown(true)}
      onOpenReportModal={() => setReportModalShown(true)}
      onReplyClick={onReplyClick}
      onSetIsEditing={onSetIsEditing}
      onSetReactionsMenuShown={setReactionsMenuShown}
      onSetReplyTarget={onSetReplyTarget}
      reactionsMenuShown={reactionsMenuShown}
      recentThumbUrl={recentThumbUrl}
      rewardAmount={rewardAmount}
      rewardColor={rewardColor}
      subchannelId={subchannelId}
      targetMessage={targetMessage}
      thumbUrl={thumbUrl}
      timeStamp={timeStamp}
      userCanDeleteThis={userCanDeleteThis}
      userCanEditThis={userCanEditThis}
      userCanRewardThis={userCanRewardThis}
      userId={userId}
    />
  );
  const cardReactions =
    isMenuButtonsAllowed && canReact ? (
      <Reactions
        pendingReactionMutations={visiblePendingReactionMutations}
        reactions={message.reactions}
        reactionsMenuShown={reactionsMenuShown}
        onRemoveReaction={handleRemoveReaction}
        onAddReaction={handleAddReaction}
        theme={displayedThemeColor}
      />
    ) : null;
  // A full-width card without an author row gets the message actions and the
  // reaction row through one frame.
  function withCardFrame(label: string, card: React.ReactElement) {
    if (!isMenuButtonsAllowed) return card;
    return (
      <InteractiveCardFrame
        label={label}
        highlighted={highlighted || reactionsMenuShown}
        actions={actionButtons}
        reactions={cardReactions}
      >
        {card}
      </InteractiveCardFrame>
    );
  }

  // In a group chat, a member you blocked is hidden behind a one-line notice
  // you can open per message. Direct chats keep their history visible.
  const hiddenAsBlocked =
    !blockedMessageRevealed &&
    !isProjectChannelLumine &&
    !currentChannel?.twoPeople &&
    !isNotification &&
    !message.isNotification &&
    Number(userId) > 0 &&
    Number(userId) !== Number(myId) &&
    blockList.blockedIds.has(Number(userId));
  if (hiddenAsBlocked) {
    return (
      <BlockedMessageNotice onShow={() => setBlockedMessageRevealed(true)} />
    );
  }

  if (isTopicPostNotification) {
    return (
      <TopicStartNotification
        messageId={messageId}
        channelId={channelId}
        theme={displayedThemeColor}
        onSetMessageToScrollTo={onSetMessageToScrollTo}
        topicObj={{ id: subjectId, title: message.content }}
        starter={
          myId === userId
            ? null
            : {
                id: userId,
                username: appliedUsername,
                profilePicUrl: appliedProfilePicUrl
              }
        }
        pathId={currentChannel.pathId}
      />
    );
  }

  if (isTopicMessagePreview) {
    return (
      <TopicMessagePreview
        messageId={messageId}
        channelId={channelId}
        content={content}
        fileName={fileName}
        filePath={filePath}
        onSetMessageToScrollTo={onSetMessageToScrollTo}
        rewardAmount={rewardAmount}
        targetMessage={targetMessage}
        theme={displayedThemeColor}
        thumbUrl={thumbUrl || recentThumbUrl}
        topicObj={targetSubject}
        nextMessageHasTopic={nextMessageHasTopic}
        prevMessageHasTopic={prevMessageHasTopic}
        username={myId === userId ? 'You' : appliedUsername}
        pathId={currentChannel.pathId}
      />
    );
  }

  // A sponsored help card is a message from someone (the sender's button in
  // a DM, Zero/Ciel's card or welcome in their chat): it sits in the normal
  // message row with the author's picture, name and time, in place of the
  // text, keeping the row's actions and its reactions.
  const sponsoredHelp = readSponsoredHelpView(message);
  const wandCard = readSponsoredHelpCardView(message);

  if (transferDetails) {
    return withCardFrame(
      'AI card sale',
      <TransferMessage
        myId={myId}
        myUsername={myUsername}
        partner={partner}
        transferDetails={transferDetails}
        onSetAICardModalCardId={onSetAICardModalCardId}
      />
    );
  }

  if (aiCardOfferDetails) {
    return withCardFrame(
      'AI card offer',
      <AICardOfferMessage
        myId={myId}
        myUsername={myUsername}
        offerDetails={aiCardOfferDetails}
        senderUsername={appliedUsername}
        timeStamp={message.timeStamp}
        onSetAICardModalCardId={onSetAICardModalCardId}
      />
    );
  }

  if (marketSale) {
    return withCardFrame(
      'Sale',
      <MarketSaleMessage
        myId={myId}
        myUsername={myUsername}
        partner={partner}
        sale={marketSale}
        senderId={Number(userId)}
        timeStamp={message.timeStamp}
      />
    );
  }

  if (transactionDetails) {
    return withCardFrame(
      'Trade',
      <TransactionDetails
        channelId={currentChannel.id}
        currentTransactionId={currentChannel.currentTransactionId}
        isAICardModalShown={isAICardModalShown}
        partner={partner}
        onClick={
          !(
            transactionDetails.type === 'send' &&
            transactionDetails.from === myId
          ) &&
          currentChannel.currentTransactionId &&
          currentChannel.currentTransactionId === transactionDetails.id
            ? () => onSetTransactionModalShown(true)
            : undefined
        }
        groupObjs={groupObjs}
        onSetGroupObjs={onSetGroupObjs}
        onSetAICardModalCardId={onSetAICardModalCardId}
        transaction={transactionDetails}
      />
    );
  }

  if (!chessState && !omokState && (gameWinnerId || isDraw || isAbort)) {
    return withCardFrame(
      'Game result',
      <GameOverMessage
        channelId={channelId}
        messageId={message.id}
        winnerId={gameWinnerId}
        opponentName={partner?.username}
        myId={myId}
        isAbort={!!isAbort}
        isResign={!!isResign}
        isDraw={!!isDraw}
        gameType={gameTypeForMessage as 'chess' | 'omok'}
        omokState={omokState}
      />
    );
  }

  if (wordleResult) {
    return withCardFrame(
      'Wordle result',
      <WordleResult
        myId={myId}
        userId={userId}
        username={appliedUsername}
        messageId={messageId}
        wordleResult={wordleResult}
        timeStamp={timeStamp}
      />
    );
  }

  return (
    <ErrorBoundary componentPath="Chat/Message/MessageBody">
      <div
        role="article"
        aria-label={`Message from ${isProjectChannelLumine ? 'Lumine' : appliedUsername}`}
        tabIndex={isMenuButtonsAllowed ? 0 : undefined}
        data-chat-message
        data-message-grouped={isGrouped}
        data-testid={
          isProjectChannelLumine ? `pc-lumine-msg-${messageId}` : undefined
        }
        className={css`
          width: 100%;
          display: block;
          z-index: ${zIndex};
          ${highlighted || reactionsMenuShown ? `background-color: ${Color.whiteGray()};` : ''}
          .menu-button {
            display: ${highlighted || reactionsMenuShown ? 'block' : 'none'};
          }
          &:hover,
          &:focus-visible,
          &:has(:focus-visible) {
            ${
              isMenuButtonsAllowed
                ? `background-color: ${Color.whiteGray()};`
                : ''
            }
            .menu-button {
              display: block;
            }
          }
          &:focus-within .menu-button {
            display: block;
          }
          @media (max-width: 1024px), (pointer: coarse), (hover: none), (pointer: none) {
            .menu-button {
              display: block;
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            background-color: #fff;
            &:hover {
              background-color: #fff;
            }
          }
        `}
      >
        <div
          className={MessageStyle.container}
          style={
            isGrouped
              ? {
                  paddingTop: '0.3rem',
                  // The last message keeps the full gap above the input box.
                  paddingBottom: isLastMsg ? undefined : '0.3rem'
                }
              : undefined
          }
        >
          <div className={MessageStyle.profilePic}>
            {isProjectChannelLumine ? (
              <LumineLink picture><AiFrame ai="Lumine">
                <div className={lumineChatAvatarClass}>
                  <img
                    src={LUMINE_AVATAR_URL}
                    alt="Lumine"
                    loading="eager"
                    decoding="async"
                    onError={handleLumineAvatarError}
                    className={lumineAvatarImgClass}
                  />
                </div>
              </AiFrame></LumineLink>
            ) : isGrouped ? (
              <span
                title={displayedTimeStamp}
                aria-label={displayedTimeStamp}
                className={chatCompactTimestampClass}
              >
                {compactTimeStamp}
              </span>
            ) : (
              <ProfilePic
                style={{ width: '100%' }}
                userId={userId}
                profilePicUrl={appliedProfilePicUrl}
              />
            )}
          </div>
          <div
            className={MessageStyle.content}
            data-grouped-actions={isGrouped && isMenuButtonsAllowed}
          >
            {!isGrouped && (
              <div
                className={MessageStyle.authorRow}
                data-message-actions={isMenuButtonsAllowed}
                style={
                  isProjectChannelLumine ||
                  (projectChannelMeta?.kind === 'cli_prompt' && isViaLumineCli)
                    ? { alignItems: 'center', rowGap: '0.35rem' }
                    : undefined
                }
              >
                {isProjectChannelLumine ? (
                  <>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>
                      <LumineLink className={chatAuthorClass}>Lumine</LumineLink>
                    </span>
                    <span className={builderAiTagClass}>Builder AI</span>
                    {isViaLumineCli && projectChannelChat ? (
                      <button
                        type="button"
                        className={viaCliBadgeClass}
                        onClick={() =>
                          projectChannelChat.onOpenCliGuide(cliAgentLabel)
                        }
                        title={
                          cliAgentLabel
                            ? `Built with ${cliAgentLabel} via Lumine CLI — click to learn how to use your own AI subscription`
                            : 'Built via Lumine CLI — click to learn how to use your own AI subscription'
                        }
                        data-testid={`via-lumine-cli-badge-${messageId}`}
                      >
                        <Icon icon="code" />
                        via Lumine CLI
                        {cliAgentLabel ? ` · ${cliAgentLabel}` : ''}
                      </button>
                    ) : null}
                  </>
                ) : (
                  <>
                    <UsernameText
                      className={chatAuthorClass}
                      color="#334155"
                      textStyle={{ fontWeight: 600 }}
                      user={{
                        ...user,
                        id: userId,
                        username: appliedUsername
                      }}
                    />
                    {projectChannelMeta?.kind === 'cli_prompt' &&
                    isViaLumineCli &&
                    projectChannelChat ? (
                      <button
                        type="button"
                        className={viaCliBadgeClass}
                        onClick={() =>
                          projectChannelChat.onOpenCliGuide(cliAgentLabel)
                        }
                      >
                        <Icon icon="code" />
                        via Lumine CLI
                      </button>
                    ) : null}
                  </>
                )}
                <span className={MessageStyle.timeStamp}>
                  {displayedTimeStamp}
                </span>
              </div>
            )}
            <AskedAboutChip settings={message?.settings} />
            <WorldOriginBanner
              channelId={channelId}
              playerWorld={currentChannel?.id === channelId ? currentChannel.playerWorld : undefined}
              messageId={
                channelId === GENERAL_CHAT_ID ||
                (currentChannel?.id === channelId && currentChannel.playerWorld &&
                  Number(message?.channelId) === channelId)
                  ? Number(messageId)
                  : undefined
              }
              subchannelId={Number(subchannelId || 0)}
              settings={message?.settings}
              senderUserId={userId}
              myId={myId}
              samePlace={isGrouped && samePlace}
              canJoin={canJoinSender}
            />
            <SponsoredHelpStartChip
              settings={message?.settings}
              isAIChat={isAIChat}
            />
            {isProjectChannelLumine ? (
              <>
                <ProjectChannelLumineBody
                  surface="chat"
                  messageId={Number(messageId)}
                  content={content || ''}
                  projectMessage={projectChannelMsg}
                  branchReview={projectChannelChat?.branchReview}
                  movieTake={
                    projectChannelMsg?.movieTake ||
                    readMovieTake(
                      message || {},
                      projectChannelChat?.state?.build?.id
                    )
                  }
                  liveRun={
                    projectChannelChat?.liveRunsByMessageId.get(
                      Number(messageId)
                    ) || projectChannelMsg?.liveRun
                  }
                  buildId={projectChannelChat?.state?.build?.id}
                  buildIsPublic={projectChannelChat?.state?.build?.isPublic}
                  publishedArtifactVersionId={
                    projectChannelChat?.state?.build?.publishedArtifactVersionId
                  }
                  ownerUsername={
                    projectChannelChat?.state?.build?.ownerUsername || ''
                  }
                  isFounder={Boolean(
                    projectChannelChat?.state?.permissions?.isFounder ||
                      projectChannelChat?.state?.permissions?.isCeo
                  )}
                  actionBusyId={projectChannelChat?.actionBusyId || ''}
                  onApproveProposal={projectChannelChat?.onApproveProposal}
                  onDismissProposal={projectChannelChat?.onDismissProposal}
                  onReply={projectChannelChat?.onReply}
                  onFallbackCliTask={
                    projectChannelChat?.state?.permissions?.isFounder &&
                    projectChannelChat.askQueue.count === 1
                      ? projectChannelChat.onFallbackCliTask
                      : undefined
                  }
                  onCancelCliTask={
                    projectChannelChat?.state?.permissions?.isFounder
                      ? projectChannelChat.onCancelCliTask
                      : undefined
                  }
                  onWatchLumineCode={projectChannelChat?.onWatchLumineCode}
                  onTryOptionB={projectChannelChat?.onTryOptionB}
                  onHandToCli={projectChannelChat?.onHandToCli}
                  onInspectPreview={projectChannelChat?.onInspectPreview}
                  onInspectDiff={projectChannelChat?.onInspectDiff}
                  onToggleVote={projectChannelChat?.onToggleVote}
                />
                {cardReactions}
              </>
            ) : wandCard ? (
              <>
                <WandCard
                  card={wandCard.view}
                  place={wandCard.variant}
                  inMessageRow
                />
                {cardReactions}
              </>
            ) : sponsoredHelp ? (
              <>
                <SponsoredHelpCard
                  request={sponsoredHelp.view}
                  variant={sponsoredHelp.variant}
                  inMessageRow
                />
                {cardReactions}
              </>
            ) : (
            <Content
              appliedUsername={appliedUsername}
              channelId={channelId}
              chessSpoilerOff={chessSpoilerOff}
              chessThemeVersion={chessThemeVersion}
              currentChannel={currentChannel}
              displayedThemeColor={displayedThemeColor}
              extractedUrl={extractedUrl}
              handleAddReaction={handleAddReaction}
              handleChessSpoilerClick={handleChessSpoilerClick}
              handleEditCancel={handleEditCancel}
              handleEditDone={handleEditDone}
              handleHideAttachment={handleHideAttachment}
              handleOmokSpoilerClick={handleOmokSpoilerClick}
              handleRemoveReaction={handleRemoveReaction}
              hasChessBoardState={hasChessBoardState}
              hasOmokBoardState={hasOmokBoardState}
              isAIMessage={isAIMessage}
              isApprovalRequest={isApprovalRequest}
              isCallMsg={isCallMsg}
              isChessCountdownActive={isChessCountdownActive}
              isChessDiscussion={isChessDiscussion}
              isCielMessage={isCielMessage}
              isCurrentlyStreaming={isCurrentlyStreaming}
              isDrawOffer={isDrawOffer}
              isEditing={isEditing}
              isLastMsg={isLastMsg}
              isMenuButtonsAllowed={isMenuButtonsAllowed}
              canReact={canReact}
              isModificationNotice={isModificationNotice}
              isNotification={isNotification}
              isOmokCountdownActive={isOmokCountdownActive}
              loading={loading}
              message={message}
              myId={myId}
              omokSpoilerOff={omokSpoilerOff}
              onAcceptGroupInvitation={onAcceptGroupInvitation}
              onAcceptRewind={onAcceptRewind}
              onCancelRewindRequest={onCancelRewindRequest}
              onChessBoardClick={onChessBoardClick}
              onDeclineRewind={onDeclineRewind}
              onOmokBoardClick={onOmokBoardClick}
              onRequestRewind={onRequestRewind}
              onSetChessTarget={onSetChessTarget}
              onShowSubjectMsgsModal={onShowSubjectMsgsModal}
              partner={partner}
              pendingReactionMutations={visiblePendingReactionMutations}
              reactionsMenuShown={reactionsMenuShown}
              recentThumbUrl={recentThumbUrl}
              socketConnected={socketConnected}
              uploadStatus={uploadStatus}
              userCanEditThis={userCanEditThis}
              userId={userId}
            />
            )}
            {eligibleIdea && !wandCard && !sponsoredHelp && (
              <WebsiteSuggestion
                key={JSON.stringify([myId, messageId, userId, content])}
                viewerId={myId}
                messageId={messageId}
                authorId={Number(userId)}
                author={appliedUsername}
                text={content}
                onReply={canReply && !directChatBlocked ? replyToIdea : undefined}
              />
            )}
            <AlertActions settings={message?.settings} />
            {teamSuggestion && !isEditing && !message?.isDeleted && (
              <TeamBranchSuggestion
                key={messageId}
                suggestion={teamSuggestion}
                project={projectChannelChat?.state?.build}
                messageId={Number(messageId)}
                isFounder={canManageMainSuggestion}
                viewerUserId={myId}
                batteryOffers={projectChannelChat?.state.batteryOffers}
                asking={projectChannelChat?.actionBusyId === `ask-${messageId}`}
                running={!!projectChannelChat?.hasActiveLumineRun}
                testIdPrefix="chat-ask-lumine-btn"
                onAskLumine={
                  canAskTeamLumine ? projectChannelChat?.onAskLumine : undefined
                }
              />
            )}
            {projectChannelChat &&
            !teamSuggestion &&
            message?.rootType !== 'buildTeamBranchSuggestion' &&
            !isNotification &&
            !isAIMessage &&
            !isProjectChannelLumine &&
            !isInteractiveCard &&
            !isEditing &&
            !message?.isDeleted &&
            Number(messageId) > 0 &&
            ((canAskTeamLumine &&
              Boolean(String(content || '').trim())) ||
              projectChannelMeta?.kind === 'member_idea' ||
              (projectChannelMsg?.votes?.upvote_idea || 0) > 0) ? (
              <div className={voteRowClass} style={{ marginTop: '0.55rem' }}>
                {canAskTeamLumine &&
                Boolean(String(content || '').trim()) ? (
                  <AskLumineSplitButton
                    messageId={Number(messageId)}
                    cliDuty={projectChannelChat.state.cliDuty}
                    batteryOffers={projectChannelChat.state.batteryOffers}
                    isFounder={Boolean(projectChannelChat.state.permissions?.isFounder)}
                    activeSubchannelId={projectChannelChat.activeSubchannelId}
                    viewerUserId={projectChannelChat.viewerUserId}
                    ownerUserId={projectChannelChat.state.build.ownerId}
                    busy={projectChannelChat.actionBusyId === `ask-${messageId}`}
                    askQueue={projectChannelChat.askQueue}
                    disabled={projectChannelChat.hasActiveLumineRun}
                    testIdPrefix="chat-ask-lumine-btn"
                    onAskLumine={projectChannelChat.onAskLumine}
                  />
                ) : null}
                {projectChannelMeta?.kind === 'member_idea' ||
                (projectChannelMsg?.votes?.upvote_idea || 0) > 0 ? (
                  <button
                    type="button"
                    className={votePillClass}
                    data-active={
                      projectChannelMsg?.votes?.viewerVotes?.includes(
                        'upvote_idea'
                      )
                        ? 'true'
                        : 'false'
                    }
                    disabled={
                      projectChannelChat.actionBusyId ===
                      `vote-${messageId}-upvote_idea`
                    }
                    onClick={() =>
                      projectChannelChat.onToggleVote(
                        Number(messageId),
                        'upvote_idea'
                      )
                    }
                  >
                    <span aria-hidden="true">✨</span>
                    Upvote idea
                    {(projectChannelMsg?.votes?.upvote_idea || 0) > 0
                      ? ` · ${projectChannelMsg!.votes.upvote_idea}`
                      : ''}
                  </button>
                ) : null}
              </div>
            ) : null}
            {projectChannelChat &&
            projectChannelChat.activeSubchannelId === 0 &&
            projectChannelChat.state.shareholderAsk &&
            !teamSuggestion &&
            message?.rootType !== 'buildTeamBranchSuggestion' &&
            !isNotification &&
            !isAIMessage &&
            !isProjectChannelLumine &&
            !isInteractiveCard &&
            !isEditing &&
            !message?.isDeleted &&
            Number(messageId) > 0 ? (
              <ShareholderAskCard
                messageId={Number(messageId)}
                hasMessageContent={Boolean(String(content || '').trim())}
                activeSubchannelId={projectChannelChat.activeSubchannelId}
                shareholderAsk={projectChannelChat.state.shareholderAsk}
                request={findShareholderRequestForMessage(
                  projectChannelChat.state.shareholderAsk,
                  Number(messageId)
                )}
                viewerUserId={projectChannelChat.viewerUserId}
                isFounder={Boolean(
                  projectChannelChat.state.permissions?.isFounder
                )}
                ownerUsername={projectChannelChat.state.build.ownerUsername}
                busyId={projectChannelChat.actionBusyId}
                onCreateRequest={projectChannelChat.onCreateShareholderAsk}
                onVote={projectChannelChat.onVoteShareholderAsk}
                onDecide={projectChannelChat.onDecideShareholderAsk}
              />
            ) : null}
            {actionButtons}
          </div>
          {reportModalShown && canReport && (
            <ReportMessageModal
              messageId={messageId}
              reportedUser={
                isProjectChannelLumine
                  ? { id: 0, username: 'Lumine' }
                  : { id: userId, username: appliedUsername }
              }
              onHide={() => setReportModalShown(false)}
            />
          )}
          {messageRewardModalShown && genericActionsAllowed && (
            <MessageRewardModal
              key={`${message.id}:${userId}`}
              userToReward={{
                username: appliedUsername,
                id: userId
              }}
              onSubmit={async ({
                reasonId,
                amount
              }: {
                reasonId: number;
                amount: number;
              }) => {
                await onRewardMessageSubmit({ amount, reasonId, message });
                setMessageRewardModalShown(false);
              }}
              onHide={() => setMessageRewardModalShown(false)}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  );

  function replyToIdea() {
    const target = { ...message, thumbUrl: thumbUrl || recentThumbUrl, timeStamp };
    onSetReplyTarget({ channelId, subchannelId, target });
    onReplyClick(target);
  }

  async function handleBookmarkMessage(
    targetMessageId: number,
    bookmarkView: BookmarkView
  ) {
    if (!isAIChat || (!isAIMessage && userId !== myId)) {
      return;
    }
    try {
      const bookmark = await bookmarkChatMessage({
        messageId: targetMessageId,
        channelId,
        topicId: subjectId
      });
      if (bookmark) {
        onAddBookmarkedMessage({
          channelId,
          topicId: subjectId,
          bookmark,
          view: bookmarkView
        });
      }
    } catch (error) {
      console.error(error);
    }
  }

  async function submitReactionMutation({
    mutation,
    reaction
  }: {
    mutation: PendingReactionMutation;
    reaction: string;
  }) {
    if (!messageId || !myId || pendingReactionMutationsRef.current[reaction]) {
      return;
    }

    const userAlreadyReacted = (message.reactions || []).some(
      (messageReaction: { type?: string; userId?: number }) =>
        messageReaction.type === reaction &&
        Number(messageReaction.userId) === Number(myId)
    );
    if (
      (mutation === 'add' && userAlreadyReacted) ||
      (mutation === 'remove' && !userAlreadyReacted)
    ) {
      return;
    }

    setPendingReactionMutation(reaction, mutation);
    try {
      // Track the request immediately, but only reveal its spinner after the
      // shared grace period. Reaction membership and counts stay unchanged
      // until this writer-backed snapshot supplies canonical state.
      const ownerUserId = myId;
      const response =
        mutation === 'add'
          ? await postChatReaction({ messageId, reaction })
          : await removeChatReaction({ messageId, reaction });
      const applied = await reconcileCanonicalReactionResponse({
        response,
        ownerUserId
      });
      if (!applied) {
        if (response?.success === true) {
          // A pre-revision worker confirms only that the write succeeded. Its
          // legacy socket event is reconciled separately into canonical state;
          // do not report that confirmed write as a failure or synthesize it.
          return;
        }
        throw new Error('Invalid canonical chat reaction response');
      }
    } catch (error) {
      console.error(error);
      showToast({
        message: 'Couldn’t confirm that reaction. Please try again.'
      });
    } finally {
      setPendingReactionMutation(reaction, null);
    }
  }

  function setPendingReactionMutation(
    reaction: string,
    mutation: PendingReactionMutation | null
  ) {
    const nextPendingReactionMutations = {
      ...pendingReactionMutationsRef.current
    };
    if (mutation) {
      nextPendingReactionMutations[reaction] = mutation;
    } else {
      delete nextPendingReactionMutations[reaction];
    }
    pendingReactionMutationsRef.current = nextPendingReactionMutations;

    const existingTimer = pendingReactionIndicatorTimersRef.current[reaction];
    if (existingTimer) {
      clearTimeout(existingTimer);
      delete pendingReactionIndicatorTimersRef.current[reaction];
    }

    if (mutation) {
      pendingReactionIndicatorTimersRef.current[reaction] = setTimeout(() => {
        delete pendingReactionIndicatorTimersRef.current[reaction];
        if (pendingReactionMutationsRef.current[reaction] !== mutation) return;
        setVisiblePendingReactionMutations((current) => ({
          ...current,
          [reaction]: mutation
        }));
      }, LOADING_INDICATOR_GRACE_PERIOD_MS);
      return;
    }

    setVisiblePendingReactionMutations((current) => {
      if (!current[reaction]) return current;
      const nextVisiblePendingReactionMutations = { ...current };
      delete nextVisiblePendingReactionMutations[reaction];
      return nextVisiblePendingReactionMutations;
    });
  }
}

export default memo(MessageBody);
