// node scripts/ko/list.mjs <out.json>: every phrase the interface shows, with
// where it is used. Phrases already in scripts/ko/phrases.json are marked done.
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { findStrings } from './strings.mjs';
import { SKIP } from './plugin.mjs';
const root = process.cwd();
const done = existsSync('scripts/ko/phrases.json') ? JSON.parse(readFileSync('scripts/ko/phrases.json', 'utf8')) : {};
const all = new Map();
for (const name of readdirSync('src', { recursive: true })) {
  const path = join(root, 'src', name);
  if (!/\.tsx?$/.test(path) || SKIP.test(path)) continue;
  const code = readFileSync(path, 'utf8');
  for (const s of findStrings(code, path).filter((s) => s.kind !== 'locale')) {
    const entry = all.get(s.text) || { text: s.text, done: Object.hasOwn(done, s.text), places: [] };
    if (entry.places.length < 3) entry.places.push({
      file: relative(join(root, 'src'), path), line: code.slice(0, s.start).split('\n').length,
      ...(s.gaps?.length ? { gaps: s.gaps.map((g) => g.code.replace(/\s+/g, ' ').slice(0, 90)) } : {}),
      near: code.slice(Math.max(0, s.start - 90), s.start).replace(/\s+/g, ' ')
    });
    all.set(s.text, entry);
  }
}
const out = [...all.values()];
writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length, 'phrases,', out.filter((p) => !p.done).length, 'to translate,', out.filter((p) => /\{\d/.test(p.text)).length, 'with gaps');
