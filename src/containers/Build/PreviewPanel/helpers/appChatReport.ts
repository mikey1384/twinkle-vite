// Twinkle.chat.reportMessage / Twinkle.minecraft.reportChat /
// Twinkle.sharedDb.reportEntry: what an app may hand the website's report
// window. The app names a message or a saved entry; the server looks it up and
// keeps its own copy.
// 4 MB of picture as base64, plus the data URL's own prefix
const SCREENSHOT_MAX_CHARS = Math.ceil((4 * 1024 * 1024) / 3) * 4 + 23;

export type AppChatReportTarget =
  | { source: 'app'; roomKey: string; messageId: number }
  | { source: 'minecraft'; seq: number; at: string }
  | {
      source: 'entry';
      entryId: number;
      kind: Exclude<AppReportNoun, 'player' | 'app'>;
      titleField?: string;
      textField?: string;
      imageField?: string;
      path?: string;
    };

// The window's own words for what is reported; an app can't add others.
const ENTRY_KINDS = ['post', 'comment', 'picture'] as const;
// 'player' and 'app' are only in Twinkle's own report list
export type AppReportNoun = 'message' | (typeof ENTRY_KINDS)[number] | 'player' | 'app';

export interface AppChatReportRequest {
  noun: AppReportNoun;
  username: string;
  text: string;
  // a picture the reported player posted, from Twinkle's own list
  image?: string;
  // the app's picture of the game, shown to the member before sending
  screenshot?: string;
  send: (report: {
    reason: string;
    note?: string;
    includeScreenshot: boolean;
  }) => Promise<any>;
}

/** What to send about one message or entry, or about whoever wrote it. */
export interface AppItemReport {
  target: AppChatReportTarget;
  reason: string;
  note?: string;
  screenshot?: string;
  about?: 'person';
  alsoEntryIds?: number[];
}

// Entries have their own bridge message ('shared-db:report-entry'), so a tab
// from before it existed answers "reload this page" like for any new call.
export function parseAppChatReportTarget(
  payload: any,
  isEntry = false
): AppChatReportTarget {
  if (isEntry) {
    const entryId = Number(payload?.entryId);
    if (!Number.isSafeInteger(entryId) || entryId <= 0) {
      throw new Error('Choose a post to report');
    }
    return {
      source: 'entry',
      entryId,
      kind: ENTRY_KINDS.find((kind) => kind === payload?.kind) || 'post',
      titleField: shortText(payload?.titleField),
      textField: shortText(payload?.textField),
      imageField: shortText(payload?.imageField),
      path: shortText(payload?.path)
    };
  }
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

function shortText(value: unknown) {
  return typeof value === 'string' && value ? value.slice(0, 100) : undefined;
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
