// The lite host's own UI, drawn on the trusted top-level page above the
// app's frame (the app can never draw over it): the "Made with Lumine"
// corner badge and its menu, the sign-in sheet, the link sheet, the report
// sheet and a toast. Plain DOM, no framework, so the host stays tiny.
import type { LiteHostConfig, SessionStore } from './session';
import type { LiteHostText } from './text';
import { resolveStandaloneShareUrl } from './shareUrl';
import {
  buildLiteHostOutboundUrl,
  type LiteHostFunnelEvent
} from './telemetry';

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  children: Array<Node | string> = []
) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'class') node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

let openSheet: HTMLElement | null = null;
// The badge menu registers its closer here, so a sheet (sign-in, link,
// report) always takes over from it: one overlay owns keys and focus.
let dismissMenu: (() => void) | null = null;

// Where focus goes when one of our overlays hands it back: into the app's
// frame (frameFocus.ts), so the app's keys work again. Unset (the preview
// harness): the ✦ button, as before.
let focusReturn: (() => void) | null = null;
export function setHostFocusReturn(fn: (() => void) | null) {
  focusReturn = fn;
}

let hostTelemetryCallback: ((event: LiteHostFunnelEvent) => void) | null = null;
export function setHostTelemetryCallback(
  fn: ((event: LiteHostFunnelEvent) => void) | null
) {
  hostTelemetryCallback = fn;
}
function emitTelemetry(event: LiteHostFunnelEvent) {
  try {
    hostTelemetryCallback?.(event);
  } catch {
    // telemetry must never break host UI
  }
}

export function closeSheet() {
  openSheet?.remove();
  openSheet = null;
}

/** The sheet of this kind that is open now (never rebuilt while open). */
export function openSheetOfKind(kind: string) {
  return openSheet && openSheet.dataset.kind === kind ? openSheet : null;
}

function sheet(
  content: HTMLElement[],
  { onDismiss, kind = '' }: { onDismiss?: () => void; kind?: string } = {}
) {
  // An app asking again (some ask every frame) gets the open sheet as it
  // is: no rebuild, no restarted fade, no focus jump (standalone-compat F2).
  const open = kind ? openSheetOfKind(kind) : null;
  if (open) return open.querySelector('.lh-sheet') as HTMLElement;
  dismissMenu?.();
  closeSheet();
  const backdrop = el('div', { class: 'lh-backdrop', role: 'presentation', 'data-kind': kind });
  const panel = el('div', { class: 'lh-sheet', role: 'dialog', 'aria-modal': 'true' }, content);
  backdrop.append(panel);
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeSheet();
      onDismiss?.();
    }
  });
  document.body.append(backdrop);
  openSheet = backdrop;
  (panel.querySelector('button') as HTMLButtonElement | null)?.focus();
  return panel;
}

export function showToast(text: string, ms = 3500) {
  const toast = el('div', { class: 'lh-toast', role: 'status' }, [text]);
  document.body.append(toast);
  window.setTimeout(() => toast.remove(), ms);
}

// A guest reached something that needs an account (the app asked for it in
// the background, e.g. saving or an AI move): a small bar at the top with a
// Sign in button, never a box over the game. At most once a minute; it goes
// away by itself.
// Once per page load, and once per app per browser session (F3): an app
// that keeps trying in the background never brings it back.
let hintShown = false;
let hintNode: HTMLElement | null = null;
const HINT_SESSION_KEY = `lh-guest-hint:${typeof location !== 'undefined' ? location.host : ''}`;
export function showGuestHint({ t, onSignIn }: { t: LiteHostText; onSignIn: () => void }) {
  if (hintShown || hintNode || openSheet) return;
  try {
    if (window.sessionStorage.getItem(HINT_SESSION_KEY)) {
      hintShown = true;
      return;
    }
    window.sessionStorage.setItem(HINT_SESSION_KEY, '1');
  } catch {
    /* this page load only */
  }
  hintShown = true;
  const button = el('button', { type: 'button' }, [t.guestHintCta]);
  const hint = el('div', { class: 'lh-hint', role: 'status' }, [el('span', {}, [t.guestHint]), button]);
  const remove = () => {
    hint.remove();
    if (hintNode === hint) hintNode = null;
  };
  button.addEventListener('click', () => {
    emitTelemetry('click_signin_open');
    remove();
    onSignIn();
  });
  document.body.append(hint);
  hintNode = hint;
  window.setTimeout(remove, 6000);
}

// "This app uses AI." (generic: audit G6) with the way in. Twinkle AI is
// for Twinkle members (Mikey 2026-11-26); guests and an app's own accounts
// see this, with no work from the app's maker. A slim bar at the top:
// dismissible (remembered for this tab and app), back whenever the app tries
// an AI action (force). The button signs in or up on twin-kle.com (or links
// Twinkle, for an app account).
let aiBannerNode: HTMLElement | null = null;
const aiBannerDismissKey = (buildId: number) => `lumine-ai-banner-dismissed:${buildId}`;
export function showAiBanner({
  t,
  buildId,
  cta,
  onAction,
  force = false,
  text
}: {
  t: LiteHostText;
  buildId: number;
  // null: a note with no button (an app on its own accounts only)
  cta: string | null;
  onAction: () => void;
  force?: boolean;
  text?: string;
}) {
  if (aiBannerNode) {
    if (force) {
      aiBannerNode.classList.remove('lh-ai-banner-nudge');
      void aiBannerNode.offsetWidth;
      aiBannerNode.classList.add('lh-ai-banner-nudge');
    }
    return;
  }
  if (!force) {
    try {
      if (window.sessionStorage.getItem(aiBannerDismissKey(buildId))) return;
    } catch {
      /* no storage: show it */
    }
  }
  const action = cta ? el('button', { class: 'lh-ai-banner-cta', type: 'button' }, [cta]) : null;
  const close = el('button', { class: 'lh-ai-banner-close', type: 'button', 'aria-label': t.aiBannerClose }, ['×']);
  const banner = el('div', { class: `lh-ai-banner${action ? '' : ' lh-ai-banner-note'}`, role: 'status' }, [
    el('span', { class: 'lh-ai-banner-mark', 'aria-hidden': 'true' }, ['✦']),
    el('span', { class: 'lh-ai-banner-text' }, [text || t.aiBanner]),
    ...(action ? [action] : []),
    close
  ]);
  action?.addEventListener('click', () => {
    emitTelemetry('click_ai_banner_cta');
    hideAiBanner();
    onAction();
  });
  close.addEventListener('click', () => {
    try {
      window.sessionStorage.setItem(aiBannerDismissKey(buildId), '1');
    } catch {
      /* this page only */
    }
    hideAiBanner();
  });
  document.body.append(banner);
  aiBannerNode = banner;
  // On a phone the bar is docked at the top and the app moves down below
  // it (host.css), so it never covers the app's own UI.
  const root = document.documentElement;
  const measure = () => root.style.setProperty('--lh-ai-banner-h', `${Math.ceil(banner.getBoundingClientRect().height)}px`);
  measure();
  aiBannerResize = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
  aiBannerResize?.observe(banner);
  document.body.classList.add('lh-ai-banner-open');
}
let aiBannerResize: ResizeObserver | null = null;

export function hideAiBanner() {
  aiBannerNode?.remove();
  aiBannerNode = null;
  aiBannerResize?.disconnect();
  aiBannerResize = null;
  document.body.classList.remove('lh-ai-banner-open');
  document.documentElement.style.removeProperty('--lh-ai-banner-h');
}

// "Continue with Twinkle", drawn like the big sign-in buttons people know
// (a solid pill with the brand's mark and label): Twinkle's icon, served
// from twin-kle.com.
export function twinkleButton(config: Pick<LiteHostConfig, 'siteOrigin'>, label: string) {
  const icon = el('img', {
    class: 'lh-twinkle-mark',
    src: `${config.siteOrigin}/icon-192.png`,
    alt: '',
    width: '24',
    height: '24'
  });
  return el('button', { class: 'lh-twinkle-button', type: 'button' }, [icon, el('span', {}, [label])]);
}

export function askSignIn({
  config,
  t,
  session,
  onAppAccountSignIn
}: {
  config: LiteHostConfig;
  t: LiteHostText;
  session: SessionStore;
  // existing app-account players keep signing in after the maker switches to
  // Twinkle-only mode (audit D2/G8)
  onAppAccountSignIn?: () => void;
}): Promise<boolean> {
  // already open: the same answer, not a second sheet (F2)
  if (askSignInOpen && openSheetOfKind('signin')) return askSignInOpen;
  askSignInOpen = new Promise<boolean>((resolve) => {
    const cta = twinkleButton(config, t.signInCta);
    const later = el('button', { class: 'lh-secondary', type: 'button' }, [t.notNow]);
    const existingAppBtn = onAppAccountSignIn
      ? el('button', { class: 'lh-text-button', type: 'button' }, [t.existingAppAccount])
      : null;
    const panel = sheet(
      [
        el('div', { class: 'lh-signin-head' }, [
          config.thumbnailUrl
            ? el('img', { class: 'lh-signin-thumb', src: config.thumbnailUrl, alt: '' })
            : el('div', { class: 'lh-signin-thumb lh-sheet-mark', 'aria-hidden': 'true' }, ['✦']),
          el('div', {}, [el('strong', {}, [config.title]), el('span', {}, [t.by(config.owner.username)])])
        ]),
        el('h2', {}, [t.signInTitle]),
        el('p', {}, [t.signInBody(config.title)]),
        el('div', { class: 'lh-actions' }, [cta, later]),
        ...(existingAppBtn ? [existingAppBtn] : []),
        el('p', { class: 'lh-fine' }, [t.neverPassword])
      ],
      { onDismiss: () => resolve(false), kind: 'signin' }
    );
    panel.classList.add('lh-signin');
    cta.addEventListener('click', async () => {
      cta.setAttribute('disabled', 'true');
      const result = await session.signIn();
      closeSheet();
      resolve(Boolean(result));
    });
    later.addEventListener('click', () => {
      closeSheet();
      resolve(false);
    });
    existingAppBtn?.addEventListener('click', () => {
      closeSheet();
      resolve(false);
      onAppAccountSignIn?.();
    });
  });
  const pending = askSignInOpen;
  void pending.finally(() => {
    if (askSignInOpen === pending) askSignInOpen = null;
  });
  return pending;
}
let askSignInOpen: Promise<boolean> | null = null;

export function confirmOutsideLink({
  t,
  host,
  blocked
}: {
  t: LiteHostText;
  host: string;
  blocked: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const open = el('button', { class: 'lh-primary', type: 'button' }, [t.linkOpen]);
    const cancel = el('button', { class: 'lh-secondary', type: 'button' }, [t.linkCancel]);
    if (blocked) open.setAttribute('disabled', 'true');
    sheet(
      [
        el('h2', {}, [t.linkTitle(host)]),
        el('p', {}, [blocked ? t.linkBlocked : t.linkBody]),
        el('div', { class: 'lh-actions' }, blocked ? [cancel] : [open, cancel])
      ],
      { onDismiss: () => resolve(false) }
    );
    open.addEventListener('click', () => {
      closeSheet();
      resolve(true);
    });
    cancel.addEventListener('click', () => {
      closeSheet();
      resolve(false);
    });
  });
}

// Explicit confirmation before adopting a handed-off session on a signed-out
// origin so an untrusted #lumine_handoff=<code> link can never silently sign
// a visitor into an attacker's account.
export function confirmOriginHandoffSignIn({
  t,
  title,
  username
}: {
  t: LiteHostText;
  title: string;
  username: string;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const confirm = el('button', { class: 'lh-primary', type: 'button' }, [
      t.handoffSignInConfirm(username)
    ]);
    const cancel = el('button', { class: 'lh-secondary', type: 'button' }, [
      t.linkCancel
    ]);
    sheet(
      [
        el('h2', {}, [t.handoffSignInTitle(username)]),
        el('p', {}, [t.handoffSignInBody(title, username)]),
        el('div', { class: 'lh-actions' }, [confirm, cancel])
      ],
      { onDismiss: () => resolve(false), kind: 'handoff-signin' }
    );
    confirm.addEventListener('click', () => {
      closeSheet();
      resolve(true);
    });
    cancel.addEventListener('click', () => {
      closeSheet();
      resolve(false);
    });
  });
}

// Explicit confirmation before importing old-origin guest progress (into an
// already signed-in account or into local guest storage), so a third-party
// #lumine_handoff=<code> link cannot poison private storage.
export function confirmOriginHandoffGuest({
  t,
  title,
  signedIn = true
}: {
  t: LiteHostText;
  title: string;
  signedIn?: boolean;
}): Promise<boolean> {
  return new Promise((resolve) => {
    const confirm = el('button', { class: 'lh-primary', type: 'button' }, [
      signedIn ? t.handoffGuestConfirm : t.handoffGuestLocalConfirm
    ]);
    const cancel = el('button', { class: 'lh-secondary', type: 'button' }, [
      t.linkCancel
    ]);
    sheet(
      [
        el('h2', {}, [t.handoffGuestTitle]),
        el('p', {}, [
          signedIn ? t.handoffGuestBody(title) : t.handoffGuestLocalBody(title)
        ]),
        el('div', { class: 'lh-actions' }, [confirm, cancel])
      ],
      { onDismiss: () => resolve(false), kind: 'handoff-guest' }
    );
    confirm.addEventListener('click', () => {
      closeSheet();
      resolve(true);
    });
    cancel.addEventListener('click', () => {
      closeSheet();
      resolve(false);
    });
  });
}

export function showReport({
  config,
  t,
  send
}: {
  config: LiteHostConfig;
  t: LiteHostText;
  send: (reason: string, details: string) => Promise<void>;
}) {
  if (openSheetOfKind('report')) return;
  const reasons = Object.entries(t.reportReasons).map(([value, label]) =>
    el('label', { class: 'lh-choice' }, [
      el('input', { type: 'radio', name: 'lh-report', value }),
      el('span', {}, [label])
    ])
  );
  const details = el('textarea', { class: 'lh-textarea', maxlength: '1000', placeholder: t.reportDetails });
  const submit = el('button', { class: 'lh-primary', type: 'button' }, [t.reportSend]);
  const cancel = el('button', { class: 'lh-secondary', type: 'button' }, [t.close]);
  sheet([
    el('h2', {}, [t.reportTitle]),
    el('p', { class: 'lh-fine' }, [config.title]),
    el('div', { class: 'lh-choices' }, reasons),
    details,
    el('div', { class: 'lh-actions' }, [submit, cancel])
  ], { kind: 'report' });
  cancel.addEventListener('click', closeSheet);
  submit.addEventListener('click', async () => {
    const chosen = document.querySelector<HTMLInputElement>('input[name="lh-report"]:checked');
    if (!chosen) return;
    submit.setAttribute('disabled', 'true');
    try {
      await send(chosen.value, (details as HTMLTextAreaElement).value);
    } catch (error: any) {
      // only a stored report is thanked. Too many from here today: the
      // server's own words (it already has them); otherwise try again.
      if (error?.status === 429 && error.message) {
        closeSheet();
        showToast(error.message);
        return;
      }
      submit.removeAttribute('disabled');
      showToast(t.reportFailed);
      return;
    }
    closeSheet();
    showToast(t.reportThanks);
  });
}

// Small line icons for the menu (24px grid, drawn with currentColor).
// A row an app account's menu adds (main.tsx): reset email, Link/Unlink.
export interface MenuExtra {
  iconName?: 'open' | 'make' | 'mail' | 'link' | 'unlink' | 'share';
  label: string;
  sub: string;
  onClick: () => void;
}

const ICONS: Record<string, string[]> = {
  share: ['M12 3v12', 'M7.5 7.5L12 3l4.5 4.5', 'M5 13.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-5.5'],
  mail: ['M4 6.5h16v11H4z', 'M4.5 7l7.5 6 7.5-6'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  unlink: ['M15 9l3-3', 'M6 18l3-3', 'M10 6l1-1a4 4 0 0 1 5.7 0', 'M14 18l-1 1a4 4 0 0 1-5.7 0', 'M4 4l16 16'],
  open: ['M14 4h6v6', 'M20 4l-8.5 8.5', 'M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10'],
  make: [
    'M11 3.5l1.9 5.1 5.1 1.9-5.1 1.9L11 17.5l-1.9-5.1L4 10.5l5.1-1.9z',
    'M18.5 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z'
  ],
  signOut: ['M15.5 17l5-5-5-5', 'M20.5 12H9', 'M10 20H5.5A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4H10'],
  flag: ['M5.5 21V4.5', 'M5.5 4.5h11l-2.2 4 2.2 4h-11'],
  arrow: ['M8 16L16 8', 'M9.5 8H16v6.5'],
  // Twinkle's ✦, drawn so it looks the same in every browser's fonts.
  star: ['M12 2.5c.7 5.2 3.2 7.8 9.5 9.5-6.3 1.7-8.8 4.3-9.5 9.5-.7-5.2-3.2-7.8-9.5-9.5 6.3-1.7 8.8-4.3 9.5-9.5z'],
  // Kakao speech bubble (for beta badge popover)
  kakao: ['M12 4.2c-4.9 0-8.8 3.05-8.8 6.8 0 2.4 1.6 4.5 4 5.7l-.95 3.45 3.85-2.55c.62.1 1.25.15 1.9.15 4.9 0 8.8-3.05 8.8-6.8S16.9 4.2 12 4.2z']
};

const LUMINE_FLAGSHIP_OWNER_IDS: ReadonlySet<number> = new Set([5, 263, 554, 19135]);

export function isLumineBadgeBetaEnabled(search?: string): boolean {
  const raw =
    search !== undefined
      ? search
      : typeof window !== 'undefined'
        ? window.location.search
        : '';
  if (!raw) return false;
  const val = String(new URLSearchParams(raw).get('lumineBadgeBeta') || '')
    .trim()
    .toLowerCase();
  return val === '1' || val === 'true';
}

export function isStudentCreatedApp(config: Pick<LiteHostConfig, 'owner'>): boolean {
  const ownerId = Number(config?.owner?.id || 0);
  // Fail closed to flagship when ownerId is absent/invalid so unknown owners
  // are never falsely labeled "Built by a student".
  return ownerId > 0 && !LUMINE_FLAGSHIP_OWNER_IDS.has(ownerId);
}

export function resolveBetaShowcaseBaseUrl(
  config: Pick<LiteHostConfig, 'root' | 'siteOrigin' | 'showcaseOrigin'>,
  betaQueryActive = isLumineBadgeBetaEnabled()
): string {
  if (config.showcaseOrigin) {
    try {
      const parsed = new URL(config.showcaseOrigin);
      if (parsed.protocol === 'https:') {
        return parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      // fall through
    }
  }
  if (betaQueryActive && config.siteOrigin) {
    try {
      const parsed = new URL(config.siteOrigin);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        const host = parsed.hostname.toLowerCase();
        if (host === 'www.twin-kle.com' || host === 'twin-kle.com') {
          return 'https://www.twinkle.network/showcase';
        }
        return `${parsed.origin}/showcase`;
      }
    } catch {
      // fall through
    }
  }
  const root = String(config.root || 'lumine.app')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '');
  return `https://${root || 'lumine.app'}`;
}

function icon(name: keyof typeof ICONS, className = 'lh-icon') {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', className);
  svg.setAttribute('aria-hidden', 'true');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

function reducedMotion() {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

// A picture, or the name's first letter on a solid disc when there is none
// (or it fails to load).
function avatar(name: string, pictureUrl: string | null | undefined, className: string) {
  const letter = el('span', { class: `${className} lh-avatar-letter`, 'aria-hidden': 'true' }, [
    (Array.from(name.trim())[0] || '✦').toUpperCase()
  ]);
  if (!pictureUrl || !/^https:\/\/[^/\s]+\/\S*$/i.test(pictureUrl)) return letter;
  const img = el('img', { class: className, src: pictureUrl, alt: '' });
  img.addEventListener('error', () => img.replaceWith(letter), { once: true });
  return img;
}

// "Made with Lumine on Twinkle": a small corner badge that opens a menu
// (who made it, open on Twinkle, sign in/out, report). It never covers the
// app's controls for long: it shrinks to a dot after a few seconds. The menu
// is a card that grows out of the badge, drawn on this trusted page.
export function mountBadge({
  config,
  t,
  session,
  onReport,
  onSignIn,
  extraItems,
  playerKindLabel,
  signInLabel,
  openOnTwinkleSub,
  viewerPicture,
  betaBadge
}: {
  config: LiteHostConfig;
  t: LiteHostText;
  session: SessionStore;
  onReport: () => void;
  // The signed-in member's picture, once the host has it (else a letter).
  viewerPicture?: () => string | null;
  // the app's sign-in (Twinkle's, or the app's own accounts)
  onSignIn?: () => void;
  // more rows for the current player (an app account's reset email, Link or
  // Unlink Twinkle)
  extraItems?: () => MenuExtra[];
  // what kind of account the signed-in player has ("Twinkle member", ...)
  playerKindLabel?: () => string | null;
  // the signed-out menu row's words, by how the app signs people in
  // (Twinkle, its own player accounts, or both); default Twinkle's
  signInLabel?: () => { label: string; sub: string } | null;
  // an app on its own accounts only can't be played with a Twinkle account
  openOnTwinkleSub?: () => string | null;
  // Offense Piece B upgraded 280px popover behind ?lumineBadgeBeta=1
  betaBadge?: boolean;
}) {
  const betaEnabled =
    typeof betaBadge === 'boolean' ? betaBadge : isLumineBadgeBetaEnabled();
  const isStudent = isStudentCreatedApp(config);
  const badge = el('button', {
    class: betaEnabled ? 'lh-badge lh-badge-beta' : 'lh-badge',
    type: 'button',
    'aria-haspopup': 'menu',
    'aria-expanded': 'false'
  }, [
    el('span', { class: 'lh-badge-mark', 'aria-hidden': 'true' }, [icon('star', 'lh-star')]),
    betaEnabled
      ? el('span', { class: 'lh-badge-text' }, [
          el('strong', {}, [isStudent ? t.betaPillStudent : t.betaPillFlagship])
        ])
      : el('span', { class: 'lh-badge-text' }, [
          el('strong', {}, [t.madeWith]),
          el('span', {}, [` ${t.onTwinkle}`])
        ])
  ]);
  document.body.append(badge);
  let menu: { layer: HTMLElement; card: HTMLElement } | null = null;
  let closingLayer: HTMLElement | null = null;
  let sheetObserver: MutationObserver | null = null;
  // The badge tucks into the edge after a few seconds, but never moves away
  // from its open menu: then it waits until the menu closes.
  let compactWaiting = false;
  window.setTimeout(() => {
    if (menu) compactWaiting = true;
    else badge.classList.add('lh-badge-compact');
  }, 4000);

  function restoreHostFocus() {
    if (menu || openSheet) return;
    if (focusReturn) {
      if (document.activeElement === badge) badge.blur();
      focusReturn();
    } else {
      badge.focus({ preventScroll: true });
    }
  }

  function closeMenu({ restoreFocus = true } = {}) {
    const current = menu;
    if (!current) return;
    menu = null;
    if (dismissMenu === dismiss) dismissMenu = null;
    badge.setAttribute('aria-expanded', 'false');
    badge.classList.remove('lh-badge-open');
    document.removeEventListener('keydown', onKey, true);
    window.removeEventListener('resize', onViewportChange);
    window.visualViewport?.removeEventListener('resize', onViewportChange);
    window.visualViewport?.removeEventListener('scroll', onViewportChange);
    if (compactWaiting) {
      compactWaiting = false;
      badge.classList.add('lh-badge-compact');
    }
    // Out of reach at once (keys, taps, screen readers) while it fades.
    current.layer.setAttribute('inert', '');
    current.layer.setAttribute('aria-hidden', 'true');
    current.card.removeAttribute('id');
    current.card.querySelector('#lh-pop-title')?.removeAttribute('id');
    closingLayer = current.layer;
    const remove = () => {
      current.layer.remove();
      if (closingLayer === current.layer) closingLayer = null;
    };
    if (reducedMotion() || !current.card.animate) {
      remove();
    } else {
      current.layer.classList.add('lh-pop-layer-out');
      current.card
        .animate(
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(0.86)' }
          ],
          { duration: 150, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }
        )
        .finished.then(remove, remove);
    }
    if (restoreFocus) {
      restoreHostFocus();
    }
  }
  // A sheet taking over: the menu goes; the sheet owns focus from here.
  const dismiss = () => closeMenu({ restoreFocus: false });

  // After a sheet opened from the menu (sign-in, report) goes away, focus
  // goes back to the app (or the ✦) instead of being lost on the page.
  function returnFocusAfterSheet() {
    sheetObserver?.disconnect();
    sheetObserver = null;
    if (typeof MutationObserver !== 'function') return;
    const observer = new MutationObserver(() => {
      if (document.querySelector('.lh-backdrop')) return;
      observer.disconnect();
      if (sheetObserver === observer) sheetObserver = null;
      const active = document.activeElement;
      if (!menu && (!active || active === document.body || active === document.documentElement)) {
        if (focusReturn) focusReturn();
        else badge.focus({ preventScroll: true });
      }
    });
    sheetObserver = observer;
    observer.observe(document.body, { childList: true });
    const hostRoot = document.getElementById('lumine-host-root');
    if (hostRoot) observer.observe(hostRoot, { childList: true, subtree: true });
  }

  function onViewportChange() {
    if (menu) placeCard(menu.card);
  }

  function items() {
    return menu
      ? Array.from(menu.card.querySelectorAll<HTMLElement>('[role="menuitem"]'))
      : [];
  }

  function onKey(event: KeyboardEvent) {
    if (!menu) return;
    const list = items();
    const index = list.indexOf(document.activeElement as HTMLElement);
    const move = (next: number) => {
      event.preventDefault();
      list[(next + list.length) % list.length]?.focus();
    };
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    } else if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index < 0 ? list.length - 1 : index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(list.length - 1);
    else if (event.key === 'Tab') move(index + (event.shiftKey ? -1 : 1));
  }

  // One action row: icon tile, label and a short line under it.
  function row({
    iconName,
    label,
    sub,
    href,
    onClick,
    onTrack,
    restoreFocus = false
  }: {
    iconName: keyof typeof ICONS;
    label: string;
    sub: string;
    href?: string;
    onClick?: () => void;
    onTrack?: () => void;
    restoreFocus?: boolean;
  }) {
    const content = [
      el('span', { class: 'lh-row-icon' }, [icon(iconName)]),
      el('span', { class: 'lh-row-text' }, [
        el('span', { class: 'lh-row-label' }, [label]),
        el('span', { class: 'lh-row-sub' }, [sub])
      ]),
      ...(href ? [icon('arrow', 'lh-icon lh-row-go')] : [])
    ];
    const node = href
      ? el('a', { class: 'lh-row', role: 'menuitem', href, target: '_blank', rel: 'noopener' }, content)
      : el('button', { class: 'lh-row', role: 'menuitem', type: 'button' }, content);
    if (onClick) {
      node.addEventListener('click', () => {
        closeMenu({ restoreFocus });
        onClick();
      });
    } else if (onTrack) {
      node.addEventListener('click', () => {
        onTrack();
      });
    }
    // Links open in a new tab and leave the menu, and its focus, as it was.
    return node;
  }

  function openMenu() {
    closeSheet();
    closingLayer?.remove();
    closingLayer = null;
    const current = session.get();
    const shareCurrentApp = async () => {
      const shareUrl = resolveStandaloneShareUrl(window.location.href);
      let usedNativeShare = false;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          usedNativeShare = true;
          try {
            await navigator.share({ title: config.title, url: shareUrl });
            return;
          } catch (error: any) {
            if (error?.name === 'AbortError') return;
          }
        }
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          try {
            await navigator.clipboard.writeText(shareUrl);
            showToast(t.linkCopied);
            return;
          } catch {
            // fall through to feedback toast
          }
        }
        showToast(t.linkCopyFailed);
      } finally {
        if (usedNativeShare) restoreHostFocus();
      }
    };
    const copyCurrentAppLink = async () => {
      const shareUrl = resolveStandaloneShareUrl(window.location.href);
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(shareUrl);
          showToast(t.linkCopied);
          return;
        } catch {
          // fall through
        }
      }
      showToast(t.linkCopyFailed);
    };

    if (betaEnabled) {
      const betaHead = el('div', { class: 'lh-beta-head' }, [
        config.thumbnailUrl
          ? el('img', { class: 'lh-beta-thumb', src: config.thumbnailUrl, alt: '' })
          : el('span', { class: 'lh-beta-thumb lh-beta-thumb-empty', 'aria-hidden': 'true' }, [icon('star', 'lh-star')]),
        el('div', { class: 'lh-beta-head-text' }, [
          el('strong', { class: 'lh-beta-title', id: 'lh-pop-title' }, [config.title]),
          el('span', { class: 'lh-beta-tag' }, [isStudent ? t.betaTagStudent : t.betaTagFlagship])
        ])
      ]);

      const shareBtn = el('button', { class: 'lh-beta-row', role: 'menuitem', type: 'button' }, [
        el('span', { class: 'lh-beta-ic lh-beta-ic-kakao', 'aria-hidden': 'true' }, [icon('kakao', 'lh-beta-kakao-svg')]),
        el('span', {}, [t.betaShareKakao])
      ]);
      shareBtn.addEventListener('click', () => {
        emitTelemetry('click_share');
        closeMenu({ restoreFocus: true });
        void shareCurrentApp();
      });
      const copyBtn = el('button', { class: 'lh-beta-sub', role: 'menuitem', type: 'button' }, [t.betaCopyLink]);
      copyBtn.addEventListener('click', () => {
        emitTelemetry('click_share');
        closeMenu({ restoreFocus: true });
        void copyCurrentAppLink();
      });
      const rowShare = el('div', { class: 'lh-beta-r1' }, [shareBtn, copyBtn]);

      // Intentionally omit `betaEnabled` here so resolveBetaShowcaseBaseUrl only
      // routes through siteOrigin/showcase when `?lumineBadgeBeta=1` is active;
      // once the upgraded popover is promoted to default (`betaBadge: true`),
      // existing static S3 shells fall cleanly through to `https://${config.root}`.
      const showcaseBaseUrl = resolveBetaShowcaseBaseUrl(config);
      let exploreHref = `${showcaseBaseUrl}#showcase`;
      let buildHref = `${showcaseBaseUrl}?ref=badge&from=${encodeURIComponent(String(config.slug || config.buildId))}`;
      try {
        const exploreUrl = new URL(showcaseBaseUrl);
        exploreUrl.hash = 'showcase';
        exploreHref = exploreUrl.toString();

        const buildUrl = new URL(showcaseBaseUrl);
        buildUrl.searchParams.set('ref', 'badge');
        buildUrl.searchParams.set('from', String(config.slug || config.buildId));
        buildHref = buildUrl.toString();
      } catch {
        // fallback strings already safe
      }
      const rowExplore = el(
        'a',
        { class: 'lh-beta-row', role: 'menuitem', href: exploreHref, target: '_blank', rel: 'noopener noreferrer' },
        [
          el('span', { class: 'lh-beta-ic', 'aria-hidden': 'true' }, ['✦']),
          el('span', {}, [t.betaMoreGames])
        ]
      );
      rowExplore.addEventListener('click', () => emitTelemetry('click_open_on_twinkle'));

      const rowBuild = el(
        'a',
        { class: 'lh-beta-row lh-beta-row-primary', role: 'menuitem', href: buildHref, target: '_blank', rel: 'noopener noreferrer' },
        [
          el('span', { class: 'lh-beta-ic', 'aria-hidden': 'true' }, ['＋']),
          el('span', {}, [t.betaBuildOwn]),
          el('span', { class: 'lh-beta-free' }, [t.betaFreePill])
        ]
      );
      rowBuild.addEventListener('click', () => emitTelemetry('click_make_your_own'));

      const betaRows = el('div', { class: 'lh-beta-rows' }, [rowShare, rowExplore, rowBuild]);
      for (const extra of extraItems ? extraItems() : []) {
        const extraBtn = el('button', { class: 'lh-beta-row', role: 'menuitem', type: 'button' }, [
          el('span', { class: 'lh-beta-ic', 'aria-hidden': 'true' }, [icon(extra.iconName || 'open')]),
          el('span', {}, [extra.label])
        ]);
        extraBtn.addEventListener('click', () => {
          closeMenu({ restoreFocus: false });
          extra.onClick();
        });
        betaRows.append(extraBtn);
      }

      const footItems: HTMLElement[] = [];
      if (current) {
        const signOutBtn = el('button', { class: 'lh-beta-row lh-beta-foot-btn lh-beta-foot-acct', role: 'menuitem', type: 'button' }, [
          el('span', { class: 'lh-beta-foot-name' }, [current.user.username]),
          el('span', { class: 'lh-beta-foot-action' }, [`· ${t.signOut}`])
        ]);
        signOutBtn.addEventListener('click', async () => {
          closeMenu();
          if (session.get()) await session.signOut();
        });
        footItems.push(signOutBtn);
      } else {
        const signInBtn = el('button', { class: 'lh-beta-row lh-beta-foot-btn lh-beta-foot-acct', role: 'menuitem', type: 'button' }, [
          el('span', {}, [t.betaSignInShort])
        ]);
        signInBtn.addEventListener('click', async () => {
          emitTelemetry('click_signin_open');
          closeMenu({ restoreFocus: false });
          if (session.get()) return;
          const signedIn = onSignIn ? Promise.resolve(onSignIn()) : askSignIn({ config, t, session });
          returnFocusAfterSheet();
          await signedIn;
        });
        footItems.push(signInBtn);
      }
      const reportBtn = el('button', { class: 'lh-beta-row lh-beta-foot-btn lh-beta-foot-report', role: 'menuitem', type: 'button' }, [
        el('span', {}, [t.betaReportShort])
      ]);
      reportBtn.addEventListener('click', () => {
        closeMenu({ restoreFocus: false });
        onReport();
        returnFocusAfterSheet();
      });
      footItems.push(reportBtn);

      const betaFoot = el('div', { class: 'lh-beta-foot' }, footItems);
      const betaParts = [betaHead, betaRows, betaFoot];
      betaParts.forEach((part, index) => part.style.setProperty('--i', String(index)));
      const card = el('div', {
        class: 'lh-pop lh-pop-beta',
        role: 'menu',
        'aria-labelledby': 'lh-pop-title'
      }, betaParts);
      const layer = el('div', { class: 'lh-pop-layer', role: 'presentation' }, [card]);
      layer.addEventListener('click', (event) => {
        if (event.target === layer) closeMenu();
      });
      document.body.append(layer);
      menu = { layer, card };
      dismissMenu = dismiss;
      placeCard(card);
      badge.setAttribute('aria-expanded', 'true');
      badge.classList.add('lh-badge-open');
      document.addEventListener('keydown', onKey, true);
      window.addEventListener('resize', onViewportChange);
      window.visualViewport?.addEventListener('resize', onViewportChange);
      window.visualViewport?.addEventListener('scroll', onViewportChange);
      if (!reducedMotion() && card.animate) {
        card.classList.add('lh-pop-enter');
        card.animate(
          [
            { opacity: 0, transform: 'scale(0.6)' },
            { opacity: 1, transform: 'scale(1)' }
          ],
          { duration: 300, easing: 'cubic-bezier(0.2, 1.2, 0.35, 1)' }
        );
      }
      card.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
      return;
    }

    const head = el('div', { class: 'lh-pop-head' }, [
      config.thumbnailUrl
        ? el('img', { class: 'lh-pop-thumb', src: config.thumbnailUrl, alt: '' })
        : el('span', { class: 'lh-pop-thumb lh-pop-thumb-empty', 'aria-hidden': 'true' }, [icon('star', 'lh-star')]),
      el('div', { class: 'lh-pop-head-text' }, [
        el('strong', { class: 'lh-pop-title', id: 'lh-pop-title' }, [config.title]),
        el('span', { class: 'lh-pop-owner' }, [t.by(config.owner.username)])
      ])
    ]);

    const rows = el('div', { class: 'lh-pop-rows' }, [
      row({
        iconName: 'share',
        label: t.shareApp,
        sub: t.shareAppSub,
        restoreFocus: true,
        onClick: () => {
          emitTelemetry('click_share');
          void shareCurrentApp();
        }
      }),
      row({
        iconName: 'open',
        label: t.openOnTwinkle,
        sub: openOnTwinkleSub?.() || t.openOnTwinkleSub,
        href: buildLiteHostOutboundUrl(`${config.siteOrigin}/app/${config.buildId}`, config),
        onTrack: () => emitTelemetry('click_open_on_twinkle')
      }),
      row({
        iconName: 'make',
        label: t.makeYourOwn,
        sub: t.makeYourOwnSub,
        href: buildLiteHostOutboundUrl(`${config.siteOrigin}/build`, config),
        onTrack: () => emitTelemetry('click_make_your_own')
      })
    ]);

    for (const extra of extraItems ? extraItems() : []) {
      rows.append(row({ iconName: extra.iconName || 'open', label: extra.label, sub: extra.sub, onClick: extra.onClick }));
    }

    let account: HTMLElement;
    if (current) {
      const signOut = el('button', { class: 'lh-pop-signout', role: 'menuitem', type: 'button' }, [
        icon('signOut'),
        el('span', {}, [t.signOut])
      ]);
      signOut.addEventListener('click', async () => {
        closeMenu();
        if (session.get()) await session.signOut();
      });
      account = el('div', { class: 'lh-pop-account' }, [
        avatar(current.user.username, viewerPicture?.(), 'lh-pop-avatar'),
        el('span', { class: 'lh-pop-account-text' }, [
          el('span', { class: 'lh-pop-account-caption' }, [playerKindLabel?.() || t.signedInCaption]),
          el('strong', { class: 'lh-pop-account-name' }, [current.user.username])
        ]),
        signOut
      ]);
    } else {
      const words = signInLabel?.() || { label: t.signIn, sub: t.signInSub };
      const signIn = el('button', { class: 'lh-pop-signin', role: 'menuitem', type: 'button' }, [
        el('span', { class: 'lh-pop-signin-mark', 'aria-hidden': 'true' }, [icon('star', 'lh-star')]),
        el('span', { class: 'lh-row-text' }, [
          el('span', { class: 'lh-pop-signin-label' }, [words.label]),
          el('span', { class: 'lh-pop-signin-sub' }, [words.sub])
        ])
      ]);
      signIn.addEventListener('click', async () => {
        emitTelemetry('click_signin_open');
        closeMenu({ restoreFocus: false });
        if (session.get()) return;
        // the app's own sign-in (app accounts) or Twinkle's sheet
        const signedIn = onSignIn ? Promise.resolve(onSignIn()) : askSignIn({ config, t, session });
        returnFocusAfterSheet();
        await signedIn;
      });
      account = el('div', { class: 'lh-pop-account lh-pop-account-out' }, [signIn]);
    }

    const report = el('button', { class: 'lh-pop-report', role: 'menuitem', type: 'button' }, [
      icon('flag'),
      el('span', {}, [t.report])
    ]);
    report.addEventListener('click', () => {
      closeMenu({ restoreFocus: false });
      onReport();
      returnFocusAfterSheet();
    });

    const parts = [head, rows, account, el('div', { class: 'lh-pop-foot' }, [report])];
    parts.forEach((part, index) => part.style.setProperty('--i', String(index)));
    const card = el('div', {
      class: 'lh-pop',
      role: 'menu',
      'aria-labelledby': 'lh-pop-title'
    }, parts);
    const layer = el('div', { class: 'lh-pop-layer', role: 'presentation' }, [card]);
    layer.addEventListener('click', (event) => {
      if (event.target === layer) closeMenu();
    });
    document.body.append(layer);
    menu = { layer, card };
    dismissMenu = dismiss;
    placeCard(card);
    badge.setAttribute('aria-expanded', 'true');
    badge.classList.add('lh-badge-open');
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('resize', onViewportChange);
    window.visualViewport?.addEventListener('scroll', onViewportChange);
    if (!reducedMotion() && card.animate) {
      card.classList.add('lh-pop-enter');
      card.animate(
        [
          { opacity: 0, transform: 'scale(0.6)' },
          { opacity: 1, transform: 'scale(1)' }
        ],
        { duration: 300, easing: 'cubic-bezier(0.2, 1.2, 0.35, 1)' }
      );
    }
    card.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
  }

  // The card sits beside the badge: left of the edge tab, or above the
  // corner pill; it grows out of the badge's ✦. It is sized and kept inside
  // the visible part of the page (the visual viewport: pinch zoom and an
  // on-screen keyboard shrink it), in the page's fixed coordinates.
  function placeCard(card: HTMLElement) {
    const gap = 10;
    const margin = 12;
    const viewport = window.visualViewport;
    const vx = viewport ? viewport.offsetLeft : 0;
    const vy = viewport ? viewport.offsetTop : 0;
    const vw = viewport ? viewport.width : window.innerWidth;
    const vh = viewport ? viewport.height : window.innerHeight;
    // Room for the edge tab beside it when the screen allows.
    const maxCardWidth = betaEnabled ? 280 : 360;
    const room = vw - 64 >= 240 ? vw - 64 : vw - 2 * margin;
    card.style.width = `${Math.max(0, Math.min(maxCardWidth, room))}px`;
    card.style.maxHeight = `${Math.max(0, vh - 2 * margin)}px`;
    const mark = (badge.querySelector('.lh-badge-mark') || badge).getBoundingClientRect();
    const box = badge.getBoundingClientRect();
    const width = card.offsetWidth;
    const height = card.offsetHeight;
    const compact = badge.classList.contains('lh-badge-compact');
    const minLeft = vx + margin;
    const maxLeft = vx + vw - margin - width;
    const minTop = vy + margin;
    const maxTop = vy + vh - margin - height;
    let left: number;
    let top: number;
    if (compact && box.left - gap - width >= minLeft) {
      left = box.left - gap - width;
      top = mark.top + mark.height / 2 - height * 0.38;
    } else {
      left = Math.min(box.right, vx + vw - margin) - width;
      top = compact ? box.bottom + gap : box.top - gap - height;
    }
    left = Math.max(minLeft, Math.min(left, maxLeft));
    top = Math.max(minTop, Math.min(top, maxTop));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
    const originX = mark.left + mark.width / 2 - left;
    const originY = mark.top + mark.height / 2 - top;
    card.style.transformOrigin = `${Math.round(originX)}px ${Math.round(originY)}px`;
  }

  badge.addEventListener('click', () => {
    if (menu) closeMenu();
    else {
      emitTelemetry('badge_open');
      openMenu();
    }
  });
  return badge;
}
