// Phrases on screen that have no Korean yet: node scripts/ko/missing.mjs
import { readFileSync, globSync } from 'node:fs';
import { findStrings } from './strings.mjs';
import { SKIP } from './plugin.mjs';
const phrases = JSON.parse(readFileSync('scripts/ko/phrases.json', 'utf8'));
const missing = {};
for (const file of globSync('src/**/*.{ts,tsx}')) {
  if (SKIP.test('/' + file)) continue;
  for (const { text: words, within } of findStrings(readFileSync(file, 'utf8'), file).filter((s) => s.kind !== 'locale')) {
    const text = within ? `${within}|${words}` : words;
    if (!Object.hasOwn(phrases, text)) (missing[text] ||= file);
  }
}
console.log(Object.entries(missing).map(([a, b]) => `${a}   [${b}]`).join('\n'));
