import { userIdRef } from '~/constants/state';
import { socket } from '~/constants/sockets/api';
import { Theme } from '~/constants/css';
import type { UploadCompletionMeta } from '~/types';
import { TWINKLE_CLIENT_REFRESH_REQUIRED_EVENT } from '~/constants/socketEvents';
import {
  getUploadRetryDelayMs,
  isUploadClientRefreshRequired,
  shouldRetryUploadRequest
} from './uploadRetryPolicy';
import { planVideoLocationRemoval, sliceWithPatches } from './videoLocation';
import { reportVideoLocationOutcome } from './videoTelemetry';

import {
  CHAT_ID_BASE_NUMBER,
  returnMaxRewards,
  MOD_LEVEL,
  TEACHER_LEVEL,
  ADMIN_USER_ID
} from '~/constants/defaultValues';

import URL from '~/constants/URL';
import { releaseScrollAnchorTopPin } from '~/helpers/scrollAnchorRestorationCoordinator';

const twinkleDayIndexEpochMs = Date.UTC(2022, 0, 1, 0, 0, 0);
const msInDay = 86400000;
const dailyTaskStreakRepairCost = 100000;
const dailyTaskStreakDaysPerTier = 10;
const dailyTaskStreakMultiplierCap = 10;

function toNonNegativeInt(value: any) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

function toNullableInt(value: any) {
  const parsed = Number(value);
  return Number.isInteger(parsed) ? parsed : null;
}

export function toValidNextDayTimeStamp(value: any) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function clampLevel(value: any, fallback = 1) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return fallback;
  return Math.max(1, Math.min(5, parsed));
}

function calculateDailyTaskStreakMultiplier(streakDays: any) {
  const appliedStreakDays = toNonNegativeInt(streakDays);
  return Math.min(
    Math.floor(
      Math.max(appliedStreakDays - 1, 0) / dailyTaskStreakDaysPerTier
    ) + 2,
    dailyTaskStreakMultiplierCap
  );
}

function calculateDailyTaskRepairCost(streakDays: any) {
  const appliedStreakDays = toNonNegativeInt(streakDays);
  if (appliedStreakDays < 1) return 0;

  // Match repair pricing to the same 10-day tiers used by the reward boost.
  return (
    dailyTaskStreakRepairCost *
    Math.max(1, calculateDailyTaskStreakMultiplier(appliedStreakDays) - 1)
  );
}

function getDayIndexFromNextDayTimeStamp(nextDayTimeStamp: number) {
  const parsed = Number(nextDayTimeStamp);
  if (!Number.isFinite(parsed)) return null;
  return Math.floor((parsed - twinkleDayIndexEpochMs) / msInDay) - 1;
}

function buildDailyTaskStreakForNextDay({
  nextDayTimeStamp,
  previousDailyTaskStatus,
  previousDailyTaskBestStreak
}: {
  nextDayTimeStamp: number;
  previousDailyTaskStatus?: any;
  previousDailyTaskBestStreak?: number;
}) {
  const currentDayIndex = getDayIndexFromNextDayTimeStamp(nextDayTimeStamp);
  const previousStreak = previousDailyTaskStatus?.streak || {};
  const rawCurrentStreak = toNonNegativeInt(previousStreak.currentStreak);
  const longestStreak = Math.max(
    toNonNegativeInt(previousStreak.longestStreak),
    toNonNegativeInt(previousDailyTaskBestStreak)
  );
  const lastCompletedDayIndex = toNullableInt(
    previousStreak.lastCompletedDayIndex
  );

  if (currentDayIndex === null) {
    return {
      currentStreak: rawCurrentStreak,
      longestStreak,
      lastCompletedDayIndex,
      rewardMultiplier: calculateDailyTaskStreakMultiplier(rawCurrentStreak),
      streakRepairAvailable: false,
      repairNoticeHidden: false,
      streakAtRisk: false,
      streakBroken: false,
      repairableStreak: 0,
      repairCost: 0
    };
  }

  const dayGap =
    lastCompletedDayIndex === null
      ? null
      : currentDayIndex - lastCompletedDayIndex;
  const streakAtRisk =
    rawCurrentStreak > 0 && lastCompletedDayIndex !== null && dayGap === 2;
  const streakBroken =
    rawCurrentStreak > 0 && lastCompletedDayIndex !== null && (dayGap || 0) > 2;
  const streakRepairAvailable = false;
  const streakIsCurrent =
    lastCompletedDayIndex === currentDayIndex ||
    lastCompletedDayIndex === currentDayIndex - 1 ||
    streakRepairAvailable;
  const effectiveCurrentStreak = streakIsCurrent ? rawCurrentStreak : 0;
  const repairableStreak = streakAtRisk ? rawCurrentStreak : 0;

  return {
    currentStreak: effectiveCurrentStreak,
    longestStreak,
    lastCompletedDayIndex,
    rewardMultiplier: calculateDailyTaskStreakMultiplier(
      effectiveCurrentStreak
    ),
    streakRepairAvailable,
    repairNoticeHidden: false,
    streakAtRisk,
    streakBroken,
    repairableStreak,
    repairCost: calculateDailyTaskRepairCost(repairableStreak)
  };
}

function buildDailyTaskStatusForNextDay({
  nextDayTimeStamp,
  previousDailyTaskStatus,
  previousDailyTaskBestStreak
}: {
  nextDayTimeStamp: number;
  previousDailyTaskStatus?: any;
  previousDailyTaskBestStreak?: number;
}) {
  const grammarblesLevel = clampLevel(
    previousDailyTaskStatus?.progression?.grammarblesLevel ??
      previousDailyTaskStatus?.grammarbles?.progressionLevel ??
      previousDailyTaskStatus?.grammarbles?.currentLevel,
    1
  );
  const aiStoryLevel = clampLevel(
    previousDailyTaskStatus?.progression?.aiStoryLevel ??
      previousDailyTaskStatus?.aiStory?.progressionLevel ??
      previousDailyTaskStatus?.aiStory?.currentLevel,
    1
  );
  const streak = buildDailyTaskStreakForNextDay({
    nextDayTimeStamp,
    previousDailyTaskStatus,
    previousDailyTaskBestStreak
  });

  return {
    wordleDone: false,
    grammarblesDone: false,
    aiStoryDone: false,
    isComplete: false,
    achievedDailyGoals: [],
    streak,
    preferences: {
      boostStripCompact:
        !!previousDailyTaskStatus?.preferences?.boostStripCompact,
      boostStripCompactSet:
        !!previousDailyTaskStatus?.preferences?.boostStripCompactSet
    },
    progression: {
      grammarblesLevel,
      aiStoryLevel
    },
    reward: {
      rewardLevel: 1,
      baseMultiplier: 1,
      basicMultiplier: 1,
      excellenceMultiplier: 1,
      finalMultiplier: 1,
      basicQualified: false,
      excellenceQualified: false,
      streakMultiplier: streak.rewardMultiplier
    },
    wordle: {
      attempted: false,
      completed: false,
      failed: false,
      isSolved: false,
      numGuesses: 0,
      basicQualified: false,
      excellenceQualified: false
    },
    grammarbles: {
      attemptCount: 0,
      earnedCoins: false,
      passes: 0,
      highestPassedLevel: 0,
      currentLevel: grammarblesLevel,
      progressionLevel: grammarblesLevel,
      bestScoreAtCurrentLevel: 0,
      currentLevelPerfect: false,
      allPerfectToday: false,
      isPassed: false,
      basicQualified: false,
      excellenceQualified: false,
      excellenceMode: 'baseline',
      comparisonScore: null
    },
    aiStory: {
      highestPassedLevel: 0,
      currentLevel: aiStoryLevel,
      progressionLevel: aiStoryLevel,
      hasReadingClearAtCurrentLevel: false,
      hasListeningClearAtCurrentLevel: false,
      isPassed: false,
      basicQualified: false,
      excellenceQualified: false
    }
  };
}

export async function checkMicrophoneAccess() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return true;
  } catch (error) {
    console.error('Microphone access not granted:', error);
    return false;
  }
}

export function buildTodayStatsForNextDay(
  nextDayTimeStamp: number,
  todayStats?: any
) {
  const dailyTaskStatus = buildDailyTaskStatusForNextDay({
    nextDayTimeStamp,
    previousDailyTaskStatus: todayStats?.dailyTaskStatus,
    previousDailyTaskBestStreak: todayStats?.dailyTaskBestStreak
  });
  const dailyTaskPatch =
    buildTodayStatsPatchFromDailyTaskStatus(dailyTaskStatus);

  return {
    aiCallDuration: 0,
    aiUsagePolicy: null,
    xpEarned: 0,
    coinsEarned: 0,
    kpGainedToday: 0,
    ...dailyTaskPatch,
    dailyTaskBestStreak: Math.max(
      dailyTaskPatch.dailyTaskBestStreak,
      toNonNegativeInt(todayStats?.dailyTaskBestStreak)
    ),
    dailyHasBonus: false,
    dailyBonusAttempted: false,
    dailyQuestionCompleted: false,
    dailyRewardResultViewed: false,
    nextDayTimeStamp
  };
}

export function buildTodayStatsPatchFromDailyTaskStatus(dailyTaskStatus?: any) {
  return {
    achievedDailyGoals: dailyTaskStatus?.achievedDailyGoals || [],
    dailyTaskStatus: dailyTaskStatus || null,
    dailyTaskStreak: dailyTaskStatus?.streak?.currentStreak || 0,
    dailyTaskBestStreak: dailyTaskStatus?.streak?.longestStreak || 0
  };
}

export function getDailyRewardPreviewStreak(todayStats?: any) {
  const dailyTaskStatus = todayStats?.dailyTaskStatus;
  if (!dailyTaskStatus) {
    return toNonNegativeInt(todayStats?.dailyTaskStreak);
  }

  if (!todayStats?.dailyRewardResultViewed) {
    const rewardStreak = toNullableInt(dailyTaskStatus.reward?.currentStreak);
    if (rewardStreak !== null && rewardStreak >= 0) {
      return rewardStreak;
    }
  }

  return toNonNegativeInt(
    dailyTaskStatus.streak?.currentStreak ?? todayStats?.dailyTaskStreak
  );
}

export function buildTodayStatsFromResponse({
  achievedDailyGoals,
  dailyTaskStreak,
  dailyTaskBestStreak,
  dailyTaskStatus,
  aiCallDuration,
  aiUsagePolicy,
  dailyHasBonus,
  dailyBonusAttempted,
  dailyRewardResultViewed,
  dailyQuestionCompleted,
  xpEarned,
  coinsEarned,
  kpGainedToday,
  nextMission,
  standardTimeStamp,
  nextDayTimeStamp
}: any) {
  let timeDifference = 0;
  if (standardTimeStamp) {
    timeDifference = new Date(standardTimeStamp).getTime() - Date.now();
  }

  return {
    achievedDailyGoals,
    dailyTaskStreak,
    dailyTaskBestStreak,
    dailyTaskStatus,
    aiCallDuration,
    aiUsagePolicy,
    dailyHasBonus,
    dailyBonusAttempted,
    dailyRewardResultViewed,
    dailyQuestionCompleted,
    xpEarned,
    coinsEarned,
    kpGainedToday,
    nextDayTimeStamp,
    nextMission,
    standardTimeStamp,
    timeDifference
  };
}

export function checkScrollIsAtTheBottom({
  content,
  container
}: {
  content: HTMLElement;
  container: HTMLElement;
}) {
  return content.offsetHeight <= container.offsetHeight + container.scrollTop;
}

export function determineUserCanRewardThis({
  canReward,
  userLevel,
  recommendations = [],
  uploader,
  userId
}: {
  canReward: boolean;
  userLevel: number;
  recommendations?: any[];
  uploader?: { id: number };
  userId: number;
}) {
  if (!userId) return false;
  let studentsCanReward = false;
  let moderatorCanReward = canReward;
  if (
    userLevel >= MOD_LEVEL &&
    !isSupermod(userLevel) &&
    uploader?.id === ADMIN_USER_ID
  ) {
    moderatorCanReward = false;
  }
  if (!isSupermod(userLevel)) {
    for (const recommendation of recommendations) {
      if (isSupermod(recommendation.level) && !recommendation.rewardDisabled) {
        studentsCanReward = true;
        moderatorCanReward = true;
        break;
      }
    }
  }
  return (studentsCanReward || moderatorCanReward) && userId !== uploader?.id;
}

export function determineXpButtonDisabled({
  rewardLevel,
  rewards,
  myId,
  xpRewardInterfaceShown
}: {
  rewardLevel: number;
  rewards: any[];
  myId: number;
  xpRewardInterfaceShown: boolean;
}) {
  const maxRewards = returnMaxRewards({ rewardLevel });
  if (xpRewardInterfaceShown) return 'Reward';
  const numTotalRewards = rewards.reduce(
    (prev, reward) => prev + reward.rewardAmount,
    0
  );
  if (numTotalRewards >= maxRewards) {
    return `${maxRewards}/${maxRewards} Twinkles`;
  }
  const numPrevRewards = rewards.reduce((prev, reward) => {
    if (reward.rewarderId === myId) {
      return prev + reward.rewardAmount;
    }
    return prev;
  }, 0);
  const maxRewardables = Math.min(Math.ceil(maxRewards / 2), 3);
  if (numPrevRewards >= maxRewardables) {
    return `${maxRewardables}/${maxRewardables} Rewarded`;
  }
  return false;
}

export function returnImageFileFromUrl({
  imageUrl,
  fileName = 'thumb.png'
}: {
  imageUrl: string;
  fileName?: string;
}) {
  const mediaType = imageUrl.match(/^data:([^;]+);base64,/)?.[1];
  const dataUri = imageUrl.replace(/^data:[^;]+;base64,/, '');
  const binary = window.atob(dataUri);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new File([bytes], fileName, mediaType ? { type: mediaType } : {});
}

export function getAge(dateString: string) {
  // A date alone is read as UTC, which is the day before west of it.
  const birthDate = new Date(
    /^\d{4}-\d{2}-\d{2}$/.test(dateString)
      ? `${dateString}T00:00`
      : dateString
  );
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
}

export function getSectionFromPathname(pathname: string) {
  const result = pathname?.split('/')[1];
  return {
    section: result === '' ? 'home' : result,
    isSubsection: !!pathname?.split(result)[1]
  };
}

export function isPhone(navigator: Navigator) {
  return (
    /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) && !/iPad|Macintosh/i.test(navigator.userAgent)
  );
}

export function isTablet(navigator: Navigator) {
  return (
    /iPad|Macintosh/i.test(navigator.userAgent) &&
    'ontouchend' in document &&
    !/Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    )
  );
}

export function isMobile(navigator: Navigator) {
  return (
    /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent
    ) ||
    (/iPad|Macintosh/i.test(navigator.userAgent) && 'ontouchend' in document)
  );
}

export function isSupermod(level = 0) {
  return level >= TEACHER_LEVEL;
}

export function last(array: any[]) {
  return array[array.length - 1];
}

// Minimal theme adapter used by legacy components
// Returns color keys for roles so callers can resolve via Color[role]()
export function returnTheme(themeName?: string) {
  const roles = Theme(themeName || 'logoBlue');
  const linkColor = (roles.link?.color as string) || 'logoBlue';
  const userLinkColor = (roles.userLink?.color as string) || linkColor;
  const contentColor = (roles.content?.color as string) || 'logoBlue';
  return {
    link: { color: linkColor },
    userLink: { color: userLinkColor },
    content: { color: contentColor }
  } as const;
}

/**
 * @param callback
 * @param delay
 * @returns
 */
export function throttle<T extends (...args: any[]) => any>(
  callback: T,
  delay: number = 100
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  let timeoutId: number | null = null;
  let lastArgs: Parameters<T> | null = null;

  return function (...args: Parameters<T>) {
    const now = Date.now();
    const timeSinceLastCall = now - lastCall;

    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
      timeoutId = null;
    }

    if (timeSinceLastCall >= delay) {
      lastCall = now;
      callback(...args);
    } else {
      lastArgs = args;
      timeoutId = window.setTimeout(() => {
        if (lastArgs) {
          lastCall = Date.now();
          callback(...lastArgs);
          lastArgs = null;
          timeoutId = null;
        }
      }, delay - timeSinceLastCall);
    }
  };
}

/**
 * @param callback
 * @param delay
 * @returns
 */
export function debounce<T extends (...args: any[]) => any>(
  callback: T,
  delay: number = 100
): (...args: Parameters<T>) => void {
  let timeoutId: number | null = null;

  return function (...args: Parameters<T>) {
    if (timeoutId !== null) {
      window.clearTimeout(timeoutId);
    }

    timeoutId = window.setTimeout(() => {
      callback(...args);
      timeoutId = null;
    }, delay);
  };
}

export function emitAdminTelemetry({
  message,
  notifyAdmin = false
}: {
  message: string;
  notifyAdmin?: boolean;
}) {
  if (userIdRef.current === ADMIN_USER_ID) {
    socket.emit('admin_telemetry', {
      message,
      notifyAdmin,
      timestamp: Date.now()
    });
  }
}

export function objectify(array: any[] = [], id: any = 'id') {
  const result: any = {};
  for (const elem of array || []) {
    result[elem[id]] = elem;
  }
  return result;
}

export function parseChannelPath(pathId: string | number) {
  return Number(pathId) - Number(CHAT_ID_BASE_NUMBER);
}

export function scrollElementToCenter(element: any, adjustment = -50): void {
  if (!element) return;
  // A deliberate scroll: the post-navigation top pin must not undo it.
  releaseScrollAnchorTopPin();
  let offsetTop = 0;
  const body: { scrollTop: number; clientHeight: number } = document
    ? ((document.scrollingElement || document.documentElement) as {
        scrollTop: number;
        clientHeight: number;
      })
    : { scrollTop: 0, clientHeight: 0 };
  addAllOffsetTop(element);
  body.scrollTop =
    offsetTop + adjustment - (body.clientHeight - element.clientHeight) / 2;

  const appElement = document.getElementById('App') as HTMLElement;
  if (appElement) {
    appElement.scrollTop =
      offsetTop +
      adjustment -
      (appElement.clientHeight - element.clientHeight) / 2;
  }

  function addAllOffsetTop(element: HTMLElement): void {
    offsetTop += element.offsetTop;
    if (element.offsetParent) {
      addAllOffsetTop(element.offsetParent as HTMLElement);
    }
  }
}

export function scrollElementTo({
  element,
  amount
}: {
  element: HTMLElement | null;
  amount: number;
}): void {
  if (!element) return;
  // A deliberate scroll: the post-navigation top pin must not undo it.
  releaseScrollAnchorTopPin();
  let offsetTop = 0;
  const body: { scrollTop: number; clientHeight: number } = document
    ? ((document.scrollingElement || document.documentElement) as {
        scrollTop: number;
        clientHeight: number;
      })
    : { scrollTop: 0, clientHeight: 0 };
  addAllOffsetTop(element);
  body.scrollTop = offsetTop + amount - 350;
  const appElement = document.getElementById('App') as HTMLElement;
  if (appElement) {
    appElement.scrollTop = offsetTop + amount - 350;
  }
  function addAllOffsetTop(element: HTMLElement): void {
    offsetTop += element.offsetTop;
    if (element.offsetParent) {
      addAllOffsetTop(element.offsetParent as HTMLElement);
    }
  }
}

export function textIsOverflown(element: HTMLElement) {
  return (
    element.scrollHeight > element.clientHeight ||
    element.scrollWidth > element.clientWidth
  );
}

export async function attemptUpload({
  signal,
  fileName,
  selectedFile,
  onUploadProgress,
  path,
  context = 'feed',
  isProfilePic,
  isAIChat = false,
  onSignedUploadMeta,
  onUploadCompletedMeta,
  auth
}: {
  signal?: AbortSignal;
  fileName: string;
  selectedFile: File;
  onUploadProgress: (progressEvent: any) => void;
  path: string;
  context?: string;
  isProfilePic?: boolean;
  isAIChat?: boolean;
  onSignedUploadMeta?: (meta: { profileUploadToken?: string }) => void;
  onUploadCompletedMeta?: (meta: UploadCompletionMeta) => void;
  auth: () => any;
}): Promise<string | void> {
  const MAX_RETRIES = 3;
  const RETRY_DELAY = 2000;
  const FALLBACK_CHUNK_SIZE = 5 * 1024 * 1024;

  const sleep = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));
  const { default: axios } = await import('axios');

  function throwIfClientRefreshRequired(error: any) {
    if (!isUploadClientRefreshRequired(error)) {
      return;
    }
    window.dispatchEvent(
      new CustomEvent(TWINKLE_CLIENT_REFRESH_REQUIRED_EVENT)
    );
    throw error;
  }

  emitAdminTelemetry({
    message: `Attempting to upload file ${fileName}`
  });
  // Phones write where a video was filmed into the file. For a post, comment
  // or embedded video the tags are blanked as the parts go out; the file keeps
  // its exact size. Chat and every other upload goes out as it is.
  const locationPlan = ['feed', 'embed'].includes(context)
    ? await planVideoLocationRemoval(selectedFile, fileName)
    : null;
  if (locationPlan) reportVideoLocationOutcome(locationPlan);
  const { uploadId, urls, key, uploadToken, partByteLengths } =
    await initiateUpload();
  emitAdminTelemetry({
    message: `Fetched signed S3 URLs for ${fileName}`
  });
  try {
    const parts = [];
    let start = 0;

    for (let partNumber = 0; partNumber < urls.length; partNumber++) {
      const expectedPartBytes =
        partByteLengths?.[partNumber] ?? FALLBACK_CHUNK_SIZE;
      const end = Math.min(start + expectedPartBytes, selectedFile.size);
      const chunk = sliceWithPatches(
        selectedFile,
        start,
        end,
        locationPlan?.patches || []
      );
      emitAdminTelemetry({
        message: `Uploading part ${partNumber + 1} of ${
          urls.length
        } for ${fileName}`
      });
      const part = await uploadPart(urls[partNumber], chunk, partNumber, start);
      emitAdminTelemetry({
        message: `Part ${partNumber + 1} of ${
          urls.length
        } for ${fileName} successfully uploaded`
      });
      parts.push(part);
      start = end;
    }

    signal?.throwIfAborted();
    await completeUpload(uploadId, key, parts, uploadToken);
    onUploadCompletedMeta?.({ uploadId, uploadToken });
    const result = key.split('.com')?.[1] || `/${key}`;
    emitAdminTelemetry({
      message: `Upload completed for ${fileName}. Returning key: ${result}`
    });
    return result;
  } catch (error) {
    await abortUpload(uploadId, key, uploadToken).catch(() => {});
    throw error;
  }

  async function initiateUpload(attempt = 1): Promise<{
    uploadId: string;
    urls: string[];
    key: string;
    uploadToken: string;
    partByteLengths?: number[];
  }> {
    try {
      emitAdminTelemetry({
        message: `Getting signed S3 URL for ${fileName}`
      });
      const queryParams = new URLSearchParams();
      queryParams.append('fileSize', selectedFile.size.toString());
      // URLSearchParams already percent-encodes values; double-encoding caused
      // /content/sign-s3 and /content/file to disagree on keys containing '+',
      // spaces, or other reserved characters.
      queryParams.append('fileName', fileName);
      queryParams.append('path', path);
      queryParams.append('context', context);
      if (typeof isProfilePic === 'boolean') {
        queryParams.append('isProfilePic', String(isProfilePic));
      }
      if (isAIChat) {
        queryParams.append('isAIChat', 'true');
      }
      const { data } = await axios.get(
        `${URL}/content/sign-s3?${queryParams.toString()}`,
        auth()
      );
      if (onSignedUploadMeta) {
        onSignedUploadMeta({
          profileUploadToken: data?.profileUploadToken
        });
      }
      emitAdminTelemetry({
        message: `Got signed S3 URL for ${fileName}`
      });
      return data;
    } catch (error: any) {
      signal?.throwIfAborted();
      throwIfClientRefreshRequired(error);
      const status = Number(error?.response?.status || 0);
      if (status === 400) {
        throw new Error(
          error?.response?.data?.error || 'ai_file_not_supported'
        );
      }
      if (attempt < MAX_RETRIES && shouldRetryUploadRequest(error)) {
        emitAdminTelemetry({
          message: `Retrying initiation, attempt ${attempt + 1}`
        });
        await sleep(getUploadRetryDelayMs(error, RETRY_DELAY));
        return initiateUpload(attempt + 1);
      }
      throw error;
    }
  }

  async function uploadPart(
    url: string,
    chunk: Blob,
    partNumber: number,
    uploadedBeforePart: number,
    attempt = 1
  ): Promise<{ ETag: string; PartNumber: number }> {
    try {
      emitAdminTelemetry({
        message: `Making PUT request for part ${partNumber + 1} of ${
          urls.length
        } for ${fileName}`
      });
      const response = await axios.put(url, chunk, {
        signal,
        timeout: 30000 * attempt,
        headers: {
          'Content-Type': selectedFile.type,
          ...(context === 'interactive' || context === 'mission'
            ? {
                'Content-Disposition': `attachment; filename="${fileName}"`
              }
            : {})
        },
        onUploadProgress: (progressEvent) => {
          const totalProgress =
            (uploadedBeforePart + progressEvent.loaded) / selectedFile.size;
          onUploadProgress({
            loaded: totalProgress * selectedFile.size,
            total: selectedFile.size
          });
        }
      });
      emitAdminTelemetry({
        message: `PUT request for part ${partNumber + 1} of ${
          urls.length
        } for ${fileName} completed`
      });

      const etag = response.headers?.etag || response.headers?.ETag;
      if (!etag) {
        throw new Error(
          `Missing ETag in response for part ${partNumber + 1}. Status: ${
            response.status
          }`
        );
      }

      return {
        ETag: etag.replace(/['"]/g, ''),
        PartNumber: partNumber + 1
      };
    } catch (error) {
      signal?.throwIfAborted();
      throwIfClientRefreshRequired(error);
      if (attempt < MAX_RETRIES && shouldRetryUploadRequest(error)) {
        emitAdminTelemetry({
          message: `Retrying part ${partNumber + 1}, attempt ${attempt + 1}`
        });
        await sleep(getUploadRetryDelayMs(error, RETRY_DELAY));
        return uploadPart(
          url,
          chunk,
          partNumber,
          uploadedBeforePart,
          attempt + 1
        );
      }
      throw error;
    }
  }

  async function completeUpload(
    uploadId: string,
    key: string,
    parts: any[],
    uploadToken: string,
    attempt = 1
  ) {
    try {
      emitAdminTelemetry({
        message: `Completing upload for ${fileName}`
      });
      await axios.post(
        `${URL}/content/complete-upload`,
        { uploadId, key, parts, uploadToken },
        auth()
      );
      emitAdminTelemetry({
        message: `Completed upload for ${fileName}`
      });
    } catch (error) {
      throwIfClientRefreshRequired(error);
      if (attempt < MAX_RETRIES && shouldRetryUploadRequest(error)) {
        emitAdminTelemetry({
          message: `Retrying completion, attempt ${attempt + 1}`
        });
        await sleep(getUploadRetryDelayMs(error, RETRY_DELAY));
        return completeUpload(uploadId, key, parts, uploadToken, attempt + 1);
      }
      throw error;
    }
  }

  async function abortUpload(
    uploadId: string,
    key: string,
    uploadToken: string
  ) {
    try {
      await axios.post(
        `${URL}/content/abort-upload`,
        { uploadId, key, uploadToken },
        auth()
      );
    } catch (error) {
      throwIfClientRefreshRequired(error);
      throw error;
    }
  }
}

export function forceIOSLayoutRecalc() {
  if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    requestAnimationFrame(() => {
      document.body.offsetHeight;

      const bodyStyle = document.body.style;
      const originalTransform = bodyStyle.transform;
      bodyStyle.transform = 'translateZ(0)';

      requestAnimationFrame(() => {
        bodyStyle.transform = originalTransform;
      });
    });
  }
}

export function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
