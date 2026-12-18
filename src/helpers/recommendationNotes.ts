import {
  CIEL_TWINKLE_ID,
  ZERO_TWINKLE_ID
} from '~/constants/defaultValues';
import type { RecommendationNoteSkipReason } from '~/types';

// Recommendation notes (12-09): multi-line, up to 1,000 characters (API
// PICK_REASON_MAX_LENGTH), shown collapsed when long.
export const NOTE_MAX_LENGTH = 1000;
// the "chars / 1,000" counter appears past this many characters
export const NOTE_COUNTER_THRESHOLD = 750;
// saved notes longer than this, or with more than NOTE_COLLAPSE_LINES lines,
// show collapsed with Show more / Show less
export const NOTE_COLLAPSE_CHARS = 160;
export const NOTE_COLLAPSE_LINES = 2;

// Zero and Ciel; the literal ids are production's, for builds without env
const BOT_AUTHOR_FALLBACK_IDS = [7587, 18619];

export interface RecommendationNoteEligibility {
  isBotAuthor?: boolean;
  noteRewardEligible?: boolean;
  noteRewardSkipReason?: RecommendationNoteSkipReason | null;
}

export const codePointLength = (text: string) => Array.from(text).length;

export function clampNote(text: string, max = NOTE_MAX_LENGTH) {
  const points = Array.from(String(text || ''));
  return points.length > max ? points.slice(0, max).join('') : text;
}

export function shouldCollapseNote(text?: string | null) {
  const note = String(text || '').trim();
  if (!note) return false;
  return (
    codePointLength(note) > NOTE_COLLAPSE_CHARS ||
    note.split('\n').length > NOTE_COLLAPSE_LINES
  );
}

// The collapsed preview: at most NOTE_COLLAPSE_LINES lines and
// NOTE_COLLAPSE_CHARS characters, ending in "…". Short notes pass through.
export function truncateNote(text?: string | null) {
  const note = String(text || '').trim();
  if (!shouldCollapseNote(note)) return note;
  let preview = note.split('\n').slice(0, NOTE_COLLAPSE_LINES).join('\n');
  const points = Array.from(preview);
  if (points.length > NOTE_COLLAPSE_CHARS) {
    preview = points.slice(0, NOTE_COLLAPSE_CHARS).join('');
    const lastSpace = preview.lastIndexOf(' ');
    if (lastSpace > NOTE_COLLAPSE_CHARS * 0.6) {
      preview = preview.slice(0, lastSpace);
    }
  }
  return `${preview.replace(/[\s.,;:!?…-]+$/u, '')}…`;
}

export function isBotAuthorId(userId?: number | null) {
  const id = Number(userId || 0);
  if (!id) return false;
  return (
    id === ZERO_TWINKLE_ID ||
    id === CIEL_TWINKLE_ID ||
    BOT_AUTHOR_FALLBACK_IDS.includes(id)
  );
}

// A pick on Zero's or Ciel's post keeps its Home weight but its note earns
// 0 KP: the note bar must never promise +100 KP there.
export function isBotPostRecommendation({
  isBotAuthor,
  noteRewardSkipReason,
  uploaderId
}: RecommendationNoteEligibility & { uploaderId?: number | null }) {
  return (
    isBotAuthor === true ||
    noteRewardSkipReason === 'bot_author' ||
    isBotAuthorId(uploaderId)
  );
}

// Only the fields a response actually carries, so merging never erases one.
export function readRecommendationNoteEligibility(
  response: any
): RecommendationNoteEligibility {
  const result: RecommendationNoteEligibility = {};
  if (!response || typeof response !== 'object') return result;
  if (typeof response.isBotAuthor === 'boolean') {
    result.isBotAuthor = response.isBotAuthor;
  }
  if (typeof response.noteRewardEligible === 'boolean') {
    result.noteRewardEligible = response.noteRewardEligible;
  }
  if (
    response.noteRewardSkipReason === null ||
    typeof response.noteRewardSkipReason === 'string'
  ) {
    result.noteRewardSkipReason = response.noteRewardSkipReason;
  }
  return result;
}

// Private recommendation notes (API 2.7.65). Only the recommender's own
// row carries isNotePrivate (and privateReason when private); `reason` is
// always the public line everyone else sees.
export const PRIVATE_NOTE_DEFAULT_TAKEAWAY = 'I thought this was worth sharing!';

export interface OwnRecommendationNote {
  noteEditedAt?: number;
  privateNoteEditedAt?: number;
  reason: string | null;
  isNotePrivate: boolean;
  privateReason?: string;
  promotedCommentId?: number | null;
  promotedCommentDeleted?: boolean;
  noteAudience?: 'author_reply' | 'karma_justification' | null;
}

export type ComposerDestination = 'note' | 'reply' | 'private';

export const PROMOTABLE_RECOMMENDATION_TYPES = new Set([
  'comment',
  'subject',
  'video',
  'url',
  'build',
  'picture',
  'dailyReflection',
  'aiStory',
  'bounty',
  'arenaChallenge',
  'meetupQuestStep',
  'spotlightMoment',
  'pass',
  'xpChange',
  'sharedTopic'
]);

export const JEV_AUDIENCE_MIN_CHARS = 18;
export const JEV_AUDIENCE_MIN_WORDS = 3;

export function hasEnoughSignalForAudienceDetect(text: string): boolean {
  const trimmed = String(text || '').trim();
  if (trimmed.length < JEV_AUDIENCE_MIN_CHARS) return false;
  return trimmed.split(/\s+/).filter(Boolean).length >= JEV_AUDIENCE_MIN_WORDS;
}

export function isPromotedRecommendation(row: any): boolean {
  return Number(row?.promotedCommentId || 0) > 0 || row?.promotedCommentDeleted === true;
}

export interface OwnPrivateNoteState {
  // false when the row says nothing about privacy (another member's row, a
  // public broadcast, or an older API): treat it as unknown, never as public
  known: boolean;
  isPrivate: boolean;
  privateReason: string;
}

const UNKNOWN_PRIVATE_NOTE: OwnPrivateNoteState = {
  known: false,
  isPrivate: false,
  privateReason: ''
};

export function readOwnPrivateNote(
  row: any,
  viewerId?: number | null
): OwnPrivateNoteState {
  const viewer = Number(viewerId || 0);
  if (!row || viewer <= 0 || Number(row.userId) !== viewer) {
    return UNKNOWN_PRIVATE_NOTE;
  }
  if (typeof row.isNotePrivate !== 'boolean') return UNKNOWN_PRIVATE_NOTE;
  return {
    known: true,
    isPrivate: row.isNotePrivate,
    privateReason:
      row.isNotePrivate && typeof row.privateReason === 'string'
        ? row.privateReason
        : ''
  };
}

// GET /content/recommend/note-status → recommendationNote; undefined when
// the response has no such field (older API), null when there is no row.
export function readOwnRecommendationNote(
  data: any
): OwnRecommendationNote | null | undefined {
  if (!data || typeof data !== 'object' || !('recommendationNote' in data)) {
    return undefined;
  }
  const note = data.recommendationNote;
  if (!note || typeof note !== 'object') return null;
  const isNotePrivate = note.isNotePrivate === true;
  const promotedCommentId =
    Number(note.promotedCommentId || 0) > 0 ? Number(note.promotedCommentId) : null;
  const noteAudience =
    note.noteAudience === 'author_reply' || note.noteAudience === 'karma_justification'
      ? note.noteAudience
      : null;
  return {
    reason: typeof note.reason === 'string' ? note.reason : null,
    isNotePrivate,
    promotedCommentId,
    ...(note.promotedCommentDeleted === true ? { promotedCommentDeleted: true } : {}),
    ...(!isNotePrivate && noteAudience ? { noteAudience } : {}),
    ...(note.noteEditedAt ? { noteEditedAt: Number(note.noteEditedAt) } : {}),
    ...(isNotePrivate && note.privateNoteEditedAt ? { privateNoteEditedAt: Number(note.privateNoteEditedAt) } : {}),
    ...(isNotePrivate
      ? { privateReason: typeof note.privateReason === 'string' ? note.privateReason : '' }
      : {})
  };
}

// The viewer's row with the canonical note applied, or null when nothing
// changed. Other members' rows are returned untouched.
export function applyOwnRecommendationNote<T extends { userId?: number }>(
  recommendations: T[],
  viewerId: number | null | undefined,
  note: OwnRecommendationNote | null | undefined
): T[] | null {
  const viewer = Number(viewerId || 0);
  if (!note || viewer <= 0 || !Array.isArray(recommendations)) return null;
  let changed = false;
  const next = recommendations.map((row: any) => {
    if (Number(row?.userId) !== viewer) return row;
    const {
      privateReason: _old,
      noteEditedAt: _oldPublicEdit,
      privateNoteEditedAt: _oldPrivateEdit,
      promotedCommentId: _oldPromotedId,
      promotedCommentDeleted: _oldPromotedDeleted,
      noteAudience: _oldAudience,
      ...rest
    } = row;
    const patched = {
      ...rest,
      reason: note.reason,
      isNotePrivate: note.isNotePrivate,
      ...(note.promotedCommentId ? { promotedCommentId: note.promotedCommentId } : {}),
      ...(note.promotedCommentDeleted ? { promotedCommentDeleted: true } : {}),
      ...(!note.isNotePrivate && note.noteAudience ? { noteAudience: note.noteAudience } : {}),
      ...(note.noteEditedAt ? { noteEditedAt: note.noteEditedAt } : {}),
      ...(note.isNotePrivate && note.privateNoteEditedAt ? { privateNoteEditedAt: note.privateNoteEditedAt } : {}),
      ...(note.isNotePrivate ? { privateReason: note.privateReason ?? '' } : {})
    };
    if (
      row.reason !== patched.reason ||
      row.isNotePrivate !== patched.isNotePrivate ||
      row.noteEditedAt !== patched.noteEditedAt ||
      row.privateNoteEditedAt !== patched.privateNoteEditedAt ||
      row.privateReason !== patched.privateReason ||
      (row.promotedCommentId || undefined) !== patched.promotedCommentId ||
      Boolean(row.promotedCommentDeleted) !== Boolean(patched.promotedCommentDeleted) ||
      (row.noteAudience ?? undefined) !== patched.noteAudience
    ) {
      changed = true;
    }
    return patched;
  });
  return changed ? next : null;
}

// What the note editor sends (API 2.7.65 wire contract).
// - Public notes keep the long-standing POST `reason` payload.
// - Private text travels ONLY in `privateReason` and `reason` is omitted, so a
//   legacy worker (which reads `reason` as public) can never publish it.
// - Publishing a private note needs the exact saved private string the owner
//   last saw (line breaks included) as consent. An edited note is first saved
//   privately, then published with the server's canonical copy, so an older
//   private draft is never exposed along the way.
export type RecommendationNoteSave =
  | { kind: 'public'; reason: string }
  | { kind: 'private'; body: { isPrivateNote: true; privateReason: string } }
  | { kind: 'publish'; body: { isPrivateNote: false; reason: string } }
  | {
      kind: 'publishEdited';
      privateBody: { isPrivateNote: true; privateReason: string };
    };

export function buildRecommendationNoteSave({
  text,
  keepPrivate,
  wasPrivate,
  savedPrivateReason = ''
}: {
  text: string;
  keepPrivate: boolean;
  wasPrivate: boolean;
  savedPrivateReason?: string;
}): RecommendationNoteSave {
  if (keepPrivate) {
    return { kind: 'private', body: { isPrivateNote: true, privateReason: text } };
  }
  if (wasPrivate) {
    const saved = String(savedPrivateReason || '');
    if (saved.trim() && text === saved.trim()) {
      return { kind: 'publish', body: { isPrivateNote: false, reason: saved } };
    }
    return {
      kind: 'publishEdited',
      privateBody: { isPrivateNote: true, privateReason: text }
    };
  }
  return { kind: 'public', reason: text };
}

// The text the API stores for a note (constants/karmaPicks.ts
// normalizePickReason): line breaks unified, horizontal whitespace collapsed,
// surrounding whitespace trimmed and capped at NOTE_MAX_LENGTH code points.
// Used only to recognise the server's copy of what the owner submitted.
export function normalizeNoteText(value: unknown) {
  if (typeof value !== 'string') return '';
  const collapsed = value
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .trim();
  return Array.from(collapsed).slice(0, NOTE_MAX_LENGTH).join('');
}

// The canonical private text from a write response, or null when the
// response does not confirm the private note this owner submitted: a legacy
// worker that ignored privateReason, or a reread that returned another
// revision (a concurrent edit in another tab). Callers keep the draft on null
// and never treat an unconfirmed revision as approved.
export function readConfirmedPrivateReason(
  response: any,
  viewerId: number | null | undefined,
  submittedText: string
): string | null {
  const viewer = Number(viewerId || 0);
  const rows = response?.recommendations;
  if (viewer <= 0 || !Array.isArray(rows)) return null;
  const own = rows.find((row: any) => Number(row?.userId) === viewer);
  if (
    !own ||
    own.isNotePrivate !== true ||
    typeof own.privateReason !== 'string' ||
    !own.privateReason.trim()
  ) {
    return null;
  }
  const expected = normalizeNoteText(submittedText);
  if (!expected || normalizeNoteText(own.privateReason) !== expected) {
    return null;
  }
  return own.privateReason;
}

// The private revision a write response holds for this owner, whether or not
// it matches what they submitted (shown for review, never auto-published).
export function readResponsePrivateRevision(
  response: any,
  viewerId: number | null | undefined
): string | null {
  const viewer = Number(viewerId || 0);
  const rows = response?.recommendations;
  if (viewer <= 0 || !Array.isArray(rows)) return null;
  const own = rows.find((row: any) => Number(row?.userId) === viewer);
  return own?.isNotePrivate === true &&
    typeof own.privateReason === 'string' &&
    own.privateReason.trim()
    ? own.privateReason
    : null;
}

export function isPrivateNoteConsentConflict(error: any) {
  return (
    Number(error?.status) === 409 &&
    error?.code === 'private_note_confirmation_required'
  );
}

// PUT /content/recommend/note answers 404 when the recommendation is gone
// (withdrawn in another tab). The edit-only PUT never re-creates it.
export function isMissingRecommendationError(error: any) {
  return Number(error?.status) === 404;
}

// Only what the Recommenders dialog renders for a row: never the owner-only
// fields (isNotePrivate, privateReason) of the viewer's own row.
export function toRecommenderDisplayRow(row: any): {
  id: number;
  username: string;
  profilePicUrl: string;
} {
  return {
    id: Number(row?.userId),
    username: String(row?.username || ''),
    // passed through as the row has it (the dialog's ProfilePic handles a
    // missing picture)
    profilePicUrl: row?.profilePicUrl
  };
}
