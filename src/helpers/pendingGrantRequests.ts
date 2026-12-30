// Grant requests (Forge craft, AI Card distill) whose outcome may still be
// unknown: the server can commit a grant while its response is lost. These
// entries live outside every component so a remount, a failed reload or a
// socket retirement never drops the original clientRequestId. Replaying
// under that ID returns the historical grant instead of buying a second
// one, whether or not a fresh craft or distill would still be allowed.
//
// An entry exists from send until the server answers definitively (success
// or a 4xx). A transport failure or 5xx leaves it `unresolved`.

type Listener = () => void;

const listeners = new Set<Listener>();
let version = 0;

function emit() {
  version += 1;
  for (const listener of Array.from(listeners)) {
    try {
      listener();
    } catch (error) {
      console.error(error);
    }
  }
}

export function subscribePendingGrants(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPendingGrantsVersion() {
  return version;
}

// A lost response (no HTTP answer) or a 5xx may have settled; a 4xx did not.
export function isUnknownGrantOutcome(error: any) {
  if (!error || typeof error !== 'object') return true;
  if (error.isTransportError) return true;
  const status = Number(error.status);
  return !Number.isFinite(status) || status <= 0 || status >= 500;
}

export function makeGrantRequestId(prefix: string) {
  const safePrefix = String(prefix || 'grant')
    .replace(/[^a-z0-9_-]/gi, '')
    .slice(0, 24);
  const unique =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${safePrefix}-${unique}`;
}

export type PendingGrantStatus = 'sending' | 'unresolved';

function userKey(userId: unknown) {
  const normalized = Number(userId);
  return Number.isFinite(normalized) && normalized > 0 ? normalized : 0;
}

// ---- Forge craft (keyed by member + recipe) ----

export interface PendingForgeRequest {
  recipeSlug: string;
  clientRequestId: string;
  chosenWord?: string;
  stamp?: string;
  // Name Seal: the username they agreed to forge.
  memberName?: string;
  status: PendingGrantStatus;
}

const forgeRequests = new Map<string, PendingForgeRequest>();

function forgeKey(userId: unknown, recipeSlug: string) {
  return `${userKey(userId)}:${recipeSlug}`;
}

export function getPendingForgeRequest({
  userId,
  recipeSlug
}: {
  userId: unknown;
  recipeSlug: string;
}) {
  return forgeRequests.get(forgeKey(userId, recipeSlug)) || null;
}

// Recipes with an unresolved craft for this member, oldest first.
export function getUnresolvedForgeRecipeSlugs(userId: unknown) {
  const prefix = `${userKey(userId)}:`;
  const slugs: string[] = [];
  for (const [key, entry] of forgeRequests) {
    if (key.startsWith(prefix) && entry.status === 'unresolved') {
      slugs.push(entry.recipeSlug);
    }
  }
  return slugs;
}

// The existing request for this recipe (same ID, word and stamp) or a new one.
export function claimForgeRequest({
  userId,
  recipeSlug,
  chosenWord,
  stamp,
  memberName
}: {
  userId: unknown;
  recipeSlug: string;
  chosenWord?: string;
  stamp?: string;
  memberName?: string;
}): PendingForgeRequest {
  const key = forgeKey(userId, recipeSlug);
  const existing = forgeRequests.get(key);
  const entry: PendingForgeRequest = existing
    ? { ...existing, status: 'sending' }
    : {
        recipeSlug,
        clientRequestId: makeGrantRequestId(`forge-${recipeSlug}`),
        chosenWord,
        stamp,
        memberName,
        status: 'sending'
      };
  forgeRequests.set(key, entry);
  emit();
  return entry;
}

export function resolveForgeRequest({
  userId,
  recipeSlug,
  error
}: {
  userId: unknown;
  recipeSlug: string;
  // omitted on success
  error?: unknown;
}) {
  const key = forgeKey(userId, recipeSlug);
  const existing = forgeRequests.get(key);
  if (!existing) return;
  if (error !== undefined && isUnknownGrantOutcome(error)) {
    forgeRequests.set(key, { ...existing, status: 'unresolved' });
  } else {
    forgeRequests.delete(key);
  }
  emit();
}

// ---- AI Card distill (keyed by member + card) ----

export interface PendingDistillRequest {
  cardId: number;
  clientRequestId: string;
  status: PendingGrantStatus;
}

const distillRequests = new Map<string, PendingDistillRequest>();

function distillKey(userId: unknown, cardId: unknown) {
  return `${userKey(userId)}:${Number(cardId) || 0}`;
}

export function getPendingDistillRequest({
  userId,
  cardId
}: {
  userId: unknown;
  cardId: unknown;
}) {
  return distillRequests.get(distillKey(userId, cardId)) || null;
}

export function claimDistillRequest({
  userId,
  cardId
}: {
  userId: unknown;
  cardId: number;
}): PendingDistillRequest {
  const key = distillKey(userId, cardId);
  const existing = distillRequests.get(key);
  const entry: PendingDistillRequest = existing
    ? { ...existing, status: 'sending' }
    : {
        cardId,
        clientRequestId: makeGrantRequestId('distill'),
        status: 'sending'
      };
  distillRequests.set(key, entry);
  emit();
  return entry;
}

export function resolveDistillRequest({
  userId,
  cardId,
  error
}: {
  userId: unknown;
  cardId: number;
  error?: unknown;
}) {
  const key = distillKey(userId, cardId);
  const existing = distillRequests.get(key);
  if (!existing) return;
  if (error !== undefined && isUnknownGrantOutcome(error)) {
    distillRequests.set(key, { ...existing, status: 'unresolved' });
  } else {
    distillRequests.delete(key);
  }
  emit();
}

// Test-only reset.
export function resetPendingGrantRequestsForTest() {
  forgeRequests.clear();
  distillRequests.clear();
  emit();
}
