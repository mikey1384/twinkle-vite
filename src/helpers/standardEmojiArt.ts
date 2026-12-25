import { STANDARD_EMOJI_DRAWN } from './standardEmojiList';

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

// An emoji picked from Twinkle's keyboard is saved with this invisible mark after
// it and drawn with our art. One typed on a member's own device has no mark and
// keeps the device's look, as does ours anywhere the mark means nothing.
export const TWINKLE_MARK = '\u{e0100}';
export const markEmoji = (emoji: string) => (standardEmojiSource(emoji) ? emoji + TWINKLE_MARK : emoji);

export const MARKED_EMOJI_PATTERN = new RegExp(
  `(?:${[...SOURCES.keys()].sort((a, b) => b.length - a.length)
    .map((emoji) => [...emoji].join('\\ufe0f?')).join('|')})\\ufe0f?${TWINKLE_MARK}`, 'gu');

export function findStandardEmoji(text: string): { index: number; text: string; emoji: string }[] {
  if (!text.includes(TWINKLE_MARK)) return [];
  return [...text.matchAll(MARKED_EMOJI_PATTERN)]
    .map((match) => ({ index: match.index, text: match[0], emoji: match[0].slice(0, -TWINKLE_MARK.length) }));
}
