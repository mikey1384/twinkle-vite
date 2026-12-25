// Twinkle emoji codes. Keep in step with twinkle-api helpers/emoji/tokens.ts:
// the server decides who may write each one; this side only draws them.
import { RED_SQUARE_EMOJI, redSquareName } from './redSquareCast';

export const MONSTER_POSES = ['idle', 'sleep', 'yawn', 'peek'] as const;
export const BOSS_EXPRESSIONS = ['respect', 'warning', 'confident', 'intense'] as const;

export type TwinkleEmoji =
  | { kind: 'monster'; pose: string; level: number; word: string }
  | { kind: 'redsquare'; name: string }
  | { kind: 'boss'; examKey: string; expression: string }
  | { kind: 'craft'; cardId: number; level: number; word: string }
  | { kind: 'art'; cardId: number; key: string };

export const TWINKLE_EMOJI_PATTERN = /:(?:monster|redsquare|director|card|cardart)(?:-[a-z0-9]+)+:/g;
export const hasTwinkleEmoji = (text: unknown): text is string =>
  typeof text === 'string' && /:(?:monster|redsquare|director|card)/.test(text);
// Far above real use; stops one post from asking for thousands of checks.
export const TWINKLE_EMOJI_MAX_PER_TEXT = 200;

// Words can hold spaces, hyphens and accents. Everything but a-z becomes
// 0<hex>0, so a code never contains Markdown, a link or a second hyphen.
export function encodeEmojiWord(word: string) {
  return [...String(word || '').trim().toLowerCase()]
    .map((char) => (/[a-z]/.test(char) ? char : `0${char.codePointAt(0)!.toString(16).replace(/0/g, 'g')}0`))
    .join('');
}

export function decodeEmojiWord(code: string): string | null {
  if (!code || !/^(?:[a-z]|0[1-9a-g]+0)+$/.test(code)) return null;
  let valid = true;
  const word = code.replace(/0([1-9a-g]+)0/g, (_, hex) => {
    const point = Number.parseInt(hex.replace(/g/g, '0'), 16);
    if (!(point > 0 && point <= 0x10ffff)) { valid = false; return ''; }
    return String.fromCodePoint(point);
  });
  return valid && encodeEmojiWord(word) === code ? word : null;
}

export function emojiToken(emoji: TwinkleEmoji): string {
  switch (emoji.kind) {
    case 'monster': return `:monster-${encodeEmojiWord(emoji.word)}-${emoji.level}${emoji.pose === 'idle' ? '' : `-${emoji.pose}`}:`;
    case 'redsquare': return `:redsquare-${emoji.name}:`;
    case 'boss': return `:director-${emoji.examKey}-${emoji.expression}:`;
    case 'craft': return `:card-${encodeEmojiWord(emoji.word)}-${emoji.level}-${emoji.cardId}:`;
    case 'art': return `:cardart-${emoji.cardId}-${emoji.key}:`;
  }
}

export function parseEmojiToken(token: string): TwinkleEmoji | null {
  const match = /^:([a-z]+)-([a-z0-9-]+):$/.exec(String(token || ''));
  if (!match) return null;
  const parts = match[2].split('-');
  let emoji: TwinkleEmoji | null = null;
  if (match[1] === 'monster' && (parts.length === 2 || parts.length === 3)) {
    const word = decodeEmojiWord(parts[0]), pose = parts[2] || 'idle';
    if (word && (MONSTER_POSES as readonly string[]).includes(pose) && /^[1-5]$/.test(parts[1]))
      emoji = { kind: 'monster', pose, level: Number(parts[1]), word };
  } else if (match[1] === 'redsquare' && RED_SQUARE_EMOJI.has(match[2])) {
    emoji = { kind: 'redsquare', name: match[2] };
  } else if (match[1] === 'director' && parts.length > 1) {
    const expression = parts.pop()!;
    if ((BOSS_EXPRESSIONS as readonly string[]).includes(expression))
      emoji = { kind: 'boss', examKey: parts.join('-'), expression };
  } else if (match[1] === 'card' && parts.length === 3) {
    const word = decodeEmojiWord(parts[0]);
    if (word && /^[1-9]\d{0,14}$/.test(parts[2]) && /^[1-5]$/.test(parts[1]))
      emoji = { kind: 'craft', cardId: Number(parts[2]), level: Number(parts[1]), word };
  } else if (match[1] === 'cardart' && parts.length === 2 && /^[1-9]\d{0,14}$/.test(parts[0]) && /^[a-f0-9]{10}$/.test(parts[1])) {
    emoji = { kind: 'art', cardId: Number(parts[0]), key: parts[1] };
  }
  return emoji && emojiToken(emoji) === token ? emoji : null;
}

// The kinds of writing whose saves the server checks. Only these offer earned
// emoji and draw them, so a code pasted anywhere else stays plain text.
const EMOJI_CONTENT_TYPES = new Set(['chat', 'comment', 'subject', 'url', 'video']);
export const supportsTwinkleEmoji = (contentType?: string) =>
  EMOJI_CONTENT_TYPES.has(contentType || '');

// Plain words for places that cannot draw a picture, such as list previews.
export function emojiName(emoji: TwinkleEmoji): string {
  switch (emoji.kind) {
    case 'monster':
    case 'craft':
      // No colons: a word must never spell out another emoji's code.
      return `${emoji.word.replace(/:/g, '')} monster`;
    case 'redsquare': return redSquareName(emoji.name);
    case 'boss': return 'exam director';
    case 'art': return 'card emoji';
  }
}

export function emojiTokensToText(text: string): string {
  if (!hasTwinkleEmoji(text)) return text;
  return text.replace(TWINKLE_EMOJI_PATTERN, (token) => {
    const emoji = parseEmojiToken(token);
    return emoji ? `(${emojiName(emoji)})` : token;
  });
}

// Put text in at the caret of a controlled input, so its own onChange runs and
// drafts, limits and undo keep working.
export function insertAtCaret(
  field: HTMLInputElement | HTMLTextAreaElement,
  text: string,
  caret: { start: number; end: number } | null
) {
  const start = Math.min(caret?.start ?? field.value.length, field.value.length);
  const end = Math.max(start, Math.min(caret?.end ?? start, field.value.length));
  const next = field.value.slice(0, start) + text + field.value.slice(end);
  const proto =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(field, next);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  const at = start + text.length;
  // Only in a box being typed in: on an iPhone this would open the keyboard.
  requestAnimationFrame(() => {
    if (document.activeElement === field) field.setSelectionRange?.(at, at);
  });
  return { start: at, end: at };
}
