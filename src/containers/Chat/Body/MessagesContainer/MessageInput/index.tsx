import {
  useCanAskTeamLumine,
  useTeamChatLumineAccess
} from '~/components/Build/ProjectChannel/teamChatLumineAccess';
import { useProjectChannelChat } from '~/components/Build/ProjectChannel/ChatContext';
import { v4 as uuidv4 } from 'uuid';
import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import ChessTarget from '../ChessTarget';
import { loadAskStarters } from '~/containers/App/QuickAsk/askSuggestions';
import AiEnergyCard from '~/components/AiEnergyCard';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import InputArea from './InputArea';
import TargetMessagePreview from '../TargetMessagePreview';
import TargetSubjectPreview from '../TargetSubjectPreview';
import UploadFileModal from '~/components/Modals/UploadFileModal';
import AlertModal from '~/components/Modals/AlertModal';
import {
  aiVoiceSession,
  submitAiVoiceText,
  getVoiceDelivery
} from '~/helpers/aiVoiceCall';
import { isMobile } from '~/helpers';
import { stringIsEmpty, finalizeEmoji } from '~/helpers/stringHelpers';
import { getChatMessageLengthError } from '~/helpers/chatMessageSend';
import {
  mb,
  returnMaxUploadSize,
  GENERAL_CHAT_ID,
  isWebsiteAgentEnabledFor,
  ZERO_TWINKLE_ID,
  CIEL_TWINKLE_ID
} from '~/constants/defaultValues';
import {
  useAppContext,
  useChatContext,
  useInputContext,
  useKeyContext,
  useNotiContext,
  useViewContext
} from '~/contexts';
import {
  errorHasActualCommunityFundsBalance,
  isCommunityFundRechargeAvailable
} from '~/helpers/aiEnergy';
import LocalContext from '../../../Context';
import LeftButtons from './LeftButtons';
import RightButtons from './RightButtons';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import AgentSuggestions, { readAgentSuggestions } from './AgentSuggestions';
import {
  clearAttachedConceptLab,
  getAttachedConceptLab,
  registerComposerFocusCallback,
  subscribeConceptLabStore
} from '~/helpers/conceptLabStore';
import { dismissWebsiteAgentPrompts } from '~/containers/App/WebsiteAgentSpotlight';
import { topicPostingAccess } from '../../../topicPosting';
import { getComposerActionCount, getComposerLayout } from './composerLayout';
import {
  composerAskLumineActionBtnClass,
  composerAskLumineBannerActionsClass,
  composerAskLumineBannerClass,
  composerAskLumineBannerTextClass,
  composerAskLumineDismissBtnClass,
  composerAskRunnerMenuClass,
  composerAskRunnerMenuItemClass,
  composerRowClass,
  composerRowContainerClass
} from './composerStyles';
import {
  applyAskSendPostFailure,
  applyAskSendRetryResult,
  applyAskSendServerAck,
  beginArmedSendSubmit,
  createInitialTeamChatAskSendState,
  isReplyTargetLumineMessage,
  resolveTeamChatArmedRunner,
  toggleArmedState,
  type TeamChatAskSendState
} from './teamChatAskSendState';
import {
  CommentWandModal,
  useCommentOpenWand
} from '~/components/SponsoredHelp/CommentWandButton';
import {
  OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP,
  OPEN_WAND_DM_DEFAULT_SPONSOR_CAP
} from '~/helpers/sponsoredHelp';
import { sendChatOpenWandCard, type ChatSendResult } from './chatWandSend';

const deviceIsMobileOS = isMobile(navigator);

interface AiUsageRequirement {
  key: string;
  label: string;
  done: boolean;
  current?: number;
  required?: number;
}

interface AiUsagePolicy {
  // recharge opens under 5% (Mikey 11-28)
  canRecharge?: boolean;
  dayIndex?: number;
  hasVerifiedEmail: boolean;
  identityType?: 'verified_email' | 'separate_verified_email' | 'user';
  isLegacyUnverifiedIdentity?: boolean;
  baseEnergyUnitsPerDay?: number;
  energyLimit?: number;
  energyUsed?: number;
  energyCharged?: number;
  energyOverflow?: number;
  energyRemaining?: number;
  energyPercent?: number;
  energySegments?: number;
  energySegmentsRemaining?: number;
  energyUnitsPerSegment?: number;
  lowEnergyUsed?: number;
  currentMode?: 'full_quality' | 'low_energy';
  lastUsageOverflowed?: boolean;
  communityFundRechargeCoinsToday?: number;
  communityFundRechargeCoinsRemaining?: number;
  communityFundRechargeCoinsDailyCap?: number;
  baseRepliesPerDay: number;
  resetPurchasesToday: number;
  resetCost: number;
  repliesPerDay: number;
  repliesToday: number;
  repliesRemaining: number;
  communityFundResetEligibility?: {
    eligible: boolean;
    requirements: AiUsageRequirement[];
  };
}

// A Zero/Ciel chat this long without a message counts as quiet.
const STARTER_QUIET_SECONDS = 6 * 60 * 60;

export default function MessageInput({
  currentTransactionId,
  selectedChannelId = 0,
  innerRef,
  currentlyStreamingAIMsgId,
  isBanned,
  isRestrictedChannel,
  isRespondingToSubject,
  isTwoPeopleChannel,
  isCrewChannel = false,
  isCielChannel,
  videoAndWandHidden = false,
  isZeroChannel,
  topicPostingNotice,
  topicPostingChecking = false,
  topicPostingCheckFailed = false,
  isOwnerPostingOnly,
  isOwner,
  topicId,
  loading,
  onChessButtonClick,
  onOmokButtonClick,
  onWordleButtonClick,
  onHeightChange,
  onReplyTargetHeightChange,
  onMessageSubmit,
  onScrollToBottom,
  onSelectVideoButtonClick,
  onSetTransactionModalShown,
  onSetTextAreaHeight,
  chessTarget,
  replyTarget,
  recipientId,
  recipientUsername,
  selectedTab,
  socketConnected,
  subchannelId,
  legacyTopicObj,
  onRegisterSetText = () => null,
  onRegisterAiUsagePolicyUpdate = () => null,
  onRegisterAiMessageSaveError = () => null,
  onAiUsagePolicyHeightChange = () => null
}: {
  currentTransactionId: number;
  selectedChannelId: number;
  innerRef: any;
  currentlyStreamingAIMsgId: number;
  isBanned: boolean;
  isCielChannel: boolean;
  videoAndWandHidden?: boolean;
  isZeroChannel: boolean;
  isOwner: boolean;
  isRestrictedChannel: boolean;
  isRespondingToSubject: boolean;
  isTwoPeopleChannel: number | boolean;
  // a Bridge Builder crew chat, where members call Zero or Ciel by @mention
  isCrewChannel?: boolean;
  // who can post in this topic, when you can't ('' when you can)
  topicPostingNotice: string;
  // the rule is still being read (typed text is kept)
  topicPostingChecking?: boolean;
  // the rule couldn't be read; the member may type, the server decides
  topicPostingCheckFailed?: boolean;
  isOwnerPostingOnly: boolean;
  loading: boolean;
  onChessButtonClick: () => any;
  onOmokButtonClick: () => any;
  onWordleButtonClick: () => any;
  onHeightChange: (v: number) => any;
  onReplyTargetHeightChange: (height: number) => void;
  onMessageSubmit: (v: any) => any;
  onScrollToBottom: () => any;
  onSelectVideoButtonClick: () => any;
  onSetTextAreaHeight: (v: number) => any;
  onSetTransactionModalShown: (v: boolean) => any;
  chessTarget: any;
  replyTarget: any;
  recipientId?: number;
  recipientUsername?: string;
  selectedTab: string;
  socketConnected: boolean;
  subchannelId: number;
  topicId: number;
  legacyTopicObj: any;
  onRegisterSetText?: (handler: ((text: string) => void) | null) => void;
  onRegisterAiUsagePolicyUpdate?: (
    handler: ((policy?: AiUsagePolicy | null) => void) | null
  ) => void;
  onRegisterAiMessageSaveError?: (
    handler:
      | ((payload: {
          content?: string;
          error?: any;
          aiUsagePolicy?: AiUsagePolicy | null;
          channelId?: number;
          subchannelId?: number;
          topicId?: number;
        }) => void)
      | null
  ) => void;
  onAiUsagePolicyHeightChange?: (height: number) => void;
}) {
  const AI_FEATURES_DISABLED = useViewContext(
    (v) => v.state.aiFeaturesDisabled
  );
  const banned = useKeyContext((v) => v.myState.banned);
  const fileUploadLvl = useKeyContext((v) => v.myState.fileUploadLvl);
  const myId = useKeyContext((v) => v.myState.userId);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const communityFunds = useKeyContext((v) => v.myState.communityFunds);
  const communityFundsLoaded = useKeyContext(
    (v) => v.myState.communityFundsLoaded
  );
  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const purchaseAiEnergyRecharge = useAppContext(
    (v) => v.requestHelpers.purchaseAiEnergyRecharge
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const voiceState = useSyncExternalStore(
    aiVoiceSession.subscribe,
    aiVoiceSession.getSnapshot
  );
  const aiCallChannelId = useChatContext((v) => v.state.aiCallChannelId);
  const isAICallOngoing = useMemo(
    () =>
      aiCallChannelId === selectedChannelId ||
      (voiceState.phase !== 'text' &&
        voiceState.channelId === selectedChannelId),
    [aiCallChannelId, selectedChannelId, voiceState.phase, voiceState.channelId]
  );
  const isAIChannel = useMemo(
    () => isZeroChannel || isCielChannel,
    [isZeroChannel, isCielChannel]
  );
  // Team Chat spends Energy on Ask Lumine only. Ordinary messages must
  // retain the group composer and never wait for a balance or recharge.
  const canAskTeamLumine = useCanAskTeamLumine(selectedChannelId, subchannelId);
  const teamChatLumineAccess = useTeamChatLumineAccess(
    selectedChannelId,
    subchannelId
  );
  const projectChannelChat = useProjectChannelChat();
  const isArchivedBranchSubchannel = Boolean(
    Number(subchannelId || 0) > 0 &&
      projectChannelChat?.state?.roomPermissions?.isArchived &&
      Number(projectChannelChat?.state?.roomPermissions?.subchannelId || 0) ===
        Number(subchannelId || 0)
  );
  const effectiveIsRestrictedChannel =
    isRestrictedChannel || isArchivedBranchSubchannel;
  const showEnergy = isAIChannel || canAskTeamLumine;
  const openWand = useCommentOpenWand({
    disabled: isAIChannel || videoAndWandHidden
  });
  const [askSendState, setAskSendState] = useState<TeamChatAskSendState>(() =>
    createInitialTeamChatAskSendState()
  );
  const [askRunnerMenuOpen, setAskRunnerMenuOpen] = useState(false);
  const askRunnerMenuRef = useRef<HTMLDivElement | null>(null);
  const [retryingAskIntent, setRetryingAskIntent] = useState(false);
  const [checkingDelivery, setCheckingDelivery] = useState(false);
  const askSendStateRef = useRef(askSendState);
  askSendStateRef.current = askSendState;

  const isDirectReplyToLumine = useMemo(
    () =>
      canAskTeamLumine &&
      isReplyTargetLumineMessage(replyTarget, projectChannelChat?.messagesById),
    [canAskTeamLumine, replyTarget, projectChannelChat?.messagesById]
  );

  // Reset armed toggle & transient Ask state on actor/room/access change
  useEffect(() => {
    setAskSendState(createInitialTeamChatAskSendState());
    setAskRunnerMenuOpen(false);
    setRetryingAskIntent(false);
    setCheckingDelivery(false);
  }, [myId, selectedChannelId, subchannelId, canAskTeamLumine]);

  // Auto-disarm if replying directly to a Lumine message (direct reply already asks Lumine)
  useEffect(() => {
    if (isDirectReplyToLumine && askSendStateRef.current.armed) {
      setAskSendState((prev) => (prev.armed ? { ...prev, armed: false } : prev));
      setAskRunnerMenuOpen(false);
    }
  }, [isDirectReplyToLumine]);

  // Dismiss armed runner picker on outside tap/click or Escape
  useEffect(() => {
    if (!askRunnerMenuOpen) return;
    function handleOutside(event: PointerEvent) {
      if (
        askRunnerMenuRef.current &&
        !askRunnerMenuRef.current.contains(event.target as Node)
      ) {
        setAskRunnerMenuOpen(false);
      }
    }
    function handleEsc(event: KeyboardEvent) {
      if (event.key === 'Escape') setAskRunnerMenuOpen(false);
    }
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [askRunnerMenuOpen]);

  // Consume armed toggle ONLY on confirmed server ack for matching clientNonce;
  // restore draft & keep armed switch on definite post failure!
  useEffect(() => {
    if (!canAskTeamLumine || !projectChannelChat?.registerAskIntentOutcomeListener) {
      return;
    }
    return projectChannelChat.registerAskIntentOutcomeListener({
      onSaved: ({ clientNonce, messageId, receipt }) => {
        setAskSendState((prev) => {
          const { nextState } = applyAskSendServerAck({
            state: prev,
            clientNonce,
            messageId,
            receipt
          });
          return nextState;
        });
        setAskRunnerMenuOpen(false);
      },
      onSaveFailed: ({
        clientNonce,
        content,
        channelId: failedChannelId,
        subchannelId: failedSubchannelId,
        error
      }) => {
        if (
          Number(failedChannelId) !== Number(prevChannelId.current) ||
          Number(failedSubchannelId || 0) !== Number(prevSubchannelId.current || 0)
        ) {
          return;
        }
        setAskSendState((prev) =>
          applyAskSendPostFailure({
            state: prev,
            clientNonce,
            errorMessage:
              typeof error?.message === 'string' && error.message.trim()
                ? error.message
                : undefined
          })
        );
        if (content && stringIsEmpty(textRef.current)) {
          handleSetText(content);
        }
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAskTeamLumine, projectChannelChat]);

  const askLumineToggleShown =
    canAskTeamLumine && !isAIChannel && !isDirectReplyToLumine;
  const askLumineRoomLabel = teamChatLumineAccess?.roomLabel || 'Main';
  const resolvedArmedRunner = useMemo(
    () =>
      resolveTeamChatArmedRunner({
        cliDuty: projectChannelChat?.state?.cliDuty,
        askQueue: projectChannelChat?.askQueue,
        selectedRunner: askSendState.selectedRunner,
        roomLabel: askLumineRoomLabel
      }),
    [
      projectChannelChat?.state?.cliDuty,
      projectChannelChat?.askQueue,
      askSendState.selectedRunner,
      askLumineRoomLabel
    ]
  );
  const enabledCliAgents = useMemo(
    () =>
      (projectChannelChat?.state?.cliDuty?.agents || []).filter(
        (agent) => agent.isEnabled
      ),
    [projectChannelChat?.state?.cliDuty?.agents]
  );
  const isAskLumineBusy = Boolean(
    canAskTeamLumine &&
      projectChannelChat?.hasActiveLumineRun &&
      !projectChannelChat?.askQueue?.agent
  );
  const aiInputDisabled = useMemo(
    () => AI_FEATURES_DISABLED && isAIChannel,
    [AI_FEATURES_DISABLED, isAIChannel]
  );
  const isAIActuallyStreaming = Boolean(currentlyStreamingAIMsgId);
  const getInputStateValue = useInputContext((v) => v.getInputStateValue);

  const textForThisChannel = useMemo(
    () => {
      const inputKey =
        'chat' + selectedChannelId + (subchannelId ? `/${subchannelId}` : '');
      return getInputStateValue(inputKey)?.text || '';
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selectedChannelId, subchannelId]
  );
  const [inputText, setInputText] = useState(textForThisChannel);
  const [coolingDown, setCoolingDown] = useState(false);
  const [isNarrowViewport, setIsNarrowViewport] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia(`(max-width: ${mobileMaxWidth})`).matches
  );
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mediaQuery = window.matchMedia(`(max-width: ${mobileMaxWidth})`);
    setIsNarrowViewport(mediaQuery.matches);
    const handleViewportChange = (event: MediaQueryListEvent) => {
      setIsNarrowViewport(event.matches);
    };
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleViewportChange);
      return () =>
        mediaQuery.removeEventListener('change', handleViewportChange);
    }
    mediaQuery.addListener(handleViewportChange);
    return () => mediaQuery.removeListener(handleViewportChange);
  }, []);
  const buttonRole = useRoleColor('button', { fallback: 'logoBlue' });
  const buttonHoverRole = useRoleColor('buttonHovered', {
    fallback: buttonRole.colorKey
  });
  const buttonColorKey = buttonRole.colorKey;
  const buttonHoverColorKey = buttonHoverRole.colorKey || buttonColorKey;
  const nextDayTimeStamp = useNotiContext(
    (v) => v.state.todayStats.nextDayTimeStamp
  );
  const globalAiUsagePolicy = useNotiContext(
    (v) => v.state.todayStats.aiUsagePolicy as AiUsagePolicy | null
  );
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions.onUpdateTodayStats
  );
  const {
    onFileUpload,
    actions: {
      onEnterComment,
      onSetIsRespondingToSubject,
      onSetChessTarget,
      onSetReplyTarget
    }
  } = useContext(LocalContext);
  const prevChannelId = useRef(selectedChannelId);
  const prevSubchannelId = useRef(subchannelId);
  const maxSize = useMemo(
    () => (isAIChannel ? 20 * mb : returnMaxUploadSize(fileUploadLvl)),
    [fileUploadLvl, isAIChannel]
  );
  const textRef = useRef(textForThisChannel);
  const inputCoolingDown = useRef(false);
  const timerRef: React.RefObject<any> = useRef(null);
  const timerRef2: React.RefObject<any> = useRef(null);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [alertModalTitle, setAlertModalTitle] = useState('');
  const [alertModalContent, setAlertModalContent] = useState('');
  const [fileObj, setFileObj] = useState<File | File[] | null>(null);
  const [uploadModalShown, setUploadModalShown] = useState(false);
  const [aiUsagePolicy, setAiUsagePolicy] = useState<AiUsagePolicy | null>(
    null
  );
  const [aiUsagePolicyLoading, setAiUsagePolicyLoading] = useState(false);
  const [aiUsagePolicyLoadFailed, setAiUsagePolicyLoadFailed] = useState(false);
  const [aiUsageResetLoading, setAiUsageResetLoading] = useState(false);
  const aiUsagePolicyRef = useRef<AiUsagePolicy | null>(null);
  // The suggestion row sits with the AI Energy card and is measured with it,
  // so the message list leaves room for both.
  const agentSuggestionsRowRef = useRef<HTMLDivElement>(null);
  const aiUsagePolicyCardRef = useRef<HTMLDivElement | null>(null);
  const aiUsagePolicyHeightRef = useRef(0);
  const isAIChannelRef = useRef(false);
  const showEnergyRef = useRef(showEnergy);
  const isMountedRef = useRef(true);
  const [wandModalOrigin, setWandModalOrigin] = useState<{
    channelId: number;
    subchannelId: number;
    selectedTab: string;
    topicId: number;
    originText: string;
  } | null>(null);
  const aiMessageSaveErrorContextRef = useRef({
    selectedChannelId,
    selectedTab,
    subchannelId,
    topicId
  });

  aiUsagePolicyRef.current = aiUsagePolicy;
  isAIChannelRef.current = isAIChannel;
  showEnergyRef.current = showEnergy;
  aiMessageSaveErrorContextRef.current = {
    selectedChannelId,
    selectedTab,
    subchannelId,
    topicId
  };

  useEffect(() => {
    onRegisterSetText(handleSetText);
    return () => onRegisterSetText(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterSetText, selectedChannelId, subchannelId]);

  useEffect(() => {
    onRegisterAiUsagePolicyUpdate(applyConfirmedAiUsagePolicy);
    return () => onRegisterAiUsagePolicyUpdate(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterAiUsagePolicyUpdate, selectedChannelId, subchannelId]);

  useEffect(() => {
    onRegisterAiMessageSaveError(handleAiMessageSaveError);
    return () => onRegisterAiMessageSaveError(null);
    // handleAiMessageSaveError reads topic/tab state from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onRegisterAiMessageSaveError, selectedChannelId, subchannelId]);

  useEffect(() => {
    if (
      prevChannelId.current !== selectedChannelId ||
      prevSubchannelId.current !== subchannelId
    ) {
      openWand.closeModal();
      clearTimeout(timerRef2.current);
      onEnterComment({
        contentType: 'chat',
        contentId: prevChannelId.current,
        targetKey: prevSubchannelId.current,
        text: textRef.current
      });
      handleSetText('');
    }
    prevChannelId.current = selectedChannelId;
    prevSubchannelId.current = subchannelId;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChannelId, subchannelId]);

  useEffect(() => {
    handleSetText(textForThisChannel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textForThisChannel]);

  useEffect(() => {
    const inputHeight = innerRef.current?.clientHeight;
    if (!loading) {
      onHeightChange(inputHeight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [innerRef, loading]);

  useEffect(() => {
    if (!deviceIsMobileOS) {
      innerRef.current?.focus();
    }
  }, [selectedChannelId, subchannelId, innerRef]);

  useEffect(() => {
    if (!showEnergy || !myId) {
      setAiUsagePolicy(null);
      setAiUsagePolicyLoadFailed(false);
      setAiUsagePolicyLoading(false);
      return;
    }
    let cancelled = false;
    loadAiUsagePolicy({ isCancelled: () => cancelled });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showEnergy, myId, selectedChannelId]);

  useEffect(() => {
    if (!showEnergy || !globalAiUsagePolicy) return;
    applyConfirmedAiUsagePolicy(globalAiUsagePolicy);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [globalAiUsagePolicy, showEnergy]);

  useEffect(() => {
    let animationFrame: number | null = null;
    const reportHeight = () => {
      animationFrame = null;
      reportAiUsagePolicyHeight();
    };
    const scheduleHeightReport = () => {
      if (typeof requestAnimationFrame === 'function') {
        if (animationFrame !== null) {
          cancelAnimationFrame(animationFrame);
        }
        animationFrame = requestAnimationFrame(reportHeight);
        return;
      }
      reportHeight();
    };

    scheduleHeightReport();

    const policyCard = aiUsagePolicyCardRef.current;
    let observer: ResizeObserver | null = null;
    const suggestionsRow = agentSuggestionsRowRef.current;
    if (
      (policyCard || suggestionsRow) &&
      typeof ResizeObserver !== 'undefined'
    ) {
      observer = new ResizeObserver(scheduleHeightReport);
      if (policyCard) observer.observe(policyCard);
      if (suggestionsRow) observer.observe(suggestionsRow);
    }

    return () => {
      if (
        animationFrame !== null &&
        typeof cancelAnimationFrame === 'function'
      ) {
        cancelAnimationFrame(animationFrame);
      }
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    aiUsagePolicy,
    aiUsagePolicyLoadFailed,
    aiUsagePolicyLoading,
    aiUsageResetLoading,
    showEnergy,
    isAIChannel
  ]);

  const messageLengthError = useMemo(
    () => getChatMessageLengthError(inputText),
    [inputText]
  );

  const isExceedingCharLimit = !!messageLengthError;
  // A suggestion tap sends text that is not in the box; its length error is
  // shown the same way until the box changes.
  const [overrideLengthError, setOverrideLengthError] = useState<string | null>(
    null
  );
  useEffect(() => {
    setOverrideLengthError(null);
  }, [inputText, selectedChannelId]);

  const aiUsageBlocked = useMemo(() => {
    if (!isAIChannel) return false;
    if (!aiUsagePolicy) return true;
    return false;
  }, [aiUsagePolicy, isAIChannel]);

  useEffect(() => {
    isMountedRef.current = true;
    return function saveTextBeforeUnmount() {
      isMountedRef.current = false;
      clearTimeout(timerRef2.current);
      onEnterComment({
        contentType: 'chat',
        contentId: prevChannelId.current,
        targetKey: prevSubchannelId.current,
        text: textRef.current
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A suggestion tap or instant wand card sends its own text through the same
  // canonical path as typing.
  const handleSendMsg = useCallback(
    async (
      overrideText?: unknown,
      options?: { suppressDefaultErrorAlert?: boolean }
    ): Promise<ChatSendResult> => {
      const messageText =
        typeof overrideText === 'string' ? overrideText : inputText;
      if (loading) return { sent: false, reason: 'loading' };
      if (aiInputDisabled) return { sent: false, reason: 'disabled' };
      if (stringIsEmpty(messageText)) return { sent: false, reason: 'empty' };
      const postingBlocked =
        effectiveIsRestrictedChannel ||
        !!topicPostingNotice ||
        (isOwnerPostingOnly && selectedTab !== 'topic' && !isOwner);
      if (postingBlocked) {
        return {
          sent: false,
          reason: 'restricted',
          errorMessage: topicPostingNotice || undefined
        };
      }
      // Checked on the text being sent (a suggestion tap overrides the input),
      // before either path: a voice call sends over the socket directly.
      const sendLengthError = getChatMessageLengthError(messageText);
      if (sendLengthError) {
        if (typeof overrideText === 'string') {
          setOverrideLengthError(sendLengthError);
        }
        return {
          sent: false,
          reason: 'too_long',
          errorMessage: sendLengthError
        };
      }

      const callTopicId = selectedTab === 'topic' ? topicId : 0;
      const callMessage = finalizeEmoji(messageText);
      if (
        (isAIChannel && aiVoiceSession.getSnapshot().phase !== 'text') ||
        getVoiceDelivery(callMessage, selectedChannelId, callTopicId)
      ) {
        if (banned?.aiChat) return { sent: false, reason: 'banned' };
        if (inputCoolingDown.current) {
          return { sent: false, reason: 'cooling_down' };
        }
        inputCoolingDown.current = true;
        const callChannelId = selectedChannelId;
        const callSubchannelId = subchannelId;
        try {
          await submitAiVoiceText(callMessage, callChannelId, callTopicId);
          // A confirmed send clears only its own draft, never words typed
          // while waiting or a different topic's box after navigation.
          if (
            prevChannelId.current === callChannelId &&
            prevSubchannelId.current === callSubchannelId
          ) {
            if (textRef.current === messageText) {
              handleSetText('');
              onSetTextAreaHeight(0);
            }
          } else {
            const draftKey =
              'chat' +
              callChannelId +
              (callSubchannelId ? `/${callSubchannelId}` : '');
            if (getInputStateValue(draftKey)?.text === messageText)
              onEnterComment({
                contentType: 'chat',
                contentId: callChannelId,
                targetKey: callSubchannelId,
                text: ''
              });
          }
          return { sent: true };
        } catch (error) {
          setAlertModalTitle('Message not sent');
          setAlertModalContent(
            error instanceof Error
              ? error.message
              : 'Your draft is kept. Please try again.'
          );
          setAlertModalShown(true);
          return {
            sent: false,
            reason: 'error',
            errorMessage: error instanceof Error ? error.message : undefined
          };
        } finally {
          startCoolingDown(500);
        }
      }

      const currentAiUsagePolicy = aiUsagePolicyRef.current;
      if (isAIChannelRef.current) {
        if (!currentAiUsagePolicy) {
          if (!options?.suppressDefaultErrorAlert) {
            setAlertModalTitle('AI Energy');
            setAlertModalContent(
              'Checking AI Energy. Please try again in a moment.'
            );
            setAlertModalShown(true);
          }
          return { sent: false, reason: 'ai_policy_loading' };
        }
      }

      if (inputCoolingDown.current) {
        resetCoolingDown(700);
        return { sent: false, reason: 'cooling_down' };
      }

      // Lock immediately to prevent race condition with rapid clicks
      inputCoolingDown.current = true;

      if (!socketConnected) {
        inputCoolingDown.current = false;
        return { sent: false, reason: 'disconnected' };
      }

      if (isAIActuallyStreaming) {
        inputCoolingDown.current = false;
        return { sent: false, reason: 'ai_streaming' };
      }

      // Human-chat ban only blocks human channels; AI channels use aiChat.
      if ((!isAIChannel && banned?.chat) || (isAIChannel && banned?.aiChat)) {
        inputCoolingDown.current = false;
        return { sent: false, reason: 'banned' };
      }

      startCoolingDown(500);

      innerRef.current?.focus();

      // Sending something new answers any open Zero/Ciel prompt with "not now".
      if (isAIChannel) dismissWebsiteAgentPrompts();
      const sendChannelId = selectedChannelId;
      const sendSubchannelId = subchannelId;
      const submittedMessage = finalizeEmoji(messageText);
      const isArmedTeamChatSubmit =
        askLumineToggleShown &&
        askSendStateRef.current.armed &&
        !isDirectReplyToLumine;
      let lumineAskIntentEnvelope: Record<string, any> | null = null;
      if (isArmedTeamChatSubmit) {
        const prepared = beginArmedSendSubmit({
          state: askSendStateRef.current,
          text: submittedMessage,
          channelId: sendChannelId,
          subchannelId: sendSubchannelId,
          runner: resolvedArmedRunner,
          makeNonce: () => uuidv4()
        });
        askSendStateRef.current = prepared.nextState;
        setAskSendState(prepared.nextState);
        setAskRunnerMenuOpen(false);
        lumineAskIntentEnvelope = prepared.envelope;
      }
      try {
        if (sendChannelId === 0) {
          handleSetText('');
        }
        await onMessageSubmit({
          message: submittedMessage,
          subchannelId: sendSubchannelId,
          selectedTab,
          topicId,
          ...(lumineAskIntentEnvelope
            ? { lumineAskIntent: lumineAskIntentEnvelope }
            : {})
        });
        if (
          isMountedRef.current &&
          prevChannelId.current === sendChannelId &&
          prevSubchannelId.current === sendSubchannelId
        ) {
          handleSetText('');
          clearTimeout(timerRef2.current);
          onSetTextAreaHeight(0);
        }
        onEnterComment({
          contentType: 'chat',
          contentId: sendChannelId,
          targetKey: sendSubchannelId,
          text: ''
        });
        return { sent: true };
      } catch (error: any) {
        console.error(error);
        if (lumineAskIntentEnvelope?.clientNonce) {
          setAskSendState((prev) =>
            applyAskSendPostFailure({
              state: prev,
              clientNonce: String(lumineAskIntentEnvelope!.clientNonce),
              errorMessage:
                typeof error?.message === 'string' ? error.message : undefined
            })
          );
        }
        if (
          (sendChannelId === 0 || Boolean(lumineAskIntentEnvelope)) &&
          isMountedRef.current &&
          prevChannelId.current === sendChannelId &&
          prevSubchannelId.current === sendSubchannelId
        ) {
          handleSetText(submittedMessage);
        }
        if (error?.aiUsagePolicy) {
          applyConfirmedAiUsagePolicy(error.aiUsagePolicy);
        }
        if (
          isMountedRef.current &&
          !options?.suppressDefaultErrorAlert &&
          (error?.code?.startsWith?.('zero_ciel_ai_') || error?.message)
        ) {
          setAlertModalTitle(isAIChannel ? 'AI Energy' : 'Message not sent');
          setAlertModalContent(
            error?.message ||
              (isAIChannel
                ? 'Unable to send AI message.'
                : 'Unable to send message right now.')
          );
          setAlertModalShown(true);
        }
        return {
          sent: false,
          reason: 'error',
          errorMessage:
            typeof error?.message === 'string' ? error.message : undefined
        };
      }

      function resetCoolingDown(delay = 500) {
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          setCoolingDown(false);
          inputCoolingDown.current = false;
        }, delay);
      }

      function startCoolingDown(delay = 500) {
        setCoolingDown(true);
        inputCoolingDown.current = true;
        resetCoolingDown(delay);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      aiInputDisabled,
      banned?.chat,
      banned?.aiChat,
      isAIChannel,
      isAIActuallyStreaming,
      isOwner,
      isOwnerPostingOnly,
      isRestrictedChannel,
      selectedChannelId,
      selectedTab,
      subchannelId,
      topicId,
      topicPostingNotice,
      innerRef,
      loading,
      onEnterComment,
      onMessageSubmit,
      onSetTextAreaHeight,
      socketConnected,
      inputText
    ]
  );

  const handleSendMsgRef = useRef(handleSendMsg);
  handleSendMsgRef.current = handleSendMsg;

  const hasWordleButton = useMemo(
    () => selectedChannelId === GENERAL_CHAT_ID && !subchannelId,
    [selectedChannelId, subchannelId]
  );

  const textIsEmpty = useMemo(() => stringIsEmpty(inputText), [inputText]);

  const attachedConceptLab = useSyncExternalStore(
    subscribeConceptLabStore,
    () => (isAIChannel ? getAttachedConceptLab(selectedChannelId) : null)
  );

  useEffect(() => {
    if (!isAIChannel || !(selectedChannelId > 0)) return;
    return registerComposerFocusCallback(selectedChannelId, () => {
      innerRef.current?.focus();
    });
  }, [isAIChannel, selectedChannelId, innerRef]);

  // Ideas above an empty message box in a Zero/Ciel chat: the latest reply's
  // own next-step ideas; starters only when the chat has been quiet a while
  // (they know nothing of the conversation, so right after one they'd be
  // beside the point).
  // In a crew chat the ideas are only for the member who called that reply
  // (its websiteAgentRequester), and picking one calls the same assistant.
  const agentSuggestionsEnabled =
    (isAIChannel || isCrewChannel) && isWebsiteAgentEnabledFor(Number(myId));
  const latestReplySettings = useChatContext((v) => {
    if (!agentSuggestionsEnabled) return null;
    const channel = v.state.channelsObj?.[selectedChannelId];
    const latest = channel?.messagesObj?.[channel?.messageIds?.[0]];
    if (
      !latest ||
      ![ZERO_TWINKLE_ID, CIEL_TWINKLE_ID].includes(Number(latest.userId))
    ) {
      return null;
    }
    if (
      isCrewChannel &&
      readAgentRequesterId(latest.settings) !== Number(myId)
    ) {
      return null;
    }
    return latest.settings;
  });
  const latestReplyAssistant = useChatContext((v) => {
    if (!isCrewChannel) return null;
    const channel = v.state.channelsObj?.[selectedChannelId];
    const latestUserId = Number(
      channel?.messagesObj?.[channel?.messageIds?.[0]]?.userId || 0
    );
    return latestUserId === ZERO_TWINKLE_ID
      ? 'Zero'
      : latestUserId === CIEL_TWINKLE_ID
        ? 'Ciel'
        : null;
  });
  const latestMessageTimeStamp = useChatContext((v) => {
    if (!agentSuggestionsEnabled) return 0;
    const channel = v.state.channelsObj?.[selectedChannelId];
    return Number(
      channel?.messagesObj?.[channel?.messageIds?.[0]]?.timeStamp || 0
    );
  });
  const chatIsQuiet =
    !latestMessageTimeStamp ||
    Date.now() / 1000 - latestMessageTimeStamp > STARTER_QUIET_SECONDS;
  const replyIdeas = useMemo(
    () => readAgentSuggestions(latestReplySettings),
    [latestReplySettings]
  );
  const loadWebsiteAgentStarters = useAppContext(
    (v) => v.requestHelpers.loadWebsiteAgentStarters
  );
  const [starterIdeas, setStarterIdeas] = useState<string[]>([]);
  useEffect(() => {
    // starters are for a member's own Zero/Ciel chat, never a crew chat
    if (!agentSuggestionsEnabled || isCrewChannel) return;
    let cancelled = false;
    loadAskStarters(loadWebsiteAgentStarters, Number(myId || 0))
      .then(({ ideas }) => {
        if (!cancelled) setStarterIdeas(ideas);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentSuggestionsEnabled, isCrewChannel, selectedChannelId]);
  // While typing, the row keeps its place (hidden) so the messages above
  // don't jump; with no AI Energy a tap could only fail, so it goes.
  const suggestionsShown =
    agentSuggestionsEnabled &&
    replyIdeas !== null &&
    !aiUsageBlocked &&
    !isAIActuallyStreaming &&
    !aiInputDisabled &&
    !replyTarget &&
    !chessTarget &&
    !isRespondingToSubject;
  const isRightButtonsShown = useMemo(() => {
    if (isAICallOngoing) {
      return false;
    }
    if (topicPostingNotice) {
      return false;
    }
    if (isOwner) {
      return true;
    }
    if (selectedTab === 'all' && isOwnerPostingOnly) {
      return false;
    }
    return true;
  }, [
    isAICallOngoing,
    isOwner,
    selectedTab,
    isOwnerPostingOnly,
    topicPostingNotice
  ]);

  // Replying to the featured topic is posting in it: no button for members
  // who can't post there.
  const legacyTopicButtonShown = useMemo(
    () =>
      selectedChannelId === GENERAL_CHAT_ID &&
      !!legacyTopicObj?.id &&
      topicPostingAccess({
        topic: legacyTopicObj,
        userId: Number(myId),
        channelOwnerId: isOwner ? Number(myId) : 0,
        isTwoPeople: false
      }) !== 'blocked',
    [selectedChannelId, legacyTopicObj, myId, isOwner]
  );

  const showSendButton = !aiInputDisabled && !textIsEmpty && isRightButtonsShown;
  const showStopButton = Boolean(
    isAIChannel && currentlyStreamingAIMsgId
  );
  const composerLayout = useMemo(
    () =>
      getComposerLayout(
        getComposerActionCount({
          aiInputDisabled,
          hasAskLumineToggle: askLumineToggleShown,
          hasVideoButton: !videoAndWandHidden,
          hasWandButton: openWand.available,
          hasWordleButton,
          isAIChannel,
          isRightButtonsShown,
          isTradeButtonShown: selectedTab === 'all',
          isTwoPeopleChannel,
          legacyTopicButtonShown,
          showStopButton,
          topicId: legacyTopicObj?.id
        }),
        askLumineToggleShown && isRightButtonsShown
      ),
    [
      aiInputDisabled,
      askLumineToggleShown,
      openWand.available,
      hasWordleButton,
      isAIChannel,
      videoAndWandHidden,
      isRightButtonsShown,
      selectedTab,
      isTwoPeopleChannel,
      legacyTopicButtonShown,
      showStopButton,
      legacyTopicObj?.id
    ]
  );

  async function handleRetryFailedAskDispatch(override?: {
    targetRunner?: 'builtin' | 'cli';
    targetAgentId?: number | null;
  }) {
    const failed = askSendState.failedDispatch;
    if (!failed || retryingAskIntent || !projectChannelChat?.onRetryAskIntent) {
      return;
    }
    setRetryingAskIntent(true);
    try {
      const receipt = await projectChannelChat.onRetryAskIntent({
        intentId: failed.intentId,
        ...(override?.targetRunner ? { targetRunner: override.targetRunner } : {}),
        ...(override?.targetAgentId !== undefined
          ? { targetAgentId: override.targetAgentId }
          : {})
      });
      if (receipt) {
        setAskSendState((prev) => applyAskSendRetryResult({ state: prev, receipt }));
      }
    } finally {
      setRetryingAskIntent(false);
    }
  }

  async function handleCheckAskDelivery() {
    const pending = askSendState.pendingSubmit;
    if (
      !pending ||
      checkingDelivery ||
      !projectChannelChat?.onReconcileAskIntentByNonce
    ) {
      return;
    }
    setCheckingDelivery(true);
    try {
      const res = await projectChannelChat.onReconcileAskIntentByNonce({
        clientNonce: pending.clientNonce,
        subchannelId
      });
      if (res?.found && res.receipt) {
        setAskSendState((prev) => {
          const { nextState } = applyAskSendServerAck({
            state: prev,
            clientNonce: pending.clientNonce,
            messageId: res.receipt!.sourceMessageId || 0,
            receipt: res.receipt!
          });
          return nextState;
        });
        if (textRef.current.trim() === pending.text) {
          handleSetText('');
          onSetTextAreaHeight(0);
        }
      } else {
        setAskSendState((prev) => ({
          ...prev,
          postFailureNotice:
            'That message was not saved yet. Your draft is still here — tap Send to try again.'
        }));
      }
    } finally {
      setCheckingDelivery(false);
    }
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {isRespondingToSubject ? (
        <TargetSubjectPreview
          legacyTopicObj={legacyTopicObj}
          onClose={() =>
            onSetIsRespondingToSubject({
              channelId: selectedChannelId,
              subchannelId,
              isResponding: false
            })
          }
        />
      ) : replyTarget ? (
        <TargetMessagePreview
          replyTarget={replyTarget}
          onHeightChange={onReplyTargetHeightChange}
          onClose={() =>
            onSetReplyTarget({
              channelId: selectedChannelId,
              subchannelId,
              target: null
            })
          }
        />
      ) : chessTarget ? (
        <ChessTarget
          myId={myId}
          channelId={selectedChannelId}
          chessTarget={chessTarget}
          onClose={() =>
            onSetChessTarget({
              channelId: selectedChannelId,
              subchannelId,
              target: null
            })
          }
        />
      ) : null}
      {renderAiUsagePolicy()}
      {canAskTeamLumine && (askSendState.postFailureNotice ||
        askSendState.failedDispatch ||
        isDirectReplyToLumine ||
        (askLumineToggleShown && askSendState.armed)) && (
        <div
          role="status"
          data-testid="composer-ask-lumine-banner"
          data-tone={
            askSendState.postFailureNotice || askSendState.failedDispatch
              ? 'warn'
              : 'info'
          }
          className={composerAskLumineBannerClass}
        >
          <span className={composerAskLumineBannerTextClass}>
            {askSendState.postFailureNotice
              ? askSendState.postFailureNotice
              : askSendState.failedDispatch
                ? askSendState.failedDispatch.failureMessage
                : isDirectReplyToLumine
                  ? `A direct reply already asks Lumine in ${askLumineRoomLabel}.`
                  : resolvedArmedRunner.statusHint}
          </span>
          {askSendState.postFailureNotice && askSendState.pendingSubmit ? (
            <button
              type="button"
              className={composerAskLumineActionBtnClass}
              disabled={checkingDelivery}
              onClick={handleCheckAskDelivery}
              data-testid="composer-ask-check-delivery"
            >
              {checkingDelivery ? 'Checking...' : 'Check delivery'}
            </button>
          ) : null}
          {askSendState.failedDispatch ? (
            <div className={composerAskLumineBannerActionsClass}>
              <button
                type="button"
                className={composerAskLumineActionBtnClass}
                disabled={retryingAskIntent}
                onClick={() => handleRetryFailedAskDispatch()}
                data-testid="composer-ask-retry-reply"
              >
                {retryingAskIntent ? 'Retrying...' : 'Retry reply'}
              </button>
              {(askSendState.failedDispatch.runnerKind === 'cli' ||
                askSendState.failedDispatch.failureCode === 'runner_unavailable') && (
                <button
                  type="button"
                  className={composerAskLumineActionBtnClass}
                  disabled={retryingAskIntent}
                  onClick={() =>
                    handleRetryFailedAskDispatch({
                      targetRunner: 'builtin',
                      targetAgentId: null
                    })
                  }
                  data-testid="composer-ask-retry-builtin"
                >
                  Use Built-in Lumine
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss Ask Lumine notice"
                className={composerAskLumineDismissBtnClass}
                onClick={() =>
                  setAskSendState((prev) => ({ ...prev, failedDispatch: null }))
                }
              >
                &times;
              </button>
            </div>
          ) : null}
          {!askSendState.postFailureNotice &&
            !askSendState.failedDispatch &&
            askLumineToggleShown &&
            askSendState.armed &&
            resolvedArmedRunner.canChooseRunner && (
              <div ref={askRunnerMenuRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={composerAskLumineActionBtnClass}
                  aria-haspopup="menu"
                  aria-expanded={askRunnerMenuOpen}
                  onClick={() => setAskRunnerMenuOpen((prev) => !prev)}
                  data-testid="composer-ask-runner-picker"
                >
                  <span>{resolvedArmedRunner.label}</span>
                  <Icon icon="chevron-down" />
                </button>
                {askRunnerMenuOpen && (
                  <div
                    role="menu"
                    className={composerAskRunnerMenuClass}
                  >
                    <button
                      type="button"
                      role="menuitem"
                      className={composerAskRunnerMenuItemClass}
                      data-selected={
                        resolvedArmedRunner.runnerKind === 'builtin'
                          ? 'true'
                          : 'false'
                      }
                      onClick={() => {
                        setAskSendState((prev) => ({
                          ...prev,
                          selectedRunner: {
                            runnerKind: 'builtin',
                            targetAgentId: null
                          }
                        }));
                        setAskRunnerMenuOpen(false);
                      }}
                    >
                      <span>Built-in Lumine</span>
                      {resolvedArmedRunner.runnerKind === 'builtin' && (
                        <Icon icon="check" />
                      )}
                    </button>
                    {enabledCliAgents.map((agent) => (
                      <button
                        key={agent.id}
                        type="button"
                        role="menuitem"
                        className={composerAskRunnerMenuItemClass}
                        data-selected={
                          resolvedArmedRunner.runnerKind === 'cli' &&
                          resolvedArmedRunner.targetAgentId === agent.id
                            ? 'true'
                            : 'false'
                        }
                        onClick={() => {
                          setAskSendState((prev) => ({
                            ...prev,
                            selectedRunner: {
                              runnerKind: 'cli',
                              targetAgentId: agent.id
                            }
                          }));
                          setAskRunnerMenuOpen(false);
                        }}
                      >
                        <span>
                          {agent.agentName}
                          {agent.isOnline ? '' : ' (Offline)'}
                        </span>
                        {resolvedArmedRunner.runnerKind === 'cli' &&
                          resolvedArmedRunner.targetAgentId === agent.id && (
                            <Icon icon="check" />
                          )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>
      )}
      {attachedConceptLab && (
        <div
          className={css`
            display: flex;
            align-items: center;
            padding: 6px 12px 2px;
          `}
        >
          <span
            className={css`
              display: inline-flex;
              align-items: center;
              gap: 8px;
              max-width: 100%;
              padding: 6px 10px 6px 12px;
              border-radius: 999px;
              background: #eff6ff;
              border: 1px solid #bfdbfe;
              color: #1d4ed8;
              font-size: 13px;
              font-weight: 600;
            `}
          >
            <Icon icon="flask" />
            <span
              className={css`
                overflow: hidden;
                text-overflow: ellipsis;
                white-space: nowrap;
              `}
            >
              Attached: {attachedConceptLab.summary || attachedConceptLab.title}
            </span>
            <button
              type="button"
              aria-label="Remove attached Concept Lab state"
              onClick={() => clearAttachedConceptLab(selectedChannelId)}
              className={css`
                border: 0;
                background: transparent;
                color: #1d4ed8;
                width: 24px;
                height: 24px;
                border-radius: 999px;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                flex: 0 0 auto;
                @media (hover: hover) and (pointer: fine) {
                  &:hover {
                    background: #dbeafe;
                  }
                }
              `}
            >
              <Icon icon="times" />
            </button>
          </span>
        </div>
      )}
      <div ref={agentSuggestionsRowRef}>
        {suggestionsShown ? (
          <div
            style={textIsEmpty ? undefined : { visibility: 'hidden' }}
            aria-hidden={textIsEmpty ? undefined : true}
          >
            <AgentSuggestions
              ideas={
                replyIdeas?.length
                  ? replyIdeas
                  : chatIsQuiet && !isCrewChannel
                    ? starterIdeas
                    : []
              }
              onPick={(idea) =>
                handleSendMsg(
                  isCrewChannel && latestReplyAssistant
                    ? `@${latestReplyAssistant} ${idea}`
                    : idea
                )
              }
            />
          </div>
        ) : null}
      </div>
      <div className={composerRowContainerClass} data-welcome-tour="chat-input">
        <div
          className={composerRowClass}
          data-composer-layout={composerLayout}
          data-has-send={showSendButton ? 'true' : 'false'}
        >
        {!isAIChannel &&
          (isTwoPeopleChannel || hasWordleButton || legacyTopicButtonShown) && (
            <LeftButtons
              buttonColor={buttonColorKey}
              buttonHoverColor={buttonHoverColorKey}
              hasWordleButton={hasWordleButton}
              nextDayTimeStamp={nextDayTimeStamp}
              isChessBanned={banned?.chess}
              isRestrictedChannel={effectiveIsRestrictedChannel}
              isTwoPeopleChannel={isTwoPeopleChannel}
              legacyTopicButtonShown={legacyTopicButtonShown}
              loading={loading}
              onChessButtonClick={onChessButtonClick}
              onOmokButtonClick={onOmokButtonClick}
              onTopicButtonClick={() => {
                onSetIsRespondingToSubject({
                  channelId: selectedChannelId,
                  subchannelId,
                  isResponding: true
                });
                innerRef.current?.focus();
              }}
              onWordleButtonClick={onWordleButtonClick}
              topicId={legacyTopicObj?.id}
            />
          )}
        <InputArea
          forcedDisabled={aiInputDisabled || isArchivedBranchSubchannel}
          forcedPlaceholder={
            isArchivedBranchSubchannel
              ? 'This branch was merged and is now read-only.'
              : aiInputDisabled
                ? isCielChannel
                  ? 'Ciel is unavailable.'
                  : 'Zero is unavailable.'
                : undefined
          }
          idlePlaceholder={
            topicPostingCheckFailed
              ? "Enter a message (couldn't check who can post here)..."
              : isCrewChannel && isWebsiteAgentEnabledFor(Number(myId))
                ? 'Message your crew, or type @Ciel or @Zero for help...'
                : undefined
          }
          isBanned={isBanned}
          isRestrictedChannel={effectiveIsRestrictedChannel}
          topicPostingNotice={topicPostingNotice}
          topicPostingChecking={topicPostingChecking}
          isOwnerPostingOnly={isOwnerPostingOnly}
          isOwner={isOwner}
          innerRef={innerRef}
          inputText={inputText}
          isMain={selectedTab !== 'topic'}
          loading={loading}
          maxRows={isNarrowViewport ? 4 : 20}
          onSendMsg={handleSendMsg}
          onHeightChange={onHeightChange}
          onSetText={handleSetText}
          lengthError={messageLengthError}
          lengthNotice={messageLengthError || overrideLengthError}
        />
        {showSendButton && (
          <div
            data-composer-area="send"
            onMouseDown={(event) => event.preventDefault()}
            style={{
              margin: `0.2rem 1rem 0.2rem 0`,
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <Button
              loading={loading}
              aria-label="Send message"
              variant="solid"
              tone="flat"
              color="theme"
              disabled={
                loading ||
                !socketConnected ||
                isAIActuallyStreaming ||
                coolingDown ||
                isExceedingCharLimit ||
                aiUsageBlocked ||
                (isAIChannel && !!banned?.aiChat)
              }
              onClick={handleSendMsg}
            >
              <Icon size="lg" icon="paper-plane" />
            </Button>
          </div>
        )}
        {!aiInputDisabled && isRightButtonsShown && (
          <RightButtons
            askLumineArmed={askLumineToggleShown && askSendState.armed}
            askLumineDisabled={isAskLumineBusy || checkingDelivery}
            askLumineToggleShown={askLumineToggleShown}
            buttonColor={buttonColorKey}
            currentTransactionId={currentTransactionId}
            inputText={inputText}
            currentlyStreamingAIMsgId={currentlyStreamingAIMsgId}
            isChatBanned={isAIChannel ? !!banned?.aiChat : !!banned?.chat}
            isLoading={loading}
            isAiUsageBlocked={aiUsageBlocked}
            isTwoPeopleChannel={!!isTwoPeopleChannel}
            isRestrictedChannel={effectiveIsRestrictedChannel}
            isTradeButtonShown={selectedTab === 'all'}
            isCielChannel={isCielChannel}
            isZeroChannel={isZeroChannel}
            maxSize={maxSize}
            myId={myId}
            onSelectVideoButtonClick={onSelectVideoButtonClick}
            onSetAlertModalShown={(shown: boolean) => {
              if (shown) {
                setAlertModalTitle('');
                setAlertModalContent('');
              }
              setAlertModalShown(shown);
            }}
            onSetFileObj={setFileObj}
            onSetTransactionModalShown={onSetTransactionModalShown}
            onSetUploadModalShown={setUploadModalShown}
            onToggleAskLumine={() =>
              setAskSendState((prev) =>
                toggleArmedState(prev, askLumineToggleShown && !isAskLumineBusy)
              )
            }
            onWandButtonClick={handleOpenWandModal}
            selectedChannelId={selectedChannelId}
            socketConnected={socketConnected}
            videoButtonShown={!videoAndWandHidden}
            wandButtonShown={openWand.available}
          />
        )}
        </div>
      </div>
      <CommentWandModal
        isOpen={openWand.modalOpen && openWand.available && !isAIChannel}
        config={openWand.config}
        openContext={isTwoPeopleChannel ? 'dm' : 'chat'}
        recipientUsername={isTwoPeopleChannel ? recipientUsername || '' : ''}
        defaultSponsorCap={
          isTwoPeopleChannel
            ? OPEN_WAND_DM_DEFAULT_SPONSOR_CAP
            : OPEN_WAND_COMMENT_DEFAULT_SPONSOR_CAP
        }
        onInserted={(openCardId) =>
          handleWandCardInserted(openCardId, wandModalOrigin)
        }
        onHide={openWand.closeModal}
      />
      {alertModalShown && (
        <AlertModal
          title={
            alertModalTitle ||
            (alertModalContent ? 'Insufficient Coins' : 'File is too large')
          }
          content={
            alertModalContent ||
            (isAIChannel
              ? `The file size limit for AI chat rooms is 20 MB`
              : `The file size is larger than your limit of ${maxSize / mb} MB`)
          }
          onHide={() => {
            setAlertModalShown(false);
            setAlertModalTitle('');
            setAlertModalContent('');
          }}
        />
      )}
      {uploadModalShown && (
        <UploadFileModal
          initialCaption={inputText}
          interactionLocked={loading}
          isRespondingToSubject={isRespondingToSubject}
          isCielChat={isCielChannel}
          isZeroChat={isZeroChannel}
          recipientId={recipientId}
          recipientUsername={recipientUsername}
          topicId={topicId}
          channelId={selectedChannelId}
          fileObj={fileObj}
          onEmbed={(text: string) => {
            setUploadModalShown(false);
            handleSetText(text);
            setTimeout(() => {
              onHeightChange(innerRef.current?.clientHeight);
            }, 0);
            setTimeout(() => {
              onHeightChange(innerRef.current?.clientHeight);
            }, 10);
          }}
          onScrollToBottom={onScrollToBottom}
          onAiUsagePolicyUpdate={applyConfirmedAiUsagePolicy}
          onFileUpload={onFileUpload}
          onTextMessageSubmit={handleUploadModalTextMessageSubmit}
          onUpload={() => {
            handleSetText('');
            onSetTextAreaHeight(0);
            setUploadModalShown(false);
          }}
          replyTarget={replyTarget}
          selectedTab={selectedTab}
          subchannelId={subchannelId}
          onHide={() => setUploadModalShown(false)}
        />
      )}
    </div>
  );

  async function loadAiUsagePolicy({
    isCancelled = () => false
  }: {
    isCancelled?: () => boolean;
  } = {}) {
    if (!showEnergy || !myId) return null;
    if (!isCancelled()) {
      setAiUsagePolicyLoading(true);
    }
    try {
      const result = await getAiEnergyPolicy();
      const nextPolicy = result?.aiUsagePolicy || null;
      if (!isCancelled()) {
        if (nextPolicy) {
          applyConfirmedAiUsagePolicy(nextPolicy);
        } else {
          setAiUsagePolicy(null);
        }
        setAiUsagePolicyLoadFailed(!nextPolicy);
      }
      return nextPolicy;
    } catch (error) {
      if (!isCancelled()) {
        console.error(error);
        setAiUsagePolicyLoadFailed(true);
      }
      return null;
    } finally {
      if (!isCancelled()) {
        setAiUsagePolicyLoading(false);
      }
    }
  }

  async function handlePurchaseAiUsageReset(useCommunityFunds = false) {
    if (aiUsageResetLoading) return;
    setAiUsageResetLoading(true);
    try {
      const result = await purchaseAiEnergyRecharge({
        useCommunityFunds
      });
      if (result?.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(result.aiUsagePolicy);
      }
      if (typeof result?.newBalance === 'number') {
        onSetUserState({
          userId: myId,
          newState: { twinkleCoins: result.newBalance }
        });
      }
      if (typeof result?.communityFunds === 'number') {
        onSetUserState({
          userId: myId,
          newState: { communityFunds: result.communityFunds }
        });
      }
    } catch (error: any) {
      console.error(error);
      if (error?.aiUsagePolicy) {
        applyConfirmedAiUsagePolicy(error.aiUsagePolicy);
      }
      if (
        typeof error?.currentCommunityFunds === 'number' &&
        errorHasActualCommunityFundsBalance(error)
      ) {
        const normalizedCommunityFunds = Math.max(
          0,
          Number(error.currentCommunityFunds || 0)
        );
        onSetUserState({
          userId: myId,
          newState: { communityFunds: normalizedCommunityFunds }
        });
      }
      setAlertModalTitle('AI Energy');
      setAlertModalContent(
        error?.message || 'Unable to recharge AI Energy right now.'
      );
      setAlertModalShown(true);
    } finally {
      setAiUsageResetLoading(false);
    }
  }

  function renderAiUsagePolicy() {
    if (!showEnergy) return null;
    if (!aiUsagePolicy) {
      if (!aiUsagePolicyLoadFailed) return null;
      return (
        <div ref={aiUsagePolicyCardRef} className={aiUsagePolicyRetryCls}>
          <div className={aiUsagePolicyRetryTextCls}>
            <b>AI Energy did not load.</b>
            {isAIChannel && <span>Try again before sending a message.</span>}
          </div>
          <Button
            variant="soft"
            tone="raised"
            size="sm"
            color="darkerGray"
            loading={aiUsagePolicyLoading}
            disabled={aiUsagePolicyLoading}
            onClick={() => loadAiUsagePolicy()}
          >
            Try again
          </Button>
        </div>
      );
    }
    // Charge shows under 5% (Mikey 11-28); an older API keeps empty-only.
    const resetNeeded =
      typeof aiUsagePolicy.canRecharge === 'boolean'
        ? aiUsagePolicy.canRecharge
        : typeof aiUsagePolicy.energyRemaining === 'number' &&
          aiUsagePolicy.energyRemaining <= 0;
    const communityEligibility =
      aiUsagePolicy.communityFundResetEligibility || null;
    const communityFundsChargeAvailable = isCommunityFundRechargeAvailable({
      aiUsagePolicy,
      communityFunds,
      communityFundsKnown: communityFundsLoaded
    });
    const chargeAttentionKey = [
      'chat-input',
      aiUsagePolicy.dayIndex || 'unknown',
      resetNeeded ? 'empty' : 'full',
      communityFundsChargeAvailable ? 'free' : 'paid',
      aiUsagePolicy.resetCost || 0
    ].join(':');
    return (
      <AiEnergyCard
        variant="inline"
        cardRef={aiUsagePolicyCardRef}
        className={css`
          margin: 0 0 0.7rem;
          @media (max-width: ${mobileMaxWidth}) {
            margin: 0 0 0.5rem;
          }
        `}
        energyPercent={aiUsagePolicy.energyPercent ?? 0}
        energyPolicy={aiUsagePolicy}
        // The refill time already shows on Home and in the dashboard the
        // Energy badge opens; here it only took height from the conversation.
        showRefillTime={false}
        energySegments={aiUsagePolicy.energySegments}
        energySegmentsRemaining={aiUsagePolicy.energySegmentsRemaining}
        mode={aiUsagePolicy.currentMode}
        overflowed={aiUsagePolicy.lastUsageOverflowed}
        resetNeeded={resetNeeded}
        resetCost={aiUsagePolicy.resetCost}
        twinkleCoins={twinkleCoins}
        chargeCtaAttentionKey={chargeAttentionKey}
        rechargeLoading={aiUsageResetLoading}
        onRecharge={() => handlePurchaseAiUsageReset(false)}
        communityFundsEligible={communityFundsChargeAvailable}
        communityFundsRequirements={communityEligibility?.requirements}
        onRechargeWithCommunityFunds={
          communityEligibility
            ? () => handlePurchaseAiUsageReset(true)
            : undefined
        }
      />
    );
  }

  function applyConfirmedAiUsagePolicy(nextPolicy?: AiUsagePolicy | null) {
    if (!nextPolicy) return;
    if (globalAiUsagePolicy !== nextPolicy) {
      onUpdateTodayStats({
        newStats: {
          aiUsagePolicy: nextPolicy
        }
      });
    }
    if (!showEnergyRef.current) return;
    setAiUsagePolicy((policy) => ({
      ...nextPolicy,
      ...(policy?.communityFundResetEligibility &&
      !nextPolicy.communityFundResetEligibility &&
      (!nextPolicy.dayIndex || nextPolicy.dayIndex === policy.dayIndex)
        ? {
            communityFundResetEligibility: policy.communityFundResetEligibility
          }
        : {})
    }));
  }

  function handleAiMessageSaveError({
    content,
    error,
    aiUsagePolicy,
    channelId: sourceChannelId,
    subchannelId: sourceSubchannelId,
    topicId: sourceTopicId
  }: {
    content?: string;
    error?: any;
    aiUsagePolicy?: AiUsagePolicy | null;
    channelId?: number;
    subchannelId?: number;
    topicId?: number;
  }) {
    const {
      selectedChannelId: currentChannelId,
      selectedTab: currentSelectedTab,
      subchannelId: currentSubchannelId,
      topicId: currentContextTopicId
    } = aiMessageSaveErrorContextRef.current;
    const normalizedSourceChannelId = Number(sourceChannelId) || 0;
    if (
      normalizedSourceChannelId &&
      normalizedSourceChannelId !== Number(currentChannelId)
    ) {
      return;
    }
    const normalizedSourceSubchannelId = Number(sourceSubchannelId) || 0;
    if (normalizedSourceSubchannelId !== (Number(currentSubchannelId) || 0)) {
      return;
    }
    const normalizedSourceTopicId = Number(sourceTopicId) || 0;
    const sourceIsTopicMessage = normalizedSourceTopicId > 0;
    const currentIsTopicMessage = currentSelectedTab === 'topic';
    if (sourceIsTopicMessage !== currentIsTopicMessage) {
      return;
    }
    if (sourceIsTopicMessage) {
      const currentTopicId = Number(currentContextTopicId) || 0;
      if (!currentTopicId || normalizedSourceTopicId !== currentTopicId) {
        return;
      }
    }
    if (aiUsagePolicy) {
      applyConfirmedAiUsagePolicy(aiUsagePolicy);
    }
    const failedText = typeof content === 'string' ? content : '';
    const restoredDraft = !!failedText && stringIsEmpty(textRef.current);
    if (restoredDraft) {
      handleSetText(failedText);
    }
    const message =
      error?.message ||
      error?.error ||
      'Unable to save this AI message right now.';
    setAlertModalTitle('AI Energy');
    setAlertModalContent(
      restoredDraft
        ? `${message} Your message was restored so you can try again.`
        : message
    );
    setAlertModalShown(true);
  }

  function handleOpenWandModal() {
    setWandModalOrigin({
      channelId: selectedChannelId,
      subchannelId,
      selectedTab,
      topicId: selectedTab === 'topic' ? Number(topicId) || 0 : 0,
      originText: textRef.current || ''
    });
    openWand.openModal();
  }

  async function handleWandCardInserted(
    openCardId: number,
    originSnapshot: {
      channelId: number;
      subchannelId: number;
      selectedTab: string;
      topicId: number;
      originText: string;
    } | null
  ) {
    const origin = originSnapshot || {
      channelId: selectedChannelId,
      subchannelId,
      selectedTab,
      topicId: selectedTab === 'topic' ? Number(topicId) || 0 : 0,
      originText: textRef.current || ''
    };
    const {
      channelId: originChannelId,
      subchannelId: originSubchannelId,
      selectedTab: originSelectedTab,
      topicId: originTopicId,
      originText
    } = origin;
    const isSameComposer = () => {
      if (!isMountedRef.current || isAIChannelRef.current) return false;
      const current = aiMessageSaveErrorContextRef.current;
      return (
        prevChannelId.current === originChannelId &&
        prevSubchannelId.current === originSubchannelId &&
        current.selectedChannelId === originChannelId &&
        current.subchannelId === originSubchannelId
      );
    };
    const isSameTarget = () => {
      if (!isSameComposer()) return false;
      const current = aiMessageSaveErrorContextRef.current;
      const currentTopicId =
        current.selectedTab === 'topic' ? Number(current.topicId) || 0 : 0;
      return (
        current.selectedTab === originSelectedTab &&
        currentTopicId === originTopicId
      );
    };
    await sendChatOpenWandCard({
      existingText: isSameComposer() ? textRef.current || '' : originText,
      openCardId,
      isSameTarget,
      isSameComposer,
      sendMessage: (messageText) =>
        handleSendMsgRef.current(messageText, {
          suppressDefaultErrorAlert: true
        }),
      onFallbackDraft: (draftText) => {
        handleSetText(draftText);
        clearTimeout(timerRef2.current);
        onEnterComment({
          contentType: 'chat',
          contentId: originChannelId,
          targetKey: originSubchannelId,
          text: draftText
        });
        setTimeout(() => {
          onHeightChange(innerRef.current?.clientHeight);
        }, 0);
      },
      onFallbackAlert: ({ title, content }) => {
        setAlertModalTitle(title);
        setAlertModalContent(content);
        setAlertModalShown(true);
      },
      onSaveOriginDraft: (draftText) => {
        if (
          !isMountedRef.current ||
          (prevChannelId.current === originChannelId &&
            prevSubchannelId.current === originSubchannelId)
        ) {
          clearTimeout(timerRef2.current);
        }
        onEnterComment({
          contentType: 'chat',
          contentId: originChannelId,
          targetKey: originSubchannelId,
          text: draftText
        });
      }
    });
  }

  async function handleUploadModalTextMessageSubmit(params: any) {
    return onMessageSubmit(params);
  }

  function reportAiUsagePolicyHeight() {
    const policyCard = aiUsagePolicyCardRef.current;
    let height = 0;
    if (showEnergy && policyCard) {
      const { marginBottom, marginTop } = window.getComputedStyle(policyCard);
      height = Math.ceil(
        policyCard.getBoundingClientRect().height +
          getPixelValue(marginTop) +
          getPixelValue(marginBottom)
      );
    }
    if (isAIChannel && agentSuggestionsRowRef.current) {
      height += Math.ceil(
        agentSuggestionsRowRef.current.getBoundingClientRect().height
      );
    }
    if (height !== aiUsagePolicyHeightRef.current) {
      aiUsagePolicyHeightRef.current = height;
      onAiUsagePolicyHeightChange(height);
    }
  }

  function getPixelValue(value: string) {
    const parsedValue = parseFloat(value);
    return Number.isFinite(parsedValue) ? parsedValue : 0;
  }

  function handleSetText(newText: string) {
    setInputText(newText);
    clearTimeout(timerRef2.current);
    timerRef2.current = setTimeout(() => {
      onEnterComment({
        contentType: 'chat',
        contentId: selectedChannelId,
        targetKey: subchannelId,
        text: newText
      });
    }, 700);
    textRef.current = newText;
  }
}

// Who called a crew-chat reply (its websiteAgentRequester), or 0.
function readAgentRequesterId(settings: unknown) {
  let parsed: any = settings;
  if (typeof settings === 'string') {
    try {
      parsed = JSON.parse(settings);
    } catch {
      return 0;
    }
  }
  return Number(parsed?.websiteAgentRequester?.userId || 0);
}

const aiUsagePolicyRetryCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  margin: 0 0 0.7rem;
  padding: 0.65rem 0.8rem;
  border: 1px solid rgba(148, 163, 184, 0.42);
  border-radius: 8px;
  background: rgba(248, 250, 252, 0.9);

  @media (max-width: ${mobileMaxWidth}) {
    align-items: stretch;
    flex-direction: column;
    margin: 0 0 0.5rem;
    padding: 0.6rem 0.7rem;
  }
`;

const aiUsagePolicyRetryTextCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  min-width: 0;
  color: #475569;
  font-size: 1.1rem;
  line-height: 1.35;

  b {
    color: #334155;
    font-size: 1.15rem;
  }
`;
