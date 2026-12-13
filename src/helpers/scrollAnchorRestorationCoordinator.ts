const defaultSuppressionDurationMs = 1200;
const scrollAnchorRestoreCancelEventName =
  'twinkle-scroll-anchor-restore-cancel';
const scrollAnchorTopResetEventName = 'twinkle-scroll-anchor-top-reset';
const scrollAnchorExternalSaveEventName = 'twinkle-scroll-anchor-external-save';
const scrollAnchorTopPinReleaseEventName =
  'twinkle-scroll-anchor-top-pin-release';

let scrollAnchorSaveSuppressedUntil = 0;
let scrollAnchorRestoreSuppressedUntil = 0;
// Observer-driven restores can re-pin long after the last save suppression.
const activeRestores = new Set<symbol>();

export function beginScrollAnchorRestore() {
  const token = Symbol();
  activeRestores.add(token);
  return () => {
    activeRestores.delete(token);
  };
}

export function scrollAnchorRestoreIsActive() {
  return activeRestores.size > 0;
}

let appOwnsScrollRestorationFlag = false;

// The app can only honor scroll ownership for same-document navigation — its
// anchor cache is in-memory — and the browser's async-restore race only
// exists after the first same-document navigation. Ownership is therefore
// handed over exactly once, at the first in-app pushState (see main.tsx).
// Before that, native restoration handles cross-document arrivals (reload,
// bfcache-evicted returns) and the non-user save guard stays disarmed so the
// browser's deferred restore is adopted as the anchor rather than tainted.
export function markAppScrollOwnershipTaken() {
  appOwnsScrollRestorationFlag = true;
}

export function appOwnsScrollRestoration() {
  return appOwnsScrollRestorationFlag;
}

export function cancelScrollAnchorRestores() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(scrollAnchorRestoreCancelEventName));
}

export function addScrollAnchorRestoreCancelListener(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const eventListener = () => listener();
  window.addEventListener(scrollAnchorRestoreCancelEventName, eventListener);
  return () =>
    window.removeEventListener(scrollAnchorRestoreCancelEventName, eventListener);
}

export function requestActiveScrollAnchorTopReset() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(scrollAnchorTopResetEventName));
}

export function addScrollAnchorTopResetListener(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const eventListener = () => listener();
  window.addEventListener(scrollAnchorTopResetEventName, eventListener);
  return () =>
    window.removeEventListener(scrollAnchorTopResetEventName, eventListener);
}

// An external anchor write (saveScrollAnchorForElement) has no restore in
// flight, so the hook instance currently mounted for that key must mark the
// new signature as settled or its natural scroll saves freeze until remount.
// An event (not module state) so the exemption dies with the instance: a
// remounted hook must still treat that same saved anchor as a pending restore
// and block saves until it lands.
export function notifyScrollAnchorExternalSave(anchorKey: string) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(scrollAnchorExternalSaveEventName, { detail: anchorKey })
  );
}

export function addScrollAnchorExternalSaveListener(
  listener: (anchorKey: string) => void
) {
  if (typeof window === 'undefined') return () => {};
  const eventListener = (event: Event) =>
    listener((event as CustomEvent<string>).detail);
  window.addEventListener(scrollAnchorExternalSaveEventName, eventListener);
  return () =>
    window.removeEventListener(
      scrollAnchorExternalSaveEventName,
      eventListener
    );
}

// After a forward navigation the hook briefly pins the document at the top
// against iOS re-applying the previous page's offset (see scrollTopPin.ts).
// App code that deliberately scrolls the document right after navigating
// (centering a home feed comment-intent target, the website agent's
// spotlight) calls this first so the pin lets its scroll stand.
export function releaseScrollAnchorTopPin() {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new Event(scrollAnchorTopPinReleaseEventName));
}

export function addScrollAnchorTopPinReleaseListener(listener: () => void) {
  if (typeof window === 'undefined') return () => {};
  const eventListener = () => listener();
  window.addEventListener(scrollAnchorTopPinReleaseEventName, eventListener);
  return () =>
    window.removeEventListener(
      scrollAnchorTopPinReleaseEventName,
      eventListener
    );
}

export function suppressScrollAnchorSaves(
  durationMs = defaultSuppressionDurationMs
) {
  scrollAnchorSaveSuppressedUntil = Math.max(
    scrollAnchorSaveSuppressedUntil,
    Date.now() + durationMs
  );
}

export function suppressScrollAnchorRestores(
  durationMs = defaultSuppressionDurationMs
) {
  scrollAnchorRestoreSuppressedUntil = Math.max(
    scrollAnchorRestoreSuppressedUntil,
    Date.now() + durationMs
  );
}

export function scrollAnchorSavesAreSuppressed() {
  return Date.now() < scrollAnchorSaveSuppressedUntil;
}

export function scrollAnchorRestoresAreSuppressed() {
  return Date.now() < scrollAnchorRestoreSuppressedUntil;
}
