// Keyboard focus for a live app (/app/:buildId). A member who arrives in an
// app (from a Challenge on Home, a drop-in, an accepted match) should be able
// to press WASD / J / K at once, without first clicking the game. The host
// page hands focus to the app frame when it is ready, and again when a
// social match is delivered to it, but never takes focus away from someone
// typing in a field or using a modal or drawer.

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
    typeof target.matchKey === 'string' ? target.matchKey : ''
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
