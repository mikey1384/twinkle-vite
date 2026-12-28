export const INACTIVITY_LIMIT = 10;
export const MIN_RESPONSE_LENGTH = 50;
export const MAX_RESPONSE_LENGTH = 12_000;
export const PROGRESS_TICK_MS = 80;
export const PROGRESS_MILESTONE_HOLD = 0.8;
export const DAILY_QUESTION_STAGE_REASSURANCE_DELAY_MS = 12_000;
export const DAILY_QUESTION_STATUS_INITIAL_SYNC_DELAY_MS = 3_000;
export const DAILY_QUESTION_STATUS_POLL_INTERVAL_MS = 6_000;
export const DAILY_QUESTION_READY_SETTLE_GRACE_MS = 2_500;
export const DAILY_QUESTION_READY_MIN_WAIT_BEFORE_RECOVERY_MS = 5_000;
export const DAILY_QUESTION_ZERO_PROGRESS_ACTION_DELAY_MS = 20_000;
export const DAILY_QUESTION_SLOW_LOAD_ACTION_DELAY_MS = 45_000;
export const GRADING_DURATION_MULTIPLIER = 1.25;
export const MIN_GRADING_DURATION_MS = 12000;
export const STREAK_REPAIR_COST = 100000;
export const DAILY_QUESTION_PENDING_SUBMISSION_STORAGE_KEY =
  'dailyQuestionPending';
export const DAILY_QUESTION_RECOVERY_POLL_MS = 2000;
export const DAILY_QUESTION_RECOVERY_MAX_ATTEMPTS = 30;
export const DAILY_QUESTION_RECOVERY_NOT_FOUND_RETRY_LIMIT = 3;
// The server couldn't polish the answer, so nothing was saved; the draft
// stays and sending it again shortly is the fix.
export const DAILY_QUESTION_GRADING_UNAVAILABLE_CODE =
  'daily_question_grading_unavailable';
export const DAILY_QUESTION_GRADING_UNAVAILABLE_NOTICE =
  'Grading is temporarily unavailable. Your draft is still here. Try again in a minute.';
export const DAILY_QUESTION_POLISH_UNAVAILABLE_CODE =
  'daily_question_polish_unavailable';
export const DAILY_QUESTION_POLISH_UNAVAILABLE_NOTICE =
  "We couldn't finish polishing your answer, so nothing was saved yet. Your words are still here. Please try again in a minute.";
// A new day begins at 9:00 in the morning, Korea time
export const DAILY_QUESTION_EXPIRED_CODE = 'daily_question_expired';
export const DAILY_QUESTION_EXPIRED_MESSAGE =
  'A new day started while you were writing, so this answer could not be sent. Your words are still here. Copy them if you want to keep them.';
// saved on this device for a page that is over; perhaps it was sent, perhaps not
export const DAILY_QUESTION_EARLIER_WORDS_MESSAGE =
  'These are your words from an earlier page. Copy them if you want to keep them.';
export const DAILY_QUESTION_BLOCKED_CODE =
  'daily_question_blocked_until_tomorrow';
export const DAILY_QUESTION_BLOCKED_MESSAGE =
  'This page opens again tomorrow, so your answer was not sent. Your words are still here. Copy them if you want to keep them. Your Free Page is still open.';
export const FREE_PAGE_EXPIRED_MESSAGE =
  "A new day started while you were writing. Your words will move to today's page.";
export const DAILY_QUESTION_STILL_READING_MESSAGE =
  'This is taking longer than usual. Your words are safe here. Check again in a minute.';
export const DAILY_QUESTION_DRAFT_RESTORED_NOTICE =
  "We couldn't confirm your previous submission. Your draft is restored. Start again to resubmit.";
export const DAILY_QUESTION_DRAFT_KEPT_NOTICE =
  'Your words are still here.';
export const DAILY_QUESTION_DRAFT_SAVED_NOTICE =
  "We couldn't restore your submission right now. Your draft is saved. Start again when you're ready to resubmit.";
