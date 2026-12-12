// Tab-scoped only. The server verifies the token and linked child on every
// request. A dashboard-only grant must never be used as billing authority.
const PARENT_KEY = 'twinkle-parent-dashboard-session';
const BILLING_KEY = 'twinkle-pass-manage-session';

export interface GuardianSession {
  token: string;
  expiresAt: number;
  emailMasked: string;
  childUserId?: number;
}

export function guardianSessionFromResponse(response: {
  sessionToken?: string;
  expiresAt?: number;
  emailMasked?: string;
  childUserId?: number;
}): GuardianSession {
  if (
    !response?.sessionToken ||
    !Number.isSafeInteger(response.expiresAt) ||
    Number(response.expiresAt) * 1000 <= Date.now()
  ) {
    throw new Error('Please request a fresh sign-in link.');
  }
  return {
    token: response.sessionToken,
    expiresAt: Number(response.expiresAt),
    emailMasked: response.emailMasked || '',
    childUserId: response.childUserId
  };
}

let memorySession: GuardianSession | null = null;

export function readGuardianSession(billing = false): GuardianSession | null {
  let session = memorySession;
  try {
    session = JSON.parse(
      window.sessionStorage.getItem(PARENT_KEY) ||
        window.sessionStorage.getItem(BILLING_KEY) ||
        'null'
    );
  } catch {
    // In private browsing the session can still follow an in-app navigation.
  }
  if (
    !session ||
    typeof session.token !== 'string' ||
    !(Number(session.expiresAt) * 1000 > Date.now()) ||
    (billing && !session.token.startsWith('lp1.'))
  ) return null;
  return session;
}

export function saveGuardianSession(session: GuardianSession | null) {
  memorySession = session;
  try {
    // Retire both keys before changing households or authority.
    window.sessionStorage.removeItem(PARENT_KEY);
    window.sessionStorage.removeItem(BILLING_KEY);
    if (session) {
      window.sessionStorage.setItem(
        session.token.startsWith('lp1.') ? BILLING_KEY : PARENT_KEY,
        JSON.stringify(session)
      );
    }
  } catch {
    // No persistent bearer token outside the current tab.
  }
}

export function firstChargeLabel(seconds: number, lang: 'ko' | 'en') {
  const date = new Intl.DateTimeFormat(lang === 'ko' ? 'ko-KR' : 'en-US', {
    dateStyle: 'long',
    timeStyle: 'short'
  }).format(new Date(seconds * 1000));
  return lang === 'ko' ? `첫 결제 예정일 · ${date}` : `First charge · ${date}`;
}
