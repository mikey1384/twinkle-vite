import { STANDARD_EMOJI_DRAWN } from './standardEmojiList';

// Standard emoji are saved as ordinary emoji characters and drawn with
// Twinkle's own art. Anything without art stays the device's own emoji.
// These share the chat reactions' pictures.
const REACTION_ART: Record<string, string> = {
  '👍': 'thumb', '❤️': 'heart', '😮': 'surprised', '👋': 'wave', '😢': 'crying', '😠': 'angry',
  '🔥': 'fire', '👀': 'eyes', '🤔': 'thinking', '🎉': 'celebrate', '👏': 'clap', '🙏': 'thanks',
  '😒': 'unimpressed', '🙁': 'sad', '😣': 'miserable', '😱': 'panicking', '😊': 'happy', '😆': 'laughing'
};

const bare = (emoji: string) => emoji.replace(/\ufe0f/g, '');
const fileName = (emoji: string) => [...bare(emoji)].map((char) => char.codePointAt(0)!.toString(16)).join('-');
const SOURCES = new Map<string, string>([
  ...STANDARD_EMOJI_DRAWN.split(' ').map((emoji) => [bare(emoji), `/img/emoji/standard/${fileName(emoji)}.webp`] as const),
  ...Object.entries(REACTION_ART).map(([emoji, key]) => [bare(emoji), `/img/chat-reactions/${key}-v2.png`] as const)
]);

export const standardEmojiSource = (emoji: string) => SOURCES.get(bare(emoji));

// A sign such as "✂" is plain text unless it asks to be an emoji (U+FE0F). A
// skin tone or a joined emoji ("👩‍🚀") is a different emoji, so its parts never match.
const PATTERN = new RegExp(
  // Any flag is taken whole first, so two side by side never read as a third.
  `(?:\\p{RI}\\p{RI}|${[...SOURCES.keys()].sort((a, b) => b.length - a.length)
    .map((emoji) => [...emoji].join('\\ufe0f?') + (emoji.length === 1 && !/\p{Emoji_Presentation}/u.test(emoji) ? '\\ufe0f' : '\\ufe0f?'))
    .join('|')})(?![\\u200d\\ufe0e\\ufe0f\\u{1f3fb}-\\u{1f3ff}])`, 'gu');
const MAYBE = /[\u2190-\u2bff\ud83c-\ud83e]/;

export function findStandardEmoji(text: string): { index: number; emoji: string }[] {
  if (!MAYBE.test(text)) return [];
  return [...text.matchAll(PATTERN)]
    .filter((match) => text[match.index - 1] !== '\u200d' && standardEmojiSource(match[0]))
    .map((match) => ({ index: match.index, emoji: match[0] }));
}
