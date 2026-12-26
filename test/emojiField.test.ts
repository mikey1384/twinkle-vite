import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { codesToSlots, lastLetter, slotsToCodes, SLOT_FIRST, SLOTS } from '../src/helpers/emojiField';
import { markEmoji } from '../src/helpers/standardEmojiArt';

test('an emoji of ours is one character in the box and its saved text everywhere else', () => {
  const text = `a :monster-fossil-2: b :monster-fossil-2: :redsquare-star: ${markEmoji('😂')}${markEmoji('👮‍♂️')}${markEmoji('❤️')}`;
  const shown = codesToSlots(text, true);
  assert.equal(shown.length, 'a x b x x xxx'.length);
  assert.equal(slotsToCodes(shown), text);
  assert.equal(codesToSlots('10:30:15 :monster-nope: :notreal-1:', true), '10:30:15 :monster-nope: :notreal-1:');
  assert.equal(codesToSlots(':monster-fossil-2:'), ':monster-fossil-2:', 'only where the server checks');
});

test('an emoji typed on the device is left alone', () => {
  for (const text of ['😢 😂 ❤️', '👋🏽 👨‍👩‍👧 🇺🇳 ☀']) assert.equal(codesToSlots(text, true), text);
  assert.equal(codesToSlots('😢' + markEmoji('😢')).length, 3);
});

test('the gap font covers every slot (else run scripts/build-emoji-font.py)', () => {
  const font = readFileSync(new URL('../public/fonts/twinkle-emoji-space.ttf', import.meta.url));
  let at = 0;
  for (let i = 0; i < font.readUInt16BE(4); i += 1) if (font.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') at = font.readUInt32BE(20 + i * 16);
  at += font.readUInt32BE(at + 8);
  const has = new Set<number>();
  for (let i = 0; i < font.readUInt32BE(at + 12); i += 1) {
    for (let char = font.readUInt32BE(at + 16 + i * 12); char <= font.readUInt32BE(at + 20 + i * 12); char += 1) has.add(char);
  }
  for (const char of [SLOT_FIRST, SLOT_FIRST + SLOTS - 1]) assert.ok(has.has(char));
});

test('the delete key takes a whole letter or emoji, never half of one', () => {
  const slot = String.fromCharCode(SLOT_FIRST);
  for (const last of ['d', '한', '😂', '👋🏽', '👨‍👩‍👧', '🇰🇷', slot]) assert.equal(lastLetter(`hi ${last}`), last);
  assert.equal(lastLetter(''), '');
});
