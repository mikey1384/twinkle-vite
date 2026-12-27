import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activeWritingGap,
  writingProvenance
} from '../src/helpers/hooks/useWritingProvenance';
import { isPolishableText } from '../src/helpers/writingPolish';

test('only contiguous writing intervals count, including the final submit interval', () => {
  assert.equal(activeWritingGap(null, 6000), 0);
  assert.equal(activeWritingGap(2000, 32000), 30000);
  assert.equal(activeWritingGap(2000, 32001), 0);
  const draft = writingProvenance({ activeMs: 28520, pastedChars: 0 }, 60);
  assert.deepEqual(draft, {
    typingDurationSec: 28,
    isAiPolished: false,
    isCopyPasted: false
  });
});

test('paste label requires both the absolute count and the share of final text', () => {
  const pasted = (chars: number, length: number) =>
    writingProvenance({ activeMs: 0, pastedChars: chars }, length).isCopyPasted;
  assert.equal(pasted(24, 24), false);
  assert.equal(pasted(25, 55), true);
  assert.equal(pasted(25, 56), false);
  assert.equal(pasted(45, 100), true);
});

test('Polish takes 10 to 6,000 characters, counted like the API', () => {
  assert.equal(isPolishableText('  Me neithe  '), false);
  assert.equal(isPolishableText('Me neither'), true);
  // Nine emoji are 18 UTF-16 units but nine characters to the API.
  assert.equal(isPolishableText('😀'.repeat(9)), false);
  assert.equal(isPolishableText('😀'.repeat(6000)), true);
  assert.equal(isPolishableText('a'.repeat(6001)), false);
});
