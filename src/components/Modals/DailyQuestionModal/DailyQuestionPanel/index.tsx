import React, {
  useCallback,
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import {
  REFLECTION_STAT_LABELS,
  type ReflectionStatAxis
} from '~/components/ReflectionStatShape';
import { useAppContext, useKeyContext, useNotiContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import {
  DAILY_QUESTION_DRAFT_KEPT_NOTICE,
  DAILY_QUESTION_DRAFT_RESTORED_NOTICE,
  DAILY_QUESTION_BLOCKED_CODE,
  DAILY_QUESTION_BLOCKED_MESSAGE,
  DAILY_QUESTION_DRAFT_SAVED_NOTICE,
  DAILY_QUESTION_EARLIER_WORDS_MESSAGE,
  DAILY_QUESTION_EXPIRED_CODE,
  DAILY_QUESTION_EXPIRED_MESSAGE,
  DAILY_QUESTION_GRADING_UNAVAILABLE_CODE,
  DAILY_QUESTION_GRADING_UNAVAILABLE_NOTICE,
  DAILY_QUESTION_POLISH_UNAVAILABLE_CODE,
  DAILY_QUESTION_POLISH_UNAVAILABLE_NOTICE,
  DAILY_QUESTION_READY_MIN_WAIT_BEFORE_RECOVERY_MS,
  DAILY_QUESTION_READY_SETTLE_GRACE_MS,
  DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS,
  DAILY_QUESTION_RECOVERY_NOT_FOUND_RETRY_LIMIT,
  DAILY_QUESTION_RECOVERY_POLL_MS,
  DAILY_QUESTION_SLOW_LOAD_ACTION_DELAY_MS,
  DAILY_QUESTION_STATUS_INITIAL_SYNC_DELAY_MS,
  DAILY_QUESTION_STATUS_POLL_INTERVAL_MS,
  DAILY_QUESTION_STILL_READING_MESSAGE,
  DAILY_QUESTION_ZERO_PROGRESS_ACTION_DELAY_MS,
  FREE_PAGE_EXPIRED_MESSAGE,
  INACTIVITY_LIMIT,
  MAX_RESPONSE_LENGTH,
  MIN_RESPONSE_LENGTH
} from './constants';
import GradingResult from './GradingResult';
import PictureDayScreen, {
  PICTURE_DAY_PROMPT_MAX,
  type PictureDayState
} from './PictureDayScreen';
import { dailyPictureJobs } from '~/helpers/dailyPictureJobs';
import ProgressScreen from './ProgressScreen';
import {
  applyGradingProgressEvent,
  applyGradingProgressFloor,
  resetGradingProgressState,
  stopProgressAnimation
} from './helpers/gradingProgress';
import {
  clearDailyQuestionLoadingProgress,
  DAILY_QUESTION_MAX_PENDING_PROGRESS,
  getCurrentDailyQuestionDayIndex,
  readDailyQuestionLoadingProgress,
  recordDailyQuestionLoadingProgress
} from './helpers/loadingProgressStore';
import { getFocusLabel, getVibeLabel } from './helpers/questionPreferences';
import StartScreen from './StartScreen';
import {
  clearPendingDailyQuestionSubmission,
  cloneTypingMetadata,
  createDailyQuestionClientRequestId,
  createEmptyTypingMetadata,
  isDeletionOnlyChange,
  loadPendingDailyQuestionSubmission,
  type DailyReflectionMode,
  normalizeSelectionArray,
  normalizeTypingMetadata,
  savePendingDailyQuestionSubmission
} from './helpers/storage';
import UnsentAnswer from './UnsentAnswer';
import type {
  DailyQuestionGradingResultState,
  DailyQuestionSubmitResult,
  FreePageKind,
  RecoverPendingSubmissionArgs,
  Screen,
  TypingMetadata
} from './types';
import WritingScreen from './WritingScreen';

function isResponseOverMaxLength(text: string) {
  return text.trim().length > MAX_RESPONSE_LENGTH;
}

const TYPING_BURST_PAUSE_THRESHOLD_MS = 500;

interface TypingCadenceSummary {
  burstPauseThresholdMs: number;
  inputEventCount: number;
  maxBurstSize: number;
  burstCount: number;
  inputGapMeanMs?: number;
  inputGapMedianMs?: number;
  inputGapP10Ms?: number;
  inputGapP90Ms?: number;
  inputGapP95Ms?: number;
  inputGapStdDevMs?: number;
  inputGapCoefficientOfVariation?: number;
  longestPauseMs?: number;
  typingSpanMs?: number;
  activeTypingMs?: number;
  longestBurstDurationMs?: number;
  fastestBurstEventsPerSecond?: number;
}

function roundNumber(value: number, decimalPlaces = 0) {
  const multiplier = 10 ** decimalPlaces;
  return Math.round(value * multiplier) / multiplier;
}

function getSortedPercentile(sortedValues: number[], percentile: number) {
  if (sortedValues.length === 0) return undefined;
  const index = Math.min(
    sortedValues.length - 1,
    Math.max(0, Math.round((sortedValues.length - 1) * percentile))
  );
  return sortedValues[index];
}

function getTypingCadenceSummary(timestamps: number[]): TypingCadenceSummary {
  const inputEventCount = timestamps.length;
  const summary: TypingCadenceSummary = {
    burstPauseThresholdMs: TYPING_BURST_PAUSE_THRESHOLD_MS,
    inputEventCount,
    maxBurstSize: 0,
    burstCount: 0
  };

  if (inputEventCount === 0) {
    return summary;
  }

  if (inputEventCount === 1) {
    summary.typingSpanMs = 0;
    summary.activeTypingMs = 0;
    return summary;
  }

  const gaps: number[] = [];
  let currentBurst = 1;
  let currentBurstStartIndex = 0;
  let activeTypingMs = 0;
  let longestBurstDurationMs = 0;
  let fastestBurstEventsPerSecond = 0;

  function commitBurst(endIndex: number) {
    if (currentBurst <= 1) return;

    summary.burstCount += 1;
    const durationMs =
      timestamps[endIndex] - timestamps[currentBurstStartIndex];

    summary.maxBurstSize = Math.max(summary.maxBurstSize, currentBurst);
    longestBurstDurationMs = Math.max(longestBurstDurationMs, durationMs);

    if (durationMs > 0) {
      fastestBurstEventsPerSecond = Math.max(
        fastestBurstEventsPerSecond,
        currentBurst / (durationMs / 1000)
      );
    }
  }

  for (let i = 1; i < timestamps.length; i++) {
    const gap = Math.max(0, timestamps[i] - timestamps[i - 1]);
    gaps.push(gap);

    if (gap <= TYPING_BURST_PAUSE_THRESHOLD_MS) {
      currentBurst += 1;
      activeTypingMs += gap;
      continue;
    }

    commitBurst(i - 1);
    currentBurst = 1;
    currentBurstStartIndex = i;
  }

  commitBurst(timestamps.length - 1);

  const sortedGaps = [...gaps].sort((a, b) => a - b);
  const meanGap = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  const gapVariance =
    gaps.reduce((sum, gap) => sum + (gap - meanGap) ** 2, 0) / gaps.length;
  const gapStdDev = Math.sqrt(gapVariance);

  summary.inputGapMeanMs = roundNumber(meanGap);
  summary.inputGapMedianMs = getSortedPercentile(sortedGaps, 0.5);
  summary.inputGapP10Ms = getSortedPercentile(sortedGaps, 0.1);
  summary.inputGapP90Ms = getSortedPercentile(sortedGaps, 0.9);
  summary.inputGapP95Ms = getSortedPercentile(sortedGaps, 0.95);
  summary.inputGapStdDevMs = roundNumber(gapStdDev);
  if (meanGap > 0) {
    summary.inputGapCoefficientOfVariation = roundNumber(
      gapStdDev / meanGap,
      2
    );
  }
  summary.longestPauseMs = sortedGaps[sortedGaps.length - 1];
  summary.typingSpanMs = timestamps[timestamps.length - 1] - timestamps[0];
  summary.activeTypingMs = activeTypingMs;
  summary.longestBurstDurationMs = longestBurstDurationMs;
  if (fastestBurstEventsPerSecond > 0) {
    summary.fastestBurstEventsPerSecond = roundNumber(
      fastestBurstEventsPerSecond,
      1
    );
  }

  return summary;
}

export default function DailyQuestionPanel({
  onClose,
  onCompactCardChange,
  mode = 'classic',
  trainingAxis = null,
  freeKind = null,
  onChangeFreeKind,
  initialLoadingProgress = null,
  initialLoadingDayIndex = null
}: {
  onClose: () => void;
  // Notifies the host paper container when a compact Start Card (Picture Day /
  // Word Day / Advice Day) is active so the card tightens to 620px without
  // shrinking the 820px editor, picture workspace, or grading results.
  onCompactCardChange?: (compact: boolean) => void;
  // Daily Reflection has two modes (Mikey 2026-10-12): Classic, and Training,
  // whose question trains the stat picked for today (written on first load)
  mode?: DailyReflectionMode;
  trainingAxis?: string | null;
  // Free Page: the kind picked just now (null opens today's page as it is),
  // and the way back to the picker while nothing is posted
  freeKind?: FreePageKind | null;
  onChangeFreeKind?: () => void;
  initialLoadingProgress?: { step: string; progress: number } | null;
  initialLoadingDayIndex?: number | null;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const profileTheme = useKeyContext((v) => v.myState.profileTheme);
  const twinkleCoins = useKeyContext((v) => v.myState.twinkleCoins);
  const getClassicDailyQuestion = useAppContext(
    (v) => v.requestHelpers.getDailyQuestion
  );
  const getDailyTrainingQuestion = useAppContext(
    (v) => v.requestHelpers.getDailyTrainingQuestion
  );
  const getDailyQuestionGenerationStatus = useAppContext(
    (v) => v.requestHelpers.getDailyQuestionGenerationStatus
  );
  const getDailyFreePage = useAppContext(
    (v) => v.requestHelpers.getDailyFreePage
  );
  // The pick is sent until its page opens. Loading again after that reads the
  // page as it is now, so it never undoes a switch made in another tab.
  const pickAppliedRef = useRef(false);
  const pageKindRef = useRef<FreePageKind | undefined>(undefined);
  // words waiting for a written page while a picture page is open
  const draftWaitingRef = useRef(false);
  const getDailyQuestion = (options?: { signal?: AbortSignal }) => {
    if (mode === 'free') {
      return getDailyFreePage({
        kind: pickAppliedRef.current ? null : freeKind,
        signal: options?.signal
      });
    }
    if (mode === 'training') {
      return getDailyTrainingQuestion({
        axis: trainingAxis,
        signal: options?.signal
      });
    }
    return getClassicDailyQuestion(options);
  };
  const submitDailyQuestionResponse = useAppContext(
    (v) => v.requestHelpers.submitDailyQuestionResponse
  );
  const submitDailyPicture = useAppContext(
    (v) => v.requestHelpers.submitDailyPicture
  );
  const recoverDailyQuestionSubmission = useAppContext(
    (v) => v.requestHelpers.recoverDailyQuestionSubmission
  );
  const simplifyDailyQuestion = useAppContext(
    (v) => v.requestHelpers.simplifyDailyQuestion
  );
  const purchaseDailyQuestionRepair = useAppContext(
    (v) => v.requestHelpers.purchaseDailyQuestionRepair
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const onApplyTodayStatsProgress = useNotiContext(
    (v) => v.actions.onApplyTodayStatsProgress
  );

  const [screen, setScreen] = useState<Screen>('loading');
  const [questionId, setQuestionId] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  // Free Page: the line above the writing, the member's to change or remove
  const [topic, setTopicState] = useState('');
  const topicRef = useRef('');
  function setTopic(next: string) {
    topicRef.current = next;
    setTopicState(next);
  }
  const [originalQuestion, setOriginalQuestion] = useState('');
  const [isSimplified, setIsSimplified] = useState(false);
  const [isSimplifying, setIsSimplifying] = useState(false);
  const [response, setResponse] = useState('');
  const [inactivityTimer, setInactivityTimer] = useState(INACTIVITY_LIMIT);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [loadingStageVersion, setLoadingStageVersion] = useState(0);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [showSlowLoadAction, setShowSlowLoadAction] = useState(false);
  const [gradingProgress, setGradingProgress] = useState(0);
  const [gradingMessage, setGradingMessage] = useState('');
  const [gradingStageVersion, setGradingStageVersion] = useState(0);
  const [gradingResult, setGradingResult] =
    useState<DailyQuestionGradingResultState | null>(null);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [todayVibe, setTodayVibe] = useState<string | null>(null);
  const [todayCurrentFocus, setTodayCurrentFocus] = useState<string | null>(
    null
  );
  const [streakRepairAvailable, setStreakRepairAvailable] = useState(false);
  const [streakAtRisk, setStreakAtRisk] = useState(false);
  const [streakBroken, setStreakBroken] = useState(false);
  const [nextQuestionCategory, setNextQuestionCategory] = useState<
    string | null
  >(null);
  const [currentFocus, setCurrentFocus] = useState<string | null>(null);
  const [paidTomorrowVibeSelections, setPaidTomorrowVibeSelections] = useState<
    string[]
  >([]);
  const [paidCurrentFocusSelections, setPaidCurrentFocusSelections] = useState<
    string[]
  >([]);
  const [reusableCurrentFocusSelection, setReusableCurrentFocusSelection] =
    useState<string | null>(null);
  const [isAdultUser, setIsAdultUser] = useState<boolean>(false);
  const [isKeywordDay, setIsKeywordDay] = useState(false);
  const [dayKeyword, setDayKeyword] = useState('');
  // Advice Day (11-01): a Word Day whose prompt asks for a piece of advice
  const [isAdviceDay, setIsAdviceDay] = useState(false);
  const [dayAdvicePrompt, setDayAdvicePrompt] = useState('');
  // Picture Day (10-24): Word Day's twin, its own screen instead of writing
  const [isPictureDay, setIsPictureDay] = useState(false);
  const [dayPicture, setDayPicture] = useState<PictureDayState | null>(null);
  const [pictureSubmitting, setPictureSubmitting] = useState(false);
  const [pictureSubmitError, setPictureSubmitError] = useState<string | null>(
    null
  );
  const [purchasingRepair, setPurchasingRepair] = useState(false);
  const [recoveryNotice, setRecoveryNotice] = useState<string | null>(null);
  const [restoredDraftNeedsFreshTyping, setRestoredDraftNeedsFreshTyping] =
    useState(false);
  const [error, setError] = useState<string | null>(null);
  // words the server didn't take, shown with the error until they move on
  const [unsent, setUnsent] = useState<{
    words: string;
    actionLabel?: string;
    // sent and still being read: ask about that same submission again
    sent?: { questionId: number; clientRequestId: string };
    // for a page that is over: they go once the member moves on
    over?: boolean;
    // nothing more can be sent here today
    closed?: boolean;
  } | null>(null);
  const [blockedUntilTomorrow, setBlockedUntilTomorrow] = useState(false);
  const blockedRef = useRef(false);
  const [streakCountedToday, setStreakCountedToday] = useState(false);
  const [simplifyFailed, setSimplifyFailed] = useState(false);
  const responseTooLong = isResponseOverMaxLength(response);
  const isCompactStartCard =
    !error && screen === 'start' && (isKeywordDay || isPictureDay);
  const onCompactCardChangeRef = useRef(onCompactCardChange);
  onCompactCardChangeRef.current = onCompactCardChange;

  useLayoutEffect(() => {
    onCompactCardChangeRef.current?.(isCompactStartCard);
  }, [isCompactStartCard]);

  useLayoutEffect(() => {
    return () => {
      onCompactCardChangeRef.current?.(false);
    };
  }, []);

  // Hands Zero and Ciel the Daily Question as shown: the screen, the question
  // or today's word, how long the answer is, the typing timer, the streak and
  // the grade once it is shown, never the answer text itself.
  useAgentScreenState('dailyQuestion', {
    screen,
    question:
      (!isKeywordDay || isAdviceDay) && !isPictureDay && question
        ? question.slice(0, 500)
        : null,
    isSimplified,
    isKeywordDay,
    isAdviceDay,
    isPictureDay,
    keyword: isKeywordDay ? dayKeyword || null : null,
    responseLength: response.length,
    minResponseLength: MIN_RESPONSE_LENGTH,
    maxResponseLength: MAX_RESPONSE_LENGTH,
    responseTooLong,
    inactivityTimer:
      screen === 'writing' && !isKeywordDay && !isPictureDay
        ? inactivityTimer
        : null,
    streak: currentStreak,
    streakAtRisk,
    streakBroken,
    streakRepairAvailable,
    error: error || null,
    result:
      screen === 'result' && gradingResult
        ? {
            grade: gradingResult.grade,
            masterpieceType: gradingResult.masterpieceType || null,
            xpAwarded: gradingResult.xpAwarded,
            feedback: String(gradingResult.feedback || '').slice(0, 500),
            streak: gradingResult.streak ?? null,
            streakMultiplier: gradingResult.streakMultiplier ?? null,
            usedRepair: !!gradingResult.usedRepair,
            isShared: gradingResult.isShared
          }
        : null
  });

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isKeywordDayRef = useRef(isKeywordDay);
  isKeywordDayRef.current = isKeywordDay;
  const gradingCompleteRef = useRef(false);
  const hasStartedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const isSubmittingRef = useRef(false);
  const isComposingRef = useRef(false);
  const committedResponseRef = useRef('');
  const responseRef = useRef('');
  const lastActivityRef = useRef<number>(Date.now());
  const restoredDraftNeedsFreshTypingRef = useRef(
    restoredDraftNeedsFreshTyping
  );
  restoredDraftNeedsFreshTypingRef.current = restoredDraftNeedsFreshTyping;
  const handleSubmitRef = useRef<() => void>(() => {});
  const activeClientRequestIdRef = useRef<string | null>(null);
  const recoveryPollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const clearPendingSubmissionRef = useRef<() => void>(() => {});
  const returnToDraftStartScreenRef = useRef<
    (args: {
      responseText: string;
      notice: string;
      typingMetadata?: TypingMetadata | null;
    }) => void
  >(() => {});
  const recoverPendingSubmissionRef = useRef<
    (args: RecoverPendingSubmissionArgs) => Promise<void>
  >(async () => {});

  const typingMetadataRef = useRef<TypingMetadata>(createEmptyTypingMetadata());
  const screenRef = useRef<Screen>(screen);
  const loadingProgressRef = useRef(0);
  const loadingMessageRef = useRef('');
  const loadingStartedAtRef = useRef(Date.now());
  const autoRecoveredReadyRef = useRef(false);
  const gradingProgressRef = useRef(0);
  const gradingTargetRef = useRef(0);
  const gradingAnimationRef = useRef<ReturnType<typeof setInterval> | null>(
    null
  );
  const userIdRef = useRef(userId);
  const freeKindRef = useRef(freeKind);
  freeKindRef.current = freeKind;
  const onChangeFreeKindRef = useRef(onChangeFreeKind);
  onChangeFreeKindRef.current = onChangeFreeKind;
  const modeRef = useRef(mode);
  const initialLoadingProgressRef = useRef(initialLoadingProgress);
  const initialLoadingDayIndexRef = useRef(initialLoadingDayIndex);
  const getDailyQuestionRef = useRef(getDailyQuestion);
  const getDailyQuestionGenerationStatusRef = useRef(
    getDailyQuestionGenerationStatus
  );
  const submitDailyQuestionResponseRef = useRef(submitDailyQuestionResponse);
  const recoverDailyQuestionSubmissionRef = useRef(
    recoverDailyQuestionSubmission
  );
  const simplifyDailyQuestionRef = useRef(simplifyDailyQuestion);
  const onSetUserStateRef = useRef(onSetUserState);
  const onApplyTodayStatsProgressRef = useRef(onApplyTodayStatsProgress);

  responseRef.current = response;
  screenRef.current = screen;
  userIdRef.current = userId;
  modeRef.current = mode;
  initialLoadingProgressRef.current = initialLoadingProgress;
  initialLoadingDayIndexRef.current = initialLoadingDayIndex;
  getDailyQuestionRef.current = getDailyQuestion;
  getDailyQuestionGenerationStatusRef.current =
    getDailyQuestionGenerationStatus;
  submitDailyQuestionResponseRef.current = submitDailyQuestionResponse;
  recoverDailyQuestionSubmissionRef.current = recoverDailyQuestionSubmission;
  simplifyDailyQuestionRef.current = simplifyDailyQuestion;
  onSetUserStateRef.current = onSetUserState;
  onApplyTodayStatsProgressRef.current = onApplyTodayStatsProgress;

  const applyLoadingProgress = useCallback(
    (
      step: unknown,
      progress: unknown,
      options?: { allowRegress?: boolean; dayIndex?: number }
    ) => {
      if (screenRef.current !== 'loading') {
        return;
      }
      const allowRegress = Boolean(options?.allowRegress);
      const numericProgress = Number(progress);
      // Cap pending progress at 98% until the HTTP question payload arrives so
      // ProgressScreen stays active and Try again remains available if delivery stalls.
      const clampedProgress = Number.isFinite(numericProgress)
        ? Math.max(
            0,
            Math.min(DAILY_QUESTION_MAX_PENDING_PROGRESS, numericProgress)
          )
        : loadingProgressRef.current;
      if (
        !allowRegress &&
        Number.isFinite(numericProgress) &&
        clampedProgress < loadingProgressRef.current
      ) {
        return;
      }
      const nextProgress = allowRegress
        ? clampedProgress
        : Math.max(loadingProgressRef.current, clampedProgress);
      const normalizedStep = typeof step === 'string' ? step.trim() : '';
      const didAdvance =
        nextProgress !== loadingProgressRef.current ||
        (Boolean(normalizedStep) &&
          normalizedStep !== loadingMessageRef.current);

      if (normalizedStep) {
        loadingMessageRef.current = normalizedStep;
        setLoadingMessage(normalizedStep);
      }
      loadingProgressRef.current = nextProgress;
      setLoadingProgress(nextProgress);
      if (didAdvance) {
        setLoadingStageVersion((version) => version + 1);
      }
      if (normalizedStep && Number.isFinite(numericProgress)) {
        recordDailyQuestionLoadingProgress({
          userId: userIdRef.current,
          mode: modeRef.current,
          step: normalizedStep,
          progress: nextProgress,
          allowRegress,
          ...(typeof options?.dayIndex === 'number'
            ? { dayIndex: options.dayIndex }
            : {})
        });
      }
    },
    []
  );

  const stopGradingAnimation = useCallback(() => {
    stopProgressAnimation(gradingAnimationRef);
  }, []);

  const setGradingProgressFloor = useCallback((nextProgress: number) => {
    applyGradingProgressFloor({
      nextProgress,
      progressRef: gradingProgressRef,
      targetRef: gradingTargetRef,
      animationRef: gradingAnimationRef,
      setProgress: setGradingProgress
    });
  }, []);

  const resetGradingProgress = useCallback(() => {
    resetGradingProgressState({
      completeRef: gradingCompleteRef,
      progressRef: gradingProgressRef,
      targetRef: gradingTargetRef,
      animationRef: gradingAnimationRef,
      setProgress: setGradingProgress,
      setMessage: setGradingMessage
    });
  }, []);

  const handleRetryLoad = useCallback(() => {
    clearDailyQuestionLoadingProgress(userIdRef.current, modeRef.current);
    loadingStartedAtRef.current = Date.now();
    setError(null);
    setUnsent(null);
    setShowSlowLoadAction(false);
    setLoadAttempt((attempt) => attempt + 1);
  }, []);

  useEffect(() => {
    function handleQuestionProgress({
      step,
      progress,
      mode: eventMode,
      freeKind: eventKind
    }: {
      step: string;
      progress: number;
      mode?: DailyReflectionMode;
      freeKind?: FreePageKind;
    }) {
      if (
        screenRef.current !== 'loading' ||
        (eventMode && eventMode !== modeRef.current) ||
        (eventKind && eventKind !== freeKindRef.current)
      ) {
        return;
      }
      applyLoadingProgress(step, progress);
    }

    function handleGradingProgress({
      step,
      progress,
      durationMs
    }: {
      step: string;
      progress: number;
      durationMs?: number;
    }) {
      applyGradingProgressEvent({
        step,
        progress,
        durationMs,
        isGradingScreen: () => screenRef.current === 'grading',
        completeRef: gradingCompleteRef,
        progressRef: gradingProgressRef,
        targetRef: gradingTargetRef,
        animationRef: gradingAnimationRef,
        setProgress: setGradingProgress,
        setMessage: setGradingMessage,
        bumpStageVersion: () =>
          setGradingStageVersion((version) => version + 1)
      });
    }

    socket.on('daily_question_progress', handleQuestionProgress);
    socket.on('daily_question_grading_progress', handleGradingProgress);

    return () => {
      socket.off('daily_question_progress', handleQuestionProgress);
      socket.off('daily_question_grading_progress', handleGradingProgress);
      stopGradingAnimation();
    };
  }, [applyLoadingProgress, stopGradingAnimation]);

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (recoveryPollTimeoutRef.current) {
        clearTimeout(recoveryPollTimeoutRef.current);
        recoveryPollTimeoutRef.current = null;
      }
    };
  }, []);

  function clearRecoveryPoll() {
    if (recoveryPollTimeoutRef.current) {
      clearTimeout(recoveryPollTimeoutRef.current);
      recoveryPollTimeoutRef.current = null;
    }
  }

  function clearPendingSubmission() {
    clearRecoveryPoll();
    if (userId) {
      clearPendingDailyQuestionSubmission(userId, mode);
    }
    activeClientRequestIdRef.current = null;
  }

  function returnToDraftStartScreen({
    responseText,
    notice,
    typingMetadata
  }: {
    responseText: string;
    notice: string;
    typingMetadata?: TypingMetadata | null;
  }) {
    const restoredTypingMetadata = normalizeTypingMetadata(typingMetadata);
    stopGradingAnimation();
    clearRecoveryPoll();
    activeClientRequestIdRef.current = null;
    committedResponseRef.current = responseText || '';
    setResponse(responseText || '');
    typingMetadataRef.current = restoredTypingMetadata
      ? cloneTypingMetadata(restoredTypingMetadata)
      : createEmptyTypingMetadata();
    setGradingResult(null);
    setError(null);
    // no page to go back to: their words, to take along
    if (blockedRef.current && responseText.trim()) {
      setUnsent({ words: responseText.trim(), closed: true });
      setError(DAILY_QUESTION_BLOCKED_MESSAGE);
      isSubmittingRef.current = false;
      return;
    }
    setRecoveryNotice(notice);
    setRestoredDraftNeedsFreshTyping(
      !isKeywordDayRef.current &&
        Boolean((responseText || '').trim()) &&
        !restoredTypingMetadata
    );
    screenRef.current = 'start';
    setScreen('start');
    isSubmittingRef.current = false;
  }

  function saveDraftOnlyPendingSubmission({
    questionId,
    clientRequestId,
    responseText,
    topic,
    typingMetadata
  }: {
    questionId: number;
    clientRequestId: string;
    responseText: string;
    // kept with a draft that goes back to the same page, not to a new pick
    topic?: string;
    typingMetadata?: TypingMetadata | null;
  }) {
    if (!userId) return;
    savePendingDailyQuestionSubmission(
      {
        userId,
        questionId,
        clientRequestId,
        ...(topic === undefined ? {} : { topic, topicKind: pageKindRef.current }),
        response: responseText,
        createdAt: Date.now(),
        recoveryState: 'draft',
        typingMetadata
      },
      mode
    );
  }

  function persistDraftRecovery({
    questionId,
    clientRequestId,
    responseText,
    typingMetadata
  }: {
    questionId: number;
    clientRequestId: string;
    responseText: string;
    typingMetadata?: TypingMetadata | null;
  }) {
    clearRecoveryPoll();
    activeClientRequestIdRef.current = null;
    saveDraftOnlyPendingSubmission({
      questionId,
      clientRequestId,
      responseText,
      topic: mode === 'free' ? topicRef.current : undefined,
      typingMetadata
    });
  }

  function applyCompletedSubmitResult({
    result,
    fallbackOriginalResponse
  }: {
    result: DailyQuestionSubmitResult;
    fallbackOriginalResponse?: string;
  }) {
    gradingCompleteRef.current = true;
    setGradingProgressFloor(100);
    setGradingMessage('All set!');
    setError(null);
    setRecoveryNotice(null);
    setRestoredDraftNeedsFreshTyping(false);
    typingMetadataRef.current = createEmptyTypingMetadata();
    clearPendingSubmission();

    if (result.newXP && userId) {
      onSetUserStateRef.current({
        userId,
        newState: { twinkleXP: result.newXP }
      });
    }

    if (result.isThoughtful) {
      onApplyTodayStatsProgressRef.current({
        newStats: { dailyQuestionCompleted: true }
      });
    }

    if (typeof result.topic === 'string') setTopic(result.topic);
    const originalResponse =
      result.originalResponse || fallbackOriginalResponse || '';
    committedResponseRef.current = originalResponse;
    setResponse(originalResponse);

    setTimeout(() => {
      if (!isMountedRef.current) return;

      setGradingResult({
        grade: result.isThoughtful ? result.grade || 'Pass' : 'Fail',
        masterpieceType: result.masterpieceType || null,
        xpAwarded: result.xpAwarded || 0,
        feedback: result.isThoughtful
          ? result.feedback || ''
          : result.rejectionReason ||
            'Nice try — you can start over and try again right away.',
        responseId: result.responseId || 0,
        isShared: false,
        sharedWithZero: false,
        sharedWithCiel: false,
        originalResponse,
        sharedResponse: result.needsPolish ? null : result.sharedResponse || null,
        streak: result.streak || 1,
        streakMultiplier: result.streakMultiplier || 1,
        usedRepair: result.usedRepair || false
      });
      screenRef.current = 'result';
      setScreen('result');
      isSubmittingRef.current = false;
    }, 500);
  }

  function scheduleRecoveryPoll({
    questionId,
    clientRequestId,
    responseText,
    attempt
  }: {
    questionId: number;
    clientRequestId: string;
    responseText: string;
    attempt: number;
  }) {
    clearRecoveryPoll();
    recoveryPollTimeoutRef.current = setTimeout(() => {
      void recoverPendingSubmission({
        questionId,
        clientRequestId,
        responseText,
        attempt
      });
    }, DAILY_QUESTION_RECOVERY_POLL_MS) as unknown as NodeJS.Timeout;
  }

  async function recoverPendingSubmission({
    questionId,
    clientRequestId,
    responseText,
    attempt = 0
  }: RecoverPendingSubmissionArgs) {
    try {
      const result = await recoverDailyQuestionSubmissionRef.current({
        questionId,
        clientRequestId
      });

      if (!isMountedRef.current) return;

      if (result.status === 'completed' && result.submitResult) {
        applyCompletedSubmitResult({
          result: result.submitResult,
          fallbackOriginalResponse: responseText
        });
        return;
      }

      const shouldRetryNotFound =
        result.status === 'not_found' &&
        attempt < DAILY_QUESTION_RECOVERY_NOT_FOUND_RETRY_LIMIT;
      if (result.status === 'processing' || shouldRetryNotFound) {
        screenRef.current = 'grading';
        setScreen('grading');
        setGradingMessage('Restoring your result...');
        setGradingProgressFloor(95);
        if (attempt + 1 < DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS) {
          scheduleRecoveryPoll({
            questionId,
            clientRequestId,
            responseText,
            attempt: attempt + 1
          });
          return;
        }
      }

      if (result.status === 'not_found') {
        persistDraftRecovery({
          questionId,
          clientRequestId,
          responseText,
          typingMetadata: typingMetadataRef.current
        });
        returnToDraftStartScreen({
          responseText,
          notice: DAILY_QUESTION_DRAFT_RESTORED_NOTICE,
          typingMetadata: typingMetadataRef.current
        });
        return;
      }

      // Still being read. The saved copy stays, so checking again (or coming
      // back) picks the same submission up.
      clearRecoveryPoll();
      isSubmittingRef.current = false;
      setUnsent({
        words: responseText,
        actionLabel: 'Check again',
        sent: { questionId, clientRequestId }
      });
      setError(DAILY_QUESTION_STILL_READING_MESSAGE);
    } catch (err: any) {
      if (!isMountedRef.current) return;

      if (attempt + 1 < DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS) {
        screenRef.current = 'grading';
        setScreen('grading');
        setGradingMessage('Restoring your result...');
        setGradingProgressFloor(95);
        scheduleRecoveryPoll({
          questionId,
          clientRequestId,
          responseText,
          attempt: attempt + 1
        });
        return;
      }

      console.error(
        'Failed to recover pending daily question submission:',
        err
      );
      persistDraftRecovery({
        questionId,
        clientRequestId,
        responseText,
        typingMetadata: typingMetadataRef.current
      });
      returnToDraftStartScreen({
        responseText,
        notice: DAILY_QUESTION_DRAFT_SAVED_NOTICE,
        typingMetadata: typingMetadataRef.current
      });
    }
  }

  clearPendingSubmissionRef.current = clearPendingSubmission;
  returnToDraftStartScreenRef.current = returnToDraftStartScreen;
  recoverPendingSubmissionRef.current = recoverPendingSubmission;

  const initialLoadingStep = initialLoadingProgress?.step;
  const initialLoadingValue = initialLoadingProgress?.progress;

  useEffect(() => {
    if (
      !userId ||
      screen !== 'loading' ||
      error ||
      loadAttempt > 0 ||
      !initialLoadingStep ||
      typeof initialLoadingValue !== 'number'
    ) {
      return;
    }
    const todayDayIndex = getCurrentDailyQuestionDayIndex();
    if (
      typeof initialLoadingDayIndex === 'number' &&
      initialLoadingDayIndex !== todayDayIndex
    ) {
      return;
    }
    applyLoadingProgress(
      initialLoadingStep,
      Number.isFinite(initialLoadingValue)
        ? Math.max(
            0,
            Math.min(DAILY_QUESTION_MAX_PENDING_PROGRESS, initialLoadingValue)
          )
        : loadingProgressRef.current,
      { dayIndex: todayDayIndex }
    );
  }, [
    userId,
    screen,
    error,
    loadAttempt,
    initialLoadingStep,
    initialLoadingValue,
    initialLoadingDayIndex,
    applyLoadingProgress
  ]);

  useEffect(() => {
    if (!userId) return;

    const abortController = new AbortController();
    const todayDayIndex = getCurrentDailyQuestionDayIndex();
    if (loadAttempt === 0) {
      loadingStartedAtRef.current = Date.now();
      // progress left by a kind the member backed out of
      if (mode === 'free') clearDailyQuestionLoadingProgress(userId, mode);
    }

    const storedProgress = readDailyQuestionLoadingProgress(
      userId,
      mode,
      Date.now(),
      todayDayIndex
    );
    const propProgress = loadAttempt === 0 ? initialLoadingProgressRef.current : null;
    const propDayIndex = initialLoadingDayIndexRef.current;
    const propMatchesDay =
      typeof propDayIndex !== 'number' || propDayIndex === todayDayIndex;
    const hydratedProgress =
      propMatchesDay &&
      propProgress &&
      typeof propProgress.step === 'string' &&
      propProgress.step.trim() &&
      Number.isFinite(Number(propProgress.progress)) &&
      (!storedProgress || Number(propProgress.progress) > storedProgress.progress)
        ? {
            step: propProgress.step.trim(),
            progress: Math.max(
              0,
              Math.min(
                DAILY_QUESTION_MAX_PENDING_PROGRESS,
                Number(propProgress.progress)
              )
            )
          }
        : storedProgress
          ? {
              step: storedProgress.step,
              progress: Math.max(
                0,
                Math.min(
                  DAILY_QUESTION_MAX_PENDING_PROGRESS,
                  storedProgress.progress
                )
              )
            }
          : null;

    const initialStep = hydratedProgress?.step || 'Loading...';
    const initialProgress = hydratedProgress?.progress || 0;
    loadingProgressRef.current = initialProgress;
    loadingMessageRef.current = initialStep;

    screenRef.current = 'loading';
    setScreen('loading');
    setError(null);
    setRecoveryNotice(null);
    if (loadAttempt === 0) {
      setShowSlowLoadAction(false);
    }
    setLoadingProgress(initialProgress);
    setLoadingMessage(initialStep);
    setLoadingStageVersion((version) => version + 1);

    const requestId = Date.now();
    const currentRequestRef = { id: requestId, cancelled: false };

    async function loadDailyQuestion() {
      try {
        const loadStartedAt = Date.now();
        const data = await getDailyQuestionRef.current({
          signal: abortController.signal
        });

        if (!isMountedRef.current || currentRequestRef.cancelled) return;

        if (data.error) {
          clearDailyQuestionLoadingProgress(userId, mode);
          setError(data.error);
          return;
        }

        clearDailyQuestionLoadingProgress(userId, mode);
        if (mode === 'free') {
          // nothing started today (a new day began): pick first
          if (data.needsKind) {
            onChangeFreeKindRef.current?.();
            return;
          }
          pickAppliedRef.current = true;
          pageKindRef.current = data.freeKind || undefined;
        }
        blockedRef.current = !!data.blockedUntilTomorrow;
        // closed before today's question was written: nothing saved is touched
        if (!(Number(data.questionId) > 0) && !data.blockedUntilTomorrow) {
          setError('Failed to load daily question. Please try again.');
          return;
        }
        autoRecoveredReadyRef.current = false;
        setShowSlowLoadAction(false);
        loadingProgressRef.current = 100;
        setLoadingProgress(100);
        setQuestionId(data.questionId || null);
        setQuestion(data.question || '');
        setOriginalQuestion(data.question || '');
        setTopic(data.topic || '');
        setCurrentStreak(data.currentStreak || 0);
        setTodayVibe(data.todayVibe || null);
        setTodayCurrentFocus(data.todayCurrentFocus || null);
        setStreakCountedToday(!!data.streakCountedToday);
        setBlockedUntilTomorrow(!!data.blockedUntilTomorrow);
        setSimplifyFailed(false);
        setStreakRepairAvailable(!!data.streakRepairAvailable);
        setStreakAtRisk(!!data.streakAtRisk);
        setStreakBroken(!!data.streakBroken);
        setNextQuestionCategory(data.nextQuestionCategory || null);
        setCurrentFocus(data.currentFocus || null);
        setPaidTomorrowVibeSelections(
          normalizeSelectionArray(data.paidTomorrowVibeSelections)
        );
        setPaidCurrentFocusSelections(
          normalizeSelectionArray(data.paidCurrentFocusSelections)
        );
        setReusableCurrentFocusSelection(
          data.reusableCurrentFocusSelection || null
        );
        setIsAdultUser(!!data.isAdult);
        isKeywordDayRef.current = !!data.isKeywordDay;
        setIsKeywordDay(isKeywordDayRef.current);
        setDayKeyword(data.keyword || '');
        setIsAdviceDay(!!data.isKeywordDay && !!data.isAdviceDay);
        setDayAdvicePrompt(data.advicePrompt || '');
        setIsPictureDay(!!data.isPictureDay);
        const normalizedPicture = data.isPictureDay
          ? normalizePictureDay(data.picture)
          : null;
        if (normalizedPicture && data.questionId) {
          dailyPictureJobs.reconcileServerState({
            questionId: Number(data.questionId),
            picture: normalizedPicture,
            fetchedAt: loadStartedAt
          });
        }
        setDayPicture(normalizedPicture);
        setPictureSubmitError(null);

        let pendingSubmission = loadPendingDailyQuestionSubmission(
          userId,
          mode
        );
        // A Free Page left open past the day's end: its words move to today's
        // page. Its title stays behind, it could be yesterday's word.
        if (
          mode === 'free' &&
          pendingSubmission?.recoveryState === 'draft' &&
          pendingSubmission.questionId !== data.questionId
        ) {
          pendingSubmission = {
            ...pendingSubmission,
            questionId: Number(data.questionId),
            topic: undefined,
            topicKind: undefined
          };
          savePendingDailyQuestionSubmission(pendingSubmission, mode);
        }
        // Words written before switching a Free Page wait for a kind that is
        // written; a picture page only starts its description from them.
        const keptForLater =
          mode === 'free' &&
          !!data.isPictureDay &&
          pendingSubmission?.recoveryState === 'draft' &&
          pendingSubmission.questionId === data.questionId;
        draftWaitingRef.current = keptForLater;
        if (
          keptForLater &&
          pendingSubmission &&
          normalizedPicture &&
          // typed on this very page: newer than the last painted words
          (!normalizedPicture.prompt ||
            pendingSubmission.topicKind === 'picture') &&
          pendingSubmission.response.length <= PICTURE_DAY_PROMPT_MAX
        ) {
          normalizedPicture.prompt = pendingSubmission.response;
          draftWaitingRef.current = false;
        }
        if (
          pendingSubmission &&
          data.questionId &&
          pendingSubmission.questionId !== data.questionId
        ) {
          if (pendingSubmission.response.trim()) {
            setUnsent({
              words: pendingSubmission.response.trim(),
              actionLabel:
                mode === 'free' ? "Open today's page" : "Open today's question",
              over: true
            });
            setError(DAILY_QUESTION_EARLIER_WORDS_MESSAGE);
            return;
          }
          clearPendingDailyQuestionSubmission(userId, mode);
        }

        // the line they had written for this same page comes back with the words
        if (
          !data.hasResponded &&
          pendingSubmission?.questionId === data.questionId &&
          typeof pendingSubmission?.topic === 'string' &&
          pendingSubmission.topicKind === pageKindRef.current
        ) {
          setTopic(pendingSubmission.topic);
        }

        typingMetadataRef.current = createEmptyTypingMetadata();
        setRestoredDraftNeedsFreshTyping(false);

        if (data.hasResponded && data.response) {
          clearPendingSubmissionRef.current();
          committedResponseRef.current = data.response.response || '';
          setGradingResult({
            grade: data.response.grade,
            masterpieceType: data.response.masterpieceType || null,
            xpAwarded: data.response.xpAwarded,
            feedback: data.response.feedback,
            responseId: data.response.id,
            isShared: data.response.isShared,
            sharedWithZero: !!data.response.sharedWithZero,
            sharedWithCiel: !!data.response.sharedWithCiel,
            originalResponse: data.response.response || '',
            sharedResponse: data.response.needsPolish
              ? null
              : data.response.sharedResponse || null,
            streak: data.response.streakAtTime || data.currentStreak || 1,
            streakMultiplier: Math.min(data.response.streakAtTime || 1, 10),
            usedRepair: !!data.response.usedRepair
          });
          setResponse(data.response.response || '');
          setScreen('result');
        } else if (
          pendingSubmission &&
          !keptForLater &&
          pendingSubmission.questionId === data.questionId
        ) {
          if (pendingSubmission.recoveryState === 'draft') {
            returnToDraftStartScreenRef.current({
              responseText: pendingSubmission.response || '',
              notice: DAILY_QUESTION_DRAFT_KEPT_NOTICE,
              typingMetadata: pendingSubmission.typingMetadata
            });
          } else {
            typingMetadataRef.current = pendingSubmission.typingMetadata
              ? cloneTypingMetadata(pendingSubmission.typingMetadata)
              : createEmptyTypingMetadata();
            activeClientRequestIdRef.current =
              pendingSubmission.clientRequestId;
            committedResponseRef.current = pendingSubmission.response || '';
            setResponse(pendingSubmission.response || '');
            screenRef.current = 'grading';
            setScreen('grading');
            gradingCompleteRef.current = false;
            setGradingProgressFloor(95);
            setGradingMessage('Restoring your result...');
            setGradingResult(null);
            isSubmittingRef.current = true;
            void recoverPendingSubmissionRef.current({
              questionId: data.questionId,
              clientRequestId: pendingSubmission.clientRequestId,
              responseText: pendingSubmission.response || ''
            });
          }
        } else {
          if (!keptForLater && data.questionId) clearPendingSubmissionRef.current();
          committedResponseRef.current = '';
          setResponse('');
          setGradingResult(null);
          const pictureWork = dailyPictureJobs.getSnapshot();
          setScreen(
            data.isPictureDay &&
              !data.blockedUntilTomorrow &&
              (data.picture?.candidates?.length > 0 ||
                (pictureWork.userId === Number(userId) &&
                  pictureWork.jobs.some((job) => job.questionId === data.questionId)))
              ? 'writing'
              : 'start'
          );
        }
      } catch (err: any) {
        if (!isMountedRef.current || currentRequestRef.cancelled) return;
        clearDailyQuestionLoadingProgress(userId, mode);
        console.error('Failed to load daily question:', err);
        setError(
          err?.message || 'Failed to load daily question. Please try again.'
        );
      }
    }

    loadDailyQuestion();

    return () => {
      currentRequestRef.cancelled = true;
      abortController.abort();
    };
    // the page remounts the panel per mode (key), so mode is fixed per mount
  }, [userId, mode, loadAttempt, setGradingProgressFloor]);

  useEffect(() => {
    if (!userId || screen !== 'loading' || error) return;

    let cancelled = false;
    let pollInFlight = false;
    let readyGraceTimer: number | null = null;
    const pollAbortController = new AbortController();
    const attemptStartedAt = Date.now();
    const elapsedTotalMs = Math.max(0, attemptStartedAt - loadingStartedAtRef.current);

    const zeroProgressRemainingMs = Math.max(
      0,
      DAILY_QUESTION_ZERO_PROGRESS_ACTION_DELAY_MS - elapsedTotalMs
    );
    const zeroProgressTimer = window.setTimeout(() => {
      if (!cancelled && loadingProgressRef.current <= 0) {
        setShowSlowLoadAction(true);
      }
    }, zeroProgressRemainingMs);

    const slowLoadRemainingMs = Math.max(
      0,
      DAILY_QUESTION_SLOW_LOAD_ACTION_DELAY_MS - elapsedTotalMs
    );
    const slowLoadTimer = window.setTimeout(() => {
      if (!cancelled) {
        setShowSlowLoadAction(true);
      }
    }, slowLoadRemainingMs);

    async function syncGenerationStatus() {
      // a Free Page reports over the socket only: its row exists before a
      // newly picked kind is ready, so a stored row says nothing here
      if (cancelled || pollInFlight || mode === 'free') return;
      pollInFlight = true;
      try {
        const status = await getDailyQuestionGenerationStatusRef.current({
          mode,
          signal: pollAbortController.signal
        });
        if (cancelled || !isMountedRef.current || !status) return;
        const statusDayIndex =
          typeof status.dayIndex === 'number'
            ? status.dayIndex
            : getCurrentDailyQuestionDayIndex();

        if (
          status.status === 'generating' &&
          typeof status.step === 'string' &&
          typeof status.progress === 'number'
        ) {
          // Canonical server stage overrides a stale 98% client hydration if a
          // new generation has started from an earlier stage.
          const shouldResetStaleHigh =
            loadingProgressRef.current >= DAILY_QUESTION_MAX_PENDING_PROGRESS &&
            status.progress < DAILY_QUESTION_MAX_PENDING_PROGRESS;
          applyLoadingProgress(status.step, status.progress, {
            allowRegress: shouldResetStaleHigh,
            dayIndex: statusDayIndex
          });
          return;
        }

        if (status.status === 'ready') {
          // Hold at 98% until the question payload actually arrives so the bar
          // stays active and recovery remains available if the primary mobile
          // connection stalled right before the response was delivered.
          applyLoadingProgress(
            status.step || "Today's question is ready!",
            DAILY_QUESTION_MAX_PENDING_PROGRESS,
            { dayIndex: statusDayIndex }
          );
          if (!autoRecoveredReadyRef.current && readyGraceTimer === null) {
            const minWaitRemainingMs = Math.max(
              0,
              DAILY_QUESTION_READY_MIN_WAIT_BEFORE_RECOVERY_MS -
                (Date.now() - attemptStartedAt)
            );
            const delayMs = Math.max(
              DAILY_QUESTION_READY_SETTLE_GRACE_MS,
              minWaitRemainingMs
            );
            readyGraceTimer = window.setTimeout(() => {
              readyGraceTimer = null;
              if (cancelled || !isMountedRef.current) return;
              autoRecoveredReadyRef.current = true;
              setLoadAttempt((attempt) => attempt + 1);
            }, delayMs);
          }
          return;
        }

        if (
          status.status === 'idle' &&
          loadingProgressRef.current <= 0 &&
          Date.now() - loadingStartedAtRef.current >= 15_000
        ) {
          setShowSlowLoadAction(true);
        }
      } catch {
        // Non-fatal fallback poll: leave the primary request and socket intact.
      } finally {
        pollInFlight = false;
      }
    }

    const initialDelayMs =
      loadingProgressRef.current > 0
        ? 0
        : DAILY_QUESTION_STATUS_INITIAL_SYNC_DELAY_MS;
    const initialSyncTimer = window.setTimeout(() => {
      void syncGenerationStatus();
    }, initialDelayMs);

    const pollInterval = window.setInterval(() => {
      void syncGenerationStatus();
    }, DAILY_QUESTION_STATUS_POLL_INTERVAL_MS);

    function handleSocketReconnect() {
      void syncGenerationStatus();
    }
    socket.on('connect', handleSocketReconnect);

    return () => {
      cancelled = true;
      pollAbortController.abort();
      window.clearTimeout(zeroProgressTimer);
      window.clearTimeout(slowLoadTimer);
      window.clearTimeout(initialSyncTimer);
      window.clearInterval(pollInterval);
      if (readyGraceTimer !== null) {
        window.clearTimeout(readyGraceTimer);
      }
      socket.off('connect', handleSocketReconnect);
    };
  }, [userId, mode, screen, error, loadAttempt, applyLoadingProgress]);

  useEffect(() => {
    // Word Day and Picture Day have no inactivity pressure: nothing auto-submits.
    if (screen !== 'writing' || isKeywordDay || isPictureDay) return;

    lastActivityRef.current = Date.now();
    setInactivityTimer(INACTIVITY_LIMIT);

    if (restoredDraftNeedsFreshTyping || responseTooLong) {
      return;
    }

    const interval = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, INACTIVITY_LIMIT - elapsed);
      setInactivityTimer(remaining);

      if (remaining === 0 && !isSubmittingRef.current) {
        clearInterval(interval);
        handleSubmitRef.current();
      }
    }, 200);

    timerRef.current = interval as unknown as NodeJS.Timeout;

    return () => {
      clearInterval(interval);
    };
  }, [
    screen,
    isKeywordDay,
    isPictureDay,
    restoredDraftNeedsFreshTyping,
    responseTooLong
  ]);

  // A Free Page has no timer, so leaving halfway is normal: keep the words as
  // they are typed. Classic and Training say that leaving cancels the answer.
  const freeWordsRef = useRef<string | null>(null);
  const saveFreeWordsRef = useRef<() => void>(() => {});
  const freeSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  saveFreeWordsRef.current = () => {
    if (freeSaveTimerRef.current) {
      clearTimeout(freeSaveTimerRef.current);
      freeSaveTimerRef.current = null;
    }
    const words = freeWordsRef.current;
    if (
      mode !== 'free' ||
      words === null ||
      !userId ||
      !questionId ||
      screenRef.current !== 'writing' ||
      isSubmittingRef.current ||
      draftWaitingRef.current
    ) {
      return;
    }
    freeWordsRef.current = null;
    if (!words.trim()) {
      clearPendingDailyQuestionSubmission(userId, mode);
      return;
    }
    saveDraftOnlyPendingSubmission({
      questionId,
      clientRequestId: createDailyQuestionClientRequestId(),
      responseText: words,
      topic: topicRef.current,
      typingMetadata: typingMetadataRef.current
    });
  };
  function keepFreeWords(words: string) {
    freeWordsRef.current = words;
    if (freeSaveTimerRef.current) clearTimeout(freeSaveTimerRef.current);
    freeSaveTimerRef.current = setTimeout(() => saveFreeWordsRef.current(), 400);
  }

  useEffect(() => {
    if (mode !== 'free' || screen !== 'writing' || isPictureDay) return;
    keepFreeWords(response);
  }, [mode, screen, isPictureDay, response, topic]);

  useEffect(() => {
    const save = () => saveFreeWordsRef.current();
    window.addEventListener('pagehide', save);
    return () => {
      window.removeEventListener('pagehide', save);
      save();
    };
  }, []);

  function handleStart() {
    setRecoveryNotice(null);
    hasStartedRef.current = true;
    clearRecoveryPoll();
    activeClientRequestIdRef.current = null;
    committedResponseRef.current = response;
    if (!normalizeTypingMetadata(typingMetadataRef.current)) {
      typingMetadataRef.current = {
        startTime: Date.now(),
        keystrokeTimestamps: []
      };
    }
    setScreen('writing');
    setTimeout(() => {
      const box = textareaRef.current;
      if (!box) return;
      box.focus();
      // kept words: carry on after them, not in front of them
      if (box.value === response) {
        box.setSelectionRange(box.value.length, box.value.length);
      }
    }, 100);
  }

  async function handleSimplify() {
    if (!questionId || isSimplifying) return;

    try {
      setIsSimplifying(true);
      const result = await simplifyDailyQuestionRef.current({ questionId });

      if (result.simplifiedQuestion) {
        setQuestion(result.simplifiedQuestion);
        setIsSimplified(true);
        setSimplifyFailed(false);
      } else {
        setSimplifyFailed(true);
      }
    } catch (err) {
      setSimplifyFailed(true);
      console.error('Failed to simplify question:', err);
    } finally {
      setIsSimplifying(false);
    }
  }

  // Back to the Free Page picker. What was typed comes along.
  function handleChangeFreeKind(words = response) {
    if (isSubmittingRef.current) return;
    // saved below without its title, which belongs to this kind of page
    freeWordsRef.current = null;
    if (draftWaitingRef.current) {
      // a longer piece is waiting already: a picture's description never
      // replaces it
    } else if (!words.trim()) {
      // erased on purpose, so it must not come back
      // (a picture's start screen has no text box to erase)
      if (userId && (!isPictureDay || screen === 'writing')) {
        clearPendingDailyQuestionSubmission(userId, mode);
      }
    } else if (questionId) {
      saveDraftOnlyPendingSubmission({
        questionId,
        clientRequestId: createDailyQuestionClientRequestId(),
        responseText: words
      });
    }
    onChangeFreeKind?.();
  }

  function handleShowOriginal() {
    setQuestion(originalQuestion);
    setIsSimplified(false);
  }

  const hasEnoughCoins = (twinkleCoins || 0) >= 100000;

  async function handlePurchaseRepair() {
    if (purchasingRepair || streakRepairAvailable || !hasEnoughCoins) return;

    try {
      setPurchasingRepair(true);
      const result = await purchaseDailyQuestionRepair();

      if (result.error) {
        if (!result.error.toLowerCase().includes('not enough coins')) {
          setError(result.error);
        }
        return;
      }

      if (result.success) {
        setStreakRepairAvailable(true);
        if (userId && result.newBalance !== undefined) {
          onSetUserState({
            userId,
            newState: { twinkleCoins: result.newBalance }
          });
        }
      }
    } catch (err: any) {
      const errorMessage = err?.message || '';
      if (!errorMessage.toLowerCase().includes('not enough coins')) {
        console.error('Failed to purchase repair:', err);
        setError('Failed to purchase repair. Please try again.');
      }
    } finally {
      setPurchasingRepair(false);
    }
  }

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (isComposingRef.current || e.nativeEvent.isComposing) {
        return;
      }

      // Keyword days write like a normal editor: deleting and undo are fine.
      if (isKeywordDayRef.current) {
        return;
      }

      const canShortenOverLimitResponse = isResponseOverMaxLength(
        committedResponseRef.current
      );

      if (e.key === 'Backspace' || e.key === 'Delete') {
        if (canShortenOverLimitResponse) {
          return;
        }
        e.preventDefault();
        return;
      }

      const lowerCaseKey = e.key.toLowerCase();
      if (
        (e.ctrlKey || e.metaKey) &&
        (lowerCaseKey === 'x' || lowerCaseKey === 'a' || lowerCaseKey === 'z')
      ) {
        if (
          canShortenOverLimitResponse &&
          (lowerCaseKey === 'x' || lowerCaseKey === 'a')
        ) {
          return;
        }
        e.preventDefault();
        return;
      }
    },
    []
  );

  const handleBeforeInput = useCallback(
    (e: React.FormEvent<HTMLTextAreaElement>) => {
      if (isComposingRef.current) {
        return;
      }

      if (isKeywordDayRef.current) {
        // Keyword days still ask for your own words: paste/drop stay blocked,
        // but deleting and undo are allowed.
        const keywordDayInputType = (e.nativeEvent as InputEvent).inputType;
        if (
          keywordDayInputType === 'insertFromPaste' ||
          keywordDayInputType === 'insertFromDrop'
        ) {
          e.preventDefault();
        }
        return;
      }

      const inputType = (e.nativeEvent as InputEvent).inputType;
      const canShortenOverLimitResponse = isResponseOverMaxLength(
        committedResponseRef.current
      );
      if (
        canShortenOverLimitResponse &&
        inputType &&
        !inputType.startsWith('delete')
      ) {
        e.preventDefault();
        return;
      }
      if (
        inputType?.startsWith('delete') ||
        inputType === 'insertFromPaste' ||
        inputType === 'insertFromDrop' ||
        inputType === 'historyUndo'
      ) {
        if (canShortenOverLimitResponse && inputType?.startsWith('delete')) {
          return;
        }
        e.preventDefault();
      }
    },
    []
  );

  const handleCompositionStart = useCallback(() => {
    isComposingRef.current = true;
  }, []);

  const handleCompositionEnd = useCallback(
    (e: React.CompositionEvent<HTMLTextAreaElement>) => {
      const now = Date.now();
      const finalValue = e.currentTarget.value;
      const committedResponse = committedResponseRef.current;

      isComposingRef.current = false;

      if (isKeywordDayRef.current) {
        if (restoredDraftNeedsFreshTypingRef.current) {
          setRestoredDraftNeedsFreshTyping(false);
        }
        if (finalValue.length > committedResponse.length) {
          typingMetadataRef.current.keystrokeTimestamps.push(now);
        }
        committedResponseRef.current = finalValue;
        if (responseRef.current !== finalValue) {
          responseRef.current = finalValue;
          setResponse(finalValue);
        }
        lastActivityRef.current = now;
        return;
      }

      const isShorterChange = finalValue.length < committedResponse.length;
      const looksLikeDeletionOnly =
        isShorterChange && isDeletionOnlyChange(committedResponse, finalValue);
      if (isShorterChange) {
        if (
          looksLikeDeletionOnly &&
          isResponseOverMaxLength(committedResponse)
        ) {
          if (restoredDraftNeedsFreshTypingRef.current) {
            setRestoredDraftNeedsFreshTyping(false);
          }
          committedResponseRef.current = finalValue;
          if (responseRef.current !== finalValue) {
            responseRef.current = finalValue;
            setResponse(finalValue);
          }
          lastActivityRef.current = now;
          return;
        }
        e.currentTarget.value = committedResponse;
        if (responseRef.current !== committedResponse) {
          responseRef.current = committedResponse;
          setResponse(committedResponse);
        }
        return;
      }

      if (finalValue.length > committedResponse.length) {
        if (restoredDraftNeedsFreshTypingRef.current) {
          setRestoredDraftNeedsFreshTyping(false);
        }
        typingMetadataRef.current.keystrokeTimestamps.push(now);
      }

      committedResponseRef.current = finalValue;
      if (responseRef.current !== finalValue) {
        responseRef.current = finalValue;
        setResponse(finalValue);
      }
      lastActivityRef.current = now;
    },
    []
  );

  const handleInput = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const now = Date.now();
      const newValue = e.target.value;
      const committedResponse = committedResponseRef.current;
      const nativeEvent = e.nativeEvent as InputEvent;

      if (isComposingRef.current || nativeEvent.isComposing) {
        if (responseRef.current !== newValue) {
          responseRef.current = newValue;
          setResponse(newValue);
        }
        lastActivityRef.current = now;
        return;
      }

      if (isKeywordDayRef.current) {
        if (restoredDraftNeedsFreshTypingRef.current) {
          setRestoredDraftNeedsFreshTyping(false);
        }
        if (newValue.length > committedResponse.length) {
          typingMetadataRef.current.keystrokeTimestamps.push(now);
        }
        committedResponseRef.current = newValue;
        if (responseRef.current !== newValue) {
          responseRef.current = newValue;
          setResponse(newValue);
        }
        lastActivityRef.current = now;
        return;
      }

      const isShorterChange = newValue.length < committedResponse.length;
      const looksLikeDeletionOnly =
        isShorterChange && isDeletionOnlyChange(committedResponse, newValue);
      const isUndo = nativeEvent.inputType === 'historyUndo';
      if (isShorterChange) {
        if (
          looksLikeDeletionOnly &&
          isResponseOverMaxLength(committedResponse)
        ) {
          if (restoredDraftNeedsFreshTypingRef.current) {
            setRestoredDraftNeedsFreshTyping(false);
          }
          committedResponseRef.current = newValue;
          if (responseRef.current !== newValue) {
            responseRef.current = newValue;
            setResponse(newValue);
          }
          lastActivityRef.current = now;
          return;
        }
        e.target.value = committedResponse;
        if (responseRef.current !== committedResponse) {
          responseRef.current = committedResponse;
          setResponse(committedResponse);
        }
        return;
      }

      if (isUndo) {
        e.target.value = committedResponse;
        if (responseRef.current !== committedResponse) {
          responseRef.current = committedResponse;
          setResponse(committedResponse);
        }
        return;
      }

      if (newValue.length > committedResponse.length) {
        if (restoredDraftNeedsFreshTypingRef.current) {
          setRestoredDraftNeedsFreshTyping(false);
        }
        typingMetadataRef.current.keystrokeTimestamps.push(now);
      }

      committedResponseRef.current = newValue;
      if (responseRef.current !== newValue) {
        responseRef.current = newValue;
        setResponse(newValue);
      }
      lastActivityRef.current = now;
    },
    []
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      e.preventDefault();
    },
    []
  );

  const handleCut = useCallback(
    (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
      if (
        isKeywordDayRef.current ||
        isResponseOverMaxLength(committedResponseRef.current)
      ) {
        return;
      }
      e.preventDefault();
    },
    []
  );

  function handleDragOver(e: React.DragEvent<HTMLTextAreaElement>) {
    e.preventDefault();
  }

  function handleDrop(e: React.DragEvent<HTMLTextAreaElement>) {
    e.preventDefault();
  }

  async function handlePictureDone({
    picturePath,
    prompt
  }: {
    picturePath: string;
    prompt: string;
  }) {
    if (!questionId || isSubmittingRef.current) return;
    isSubmittingRef.current = true;
    setPictureSubmitting(true);
    setPictureSubmitError(null);
    try {
      const result = await submitDailyPicture({
        questionId,
        response: prompt,
        picturePath,
        clientRequestId: createDailyQuestionClientRequestId(),
        freeKind: pageKindRef.current,
        ...(mode === 'free' ? { topic: topicRef.current.trim() } : {})
      });
      if (result?.error) throw new Error(result.error);
      // the server's answer, which wins over this tab's pick if an earlier
      // Done had already been saved
      setDayPicture((current) =>
        current
          ? {
              ...current,
              chosenPath:
                typeof result?.picturePath === 'string'
                  ? result.picturePath
                  : ''
            }
          : current
      );
      applyCompletedSubmitResult({ result, fallbackOriginalResponse: prompt });
    } catch (err: any) {
      if (err?.code === DAILY_QUESTION_EXPIRED_CODE) {
        showExpired({
          questionId,
          clientRequestId: createDailyQuestionClientRequestId(),
          words: prompt
        });
        return;
      }
      setPictureSubmitError(
        err?.message || "Couldn't save your picture. Please try again."
      );
      isSubmittingRef.current = false;
    } finally {
      setPictureSubmitting(false);
    }
  }

  // A new day: a Free Page's words move to today's page, a graded page's are
  // shown to take along.
  function showExpired({
    questionId,
    clientRequestId,
    words
  }: {
    questionId: number;
    clientRequestId: string;
    words: string;
  }) {
    const isFree = mode === 'free';
    if (words.trim()) {
      persistDraftRecovery({
        questionId,
        clientRequestId,
        responseText: words.trim(),
        typingMetadata: typingMetadataRef.current
      });
    }
    setUnsent({
      words: words.trim(),
      actionLabel: isFree ? "Open today's page" : "Open today's question",
      over: !isFree
    });
    setError(isFree ? FREE_PAGE_EXPIRED_MESSAGE : DAILY_QUESTION_EXPIRED_MESSAGE);
    isSubmittingRef.current = false;
  }

  function handleUnsentAction() {
    if (unsent?.sent) {
      const { sent, words } = unsent;
      setError(null);
      setUnsent(null);
      gradingCompleteRef.current = false;
      isSubmittingRef.current = true;
      screenRef.current = 'grading';
      setScreen('grading');
      setGradingMessage('Restoring your result...');
      setGradingProgressFloor(95);
      void recoverPendingSubmission({ ...sent, responseText: words });
      return;
    }
    if (unsent?.over) clearPendingSubmission();
    handleRetryLoad();
  }

  const handleSubmit = useCallback(async () => {
    if (
      !questionId ||
      isSubmittingRef.current ||
      restoredDraftNeedsFreshTypingRef.current
    ) {
      return;
    }
    isSubmittingRef.current = true;
    clearRecoveryPoll();
    setRecoveryNotice(null);

    const metadata = typingMetadataRef.current;
    const endTime = Date.now();
    const timestamps = metadata.keystrokeTimestamps;
    if (isKeywordDayRef.current && !response.trim()) {
      isSubmittingRef.current = false;
      return;
    }
    const trimmedResponse = response.trim() || '(no response)';

    if (trimmedResponse.length > MAX_RESPONSE_LENGTH) {
      setScreen('writing');
      isSubmittingRef.current = false;
      return;
    }

    const clientRequestId =
      activeClientRequestIdRef.current || createDailyQuestionClientRequestId();
    activeClientRequestIdRef.current = clientRequestId;

    if (userId) {
      savePendingDailyQuestionSubmission(
        {
          userId,
          questionId,
          clientRequestId,
          ...(mode === 'free'
            ? { topic: topicRef.current, topicKind: pageKindRef.current }
            : {}),
          response: trimmedResponse,
          createdAt: endTime,
          recoveryState: 'pending',
          typingMetadata: typingMetadataRef.current
        },
        mode
      );
    }

    // not taken: the words wait on this page to be sent again
    const keepWords = () => {
      clearPendingSubmission();
      if (!response.trim()) return;
      persistDraftRecovery({
        questionId,
        clientRequestId,
        responseText: trimmedResponse,
        typingMetadata: typingMetadataRef.current
      });
    };
    const typingCadenceSummary = getTypingCadenceSummary(timestamps);

    resetGradingProgress();
    screenRef.current = 'grading';
    setScreen('grading');

    try {
      const result = await submitDailyQuestionResponseRef.current({
        questionId,
        response: trimmedResponse,
        clientRequestId,
        freeKind: pageKindRef.current,
        ...(mode === 'free' ? { topic: topicRef.current.trim() } : {}),
        typingMetadata: {
          startTime: metadata.startTime,
          endTime,
          keystrokeCount: timestamps.length,
          totalCharsTyped: trimmedResponse.length,
          ...typingCadenceSummary
        }
      });

      if (result.error) {
        stopGradingAnimation();
        keepWords();
        setUnsent({ words: response.trim() });
        setError(result.error);
        isSubmittingRef.current = false;
        return;
      }

      applyCompletedSubmitResult({
        result,
        fallbackOriginalResponse: trimmedResponse
      });
    } catch (err: any) {
      console.error('Failed to submit response:', err);
      // Nothing was saved, so there is nothing to recover: back to the draft.
      const gradingUnavailable = err?.code === DAILY_QUESTION_GRADING_UNAVAILABLE_CODE;
      if (gradingUnavailable || err?.code === DAILY_QUESTION_POLISH_UNAVAILABLE_CODE) {
        persistDraftRecovery({
          questionId,
          clientRequestId,
          responseText: trimmedResponse,
          typingMetadata: typingMetadataRef.current
        });
        returnToDraftStartScreen({
          responseText: trimmedResponse,
          notice: gradingUnavailable
            ? DAILY_QUESTION_GRADING_UNAVAILABLE_NOTICE
            : DAILY_QUESTION_POLISH_UNAVAILABLE_NOTICE,
          typingMetadata: typingMetadataRef.current
        });
        return;
      }
      if (err?.status && err.status < 500 && err.status !== 409) {
        stopGradingAnimation();
        if (err?.code === DAILY_QUESTION_EXPIRED_CODE) {
          clearPendingSubmission();
          showExpired({ questionId, clientRequestId, words: response });
          return;
        }
        keepWords();
        const closed = err?.code === DAILY_QUESTION_BLOCKED_CODE;
        if (closed) blockedRef.current = true;
        setUnsent({ words: response.trim(), closed });
        setError(
          closed
            ? DAILY_QUESTION_BLOCKED_MESSAGE
            : err?.message || 'Failed to submit. Please try again.'
        );
        isSubmittingRef.current = false;
        return;
      }
      screenRef.current = 'grading';
      setScreen('grading');
      setGradingMessage('Restoring your result...');
      setGradingProgressFloor(95);
      void recoverPendingSubmission({
        questionId,
        clientRequestId,
        responseText: trimmedResponse
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questionId, response, userId]);

  useEffect(() => {
    handleSubmitRef.current = handleSubmit;
  }, [handleSubmit]);

  const deferredResponse = useDeferredValue(response);

  const wordCount = useMemo(() => {
    return deferredResponse
      .trim()
      .split(/\s+/)
      .filter((w) => w.length > 0).length;
  }, [deferredResponse]);

  const trimmedResponseLength = useMemo(
    () => deferredResponse.trim().length,
    [deferredResponse]
  );
  const minEffortBarShown = trimmedResponseLength > 0;
  const minLengthMet = trimmedResponseLength >= MIN_RESPONSE_LENGTH;
  const remainingChars = Math.max(
    0,
    MIN_RESPONSE_LENGTH - trimmedResponseLength
  );
  const remainingMaxChars = Math.max(
    0,
    MAX_RESPONSE_LENGTH - trimmedResponseLength
  );
  const charsOverLimit = Math.max(
    0,
    trimmedResponseLength - MAX_RESPONSE_LENGTH
  );
  const minEffortProgress = useMemo(
    () => Math.min(100 * (trimmedResponseLength / MIN_RESPONSE_LENGTH), 100),
    [trimmedResponseLength]
  );
  const minEffortDisplayLabel = useMemo(() => {
    if (trimmedResponseLength < MIN_RESPONSE_LENGTH) {
      return `${Math.floor(minEffortProgress)}%`;
    }
    return <Icon icon="check" />;
  }, [minEffortProgress, trimmedResponseLength]);

  const timeWarning = inactivityTimer <= 3 && inactivityTimer > 0;
  const todayVibeLabel = getVibeLabel(todayVibe);
  const todayCurrentFocusLabel = getFocusLabel(todayCurrentFocus, isAdultUser);
  const trainingLabel =
    mode === 'training' && trainingAxis
      ? REFLECTION_STAT_LABELS[trainingAxis as ReflectionStatAxis] || null
      : null;

  const changeKind =
    mode === 'free' && onChangeFreeKind ? handleChangeFreeKind : undefined;
  // the page's own heading already says Free Page
  const shownQuestion =
    mode === 'free' ? question.replace(/^Free Page:\s*/, '') : question;

  if (error) {
    return (
      <UnsentAnswer
        message={error}
        words={unsent?.words || ''}
        actionLabel={unsent?.actionLabel || 'Try again'}
        onAction={unsent?.closed ? undefined : handleUnsentAction}
        onClose={onClose}
      />
    );
  }

  if (screen === 'loading') {
    return (
      <ProgressScreen
        text={
          loadingMessage ||
          (mode === 'free'
            ? 'Opening your page...'
            : "Loading today's question...")
        }
        progress={loadingProgress}
        stageKey={loadingStageVersion}
        reassuranceText="Taking a moment to craft something thoughtful for you…"
        slowActionVisible={showSlowLoadAction}
        slowActionText="Taking longer than usual — you can keep waiting or try again."
        slowActionLabel="Try again"
        onSlowAction={handleRetryLoad}
      />
    );
  }

  if (isPictureDay && screen === 'writing') {
    return (
      <PictureDayScreen
        questionId={Number(questionId)}
        question={shownQuestion}
        eyebrow={mode === 'free' ? 'Picture' : 'Picture Day'}
        onChangeKind={changeKind}
        initialPicture={dayPicture || normalizePictureDay(null)}
        submitting={pictureSubmitting}
        submitError={pictureSubmitError}
        onDone={handlePictureDone}
        onPictureChange={setDayPicture}
        onWordsChange={mode === 'free' ? keepFreeWords : undefined}
        topic={topic}
        onTopicChange={mode === 'free' ? setTopic : undefined}
        onClose={onClose}
      />
    );
  }

  if (screen === 'start') {
    return (
      <StartScreen
        blockedUntilTomorrow={blockedUntilTomorrow}
        streakCountedToday={streakCountedToday}
        simplifyFailed={simplifyFailed}
        currentStreak={currentStreak}
        dayKeyword={dayKeyword}
        isAdviceDay={isAdviceDay}
        dayAdvicePrompt={dayAdvicePrompt}
        hasEnoughCoins={hasEnoughCoins}
        isKeywordDay={isKeywordDay || isPictureDay}
        isPictureDay={isPictureDay}
        isSimplified={isSimplified}
        isSimplifying={isSimplifying}
        profileTheme={profileTheme}
        purchasingRepair={purchasingRepair}
        question={shownQuestion}
        isFreePage={mode === 'free'}
        onChangeKind={changeKind ? () => changeKind() : undefined}
        recoveryNotice={recoveryNotice}
        streakAtRisk={streakAtRisk}
        streakBroken={streakBroken}
        streakRepairAvailable={streakRepairAvailable}
        todayCurrentFocusLabel={todayCurrentFocusLabel}
        todayVibeLabel={todayVibeLabel}
        trainingLabel={trainingLabel}
        twinkleCoins={twinkleCoins}
        onClose={onClose}
        onPurchaseRepair={handlePurchaseRepair}
        onRescueRepaired={handleRescueRepaired}
        onShowOriginal={handleShowOriginal}
        onSimplify={handleSimplify}
        onStart={handleStart}
      />
    );
  }

  function handleRescueRepaired(result: any) {
    setCurrentStreak(Number(result?.currentStreak) || 0);
    setStreakRepairAvailable(Boolean(result?.streakRepairAvailable));
    setStreakAtRisk(Boolean(result?.streakAtRisk));
    setStreakBroken(Boolean(result?.streakBroken));
  }

  if (screen === 'writing') {
    return (
      <WritingScreen
        canSubmitKeywordDay={response.trim().length > 0}
        inactivityTimer={inactivityTimer}
        isKeywordDay={isKeywordDay}
        minEffortBarShown={minEffortBarShown}
        minEffortDisplayLabel={minEffortDisplayLabel}
        minEffortProgress={minEffortProgress}
        minLengthMet={minLengthMet}
        maxResponseLength={MAX_RESPONSE_LENGTH}
        question={
          mode === 'free'
            ? shownQuestion.charAt(0).toUpperCase() + shownQuestion.slice(1)
            : question
        }
        onChangeKind={changeKind ? () => changeKind() : undefined}
        remainingMaxChars={remainingMaxChars}
        remainingChars={remainingChars}
        response={response}
        responseTooLong={responseTooLong}
        charsOverLimit={charsOverLimit}
        restoredDraftNeedsFreshTyping={restoredDraftNeedsFreshTyping}
        textareaRef={textareaRef}
        timeWarning={timeWarning}
        topic={topic}
        onTopicChange={mode === 'free' ? setTopic : undefined}
        wordCount={wordCount}
        onBeforeInput={handleBeforeInput}
        onCompositionEnd={handleCompositionEnd}
        onCompositionStart={handleCompositionStart}
        onCut={handleCut}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onSubmitKeywordDay={() => handleSubmitRef.current()}
      />
    );
  }

  if (screen === 'grading') {
    return (
      <ProgressScreen
        text={gradingMessage || 'Evaluating your response...'}
        progress={gradingProgress}
        stageKey={gradingStageVersion}
        reassuranceText="Taking a moment to read your reflection carefully…"
      />
    );
  }

  if (screen === 'result' && gradingResult) {
    return (
      <ErrorBoundary componentPath="DailyQuestionPanel/GradingResult">
        <GradingResult
          // a page without a graded question shows its author's line, or none
          question={
            mode === 'free' || isKeywordDay || isPictureDay ? topic : question
          }
          response={response}
          questionId={questionId}
          isKeywordDay={isKeywordDay || isPictureDay}
          picturePath={isPictureDay ? dayPicture?.chosenPath || '' : ''}
          isPictureDay={isPictureDay}
          grade={gradingResult.grade}
          masterpieceType={gradingResult.masterpieceType}
          xpAwarded={gradingResult.xpAwarded}
          feedback={gradingResult.feedback}
          responseId={gradingResult.responseId}
          streak={gradingResult.streak}
          streakMultiplier={gradingResult.streakMultiplier}
          usedRepair={gradingResult.usedRepair}
          isShared={gradingResult.isShared}
          sharedWithZero={gradingResult.sharedWithZero}
          sharedWithCiel={gradingResult.sharedWithCiel}
          originalResponse={gradingResult.originalResponse}
          initialRefinedResponse={gradingResult.sharedResponse}
          initialNextQuestionCategory={nextQuestionCategory}
          initialCurrentFocus={currentFocus}
          initialPaidTomorrowVibeSelections={paidTomorrowVibeSelections}
          initialPaidCurrentFocusSelections={paidCurrentFocusSelections}
          initialReusableCurrentFocusSelection={reusableCurrentFocusSelection}
          isAdultUser={isAdultUser}
          mode={mode}
          onPictureChange={({ picturePath: nextPath, pictureStyle: nextStyle }) =>
            setDayPicture((current) =>
              current
                ? {
                    ...current,
                    chosenPath: nextPath,
                    ...(nextStyle ? { style: nextStyle } : {})
                  }
                : current
            )
          }
          onClose={onClose}
        />
      </ErrorBoundary>
    );
  }

  return null;
}

// The day's pictures as the server sends them (pictureDayPayload)
function normalizePictureDay(value: any): PictureDayState {
  const candidates = Array.isArray(value?.candidates)
    ? value.candidates.filter(
        (c: any) => c && typeof c.path === 'string' && c.path
      )
    : [];
  return {
    settings: value?.settings,
    prompt: typeof value?.prompt === 'string' ? value.prompt : '',
    style: typeof value?.style === 'string' ? value.style : '',
    chosenPath: typeof value?.chosenPath === 'string' ? value.chosenPath : '',
    freeAvailable: value?.freeAvailable !== false,
    candidates
  };
}
