export interface BatteryHoldInfo {
  until: number | null;
  durationDays: number | null;
  remainingSeconds?: number | null;
  reason: string | null;
}

export const DEFAULT_BATTERY_HOLD_REASON =
  'Battery sharing and trading are temporarily paused on your account.';

export const BATTERY_HOLD_REASSURANCE =
  'Your own daily AI Energy still works normally.';

// Wait briefly past server-anchored unlock before re-fetching canonical state
// so minor NTP/clock jitter never causes a premature refresh that still sees
// the hold as active.
export const BATTERY_HOLD_EXPIRY_REFRESH_BUFFER_MS = 1_500;

export function computeBatteryHoldClockOffsetMs({
  untilSec,
  serverRemainingSeconds,
  receivedAtMs
}: {
  untilSec: number | null;
  serverRemainingSeconds: number | null | undefined;
  receivedAtMs: number;
}): number {
  if (
    untilSec === null ||
    typeof serverRemainingSeconds !== 'number' ||
    !Number.isFinite(serverRemainingSeconds) ||
    serverRemainingSeconds < 0
  ) {
    return 0;
  }
  return untilSec * 1000 - (receivedAtMs + serverRemainingSeconds * 1000);
}

export function normalizeBatteryHold(raw: unknown): BatteryHoldInfo | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const rawUntil = obj.until;
  let until: number | null = null;
  if (rawUntil !== null && rawUntil !== undefined && rawUntil !== '') {
    const parsedUntil = Number(rawUntil);
    if (Number.isFinite(parsedUntil) && parsedUntil > 0) {
      until = Math.floor(parsedUntil);
    }
  }
  const rawDays = Number(obj.durationDays);
  const durationDays =
    Number.isSafeInteger(rawDays) && rawDays > 0 ? rawDays : null;
  const rawRemaining = Number(obj.remainingSeconds);
  const remainingSeconds =
    Number.isFinite(rawRemaining) && rawRemaining >= 0
      ? Math.floor(rawRemaining)
      : null;
  const rawReason = typeof obj.reason === 'string' ? obj.reason.trim() : '';
  const reason = rawReason || null;
  return {
    until,
    durationDays,
    ...(remainingSeconds !== null ? { remainingSeconds } : {}),
    reason
  };
}

export function isBatteryHoldActive(
  hold: BatteryHoldInfo | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!hold) return false;
  if (hold.until === null) return true;
  return nowMs < hold.until * 1000;
}

export function getBatteryHoldRemainingMs(
  hold: BatteryHoldInfo | null | undefined,
  nowMs = Date.now()
): number | null {
  if (!hold || hold.until === null) return null;
  return Math.max(0, hold.until * 1000 - nowMs);
}

export function formatBatteryHoldCountdown(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.ceil(remainingMs / 1000));
  if (totalSeconds <= 0) return '0s';
  if (totalSeconds < 60) return `${totalSeconds}s`;

  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

export function formatBatteryHoldUnlockDateTime(
  untilSec: number,
  timeZone?: string
): string {
  const date = new Date(untilSec * 1000);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {})
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    ...(timeZone ? { timeZone } : {})
  }).format(date);
  return `${datePart} · ${timePart}`;
}

export function getBatteryHoldTickDelayMs(
  remainingMs: number | null
): number | null {
  if (remainingMs === null || remainingMs <= 0) return null;
  if (remainingMs <= 60_000) {
    const remainder = remainingMs % 1000;
    return remainder > 0 ? remainder : 1000;
  }
  const untilFinalMinute = remainingMs - 60_000;
  const remainder = remainingMs % 60_000;
  const untilNextMinute = remainder > 0 ? remainder : 60_000;
  return Math.max(250, Math.min(untilFinalMinute, untilNextMinute));
}

export function extractBatteryHoldFromError(
  error: any
): BatteryHoldInfo | null {
  const responseData = error?.response?.data;
  if (responseData?.code === 'BATTERY_HELD' && responseData?.batteryHold) {
    return normalizeBatteryHold(responseData.batteryHold);
  }
  if (error?.code === 'BATTERY_HELD' && error?.batteryHold) {
    return normalizeBatteryHold(error.batteryHold);
  }
  return null;
}
