import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import bundleHelpers from './helpers/bundleSource.cjs';

const { bundleSource, srcDir } = bundleHelpers;
const badgeModule = bundleSource('components/SubjectPrestigeBadge.tsx');
const SubjectPrestigeBadge = badgeModule.default;
const { getSubjectPrestigeTooltip, normalizePrestigeLevel } = badgeModule;
const render = (props: Record<string, unknown>) =>
  renderToStaticMarkup(React.createElement(SubjectPrestigeBadge, props));

test('no prestige renders nothing', () => {
  for (const level of [undefined, null, 0, -1, 0.4]) {
    assert.equal(render({ level }), '');
  }
});

test('Lv.1–5 render their tier, label and a counted tooltip', () => {
  for (let level = 1; level <= 5; level++) {
    const html = render({ level, qualifiedCommenters: level * 3 });
    assert.match(html, new RegExp(`data-level="${level}"`));
    assert.match(html, new RegExp(`Prestige Lv\\.${level}<`));
    assert.match(
      html,
      new RegExp(
        `title="Prestige Lv\\.${level} — Earned from ${level * 3} recommended community replies"`
      )
    );
  }
  assert.match(render({ level: 9 }), /data-level="5"/, 'capped at Lv.5');
  assert.equal(normalizePrestigeLevel(3.7), 3);
});

test('tooltip handles one reply and the compact Spotlight label', () => {
  assert.equal(
    getSubjectPrestigeTooltip({ level: 1, qualifiedCommenters: 1 }),
    'Prestige Lv.1 — Earned from 1 recommended community reply'
  );
  assert.equal(getSubjectPrestigeTooltip({ level: 2 }), 'Prestige Lv.2');
  const compact = render({ level: 2, qualifiedCommenters: 4, compact: true });
  assert.match(compact, />Lv\.2</);
  assert.doesNotMatch(compact, />Prestige Lv\.2</);
});

test('the badge keeps the tactile geometry: 1px perimeter, no stripes, no gradients, reduced motion', () => {
  const source = readFileSync(path.join(srcDir, 'components/SubjectPrestigeBadge.tsx'), 'utf8');
  assert.match(source, /border: 1px solid var\(--prestige-border\)/);
  assert.match(source, /border-radius: 7px/);
  assert.doesNotMatch(source, /border-left:\s*[2-9]px/);
  assert.doesNotMatch(source, /(linear|radial|conic)-gradient/);
  assert.match(source, /prefers-reduced-motion: reduce/);
});

test('every subject surface uses the one badge', () => {
  for (const file of [
    'containers/Home/Stories/FeedCard/Body/index.tsx',
    'components/ContentPanel/Body/MainContent/ContentDisplay/Content.tsx',
    'containers/Explore/Subjects/SubjectCardGrid.tsx',
    'containers/Home/Stories/Featured/Spotlight.tsx',
    'components/Subjects/SubjectPanel.tsx'
  ]) {
    const source = readFileSync(path.join(srcDir, file), 'utf8');
    assert.match(source, /import SubjectPrestigeBadge from '~\/components\/SubjectPrestigeBadge'/, file);
    assert.match(source, /<SubjectPrestigeBadge/, file);
  }
});
