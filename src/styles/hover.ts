// Keep CSS, Emotion and compatibility mouse events on the same live capability
// check. A large touchscreen and a small desktop window are both common.
export const hoverQuery = '(hover: hover) and (pointer: fine)';
export const noHoverQuery = `not all and ${hoverQuery}`;

// MediaQueryList.matches stays current when the primary input changes.
let capability: MediaQueryList | undefined;
export function canHover() {
  if (typeof window === 'undefined') return false;
  capability ??= window.matchMedia?.(hoverQuery);
  return capability?.matches ?? false;
}

// React derives mouse enter/leave from BOTH over and out. A tap can dispatch
// these compatibility events long after pointerup. Don't cancel default actions,
// clicks, focus, real pointer events (including drags), or touch gestures.
export function installHoverGuard() {
  function guard(event: MouseEvent) {
    const { sourceCapabilities } = event as MouseEvent & {
      sourceCapabilities?: { firesTouchEvents: boolean };
    };
    if (!canHover() || sourceCapabilities?.firesTouchEvents) {
      event.stopPropagation();
    }
  }
  window.addEventListener('mouseover', guard, true);
  window.addEventListener('mouseout', guard, true);
  return () => {
    window.removeEventListener('mouseover', guard, true);
    window.removeEventListener('mouseout', guard, true);
  };
}

// PostCSS and Stylis both supply parsed selector lists. Keep commas inside
// functions intact and skip quoted attribute values and escaped colons.
const hoverToken =
  /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.|[()]|:hover(?![\w-])/gi;

export function splitHoverSelectors(selectors: string[]) {
  const base: string[] = [];
  const hover: string[] = [];
  const touch: string[] = [];
  for (const selector of selectors) {
    let depth = 0;
    let nested = false;
    const inactive = selector.replace(hoverToken, (token) => {
      if (token === '(') depth++;
      if (token === ')') depth--;
      if (token.toLowerCase() !== ':hover') return token;
      if (depth > 0) nested = true;
      return ':nth-child(0)';
    });
    if (inactive === selector) {
      base.push(selector);
    } else {
      hover.push(selector);
      // :is(:hover, :focus-visible) and :not(:hover) can still match on
      // touch. Substitute an impossible pseudo of equal specificity.
      if (nested) touch.push(inactive);
    }
  }
  return { base, hover, touch };
}
