// Twinkle.xp (Build SDK 1.110.0): the signed-in viewer's own XP inside an
// app. The server decides everything (twinkle-api helpers/build/xpSdk.ts):
// who the viewer is, the totals, and how finely a sprint window may be cut.
// The host only passes the app's plain inputs on and always answers with
// the documented shape, so the app's promise never throws.

export interface XpSdkFailure {
  ok: false;
  reason:
    | 'sign_in_required'
    | 'invalid_since'
    | 'invalid_until'
    | 'invalid_window'
    | 'throttled'
    | 'unavailable';
  retryAfterSeconds?: number;
}

const SERVER_REASONS = new Set([
  'sign_in_required',
  'invalid_since',
  'invalid_until',
  'invalid_window',
  'throttled',
  'unavailable'
]);

// days: a number (the server clamps it to 1-30), or nothing.
export function xpSdkDaysInput(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && /^\s*\d{1,4}\s*$/.test(value)) {
    return Number(value);
  }
  return undefined;
}

// since/until: Unix seconds or milliseconds, an ISO date, or a Date (the SDK
// sends a Date as milliseconds). Anything else is dropped, and the server
// answers invalid_since for a missing since.
export function xpSdkTimeInput(value: unknown): number | string | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const text = value.trim();
    if (text && text.length <= 64) return text;
  }
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return value.getTime();
  }
  return undefined;
}

// A request that failed: the server's own { ok: false, reason } when it sent
// one (throttled with retryAfterSeconds, unavailable), else unavailable.
export function xpSdkResultFromError(error: any): XpSdkFailure {
  const data = error?.response?.data;
  const reason = typeof data?.reason === 'string' ? data.reason : '';
  if (data?.ok === false && SERVER_REASONS.has(reason)) {
    const retryAfterSeconds = Number(
      data?.retryAfterSeconds ?? data?.details?.retryAfterSeconds
    );
    return {
      ok: false,
      reason: reason as XpSdkFailure['reason'],
      ...(reason === 'throttled' &&
      Number.isFinite(retryAfterSeconds) &&
      retryAfterSeconds > 0
        ? { retryAfterSeconds: Math.ceil(retryAfterSeconds) }
        : {})
    };
  }
  return { ok: false, reason: 'unavailable' };
}

// A server answer, passed on only when it has the documented shape.
export function xpSdkResultFromData(data: any) {
  if (data && typeof data === 'object' && typeof data.ok === 'boolean') {
    if (data.ok) return data;
    if (SERVER_REASONS.has(String(data.reason))) {
      return { ok: false, reason: data.reason } as XpSdkFailure;
    }
  }
  return { ok: false, reason: 'unavailable' } as XpSdkFailure;
}

export type XpSdkBridgeRequest =
  | { type: 'xp:get-mine'; payload: any }
  | { type: 'xp:get-sprint-progress'; payload: any };

// The host bridge's answer to one Twinkle.xp call. A guest is answered here
// without a request; anyone signed in asks the server, which still decides
// (an app-only account, a preview capture or an agent gets
// sign_in_required there).
export async function runXpSdkBridgeRequest({
  type,
  payload,
  buildId,
  signedIn,
  getMine,
  getSprintProgress
}: XpSdkBridgeRequest & {
  buildId: number;
  signedIn: boolean;
  getMine: (input: { buildId: number; days?: number }) => Promise<any>;
  getSprintProgress: (input: {
    buildId: number;
    since?: number | string;
    until?: number | string;
  }) => Promise<any>;
}) {
  if (!signedIn) return { ok: false, reason: 'sign_in_required' } as XpSdkFailure;
  try {
    if (type === 'xp:get-mine') {
      return await getMine({ buildId, days: xpSdkDaysInput(payload?.days) });
    }
    return await getSprintProgress({
      buildId,
      since: xpSdkTimeInput(payload?.since),
      until: xpSdkTimeInput(payload?.until)
    });
  } catch (error) {
    return xpSdkResultFromError(error);
  }
}
