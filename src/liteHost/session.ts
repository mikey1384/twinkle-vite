// Sign in with Twinkle on a Lumine app's own address (lite host side).
// See twinkle-api helpers/build/appHosting/appSession.ts for the whole flow.
// The app pass and refresh token live in this origin's localStorage (the
// app's code runs on another origin and can never read them).
import { getTwinkleDeviceId } from '~/helpers/userDataHelpers';
import { appendLiteHostAmbassadorParams } from './ambassadorAttribution';
import { appendLiteHostShareCodeParam } from './shareCode';

// Canonical Twinkle production web origins that may host /lumine-app/signin.
// Accepting all four when a hosted app's baked host.html points to any of them
// keeps "Sign in with Twinkle" working seamlessly across dual-origin operation
// and siteOrigin transitions without relaxing the strict origin allowlist.
const CANONICAL_TWINKLE_AUTH_ORIGINS: ReadonlySet<string> = new Set([
  'https://www.twin-kle.com',
  'https://twin-kle.com',
  'https://www.twinkle.network',
  'https://twinkle.network'
]);

export function trustedTwinkleAuthOrigins(siteOrigin: string): Set<string> {
  const allowed = new Set<string>();
  let normalized = '';
  try {
    const parsed = new URL(String(siteOrigin || '').trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      normalized = parsed.origin.toLowerCase();
    }
  } catch {
    return allowed;
  }
  if (!normalized) return allowed;
  allowed.add(normalized);
  if (CANONICAL_TWINKLE_AUTH_ORIGINS.has(normalized)) {
    for (const origin of CANONICAL_TWINKLE_AUTH_ORIGINS) {
      allowed.add(origin);
    }
  }
  return allowed;
}

export interface LiteHostConfig {
  v: number;
  buildId: number;
  versionId: number;
  slug: string;
  title: string;
  description: string;
  owner: { id: number; username: string };
  thumbnailUrl: string | null;
  root: string;
  runOrigin: string;
  frameSrc: string;
  apiOrigin: string;
  siteOrigin: string;
  // Optional Showcase front-door URL override (e.g., https://lumine.app at launch)
  showcaseOrigin?: string;
  publishedAt: number;
  // the app's code calls Twinkle.ai (the API scans it at publish): the AI
  // banner shows up front for guests and app-only players
  usesAi?: boolean;
}

export interface AppSession {
  accessToken: string;
  expiresAt: number;
  refreshToken: string;
  user: { id: number; username: string };
  scopes: string[];
  // who this is inside the app (twinkle-api appHosting/appPlayers.ts)
  appPlayer?: { id: number; kind: 'twinkle' | 'app'; linked: boolean } | null;
}

const SESSION_KEY = (buildId: number) => `lumine-app-session:${buildId}`;
const PKCE_KEY = (buildId: number) => `lumine-app-pkce:${buildId}`;

function storageGet(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function storageSet(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // private mode: the session lasts this page only
  }
}

function base64Url(bytes: Uint8Array) {
  let binary = '';
  bytes.forEach((byte) => (binary += String.fromCharCode(byte)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function createPkcePair() {
  const verifierBytes = new Uint8Array(32);
  crypto.getRandomValues(verifierBytes);
  const verifier = base64Url(verifierBytes);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

export function createSessionStore(
  config: LiteHostConfig,
  {
    beforeSignedIn,
    waitForShareDecision
  }: {
    waitForShareDecision?: () => Promise<void>;
    // Runs with a new session's pass before the app hears about it (the
    // guest's on-device progress is carried over first, so the app's first
    // read as the member already finds it). Never blocks for long.
    beforeSignedIn?: (accessToken: string) => Promise<void>;
  } = {}
) {
  let session: AppSession | null = null;
  let refreshing: Promise<AppSession | null> | null = null;
  const listeners = new Set<(session: AppSession | null) => void>();
  try {
    const raw = storageGet(SESSION_KEY(config.buildId));
    session = raw ? (JSON.parse(raw) as AppSession) : null;
  } catch {
    session = null;
  }

  function set(next: AppSession | null) {
    session = next;
    storageSet(SESSION_KEY(config.buildId), next ? JSON.stringify(next) : null);
    listeners.forEach((listener) => listener(next));
  }

  async function post(path: string, body: unknown, token?: string) {
    const response = await fetch(`${config.apiOrigin}${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        // sign-ups' under-14 marks and alt checks key on the device too
        'x-twinkle-device-id': getTwinkleDeviceId(),
        ...(token ? { authorization: token } : {})
      },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error: any = new Error(data?.error || `Request failed (${response.status})`);
      error.status = response.status;
      error.code = data?.code;
      throw error;
    }
    return data;
  }

  // Another tab of this app may have refreshed (and rotated the refresh
  // token) already: its newer session is in storage.
  function adoptStoredIfNewer() {
    try {
      const raw = storageGet(SESSION_KEY(config.buildId));
      const stored = raw ? (JSON.parse(raw) as AppSession) : null;
      if (
        stored &&
        session &&
        stored.refreshToken !== session.refreshToken &&
        stored.user?.id === session.user?.id &&
        Number(stored.expiresAt) >= Number(session.expiresAt)
      ) {
        session = stored;
        listeners.forEach((listener) => listener(stored));
        return true;
      }
    } catch {
      // ignore
    }
    return false;
  }

  async function refresh({ force = false }: { force?: boolean } = {}): Promise<AppSession | null> {
    if (!session) return null;
    if (!force && adoptStoredIfNewer() && session.expiresAt - 60 > Date.now() / 1000) return session;
    refreshing ||= (async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        try {
          const data = await post('/build/app-session/refresh', {
            buildId: config.buildId,
            refreshToken: session!.refreshToken
          });
          set({
            accessToken: data.accessToken,
            expiresAt: data.expiresAt,
            refreshToken: data.refreshToken,
            user: data.user,
            scopes: data.scopes,
            appPlayer: data.appPlayer || session?.appPlayer || null
          });
          return session;
        } catch (error: any) {
          // 409: another tab rotated this refresh token a moment ago; pick
          // up its tokens from storage (or try once more).
          if (error?.status === 409) {
            await new Promise((resolve) => window.setTimeout(resolve, 300));
            if (adoptStoredIfNewer()) return session;
            continue;
          }
          if (error?.status === 401 || error?.status === 403) set(null);
          return null;
        }
      }
      return null;
    })().finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function getAccessToken(): Promise<string | null> {
    if (!session) return null;
    if (session.expiresAt - 60 > Date.now() / 1000) return session.accessToken;
    const next = await refresh();
    return next?.accessToken || null;
  }

  return {
    get: () => session,
    // app accounts (phase B) start their session on this page
    adopt: async (data: any) => {
      await adopt(data);
      return session;
    },
    post,
    subscribe(listener: (session: AppSession | null) => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    accessToken: getAccessToken,
    // Starts sign-in: a popup to twin-kle.com (or a full redirect when the
    // popup is blocked). Resolves with the session, or null if cancelled.
    async signIn(): Promise<AppSession | null> {
      const result = await openTwinkleWindow({ link: false });
      if (!result) return session;
      return finish(result.code, result.verifier, result.returnUrl);
    },
    // "Link Twinkle" (an app account, in an app on both kinds of accounts):
    // the same twin-kle.com window; its code links the member to this player
    // (POST /build/:id/app-session/link), then a fresh pass carries the link.
    // Throws with the API's message (e.g. that member already plays here).
    async linkTwinkle(): Promise<AppSession | null> {
      const result = await openTwinkleWindow({ link: true });
      if (!result) return null;
      return completeLink(result.code, result.verifier, result.returnUrl);
    },
    // Unlink: this app account stops being linked to its Twinkle member
    async unlinkTwinkle() {
      const token = await this.accessToken();
      if (!token) return session;
      await post(`/build/${config.buildId}/app-session/unlink`, {}, token);
      await refresh({ force: true });
      return session;
    },
    // App accounts (an app on its own accounts): checked on this page.
    async signInAppAccount(input: { username: string; password: string }) {
      const data = await post('/build/app-account/signin', { buildId: config.buildId, ...input });
      await adopt(data);
      return session;
    },
    async signUpAppAccount(input: {
      username: string;
      password: string;
      birthYear: number;
      birthMonth: number;
      invite?: string;
      guardianConsentId?: number;
      guardianConsentSecret?: string;
    }) {
      const data = await post('/build/app-account/signup', { buildId: config.buildId, ...input });
      await adopt(data);
      return session;
    },
    // Called on load: a renamed slug hands off its session and/or guest
    // progress via #lumine_handoff=<code> (audit G10).
    // Never silently overwrites an existing session, and requires explicit
    // confirmation before adopting a handed-off session or merging guest
    // data (both signed-in and signed-out) to prevent session fixation /
    // storage poisoning via untrusted #lumine_handoff links.
    async completeOriginHandoff({
      onGuestRecord,
      confirmSession,
      confirmGuestCarryover
    }: {
      onGuestRecord?: (record: unknown) => void;
      confirmSession?: (incoming: {
        user: { id: number; username: string };
        hasGuestRecord: boolean;
      }) => Promise<boolean>;
      confirmGuestCarryover?: (options?: { signedIn: boolean }) => Promise<boolean>;
    } = {}): Promise<AppSession | null> {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const code = hash.get('lumine_handoff');
      if (!code) return null;
      hash.delete('lumine_handoff');
      const rest = hash.toString();
      try {
        history.replaceState(
          null,
          '',
          `${window.location.href.split('#')[0]}${rest ? `#${rest}` : ''}`
        );
      } catch {
        /* the page still works with the old address */
      }
      try {
        // Preview first so declining a third-party #lumine_handoff link never
        // consumes the code or mutates/rotates the session on the server.
        const preview = await post('/build/app-session/handoff/claim', {
          buildId: config.buildId,
          code,
          preview: true,
          ...(session ? { skipSession: true } : {})
        });
        if (preview?.preview === true) {
          if (session) {
            if (!preview.hasGuestRecord || !onGuestRecord) return session;
            const allowGuest = confirmGuestCarryover
              ? await confirmGuestCarryover({ signedIn: true })
              : false;
            if (!allowGuest) return session;
            const claimed = await post('/build/app-session/handoff/claim', {
              buildId: config.buildId,
              code,
              skipSession: true
            });
            if (claimed?.guestRecord) {
              onGuestRecord(claimed.guestRecord);
              if (beforeSignedIn) {
                const token = await getAccessToken();
                if (token) {
                  await Promise.race([
                    beforeSignedIn(token).catch(() => {}),
                    new Promise((resolve) => window.setTimeout(resolve, 4000))
                  ]);
                }
              }
            }
            return session;
          }
          if (preview.hasSession && preview.username) {
            const allowSession = confirmSession
              ? await confirmSession({
                  user: {
                    id: Number(preview.userId || 0),
                    username: String(preview.username)
                  },
                  hasGuestRecord: Boolean(preview.hasGuestRecord)
                })
              : false;
            if (!allowSession || session) return session;
            const claimed = await post('/build/app-session/handoff/claim', {
              buildId: config.buildId,
              code
            });
            if (claimed?.session?.accessToken && !session) {
              if (claimed?.guestRecord && onGuestRecord) onGuestRecord(claimed.guestRecord);
              await adopt(claimed.session);
            }
            return session;
          }
          if (preview.hasGuestRecord && onGuestRecord) {
            const allowGuest = confirmGuestCarryover
              ? await confirmGuestCarryover({ signedIn: false })
              : false;
            if (!allowGuest || session) return session;
            const claimed = await post('/build/app-session/handoff/claim', {
              buildId: config.buildId,
              code,
              skipSession: true
            });
            if (claimed?.guestRecord && !session) onGuestRecord(claimed.guestRecord);
          }
          return session;
        }
        // Fallback when talking to an API version without preview support:
        // still require explicit confirmation before adopting any session or
        // merging any guest record (signed-in or signed-out).
        const data = preview;
        if (session) {
          if (data?.guestRecord && onGuestRecord) {
            const allowGuest = confirmGuestCarryover
              ? await confirmGuestCarryover({ signedIn: true })
              : false;
            if (allowGuest) {
              onGuestRecord(data.guestRecord);
              if (beforeSignedIn) {
                const token = await getAccessToken();
                if (token) {
                  await Promise.race([
                    beforeSignedIn(token).catch(() => {}),
                    new Promise((resolve) => window.setTimeout(resolve, 4000))
                  ]);
                }
              }
            }
          }
          return session;
        }
        if (data?.session?.accessToken) {
          const allowSession = confirmSession
            ? await confirmSession({
                user: data.session.user,
                hasGuestRecord: Boolean(data.guestRecord)
              })
            : false;
          if (!allowSession || session) return session;
          if (data?.guestRecord && onGuestRecord) onGuestRecord(data.guestRecord);
          await adopt(data.session);
          return session;
        }
        if (data?.guestRecord && onGuestRecord) {
          const allowGuest = confirmGuestCarryover
            ? await confirmGuestCarryover({ signedIn: false })
            : false;
          if (allowGuest && !session) onGuestRecord(data.guestRecord);
        }
        return session;
      } catch {
        return session;
      }
    },
    // Called on load: a redirect sign-in returns with #lumine_code=…&state=…
    async completeRedirect(): Promise<AppSession | null> {
      const hash = new URLSearchParams(window.location.hash.slice(1));
      const code = hash.get('lumine_code');
      if (!code) return null;
      // Drop the code from the address bar. A path like //x would make
      // replaceState throw (cross-origin), so use the full URL and never let
      // it stop the page from starting (re-review nit 1).
      try {
        history.replaceState(null, '', window.location.href.split('#')[0]);
      } catch {
        /* the page still works with the old address */
      }
      let saved: { verifier: string; state: string; returnUrl?: string; link?: boolean } | null = null;
      try {
        saved = JSON.parse(storageGet(PKCE_KEY(config.buildId)) || 'null');
      } catch {
        saved = null;
      }
      if (!saved || saved.state !== hash.get('state')) return null;
      const redirectUri = saved.returnUrl || window.location.href.split('#')[0];
      if (saved.link) return completeLink(code, saved.verifier, redirectUri).catch(() => session);
      return finish(code, saved.verifier, redirectUri);
    },
    async signOut() {
      const token = await this.accessToken();
      set(null);
      if (token) {
        await post(`/build/${config.buildId}/app-session/signout`, {}, token).catch(() => {});
      }
    }
  };

  // twin-kle.com's sign-in window; resolves with its one-time code, or null
  // when it was closed (or the page is leaving for the redirect fallback).
  async function openTwinkleWindow({ link }: { link: boolean }) {
    // Reserve the window during the click, before PKCE or campaign attribution
    // yields. A blocked popup uses the same final URL in the host tab.
    const popup = window.open('about:blank', 'lumine-signin', 'width=460,height=640');
    const [{ verifier, challenge }] = await Promise.all([
      createPkcePair(),
      waitForShareDecision?.()
    ]).catch((error) => {
      popup?.close();
      throw error;
    });
    if (popup?.closed) return null;
    const state = base64Url(crypto.getRandomValues(new Uint8Array(12)));
    // The code is bound to this exact page (the API checks it again when
    // the code is traded).
    const returnUrl = window.location.href.split('#')[0];
    storageSet(PKCE_KEY(config.buildId), JSON.stringify({ verifier, state, returnUrl, link }));
    const url = new URL('/lumine-app/signin', config.siteOrigin);
    url.searchParams.set('app', String(config.buildId));
    url.searchParams.set('origin', window.location.origin);
    url.searchParams.set('challenge', challenge);
    url.searchParams.set('state', state);
    url.searchParams.set('return', returnUrl);
    if (link) url.searchParams.set('link', '1');
    appendLiteHostAmbassadorParams(url, config.buildId);
    // the campaign code rides along so a new account credits the sharer
    appendLiteHostShareCodeParam(url, config.buildId);
    if (!popup) {
      // Popup blocked: the sign-in page redirects back here with the code.
      window.location.assign(url.toString());
      return null;
    }
    popup.location.href = url.toString();
    return new Promise<{ code: string; verifier: string; returnUrl: string } | null>((resolve) => {
      const allowedOrigins = trustedTwinkleAuthOrigins(config.siteOrigin);
      const timer = window.setInterval(() => {
        if (popup.closed) {
          window.clearInterval(timer);
          window.removeEventListener('message', onMessage);
          resolve(null);
        }
      }, 500);
      const onMessage = (event: MessageEvent) => {
        if (
          !allowedOrigins.has(String(event.origin || '').toLowerCase()) ||
          event.source !== popup
        ) {
          return;
        }
        const data = event.data || {};
        if (data.source !== 'lumine-signin') return;
        window.removeEventListener('message', onMessage);
        window.clearInterval(timer);
        try {
          popup.close();
        } catch {
          // ignore
        }
        if (!data.code || data.state !== state) return resolve(null);
        resolve({ code: String(data.code), verifier, returnUrl });
      };
      window.addEventListener('message', onMessage);
    });
  }

  async function completeLink(code: string, verifier: string, redirectUri: string) {
    storageSet(PKCE_KEY(config.buildId), null);
    const token = session?.accessToken;
    if (!token) return null;
    await post(
      `/build/${config.buildId}/app-session/link`,
      { code, codeVerifier: verifier, redirectUri },
      token
    );
    // the link is in the next pass: refresh now
    await refresh({ force: true });
    return session;
  }

  async function finish(code: string, verifier: string, redirectUri: string) {
    storageSet(PKCE_KEY(config.buildId), null);
    try {
      const data = await post('/build/app-session/token', {
        buildId: config.buildId,
        code,
        codeVerifier: verifier,
        redirectUri
      });
      await adopt(data);
      return session;
    } catch {
      return null;
    }
  }

  // A new session (sign-in, or an app account's sign-in/sign-up): carry the
  // guest's progress over first, then tell the page.
  async function adopt(data: any) {
    if (beforeSignedIn) {
      await Promise.race([
        beforeSignedIn(String(data.accessToken)).catch(() => {}),
        new Promise((resolve) => window.setTimeout(resolve, 4000))
      ]);
    }
    set({
      accessToken: data.accessToken,
      expiresAt: data.expiresAt,
      refreshToken: data.refreshToken,
      user: data.user,
      scopes: data.scopes,
      appPlayer: data.appPlayer || null
    });
  }
}

export type SessionStore = ReturnType<typeof createSessionStore>;
