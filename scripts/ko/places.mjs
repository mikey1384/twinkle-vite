// Every short phrase used in more than one file, with where: node scripts/ko/places.mjs
// One Korean word may not fit every place; fixes.json can hold "File.tsx|Build".
import { readFileSync, globSync } from 'node:fs';
import { findStrings } from './strings.mjs';
import { SKIP } from './plugin.mjs';
const phrases = JSON.parse(readFileSync('scripts/ko/phrases.json', 'utf8'));
const places = new Map();
for (const file of globSync('src/**/*.{ts,tsx}')) {
  if (SKIP.test('/' + file)) continue;
  for (const { text, kind } of findStrings(readFileSync(file, 'utf8'), file)) {
    if (text.split(' ').length > 2 || !phrases[text]) continue;
    if (!places.has(text)) places.set(text, new Set());
    places.get(text).add(file.split('/').slice(-2).join('/').replace(/(\/index)?\.tsx?$/, '') + (kind === 'same' ? '(=)' : ''));
  }
}
for (const [text, where] of [...places].sort()) if (where.size > 1) console.log(`${text}→${phrases[text]}: ${[...where].slice(0, 9).join(' ')}`);
