import { createElement, Fragment, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import StandardEmojiImage from '~/components/Emoji/StandardEmojiImage';
import { findStandardEmoji, TWINKLE_MARK } from '~/helpers/standardEmojiArt';

// Titles, previews and notices print member text as a plain string in hundreds
// of places. Vite builds every element through src/jsx, so an emoji picked from
// Twinkle's keyboard is drawn in all of them. Text without the mark is untouched.
const TEXT_ONLY = new Set(['textarea', 'option', 'title', 'style', 'script', 'code', 'pre', 'text', 'tspan', 'desc']);

export function drawEmoji(type: unknown, props: any) {
  const children = props?.children;
  if (typeof children !== 'string' && !Array.isArray(children)) return props;
  if (typeof type === 'string' ? TEXT_ONLY.has(type) : type !== Fragment && type !== Link && type !== NavLink) return props;
  if (typeof children === 'string') return children.includes(TWINKLE_MARK) ? { ...props, children: pictures(children) } : props;
  if (!children.some((child) => typeof child === 'string' && child.includes(TWINKLE_MARK))) return props;
  // Each child keeps its place, so React keeps what the others hold.
  return { ...props, children: children.map((child) => (
    typeof child === 'string' && child.includes(TWINKLE_MARK) ? pictures(child) : child
  )) };
}

function pictures(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const { index, text: found, emoji } of findStandardEmoji(text)) {
    if (index > last) parts.push(text.slice(last, index));
    parts.push(createElement(StandardEmojiImage, { emoji }));
    last = index + found.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  // One element, so a row that lines up its children still sees one piece of text.
  return createElement('span', null, ...parts);
}

