import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/ko/InKorean.tsx', import.meta.url), 'utf8');
const rule = source.match(/export function quotesSomeone\(text: string\) \{\n\s*return (\/.*\/)\.test\(text\);/)![1];
const quotes = (text: string) => new RegExp(rule.slice(1, -1)).test(text);

test('only an app line that quotes someone is marked as translated', () => {
  for (const line of [
    'shared a daily reflection',
    'printed today’s edition quoting your comment',
    "printed today's edition featuring your friend's story",
    'sparked your photo ✦'
  ])
    assert.equal(quotes(line), false, line);
  for (const line of [
    'printed today’s edition: “Santa Is Missing Five Treasures”',
    'added a new page to "The Ventel"',
    "named it 'My Land'"
  ])
    assert.equal(quotes(line), true, line);
});
