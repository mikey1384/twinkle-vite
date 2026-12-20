import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateAppFrameKeyboard,
  getDriftedScrollPositions,
  watchRuntimeViewport
} from '../src/containers/Build/PreviewPanel/helpers/appFrameKeyboard';

// A phone page 800 px tall with the app frame filling y 60..800.
const base = {
  editing: true,
  layoutHeight: 800,
  visualViewportHeight: 800,
  visualViewportOffsetTop: 0,
  visualViewportScale: 1,
  frameTop: 60,
  frameBottom: 800,
  frameCssHeight: 740
};

test('no keyboard information while no text field in the app has focus', () => {
  assert.deepEqual(
    calculateAppFrameKeyboard({ ...base, editing: false, visualViewportHeight: 450 }),
    { open: false, height: 0 }
  );
  assert.deepEqual(calculateAppFrameKeyboard(base), { open: false, height: 0 });
});

test('reports the part of the frame below the visible bottom edge', () => {
  assert.deepEqual(
    calculateAppFrameKeyboard({ ...base, visualViewportHeight: 450 }),
    { open: true, height: 350 }
  );
});

test('counts the browser pan to the focused field once, not as more keyboard', () => {
  // iOS panned the visual viewport down 150 px to show the field: the frame
  // now has 200 px under the keyboard, not 350.
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 450,
      visualViewportOffsetTop: 150
    }),
    { open: true, height: 200 }
  );
  // Panned all the way: open, but nothing of the frame is covered.
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 450,
      visualViewportOffsetTop: 350
    }),
    { open: true, height: 0 }
  );
  // A collapsing browser toolbar shrinks the visual viewport a little: not a
  // keyboard.
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 720,
      visualViewportOffsetTop: 80
    }),
    { open: false, height: 0 }
  );
});

test('converts to the app frame CSS px and stays inside the frame', () => {
  // A frame drawn at half size: 350 page px is 700 app px.
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 450,
      frameCssHeight: 1480
    }),
    { open: true, height: 700 }
  );
  // A small frame high on the page above the keyboard is not covered.
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 450,
      frameTop: 100,
      frameBottom: 400,
      frameCssHeight: 300
    }),
    { open: true, height: 0 }
  );
});

test('pinch zoom is not a keyboard', () => {
  assert.deepEqual(
    calculateAppFrameKeyboard({
      ...base,
      visualViewportHeight: 400,
      visualViewportScale: 2
    }),
    { open: false, height: 0 }
  );
});

test('restores only the positions the keyboard moved', () => {
  const positions = new Map([
    ['window', { left: 0, top: 380 }],
    ['feed', { left: 0, top: 1200.5 }],
    ['gone', null]
  ]);
  const drifted = getDriftedScrollPositions(
    [
      { target: 'window', left: 0, top: 0 },
      { target: 'feed', left: 0, top: 1200 },
      { target: 'gone', left: 0, top: 10 }
    ],
    (target: string) => positions.get(target) || null
  );
  assert.deepEqual(
    drifted.map((position) => position.target),
    ['window']
  );
});

function runtimePhone() {
  const frames = new Map<number, FrameRequestCallback>();
  const scrolls: number[][] = [];
  const viewport = Object.assign(new EventTarget(), {
    height: 688, scale: 1, offsetTop: 0
  });
  const doc = Object.assign(new EventTarget(), {
    documentElement: { clientHeight: 688 }, hidden: false
  });
  let next = 0;
  const host = Object.assign(new EventTarget(), {
    document: doc,
    visualViewport: viewport,
    navigator: { maxTouchPoints: 5 },
    scrollX: 0,
    scrollY: 12,
    requestAnimationFrame(cb: FrameRequestCallback) {
      frames.set(++next, cb);
      return next;
    },
    cancelAnimationFrame(id: number) { frames.delete(id); },
    scrollTo(x: number, y: number) {
      scrolls.push([x, y]);
      viewport.dispatchEvent(new Event('scroll'));
    }
  });
  const flush = () => {
    for (const [id, cb] of [...frames]) {
      frames.delete(id);
      cb(0);
    }
  };
  const stop = watchRuntimeViewport(host as unknown as Window);
  return { host, viewport, doc, frames, scrolls, flush, stop };
}

test('fixed game recovers late pan after the input blurred, without resetting host scroll', () => {
  const h = runtimePhone();
  h.viewport.offsetTop = 176;
  h.viewport.height = 392;
  h.flush();
  assert.equal(h.scrolls.length, 0);
  h.viewport.height = 688;
  h.viewport.dispatchEvent(new Event('resize'));
  h.viewport.dispatchEvent(new Event('scroll'));
  assert.equal(h.frames.size, 1);
  h.flush();
  h.flush();
  assert.deepEqual(h.scrolls, [[0, 12]]);
  assert.equal(h.frames.size, 0);
  h.stop?.();
});

test('resuming a game catches stale pan without a resize and detaches on exit', () => {
  const h = runtimePhone();
  h.flush();
  h.doc.hidden = true;
  h.viewport.offsetTop = 176;
  h.doc.dispatchEvent(new Event('visibilitychange'));
  h.flush();
  assert.equal(h.scrolls.length, 0);
  h.doc.hidden = false;
  h.doc.dispatchEvent(new Event('visibilitychange'));
  h.host.dispatchEvent(new Event('pageshow'));
  h.flush();
  assert.equal(h.scrolls.length, 1);
  h.stop?.();
  h.host.dispatchEvent(new Event('pageshow'));
  h.viewport.dispatchEvent(new Event('resize'));
  assert.equal(h.frames.size, 0);
});

test('normal play, pinch zoom and browser toolbar movement leave the game alone', () => {
  const h = runtimePhone();
  h.flush();
  h.viewport.scale = 1.5;
  h.viewport.offsetTop = 50;
  h.host.dispatchEvent(new Event('resize'));
  h.flush();
  h.viewport.scale = 1;
  h.viewport.height = 638;
  h.viewport.dispatchEvent(new Event('resize'));
  h.flush();
  assert.equal(h.scrolls.length, 0);
  h.stop?.();
});
