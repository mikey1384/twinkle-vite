import assert from 'node:assert/strict';
import test from 'node:test';
import { getEventListeners } from 'node:events';
import { compensateCardResizes, trackCardScroll } from '../src/helpers/webkitScrollAnchor';
import {
  beginScrollAnchorRestore,
  suppressScrollAnchorRestores
} from '../src/helpers/scrollAnchorRestorationCoordinator';
import { holdCardHeight } from '../src/containers/Home/Stories/hooks/cardWindowState';

function box(top: number, scrollTop = 0) {
  return { scrollTop, getBoundingClientRect: () => ({ top }) } as HTMLElement;
}

test('only previous bottoms above the scrollport qualify, with 1px tolerance', () => {
  const root = box(40, 500);
  function resize(top: number, height: number) {
    compensateCardResizes([{ root, element: box(top), previousHeight: 200, height }]);
    return root.scrollTop;
  }
  assert.equal(resize(-159, 100), 400);
  assert.equal(resize(-300, 260), 460);
  assert.equal(resize(-158, 20), 460);
  assert.equal(resize(90, 90), 460);
  assert.equal(resize(-500, 199.5), 460);
  root.scrollTop = 30;
  assert.equal(resize(-300, 100), 0);
  assert.equal(resize(-300, 250), 0);
  root.scrollTop = -10;
  assert.equal(resize(-300, 250), -10);
});

test('one document adjustment uses pre-resize geometry regardless of delivery order', () => {
  const scroller = box(0, 800);
  Object.assign(globalThis, { document: { scrollingElement: scroller } });
  try {
    compensateCardResizes([
      { root: null, element: box(-240), previousHeight: 200, height: 100 },
      { root: null, element: box(-440), previousHeight: 300, height: 200 }
    ]);
    // The later row previously ended 60px inside the viewport.
    assert.equal(scroller.scrollTop, 700);
  } finally {
    Reflect.deleteProperty(globalThis, 'document');
  }
});

test('fractional changes are summed before rounding the adjustment', () => {
  const root = box(0, 400);
  compensateCardResizes([-600, -400].map((top) => ({
    root, element: box(top), previousHeight: 100, height: 100.5
  })));
  assert.equal(root.scrollTop, 401);
});

test('touch and momentum share an idle deadline for floors and pending resizes', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const win = new EventTarget();
  Object.assign(globalThis, { window: win });
  t.after(() => { Reflect.deleteProperty(globalThis, 'window'); });
  const root = Object.assign(new EventTarget(), box(40, 500));
  const activity = trackCardScroll(root)!;
  const style = { minHeight: '', removeProperty() { this.minHeight = ''; } };
  const panel = { style } as unknown as HTMLElement;
  const size = { height: 300, width: 350 };
  const row = (bottom: number) => ({
    isConnected: true, bottom,
    getBoundingClientRect() { return { top: -300, bottom: this.bottom }; }
  });
  const above = row(41);
  const visible = row(-50);
  const removed = row(-150);
  function resize(...rows: ReturnType<typeof row>[]) {
    compensateCardResizes(rows.map((element) => ({
      root, element: element as unknown as HTMLElement, previousHeight: 100, height: 120
    })));
  }
  win.dispatchEvent(new Event('touchstart'));
  holdCardHeight(panel, size, root);
  resize(above, visible, removed);
  t.mock.timers.tick(600);
  assert.equal(style.minHeight, '300px');
  assert.equal(root.scrollTop, 500);
  visible.bottom = 42;
  removed.isConnected = false;
  root.dispatchEvent(new Event('scroll'));
  win.dispatchEvent(new Event('touchend'));
  t.mock.timers.tick(100);
  root.dispatchEvent(new Event('scroll'));
  t.mock.timers.tick(149);
  assert.equal(style.minHeight, '300px');
  assert.equal(root.scrollTop, 500);
  t.mock.timers.tick(1);
  assert.equal(style.minHeight, '');
  assert.equal(root.scrollTop, 520);

  root.dispatchEvent(new Event('scroll'));
  resize(above);
  const end = beginScrollAnchorRestore();
  root.dispatchEvent(new Event('scrollend'));
  end();
  assert.equal(root.scrollTop, 520);

  win.dispatchEvent(new Event('touchstart'));
  resize(above);
  root.scrollTop = 0;
  root.dispatchEvent(new Event('scroll'));
  root.scrollTop = 200;
  root.dispatchEvent(new Event('scrollend'));
  holdCardHeight(panel, size, root);
  t.mock.timers.tick(4000);
  assert.equal(style.minHeight, '');
  win.dispatchEvent(new Event('touchcancel'));
  assert.equal(root.scrollTop, 200);
  activity.stop();
  await Promise.resolve();
  assert.equal(getEventListeners(win, 'touchstart').length, 0);
  assert.equal(getEventListeners(root, 'scroll').length, 0);
});

test('native anchoring, concurrent restores and suppression own scrolling', () => {
  const root = box(0, 400);
  const resize = () => compensateCardResizes([
    { root, element: box(-500), previousHeight: 100, height: 150 }
  ]);
  Object.assign(globalThis, { CSS: {
    supports: (key: string, value: string) => key === 'overflow-anchor' && value === 'auto'
  } });
  try {
    resize();
    assert.equal(root.scrollTop, 400);
  } finally {
    Reflect.deleteProperty(globalThis, 'CSS');
  }
  const end = beginScrollAnchorRestore();
  const endSecond = beginScrollAnchorRestore();
  end();
  end();
  resize();
  assert.equal(root.scrollTop, 400);
  endSecond();
  resize();
  assert.equal(root.scrollTop, 450);
  suppressScrollAnchorRestores();
  resize();
  assert.equal(root.scrollTop, 450);
});

test('remount floor expires, releases on rotation and ignores hidden widths', async () => {
  const style = { minHeight: '', removeProperty() { this.minHeight = ''; } };
  const panel = { style } as unknown as HTMLElement;
  const size = { height: 483, width: 360 };
  assert.equal(holdCardHeight(panel), undefined);
  const hold = holdCardHeight(panel, size)!;
  hold.checkWidth(0);
  hold.checkWidth(360.5);
  assert.equal(style.minHeight, '483px');
  hold.checkWidth(640);
  assert.equal(style.minHeight, '');
  holdCardHeight(panel, size);
  await new Promise((resolve) => setTimeout(resolve, 550));
  assert.equal(style.minHeight, '');
});
