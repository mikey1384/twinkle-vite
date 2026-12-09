// Reads the account a session JWT was issued to (`sub`, set by the API's
// tokenForUser). This is only for binding a request to the account the UI is
// showing; the server still verifies the signature on every request.
export function readAuthTokenUserId(tokenValue?: string | null) {
  if (!tokenValue) return null;
  const [, payload] = tokenValue.split('.');
  if (!payload) return null;
  try {
    const normalizedPayload = payload.replace(/-/g, '+').replace(/_/g, '/');
    const paddedPayload = normalizedPayload.padEnd(
      Math.ceil(normalizedPayload.length / 4) * 4,
      '='
    );
    const userId = Number(JSON.parse(atob(paddedPayload))?.sub);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}

export function authTokenBelongsToUser(
  tokenValue: string | null | undefined,
  userId: number | string | null | undefined
) {
  const expectedUserId = Number(userId);
  return (
    Number.isInteger(expectedUserId) &&
    expectedUserId > 0 &&
    readAuthTokenUserId(tokenValue) === expectedUserId
  );
}

// Raised before an account-bound request is sent with another account's
// credential, or when its credential changed while the request was in flight.
// Callers drop the result silently: the UI is switching accounts.
export const ACCOUNT_CHANGED_ERROR_CODE = 'account_changed';

export function createAccountChangedError() {
  return Object.assign(new Error('The signed-in account changed'), {
    code: ACCOUNT_CHANGED_ERROR_CODE
  });
}

export function isAccountChangedError(error: unknown) {
  return (
    !!error &&
    typeof error === 'object' &&
    (error as { code?: unknown }).code === ACCOUNT_CHANGED_ERROR_CODE
  );
}

// Binds one request to the account the UI is showing (the rewards helpers in
// requestHelpers/notification.ts use the same rule). The credential is read
// once and reused for the request, so a token another tab writes afterwards
// can never authenticate it, and a token that already belongs to someone else
// stops the request before it is sent. `assertStillBound` rejects a response
// whose credential was replaced while it was in flight. Without an expected
// account the request is sent as before.
export function bindRequestToAccount<Config>(
  auth: () => Config,
  expectedUserId?: number | null
) {
  const config = auth();
  if (!expectedUserId) {
    return { config, assertStillBound() {} };
  }
  const credential = (config as any)?.headers?.authorization;
  if (!authTokenBelongsToUser(credential, expectedUserId)) {
    throw createAccountChangedError();
  }
  return {
    config,
    assertStillBound() {
      if ((auth() as any)?.headers?.authorization !== credential) {
        throw createAccountChangedError();
      }
    }
  };
}

// A paid or public write (a Bonus Chance wager, an author's Thanks or reply)
// is never sent unbound: without the displayed viewer it is refused like an
// account switch instead of falling back to whatever token is stored.
export function bindRequestToRequiredAccount<Config>(
  auth: () => Config,
  expectedUserId: number | null | undefined
) {
  const userId = Number(expectedUserId);
  if (!Number.isInteger(userId) || userId <= 0) {
    throw createAccountChangedError();
  }
  return bindRequestToAccount(auth, userId);
}
