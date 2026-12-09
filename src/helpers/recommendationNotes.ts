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
