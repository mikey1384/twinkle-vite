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
import { PAPER, paperSecondaryButtonCls } from '../paperTheme';
import { useAppContext, useKeyContext, useNotiContext } from '~/contexts';
import { socket } from '~/constants/sockets/api';
import { useAgentScreenState } from '~/helpers/websiteAgentScreenState';
import {
  DAILY_QUESTION_DRAFT_RESTORED_NOTICE,
  DAILY_QUESTION_DRAFT_SAVED_NOTICE,
  DAILY_QUESTION_GRADING_UNAVAILABLE_CODE,
  DAILY_QUESTION_GRADING_UNAVAILABLE_NOTICE,
  DAILY_QUESTION_POLISH_UNAVAILABLE_CODE,
  DAILY_QUESTION_POLISH_UNAVAILABLE_NOTICE,
  DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS,
  DAILY_QUESTION_RECOVERY_NOT_FOUND_RETRY_LIMIT,
  DAILY_QUESTION_RECOVERY_POLL_MS,
  GRADING_DURATION_MULTIPLIER,
  INACTIVITY_LIMIT,
  MAX_RESPONSE_LENGTH,
  MIN_GRADING_DURATION_MS,
  MIN_RESPONSE_LENGTH,
  PROGRESS_MILESTONE_HOLD,
  PROGRESS_TICK_MS
} from './constants';
import GradingResult from './GradingResult';
import PictureDayScreen, { type PictureDayState } from './PictureDayScreen';
import { dailyPictureJobs } from '~/helpers/dailyPictureJobs';
import ProgressScreen from './ProgressScreen';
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
import { centeredContainerCls } from './styles';
import type {
  DailyQuestionGradingResultState,
  DailyQuestionSubmitResult,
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
  trainingAxis = null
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
  const getDailyQuestion =
    mode === 'training'
      ? () => getDailyTrainingQuestion({ axis: trainingAxis })
      : getClassicDailyQuestion;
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
  const [originalQuestion, setOriginalQuestion] = useState('');
  const [isSimplified, setIsSimplified] = useState(false);
  const [isSimplifying, setIsSimplifying] = useState(false);
  const [response, setResponse] = useState('');
  const [inactivityTimer, setInactivityTimer] = useState(INACTIVITY_LIMIT);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [loadingStageVersion, setLoadingStageVersion] = useState(0);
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
  const loadingProgressRef = useRef(0);
  const loadingMessageRef = useRef('');
  const gradingProgressRef = useRef(0);
  const gradingTargetRef = useRef(0);
  const gradingAnimationRef = useRef<NodeJS.Timeout | null>(null);
  const modeRef = useRef(mode);
  const getDailyQuestionRef = useRef(getDailyQuestion);
  const submitDailyQuestionResponseRef = useRef(submitDailyQuestionResponse);
  const recoverDailyQuestionSubmissionRef = useRef(
    recoverDailyQuestionSubmission
  );
  const simplifyDailyQuestionRef = useRef(simplifyDailyQuestion);
  const onSetUserStateRef = useRef(onSetUserState);
  const onApplyTodayStatsProgressRef = useRef(onApplyTodayStatsProgress);

  responseRef.current = response;
  modeRef.current = mode;
  getDailyQuestionRef.current = getDailyQuestion;
  submitDailyQuestionResponseRef.current = submitDailyQuestionResponse;
  recoverDailyQuestionSubmissionRef.current = recoverDailyQuestionSubmission;
  simplifyDailyQuestionRef.current = simplifyDailyQuestion;
  onSetUserStateRef.current = onSetUserState;
  onApplyTodayStatsProgressRef.current = onApplyTodayStatsProgress;

  useEffect(() => {
    function animateProgress(
      currentRef: React.RefObject<number>,
      targetRef: React.RefObject<number>,
      newTarget: number,
      setter: React.Dispatch<React.SetStateAction<number>>,
      animationRef: React.RefObject<NodeJS.Timeout | null>,
      duration: number = 10000
    ) {
      if (animationRef.current) {
        clearInterval(animationRef.current);
        animationRef.current = null;
      }

      if (newTarget <= currentRef.current) {
        currentRef.current = newTarget;
        targetRef.current = newTarget;
        setter(newTarget);
        return;
      }

      const startValue = currentRef.current;
      targetRef.current = newTarget;
      const effectiveTarget =
        newTarget >= 100
          ? 100 - PROGRESS_MILESTONE_HOLD
          : Math.max(startValue, newTarget - PROGRESS_MILESTONE_HOLD);
      const startedAt = Date.now();

      animationRef.current = setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const normalizedTime = Math.max(elapsed / duration, 0);
        const easedProgress = 1 - Math.exp(-4 * normalizedTime);
        const nextValue =
          startValue + (effectiveTarget - startValue) * easedProgress;
        const normalizedValue = Math.min(
          effectiveTarget,
          Math.max(currentRef.current, nextValue)
        );
        const displayValue = Math.round(normalizedValue * 10) / 10;

        if (displayValue > currentRef.current) {
          currentRef.current = displayValue;
          setter(displayValue);
        }

        if (
          elapsed >= duration * 1.5 ||
          effectiveTarget - normalizedValue <= 0.05
        ) {
          if (animationRef.current) {
            clearInterval(animationRef.current);
            animationRef.current = null;
          }
          const settledValue = Math.round(effectiveTarget * 10) / 10;
          currentRef.current = settledValue;
          setter(settledValue);
        }
      }, PROGRESS_TICK_MS);
    }

    function handleQuestionProgress({
      step,
      progress,
      mode: eventMode
    }: {
      step: string;
      progress: number;
      mode?: DailyReflectionMode;
    }) {
      if (eventMode && eventMode !== modeRef.current) {
        return;
      }

      const numericProgress = Number(progress);
      const clampedProgress = Number.isFinite(numericProgress)
        ? Math.max(0, Math.min(100, numericProgress))
        : loadingProgressRef.current;
      if (
        Number.isFinite(numericProgress) &&
        clampedProgress < loadingProgressRef.current
      ) {
        return;
      }
      const nextProgress = Math.max(
        loadingProgressRef.current,
        clampedProgress
      );
      const normalizedStep = typeof step === 'string' ? step.trim() : '';
      const didAdvance =
        nextProgress > loadingProgressRef.current ||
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
      setGradingMessage(step);
      setGradingStageVersion((version) => version + 1);
      const duration =
        typeof durationMs === 'number' && durationMs > 0
          ? Math.max(
              Math.round(durationMs * GRADING_DURATION_MULTIPLIER),
              MIN_GRADING_DURATION_MS
            )
          : MIN_GRADING_DURATION_MS;
      animateProgress(
        gradingProgressRef,
        gradingTargetRef,
        progress,
        setGradingProgress,
        gradingAnimationRef,
        duration
      );
    }

    socket.on('daily_question_progress', handleQuestionProgress);
    socket.on('daily_question_grading_progress', handleGradingProgress);

    return () => {
      socket.off('daily_question_progress', handleQuestionProgress);
      socket.off('daily_question_grading_progress', handleGradingProgress);
      if (gradingAnimationRef.current) {
        clearInterval(gradingAnimationRef.current);
      }
    };
  }, []);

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
    clearRecoveryPoll();
    activeClientRequestIdRef.current = null;
    committedResponseRef.current = responseText || '';
    setResponse(responseText || '');
    typingMetadataRef.current = restoredTypingMetadata
      ? cloneTypingMetadata(restoredTypingMetadata)
      : createEmptyTypingMetadata();
    setGradingResult(null);
    setError(null);
    setRecoveryNotice(notice);
    setRestoredDraftNeedsFreshTyping(
      !isKeywordDayRef.current &&
        Boolean((responseText || '').trim()) &&
        !restoredTypingMetadata
    );
    setScreen('start');
    isSubmittingRef.current = false;
  }

  function saveDraftOnlyPendingSubmission({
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
    if (!userId) return;
    savePendingDailyQuestionSubmission(
      {
        userId,
        questionId,
        clientRequestId,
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
    setGradingProgress(100);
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
        setScreen('grading');
        setGradingMessage('Restoring your result...');
        setGradingProgress((current) => Math.max(current, 95));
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

      clearPendingSubmission();
      isSubmittingRef.current = false;
      setError(
        'Failed to recover your submission. Please try again from a new question screen.'
      );
    } catch (err: any) {
      if (!isMountedRef.current) return;

      if (attempt + 1 < DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS) {
        setScreen('grading');
        setGradingMessage('Restoring your result...');
        setGradingProgress((current) => Math.max(current, 95));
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

  useEffect(() => {
    if (!userId) return;

    loadingProgressRef.current = 0;
    loadingMessageRef.current = 'Loading...';

    setScreen('loading');
    setError(null);
    setRecoveryNotice(null);
    setLoadingProgress(0);
    setLoadingMessage('Loading...');
    setLoadingStageVersion((version) => version + 1);

    const requestId = Date.now();
    const currentRequestRef = { id: requestId, cancelled: false };

    async function loadDailyQuestion() {
      try {
        const loadStartedAt = Date.now();
        const data = await getDailyQuestionRef.current();

        if (!isMountedRef.current || currentRequestRef.cancelled) return;

        if (data.error) {
          setError(data.error);
          return;
        }

        loadingProgressRef.current = 100;
        setLoadingProgress(100);
        setQuestionId(data.questionId);
        setQuestion(data.question);
        setOriginalQuestion(data.question);
        setCurrentStreak(data.currentStreak || 0);
        setTodayVibe(data.todayVibe || null);
        setTodayCurrentFocus(data.todayCurrentFocus || null);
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

        const pendingSubmission = loadPendingDailyQuestionSubmission(
          userId,
          mode
        );
        if (
          pendingSubmission &&
          pendingSubmission.questionId !== data.questionId
        ) {
          clearPendingDailyQuestionSubmission(userId, mode);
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
          pendingSubmission.questionId === data.questionId
        ) {
          if (pendingSubmission.recoveryState === 'draft') {
            returnToDraftStartScreenRef.current({
              responseText: pendingSubmission.response || '',
              notice: DAILY_QUESTION_DRAFT_SAVED_NOTICE,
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
            setScreen('grading');
            setGradingProgress(95);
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
          clearPendingSubmissionRef.current();
          committedResponseRef.current = '';
          setResponse('');
          setGradingResult(null);
          const pictureWork = dailyPictureJobs.getSnapshot();
          setScreen(
            data.isPictureDay &&
              (data.picture?.candidates?.length > 0 ||
                (pictureWork.userId === Number(userId) &&
                  pictureWork.jobs.some((job) => job.questionId === data.questionId)))
              ? 'writing'
              : 'start'
          );
        }
      } catch (err: any) {
        if (!isMountedRef.current || currentRequestRef.cancelled) return;
        console.error('Failed to load daily question:', err);
        setError(
          err?.message || 'Failed to load daily question. Please try again.'
        );
      }
    }

    loadDailyQuestion();

    return () => {
      currentRequestRef.cancelled = true;
    };
    // the page remounts the panel per mode (key), so mode is fixed per mount
  }, [userId, mode]);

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
      textareaRef.current?.focus();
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
      }
    } catch (err) {
      console.error('Failed to simplify question:', err);
    } finally {
      setIsSimplifying(false);
    }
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
        clientRequestId: createDailyQuestionClientRequestId()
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
      setPictureSubmitError(
        err?.message || "Couldn't save your picture. Please try again."
      );
      isSubmittingRef.current = false;
    } finally {
      setPictureSubmitting(false);
    }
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
          response: trimmedResponse,
          createdAt: endTime,
          recoveryState: 'pending',
          typingMetadata: typingMetadataRef.current
        },
        mode
      );
    }

    const typingCadenceSummary = getTypingCadenceSummary(timestamps);

    gradingProgressRef.current = 0;
    gradingTargetRef.current = 0;
    if (gradingAnimationRef.current) {
      clearInterval(gradingAnimationRef.current);
      gradingAnimationRef.current = null;
    }

    setScreen('grading');
    setGradingProgress(0);
    setGradingMessage('Submitting...');
    gradingCompleteRef.current = false;

    try {
      const result = await submitDailyQuestionResponseRef.current({
        questionId,
        response: trimmedResponse,
        clientRequestId,
        typingMetadata: {
          startTime: metadata.startTime,
          endTime,
          keystrokeCount: timestamps.length,
          totalCharsTyped: trimmedResponse.length,
          ...typingCadenceSummary
        }
      });

      if (result.error) {
        setError(result.error);
        clearPendingSubmission();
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
        clearPendingSubmission();
        setError(err?.message || 'Failed to submit. Please try again.');
        isSubmittingRef.current = false;
        return;
      }
      setScreen('grading');
      setGradingMessage('Restoring your result...');
      setGradingProgress((current) => Math.max(current, 95));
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

  if (error) {
    return (
      <div className={centeredContainerCls}>
        <p
          style={{
            color: PAPER.ink,
            fontFamily: PAPER.serif,
            fontSize: '1.9rem',
            textAlign: 'center',
            margin: '0 0 1.4rem'
          }}
        >
          {error}
        </p>
        <button
          type="button"
          className={paperSecondaryButtonCls}
          onClick={onClose}
        >
          Back
        </button>
      </div>
    );
  }

  if (screen === 'loading') {
    return (
      <ProgressScreen
        text={loadingMessage || "Loading today's question..."}
        progress={loadingProgress}
        stageKey={loadingStageVersion}
        reassuranceText="Taking a moment to craft something thoughtful for you…"
      />
    );
  }

  if (isPictureDay && screen === 'writing') {
    return (
      <PictureDayScreen
        questionId={Number(questionId)}
        question={question}
        initialPicture={dayPicture || normalizePictureDay(null)}
        submitting={pictureSubmitting}
        submitError={pictureSubmitError}
        onDone={handlePictureDone}
        onPictureChange={setDayPicture}
        onClose={onClose}
      />
    );
  }

  if (screen === 'start') {
    return (
      <StartScreen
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
        question={question}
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
        question={question}
        remainingMaxChars={remainingMaxChars}
        remainingChars={remainingChars}
        response={response}
        responseTooLong={responseTooLong}
        charsOverLimit={charsOverLimit}
        restoredDraftNeedsFreshTyping={restoredDraftNeedsFreshTyping}
        textareaRef={textareaRef}
        timeWarning={timeWarning}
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
          question={question}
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
