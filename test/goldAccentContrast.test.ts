import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const theme = readFileSync(new URL('../src/theme/index.ts', import.meta.url), 'utf8');

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const value = parseInt(hex.slice(i, i + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

test('text on gold buttons is readable at rest, on hover and pressed', () => {
  const gold = theme.match(/\n  gold: \{\n    accent:[\s\S]*?\n  \}/)?.[0] || '';
  const pick = (key: string) => gold.match(new RegExp(`\\b${key}: '(#[0-9a-f]{6})'`))?.[1] || '';
  for (const state of ['accent', 'hover', 'press']) {
    const [light, dark] = [luminance(pick(state)), luminance(pick('fg'))].sort((a, b) => b - a);
    assert.ok((light + 0.05) / (dark + 0.05) >= 4.5, state);
  }
});
