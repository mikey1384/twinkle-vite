import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import postcss from 'postcss';
import { hoverStyles } from '../scripts/hoverStyles';
import { css, cache } from '../src/styles/emotion';
import { hoverQuery, noHoverQuery } from '../src/styles/hover';

function rules(text: string) {
  const result: Array<[string, string]> = [];
  postcss.parse(text).walkRules((rule) => {
    const parent = rule.parent;
    const media = parent?.type === 'atrule' ? parent.params : '';
    for (const selector of rule.selectors) result.push([selector, media]);
  });
  return result;
}

function emotion(styles: string) {
  const name = css(styles).slice(cache.key.length + 1);
  return String(cache.inserted[name]).replaceAll('.css-' + name, '.row');
}

test('PostCSS isolates hover in place, including under other media and in selector lists', () => {
  const input = `
    .item:hover, .item:focus-visible, .current, .item:active { color: red }
    @media (min-width: 700px) { .row:hover > button { display: block } }
    @media ${hoverQuery} { .guarded:hover { opacity: 1 } }
    [title=":hover"], .escaped\\:hover { content: ":hover" }
  `;
  const output = postcss([hoverStyles]).process(input, { from: undefined }).css;
  assert.deepEqual(rules(output), [
    ['.item:hover', hoverQuery],
    ['.item:focus-visible', ''],
    ['.current', ''],
    ['.item:active', ''],
    ['.row:hover > button', hoverQuery],
    ['.guarded:hover', hoverQuery],
    ['[title=":hover"]', ''],
    ['.escaped\\:hover', '']
  ]);
  assert.match(output, /@media \(min-width: 700px\)\s*\{\s*@media/);
  assert.equal(
    postcss([hoverStyles]).process(output, { from: undefined }).css,
    output
  );
});

test('Emotion guards resolved descendants and preserves keyboard, press and checked rules', () => {
  const output = emotion(`
    &:hover, &:focus-visible {
      color: red;
      .action { display: block; }
    }
    &:active, &[aria-checked=true] { color: blue; }
    @supports (display: grid) { &:hover { user-select: none; } }
  `);
  assert.deepEqual(rules(output), [
    ['.row:hover', hoverQuery],
    ['.row:focus-visible', ''],
    ['.row:hover .action', hoverQuery],
    ['.row:focus-visible .action', ''],
    ['.row:active', ''],
    ['.row[aria-checked=true]', ''],
    ['.row:hover', hoverQuery]
  ]);
  assert.match(output, /@supports.*@media.*-webkit-user-select:none/);
});

test('functional selectors keep non-hover alternatives and negation on touch', () => {
  const output = emotion(`
    &:is(:hover,:focus-visible), &:not(:hover) { color: blue; }
  `);
  assert.deepEqual(rules(output), [
    ['.row:is(:hover,:focus-visible)', hoverQuery],
    ['.row:not(:hover)', hoverQuery],
    ['.row:is(:nth-child(0),:focus-visible)', noHoverQuery],
    ['.row:not(:nth-child(0))', noHoverQuery]
  ]);
});

test('website and LiteHost stylesheets leave no unguarded hover declarations', () => {
  for (const path of [
    'styles.css',
    'liteHost/host.css',
    'containers/Showcase/showcase.css',
    'containers/LuminePass/luminePass.css',
    'containers/ParentDashboard/parentDashboard.css'
  ]) {
    const input = readFileSync(
      new URL('../src/' + path, import.meta.url),
      'utf8'
    );
    const output = postcss([hoverStyles]).process(input, {
      from: undefined
    }).css;
    const selectors = rules(output).filter(([selector]) =>
      selector.includes(':hover')
    );
    assert.ok(selectors.length, path);
    for (const [selector, media] of selectors)
      assert.equal(media, hoverQuery, path + ' ' + selector);
  }
});
