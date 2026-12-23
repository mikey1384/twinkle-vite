// Twinkle.chat.reportMessage / Twinkle.minecraft.reportChat: what an app may
// hand the website's report window. The app names a message; the server looks
// it up and keeps its own copy.
// 4 MB of picture as base64, plus the data URL's own prefix
const SCREENSHOT_MAX_CHARS = Math.ceil((4 * 1024 * 1024) / 3) * 4 + 23;

export type AppChatReportTarget =
  | { source: 'app'; roomKey: string; messageId: number }
  | { source: 'minecraft'; seq: number; at: string };

export interface AppChatReportRequest {
  username: string;
  text: string;
  // the app's picture of the game, shown to the member before sending
  screenshot?: string;
  send: (report: {
    reason: string;
    note?: string;
    includeScreenshot: boolean;
  }) => Promise<any>;
}

export function parseAppChatReportTarget(payload: any): AppChatReportTarget {
  if (payload?.source === 'minecraft') {
    const seq = Number(payload.seq);
    const at = String(payload.at || '').trim();
    if (Number.isSafeInteger(seq) && seq > 0 && Number.isFinite(Date.parse(at))) {
      return { source: 'minecraft', seq, at };
    }
  } else {
    const messageId = Number(payload?.messageId);
    const roomKey = String(payload?.roomKey || '').trim();
    if (Number.isSafeInteger(messageId) && messageId > 0 && roomKey) {
      return { source: 'app', roomKey, messageId };
    }
  }
  throw new Error('Choose a message to report');
}

// Anything that is not a picture of a sensible size is left out; the report
// still works without it.
export function checkedAppReportScreenshot(value: unknown) {
  return typeof value === 'string' &&
    value.length <= SCREENSHOT_MAX_CHARS &&
    /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)
    ? value
    : undefined;
}
