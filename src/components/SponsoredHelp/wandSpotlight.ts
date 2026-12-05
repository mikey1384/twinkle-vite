// "Show me the real Wand button" (Mikey 12-05, show don't tell): the Wand
// demo in a Zero/Ciel reply links to the member's own profile, whose message
// board always has a comment box with the Wand button, with
// ?highlightWand=<zero|ciel>. WandSpotlightHost (containers/App) reads it,
// takes it off the address at once (nothing stays behind), waits for the real
// button to appear and spotlights it in Zero's or Ciel's voice, the same
// spotlight their own highlight tool uses. It fades by itself or on a tap.

export const WAND_SPOTLIGHT_PARAM = 'highlightWand';
// how long the host looks for the button after the page opens
export const WAND_SPOTLIGHT_FIND_MS = 12_000;
// how long the spotlight stays when nobody taps
export const WAND_SPOTLIGHT_SHOW_MS = 8_000;
// the demo card's own pretend Wand button carries this, so it is never the
// one spotlighted
export const WAND_DEMO_ATTRIBUTE = 'data-wand-demo';

export type WandSpotlightPersona = 'zero' | 'ciel';

export function wandSpotlightPath(
  username: string,
  persona: WandSpotlightPersona
) {
  return `/users/${encodeURIComponent(username)}?${WAND_SPOTLIGHT_PARAM}=${persona}`;
}

// The persona asking for the spotlight, or null when there is none (any
// other value is treated as Zero, so an old or hand-typed link still works).
export function readWandSpotlightParam(
  search: string
): WandSpotlightPersona | null {
  const params = new URLSearchParams(search || '');
  if (!params.has(WAND_SPOTLIGHT_PARAM)) return null;
  return params.get(WAND_SPOTLIGHT_PARAM) === 'ciel' ? 'ciel' : 'zero';
}

// The same search without the spotlight request ('' or '?a=b').
export function withoutWandSpotlightParam(search: string) {
  const params = new URLSearchParams(search || '');
  params.delete(WAND_SPOTLIGHT_PARAM);
  const rest = params.toString();
  return rest ? `?${rest}` : '';
}

interface WandTriggerCandidate {
  closest(selector: string): unknown;
  getClientRects(): { length: number };
}

// The real Wand button to point at: a rendered comment-box Wand button that
// is not part of a demo or of Zero/Ciel's own overlays, the profile message
// board's first when there is one.
export function pickRealWandTrigger<T extends WandTriggerCandidate>(
  candidates: Iterable<T>,
  excludedSelector = `[${WAND_DEMO_ATTRIBUTE}]`
): T | null {
  let fallback: T | null = null;
  for (const candidate of candidates) {
    if (candidate.closest(excludedSelector)) continue;
    if (!candidate.getClientRects().length) continue;
    if (candidate.closest('[data-scroll-anchor-id="profile-home:message-board"]')) {
      return candidate;
    }
    fallback ||= candidate;
  }
  return fallback;
}

export function wandSpotlightCaption() {
  return 'Here’s the real **Wand** button! Tap it in any comment box to add a wand card.';
}
