import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// On phones the whole chat is one strip that members swipe sideways. A panel
// limited to pan-y kills that swipe wherever its content does not scroll by
// itself, such as the input bar and the header.
test('chat panels let a sideways swipe move the strip', () => {
  for (const file of [
    'containers.ts',
    'Body/index.tsx',
    'LeftMenu/Layout.tsx',
    'LeftMenu/Channels/index.tsx'
  ]) {
    const source = readFileSync(
      new URL(`../src/containers/Chat/${file}`, import.meta.url),
      'utf8'
    );
    assert.match(source, /touch-action: pan-x pan-y;/, file);
    assert.doesNotMatch(source, /touch-action: pan-y;/, file);
  }
});
