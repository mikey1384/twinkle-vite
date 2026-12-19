import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { transformSync } from 'esbuild';
import {
  CHAT_MOBILE_KEYBOARD_RESTORE_DELAYS_MS,
  createChatMobileKeyboardRestoreController,
  isChatKeyboardOpen,
  isChatMobileKeyboardEnvironment,
  isEditableChatElement,
  isIntentionalHorizontalSwipe
} from '../src/containers/App/helpers/chatMobileKeyboardRestore';

function createHarness(initial?: {
  layoutHeight?: number;
  vvHeight?: number;
  vvOffsetTop?: number;
  vvOffsetLeft?: number;
  vvScale?: number;
  windowScrollX?: number;
  windowScrollY?: number;
  docScrollTop?: number;
  bodyScrollTop?: number;
  appScrollTop?: number;
  appScrollLeft?: number;
  messagesScrollTop?: number;
}) {
  let now = 0;
  let nextTimerId = 1;
  let nextFrameId = 1;
  const timers = new Map<number, { due: number; fn: () => void }>();
  const frames = new Map<number, () => void>();

  const state = {
    layoutHeight: initial?.layoutHeight ?? 844,
    vvHeight: initial?.vvHeight ?? 844,
    vvOffsetTop: initial?.vvOffsetTop ?? 0,
    vvOffsetLeft: initial?.vvOffsetLeft ?? 0,
    vvScale: initial?.vvScale ?? 1,
    windowScrollX: initial?.windowScrollX ?? 0,
    windowScrollY: initial?.windowScrollY ?? 0,
    docScrollTop: initial?.docScrollTop ?? 0,
    docScrollLeft: 0,
    bodyScrollTop: initial?.bodyScrollTop ?? 0,
    bodyScrollLeft: 0,
    appScrollTop: initial?.appScrollTop ?? 0,
    appScrollLeft: initial?.appScrollLeft ?? 136,
    messagesScrollTop: initial?.messagesScrollTop ?? -420,
    activeElement: null as any
  };

  let scrollWindowToOriginCalls = 0;
  let clearTimeoutCalls = 0;
  let cancelAnimationFrameCalls = 0;

  const controller = createChatMobileKeyboardRestoreController({
    readSnapshot: () => ({
      layoutHeight: state.layoutHeight,
      visualViewportHeight: state.vvHeight,
      visualViewportOffsetTop: state.vvOffsetTop,
      visualViewportOffsetLeft: state.vvOffsetLeft,
      visualViewportScale: state.vvScale,
      windowScrollX: state.windowScrollX,
      windowScrollY: state.windowScrollY,
      documentElementScrollTop: state.docScrollTop,
      documentElementScrollLeft: state.docScrollLeft,
      bodyScrollTop: state.bodyScrollTop,
      bodyScrollLeft: state.bodyScrollLeft,
      appScrollTop: state.appScrollTop,
      appScrollLeft: state.appScrollLeft,
      hasFocusedEditable: isEditableChatElement(state.activeElement)
    }),
    isEditableElement: (target) => isEditableChatElement(target as any),
    scrollWindowToOrigin: () => {
      scrollWindowToOriginCalls += 1;
      state.windowScrollX = 0;
      state.windowScrollY = 0;
      // Calling window.scrollTo(0, 0) unsticks iOS WebKit visualViewport pan.
      state.vvOffsetTop = 0;
      state.vvOffsetLeft = 0;
    },
    resetDocumentElementScrollTop: () => {
      state.docScrollTop = 0;
    },
    resetDocumentElementScrollLeft: () => {
      state.docScrollLeft = 0;
    },
    resetBodyScrollTop: () => {
      state.bodyScrollTop = 0;
    },
    resetBodyScrollLeft: () => {
      state.bodyScrollLeft = 0;
    },
    resetAppScrollTop: () => {
      state.appScrollTop = 0;
    },
    setAppScrollLeft: (left) => {
      state.appScrollLeft = left;
    },
    setTimeout: (fn, delayMs) => {
      const id = nextTimerId++;
      timers.set(id, { due: now + delayMs, fn });
      return id;
    },
    clearTimeout: (id) => {
      if (timers.delete(id)) {
        clearTimeoutCalls += 1;
      }
    },
    requestAnimationFrame: (fn) => {
      const id = nextFrameId++;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame: (id) => {
      if (frames.delete(id)) {
        cancelAnimationFrameCalls += 1;
      }
    }
  });

  function flushFrames() {
    for (const [id, fn] of [...frames]) {
      frames.delete(id);
      fn();
    }
  }

  function advanceTimersBy(ms: number) {
    const target = now + ms;
    while (true) {
      let nextEntry: [number, { due: number; fn: () => void }] | null = null;
      for (const entry of timers.entries()) {
        if (entry[1].due <= target) {
          if (!nextEntry || entry[1].due < nextEntry[1].due) {
            nextEntry = entry;
          }
        }
      }
      if (!nextEntry) break;
      const [id, timer] = nextEntry;
      timers.delete(id);
      now = timer.due;
      timer.fn();
    }
    now = target;
  }

  return {
    state,
    controller,
    timers,
    frames,
    flushFrames,
    advanceTimersBy,
    getScrollWindowCalls: () => scrollWindowToOriginCalls,
    getClearTimeoutCalls: () => clearTimeoutCalls,
    getCancelFrameCalls: () => cancelAnimationFrameCalls
  };
}

test('identifies editable chat fields and rejects non-text and read-only inputs', () => {
  assert.equal(isEditableChatElement({ tagName: 'TEXTAREA', readOnly: false }), true);
  assert.equal(isEditableChatElement({ tagName: 'TEXTAREA', readOnly: true }), false);
  assert.equal(isEditableChatElement({ tagName: 'INPUT', type: 'text', readOnly: false }), true);
  assert.equal(isEditableChatElement({ tagName: 'INPUT', type: 'search', readOnly: false }), true);
  assert.equal(isEditableChatElement({ tagName: 'INPUT', type: 'text', readOnly: true }), false);
  assert.equal(isEditableChatElement({ isContentEditable: true, tagName: 'DIV' }), true);
  for (const type of ['checkbox', 'radio', 'button', 'file', 'range', 'submit', 'hidden']) {
    assert.equal(
      isEditableChatElement({ tagName: 'INPUT', type, readOnly: false }),
      false,
      `expected input[type=${type}] to be non-editable`
    );
  }
  assert.equal(isEditableChatElement({ tagName: 'BUTTON' }), false);
  assert.equal(isEditableChatElement(null), false);
});

test('detects mobile/touch environment and intentional horizontal swipes accurately', () => {
  assert.equal(
    isChatMobileKeyboardEnvironment({
      innerWidth: 390,
      maxTouchPoints: 5,
      hasTouchStart: true,
      userAgent: 'iPhone'
    }),
    true
  );
  assert.equal(
    isChatMobileKeyboardEnvironment({
      innerWidth: 1440,
      maxTouchPoints: 0,
      hasTouchStart: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)'
    }),
    false
  );
  assert.equal(
    isIntentionalHorizontalSwipe({ startX: 100, startY: 300, currentX: 120, currentY: 304 }),
    true
  );
  assert.equal(
    isIntentionalHorizontalSwipe({ startX: 100, startY: 300, currentX: 105, currentY: 360 }),
    false
  );
  assert.equal(
    isIntentionalHorizontalSwipe({ startX: 100, startY: 300, currentX: 108, currentY: 301 }),
    false
  );
});

test('restores stuck visualViewport offset, #App.scrollTop, and drifted #App.scrollLeft after focusout', () => {
  const h = createHarness({ appScrollLeft: 136, messagesScrollTop: -420 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  // User focuses composer on Body (scrollLeft = 136).
  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);
  assert.equal(h.controller.getState().active, true);
  assert.equal(h.controller.getState().savedScrollLeft, 136);

  // iOS keyboard opens: viewport shrinks, visualViewport pans, #App drifts right
  // into RightMenu and shifts vertically while window.scrollY stays 0.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 280;
  h.state.vvOffsetLeft = 44;
  h.state.windowScrollY = 0;
  h.state.windowScrollX = 0;
  h.state.docScrollTop = 12;
  h.state.bodyScrollTop = 8;
  h.state.appScrollTop = 20;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();
  assert.equal(h.controller.getState().keyboardOpen, true);

  // User dismisses keyboard via blur / focusout. Keyboard height returns to 844
  // while visualViewport offsets and #App scroll drift remain stuck.
  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.controller.handleFocusOut(null);
  h.flushFrames();

  // First restore pass (0ms) fires immediately.
  h.advanceTimersBy(0);
  assert.equal(
    h.getScrollWindowCalls(),
    1,
    'must call window.scrollTo(0, 0) even when window.scrollY === 0 to unstick visualViewport'
  );
  assert.equal(h.state.vvOffsetTop, 0);
  assert.equal(h.state.vvOffsetLeft, 0);
  assert.equal(h.state.docScrollTop, 0);
  assert.equal(h.state.bodyScrollTop, 0);
  assert.equal(h.state.appScrollTop, 0);
  assert.equal(h.state.appScrollLeft, 136);
  assert.equal(h.state.messagesScrollTop, -420);

  // Simulate a late WebKit bounce at 200ms: caught by the 300ms pass.
  h.advanceTimersBy(200);
  h.state.vvOffsetTop = 48;
  h.state.appScrollLeft = 172;
  h.advanceTimersBy(100);
  assert.equal(h.getScrollWindowCalls(), 2);
  assert.equal(h.state.vvOffsetTop, 0);
  assert.equal(h.state.appScrollLeft, 136);

  // Final pass (600ms) settles and clears the session.
  h.advanceTimersBy(300);
  assert.equal(h.controller.getState().active, false);
  assert.equal(h.timers.size, 0);
});

test('restores stuck viewport when keyboard is dismissed via iOS Dismiss button while textarea stays focused', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  // Keyboard opens.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 280;
  h.state.vvOffsetLeft = 44;
  h.state.windowScrollY = 0;
  h.state.appScrollTop = 20;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();
  assert.equal(h.controller.getState().keyboardHeightShrunk, true);

  // User taps iOS Dismiss button: textarea stays focused, vv.height returns to
  // 844, but vv.offsetTop / vv.offsetLeft and #App drift stay stuck!
  h.state.vvHeight = 844;
  h.controller.handleVisualViewportResize();

  h.advanceTimersBy(0);
  assert.equal(h.getScrollWindowCalls(), 1);
  assert.equal(h.state.vvOffsetTop, 0);
  assert.equal(h.state.vvOffsetLeft, 0);
  assert.equal(h.state.appScrollTop, 0);
  assert.equal(h.state.appScrollLeft, 136);

  // Final pass keeps session re-baselined because textarea is still focused.
  h.advanceTimersBy(600);
  assert.equal(h.controller.getState().active, true);
  assert.equal(h.controller.getState().savedScrollLeft, 136);
  assert.equal(h.controller.getState().dismissedWhileFocused, false);

  // Opening and dismissing the keyboard a second time on the same focused field works too.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 260;
  h.state.appScrollLeft = 180;
  h.controller.handleVisualViewportResize();
  assert.equal(h.controller.getState().keyboardHeightShrunk, true);

  h.state.vvHeight = 844;
  h.controller.handleVisualViewportResize();
  h.advanceTimersBy(0);
  assert.equal(h.getScrollWindowCalls(), 2);
  assert.equal(h.state.appScrollLeft, 136);
});

test('waits while keyboard is still animating down after focusout, then restores once height recovers', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 280;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  // focusout fires before iOS finishes animating the keyboard down.
  h.state.activeElement = null;
  h.controller.handleFocusOut(null);
  h.flushFrames();

  // At 0ms and 120ms, vv.height is still 500 (keyboard still animating away).
  h.advanceTimersBy(120);
  assert.equal(h.getScrollWindowCalls(), 0);
  assert.equal(h.state.appScrollLeft, 184);

  // At 250ms, keyboard finishes dismissing; vv.height returns to 844 with stuck offsets.
  h.state.vvHeight = 844;
  h.controller.handleVisualViewportResize();
  h.advanceTimersBy(0);
  assert.equal(h.getScrollWindowCalls(), 1);
  assert.equal(h.state.vvOffsetTop, 0);
  assert.equal(h.state.appScrollLeft, 136);
});

test('keeps session ready if keyboard takes longer than 600ms to finish dismissing after focusout', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 280;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  h.state.activeElement = null;
  h.controller.handleFocusOut(null);
  h.flushFrames();

  // Even after all 600ms restore passes elapse while keyboard is still shrinking
  // the viewport, no timers remain yet the session stays armed for resize.
  h.advanceTimersBy(700);
  assert.equal(h.timers.size, 0);
  assert.equal(h.getScrollWindowCalls(), 0);
  assert.equal(h.controller.getState().active, true);

  // At 750ms, keyboard finishes dismissing and visualViewport.resize fires.
  h.state.vvHeight = 844;
  h.controller.handleVisualViewportResize();
  h.advanceTimersBy(0);
  assert.equal(h.getScrollWindowCalls(), 1);
  assert.equal(h.state.vvOffsetTop, 0);
  assert.equal(h.state.appScrollLeft, 136);

  h.advanceTimersBy(600);
  assert.equal(h.controller.getState().active, false);
});

test('re-baselines savedScrollLeft when user swipes and focuses another input after a settled dismiss-while-focused', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };
  const leftSearch = { tagName: 'INPUT', type: 'text', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  // Keyboard opens, then user taps iOS Dismiss button while composer stays focused.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 240;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  h.state.vvHeight = 844;
  h.controller.handleVisualViewportResize();
  h.advanceTimersBy(600);
  assert.equal(h.state.appScrollLeft, 136);
  assert.equal(h.controller.getState().settledAfterDismiss, true);

  // Later, user swipes horizontally to LeftMenu (scrollLeft = 0) and taps search.
  h.controller.handleTouchStart([{ clientX: 40, clientY: 300 }]);
  h.controller.handleTouchMove([{ clientX: 160, clientY: 305 }]);
  h.controller.handleTouchEnd();
  h.state.appScrollLeft = 0;

  h.state.activeElement = leftSearch;
  h.controller.handleFocusOut(leftSearch);
  h.controller.handleFocusIn(leftSearch);
  assert.equal(h.controller.getState().savedScrollLeft, 0);
  assert.equal(h.controller.getState().intentionalHorizontalSwipe, false);

  // Keyboard opens for LeftMenu search and drifts #App.scrollLeft -> dismiss snaps back to 0.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 200;
  h.state.appScrollLeft = 42;
  h.controller.handleVisualViewportResize();

  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.controller.handleFocusOut(null);
  h.flushFrames();
  h.advanceTimersBy(0);
  assert.equal(h.state.appScrollLeft, 0);
});

test('preserves #App.scrollLeft after an intentional user horizontal swipe while keyboard is open', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 240;
  h.state.appScrollTop = 18;
  h.controller.handleVisualViewportResize();

  // User intentionally swipes horizontally right to reveal LeftMenu (scrollLeft -> 0).
  h.controller.handleTouchStart([{ clientX: 60, clientY: 320 }]);
  h.controller.handleTouchMove([{ clientX: 120, clientY: 325 }]);
  h.controller.handleTouchEnd();
  h.state.appScrollLeft = 0;
  assert.equal(h.controller.getState().intentionalHorizontalSwipe, true);

  // Keyboard closes.
  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.controller.handleFocusOut(null);
  h.flushFrames();
  h.advanceTimersBy(0);

  // Stuck visualViewport vertical pan and #App.scrollTop still clear, but
  // intentional horizontal scrollLeft = 0 is preserved!
  assert.equal(h.getScrollWindowCalls(), 1);
  assert.equal(h.state.appScrollTop, 0);
  assert.equal(h.state.appScrollLeft, 0);
});

test('vertical touch scroll inside chat does not suppress horizontal drift restore', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 240;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  // Vertical scroll gesture (|dx| = 4, |dy| = 90) and multi-touch pinch do not
  // mark an intentional horizontal swipe.
  h.controller.handleTouchStart([{ clientX: 150, clientY: 400 }]);
  h.controller.handleTouchMove([{ clientX: 154, clientY: 310 }]);
  h.controller.handleTouchEnd();
  h.controller.handleTouchStart([
    { clientX: 100, clientY: 300 },
    { clientX: 200, clientY: 300 }
  ]);
  h.controller.handleTouchMove([
    { clientX: 60, clientY: 300 },
    { clientX: 240, clientY: 300 }
  ]);
  h.controller.handleTouchEnd();
  assert.equal(h.controller.getState().intentionalHorizontalSwipe, false);

  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.controller.handleFocusOut(null);
  h.flushFrames();
  h.advanceTimersBy(0);
  assert.equal(h.state.appScrollLeft, 136);
});

test('focusing from one editable input to another does not restore prematurely or clobber savedScrollLeft', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const searchInput = { tagName: 'INPUT', type: 'text', readOnly: false };
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  // Focus first editable field at clean scrollLeft = 136.
  h.state.activeElement = searchInput;
  h.controller.handleFocusIn(searchInput);
  assert.equal(h.controller.getState().savedScrollLeft, 136);

  // Keyboard opens and WebKit drifts #App.scrollLeft to 184.
  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 260;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  // Focus jumps from searchInput to composer (first with relatedTarget = null,
  // then focusin on composer before the rAF runs).
  h.state.activeElement = composer;
  h.controller.handleFocusOut(null);
  h.controller.handleFocusIn(composer);
  h.flushFrames();
  h.advanceTimersBy(600);

  // Must NOT have restored prematurely and MUST still remember original 136!
  assert.equal(h.getScrollWindowCalls(), 0);
  assert.equal(h.controller.getState().savedScrollLeft, 136);
  assert.equal(h.state.appScrollLeft, 184);

  // Now user blurs composer and keyboard closes -> snaps all the way back to 136.
  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.controller.handleFocusOut(null);
  h.flushFrames();
  h.advanceTimersBy(0);
  assert.equal(h.getScrollWindowCalls(), 1);
  assert.equal(h.state.appScrollLeft, 136);
});

test('pinch-zoom never fights the user during restore passes', () => {
  const h = createHarness({ appScrollLeft: 136 });
  const composer = { tagName: 'TEXTAREA', readOnly: false };

  h.state.activeElement = composer;
  h.controller.handleFocusIn(composer);

  h.state.vvHeight = 500;
  h.state.vvOffsetTop = 280;
  h.state.vvOffsetLeft = 44;
  h.state.appScrollTop = 20;
  h.state.appScrollLeft = 184;
  h.controller.handleVisualViewportResize();

  // User is pinch-zoomed (scale = 1.5) when keyboard closes.
  h.state.activeElement = null;
  h.state.vvHeight = 844;
  h.state.vvScale = 1.5;
  h.controller.handleFocusOut(null);
  h.flushFrames();
  h.advanceTimersBy(600);

  assert.equal(h.getScrollWindowCalls(), 0);
  assert.equal(h.state.vvOffsetTop, 280);
  assert.equal(h.state.appScrollTop, 20);
  assert.equal(h.state.appScrollLeft, 184);
});

test('isChatKeyboardOpen recognizes both shrunk viewport and focused-editable pan', () => {
  assert.equal(
    isChatKeyboardOpen({
      layoutHeight: 844,
      visualViewportHeight: 500,
      visualViewportOffsetTop: 0,
      visualViewportOffsetLeft: 0,
      visualViewportScale: 1,
      hasFocusedEditable: false
    }),
    true
  );
  assert.equal(
    isChatKeyboardOpen({
      layoutHeight: 844,
      visualViewportHeight: 844,
      visualViewportOffsetTop: 120,
      visualViewportOffsetLeft: 0,
      visualViewportScale: 1,
      hasFocusedEditable: true
    }),
    true
  );
  assert.equal(
    isChatKeyboardOpen({
      layoutHeight: 844,
      visualViewportHeight: 844,
      visualViewportOffsetTop: 120,
      visualViewportOffsetLeft: 0,
      visualViewportScale: 1,
      hasFocusedEditable: false
    }),
    false
  );
  assert.equal(
    isChatKeyboardOpen({
      layoutHeight: 844,
      visualViewportHeight: 500,
      visualViewportOffsetTop: 120,
      visualViewportOffsetLeft: 0,
      visualViewportScale: 1.5,
      hasFocusedEditable: true
    }),
    false
  );
});

test('unmount cancels all pending timers, animation frames, and DOM listeners cleanly', () => {
  const helperSource = readFileSync(
    new URL(
      '../src/containers/App/helpers/chatMobileKeyboardRestore.ts',
      import.meta.url
    ),
    'utf8'
  );
  const hookSource = readFileSync(
    new URL(
      '../src/containers/App/hooks/useChatMobileKeyboardRestore.ts',
      import.meta.url
    ),
    'utf8'
  );
  const helperCode = transformSync(helperSource, {
    loader: 'ts',
    format: 'cjs'
  }).code;
  const hookCode = transformSync(hookSource, {
    loader: 'ts',
    format: 'cjs'
  }).code;

  const helperModule = { exports: {} as any };
  new Function('require', 'module', 'exports', helperCode)(
    (name: string) => {
      throw new Error(`Unexpected helper import: ${name}`);
    },
    helperModule,
    helperModule.exports
  );

  function mountHook({
    enabled,
    innerWidth = 390,
    maxTouchPoints = 5,
    userAgent = 'iPhone'
  }: {
    enabled: boolean;
    innerWidth?: number;
    maxTouchPoints?: number;
    userAgent?: string;
  }) {
    const timers = new Map<number, () => void>();
    const frames = new Map<number, () => void>();
    let timerId = 1;
    let frameId = 1;
    let cleanup: (() => void) | undefined;
    let scrollToCalls = 0;

    const listenerCounts = {
      doc: 0,
      win: 0,
      vv: 0,
      app: 0
    };

    function trackTarget<T extends EventTarget>(
      target: T,
      key: keyof typeof listenerCounts
    ): T {
      const origAdd = target.addEventListener.bind(target);
      const origRemove = target.removeEventListener.bind(target);
      target.addEventListener = ((...args: any[]) => {
        listenerCounts[key] += 1;
        return origAdd(...(args as [any, any, any]));
      }) as any;
      target.removeEventListener = ((...args: any[]) => {
        listenerCounts[key] -= 1;
        return origRemove(...(args as [any, any, any]));
      }) as any;
      return target;
    }

    const vv = trackTarget(
      Object.assign(new EventTarget(), {
        height: 844,
        offsetTop: 0,
        offsetLeft: 0,
        scale: 1
      }),
      'vv'
    );
    const appEl = trackTarget(
      Object.assign(new EventTarget(), {
        scrollTop: 0,
        scrollLeft: 136
      }),
      'app'
    );
    const doc = trackTarget(
      Object.assign(new EventTarget(), {
        documentElement: { clientHeight: 844, scrollTop: 0, scrollLeft: 0 },
        body: { scrollTop: 0, scrollLeft: 0 },
        visibilityState: 'visible',
        activeElement: null as any,
        getElementById: (id: string) => (id === 'App' ? appEl : null)
      }),
      'doc'
    );
    const win = trackTarget(
      Object.assign(new EventTarget(), {
        innerWidth,
        innerHeight: 844,
        scrollX: 0,
        scrollY: 0,
        visualViewport: vv,
        scrollTo: () => {
          scrollToCalls += 1;
          vv.offsetTop = 0;
          vv.offsetLeft = 0;
        },
        setTimeout: (fn: () => void) => {
          const id = timerId++;
          timers.set(id, fn);
          return id;
        },
        clearTimeout: (id: number) => {
          timers.delete(id);
        },
        requestAnimationFrame: (fn: () => void) => {
          const id = frameId++;
          frames.set(id, fn);
          return id;
        },
        cancelAnimationFrame: (id: number) => {
          frames.delete(id);
        }
      }),
      'win'
    );
    if (maxTouchPoints > 0) {
      (win as any).ontouchstart = null;
    }
    const nav = { maxTouchPoints, userAgent };

    const hookModule = { exports: {} as any };
    new Function(
      'require',
      'module',
      'exports',
      'window',
      'document',
      'navigator',
      hookCode
    )(
      (name: string) => {
        if (name === 'react') {
          return {
            useEffect(fn: () => (() => void) | void) {
              const res = fn();
              if (typeof res === 'function') cleanup = res;
            }
          };
        }
        if (name === '../helpers/chatMobileKeyboardRestore') {
          return helperModule.exports;
        }
        throw new Error(`Unexpected hook import: ${name}`);
      },
      hookModule,
      hookModule.exports,
      win,
      doc,
      nav
    );

    hookModule.exports.default({ enabled });

    return {
      win,
      doc,
      vv,
      appEl,
      timers,
      frames,
      listenerCounts,
      getScrollToCalls: () => scrollToCalls,
      unmount: () => cleanup?.()
    };
  }

  // Desktop non-touch attaches zero listeners.
  const desktop = mountHook({
    enabled: true,
    innerWidth: 1440,
    maxTouchPoints: 0,
    userAgent: 'Macintosh'
  });
  assert.deepEqual(desktop.listenerCounts, { doc: 0, win: 0, vv: 0, app: 0 });

  // Mobile Chat attaches listeners, schedules restore timers on focusout, and
  // cleans up every listener and timer on unmount.
  const mobile = mountHook({ enabled: true });
  assert.ok(mobile.listenerCounts.doc > 0);
  assert.ok(mobile.listenerCounts.win > 0);
  assert.ok(mobile.listenerCounts.vv > 0);
  assert.ok(mobile.listenerCounts.app > 0);

  const textarea = { tagName: 'TEXTAREA', readOnly: false };
  mobile.doc.activeElement = textarea;
  const focusInEvent = Object.assign(new Event('focusin'), {});
  Object.defineProperty(focusInEvent, 'target', { value: textarea });
  mobile.doc.dispatchEvent(focusInEvent);

  mobile.vv.height = 500;
  mobile.vv.offsetTop = 280;
  mobile.appEl.scrollLeft = 184;
  mobile.vv.dispatchEvent(new Event('resize'));

  mobile.doc.activeElement = null;
  mobile.vv.height = 844;
  mobile.doc.dispatchEvent(new Event('focusout'));
  // Run the focusout rAF to queue the 4 restore timers.
  for (const [id, fn] of [...mobile.frames]) {
    mobile.frames.delete(id);
    fn();
  }
  assert.equal(mobile.timers.size, CHAT_MOBILE_KEYBOARD_RESTORE_DELAYS_MS.length);

  // Unmount cancels every pending timer and removes every DOM listener.
  mobile.unmount();
  assert.equal(mobile.timers.size, 0);
  assert.equal(mobile.frames.size, 0);
  assert.deepEqual(mobile.listenerCounts, { doc: 0, win: 0, vv: 0, app: 0 });
  assert.equal(mobile.getScrollToCalls(), 0);
});

test('App shell, styles, and Chat search inputs enforce mobile keyboard invariants', () => {
  const appSource = readFileSync(
    new URL('../src/containers/App/index.tsx', import.meta.url),
    'utf8'
  );
  const stylesSource = readFileSync(
    new URL('../src/styles.css', import.meta.url),
    'utf8'
  );
  const chatFilterSearchSource = readFileSync(
    new URL(
      '../src/containers/Chat/Body/MessagesContainer/ChannelHeader/ChatFilter/SearchInput.tsx',
      import.meta.url
    ),
    'utf8'
  );
  const sharedSearchInputSource = readFileSync(
    new URL('../src/components/Texts/SearchInput/index.tsx', import.meta.url),
    'utf8'
  );

  // Keeps useMobileKeyboardInset disabled on Chat and mounts restore hook on Chat.
  assert.match(appSource, /useMobileKeyboardInset\(\{ enabled: !usingChat \}\);/);
  assert.match(
    appSource,
    /useChatMobileKeyboardRestore\(\{ enabled: usingChat \}\);/
  );
  assert.match(appSource, /data-chat-route=\{usingChat \? 'true' : undefined\}/);

  // Hardens #App vertical overflow on /chat mobile while keeping horizontal swipe.
  assert.match(
    stylesSource,
    /@media \(max-width: 767px\)[\s\S]*#App\[data-chat-route='true'\]\s*\{[\s\S]*overflow-y:\s*hidden;[\s\S]*overflow-x:\s*auto;[\s\S]*overscroll-behavior-y:\s*none;/
  );

  // Both Chat search inputs enforce 16px mobile floor to prevent iOS auto-zoom.
  assert.match(
    chatFilterSearchSource,
    /@media \(max-width: \$\{mobileMaxWidth\}\)\s*\{\s*font-size:\s*calc\(16 \* var\(--px\)\);/
  );
  assert.match(
    sharedSearchInputSource,
    /@media \(max-width: \$\{mobileMaxWidth\}\)\s*\{\s*input\s*\{\s*font-size:\s*calc\(16 \* var\(--px\)\);/
  );
});
