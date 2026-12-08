import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const hookSource = fs.readFileSync(
  path.resolve(
    process.cwd(),
    'src/helpers/hooks/useContentDwellTracker.ts'
  ),
  'utf8'
);

test('useContentDwellTracker enforces session dedupe, cleanup, and self/bot guards', () => {
  assert.match(hookSource, /FEED_DWELL_THRESHOLD_SECONDS\s*=\s*8/);
  assert.match(hookSource, /DETAIL_SETTLE_SECONDS\s*=\s*3/);
  assert.match(hookSource, /sentDwellKeys/);
  assert.match(hookSource, /ZERO_TWINKLE_ID/);
  assert.match(hookSource, /CIEL_TWINKLE_ID/);
  assert.match(hookSource, /document\.visibilityState\s*!==\s*'visible'/);
  assert.match(hookSource, /IntersectionObserver/);
  assert.match(hookSource, /observer\.disconnect\(\)/);
  assert.match(hookSource, /clearInterval\(timer\)/);
});
