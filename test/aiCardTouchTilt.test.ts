import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.resolve(__dirname, '../src');

function loadTsModule(relPath: string) {
  const entry = path.resolve(srcDir, relPath);
  const output = esbuild.buildSync({
    bundle: true,
    entryPoints: [entry],
    format: 'cjs',
    platform: 'node',
    write: false,
    alias: { '~': srcDir },
    define: { 'import.meta.env': '{}' }
  }).outputFiles[0].text;
  const mod: { exports: any } = { exports: {} };
  const localRequire = createRequire(entry);
  const compiled = new Function('require', 'module', 'exports', output);
  compiled(localRequire, mod, mod.exports);
  return mod.exports;
}

function readSource(relPath: string) {
  return readFileSync(path.resolve(srcDir, relPath), 'utf8');
}

const {
  CLASSIC_MAX_ROTATE_X,
  CLASSIC_MAX_ROTATE_Y,
  CLASSIC_TOUCH_SCALE,
  ED2_MAX_ROTATE_X,
  ED2_MAX_ROTATE_Y,
  TOUCH_TILT_CLICK_SUPPRESS_WINDOW_MS,
  TOUCH_TILT_DRAG_THRESHOLD_PX,
  TOUCH_TILT_INTERACTIVE_SELECTOR,
  TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS,
  beginTouchTilt,
  clearCompatibilityMouseIgnore,
  clearPendingTouchClickSuppression,
  composeTouchTiltCardHandlers,
  computeClassicGlossyVars,
  computeClassicTouchTilt,
  computeEd2TiltTarget,
  computeNormalizedCardPoint,
  createTouchTiltGestureState,
  endTouchTilt,
  hasExceededTouchDragThreshold,
  isInteractiveCardTarget,
  isKeyboardActivatedClick,
  isTouchOrPenPointer,
  markTouchMouseIgnore,
  moveTouchTilt,
  resetTouchTiltGesture,
  shouldIgnoreCompatibilityMouseEvent,
  shouldSuppressClickForPointerEndType,
  shouldSuppressTouchTiltClick
} = loadTsModule('components/AICard/touchTilt.ts');

test('isTouchOrPenPointer accepts touch and pen only', () => {
  assert.equal(isTouchOrPenPointer('touch'), true);
  assert.equal(isTouchOrPenPointer('pen'), true);
  assert.equal(isTouchOrPenPointer('mouse'), false);
  assert.equal(isTouchOrPenPointer(''), false);
  assert.equal(isTouchOrPenPointer(undefined), false);
  assert.equal(isTouchOrPenPointer(null), false);
});

test('hasExceededTouchDragThreshold distinguishes < 8px tap jitter from >= 8px drag', () => {
  assert.equal(TOUCH_TILT_DRAG_THRESHOLD_PX, 8);
  assert.equal(hasExceededTouchDragThreshold(100, 100, 100, 100), false);
  assert.equal(hasExceededTouchDragThreshold(100, 100, 103, 104), false); // 5px
  assert.equal(hasExceededTouchDragThreshold(100, 100, 107.9, 100), false);
  assert.equal(hasExceededTouchDragThreshold(100, 100, 108, 100), true); // exact 8px
  assert.equal(hasExceededTouchDragThreshold(100, 100, 100, 92), true); // exact 8px up
  assert.equal(hasExceededTouchDragThreshold(100, 100, 106, 106), true); // ~8.49px diagonal
});

test('computeNormalizedCardPoint clamps drags outside the card bounds cleanly', () => {
  const rect = { left: 50, top: 100, width: 200, height: 300 };

  const center = computeNormalizedCardPoint(150, 250, rect);
  assert.deepEqual(center, {
    px: 100,
    py: 150,
    normX: 0,
    normY: 0,
    width: 200,
    height: 300
  });

  const farTopLeft = computeNormalizedCardPoint(-120, -40, rect);
  assert.deepEqual(farTopLeft, {
    px: 0,
    py: 0,
    normX: -1,
    normY: -1,
    width: 200,
    height: 300
  });

  const farBottomRight = computeNormalizedCardPoint(900, 950, rect);
  assert.deepEqual(farBottomRight, {
    px: 200,
    py: 300,
    normX: 1,
    normY: 1,
    width: 200,
    height: 300
  });

  assert.equal(
    computeNormalizedCardPoint(100, 100, {
      left: 0,
      top: 0,
      width: 0,
      height: 300
    }),
    null
  );
  assert.equal(computeNormalizedCardPoint(Number.NaN, 100, rect), null);
});

test('Edition 2+ and Classic tilt math preserve sign conventions and hard clamps', () => {
  const craftTopRight = computeEd2TiltTarget({
    normX: 1.8,
    normY: -2.2,
    hasTiltCraft: true
  });
  assert.deepEqual(craftTopRight, {
    targetRx: ED2_MAX_ROTATE_X,
    targetRy: ED2_MAX_ROTATE_Y,
    targetLift: -4,
    targetScale: 1.035
  });

  const commonBottomLeft = computeEd2TiltTarget({
    normX: -1,
    normY: 1,
    hasTiltCraft: false
  });
  assert.deepEqual(commonBottomLeft, {
    targetRx: -12,
    targetRy: -14,
    targetLift: -4,
    targetScale: 1.01
  });

  const classicCorner = computeClassicTouchTilt({ normX: 1.5, normY: -1.5 });
  assert.deepEqual(classicCorner, {
    rotateX: CLASSIC_MAX_ROTATE_X,
    rotateY: CLASSIC_MAX_ROTATE_Y,
    scale: CLASSIC_TOUCH_SCALE
  });

  const glossy = computeClassicGlossyVars({
    px: 100,
    py: 150,
    width: 200,
    height: 300
  });
  assert.equal(glossy.gradPos, '33.3% 25.0%');
  assert.equal(glossy.sprkPos, '46.7% 46.7%');
  assert.equal(glossy.sprkOpc, '1.00');
});

test('quick tap (< 8px) keeps synthetic click enabled so flippable cards flip cleanly', () => {
  const state = createTouchTiltGestureState();

  assert.deepEqual(
    beginTouchTilt(state, { pointerId: 1, clientX: 120, clientY: 200 }),
    { started: true }
  );
  assert.deepEqual(
    moveTouchTilt(state, { pointerId: 1, clientX: 123, clientY: 204 }),
    { active: true, dragged: false }
  );
  assert.deepEqual(
    endTouchTilt(state, { pointerId: 1, now: 1000 }),
    { ended: true, wasDragged: false }
  );

  // Trailing synthetic click must NOT be suppressed
  assert.equal(shouldSuppressTouchTiltClick(state, 1020), false);
});

test('drag-to-tilt (>= 8px) suppresses trailing synthetic click once, even if thumb returns to start', () => {
  const state = createTouchTiltGestureState();

  beginTouchTilt(state, { pointerId: 7, clientX: 100, clientY: 100 });
  const movedOut = moveTouchTilt(state, {
    pointerId: 7,
    clientX: 145,
    clientY: 120
  });
  assert.deepEqual(movedOut, { active: true, dragged: true });

  // Returning thumb right back onto start point still counts as a drag
  const movedBack = moveTouchTilt(state, {
    pointerId: 7,
    clientX: 100,
    clientY: 100
  });
  assert.deepEqual(movedBack, { active: true, dragged: true });

  const ended = endTouchTilt(state, { pointerId: 7, now: 2000 });
  assert.deepEqual(ended, { ended: true, wasDragged: true });

  // A subsequent lostpointercapture after pointerup is a safe no-op and keeps suppression intact
  const lateLost = endTouchTilt(state, { pointerId: 7, now: 2005 });
  assert.deepEqual(lateLost, { ended: false, wasDragged: false });

  // First trailing synthetic click is suppressed
  assert.equal(shouldSuppressTouchTiltClick(state, 2050), true);
  // Consumed once: an immediate follow-up tap is never swallowed
  assert.equal(shouldSuppressTouchTiltClick(state, 2080), false);
});

test('pointercancel does not arm stale click suppression and keyboard clicks are never swallowed', () => {
  const state = createTouchTiltGestureState();

  beginTouchTilt(state, { pointerId: 11, clientX: 50, clientY: 50 });
  moveTouchTilt(state, { pointerId: 11, clientX: 110, clientY: 50 });
  const cancelled = endTouchTilt(state, {
    pointerId: 11,
    now: 5000,
    suppressClick: shouldSuppressClickForPointerEndType('pointercancel')
  });
  assert.equal(shouldSuppressClickForPointerEndType('pointercancel'), false);
  assert.equal(shouldSuppressClickForPointerEndType('pointerup'), true);
  assert.equal(shouldSuppressClickForPointerEndType('lostpointercapture'), true);
  assert.deepEqual(cancelled, { ended: true, wasDragged: true });
  assert.equal(shouldSuppressTouchTiltClick(state, 5020), false);

  // Interactive descendant guard covers links, flip buttons, and UsernameText
  assert.equal(
    isInteractiveCardTarget({
      closest: (selector: string) =>
        selector === TOUCH_TILT_INTERACTIVE_SELECTOR ? {} : null
    }),
    true
  );
  assert.equal(isInteractiveCardTarget({ closest: () => null }), false);
  assert.equal(isInteractiveCardTarget(null), false);

  // Keyboard activation (Enter/Space on focused button) has detail === 0 and non-touch pointerType
  assert.equal(isKeyboardActivatedClick({ detail: 0, pointerType: '' }), true);
  assert.equal(
    isKeyboardActivatedClick({ detail: 0, pointerType: undefined }),
    true
  );
  assert.equal(
    isKeyboardActivatedClick({ detail: 1, pointerType: 'touch' }),
    false
  );
  assert.equal(
    isKeyboardActivatedClick({ detail: 0, pointerType: 'touch' }),
    false
  );
  assert.equal(isKeyboardActivatedClick({ detail: 1, pointerType: '' }), false);
});

test('post-touch compatibility mouse events are ignored on hybrid devices until window expires or real mouse moves', () => {
  const state = createTouchTiltGestureState();

  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, 1000), false);

  beginTouchTilt(state, { pointerId: 5, clientX: 100, clientY: 100 });
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, 1010), true);

  endTouchTilt(state, { pointerId: 5, now: 1100 });
  // Compatibility mousemove right after finger lift is ignored
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, 1120), true);
  assert.equal(
    shouldIgnoreCompatibilityMouseEvent(
      state,
      1100 + TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS
    ),
    true
  );
  // Once window expires, mouse hover resumes
  assert.equal(
    shouldIgnoreCompatibilityMouseEvent(
      state,
      1100 + TOUCH_TILT_MOUSE_IGNORE_WINDOW_MS + 1
    ),
    false
  );

  // Explicit touch tap on a button (e.g. flip icon) also arms compatibility mouse ignore
  markTouchMouseIgnore(state, 2000);
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, 2050), true);
  // Genuine physical mouse movement immediately clears ignore
  clearCompatibilityMouseIgnore(state);
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, 2060), false);
});

test('multi-touch guard, orphaned primary recovery, suppression timeout, explicit clear, and reset behave safely', () => {
  const state = createTouchTiltGestureState();

  assert.deepEqual(
    beginTouchTilt(state, {
      pointerId: 1,
      clientX: 50,
      clientY: 50,
      isPrimary: true
    }),
    { started: true }
  );
  // Secondary finger (isPrimary: false) cannot hijack active pointer
  assert.deepEqual(
    beginTouchTilt(state, {
      pointerId: 2,
      clientX: 80,
      clientY: 80,
      isPrimary: false
    }),
    { started: false }
  );
  assert.deepEqual(
    moveTouchTilt(state, { pointerId: 2, clientX: 200, clientY: 200 }),
    { active: false, dragged: false }
  );
  assert.deepEqual(
    endTouchTilt(state, { pointerId: 2, now: 3000 }),
    { ended: false, wasDragged: false }
  );

  // Primary pointer still tracks and ends cleanly
  assert.deepEqual(
    moveTouchTilt(state, { pointerId: 1, clientX: 70, clientY: 50 }),
    { active: true, dragged: true }
  );
  assert.deepEqual(
    endTouchTilt(state, { pointerId: 1, now: 3100 }),
    { ended: true, wasDragged: true }
  );

  // If an OS interruption drops pointerup/pointercancel, a fresh primary touch (isPrimary: true)
  // cleanly recovers and replaces the orphaned activePointerId instead of wedging permanently!
  beginTouchTilt(state, {
    pointerId: 99,
    clientX: 30,
    clientY: 30,
    isPrimary: true
  });
  moveTouchTilt(state, { pointerId: 99, clientX: 80, clientY: 30 });
  assert.deepEqual(
    beginTouchTilt(state, {
      pointerId: 100,
      clientX: 60,
      clientY: 60,
      isPrimary: true
    }),
    { started: true }
  );
  assert.equal(state.activePointerId, 100);
  assert.equal(state.dragged, false);
  // Drag pointer 100 past threshold so endTouchTilt arms suppressClickUntil and exercises the real timeout expiry branch
  assert.deepEqual(
    moveTouchTilt(state, { pointerId: 100, clientX: 90, clientY: 60 }),
    { active: true, dragged: true }
  );
  assert.deepEqual(
    endTouchTilt(state, { pointerId: 100, now: 3100 }),
    { ended: true, wasDragged: true }
  );
  assert.ok(state.suppressClickUntil > 3100);

  // Expired suppression window never swallows a later click
  assert.equal(
    shouldSuppressTouchTiltClick(
      state,
      3100 + TOUCH_TILT_CLICK_SUPPRESS_WINDOW_MS + 1
    ),
    false
  );

  // Tapping an explicit control (e.g., flip button) clears any pending drag suppression
  beginTouchTilt(state, { pointerId: 3, clientX: 10, clientY: 10 });
  moveTouchTilt(state, { pointerId: 3, clientX: 40, clientY: 10 });
  endTouchTilt(state, { pointerId: 3, now: 4000 });
  clearPendingTouchClickSuppression(state);
  assert.equal(shouldSuppressTouchTiltClick(state, 4010), false);

  // Unmount / card switch reset clears everything
  beginTouchTilt(state, { pointerId: 4, clientX: 10, clientY: 10 });
  moveTouchTilt(state, { pointerId: 4, clientX: 40, clientY: 10 });
  resetTouchTiltGesture(state);
  assert.equal(state.activePointerId, null);
  assert.equal(state.dragged, false);
  assert.equal(state.suppressClickUntil, 0);
  assert.equal(state.ignoreMouseUntil, 0);
});

test('composeTouchTiltCardHandlers wires touch tilt, click suppression, keyboard bypass, and Classic mouse gestureProps cleanly', () => {
  const state = createTouchTiltGestureState();
  let now = 10000;
  let flipCount = 0;
  const log: string[] = [];

  const gestureProps = {
    onPointerDown: (e: { pointerType?: string }) =>
      log.push(`gesture:down:${e.pointerType}`),
    onPointerMove: (e: { pointerType?: string }) =>
      log.push(`gesture:move:${e.pointerType}`),
    onPointerUp: (e: { pointerType?: string }) =>
      log.push(`gesture:up:${e.pointerType}`),
    onPointerCancel: (e: { pointerType?: string }) =>
      log.push(`gesture:cancel:${e.pointerType}`),
    onLostPointerCapture: (e: { pointerType?: string }) =>
      log.push(`gesture:lost:${e.pointerType}`)
  };

  const handlers = composeTouchTiltCardHandlers({
    gestureProps,
    onTouchPointerDown: (e: any) => {
      if (isTouchOrPenPointer(e.pointerType)) {
        beginTouchTilt(state, e);
        log.push(`touch:down:${e.pointerId}`);
      } else {
        clearPendingTouchClickSuppression(state);
      }
    },
    onTouchPointerMove: (e: any) => {
      moveTouchTilt(state, e);
      log.push(`touch:move:${e.pointerId}`);
    },
    onTouchPointerUp: (e: any) => {
      endTouchTilt(state, { pointerId: e.pointerId, now });
      log.push(`touch:up:${e.pointerId}`);
    },
    onTouchPointerCancel: (e: any) => {
      endTouchTilt(state, {
        pointerId: e.pointerId,
        now,
        suppressClick: false
      });
      log.push(`touch:cancel:${e.pointerId}`);
    },
    onTouchLostPointerCapture: (e: any) => {
      endTouchTilt(state, { pointerId: e.pointerId, now });
      log.push(`touch:lost:${e.pointerId}`);
    },
    onMousePointerActivity: () => {
      clearCompatibilityMouseIgnore(state);
      log.push('mouse:active');
    },
    onClearPendingClickSuppression: () => {
      clearPendingTouchClickSuppression(state);
      log.push('click:clear');
    },
    shouldSuppressClick: () => shouldSuppressTouchTiltClick(state, now)
  });

  function dispatchClick({
    detail,
    pointerType,
    isPortaledTarget = false
  }: {
    detail: number;
    pointerType?: string;
    isPortaledTarget?: boolean;
  }) {
    let prevented = false;
    let stopped = false;
    const targetNode = {} as EventTarget;
    handlers.onClickCapture({
      detail,
      target: targetNode,
      currentTarget: {
        contains: () => !isPortaledTarget
      },
      nativeEvent: { pointerType },
      preventDefault: () => {
        prevented = true;
      },
      stopPropagation: () => {
        stopped = true;
      }
    });
    if (!stopped) {
      flipCount += 1;
    }
    return { prevented, stopped };
  }

  // 1. Touch drag (>= 8px) routes ONLY to touch handlers (never Classic gestureProps) and suppresses synthetic click
  handlers.onPointerDown({
    pointerType: 'touch',
    pointerId: 1,
    clientX: 100,
    clientY: 100
  });
  handlers.onPointerMove({
    pointerType: 'touch',
    pointerId: 1,
    clientX: 140,
    clientY: 100
  });
  now += 50;
  handlers.onPointerUp({
    pointerType: 'touch',
    pointerId: 1,
    clientX: 140,
    clientY: 100
  });
  assert.deepEqual(log, ['touch:down:1', 'touch:move:1', 'touch:up:1']);
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, now + 10), true);

  // Trailing synthetic touch click is suppressed -> no accidental flip
  now += 20;
  const suppressedClick = dispatchClick({ detail: 1, pointerType: 'touch' });
  assert.deepEqual(suppressedClick, { prevented: true, stopped: true });
  assert.equal(flipCount, 0);

  // 2. Quick tap (< 8px) allows synthetic click -> card flips cleanly!
  now += 100;
  handlers.onPointerDown({
    pointerType: 'touch',
    pointerId: 2,
    clientX: 120,
    clientY: 120
  });
  handlers.onPointerMove({
    pointerType: 'touch',
    pointerId: 2,
    clientX: 122,
    clientY: 123
  });
  handlers.onPointerUp({
    pointerType: 'touch',
    pointerId: 2,
    clientX: 122,
    clientY: 123
  });
  const tapClick = dispatchClick({ detail: 1, pointerType: 'touch' });
  assert.deepEqual(tapClick, { prevented: false, stopped: false });
  assert.equal(flipCount, 1);

  // 3. Keyboard activation (detail: 0) on focused flip button is NOT swallowed even while drag suppression is armed
  handlers.onPointerDown({
    pointerType: 'touch',
    pointerId: 3,
    clientX: 50,
    clientY: 50
  });
  handlers.onPointerMove({
    pointerType: 'touch',
    pointerId: 3,
    clientX: 100,
    clientY: 50
  });
  handlers.onPointerUp({
    pointerType: 'touch',
    pointerId: 3,
    clientX: 100,
    clientY: 50
  });
  const kbClick = dispatchClick({ detail: 0, pointerType: '' });
  assert.deepEqual(kbClick, { prevented: false, stopped: false });
  assert.equal(flipCount, 2);

  // 3a. Portaled descendant click (e.g. UsernameText popup outside card DOM) is never swallowed
  const portaledClick = dispatchClick({
    detail: 1,
    pointerType: 'touch',
    isPortaledTarget: true
  });
  assert.deepEqual(portaledClick, { prevented: false, stopped: false });
  assert.equal(flipCount, 3);

  // 3b. Cross-input physical mouse click (nativeEvent.pointerType === 'mouse') bypasses & clears lingering touch drag suppression
  log.length = 0;
  const mouseClick = dispatchClick({ detail: 1, pointerType: 'mouse' });
  assert.deepEqual(mouseClick, { prevented: false, stopped: false });
  assert.equal(flipCount, 4);
  assert.deepEqual(log, ['mouse:active', 'click:clear']);
  assert.equal(shouldSuppressTouchTiltClick(state, now), false);

  // 4. Genuine mouse pointermove resumes Classic desktop gestureProps & clears post-touch mouse ignore
  log.length = 0;
  handlers.onPointerMove({ pointerType: 'mouse' });
  assert.equal(shouldIgnoreCompatibilityMouseEvent(state, now), false);
  assert.deepEqual(log, ['mouse:active', 'gesture:move:mouse']);
});

test('touch-tilt is scoped strictly to AICardModal inspection surface (zero scroll hijack in grids/feeds/pickers)', () => {
  const modalSrc = readSource('components/Modals/AICardModal/index.tsx');
  const aiCardIndexSrc = readSource('components/AICard/index.tsx');
  const cardSrc = readSource('components/AICard/Card.tsx');
  const useAICardSrc = readSource('helpers/hooks/useAICard.tsx');

  // AICardModal opts into touchTilt explicitly
  assert.match(
    modalSrc,
    /<AICard\b[^>]*\bfullSize\b[^>]*\bflippable\b[^>]*\btouchTilt\b/
  );

  // Scrollable grids, feeds, chat streams, and card pickers must NEVER enable touchTilt
  const nonInspectionSurfaces = [
    'containers/Explore/AICards/DefaultView.tsx',
    'containers/Explore/AICards/SearchView.tsx',
    'components/Texts/RichText/Markdown/EmbeddedComponent/InternalComponent/AICardComponent/SingleCardComponent.tsx',
    'components/Modals/DailyRewardModal/RewardView.tsx',
    'components/Modals/SelectAICardModal/CardItem.tsx',
    'components/Modals/SelectAICardModal/Filtered.tsx',
    'components/Modals/SelectAICardModal/Main.tsx',
    'containers/Chat/Body/Collect/AICards/ActivitiesContainer/Activity/SummonActivity/index.tsx',
    'containers/Chat/Body/Collect/Vocabulary/FeedsContainer/Feed/RewardLayout.tsx',
    'containers/Chat/Body/Collect/Vocabulary/FeedsContainer/Feed/SpellLayout.tsx'
  ];
  for (const relPath of nonInspectionSurfaces) {
    assert.doesNotMatch(
      readSource(relPath),
      /\btouchTilt\b/,
      `${relPath} must not enable touchTilt`
    );
  }

  // AICard respects prefersReducedMotion() and binds Classic scale into cardStyle (with desktop scale: 1)
  assert.match(
    aiCardIndexSrc,
    /touchTiltEnabled\s*=\s*Boolean\(\s*touchTilt\s*&&\s*!reducedMotion\s*&&\s*!resolvedIsBurning\s*\)/
  );
  assert.match(aiCardIndexSrc, /rotateZ,\s*scale,\s*willChange:/);
  assert.match(
    aiCardIndexSrc,
    /rotateX:\s*calcClassicX\(relativeY\),\s*rotateY:\s*calcClassicY\(relativeX\),\s*scale:\s*1/
  );

  // touchAction: 'none' is gated strictly on touchTiltEnabled inside Card.tsx, and multi-touch end guards touches.length === 0
  assert.match(cardSrc, /touchTiltEnabled[\s\S]*touchAction:\s*'none'/);
  assert.match(cardSrc, /event\.touches\.length === 0/);

  // Base card CSS lets carousels swipe sideways and pages scroll: both the
  // Classic and Edition 2 cards use pan-x pan-y (12-09 /explore swipe fix)
  assert.equal(
    (useAICardSrc.match(/touch-action:\s*pan-x pan-y;/g) || []).length,
    2
  );
  assert.doesNotMatch(useAICardSrc, /touch-action:\s*pan-y;/);
  // Touch-tilting optical shader selectors are unconditional while :hover rules are scoped to @media (hover: hover)
  assert.match(useAICardSrc, /&\[data-touch-tilting='true'\]:before/);
  assert.match(
    useAICardSrc,
    /\.card\[data-touch-tilting='true'\]\s+\.card-layer-holo/
  );
  assert.match(
    useAICardSrc,
    /@media \(hover: hover\) \{\s*\.card:hover \.card-layer-holo/
  );
  assert.match(
    useAICardSrc,
    /@media \(hover: hover\) \{\s*&:hover:after/
  );
});
