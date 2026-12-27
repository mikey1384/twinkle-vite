import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { XP_FRAMES } from '../src/components/Avatar/frames';
import { cardGlowStyle, FRAME_ART } from '../src/components/Avatar/frameArt';

// Width and height from a WebP that carries transparency (its VP8X header).
function readPicture(name: string) {
  const file = readFileSync(`public/img/xp-frames/${name}.webp`);
  assert.equal(file.toString('latin1', 12, 16), 'VP8X', `${name} has no alpha`);
  return {
    bytes: file.length,
    width: file.readUIntLE(24, 3) + 1,
    ratio: (file.readUIntLE(24, 3) + 1) / (file.readUIntLE(27, 3) + 1)
  };
}

const XP_KEYS = XP_FRAMES.map((frame) => frame.key);
const AI_KEYS = ['zero', 'ciel', 'lumine'] as const;

test('every frame has its four paintings, light and in proportion', () => {
  assert.deepEqual(Object.keys(FRAME_ART), [...XP_KEYS, ...AI_KEYS]);
  for (const key of [...XP_KEYS, ...AI_KEYS]) {
    const { full, small } = FRAME_ART[key].painted;
    for (const [name, place, limit] of [
      [`${key}-640`, full, 110_000],
      [`${key}-320`, full, 40_000],
      [`${key}-small`, small, 15_000],
      [`${key}-small-400`, small, 45_000]
    ] as const) {
      const picture = readPicture(name);
      assert.ok(picture.bytes < limit, `${name} is ${picture.bytes} bytes`);
      // The page tells the browser these widths, so it can pick a file.
      const width = Number(name.match(/\d+$/)?.[0]);
      if (width) assert.equal(picture.width, width, name);
      assert.ok(
        Math.abs(picture.ratio - place.width / place.height) < 0.02,
        `${name} would be stretched`
      );
    }
  }
});

test('every XP frame has its two pixel drawings, in proportion', () => {
  for (const { key } of XP_FRAMES) {
    const { full, small } = FRAME_ART[key].pixel;
    for (const [name, place] of [
      [key, full],
      [`${key}-small`, small]
    ] as const) {
      const file = readFileSync(`public/img/xp-frames/${name}.png`);
      const ratio = file.readUInt32BE(16) / file.readUInt32BE(20);
      assert.ok(
        Math.abs(ratio - place.width / place.height) < 0.02,
        `${name} would be stretched`
      );
    }
  }
});

test('an AI member’s frame stays clear of the name beside the picture', () => {
  for (const key of AI_KEYS) {
    const { full, small } = FRAME_ART[key].painted;
    assert.ok(full.left + full.width <= 130, `${key} is too wide`);
    assert.ok(small.left + small.width <= 115, `${key} is too wide when small`);
  }
});

test('a frame stays clear of the name beside the picture', () => {
  for (const { key } of XP_FRAMES) {
    const { full, small } = FRAME_ART[key].painted;
    const pixelSmall = FRAME_ART[key].pixel.small;
    // The room the profile page and the chat member list leave on the right.
    assert.ok(full.left + full.width <= 130, `${key} is too wide`);
    assert.ok(small.left + small.width <= 115, `${key} is too wide when small`);
    assert.ok(pixelSmall.left + pixelSmall.width <= 115, `${key} pixel small`);
  }
});

test('only the Platinum frame lights up its owner’s profile card', () => {
  for (const key of [...XP_KEYS, ...AI_KEYS]) {
    assert.equal(Boolean(cardGlowStyle(key)), key === 'platinum', key);
  }
  const lit = cardGlowStyle('platinum');
  assert.equal(lit?.boxSizing, 'content-box');
  assert.ok(String(lit?.background).includes(FRAME_ART.platinum.card!.metal));
  assert.ok(String(lit?.boxShadow).includes(FRAME_ART.platinum.card!.halo));
  assert.equal(cardGlowStyle(null), null);
  assert.equal(cardGlowStyle(undefined), null);
});
