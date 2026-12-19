// Input types that never open the on-screen keyboard.
const NON_TEXT_INPUT_TYPES = new Set([
  'button',
  'checkbox',
  'color',
  'file',
  'hidden',
  'image',
  'radio',
  'range',
  'reset',
  'submit'
]);

export const CHAT_MOBILE_KEYBOARD_MAX_WIDTH = 767;
export const CHAT_MOBILE_KEYBOARD_SHRINK_THRESHOLD_PX = 150;
export const CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX = 1;
export const CHAT_MOBILE_KEYBOARD_PINCH_TOLERANCE = 0.01;
export const CHAT_MOBILE_KEYBOARD_SWIPE_THRESHOLD_PX = 10;

// Bounded post-dismiss restore passes: iOS animates the keyboard down over
// ~250ms and WebKit can re-apply a stale visualViewport pan or caret-reveal
// scroll after animation completes. Never runs past 600ms.
export const CHAT_MOBILE_KEYBOARD_RESTORE_DELAYS_MS = [
  0, 120, 300, 600
] as const;

export interface EditableElementLike {
  isContentEditable?: boolean;
  tagName?: string;
  readOnly?: boolean;
  type?: string;
}

export interface ChatMobileEnvironmentInput {
  innerWidth: number;
  maxTouchPoints: number;
  hasTouchStart: boolean;
  userAgent: string;
}

export interface ChatKeyboardViewportSnapshot {
  layoutHeight: number;
  visualViewportHeight: number | null;
  visualViewportOffsetTop: number;
  visualViewportOffsetLeft: number;
  visualViewportScale: number;
  windowScrollX: number;
  windowScrollY: number;
  documentElementScrollTop: number;
  documentElementScrollLeft: number;
  bodyScrollTop: number;
  bodyScrollLeft: number;
  appScrollTop: number | null;
  appScrollLeft: number | null;
  hasFocusedEditable: boolean;
}

export interface ChatKeyboardRestoreActions {
  skipped: boolean;
  shouldScrollWindowToOrigin: boolean;
  shouldResetDocumentElementScrollTop: boolean;
  shouldResetDocumentElementScrollLeft: boolean;
  shouldResetBodyScrollTop: boolean;
  shouldResetBodyScrollLeft: boolean;
  shouldResetAppScrollTop: boolean;
  nextAppScrollLeft: number | null;
  allOffsetsSettled: boolean;
}

export interface ChatKeyboardSessionState {
  active: boolean;
  savedScrollLeft: number | null;
  intentionalHorizontalSwipe: boolean;
  keyboardOpen: boolean;
  keyboardHeightShrunk: boolean;
  dismissedWhileFocused: boolean;
  settledAfterDismiss: boolean;
  restorePending: boolean;
}

export interface ChatMobileKeyboardRestoreAdapter {
  readSnapshot: () => ChatKeyboardViewportSnapshot;
  isEditableElement: (target: unknown) => boolean;
  scrollWindowToOrigin: () => void;
  resetDocumentElementScrollTop: () => void;
  resetDocumentElementScrollLeft: () => void;
  resetBodyScrollTop: () => void;
  resetBodyScrollLeft: () => void;
  resetAppScrollTop: () => void;
  setAppScrollLeft: (left: number) => void;
  setTimeout: (callback: () => void, delayMs: number) => number;
  clearTimeout: (timerId: number) => void;
  requestAnimationFrame: (callback: () => void) => number;
  cancelAnimationFrame: (frameId: number) => void;
}

export interface ChatMobileKeyboardRestoreController {
  handleFocusIn: (target: unknown) => void;
  handleFocusOut: (relatedTarget?: unknown) => void;
  handleVisualViewportResize: () => void;
  handleVisualViewportScroll: () => void;
  handleOrientationChange: () => void;
  handleResume: () => void;
  handleTouchStart: (touches: ArrayLike<{ clientX: number; clientY: number }>) => void;
  handleTouchMove: (touches: ArrayLike<{ clientX: number; clientY: number }>) => void;
  handleTouchEnd: () => void;
  getState: () => Readonly<ChatKeyboardSessionState>;
  destroy: () => void;
}

export function isChatMobileKeyboardEnvironment({
  innerWidth,
  maxTouchPoints,
  hasTouchStart,
  userAgent
}: ChatMobileEnvironmentInput): boolean {
  if (innerWidth > 0 && innerWidth <= CHAT_MOBILE_KEYBOARD_MAX_WIDTH) {
    return true;
  }
  if (maxTouchPoints > 0 || hasTouchStart) {
    return true;
  }
  return /iPhone|iPad|iPod|Android|Mobile/i.test(userAgent || '');
}

export function isEditableChatElement(
  element: EditableElementLike | null | undefined
): boolean {
  if (!element) return false;
  if (element.isContentEditable) return true;
  const tagName = String(element.tagName || '').toUpperCase();
  if (tagName === 'TEXTAREA') {
    return !element.readOnly;
  }
  if (tagName !== 'INPUT') return false;
  if (element.readOnly) return false;
  const inputType = String(element.type || 'text').toLowerCase();
  return !NON_TEXT_INPUT_TYPES.has(inputType);
}

export function isPinchZoomedScale(scale: number | null | undefined): boolean {
  return Math.abs((scale || 1) - 1) > CHAT_MOBILE_KEYBOARD_PINCH_TOLERANCE;
}

export function isViewportHeightShrunkForKeyboard({
  layoutHeight,
  visualViewportHeight,
  visualViewportScale
}: {
  layoutHeight: number;
  visualViewportHeight: number | null;
  visualViewportScale: number;
}): boolean {
  if (isPinchZoomedScale(visualViewportScale)) return false;
  if (!(layoutHeight > 0) || visualViewportHeight === null) return false;
  return (
    layoutHeight - visualViewportHeight >=
    CHAT_MOBILE_KEYBOARD_SHRINK_THRESHOLD_PX
  );
}

export function isChatKeyboardOpen({
  layoutHeight,
  visualViewportHeight,
  visualViewportOffsetTop,
  visualViewportOffsetLeft,
  visualViewportScale,
  hasFocusedEditable,
  dismissedWhileFocused = false
}: {
  layoutHeight: number;
  visualViewportHeight: number | null;
  visualViewportOffsetTop: number;
  visualViewportOffsetLeft: number;
  visualViewportScale: number;
  hasFocusedEditable: boolean;
  dismissedWhileFocused?: boolean;
}): boolean {
  if (isPinchZoomedScale(visualViewportScale)) return false;
  if (
    isViewportHeightShrunkForKeyboard({
      layoutHeight,
      visualViewportHeight,
      visualViewportScale
    })
  ) {
    return true;
  }
  if (
    hasFocusedEditable &&
    !dismissedWhileFocused &&
    (visualViewportOffsetTop > CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX ||
      visualViewportOffsetLeft > CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX)
  ) {
    return true;
  }
  return false;
}

export function isIntentionalHorizontalSwipe({
  startX,
  startY,
  currentX,
  currentY
}: {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
}): boolean {
  const dx = Math.abs(currentX - startX);
  const dy = Math.abs(currentY - startY);
  return dx > CHAT_MOBILE_KEYBOARD_SWIPE_THRESHOLD_PX && dx > dy;
}

export function computeChatKeyboardRestoreActions({
  session,
  snapshot
}: {
  session: Readonly<ChatKeyboardSessionState>;
  snapshot: ChatKeyboardViewportSnapshot;
}): ChatKeyboardRestoreActions {
  const noOp: ChatKeyboardRestoreActions = {
    skipped: true,
    shouldScrollWindowToOrigin: false,
    shouldResetDocumentElementScrollTop: false,
    shouldResetDocumentElementScrollLeft: false,
    shouldResetBodyScrollTop: false,
    shouldResetBodyScrollLeft: false,
    shouldResetAppScrollTop: false,
    nextAppScrollLeft: null,
    allOffsetsSettled: false
  };

  if (!session.active) return noOp;
  if (isPinchZoomedScale(snapshot.visualViewportScale)) return noOp;

  const keyboardOpen = isChatKeyboardOpen({
    layoutHeight: snapshot.layoutHeight,
    visualViewportHeight: snapshot.visualViewportHeight,
    visualViewportOffsetTop: snapshot.visualViewportOffsetTop,
    visualViewportOffsetLeft: snapshot.visualViewportOffsetLeft,
    visualViewportScale: snapshot.visualViewportScale,
    hasFocusedEditable: snapshot.hasFocusedEditable,
    dismissedWhileFocused: session.dismissedWhileFocused
  });
  if (keyboardOpen) return noOp;

  const shouldResetDocumentElementScrollTop =
    snapshot.documentElementScrollTop !== 0;
  const shouldResetDocumentElementScrollLeft =
    snapshot.documentElementScrollLeft !== 0;
  const shouldResetBodyScrollTop = snapshot.bodyScrollTop !== 0;
  const shouldResetBodyScrollLeft = snapshot.bodyScrollLeft !== 0;
  const shouldScrollWindowToOrigin =
    snapshot.windowScrollY !== 0 ||
    snapshot.windowScrollX !== 0 ||
    shouldResetDocumentElementScrollTop ||
    shouldResetDocumentElementScrollLeft ||
    shouldResetBodyScrollTop ||
    shouldResetBodyScrollLeft ||
    snapshot.visualViewportOffsetTop >
      CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX ||
    snapshot.visualViewportOffsetLeft >
      CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX;

  const shouldResetAppScrollTop =
    snapshot.appScrollTop !== null && snapshot.appScrollTop !== 0;

  let nextAppScrollLeft: number | null = null;
  if (
    !session.intentionalHorizontalSwipe &&
    session.savedScrollLeft !== null &&
    snapshot.appScrollLeft !== null &&
    Math.abs(snapshot.appScrollLeft - session.savedScrollLeft) >
      CHAT_MOBILE_KEYBOARD_OFFSET_TOLERANCE_PX
  ) {
    nextAppScrollLeft = session.savedScrollLeft;
  }

  const allOffsetsSettled =
    !shouldScrollWindowToOrigin &&
    !shouldResetAppScrollTop &&
    nextAppScrollLeft === null;

  return {
    skipped: false,
    shouldScrollWindowToOrigin,
    shouldResetDocumentElementScrollTop,
    shouldResetDocumentElementScrollLeft,
    shouldResetBodyScrollTop,
    shouldResetBodyScrollLeft,
    shouldResetAppScrollTop,
    nextAppScrollLeft,
    allOffsetsSettled
  };
}

export function createChatMobileKeyboardRestoreController(
  adapter: ChatMobileKeyboardRestoreAdapter
): ChatMobileKeyboardRestoreController {
  const session: ChatKeyboardSessionState = {
    active: false,
    savedScrollLeft: null,
    intentionalHorizontalSwipe: false,
    keyboardOpen: false,
    keyboardHeightShrunk: false,
    dismissedWhileFocused: false,
    settledAfterDismiss: false,
    restorePending: false
  };

  let touchStart: { x: number; y: number } | null = null;
  let focusOutFrameId: number | null = null;
  let restoreTimerIds: number[] = [];
  let destroyed = false;

  return {
    handleFocusIn,
    handleFocusOut,
    handleVisualViewportResize,
    handleVisualViewportScroll,
    handleOrientationChange,
    handleResume,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    getState: () => ({ ...session }),
    destroy
  };

  function clearFocusOutFrame() {
    if (focusOutFrameId !== null) {
      adapter.cancelAnimationFrame(focusOutFrameId);
      focusOutFrameId = null;
    }
  }

  function clearRestoreTimers() {
    for (const timerId of restoreTimerIds) {
      adapter.clearTimeout(timerId);
    }
    restoreTimerIds = [];
    session.restorePending = false;
  }

  function resetSession() {
    clearFocusOutFrame();
    clearRestoreTimers();
    touchStart = null;
    session.active = false;
    session.savedScrollLeft = null;
    session.intentionalHorizontalSwipe = false;
    session.keyboardOpen = false;
    session.keyboardHeightShrunk = false;
    session.dismissedWhileFocused = false;
    session.settledAfterDismiss = false;
    session.restorePending = false;
  }

  function syncKeyboardFlags(snapshot: ChatKeyboardViewportSnapshot) {
    const heightShrunk = isViewportHeightShrunkForKeyboard({
      layoutHeight: snapshot.layoutHeight,
      visualViewportHeight: snapshot.visualViewportHeight,
      visualViewportScale: snapshot.visualViewportScale
    });
    const open = isChatKeyboardOpen({
      layoutHeight: snapshot.layoutHeight,
      visualViewportHeight: snapshot.visualViewportHeight,
      visualViewportOffsetTop: snapshot.visualViewportOffsetTop,
      visualViewportOffsetLeft: snapshot.visualViewportOffsetLeft,
      visualViewportScale: snapshot.visualViewportScale,
      hasFocusedEditable: snapshot.hasFocusedEditable,
      dismissedWhileFocused: session.dismissedWhileFocused
    });
    session.keyboardHeightShrunk = heightShrunk;
    session.keyboardOpen = open;
    return { heightShrunk, open };
  }

  function handleFocusIn(target: unknown) {
    if (destroyed || !adapter.isEditableElement(target)) return;
    clearFocusOutFrame();
    const shouldRebaseline =
      !session.active ||
      (session.restorePending && session.intentionalHorizontalSwipe) ||
      session.settledAfterDismiss;
    clearRestoreTimers();

    const snapshot = adapter.readSnapshot();
    if (shouldRebaseline) {
      session.active = true;
      session.savedScrollLeft = snapshot.appScrollLeft;
      session.intentionalHorizontalSwipe = false;
      session.settledAfterDismiss = false;
    }
    session.dismissedWhileFocused = false;
    syncKeyboardFlags({ ...snapshot, hasFocusedEditable: true });
  }

  function handleFocusOut(relatedTarget?: unknown) {
    if (destroyed || !session.active) return;
    if (adapter.isEditableElement(relatedTarget)) {
      return;
    }
    clearFocusOutFrame();
    focusOutFrameId = adapter.requestAnimationFrame(() => {
      focusOutFrameId = null;
      if (destroyed || !session.active) return;
      const snapshot = adapter.readSnapshot();
      if (snapshot.hasFocusedEditable) {
        return;
      }
      session.dismissedWhileFocused = false;
      syncKeyboardFlags(snapshot);
      scheduleRestorePasses();
    });
  }

  function handleVisualViewportResize() {
    if (destroyed || !session.active) return;
    const snapshot = adapter.readSnapshot();
    if (isPinchZoomedScale(snapshot.visualViewportScale)) return;

    const wasHeightShrunk = session.keyboardHeightShrunk;
    const nowHeightShrunk = isViewportHeightShrunkForKeyboard({
      layoutHeight: snapshot.layoutHeight,
      visualViewportHeight: snapshot.visualViewportHeight,
      visualViewportScale: snapshot.visualViewportScale
    });

    if (nowHeightShrunk) {
      clearRestoreTimers();
      session.dismissedWhileFocused = false;
      session.settledAfterDismiss = false;
      session.keyboardHeightShrunk = true;
      session.keyboardOpen = true;
      return;
    }

    if (wasHeightShrunk && !nowHeightShrunk) {
      // Keyboard height returned to full layout height: either the user tapped
      // the iOS keyboard's Dismiss button while the field stayed focused, or
      // the dismiss animation after focusout just finished.
      session.keyboardHeightShrunk = false;
      session.keyboardOpen = false;
      session.dismissedWhileFocused = snapshot.hasFocusedEditable;
      scheduleRestorePasses();
      return;
    }

    syncKeyboardFlags(snapshot);
  }

  function handleVisualViewportScroll() {
    if (destroyed || !session.active) return;
    const snapshot = adapter.readSnapshot();
    if (isPinchZoomedScale(snapshot.visualViewportScale)) return;
    syncKeyboardFlags(snapshot);
  }

  function handleOrientationChange() {
    if (destroyed || !session.active) return;
    // Viewport width changes across rotation, so a pre-rotation pixel
    // scrollLeft snapshot no longer corresponds to the same panel boundary.
    session.savedScrollLeft = null;
    const snapshot = adapter.readSnapshot();
    if (isPinchZoomedScale(snapshot.visualViewportScale)) return;
    const { open } = syncKeyboardFlags(snapshot);
    if (!open) {
      scheduleRestorePasses();
    }
  }

  function handleResume() {
    if (destroyed || !session.active) return;
    const snapshot = adapter.readSnapshot();
    if (isPinchZoomedScale(snapshot.visualViewportScale)) return;
    const { open } = syncKeyboardFlags(snapshot);
    if (!open && !snapshot.hasFocusedEditable) {
      scheduleRestorePasses();
    }
  }

  function handleTouchStart(
    touches: ArrayLike<{ clientX: number; clientY: number }>
  ) {
    if (destroyed || !session.active) return;
    if (touches.length !== 1) {
      touchStart = null;
      return;
    }
    const touch = touches[0];
    touchStart = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchMove(
    touches: ArrayLike<{ clientX: number; clientY: number }>
  ) {
    if (destroyed || !session.active || !touchStart) return;
    if (touches.length !== 1) {
      touchStart = null;
      return;
    }
    const touch = touches[0];
    if (
      isIntentionalHorizontalSwipe({
        startX: touchStart.x,
        startY: touchStart.y,
        currentX: touch.clientX,
        currentY: touch.clientY
      })
    ) {
      session.intentionalHorizontalSwipe = true;
    }
  }

  function handleTouchEnd() {
    touchStart = null;
  }

  function scheduleRestorePasses() {
    clearRestoreTimers();
    session.restorePending = true;
    const lastIndex = CHAT_MOBILE_KEYBOARD_RESTORE_DELAYS_MS.length - 1;
    restoreTimerIds = CHAT_MOBILE_KEYBOARD_RESTORE_DELAYS_MS.map(
      (delay, index) =>
        adapter.setTimeout(() => {
          runRestorePass(index === lastIndex);
        }, delay)
    );
  }

  function runRestorePass(isFinal: boolean) {
    if (destroyed || !session.active) return;
    const snapshot = adapter.readSnapshot();
    const actions = computeChatKeyboardRestoreActions({
      session,
      snapshot
    });

    if (!actions.skipped) {
      if (actions.shouldResetDocumentElementScrollTop) {
        adapter.resetDocumentElementScrollTop();
      }
      if (actions.shouldResetDocumentElementScrollLeft) {
        adapter.resetDocumentElementScrollLeft();
      }
      if (actions.shouldResetBodyScrollTop) {
        adapter.resetBodyScrollTop();
      }
      if (actions.shouldResetBodyScrollLeft) {
        adapter.resetBodyScrollLeft();
      }
      if (actions.shouldScrollWindowToOrigin) {
        adapter.scrollWindowToOrigin();
      }
      if (actions.shouldResetAppScrollTop) {
        adapter.resetAppScrollTop();
      }
      if (actions.nextAppScrollLeft !== null) {
        adapter.setAppScrollLeft(actions.nextAppScrollLeft);
      }
    }

    if (!isFinal) return;

    restoreTimerIds = [];
    session.restorePending = false;

    const settledSnapshot = adapter.readSnapshot();
    const heightStillShrunk = isViewportHeightShrunkForKeyboard({
      layoutHeight: settledSnapshot.layoutHeight,
      visualViewportHeight: settledSnapshot.visualViewportHeight,
      visualViewportScale: settledSnapshot.visualViewportScale
    });

    if (!settledSnapshot.hasFocusedEditable) {
      if (!heightStillShrunk) {
        resetSession();
      } else {
        // Keyboard is still animating down past 600ms; keep the session active
        // (with no pending timers) so the upcoming visualViewport resize can
        // trigger the restore as soon as height recovers.
        session.keyboardHeightShrunk = true;
        session.keyboardOpen = true;
      }
      return;
    }

    if (!heightStillShrunk) {
      // Field remained focused after keyboard dismissal (e.g. iOS Dismiss key):
      // re-baseline from the settled position for the next keyboard open.
      session.savedScrollLeft = settledSnapshot.appScrollLeft;
      session.intentionalHorizontalSwipe = false;
      session.keyboardOpen = false;
      session.keyboardHeightShrunk = false;
      session.dismissedWhileFocused = false;
      session.settledAfterDismiss = true;
    }
  }

  function destroy() {
    destroyed = true;
    resetSession();
  }
}
