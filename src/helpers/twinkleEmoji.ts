// Twinkle emoji codes. Keep in step with twinkle-api helpers/emoji/tokens.ts:
// the server decides who may write each one; this side only draws them.
import { RED_SQUARE_EMOJI, redSquareName } from './redSquareCast';

export const MONSTER_POSES = ['idle', 'sleep', 'yawn', 'peek'] as const;
export const BOSS_EXPRESSIONS = ['respect', 'warning', 'confident', 'intense'] as const;

// Moving emoji (Mikey 12-30): Zero, Ciel and Lumine for everyone, Red Square's
// cast after beating the game, and every monster a member has beaten.
export const MOVING_CHARACTERS = { zero: 'Zero', ciel: 'Ciel', lumine: 'Lumine' } as const;
export const MOVING_ACTS = { hi: 'saying hi', thanks: 'saying thank you', haha: 'laughing', wow: 'amazed', sorry: 'saying sorry', night: 'saying good night' } as const;
export const MOVING_SQUARE = {
  yay: 'Red Square jumping for joy', haha: 'King Cube laughing', boo: 'Grand Phantom saying boo', ohno: 'Magma Slime King melting',
  dizzy: 'Crow Captain feeling dizzy', roar: 'Blizzard Yeti roaring'
} as const;
export const MOVING_MONSTER = { attack: 'attacking', sleep: 'sleeping', wake: 'waking up' } as const;

export type TwinkleEmoji =
  | { kind: 'monster'; pose: string; level: number; word: string }
  | { kind: 'redsquare'; name: string }
  | { kind: 'boss'; examKey: string; expression: string }
  | { kind: 'craft'; cardId: number; level: number; word: string }
  | { kind: 'art'; cardId: number; key: string }
  | { kind: 'move'; who: keyof typeof MOVING_CHARACTERS; act: keyof typeof MOVING_ACTS }
  | { kind: 'moveSquare'; act: keyof typeof MOVING_SQUARE }
  | { kind: 'moveMonster'; act: keyof typeof MOVING_MONSTER; level: number; word: string };

export const TWINKLE_EMOJI_PATTERN = /:(?:monster|redsquare|director|card|cardart|move)(?:-[a-z0-9]+)+:/g;
export const hasTwinkleEmoji = (text: unknown): text is string =>
  typeof text === 'string' && /:(?:monster|redsquare|director|card|move)/.test(text);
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
    case 'move': return `:move-${emoji.who}-${emoji.act}:`;
    case 'moveSquare': return `:move-square-${emoji.act}:`;
    case 'moveMonster': return `:move-monster-${encodeEmojiWord(emoji.word)}-${emoji.level}-${emoji.act}:`;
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
  } else if (match[1] === 'move' && parts.length === 2) {
    const [who, act] = parts as any[];
    if (who === 'square' && Object.hasOwn(MOVING_SQUARE, act)) emoji = { kind: 'moveSquare', act };
    else if (Object.hasOwn(MOVING_CHARACTERS, who) && Object.hasOwn(MOVING_ACTS, act)) emoji = { kind: 'move', who, act };
  } else if (match[1] === 'move' && parts.length === 4 && parts[0] === 'monster') {
    const word = decodeEmojiWord(parts[1]), act = parts[3] as any;
    if (word && /^[1-5]$/.test(parts[2]) && Object.hasOwn(MOVING_MONSTER, act))
      emoji = { kind: 'moveMonster', act, level: Number(parts[2]), word };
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
    case 'move': return `${MOVING_CHARACTERS[emoji.who]} ${MOVING_ACTS[emoji.act]}`;
    case 'moveSquare': return MOVING_SQUARE[emoji.act];
    case 'moveMonster': return `${emoji.word.replace(/:/g, '')} monster ${MOVING_MONSTER[emoji.act]}`;
  }
}

export function emojiTokensToText(text: string): string {
  if (!hasTwinkleEmoji(text)) return text;
  return text.replace(TWINKLE_EMOJI_PATTERN, (token) => {
    const emoji = parseEmojiToken(token);
    return emoji ? `(${emojiName(emoji)})` : token;
  });
}

type MovingEmoji = Extract<TwinkleEmoji, { kind: 'move' | 'moveSquare' | 'moveMonster' }>;
export const isMovingEmoji = (emoji: TwinkleEmoji | null): emoji is MovingEmoji =>
  !!emoji && (emoji.kind === 'move' || emoji.kind === 'moveSquare' || emoji.kind === 'moveMonster');
