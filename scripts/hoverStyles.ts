import { fileURLToPath } from 'node:url';
import postcss, { type Plugin } from 'postcss';
import {
  hoverQuery,
  noHoverQuery,
  splitHoverSelectors
} from '../src/styles/hover';

// Exact match so the instance can import @emotion/css/create-instance.
export const emotionAlias = {
  find: /^@emotion\/css$/,
  replacement: fileURLToPath(
    new URL('../src/styles/emotion.ts', import.meta.url)
  )
};

export const hoverStyles: Plugin = {
  postcssPlugin: 'twinkle-hover',
  Once(root) {
    // Children first so a nested rule is already safe when its parent splits.
    const rules: postcss.Rule[] = [];
    root.walkRules((rule) => {
      if (/:hover/i.test(rule.selector)) rules.push(rule);
    });
    for (const rule of rules.reverse()) {
      if (
        rule.parent?.type === 'atrule' &&
        rule.parent.name === 'media' &&
        rule.parent.params === hoverQuery
      )
        continue;
      const { base, hover, touch } = splitHoverSelectors(rule.selectors);
      if (!hover.length) continue;
      for (const [params, selectors] of [
        [hoverQuery, hover],
        [noHoverQuery, touch]
      ] as const) {
        if (!selectors.length) continue;
        const media = postcss.atRule({ name: 'media', params });
        media.append(rule.clone({ selector: selectors.join(', ') }));
        rule.before(media);
      }
      if (base.length) rule.selectors = base;
      else rule.remove();
    }
  }
};
