import assert from 'node:assert/strict';
import test from 'node:test';
import { placePanel, type Box } from '../src/components/Emoji/placePanel';

const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, right: left + width, bottom: top + height });
const hits = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

function place(top: number, [w, h]: number[], { left = 300, fieldWidth = 600, fieldHeight = 120, last = null as any } = {}) {
  const field = box(left, top, fieldWidth, fieldHeight);
  const post = box(field.right - 80, field.bottom + 8, 80, 36);
  const found = placePanel({
    view: { left: 8, top: 8, right: w - 8, bottom: h - 8 },
    anchor: box(field.right - 42, field.bottom - 41, 40, 40),
    field, buttons: [post, box(left, field.bottom + 8, 40, 36)], width: 372, height: 360, last
  });
  return { found, field, post, panel: found && box(found.left, found.top, 372, Math.min(360, found.room)) };
}

test('the emoji panel clears the text box and Post and stays on screen', () => {
  for (const [w, h] of [[1280, 800], [1440, 900], [1024, 768], [1280, 520]]) for (let top = 10; top < h - 180; top += 10) {
    const { panel, field, post } = place(top, [w, h]);
    assert.ok(panel, `${w}x${h} at ${top}`);
    assert.ok(!hits(panel, field) && !hits(panel, post), `${w}x${h} at ${top}`);
    assert.ok(panel.left >= 8 && panel.top >= 8 && panel.right <= w - 8 && panel.bottom <= h - 8, `${w}x${h} at ${top}`);
  }
});

test('it stays on its side while the text box grows', () => {
  const first = place(200, [1280, 800]).found;
  const second = place(200, [1280, 800], { fieldHeight: 180, last: first }).found;
  assert.equal(second?.side, first?.side);
  assert.equal(second?.left, first?.left);
});

test('a text box that fills the window leaves nowhere clear', () => {
  assert.equal(place(10, [1280, 520], { left: 20, fieldWidth: 1240, fieldHeight: 490 }).found, null);
});
