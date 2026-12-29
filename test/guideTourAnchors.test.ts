import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import {
  TWINKLE_GUIDE_TARGET_IDS,
  sanitizeGuideTourRoute,
  sanitizeSafeTwinkleRoute
} from '../src/helpers/guideSpotlight';
import { normalizeGuideTourSteps } from '../src/helpers/guideTour';

test('every spot a tour can point at is really on a page', () => {
  const files = execFileSync('grep', ['-rl', 'twinkle-guide\\|TwinkleGuide\\|guideTarget', 'src'], { encoding: 'utf8' })
    .trim()
    .split('\n')
    .filter((file) => !file.endsWith('helpers/guideSpotlight.ts'));
  const source = files.map((file) => readFileSync(file, 'utf8')).join('\n');
  for (const id of TWINKLE_GUIDE_TARGET_IDS) {
    assert.match(source, new RegExp(`['"]${id}['"]`), id);
  }
});

test('a tour may show Settings, Trade and Friends; a card’s own page step may not', () => {
  for (const path of ['/settings', '/trade', '/friends', '/chat/vocabulary']) {
    assert.equal(sanitizeGuideTourRoute(path), path);
    assert.equal(sanitizeSafeTwinkleRoute(path), null);
  }
  for (const path of ['/settings?x=1', '/chat/123', '/management', '//trade', '/users/@me']) {
    assert.equal(sanitizeGuideTourRoute(path), null, path);
  }
  assert.equal(
    normalizeGuideTourSteps([
      { target: 'ai-energy-battery', caption: 'Your Energy', navigateTo: '/' },
      { target: 'settings-donor-license', caption: 'Donate here', navigateTo: '/settings' }
    ])?.length,
    2
  );
});

const API = [process.env.TWINKLE_API_ROOT, '../api', '../twinkle-api']
  .map((root) => `${root}/helpers/ai/websiteAgent/guideTargets.ts`)
  .find((file) => existsSync(file));

test('the website and twinkle-api list the same spots', { skip: !API }, () => {
  const text = readFileSync(API!, 'utf8');
  const ids = text
    .slice(text.indexOf('TWINKLE_GUIDE_TARGET_IDS = ['), text.indexOf('] as const'))
    .match(/'[a-z0-9-]+'/g)!
    .map((id) => id.slice(1, -1));
  assert.deepEqual([...TWINKLE_GUIDE_TARGET_IDS], ids);
});
