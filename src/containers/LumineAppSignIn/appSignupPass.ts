import { getGuardianConsent } from '~/helpers/signupPasses';
import { parsedOrigin } from './handBack';

export interface StoredAppPass {
  token: string;
  expiresAt: number;
  shareCode?: string;
}

function passKey(buildId: number, origin: string) {
  return `twinkle-app-signup-pass:${buildId}:${parsedOrigin(origin)}`;
}

function read(key: string): StoredAppPass | null {
  const pass = JSON.parse(localStorage.getItem(key) || 'null');
  if (typeof pass?.token !== 'string' || !pass.token ||
      !(Number(pass.expiresAt) * 1000 > Date.now() + 60_000)) return null;
  return pass;
}

export function readAppPass(buildId: number, origin: string, shareCode: string) {
  if (!parsedOrigin(origin)) return null;
  try {
    const pass = read(passKey(buildId, origin));
    if (pass && ((pass.shareCode || '') === shareCode || getGuardianConsent(pass.token))) {
      return pass;
    }
    // Older passes have no origin. Only an existing guardian request can
    // resume one, since issuing a new token would orphan the approval.
    const legacy = read(`twinkle-app-signup-pass:${buildId}`);
    return legacy && getGuardianConsent(legacy.token) ? legacy : null;
  } catch {
    return null;
  }
}

export function saveAppPass(buildId: number, origin: string, pass: StoredAppPass) {
  try {
    localStorage.setItem(passKey(buildId, origin), JSON.stringify(pass));
  } catch {
    // The component retains the pass for this visit.
  }
}

export function removeAppPass(buildId: number, origin: string, token: string) {
  try {
    for (const key of [passKey(buildId, origin), `twinkle-app-signup-pass:${buildId}`]) {
      if (read(key)?.token === token) localStorage.removeItem(key);
    }
  } catch {
    // Storage may be disabled.
  }
}
