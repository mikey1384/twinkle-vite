import { parseLandLink } from '~/helpers/landLinks';

const MAX_CARDS = 3;
// What the game used to copy "for a Twinkle post": [Visit X in Firestar’s World](link)
const OLD_INVITATION = /^Visit .+ in Firestar[’']s World$/;

function textOf(node: any): string {
  if (node?.type === 'text') return node.value || '';
  return (node?.children || []).map(textOf).join('');
}

// A land link pasted as it is, or as the game's old invitation, draws the
// land's card like ![](link) does. A link with the member's own words, and
// anything in code, stays a link.
export default function rehypeLandLinks() {
  return (tree: any) => {
    let left = MAX_CARDS;
    (function walk(node: any) {
      for (const [index, child] of (node?.children || []).entries()) {
        if (child?.type !== 'element') continue;
        if (child.tagName !== 'a') {
          if (child.tagName !== 'pre' && child.tagName !== 'code') walk(child);
          continue;
        }
        const words = textOf(child).trim();
        const land = left > 0 ? parseLandLink(child.properties?.href) : null;
        if (!land) continue;
        if (!OLD_INVITATION.test(words) && parseLandLink(words)?.path !== land.path)
          continue;
        left -= 1;
        node.children[index] = {
          type: 'element',
          tagName: 'img',
          properties: { src: child.properties.href, alt: words },
          children: []
        };
      }
    })(tree);
  };
}
