import { authTokenBelongsToUser } from './authTokenIdentity';
import { USER_ACTIVITY_INPUT_EVENT } from './userActivity';

const storageKey = 'twinkle-world-pending';
const prefix = '#tw-world=';
const receiptPattern =
  /^1\.(alzebra|build)\.(qr|pdf)\.(?:(?:en|ko)\.)?\d{10}\.[\w-]{22}\.[\w-]{43}$/;
const webReceiptPattern =
  /^1\.(alzebra|build)\.web\.(en|ko)\.\d{10}\.[\w-]{22}\.[\w-]{43}$/;
const inputs = [
  'pointerdown',
  'touchstart',
  'keydown',
  'wheel',
  'click',
  USER_ACTIVITY_INPUT_EVENT
];

interface WebLaunch {
  issue: 1;
  story: 'alzebra' | 'build';
  edition: 'en' | 'ko';
}

interface Visit {
  target: string;
  key?: string;
  owner: number | null;
  receipt?: string;
  interacted: boolean;
  expires: number;
}

// Start once per document. In-app launches live only for the accepted
// history entry. A URL fragment can arm only a physical placement.
export function startMagazineLanding(
  win: Window,
  getToken: () => string | null | undefined,
  send: (receipt: string, token?: string) => Promise<unknown>,
  sign?: (source: WebLaunch) => Promise<unknown>
) {
  const { location, document } = win;
  const incoming = location.hash.startsWith(prefix)
    ? location.hash.slice(prefix.length)
    : '';
  const match = receiptPattern.exec(incoming);
  if (match) {
    try {
      win.history.replaceState(
        win.history.state,
        '',
        location.pathname + location.search
      );
    } catch {
      // A sandbox can deny history access.
    }
  }
  if (win.navigator.webdriver || win.top !== win.self) return;
  let pending = '';
  let pendingKey: string | undefined;
  let lastLaunchKey: string | undefined;
  let expires = 0;
  try {
    const saved = JSON.parse(win.sessionStorage.getItem(storageKey) || 'null');
    if (
      typeof saved?.receipt === 'string' &&
      saved.expires > Date.now() &&
      receiptPattern.test(saved.receipt)
    ) {
      pending = saved.receipt;
      expires = saved.expires;
    } else if (saved) {
      win.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // A guest with storage disabled can still sign in without reloading.
  }

  let active: Visit | undefined;
  let routeKey: string | undefined;
  let member: number | null = null;
  const target = match?.[1] === 'alzebra' ? '/app/2813' : '/build';
  if (match && location.pathname === target) {
    arm({
      target,
      owner: null,
      receipt: incoming,
      interacted: false,
      expires: Date.now() + 30 * 60_000
    });
  }
  return Object.assign(syncMember, { launch, route });

  function arm(visit: Visit) {
    clear();
    active = visit;
    for (const type of inputs) {
      win.addEventListener(type, onInput, { capture: true, passive: true });
    }
    win.addEventListener('popstate', clear);
    win.addEventListener('pagehide', clear);
  }

  function clear() {
    active = undefined;
    for (const type of inputs) win.removeEventListener(type, onInput, true);
    win.removeEventListener('popstate', clear);
    win.removeEventListener('pagehide', clear);
  }

  function route(key: string, confirmed: number | null) {
    if (pendingKey && key !== pendingKey) pending = '';
    routeKey = key;
    member = confirmed;
    const visit = active;
    if (!visit) return;
    if (
      location.pathname !== visit.target ||
      (visit.key && visit.key !== key) ||
      (visit.owner && visit.owner !== member)
    ) {
      clear();
      return;
    }
    if (member) visit.owner = member;
  }

  // Called immediately after navigate. Never wait for signing to render.
  function launch(
    event: MouseEvent,
    issue: number,
    target: string,
    edition: string
  ) {
    const story =
      target === '/app/2813' ? 'alzebra' : target === '/build' ? 'build' : null;
    const key = win.history.state?.key;
    if (
      !story ||
      !sign ||
      issue !== 1 ||
      (edition !== 'en' && edition !== 'ko') ||
      !event.isTrusted ||
      event.button !== 0 ||
      !key ||
      typeof key !== 'string' ||
      key === lastLaunchKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey ||
      event.ctrlKey ||
      document.visibilityState !== 'visible' ||
      location.pathname !== target
    )
      return;
    lastLaunchKey = key;
    const visit: Visit = {
      key,
      target,
      owner: member,
      interacted: false,
      expires: Date.now() + 30 * 60_000
    };
    arm(visit);
    void sign({ issue, story, edition })
      .then((receipt) => {
        if (active !== visit) return;
        const parts =
          typeof receipt === 'string' && webReceiptPattern.exec(receipt);
        if (!parts || parts[1] !== story || parts[2] !== edition)
          return clear();
        visit.receipt = parts[0];
        record(visit);
      })
      .catch(() => {
        if (active === visit) clear();
      });
  }

  function onInput(event: Event) {
    const visit = active;
    if (!visit || visit.interacted || document.visibilityState !== 'visible')
      return;
    // A fast second click on the retiring reader is not destination input.
    if (visit.key && visit.key !== routeKey) return;
    if (event.type === USER_ACTIVITY_INPUT_EVENT) {
      if (
        visit.target !== '/app/2813' ||
        (event as CustomEvent).detail?.buildId !== 2813
      )
        return;
    } else if (!event.isTrusted) return;
    visit.interacted = true;
    record(visit);
  }

  function record(visit: Visit) {
    const { receipt, key } = visit;
    if (!visit.interacted || !receipt || active !== visit) return;
    clear();
    if (
      location.pathname !== visit.target ||
      visit.expires <= Date.now() ||
      (key && (routeKey !== key || win.history.state?.key !== key))
    )
      return;
    const token = getToken();
    if (
      (visit.owner || (key && token)) &&
      !authTokenBelongsToUser(token, visit.owner)
    )
      return;
    if (pending === receipt && expires > Date.now()) {
      if (visit.owner) syncMember(visit.owner);
      return;
    }
    pending = receipt;
    pendingKey = key;
    expires = visit.expires;
    // Storage alone cannot prove an account. Input before session bootstrap
    // lands anonymously and the confirmed-session hook can upgrade it later.
    if (visit.owner && syncMember(visit.owner, token)) return;
    // Reuse the existing interacted guest receipt slot. Only printed/PDF
    // receipts can be restored after a reload. A web launch is memory-only.
    try {
      if (key) win.sessionStorage.removeItem(storageKey);
      else
        win.sessionStorage.setItem(
          storageKey,
          JSON.stringify({ receipt: pending, expires })
        );
    } catch {
      // Keep the receipt in memory.
    }
    void send(receipt).catch(() => {});
  }

  function syncMember(confirmed?: number | null, token = getToken()) {
    if (!pending) return false;
    const expired = expires <= Date.now();
    if (!expired && !confirmed && !token) return false;
    // Even a missing credential consumes the first confirmed account's
    // chance to claim this guest visit. Never carry it into another login.
    const receipt = pending;
    pending = '';
    try {
      win.sessionStorage.removeItem(storageKey);
    } catch {
      // Storage may be disabled.
    }
    if (expired || !token) return false;
    if (pendingKey && win.history.state?.key !== pendingKey) return false;
    if (confirmed && !authTokenBelongsToUser(token, confirmed)) return false;
    void send(receipt, token)
      .then((response) => {
        // A credential can expire after confirmation. The API writes no
        // row on 401. Preserve the visit as anonymous without rebinding it.
        if ((response as Response | undefined)?.status === 401)
          return send(receipt);
      })
      .catch(() => {});
    return true;
  }
}

let tracker: ReturnType<typeof startMagazineLanding>;
export function captureMagazineLanding(
  api: string,
  getToken: () => string | null | undefined
) {
  tracker = startMagazineLanding(
    window,
    getToken,
    (receipt, token) =>
      fetch(`${api}/telemetry/m/landing`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { authorization: token } : {})
        },
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ receipt }),
        keepalive: true
      }),
    async (source) => {
      const response = await fetch(`${api}/telemetry/m/open`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        body: JSON.stringify(source)
      });
      if (response.ok) return (await response.json()).receipt;
    }
  );
}

export function observeMagazineRoute(key: string, member: number | null) {
  tracker?.route(key, member);
}

export function captureMagazineLaunch(
  event: MouseEvent,
  issue: number,
  target: string,
  edition: string
) {
  tracker?.launch(event, issue, target, edition);
}

export function linkMagazineMember(confirmed: number) {
  tracker?.(confirmed);
}
