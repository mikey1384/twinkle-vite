import createEmotion from '@emotion/css/create-instance';
import type { StylisElement, StylisPlugin } from '@emotion/cache';
import { prefixer } from 'stylis';
import { hoverQuery, noHoverQuery, splitHoverSelectors } from './hover';

const hoverMedia = `@media ${hoverQuery}`;

// Run after Emotion resolves nesting, before prefixing. A sheet insertion
// must contain exactly one top-level rule, even for a mixed selector list.
const guardHover: StylisPlugin = (element, index, siblings, callback) => {
  if (
    element.type !== 'rule' ||
    !element.children.length ||
    !Array.isArray(element.props) ||
    element.root?.value === hoverMedia ||
    !element.props.some((selector) => /:hover/i.test(selector))
  )
    return;

  const { base, hover, touch } = splitHoverSelectors(element.props);
  if (!hover.length) return;

  function emitMedia(value: string, props: string[]) {
    const media: StylisElement = {
      ...element,
      type: '@media',
      value,
      children: []
    };
    // These selectors are already expanded. Don't run parent expansion again.
    media.children = [{ ...element, root: media, parent: null, props }];
    return callback(media, index, siblings, callback) || '';
  }

  let output = emitMedia(hoverMedia, hover);
  if (touch.length) output += emitMedia(`@media ${noHoverQuery}`, touch);
  if (base.length) {
    output +=
      callback(
        { ...element, parent: null, props: base },
        index,
        siblings,
        callback
      ) || '';
  }
  // Leave the full set of parent selectors available to nested siblings.
  element.children = [];
  return output;
};

export const {
  flush,
  hydrate,
  cx,
  merge,
  getRegisteredStyles,
  injectGlobal,
  keyframes,
  css,
  sheet,
  cache
} = createEmotion({ key: 'css', stylisPlugins: [guardHover, prefixer] });
