// Word Monster blink/yawn/peek must keep the monster's own eye count (12-10).
// A 1-eyed monster used to sprout two eyes when it blinked, and 3/4/5-eyed
// monsters collapsed to two, because every closed face stamped CLOSED_EYES.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CX, EYES, CLOSED_EYES, type EyeRect } from '../src/components/WordMonster/kit';
import {
  faceEyeCells,
  generateMonster,
  recipeFor,
  type Cell,
  type MonsterFace
} from '../src/components/WordMonster/generator';

const FY = 10;
const lidCells = (eyes: number, face: MonsterFace) =>
  faceEyeCells({ eyes, angry: false }, face, FY).filter((c) => c.k === 'k');
const key = (c: { x: number; y: number }) => `${c.x},${c.y}`;
const keySet = (cells: Cell[]) => new Set(cells.map(key));
const inRect = (c: Cell, e: EyeRect) =>
  c.x >= CX + e.x && c.x < CX + e.x + e.w && c.y >= FY + e.y && c.y < FY + e.y + e.h;

/** 8-connected groups of cells */
function components(cells: Cell[]): Cell[][] {
  const byKey = new Map(cells.map((c) => [key(c), c]));
  const seen = new Set<string>();
  const groups: Cell[][] = [];
  for (const start of byKey.values()) {
    if (seen.has(key(start))) continue;
    const group: Cell[] = [];
    const queue = [start];
    seen.add(key(start));
    while (queue.length) {
      const c = queue.pop()!;
      group.push(c);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n = byKey.get(key({ x: c.x + dx, y: c.y + dy }));
          if (n && !seen.has(key(n))) {
            seen.add(key(n));
            queue.push(n);
          }
        }
      }
    }
    groups.push(group);
  }
  return groups;
}

/** expected shut lid for one eye rect */
function expectedLid(e: EyeRect): Set<string> {
  const x = CX + e.x;
  const mid = FY + e.y + Math.floor(e.h / 2);
  const out: Cell[] = [];
  if (e.w >= 4) {
    out.push({ x, y: mid, k: 'k' }, { x: x + e.w - 1, y: mid, k: 'k' });
    for (let i = x + 1; i <= x + e.w - 2; i++) out.push({ x: i, y: mid + 1, k: 'k' });
  } else {
    for (let i = x; i < x + e.w; i++) out.push({ x: i, y: mid, k: 'k' });
  }
  return keySet(out);
}

function closedEyesSprite(): Set<string> {
  const out: Cell[] = [];
  CLOSED_EYES.rows.forEach((row, cy) => {
    for (let cx = 0; cx < row.length; cx++) {
      if (row[cx] !== '.') out.push({ x: CX + cx - CLOSED_EYES.ax, y: FY + cy - CLOSED_EYES.ay, k: row[cx] });
    }
  });
  return keySet(out);
}

for (const face of ['closed', 'yawn'] as const) {
  test(`1-eyed monster ${face}: one connected lid inside its single eye`, () => {
    const cells = lidCells(1, face);
    const [eye] = EYES[1].eyes;
    assert.ok(cells.length > 0);
    assert.equal(components(cells).length, 1, 'exactly one closed eye');
    for (const c of cells) assert.ok(inRect(c, eye), `lid pixel ${key(c)} outside the eye rect`);
    const xs = cells.map((c) => c.x);
    assert.equal(Math.min(...xs), CX + eye.x);
    assert.equal(Math.max(...xs), CX + eye.x + eye.w - 1);
    assert.deepEqual(keySet(cells), expectedLid(eye));
  });

  test(`2-eyed monster ${face} matches the classic CLOSED_EYES pixels`, () => {
    assert.deepEqual(keySet(lidCells(2, face)), closedEyesSprite());
  });

  for (const n of [3, 4, 5]) {
    test(`${n}-eyed monster ${face}: one lid per eye, each in its own rect`, () => {
      const cells = lidCells(n, face);
      const eyes = EYES[n].eyes;
      const groups = components(cells);
      assert.equal(groups.length, eyes.length, `${n} closed eyes`);
      const expected = new Set<string>();
      for (const e of eyes) for (const k of expectedLid(e)) expected.add(k);
      assert.deepEqual(keySet(cells), expected);
      for (const g of groups) {
        const owners = eyes.filter((e) => g.every((c) => inRect(c, e)));
        assert.equal(owners.length, 1, 'each lid sits inside exactly one eye rect');
      }
    });
  }
}

for (const n of [1, 2, 3, 4, 5]) {
  test(`${n}-eyed monster peek: other eyes shut in their own rects, biggest eye half open`, () => {
    const eyes = EYES[n].eyes;
    const peeking = eyes.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
    const cells = faceEyeCells({ eyes: n, angry: false }, 'peek', FY);
    const all = keySet(cells);
    const others = eyes.filter((e) => e !== peeking);
    for (const e of others) for (const k of expectedLid(e)) assert.ok(all.has(k), `missing shut lid ${k}`);
    // nothing drawn outside the eyes (the peeking eye's ring may sit one pixel out)
    for (const c of cells) {
      const ok =
        others.some((e) => inRect(c, e)) ||
        (c.x >= CX + peeking.x - 1 && c.x <= CX + peeking.x + peeking.w && c.y >= FY + peeking.y && c.y <= FY + peeking.y + peeking.h);
      assert.ok(ok, `stray pixel ${key(c)}`);
    }
    // the open part shows white/pupil only below the lid line
    const lid = FY + peeking.y + Math.floor(peeking.h / 2);
    const open = cells.filter((c) => c.k !== 'k');
    assert.ok(open.length > 0);
    for (const c of open) assert.ok(c.y > lid);
    if (n !== 2) assert.notDeepEqual(all, new Set([...all, ...closedEyesSprite()]), 'no 2-eye stamp');
  });
}

test('0-eyed (Asleep) monster still uses CLOSED_EYES for every face', () => {
  for (const face of ['open', 'closed', 'yawn', 'peek'] as const) {
    assert.deepEqual(keySet(faceEyeCells({ eyes: 0, angry: false }, face, FY)), closedEyesSprite());
  }
});

test('generated monsters blink with their own eye count', () => {
  for (const [word, n] of [['zzz', 0], ['cat', 1], ['tiger', 2], ['banana', 3], ['avocado', 4], ['education', 5]] as const) {
    assert.equal(recipeFor(word, 1).eyes, n, word);
    const m = generateMonster(word, 1);
    assert.equal(m.frames.blink.length, m.frames.idle[0].length);
    if (n > 0) assert.notDeepEqual(m.frames.blink, m.frames.idle[0], `${word} blink differs from open`);
  }
});
