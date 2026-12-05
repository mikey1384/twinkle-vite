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
  const css = readFileSync(
    new URL(
      '../src/containers/ParentDashboard/parentDashboard.css',
      import.meta.url
    ),
    'utf8'
  );
  assert.equal(/(?:linear|radial|conic)-gradient\s*\(/i.test(css), false);
  assert.equal(/Fraunces|Playfair|Noto Serif/i.test(css), false);
  assert.equal(css.includes('#418ceb'), true, 'Must use Twinkle Logo Blue');
  assert.equal(
    css.includes('--pd-canvas: #f5f7fa;'),
    true,
    'Must use the cool Twinkle canvas'
  );
  assert.equal(
    /border-left\s*:/i.test(css),
    false,
    'No border-left callout stripes'
  );
});

test('ParentDashboard bilingual KO/EN copy parity, privacy/학원법 guardrails, and zero internal battery jargon', () => {
  const koKeys = Object.keys(PARENT_COPY.ko).sort();
  const enKeys = Object.keys(PARENT_COPY.en).sort();
  assert.deepEqual(koKeys, enKeys);
  assert.equal(PARENT_COPY.ko.privacyPill.includes('비공개'), true);
  assert.equal(PARENT_COPY.en.privacyPill.includes('Private'), true);
  assert.equal(PARENT_COPY.ko.planArenaExclusion.includes('Arena'), true);
  assert.equal(PARENT_COPY.en.planArenaExclusion.includes('Arena'), true);
  const serialized = JSON.stringify(PARENT_COPY);
  assert.equal(serialized.includes('✦'), false);
  // Zero internal AI battery unit math shown to parents
  assert.equal(/\b750k\b|\b2\.5M\b|\$0\.75|\$2\.50|micros/i.test(serialized), false);
});
