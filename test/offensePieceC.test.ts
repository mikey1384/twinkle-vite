import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isParentDashboardPagePath } from '../src/helpers/appAddressLinks';
import { isHandoffExemptPath } from '../src/helpers/originHandoff';
import { PARENT_COPY } from '../src/containers/ParentDashboard/copy';

test('ParentDashboard route matcher and origin handoff exemption', () => {
  assert.equal(isParentDashboardPagePath('/parent'), true);
  assert.equal(isParentDashboardPagePath('/parent/'), true);
  assert.equal(isParentDashboardPagePath('/parent/preview'), true);
  assert.equal(isParentDashboardPagePath('/parents'), false);
  assert.equal(isParentDashboardPagePath('/lumine-pass/parent'), false);
  assert.equal(isHandoffExemptPath('/parent'), true);
  assert.equal(isHandoffExemptPath('/parent/overview'), true);
});

test('ParentDashboard CSS enforces zero gradients and authentic Twinkle sans-serif (zero serif/AI cliches)', () => {
  const tokensCss = readFileSync(
    new URL('../src/styles/v6FusionTokens.css', import.meta.url),
    'utf8'
  );
  const dockCss = readFileSync(
    new URL('../src/components/Offense/offenseBetaDock.css', import.meta.url),
    'utf8'
  );
  const css = readFileSync(
    new URL(
      '../src/containers/ParentDashboard/parentDashboard.css',
      import.meta.url
    ),
    'utf8'
  );
  const combined = `${tokensCss}\n${dockCss}\n${css}`;
  assert.equal(/(?:linear|radial|conic)-gradient\s*\(/i.test(combined), false);
  assert.equal(/Fraunces|Playfair|Noto Serif/i.test(combined), false);
  assert.equal(tokensCss.includes('--v6-blue: #418ceb;'), true, 'Must define Twinkle Logo Blue token');
  assert.equal(tokensCss.includes('--v6-canvas: #f5f7fa;'), true, 'Must define the cool Twinkle canvas token');
  assert.equal(css.includes('--pd-canvas: var(--v6-canvas);'), true, 'ParentDashboard must map --pd-canvas to --v6-canvas');
  assert.equal(
    /border-left\s*:/i.test(combined),
    false,
    'No border-left callout stripes'
  );
  assert.equal(/font-style\s*:\s*italic/i.test(combined), false, 'No italic display type');
  const fontFamilies = (combined.match(/font-family\s*:[^;]+;/gi) || []).join(' ');
  assert.equal(
    /\bserif\b/i.test(fontFamilies.replace(/sans-serif/gi, '')),
    false,
    'No serif fonts'
  );
  assert.equal(combined.includes('✦'), false);
});

test('ParentDashboard V6 renders only canonical payload data (no design-preview sample strings)', () => {
  const dir = new URL('../src/containers/ParentDashboard/', import.meta.url);
  const sources = [
    'index.tsx',
    'AppCover.tsx',
    'CheerDrawer.tsx',
    'GrowthCard.tsx',
    'ExploreShowcase.tsx',
    'AdminChildSwitcher.tsx'
  ]
    .map((file) => readFileSync(new URL(file, dir), 'utf8'))
    .join('\n')
    // what parents can see: not comments, nor the helper's name
    .replace(/^\s*\/\/.*$/gm, '')
    .replaceAll('isMikeyOperator', '');
  for (const sample of [
    'SkyDash',
    'Pixel Orbit',
    'two-step equations',
    'past-tense story',
    'ratio and pattern',
    '15×15',
    'Mikey',
    'catalyst'
  ]) {
    assert.equal(sources.includes(sample), false, `sample string leaked: ${sample}`);
  }
  // Hard privacy wall: the real ReflectionStatShape renders the growth shape
  assert.equal(sources.includes('<ReflectionStatShape'), true);
  assert.equal(/(?:linear|radial|conic)-gradient\s*\(/i.test(sources), false);
  assert.equal(/<linearGradient|<radialGradient/i.test(sources), false);
});

test('ParentDashboard KO copy is formal and names 트윈클닷컴, never a bare 트윈클', () => {
  const ko = JSON.stringify(PARENT_COPY.ko);
  // 트윈클 월드 is the magazine's own name
  assert.equal(/트윈클(?!닷컴| 월드)/.test(ko), false);
  assert.equal(ko.includes('트윈클닷컴'), true);
});

test('ParentDashboard bilingual KO/EN copy parity, privacy/학원법 guardrails, and zero internal battery jargon', () => {
  const keyPaths = (obj: Record<string, unknown>, prefix = ''): string[] =>
    Object.entries(obj).flatMap(([key, value]) =>
      value && typeof value === 'object'
        ? keyPaths(value as Record<string, unknown>, `${prefix}${key}.`)
        : [`${prefix}${key}`]
    );
  assert.deepEqual(keyPaths(PARENT_COPY.ko).sort(), keyPaths(PARENT_COPY.en).sort());
  assert.equal(PARENT_COPY.ko.privacyPill.includes('비공개'), true);
  assert.equal(PARENT_COPY.en.privacyPill.includes('Private'), true);
  assert.equal(PARENT_COPY.ko.planArenaExclusion.includes('Arena'), true);
  assert.equal(PARENT_COPY.en.planArenaExclusion.includes('Arena'), true);
  const serialized = JSON.stringify(PARENT_COPY);
  assert.equal(serialized.includes('✦'), false);
  // Zero internal AI battery unit math shown to parents
  assert.equal(/\b750k\b|\b2\.5M\b|\$0\.75|\$2\.50|micros/i.test(serialized), false);
});
