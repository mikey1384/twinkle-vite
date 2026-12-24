// Stripe's page confirms the guardian's card and comes back here. The emailed
// link's secret waits in this tab meanwhile: it never goes to Stripe. Whether the
// card was accepted is for the server to ask (twinkle-api guardianCardCheck.ts).
const STASH_KEY = 'twinkle-guardian-check';

/** False when this browser can't keep it: the way back would be lost. */
export function keepForReturn(token: string) {
  try {
    sessionStorage.setItem(STASH_KEY, token);
    return true;
  } catch {
    return false;
  }
}

/** Back from Stripe: which request it was, and whether they went through with it. */
export function takeReturn(params: URLSearchParams) {
  const checked = params.get('checked');
  if (checked !== '1' && checked !== '0') return null;
  let token = '';
  try {
    token = sessionStorage.getItem(STASH_KEY) || '';
  } catch {
    // the page then asks them to open the email again
  }
  return { token, finished: checked === '1' };
}

/** The answer is in: the secret needn't stay in this tab. */
export function forgetReturn() {
  try {
    sessionStorage.removeItem(STASH_KEY);
  } catch {
    // nothing was kept
  }
}
