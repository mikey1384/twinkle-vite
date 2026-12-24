// The phone company's identity check window (휴대폰 본인인증), opened through
// PortOne. The result shown here is never trusted: the server asks PortOne
// itself (twinkle-api helpers/user/guardianIdentityCheck.ts).

const SDK_URL = 'https://cdn.portone.io/v2/browser-sdk.js';
const STASH_KEY = 'twinkle-guardian-check';

export interface PhoneCheck {
  checkId: string;
  storeId: string;
  channelKey: string;
}

let loading: Promise<any> | null = null;

/** Loaded ahead of the press, so the window can open right on it. */
export function loadPhoneCheck(): Promise<any> {
  const ready = (window as any).PortOne;
  if (ready) return Promise.resolve(ready);
  loading ||= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => resolve((window as any).PortOne);
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(Object.assign(new Error('sdk'), { code: 'unavailable' }));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * On a computer it resolves when the window closes. A phone leaves this page
 * and comes back to it: the emailed link's secret waits in this tab, and never
 * goes to PortOne in the return address.
 */
export async function openPhoneCheck(token: string, check: PhoneCheck) {
  const sdk = await loadPhoneCheck();
  try {
    sessionStorage.setItem(
      STASH_KEY,
      JSON.stringify({ token, checkId: check.checkId })
    );
  } catch {
    // a phone then has to open the emailed link again
  }
  const result = await sdk.requestIdentityVerification({
    storeId: check.storeId,
    channelKey: check.channelKey,
    identityVerificationId: check.checkId,
    redirectUrl: `${window.location.origin}/signup/guardian?checked=1`
  });
  return { passed: !!result && result.code === undefined };
}

/** Back on the page from a phone's check: which request it was for. */
export function takeReturnedCheck(
  params: URLSearchParams
): { token: string; checkId: string; passed: boolean } | null {
  if (params.get('checked') !== '1') return null;
  try {
    const { token, checkId } = JSON.parse(
      sessionStorage.getItem(STASH_KEY) || '{}'
    );
    if (!token || params.get('identityVerificationId') !== checkId) return null;
    return { token, checkId, passed: !params.get('code') };
  } catch {
    return null;
  }
}
