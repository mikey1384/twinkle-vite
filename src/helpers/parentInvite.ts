// A child's link for their parent (Mikey, 2026-12-28): /parent#invite=ABCD-2345.
// The code is after the #, so it never reaches a server log. It waits in this
// browser while the parent makes an account, and is used once they are in.
const KEY = 'twinkle-parent-invite';
const LASTS = 3 * 86_400_000;
let kept = '';

export const parentInviteUrl = (code: string) =>
  `https://www.twin-kle.com/parent#invite=${encodeURIComponent(code)}`;

/** Takes the code out of the address bar. */
export function keepParentInvite(hash: string) {
  const code = new URLSearchParams(hash.replace(/^#/, '')).get('invite') || '';
  if (!/^[A-Z0-9]{4}-?[A-Z0-9]{4}$/i.test(code)) return false;
  kept = code;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // kept for this visit
  }
  return true;
}

export function readParentInvite() {
  try {
    const { code, at } = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (code && Date.now() - at < LASTS) return String(code);
  } catch {
    // only this visit's
  }
  return kept;
}

export function forgetParentInvite() {
  kept = '';
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing stored
  }
}

// A teen ticked "Connect a parent next" while signing up: the window opens once
// their account exists.
let connectNext = false;
export const connectParentNext = () => void (connectNext = true);
export function takeConnectParentNext() {
  const next = connectNext;
  connectNext = false;
  return next;
}

// A child's parent is here: what the child said of their birthday, so the
// parent's form for the child's account opens with it.
let childToMake: { year: number; month: number } | null = null;
export const keepChildToMake = (child: typeof childToMake) =>
  void (childToMake = child);
export const readChildToMake = () => childToMake;
