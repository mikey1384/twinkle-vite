import assert from 'node:assert/strict';
import test from 'node:test';
import { isAllowedFeatureHealthEvent } from '../src/helpers/featureHealthBeacon';
import { readerKind } from '../src/helpers/koreanCounts';

test('Korean site counts say what kind of reader it was, never which one', () => {
  assert.equal(readerKind(77, 'supermod'), 'teacher');
  assert.equal(readerKind(77, null, 'parent'), 'parent');
  assert.equal(readerKind(77), 'student');
  // Mikey's own visits never look like a teacher's
  assert.equal(readerKind(5, 'supermod'), 'mikey');
  assert.equal(readerKind(263, null), 'mikey');
  for (const step of ['day_ko', 'to_english', 'post_korean', 'post_original', 'post_failed'])
    assert.ok(isAllowedFeatureHealthEvent('korean_site', step));
  assert.ok(isAllowedFeatureHealthEvent('guide', 'opened'));
});
