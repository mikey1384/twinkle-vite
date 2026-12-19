import type { Element, ElementContent, Root, RootContent, Text } from 'hast';
import {
  AI_CARD_GROUP_ATTR,
  MAX_AI_CARD_GROUP_SIZE,
  extractSingleAICardId,
  parseAICardGroupIds
} from '~/helpers/aiCardEmbedHelpers';

const BLOCK_CONTAINER_TAGS = new Set(['blockquote', 'li']);
const RECURSIVE_WRAPPER_TAGS = new Set(['ul', 'ol']);

interface CardBlockMatch {
  cardIds: number[];
}

export default function rehypeGroupAICards() {
  return (tree: Root) => {
    transformBlockContainer(tree);
  };
}

function transformBlockContainer(container: Root | Element): void {
  const expandedChildren: RootContent[] = [];

  for (const child of container.children) {
    if (isElement(child)) {
      if (child.tagName === 'p') {
        expandedChildren.push(...expandParagraphNode(child));
        continue;
      }

      if (BLOCK_CONTAINER_TAGS.has(child.tagName)) {
        transformElementContainer(child);
        expandedChildren.push(child);
        continue;
      }

      if (RECURSIVE_WRAPPER_TAGS.has(child.tagName)) {
        for (const listChild of child.children) {
          if (isElement(listChild) && BLOCK_CONTAINER_TAGS.has(listChild.tagName)) {
            transformElementContainer(listChild);
          }
        }
        expandedChildren.push(child);
        continue;
      }
    }

    expandedChildren.push(child);
  }

  container.children = mergeAdjacentCardBlocks(expandedChildren) as any;
}

function transformElementContainer(element: Element): void {
  // First handle inline runs of 2+ single-card <img> nodes directly inside <li>
  // (tight list items don't wrap children in <p>).
  if (element.tagName === 'li') {
    const partitioned = partitionInlineCardRuns(element.children);
    if (partitioned) {
      const nextChildren: ElementContent[] = [];
      for (const segment of partitioned) {
        if (segment.kind === 'group') {
          nextChildren.push(...emitCardGroupDivs(segment.cardIds));
        } else {
          nextChildren.push(...segment.nodes);
        }
      }
      element.children = nextChildren;
    }
  }

  transformBlockContainer(element);
}

function expandParagraphNode(paragraph: Element): Element[] {
  const partitioned = partitionInlineCardRuns(paragraph.children);
  if (!partitioned) {
    return [paragraph];
  }

  const output: Element[] = [];
  for (const segment of partitioned) {
    if (segment.kind === 'group') {
      output.push(...emitCardGroupDivs(segment.cardIds));
    } else if (segment.nodes.length > 0) {
      output.push({
        type: 'element',
        tagName: 'p',
        properties: { ...(paragraph.properties || {}) },
        children: segment.nodes
      });
    }
  }
  return output;
}

type InlineSegment =
  | { kind: 'inline'; nodes: ElementContent[] }
  | { kind: 'group'; cardIds: number[] };

function partitionInlineCardRuns(
  children: ElementContent[]
): InlineSegment[] | null {
  const segments: InlineSegment[] = [];
  let inlineBuffer: ElementContent[] = [];
  let foundGroup = false;
  let afterGroup = false;

  let i = 0;
  while (i < children.length) {
    const cardId = getSingleAICardIdFromImg(children[i]);
    if (cardId !== null) {
      const runCardIds: number[] = [cardId];
      let lastCardIndex = i;
      let cursor = i + 1;

      while (cursor < children.length) {
        let scan = cursor;
        while (scan < children.length && isInlineSeparator(children[scan])) {
          scan++;
        }
        if (scan >= children.length) break;

        const nextCardId = getSingleAICardIdFromImg(children[scan]);
        if (nextCardId === null) break;

        runCardIds.push(nextCardId);
        lastCardIndex = scan;
        cursor = scan + 1;
      }

      if (runCardIds.length >= 2) {
        foundGroup = true;
        const flushed = trimInlineBuffer(inlineBuffer, {
          trimLeading: afterGroup,
          trimTrailing: true
        });
        if (flushed.length > 0) {
          segments.push({ kind: 'inline', nodes: flushed });
        }
        inlineBuffer = [];
        segments.push({ kind: 'group', cardIds: runCardIds });
        afterGroup = true;
        i = lastCardIndex + 1;
        continue;
      }
    }

    inlineBuffer.push(children[i]);
    i++;
  }

  if (!foundGroup) {
    return null;
  }

  const trailing = trimInlineBuffer(inlineBuffer, {
    trimLeading: afterGroup,
    trimTrailing: false
  });
  if (trailing.length > 0) {
    segments.push({ kind: 'inline', nodes: trailing });
  }

  return segments;
}

function mergeAdjacentCardBlocks(children: RootContent[]): RootContent[] {
  const result: RootContent[] = [];
  let i = 0;

  while (i < children.length) {
    const firstMatch = matchCardOnlyBlock(children[i]);
    if (!firstMatch) {
      result.push(children[i]);
      i++;
      continue;
    }

    const runMatches: CardBlockMatch[] = [firstMatch];
    let lastCardBlockIndex = i;
    let cursor = i + 1;

    while (cursor < children.length) {
      let scan = cursor;
      while (scan < children.length && isBlockSeparator(children[scan])) {
        scan++;
      }
      if (scan >= children.length) break;

      const nextMatch = matchCardOnlyBlock(children[scan]);
      if (!nextMatch) break;

      runMatches.push(nextMatch);
      lastCardBlockIndex = scan;
      cursor = scan + 1;
    }

    if (runMatches.length >= 2) {
      const allCardIds = runMatches.flatMap((match) => match.cardIds);
      result.push(...emitCardGroupDivs(allCardIds));
      i = lastCardBlockIndex + 1;
      continue;
    }

    result.push(children[i]);
    i++;
  }

  return result;
}

function emitCardGroupDivs(cardIds: number[]): Element[] {
  const nodes: Element[] = [];
  let start = 0;
  while (start < cardIds.length) {
    const remaining = cardIds.length - start;
    // Balanced-tail chunking: when remaining === MAX + 1 (e.g. 51), emit
    // (MAX - 1) + 2 (49 + 2) so every group has [2..MAX] cards and no card
    // is ever orphaned or dropped.
    const chunkSize =
      remaining === MAX_AI_CARD_GROUP_SIZE + 1
        ? MAX_AI_CARD_GROUP_SIZE - 1
        : Math.min(remaining, MAX_AI_CARD_GROUP_SIZE);
    nodes.push(createCardGroupDiv(cardIds.slice(start, start + chunkSize)));
    start += chunkSize;
  }
  return nodes;
}

function createCardGroupDiv(cardIds: number[]): Element {
  return {
    type: 'element',
    tagName: 'div',
    properties: {
      [AI_CARD_GROUP_ATTR]: cardIds.join(',')
    },
    children: []
  };
}

function matchCardOnlyBlock(node: RootContent): CardBlockMatch | null {
  if (!isElement(node)) return null;

  if (node.tagName === 'div') {
    const rawAttr =
      node.properties?.[AI_CARD_GROUP_ATTR] ?? node.properties?.dataAiCardGroup;
    const cardIds = parseAICardGroupIds(rawAttr);
    if (cardIds.length >= 2) {
      return { cardIds };
    }
    return null;
  }

  if (node.tagName === 'p') {
    const meaningful = node.children.filter((child) => !isInlineSeparator(child));
    if (meaningful.length !== 1) return null;
    const cardId = getSingleAICardIdFromImg(meaningful[0]);
    if (cardId === null) return null;
    return { cardIds: [cardId] };
  }

  return null;
}

function isBlockSeparator(node: RootContent): boolean {
  if (node.type === 'text') {
    return /^[\s\u00A0]*$/.test(node.value);
  }
  if (isElement(node) && node.tagName === 'p') {
    return node.children.every(isInlineSeparator);
  }
  return false;
}

function isInlineSeparator(node: ElementContent): boolean {
  if (node.type === 'text') {
    return /^[\s\u00A0]*$/.test(node.value);
  }
  return isElement(node) && node.tagName === 'br';
}

function trimInlineBuffer(
  nodes: ElementContent[],
  {
    trimLeading,
    trimTrailing
  }: { trimLeading: boolean; trimTrailing: boolean }
): ElementContent[] {
  const result = nodes.slice();

  if (trimLeading) {
    while (result.length > 0 && isInlineSeparator(result[0])) {
      result.shift();
    }
    if (result.length > 0 && result[0].type === 'text') {
      const trimmedValue = result[0].value.replace(/^[\s\u00A0]+/, '');
      if (!trimmedValue) {
        result.shift();
      } else if (trimmedValue !== result[0].value) {
        result[0] = { type: 'text', value: trimmedValue } as Text;
      }
    }
  }

  if (trimTrailing) {
    while (result.length > 0 && isInlineSeparator(result[result.length - 1])) {
      result.pop();
    }
    const lastIndex = result.length - 1;
    if (lastIndex >= 0 && result[lastIndex].type === 'text') {
      const trimmedValue = result[lastIndex].value.replace(/[\s\u00A0]+$/, '');
      if (!trimmedValue) {
        result.pop();
      } else if (trimmedValue !== result[lastIndex].value) {
        result[lastIndex] = { type: 'text', value: trimmedValue } as Text;
      }
    }
  }

  return result;
}

function getSingleAICardIdFromImg(node: ElementContent): number | null {
  if (!isElement(node) || node.tagName !== 'img') return null;
  const src = node.properties?.src;
  if (typeof src !== 'string') return null;
  return extractSingleAICardId(src);
}

function isElement(node: unknown): node is Element {
  if (!node || typeof node !== 'object') return false;
  return (node as { type?: string }).type === 'element';
}
