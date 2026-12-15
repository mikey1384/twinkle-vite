// Keyboard focus for a live app (/app/:buildId). A member who arrives in an
// app (from a Challenge on Home, a drop-in, an accepted match) should be able
// to press WASD / J / K at once, without first clicking the game. The host
// page hands focus to the app frame when it is ready, and again when a
// social match is delivered to it, but never takes focus away from someone
// typing in a field or using a modal or drawer.

import { isJoinAttemptId } from '../../../../helpers/socialWalkups';

const EDITABLE_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [contenteditable="plaintext-only"]';
const OVERLAY_SELECTOR =
  '[role="dialog"], [role="alertdialog"], [aria-modal="true"], dialog[open], [data-drawer], [data-drawer-open="true"]';

interface FocusableLike {
  closest?: (selector: string) => unknown;
  isContentEditable?: boolean;
}

/**
 * True when focus may move to the app frame: nothing focused (or the page
 * body), the frame itself, or a plain control (a button just pressed, such
 * as Challenge). False while the member is typing in a field or working in
 * an open modal or drawer, or whenever any Twinkle modal is open.
 */
export function canAutoFocusRuntimeFrame({
  activeElement,
  openModalCount = 0
}: {
  activeElement: FocusableLike | null | undefined;
  openModalCount?: number;
}): boolean {
  if (openModalCount > 0) return false;
  if (!activeElement) return true;
  if (activeElement.isContentEditable === true) return false;
  if (typeof activeElement.closest !== 'function') return true;
  if (activeElement.closest(EDITABLE_SELECTOR)) return false;
  if (activeElement.closest(OVERLAY_SELECTOR)) return false;
  return true;
}

const SOCIAL_LAUNCH_STATUSES = new Set(['accepted', 'drop-in', 'matched']);

/**
 * A key for a launch target that puts the member straight into a social
 * match (accepted 1v1, drop-in, matched), or null for any other target
 * (waiting, watching, a notification...). A new key means a new launch the
 * frame should get focus for.
 */
export function socialLaunchFocusKey(launchTarget: any): string | null {
  const target = launchTarget?.target;
  if (launchTarget?.source !== 'social' || target?.kind !== 'social') return null;
  if (!SOCIAL_LAUNCH_STATUSES.has(target.status)) return null;
  return [
    target.status,
    Number(target.hostUserId) || 0,
    typeof target.matchKey === 'string' ? target.matchKey : '',
    ...(target.status === 'drop-in' && isJoinAttemptId(target.joinAttemptId)
      ? [target.joinAttemptId] : [])
  ].join(':');
}

/** Focus the frame without scrolling the page to it. */
export function focusRuntimeFrame(frame: HTMLIFrameElement | null | undefined) {
  if (!frame) return false;
  try {
    frame.focus({ preventScroll: true });
  } catch {
    frame.focus();
  }
  return true;
}

/**
 * True when the frame is on screen in a way that can take focus. A frame
 * inside a hidden keep-alive layer (`visibility: hidden`, `data-active` false)
 * or a `display: none` subtree silently ignores `.focus()`. Opacity does not
 * matter: a transparent frame can still take focus.
 */
export function isRuntimeFrameRendered(
  frame: HTMLIFrameElement | null | undefined
): boolean {
  if (!frame) return false;
  if (frame.isConnected === false) return false;
  const checkVisibility = (frame as any).checkVisibility;
  if (typeof checkVisibility === 'function') {
    try {
      return Boolean(
        checkVisibility.call(frame, {
          visibilityProperty: true,
          checkVisibilityCSS: true
        })
      );
    } catch {
      // fall through to the computed style check
    }
  }
  try {
    const view = frame.ownerDocument?.defaultView;
    const style = view?.getComputedStyle?.(frame);
    if (style && (style.visibility === 'hidden' || style.display === 'none')) {
      return false;
    }
    if (typeof frame.getClientRects === 'function') {
      return frame.getClientRects().length > 0;
    }
  } catch {
    // treat an unreadable style as rendered; focus() itself is harmless
  }
  return true;
}

export const RUNTIME_FRAME_FOCUS_MAX_ATTEMPTS = 10;

/**
 * One focus handoff to the live app frame (a launch, a reveal, a delivered
 * match). Tries on the next animation frame and keeps retrying, a bounded
 * number of frames, while the frame is not yet rendered (the keep-alive layer
 * just flipped from hidden to visible) or focus did not land. Stops for good
 * as soon as the rendered frame has focus, or the member is typing in a field or
 * using a modal or drawer. Returns a cancel function.
 */
export function startRuntimeFrameFocusHandoff({
  getFrame,
  getActiveElement,
  getOpenModalCount = () => 0,
  isFrameRendered = isRuntimeFrameRendered,
  requestFrame,
  cancelFrame,
  maxAttempts = RUNTIME_FRAME_FOCUS_MAX_ATTEMPTS,
  onGiveUp
}: {
  getFrame: () => HTMLIFrameElement | null | undefined;
  getActiveElement: () => unknown;
  getOpenModalCount?: () => number;
  isFrameRendered?: (frame: HTMLIFrameElement) => boolean;
  requestFrame: (callback: () => void) => number;
  cancelFrame: (handle: number) => void;
  maxAttempts?: number;
  // Every attempt ran out without focus landing (never called for a member
  // typing or in a modal, nor on cancel): why the last attempt failed.
  onGiveUp?: (reason: 'no_frame' | 'not_rendered' | 'focus_refused') => void;
}): () => void {
  let handle: number | null = null;
  let attempts = 0;
  let finished = false;

  function finish() {
    finished = true;
    handle = null;
  }

  function attempt() {
    handle = null;
    if (finished) return;
    attempts += 1;
    const frame = getFrame();
    const rendered = frame ? isFrameRendered(frame) : false;
    // Done only when a rendered frame has focus: a frame in a hidden layer
    // can still be document.activeElement while its keys go nowhere.
    if (frame && rendered && getActiveElement() === frame) return finish();
    // A typing/modal/drawer blocker cancels the handoff for good, even when
    // the iframe ref has not attached yet, so a frame that attaches later
    // never steals focus from the member.
    if (
      !canAutoFocusRuntimeFrame({
        activeElement: getActiveElement() as FocusableLike | null,
        openModalCount: getOpenModalCount()
      })
    ) {
      return finish();
    }
    if (frame && rendered) {
      focusRuntimeFrame(frame);
      if (getActiveElement() === frame) return finish();
    }
    if (attempts >= maxAttempts) {
      finish();
      if (onGiveUp) {
        try {
          onGiveUp(!frame ? 'no_frame' : !rendered ? 'not_rendered' : 'focus_refused');
        } catch {
          // a report never affects the handoff
        }
      }
      return;
    }
    handle = requestFrame(attempt);
  }

  handle = requestFrame(attempt);
  return () => {
    if (handle !== null) cancelFrame(handle);
    finish();
  };
}
