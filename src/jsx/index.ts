// The JSX compiler takes this for an element that spreads props before its key.
import { createElement as reactCreateElement } from 'react';
import { drawEmoji } from './drawEmoji';

export function createElement(type: any, props: any, ...children: any[]) {
  if (!children.length) return reactCreateElement(type, drawEmoji(type, props));
  const { children: drawn } = drawEmoji(type, { children });
  return reactCreateElement(type, props, ...drawn);
}
