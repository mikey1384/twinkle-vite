import {
  findGuideSpotlightTargetElement,
  type TwinkleGuideTargetId
} from './guideSpotlight';

// On phones Today's Progress and the home menu live inside the side menu
// (App/MobileMenu), so Zero and Ciel open it to point at these.
export const PHONE_MENU_GUIDE_TARGETS: ReadonlySet<TwinkleGuideTargetId> =
  new Set<TwinkleGuideTargetId>([
    'earn-entry',
    'today-gains',
    'today-goals',
    'ai-energy-battery'
  ]);
// Heard by containers/App, which owns the menu.
export const GUIDE_PHONE_MENU_EVENT = 'twinkle:guide-phone-menu';
const PHONE_QUERY = '(max-width: 767px)';
const POLL_MS = 120;
// Leaves a page that is still drawing its own copy time to do so first.
const OPEN_AFTER_MS = 240;

let openedForGuide = false;

function setPhoneMenu(open: boolean) {
  openedForGuide = open;
  window.dispatchEvent(
    new CustomEvent(GUIDE_PHONE_MENU_EVENT, { detail: { open } })
  );
}

/** Puts away a menu a tour opened, before it points at the page behind it. */
export function closePhoneMenuForGuide(target: TwinkleGuideTargetId) {
  if (openedForGuide && !PHONE_MENU_GUIDE_TARGETS.has(target)) {
    setPhoneMenu(false);
  }
}

/**
 * Waits for a spotlight's anchor to be on the page. On phones it opens the
 * side menu for the anchors that live there, and waits until it has slid in.
 */
export async function waitForGuideTargetElement(
  target: TwinkleGuideTargetId,
  timeoutMs: number,
  cancelled: () => boolean = () => false
): Promise<Element | null> {
  closePhoneMenuForGuide(target);
  const started = Date.now();
  const inMenu =
    PHONE_MENU_GUIDE_TARGETS.has(target) &&
    window.matchMedia?.(PHONE_QUERY).matches === true;
  let askedForMenu = false;
  let lastLeft: number | null = null;
  for (;;) {
    if (cancelled()) return null;
    const element = findGuideSpotlightTargetElement(target);
    if (element) {
      if (!inMenu) return element;
      const { left } = element.getBoundingClientRect();
      if (left >= 0 && left === lastLeft) return element;
      lastLeft = left;
    } else if (
      inMenu &&
      !askedForMenu &&
      Date.now() - started >= OPEN_AFTER_MS
    ) {
      askedForMenu = true;
      setPhoneMenu(true);
    }
    if (Date.now() - started >= timeoutMs) return null;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
}
