import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import bundleHelpers from './helpers/bundleSource.cjs';
import harness from './helpers/chatDialogHarness.cjs';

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

test('levels render their tier, label and a progress tooltip', () => {
  for (const level of [1, 5, 10, 42, 99]) {
    const html = render({
      level,
      sparkPoints: 3,
      sparkLevelMin: 0,
      sparkNextLevelAt: 9
    });
    assert.match(html, new RegExp(`data-level="${level}"`));
    assert.match(html, new RegExp(`Spark Lv\\.${level}<`));
    assert.match(html, new RegExp(`3 / 9 Spark to Lv\\.${level + 1}`));
  }
  assert.match(render({ level: 250 }), /data-level="100"/, 'capped at Lv.100');
  assert.equal(normalizePrestigeLevel(3.7), 3);
});

test('tooltip without progress data and the compact Spotlight label', () => {
  assert.equal(
    getSubjectPrestigeTooltip({ level: 12 }),
    'Spark Lv.12 (Emerald)'
  );
  assert.equal(
    getSubjectPrestigeTooltip({ level: 12, qualifiedCommenters: 170 }),
    'Spark Lv.12 (Emerald)',
    'legacy commenter counts are not Spark points'
  );
  const compact = render({ level: 2, qualifiedCommenters: 4, compact: true });
  assert.match(compact, />Lv\.2</);
  assert.doesNotMatch(compact, />Spark Lv\.2</);
});

test('the badge keeps the tactile geometry: 1px perimeter, no stripes, no gradients, reduced motion', () => {
  const source = readFileSync(path.join(srcDir, 'components/SubjectPrestigeBadge.tsx'), 'utf8');
  assert.match(source, /border: 1px solid var\(--prestige-border\)/);
  assert.match(source, /border-radius: 7px/);
  assert.doesNotMatch(source, /border-left:\s*[2-9]px/);
  assert.doesNotMatch(source, /(linear|radial|conic)-gradient/);
  assert.match(source, /prefers-reduced-motion: reduce/);
});

test('Explore ribbons show Spark levels, forum status and crowns without spelling out colors', () => {
  const Grid = harness.compile('src/containers/Explore/Subjects/SubjectCardGrid.tsx', {
    react: React,
    'react-router-dom': { useNavigate: () => () => {} },
    '@emotion/css': { css: () => '' },
    '~/constants/css': { mobileMaxWidth: '767px' },
    '~/constants/defaultValues': {},
    '~/components/Icon': () => null,
    '~/components/SubjectPrestigeBadge': badgeModule,
    '~/components/SubjectSparkForum/SparkForumCoverArt': {},
    '~/components/WritingProvenanceBadge': () => null,
    '~/components/Texts/UsernameText': () => null,
    '~/helpers/timeStampHelpers': {},
    '~/helpers/stringHelpers': {}
  }).default;
  const subjects = [0, 2, 10, 20, 35, 100].map((prestigeLevel, id) => ({ id, prestigeLevel }));
  const html = renderToStaticMarkup(React.createElement(Grid, { subjects, anchorPrefix: 'discover-hot' }));
  assert.deepEqual(html.match(/[^<>]*Spark Lv\.[^<>]*/g), [
    '✦ Spark Lv.2',
    '✦ Spark Lv.10 · Forum',
    '✦ Spark Lv.20 · Forum',
    '✦ Spark Lv.35',
    '👑 ✦ Spark Lv.100'
  ]);
});

test('feed cards, content, Spotlight and subject panels use the shared badge', () => {
  for (const file of [
    'containers/Home/Stories/FeedCard/Body/index.tsx',
    'components/ContentPanel/Body/MainContent/ContentDisplay/Content.tsx',
    'containers/Home/Stories/Featured/Spotlight.tsx',
    'components/Subjects/SubjectPanel.tsx'
  ]) {
    const source = readFileSync(path.join(srcDir, file), 'utf8');
    assert.match(
      source,
      /import (SubjectPrestigeBadge|\{ SubjectSparkProgressBar \}) from '~\/components\/SubjectPrestigeBadge'/,
      file
    );
    assert.match(source, /<(SubjectPrestigeBadge|SubjectSparkProgressBar)\b/, file);
  }
});
