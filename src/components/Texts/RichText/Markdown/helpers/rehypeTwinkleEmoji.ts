import type { Element, Root, Text } from 'hast';
import { AI_CARD_GROUP_ATTR } from '~/helpers/aiCardEmbedHelpers';
import { findStandardEmoji } from '~/helpers/standardEmojiArt';
import { hasTwinkleEmoji, isMovingEmoji, parseEmojiToken, TWINKLE_EMOJI_PATTERN } from '~/helpers/twinkleEmoji';

export const TWINKLE_EMOJI_ATTR = 'data-twinkle-emoji';
export const STANDARD_EMOJI_ATTR = 'data-standard-emoji';
// Only the first moving emoji gets extra space. All play at their rendered size.
export const MOVING_EMOJI_ATTR = 'data-moving-emoji';
const SKIP = new Set(['code', 'pre', 'a']);

// Emoji become marked spans that Markdown draws. Up to three on their own are
// shown big. Earned emoji only work where the server checks who wrote them.
export default function rehypeTwinkleEmoji({ earned = false }: { earned?: boolean } = {}) {
  return (tree: Root) => {
    let count = 0;
    let hasLargeMotion = false;
    walk(tree);
    if (count && count <= 3 && !visibleText(tree).trim()) markBig(tree);

    function walk(parent: Root | Element) {
      parent.children = parent.children.flatMap((child: any) => {
        if (child.type === 'element') {
          if (!SKIP.has(child.tagName)) walk(child);
          return [child];
        }
        if (child.type !== 'text') return [child];
        const found = findEmoji(child.value);
        if (!found.length) return [child];
        const parts: (Text | Element)[] = [];
        let last = 0;
        for (const { index, text, attr, value } of found) {
          if (index > last) parts.push({ type: 'text', value: child.value.slice(last, index) });
          const properties: Record<string, string> = { [attr]: value };
          if (!hasLargeMotion && attr === TWINKLE_EMOJI_ATTR && isMovingEmoji(parseEmojiToken(text))) {
            hasLargeMotion = true;
            properties[MOVING_EMOJI_ATTR] = 'true';
          }
          parts.push({ type: 'element', tagName: 'span', properties, children: [] });
          last = index + text.length;
          count += 1;
        }
        if (last < child.value.length) parts.push({ type: 'text', value: child.value.slice(last) });
        return parts;
      }) as any;
    }
  };

  function findEmoji(value: string) {
    const found = findStandardEmoji(value).map(({ index, text, emoji }) => ({ index, text, attr: STANDARD_EMOJI_ATTR, value: emoji }));
    if (!earned || !hasTwinkleEmoji(value)) return found;
    for (const match of value.matchAll(TWINKLE_EMOJI_PATTERN)) {
      if (parseEmojiToken(match[0])) found.push({ index: match.index, text: match[0], attr: TWINKLE_EMOJI_ATTR, value: match[0].slice(1, -1) });
    }
    return found.sort((a, b) => a.index - b.index);
  }
}

function visibleText(node: any): string {
  if (node.type === 'text') return node.value;
  if (node.tagName === 'img' || node.properties?.[AI_CARD_GROUP_ATTR]) return 'image';
  return (node.children || []).map(visibleText).join('');
}

function markBig(node: any) {
  if (node.properties?.[TWINKLE_EMOJI_ATTR] || node.properties?.[STANDARD_EMOJI_ATTR]) node.properties['data-big'] = 'true';
  (node.children || []).forEach(markBig);
}
