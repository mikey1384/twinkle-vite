import {
  describeProgress,
  loadConvertedVideo,
  type ConversionProgress,
  type ConvertedVideo
} from '~/helpers/convertedVideo';

const FIRST_WAIT_MS = 10_000;
const LONGEST_WAIT_MS = 30_000;
// Then the ordinary notice; coming back to the page asks again.
const GIVE_UP_MS = 30 * 60_000;
// The member who posted it is watching: soon at first, then less and less.
const UPLOADER_FIRST_WAIT_MS = 2000;
const UPLOADER_LONGEST_WAIT_MS = 15_000;
const NEXT_DAY_WAIT_MS = 5 * 60_000;
const ERROR_LONGEST_WAIT_MS = 5 * 60_000;
// By then the server has ended a stuck one.
const UPLOADER_GIVE_UP_MS = 5 * 60 * 60_000;
// Held by the daily limit, it has the next day to wait for as well.
const LIMITED_GIVE_UP_MS = 25 * 60 * 60_000;
// The server saves a conversion just after the post, without holding the post
// up. So "none" for a video sent moments ago is asked again after 3, 8, 20 and
// 45 seconds before it counts.
const RECHECK_GAPS_MS = [3000, 5000, 12_000, 25_000];
// Since its upload began.
const JUST_POSTED_MS = 60 * 60_000;
// So many missed answers in a row, and it shows. As a first answer it then
// counts as no copy.
const MISSES = 3;
// The server has no such route: there are no copies at all.
const NO_ROUTE: ConvertedVideo = { status: 'none' };

export interface Known {
  answer: ConvertedVideo;
  progress: ConversionProgress;
}
export interface Listener {
  // Its place is on the screen or close to it.
  isNear: boolean;
  hear: (known: Known) => void;
}
export interface Poll {
  known: Known | null;
  isForUploader: boolean;
  // It turned out that the member who posted it is looking.
  serveUploader: () => void;
  listeners: Set<Listener>;
  // Asks now if a question was waiting for somebody to see the answer.
  wake: () => void;
  stop: () => void;
}
// One for each address, however many players show it.
export const polls = new Map<string, Poll>();

// Asks about `src` for as long as it matters to anybody, at first when woken.
export function startPoll(src: string, isForUploader: boolean): Poll {
  const controller = new AbortController();
  const { signal } = controller;
  let firstAskedAt = 0;
  let startedAt = 0;
  let uploaderEndsAt = 0;
  let isLimited = false;
  let hadFreshStart = false;
  let hasAnswered = false;
  let wait = FIRST_WAIT_MS;
  let furthest = 0;
  let misses = 0;
  let rechecks = 0;
  let timer = 0;
  let isDue = true;
  const poll: Poll = {
    known: null,
    isForUploader,
    serveUploader,
    listeners: new Set(),
    wake,
    stop() {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    }
  };
  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  return poll;

  // Nobody is told anything off the screen, in a hidden tab or without a
  // connection, so it waits for that to change.
  function wake() {
    if (!isDue || document.hidden) return;
    if (![...poll.listeners].some(({ isNear }) => isNear)) return;
    if (!navigator.onLine && (poll.known || poll.isForUploader)) {
      if (poll.known) tell(poll.known.answer, true);
      return;
    }
    isDue = false;
    ask();
  }

  function serveUploader() {
    if (poll.isForUploader) return;
    poll.isForUploader = true;
    // Others had stopped here.
    if (!isLimited) return;
    if (!polls.has(src)) polls.set(src, poll);
    askAfter(NEXT_DAY_WAIT_MS);
  }

  async function ask() {
    if (!firstAskedAt) {
      firstAskedAt = startedAt = Date.now();
      uploaderEndsAt = startedAt + UPLOADER_GIVE_UP_MS;
    }
    const next = await loadConvertedVideo(src, signal).catch((error) =>
      error?.message === 'http_404' && !hasAnswered ? NO_ROUTE : null
    );
    if (signal.aborted) return;
    misses = next ? 0 : misses + 1;
    if (next) hasAnswered = true;
    if (next?.status === 'converting') noteLimit(next.step === 'daily_limit');
    const elapsed = Date.now() - startedAt;
    if (!hasAnswered && misses < MISSES) {
      // The server is in trouble, which says nothing about the copy yet.
      // Others see meanwhile why the player does nothing.
      if (!poll.isForUploader) tell({ status: 'none' });
      return askAfter(nextWait(undefined, elapsed));
    }
    // One missed answer while waiting changes nothing on screen. A first
    // answer that never comes means no copy.
    const answer = next || poll.known?.answer || { status: 'none' as const };
    if (
      answer.status === 'none' &&
      next !== NO_ROUTE &&
      rechecks < RECHECK_GAPS_MS.length &&
      isJustPosted(src)
    ) {
      // Its author keeps the box that says it is checking; for others the
      // player that does nothing is replaced meanwhile.
      if (!poll.isForUploader) tell(answer);
      rechecks += 1;
      return askAfter(RECHECK_GAPS_MS[rechecks - 1]);
    }
    if (isLimited && !poll.isForUploader) {
      // Not today, so others are not kept waiting. Whoever asks later starts
      // another.
      tell(answer);
      polls.delete(src);
      return;
    }
    const isOver = poll.isForUploader
      ? Date.now() > uploaderEndsAt
      : elapsed > GIVE_UP_MS;
    if (isOver && answer.status === 'converting') {
      if (poll.isForUploader) return tell(answer, true);
      return end({ status: 'none' });
    }
    if (answer.status !== 'converting') return end(answer);
    tell(answer, misses >= MISSES);
    askAfter(nextWait(answer.step, elapsed));
  }

  // Reaching the limit again gives no more time than the first time did.
  function noteLimit(isNowLimited: boolean) {
    if (isNowLimited) {
      uploaderEndsAt = firstAskedAt + LIMITED_GIVE_UP_MS;
    } else if (isLimited && !hadFreshStart) {
      hadFreshStart = true;
      startedAt = Date.now();
      uploaderEndsAt = startedAt + UPLOADER_GIVE_UP_MS;
    }
    isLimited = isNowLimited;
  }

  function end(answer: ConvertedVideo) {
    tell(answer);
    // Whoever asks later starts another.
    if (answer.status === 'none') polls.delete(src);
  }

  function tell(answer: ConvertedVideo, isStale = false) {
    const progress = { ...describeProgress(answer), isStale };
    if (progress.position) {
      // A step done over again does not take the bar back.
      furthest = Math.max(furthest, progress.position);
      progress.position = furthest;
    }
    const known = { answer, progress };
    poll.known = known;
    poll.listeners.forEach(({ hear }) => hear(known));
  }

  function askAfter(ms: number) {
    timer = window.setTimeout(() => {
      isDue = true;
      wake();
    }, ms);
  }

  function nextWait(step: string | undefined, elapsed: number) {
    if (step === 'daily_limit') return NEXT_DAY_WAIT_MS;
    let next = wait;
    if (poll.isForUploader || !hasAnswered) {
      next = Math.min(
        UPLOADER_LONGEST_WAIT_MS,
        Math.max(UPLOADER_FIRST_WAIT_MS, elapsed / 10)
      );
    } else {
      wait = Math.min(LONGEST_WAIT_MS, wait * 1.5);
    }
    return Math.min(ERROR_LONGEST_WAIT_MS, next * 2 ** misses);
  }
}

// Every attachment is kept in a folder named with a time-based id (UUID v1)
// that the uploader's device makes when the upload begins.
export function isJustPosted(src: string, now = Date.now()) {
  const id =
    /\/([0-9a-f]{8})-([0-9a-f]{4})-1([0-9a-f]{3})-[0-9a-f]{4}-[0-9a-f]{12}\//i.exec(
      src
    );
  if (!id) return false;
  // In steps of 100 nanoseconds since 1582.
  const madeAt = parseInt(id[3] + id[2] + id[1], 16) / 10_000 - 12219292800000;
  return Math.abs(now - madeAt) < JUST_POSTED_MS;
}
