import test from 'node:test';
import assert from 'node:assert/strict';
import { observeInvitation } from '../src/containers/Classrooms/classVisibility';

test('a foreground offer needs continuous dwell, qualifies once and cancels when removed', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let count = 0;
  let update: (ratio: number) => void = () => {};
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  const node = Object.assign(new EventTarget(), { isConnected: true });
  const globals = globalThis as any;
  globals.document = doc;
  globals.window = globalThis;
  globals.IntersectionObserver = class {
    constructor(cb: any) {
      update = (ratio) =>
        cb([{ isIntersecting: ratio > 0, intersectionRatio: ratio }]);
    }
    observe() {}
    disconnect() {}
  };
  t.after(() => {
    delete globals.document;
    delete globals.window;
    delete globals.IntersectionObserver;
  });
  const start = (qr: boolean) =>
    observeInvitation(
      node as unknown as Element,
      () => {
        count++;
      },
      qr
    );
  const stop = start(false);
  update(0.49);
  t.mock.timers.tick(1000);
  update(0.5);
  t.mock.timers.tick(990);
  doc.visibilityState = 'hidden';
  doc.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(3000);
  assert.equal(count, 0);
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  t.mock.timers.tick(999);
  assert.equal(count, 0);
  t.mock.timers.tick(1);
  update(1);
  t.mock.timers.tick(2000);
  assert.equal(count, 1);
  stop();
  const hide = start(true);
  update(0.94);
  t.mock.timers.tick(1000);
  assert.equal(count, 1);
  update(1);
  hide();
  t.mock.timers.tick(1000);
  assert.equal(count, 1);
  const finish = start(true);
  update(0.95);
  t.mock.timers.tick(1000);
  assert.equal(count, 2);
  finish();
});
