// Author Thanks ♥ and one-line appreciation replies on recommendation notes
// (API 2.7.68). Every field is server-owned: the client shows a pending
// state while a write is in flight and renders only the canonical
// { response } the API returns (never an optimistic thank or reply).
//
// These fields ride on Rewards rows (source 'recommendation'), Collect
// receipts (collectedItems[] and allRecommendationNotes[]), content and
// comment recommendations[] and Home's gemPick.

export interface RecommendationResponse {
  recommendationId: number;
  authorThanked: boolean;
  authorThankedAt: number | null;
  authorReply: string | null;
  authorRepliedAt: number | null;
  authorReplyEditedAt?: number;
}

export const RECOMMENDATION_REPLY_MAX = 300;
// The character counter appears past this many code points.
export const RECOMMENDATION_REPLY_COUNTER_FROM = 240;

function numberOrNull(value: unknown) {
  const n = Number(value);
  return value !== null && value !== undefined && Number.isFinite(n) && n > 0
    ? n
    : null;
}

function textOrNull(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? text : null;
}

export function normalizeRecommendationResponse(
  raw: any
): RecommendationResponse | null {
  const recommendationId = Number(raw?.recommendationId);
  if (!raw || !(recommendationId > 0)) return null;
  return {
    recommendationId,
    authorThanked: Boolean(raw.authorThanked),
    authorThankedAt: numberOrNull(raw.authorThankedAt),
    authorReply: textOrNull(raw.authorReply),
    authorRepliedAt: numberOrNull(raw.authorRepliedAt),
    ...(raw.authorReply && numberOrNull(raw.authorReplyEditedAt)
      ? { authorReplyEditedAt: Number(raw.authorReplyEditedAt) } : {})
  };
}

// The response state a cached row carries (a row without a live numeric
// recommendationId has none).
export function readRecommendationResponse(
  row: any
): RecommendationResponse | null {
  return normalizeRecommendationResponse(row);
}

const RESPONSE_KEYS = [
  'authorThanked',
  'authorThankedAt',
  'authorReply',
  'authorRepliedAt',
  'authorReplyEditedAt'
] as const;

// Merge the canonical response into one row when its recommendationId
// matches; every other field (ids, feed cursors like `vault:1`, timestamps)
// is kept exactly. Returns the same object when nothing changes.
export function applyRecommendationResponse<T>(
  row: T,
  response: RecommendationResponse | null
): T {
  if (!row || !response) return row;
  const current = row as any;
  if (Number(current.recommendationId) !== response.recommendationId) {
    return row;
  }
  if (RESPONSE_KEYS.every((key) => current[key] === response[key])) {
    return row;
  }
  const next: any = { ...current };
  for (const key of RESPONSE_KEYS) {
    if (response[key] === undefined) delete next[key];
    else next[key] = response[key];
  }
  return next as T;
}

function mapIfChanged<T>(list: T[], fn: (item: T) => T): T[] {
  let changed = false;
  const next = list.map((item) => {
    const mapped = fn(item);
    if (mapped !== item) changed = true;
    return mapped;
  });
  return changed ? next : list;
}

export function mergeResponseIntoRewards<T>(
  rewards: T[] | null | undefined,
  response: RecommendationResponse | null
): T[] | null | undefined {
  if (!Array.isArray(rewards) || !response) return rewards;
  return mapIfChanged(rewards, (reward) =>
    applyRecommendationResponse(reward, response)
  );
}

// Collect receipt: the primary note on each collected item and every entry
// in its allRecommendationNotes[].
export function mergeResponseIntoReceipt<
  R extends { collectedItems?: any[] } | null
>(receipt: R, response: RecommendationResponse | null): R {
  if (!receipt || !response || !Array.isArray(receipt.collectedItems)) {
    return receipt;
  }
  const collectedItems = mapIfChanged(receipt.collectedItems, (item: any) => {
    let next = applyRecommendationResponse(item, response);
    if (Array.isArray(item?.allRecommendationNotes)) {
      const notes = mapIfChanged(item.allRecommendationNotes, (note: any) =>
        applyRecommendationResponse(note, response)
      );
      if (notes !== item.allRecommendationNotes) {
        next = { ...next, allRecommendationNotes: notes };
      }
    }
    return next;
  });
  return collectedItems === receipt.collectedItems
    ? receipt
    : ({ ...receipt, collectedItems } as R);
}

// The author sees Thanks ♥ / Reply only on a peer's live public note: a
// numeric recommendationId, nonempty public text, and not their own pick.
// Current eligibility also counts: a note the API already refused (403, e.g.
// a historical reward on a build that changed hands) or a build this viewer
// no longer owns (a known current owner, or an ownership change seen this
// session) shows no controls.
export function canAuthorRespond({
  recommendationId,
  noteText,
  recommenderId,
  viewerId,
  ineligible = false,
  knownOwnerId,
  ownershipChanged = false
}: {
  recommendationId: unknown;
  noteText: unknown;
  recommenderId?: unknown;
  viewerId?: unknown;
  // the API refused a write on this recommendation (403)
  ineligible?: boolean;
  // the target's current owner when it is known (a build summary)
  knownOwnerId?: unknown;
  // the target build changed hands since these rows were read
  ownershipChanged?: boolean;
}) {
  if (!(Number(recommendationId) > 0)) return false;
  if (!String(noteText || '').trim()) return false;
  if (
    Number(recommenderId) > 0 &&
    Number(viewerId) > 0 &&
    Number(recommenderId) === Number(viewerId)
  ) {
    return false;
  }
  if (ineligible) return false;
  if (Number(knownOwnerId) > 0) {
    return Number(knownOwnerId) === Number(viewerId);
  }
  return !ownershipChanged;
}

export function codePointCount(text: string) {
  return Array.from(String(text || '')).length;
}

// The reply field's input-time limit, in code points like the counter and
// the API (an HTML maxLength counts UTF-16 units and would stop at 150
// supplementary-plane emoji).
export function clampReplyDraft(text: string | null | undefined) {
  const value = String(text || '');
  // fast path: at most 300 UTF-16 units is at most 300 code points
  if (value.length <= RECOMMENDATION_REPLY_MAX) return value;
  const codePoints = Array.from(value);
  return codePoints.length > RECOMMENDATION_REPLY_MAX
    ? codePoints.slice(0, RECOMMENDATION_REPLY_MAX).join('')
    : value;
}

// Mirrors the server: whitespace collapses to one line, 300 code points,
// blank clears (null).
export function normalizeReplyDraft(text: string | null | undefined) {
  const collapsed = String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!collapsed) return null;
  return Array.from(collapsed).slice(0, RECOMMENDATION_REPLY_MAX).join('');
}

// What anyone may see under a public note: the author's reply, else a quiet
// thanked mark. Only authorReply / authorThanked are read, so a viewer's
// owner-only fields (privateReason) can never reach this line.
export function getPublicAuthorResponse(row: any): {
  reply: string | null;
  thanked: boolean;
} {
  return {
    reply: textOrNull(row?.authorReply),
    thanked: Boolean(row?.authorThanked)
  };
}

// News builds one sentence around the link. Older servers send a complete
// sentence in message, even when there is a target.
export function getRecommendationResponseNoticeText({
  responseKind,
  targetType,
  targetLabel,
  targetText,
  authorReply
}: {
  responseKind?: 'thank' | 'reply';
  targetType: string;
  targetLabel: string;
  targetText: string;
  authorReply?: string;
}) {
  const isExcerpt = [
    'comment',
    'dailyReflection',
    'picture',
    'sharedTopic'
  ].includes(targetType);
  const detail = targetLabel && noticeExcerpt(targetText, 64);
  const label = detail ? `${targetLabel} (${detail})` : targetLabel;
  if (responseKind === 'reply') {
    // Give the reply the only quote slot so two voices never run together.
    const quote = noticeExcerpt(authorReply || '', 100);
    return {
      action: 'replied',
      context: targetLabel
        ? 'to your recommendation on their'
        : 'to your recommendation',
      label: isExcerpt && quote ? targetLabel : label,
      quote
    };
  }
  return {
    action: 'thanked you',
    context: targetLabel ? 'for recommending their' : 'for your recommendation',
    label: isExcerpt ? targetLabel : label,
    quote: isExcerpt ? detail : ''
  };
}

function noticeExcerpt(value: string, limit: number) {
  const text = value.replace(/\s+/g, ' ').trim();
  const chars = Array.from(text);
  if (chars.length <= limit) return text;
  const prefix = chars.slice(0, limit).join('');
  const lastSpace = prefix.lastIndexOf(' ');
  const excerpt = lastSpace > limit * 0.7 ? prefix.slice(0, lastSpace) : prefix;
  return excerpt.trimEnd() + '…';
}

// ---------------------------------------------------------------------------
// Ordering Rewards reads against confirmed response writes.
//
// Every Rewards read (first page or "more") and every confirmed write takes a
// tick from one clock. A read that started before a write was confirmed can
// carry the pre-write row, so the confirmed response is laid over it by
// recommendationId; a read that started afterwards is canonical and wins.
let recommendationResponseClock = 0;

export function tickRecommendationResponseClock() {
  recommendationResponseClock += 1;
  return recommendationResponseClock;
}

export interface ConfirmedRecommendationResponse {
  response: RecommendationResponse;
  confirmedAt: number;
}

export type ConfirmedRecommendationResponses = Record<
  string,
  ConfirmedRecommendationResponse
>;

// Lay every write confirmed after `readClock` over the rows that read
// returned. A read without a clock (an older caller) is treated as stale.
export function overlayConfirmedResponses<T>(
  rows: T[] | null | undefined,
  confirmed: ConfirmedRecommendationResponses | null | undefined,
  readClock: number | null | undefined
): T[] | null | undefined {
  if (!Array.isArray(rows) || !confirmed) return rows;
  const clock = Number(readClock) || 0;
  return mapIfChanged(rows, (row: any) => {
    const entry = confirmed[String(Number(row?.recommendationId))];
    return entry && entry.confirmedAt > clock
      ? applyRecommendationResponse(row, entry.response)
      : row;
  });
}

// After a first-page read, only writes confirmed after it still matter.
export function pruneConfirmedResponses(
  confirmed: ConfirmedRecommendationResponses | null | undefined,
  readClock: number | null | undefined
) {
  if (!confirmed) return confirmed;
  const clock = Number(readClock) || 0;
  let changed = false;
  const next: ConfirmedRecommendationResponses = {};
  for (const [id, entry] of Object.entries(confirmed)) {
    if (entry.confirmedAt > clock) next[id] = entry;
    else changed = true;
  }
  return changed ? next : confirmed;
}

// ---------------------------------------------------------------------------
// Cached content, comment and Home copies.

function isPlainObject(value: unknown): value is Record<string, any> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

const MAX_CACHE_DEPTH = 8;

function mapObjectIfChanged(
  value: Record<string, any>,
  fn: (key: string, child: any) => any
) {
  let next: Record<string, any> | null = null;
  for (const key of Object.keys(value)) {
    const child = value[key];
    const mapped = fn(key, child);
    if (mapped !== child) {
      if (!next) next = { ...value };
      next[key] = mapped;
    }
  }
  return next || value;
}

// Merge a canonical response into every cached copy of that note: each
// `recommendations[]` row (posts, comments, replies, root and target objects)
// and Home's `gemPick`, matched by recommendationId. A clear (null reply)
// clears the copies too. Untouched branches keep their identity.
export function mergeResponseIntoCache<T>(
  value: T,
  response: RecommendationResponse | null,
  depth = 0
): T {
  if (!response || depth > MAX_CACHE_DEPTH) return value;
  if (Array.isArray(value)) {
    return mapIfChanged(value, (item) =>
      mergeResponseIntoCache(item, response, depth + 1)
    ) as unknown as T;
  }
  if (!isPlainObject(value)) return value;
  return mapObjectIfChanged(value, (key, child) => {
    if (key === 'recommendations' && Array.isArray(child)) {
      return mergeResponseIntoRewards(child, response);
    }
    if ((key === 'gemPick' || key === 'friendPick') && isPlainObject(child)) {
      return applyRecommendationResponse(child, response);
    }
    return child && typeof child === 'object'
      ? mergeResponseIntoCache(child, response, depth + 1)
      : child;
  }) as T;
}

const CLEARED_RESPONSE = {
  authorThanked: false,
  authorThankedAt: null,
  authorReply: null,
  authorRepliedAt: null
};

function clearResponseFields<T>(row: T): T {
  const current = row as any;
  if (!isPlainObject(current)) return row;
  if (
    !RESPONSE_KEYS.some((key) => key in current) ||
    RESPONSE_KEYS.every(
      (key) => !(key in current) || current[key] === (CLEARED_RESPONSE as any)[key]
    )
  ) {
    return row;
  }
  const { authorReplyEditedAt: _editedAt, ...rest } = current;
  return { ...rest, ...CLEARED_RESPONSE } as T;
}

function clearRows<T>(rows: T[]) {
  return mapIfChanged(rows, clearResponseFields);
}

function isBuildTarget(target: any, buildId: number) {
  return (
    isPlainObject(target) &&
    target.contentType === 'build' &&
    Number(target.contentId ?? target.id) === buildId
  );
}

// A build changed hands: the API hides the former owner's responses on it
// from everyone, so every cached copy on that build (its content state, a
// target build object, a Home feed's gemPick) drops them until re-read.
export function clearBuildResponsesInCache<T>(
  value: T,
  buildId: number,
  depth = 0
): T {
  if (!(buildId > 0) || depth > MAX_CACHE_DEPTH) return value;
  if (Array.isArray(value)) {
    return mapIfChanged(value, (item) =>
      clearBuildResponsesInCache(item, buildId, depth + 1)
    ) as unknown as T;
  }
  if (!isPlainObject(value)) return value;
  const onBuild = isBuildTarget(value, buildId);
  return mapObjectIfChanged(value, (key, child) => {
    if (onBuild && key === 'recommendations' && Array.isArray(child)) {
      return clearRows(child);
    }
    if (onBuild && (key === 'gemPick' || key === 'friendPick')) {
      return clearResponseFields(child);
    }
    return child && typeof child === 'object'
      ? clearBuildResponsesInCache(child, buildId, depth + 1)
      : child;
  }) as T;
}

// Rewards rows on a build that changed hands lose their response state too.
export function clearBuildResponsesInRewards<T>(
  rewards: T[] | null | undefined,
  buildId: number
): T[] | null | undefined {
  if (!Array.isArray(rewards) || !(buildId > 0)) return rewards;
  return mapIfChanged(rewards, (reward: any) =>
    reward?.source === 'recommendation' && isBuildTarget(reward, buildId)
      ? clearResponseFields(reward)
      : reward
  );
}

// ---------------------------------------------------------------------------
// News: where a recommendationResponse row links.
//
// Only the id and content type are guaranteed. A profile route
// needs the username and a mission route its mission type, so those are
// resolved from caches (or a read) before a link is drawn; until then the
// row shows plain text rather than "(Deleted)" or the missions index.
export function resolveRecommendationResponseTarget({
  targetObj,
  username,
  missionTypeIdHash
}: {
  targetObj: { id?: unknown; contentType?: unknown } | null | undefined;
  username?: string | null;
  missionTypeIdHash?: Record<string, unknown> | null;
}):
  | { status: 'none' }
  | { status: 'pending'; needs: 'username' | 'missionType' }
  | { status: 'ready'; content: Record<string, unknown> } {
  const id = Number(targetObj?.id);
  const contentType = String(targetObj?.contentType || '');
  if (!(id > 0) || !contentType) return { status: 'none' };
  if (contentType === 'user') {
    const name = String(username || '').trim();
    return name
      ? { status: 'ready', content: { id, username: name } }
      : { status: 'pending', needs: 'username' };
  }
  if (contentType === 'mission') {
    const missionType = missionTypeIdHash
      ? Object.keys(missionTypeIdHash).find(
          (key) => Number(missionTypeIdHash[key]) === id
        )
      : undefined;
    return missionType
      ? { status: 'ready', content: { id, missionType } }
      : { status: 'pending', needs: 'missionType' };
  }
  return { status: 'ready', content: { id } };
}
