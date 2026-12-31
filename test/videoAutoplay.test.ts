import assert from 'node:assert/strict';
import test from 'node:test';
import {
  allowsPreview,
  claimPlayback,
  releasePlayback,
  watchPreview
} from '../src/components/VideoFrame/activeVideo';

test('one settled preview, with priority for an explicit player', () => {
  let tick = () => {};
  let intersect!: (entries: unknown[]) => void;
  let reduced = false;
  const connection = { saveData: false, effectiveType: '4g' };
  const viewport = Object.assign(new EventTarget(), {
    matchMedia: () => ({ matches: reduced }),
    setTimeout: (fn: () => void) => {
      tick = fn;
      return 1;
    },
    clearTimeout: () => {
      tick = () => {};
    },
    IntersectionObserver: class {
      constructor(fn: typeof intersect) {
        intersect = fn;
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  });
  const globals = {
    innerWidth: 400,
    innerHeight: 800,
    window: viewport,
    navigator: { connection },
    IntersectionObserver: viewport.IntersectionObserver,
    document: {
      documentElement: { style: { getPropertyValue: () => '' } },
      elementFromPoint: () => ({})
    }
  };
  const previous = Object.getOwnPropertyDescriptors(globalThis);
  for (const [key, value] of Object.entries(globals))
    Object.defineProperty(globalThis, key, { configurable: true, value });
  const changes: string[] = [];
  function candidate(top: number) {
    return {
      node: {
        getBoundingClientRect: () => ({
          top,
          bottom: top + 300,
          left: 0,
          right: 400,
          width: 400,
          height: 300
        }),
        contains: () => true,
        closest: () => null
      } as unknown as HTMLElement,
      select: (value: boolean) => changes.push(top + ' ' + value),
      video: () => null
    };
  }
  const first = candidate(0),
    second = candidate(320);
  const player = { paused: false } as HTMLMediaElement;
  const off = [watchPreview(first), watchPreview(second)];
  try {
    const can = () => allowsPreview('/video.mp4');
    assert(can());
    assert(!allowsPreview('/file.mkv'));
    for (const type of ['2g', 'slow-2g']) {
      connection.effectiveType = type;
      assert(!can());
    }
    connection.effectiveType = '4g';
    connection.saveData = true;
    assert(!can());
    connection.saveData = false;
    reduced = true;
    assert(!can());
    reduced = false;
    intersect(
      [first, second].map((item) => ({
        target: item.node,
        isIntersecting: true
      }))
    );
    assert.deepEqual(changes, []);
    tick();
    assert.deepEqual(changes, ['320 true']);
    claimPlayback(player);
    tick();
    assert.deepEqual(changes, ['320 true', '320 false']);
    releasePlayback(player);
    tick();
    assert.equal(changes.at(-1), '320 true');
    intersect([{ target: second.node, isIntersecting: false }]);
    tick();
    assert.deepEqual(changes.slice(-2), ['320 false', '0 true']);
    viewport.dispatchEvent(new Event('pagehide'));
    assert.equal(changes.at(-1), '0 false');
    viewport.dispatchEvent(new Event('pageshow'));
    tick();
    assert.equal(changes.at(-1), '0 true');
  } finally {
    off.forEach((stop) => stop());
    releasePlayback(player);
    for (const key of Object.keys(globals)) {
      if (previous[key]) Object.defineProperty(globalThis, key, previous[key]);
      else Reflect.deleteProperty(globalThis, key);
    }
  }
});
