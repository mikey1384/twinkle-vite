import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import bundleHelpers from './helpers/bundleSource.cjs';

const { bundleSource, srcDir } = bundleHelpers;
const badgeModule = bundleSource('components/SubjectPrestigeBadge.tsx');
const {
  SUBJECT_PRESTIGE_MAX_LEVEL,
  SubjectSparkProgressBar,
  getSubjectPrestigeTooltip,
  getSubjectSparkProgressFill,
  getSubjectSparkTier,
  normalizePrestigeLevel
} = badgeModule;
const SubjectPrestigeBadge = badgeModule.default;

test('normalizePrestigeLevel spans 0..100 and clamps above 100', () => {
  assert.equal(SUBJECT_PRESTIGE_MAX_LEVEL, 100);
  for (const value of [undefined, null, NaN, -5, 0, 0.9]) {
    assert.equal(normalizePrestigeLevel(value), 0);
  }
  assert.equal(normalizePrestigeLevel(1), 1);
  assert.equal(normalizePrestigeLevel(57.8), 57);
  assert.equal(normalizePrestigeLevel(100), 100);
  assert.equal(normalizePrestigeLevel(101), 100);
  assert.equal(normalizePrestigeLevel(255), 100);
});

test('all 8 tier boundaries', () => {
  const expected: [number, number, string][] = [
    [1, 1, 'Warm Bronze'],
    [9, 1, 'Warm Bronze'],
    [10, 2, 'Emerald'],
    [19, 2, 'Emerald'],
    [20, 3, 'Sapphire'],
    [34, 3, 'Sapphire'],
    [35, 4, 'Royal Amethyst'],
    [49, 4, 'Royal Amethyst'],
    [50, 5, 'Legendary Gold'],
    [69, 5, 'Legendary Gold'],
    [70, 6, 'Astral Ruby'],
    [89, 6, 'Astral Ruby'],
    [90, 7, 'Platinum Starlight'],
    [99, 7, 'Platinum Starlight'],
    [100, 8, 'Sovereign'],
    [140, 8, 'Sovereign']
  ];
  for (const [level, tierIndex, tierName] of expected) {
    const tier = getSubjectSparkTier(level);
    assert.equal(tier.tierIndex, tierIndex, `Lv.${level}`);
    assert.equal(tier.tierName, tierName, `Lv.${level}`);
    assert.ok(tier.palette.background && tier.palette.gem, `Lv.${level}`);
    const html = renderToStaticMarkup(
      React.createElement(SubjectPrestigeBadge, { level })
    );
    assert.match(html, new RegExp(`data-tier="${tierIndex}"`), `Lv.${level}`);
  }
  assert.deepEqual(getSubjectSparkTier(0), {
    tierIndex: 0,
    tierName: '',
    palette: null
  });
  assert.equal(getSubjectSparkTier(1).palette.background, '#fff4e6');
  assert.equal(getSubjectSparkTier(10).palette.border, '#47b881');
  assert.equal(getSubjectSparkTier(100).palette.background, '#1e2438');
  assert.equal(getSubjectSparkTier(100).palette.border, '#eab308');
  assert.equal(getSubjectSparkTier(100).palette.ink, '#fef9c3');
});

test('glint only on Platinum Starlight and Sovereign; crown only on Lv.100', () => {
  const render = (level: number) =>
    renderToStaticMarkup(React.createElement(SubjectPrestigeBadge, { level }));
  assert.doesNotMatch(render(89), /data-glint/);
  assert.match(render(90), /data-glint="true"/);
  assert.match(render(100), /data-glint="true"/);
  assert.equal((render(99).match(/<svg/g) || []).length, 1);
  assert.equal((render(100).match(/<svg/g) || []).length, 2);
});

test('tooltip formatting', () => {
  assert.equal(getSubjectPrestigeTooltip({ level: 0 }), '');
  assert.equal(
    getSubjectPrestigeTooltip({
      level: 4,
      sparkPoints: 32,
      sparkLevelMin: 34,
      sparkNextLevelAt: 38
    }),
    'Spark Lv.4 (Warm Bronze) · 32 / 38 Spark to Lv.5 · Mini-forum perks unlock at Lv.10'
  );
  assert.equal(
    getSubjectPrestigeTooltip({
      level: 12,
      sparkPoints: 1210,
      sparkLevelMin: 1200,
      sparkNextLevelAt: 1250
    }),
    'Spark Lv.12 (Emerald) · 1,210 / 1,250 Spark to Lv.13'
  );
  assert.equal(
    getSubjectPrestigeTooltip({ level: 9, sparkPoints: 140 }),
    'Spark Lv.9 (Warm Bronze) · 140 Spark · Mini-forum perks unlock at Lv.10'
  );
  assert.equal(
    getSubjectPrestigeTooltip({
      level: 100,
      sparkPoints: 31000,
      sparkLevelMin: 30000,
      sparkNextLevelAt: null
    }),
    'Spark Lv.100 (Sovereign) · Max Level'
  );
  assert.equal(
    getSubjectPrestigeTooltip({ level: 180 }),
    'Spark Lv.100 (Sovereign) · Max Level'
  );
});

test('progress fill math', () => {
  const fill = (props: Record<string, unknown>) =>
    getSubjectSparkProgressFill(props);
  assert.equal(
    fill({ level: 4, sparkPoints: 32, sparkLevelMin: 24, sparkNextLevelAt: 40 }),
    0.5
  );
  assert.equal(
    fill({ level: 4, sparkPoints: 24, sparkLevelMin: 24, sparkNextLevelAt: 40 }),
    0
  );
  assert.equal(
    fill({ level: 4, sparkPoints: 99, sparkLevelMin: 24, sparkNextLevelAt: 40 }),
    1,
    'clamped at full'
  );
  assert.equal(
    fill({ level: 4, sparkPoints: 10, sparkLevelMin: 24, sparkNextLevelAt: 40 }),
    0,
    'clamped at empty'
  );
  assert.equal(fill({ level: 4, sparkPoints: 20 }), 0, 'no next level → empty');
  assert.equal(
    fill({ level: 100, sparkPoints: 31000, sparkNextLevelAt: null }),
    1,
    'Lv.100 is full'
  );
  assert.equal(
    fill({ level: 1, sparkPoints: 9, sparkNextLevelAt: 14 }),
    0,
    'missing floor → no progress'
  );
  assert.equal(
    fill({ level: 4, sparkPoints: 30, sparkLevelMin: 40, sparkNextLevelAt: 40 }),
    0,
    'inverted bounds → no progress'
  );
  assert.equal(
    fill({ level: 4, sparkPoints: null, sparkLevelMin: 0, sparkNextLevelAt: 36 }),
    0,
    'null points are missing, not 0'
  );
});

test('SubjectSparkProgressBar: hidden at Lv.0, bar + count, Max Level at Lv.100', () => {
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(React.createElement(SubjectSparkProgressBar, props));
  assert.equal(render({ level: 0, sparkPoints: 4, sparkNextLevelAt: 6 }), '');
  const mid = render({
    level: 4,
    sparkPoints: 32,
    sparkLevelMin: 24,
    sparkNextLevelAt: 40
  });
  assert.match(mid, /data-testid="subject-spark-progress"/);
  assert.match(mid, /Spark Lv\.4</);
  assert.match(mid, /aria-valuenow="50"/);
  assert.match(mid, /width:50\.0%/);
  assert.match(mid, />32 \/ 40 Spark</);
  assert.match(mid, /Next tier: Emerald at Lv\.10/);
  const max = render({ level: 100, sparkPoints: 31000, sparkNextLevelAt: null });
  assert.match(max, />Max Level</);
  assert.match(max, /width:100\.0%/);
  const legacy = render({ level: 3 });
  assert.doesNotMatch(legacy, /subject-spark-progress/, 'no data → badge only');
  assert.match(legacy, /Spark Lv\.3</);
});

test('no surface hardcodes the old Lv.1–5 cap', () => {
  for (const file of [
    'components/SubjectPrestigeBadge.tsx',
    'components/Notification/MainFeeds/RewardsVault/RevealModal.tsx',
    'components/Notification/MainFeeds/RewardItem/index.tsx',
    'containers/Home/Stories/Featured/Spotlight.tsx',
    'containers/Home/Stories/FeedCard/Body/index.tsx',
    'containers/Explore/Discover/index.tsx',
    'containers/Explore/Subjects/SubjectCardGrid.tsx',
    'components/Subjects/SubjectPanel.tsx'
  ]) {
    const source = readFileSync(path.join(srcDir, file), 'utf8');
    assert.doesNotMatch(source, /Lv\.1[–-]5\b/, file);
    assert.doesNotMatch(source, /prestigeLevel\)?\s*(<=|>=|===)\s*5\b/, file);
  }
});

test('the progress bar lives only on /subjects/:id; lists and feed cards stay badge-only', () => {
  const content = readFileSync(
    path.join(
      srcDir,
      'components/ContentPanel/Body/MainContent/ContentDisplay/Content.tsx'
    ),
    'utf8'
  );
  assert.match(content, /<SubjectSparkProgressBar/);
  assert.match(content, /contentType === 'subject'/);
  for (const file of [
    // Video and Link subject lists render SubjectPanel
    'components/Subjects/SubjectPanel.tsx',
    'containers/Home/Stories/FeedCard/Body/index.tsx'
  ]) {
    const source = readFileSync(path.join(srcDir, file), 'utf8');
    assert.doesNotMatch(source, /SubjectSparkProgressBar/, file);
    assert.match(source, /<SubjectPrestigeBadge\b/, file);
  }
});

test('incomplete or inconsistent bounds below Lv.100 fall back to the badge', () => {
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(React.createElement(SubjectSparkProgressBar, props));
  const cases: [string, Record<string, unknown>][] = [
    ['missing sparkPoints', { level: 4, sparkLevelMin: 24, sparkNextLevelAt: 36 }],
    ['null sparkPoints', { level: 4, sparkPoints: null, sparkLevelMin: 24, sparkNextLevelAt: 36 }],
    ['missing sparkLevelMin', { level: 4, sparkPoints: 30, sparkNextLevelAt: 36 }],
    ['missing sparkNextLevelAt', { level: 4, sparkPoints: 30, sparkLevelMin: 24 }],
    ['inverted bounds', { level: 4, sparkPoints: 10, sparkLevelMin: 24, sparkNextLevelAt: 9 }],
    ['equal bounds', { level: 4, sparkPoints: 10, sparkLevelMin: 24, sparkNextLevelAt: 24 }],
    ['NaN points', { level: 4, sparkPoints: NaN, sparkLevelMin: 24, sparkNextLevelAt: 36 }],
    ['negative floor', { level: 4, sparkPoints: 10, sparkLevelMin: -1, sparkNextLevelAt: 36 }],
    ['legacy commenters only', { level: 4, qualifiedCommenters: 10, sparkLevelMin: 0, sparkNextLevelAt: 9 }]
  ];
  for (const [name, props] of cases) {
    const html = render(props);
    assert.doesNotMatch(html, /subject-spark-progress/, name);
    assert.doesNotMatch(html, /role="progressbar"/, name);
    assert.doesNotMatch(html, /aria-valuenow/, name);
    assert.doesNotMatch(html, /\d+ \/ \d+ Spark/, name);
    assert.match(html, /Spark Lv\.4</, name);
  }
  assert.equal(
    getSubjectPrestigeTooltip({ level: 4, sparkPoints: null, sparkLevelMin: 0, sparkNextLevelAt: 36 }),
    'Spark Lv.4 (Warm Bronze) · Mini-forum perks unlock at Lv.10'
  );
  assert.equal(
    getSubjectPrestigeTooltip({ level: 4, qualifiedCommenters: 10, sparkLevelMin: 0, sparkNextLevelAt: 9 }),
    'Spark Lv.4 (Warm Bronze) · Mini-forum perks unlock at Lv.10'
  );
});

test('Lv.99 at 29,999 / 30,000 never announces 100%', () => {
  const render = (props: Record<string, unknown>) =>
    renderToStaticMarkup(React.createElement(SubjectSparkProgressBar, props));
  const almost = render({
    level: 99,
    sparkPoints: 29999,
    sparkLevelMin: 29500,
    sparkNextLevelAt: 30000
  });
  assert.match(almost, /aria-valuenow="99"/);
  assert.match(
    almost,
    /aria-valuetext="29,999 of 30,000 Spark points to Lv\.100"/
  );
  assert.match(almost, />29,999 \/ 30,000 Spark</);
  const reached = render({
    level: 99,
    sparkPoints: 30000,
    sparkLevelMin: 29500,
    sparkNextLevelAt: 30000
  });
  assert.match(reached, /aria-valuenow="100"/);
  const max = render({ level: 100, sparkPoints: 31000, sparkNextLevelAt: null });
  assert.match(max, /aria-valuenow="100"/);
  assert.match(max, /aria-valuetext="Lv\.100 Max Level"/);
});

test('progress fills reach 3:1 against the white track on every tier', () => {
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  for (const level of [1, 10, 20, 35, 50, 70, 90, 100]) {
    const { fill } = getSubjectSparkTier(level).palette;
    const ratio = 1.05 / (luminance(fill) + 0.05);
    assert.ok(ratio >= 3, `Lv.${level} fill ${fill} is ${ratio.toFixed(2)}:1`);
  }
  const source = readFileSync(path.join(srcDir, 'components/SubjectPrestigeBadge.tsx'), 'utf8');
  assert.match(source, /'--prestige-fill': palette\.fill/);
  assert.match(source, /color: var\(--tw-ink, #1f2937\)/);
});
