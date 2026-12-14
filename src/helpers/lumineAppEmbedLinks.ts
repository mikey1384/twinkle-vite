// A Lumine app's own address in a post, ![](https://<slug>.lumine.app/),
// shows the app's card like ![](https://www.twin-kle.com/app/<id>) does,
// never the generic file card it used to fall through to.
//
// The slug is resolved by the API (GET /build/app-address/resolve, twinkle-api
// helpers/build/appHosting/appSite.ts resolvePublicAppSlug): a default address
// is app-<buildId>, but a member may name their app "app-999", so the digits
// are never trusted here. Only a public, live app resolves.

export const LUMINE_APP_HOST_ROOT = 'lumine.app';

// Names that are never an app address (the same list as twinkle-api
// helpers/build/appHosting/slug.ts RESERVED_APP_SLUGS, plus its b<digits>
// rule below): Twinkle's own hosts under lumine.app (preview, run, www...).
const RESERVED_LABELS = new Set([
  'www', 'api', 'app', 'apps', 'run', 'preview', 'connect', 'host', 'sites',
  'edge', 'origin', 'go', 'link', 'links', 'id', 'oauth2', 'callback', 'cdn', 'static', 'assets',
  'media', 'img', 'images', 'files', 'upload', 'uploads', 'download',
  'admin', 'administrator', 'root', 'system', 'status', 'health', 'mail',
  'email', 'smtp', 'imap', 'pop', 'mx', 'ns', 'ns1', 'ns2', 'dns', 'ftp',
  'ssh', 'vpn', 'git', 'dev', 'test', 'staging', 'beta', 'alpha', 'demo',
  'docs', 'help', 'support', 'about', 'blog', 'news', 'press', 'legal',
  'terms', 'privacy', 'policy', 'security', 'abuse', 'report', 'trust',
  'safety', 'billing', 'pay', 'payment', 'payments', 'checkout', 'shop',
  'store', 'domains', 'domain', 'account', 'accounts', 'profile', 'settings',
  'login', 'logout', 'signin', 'signout', 'signup', 'register', 'auth',
  'oauth', 'sso', 'token', 'session', 'password', 'reset', 'verify',
  'twinkle', 'twin-kle', 'lumine', 'zero', 'ciel', 'mikey', 'official',
  'team', 'staff', 'mod', 'mods', 'moderator', 'parents', 'parent',
  'guardian', 'kids', 'school', 'teacher', 'teachers', 'build', 'builds',
  'workshop', 'arena', 'chat', 'home', 'explore', 'search', 'feed',
  'notifications', 'inbox', 'messages', 'null', 'undefined', 'localhost',
  'example', 'invalid', 'wpad', 'autodiscover', 'autoconfig', 'isatap',
  '_dmarc', 'robots', 'favicon', 'sitemap', 'well-known'
]);

// Files an app can serve. A page path with a dot in it (/u/john.doe, /v1.2)
// is still the app; only these are treated as the file they name.
const FILE_EXTENSIONS = new Set([
  'apng', 'avif', 'bmp', 'gif', 'heic', 'heif', 'ico', 'jpeg', 'jpg', 'png',
  'svg', 'tif', 'tiff', 'webp',
  'aac', 'aif', 'aiff', 'flac', 'm4a', 'mid', 'midi', 'mp3', 'ogg', 'opus',
  'wav', 'weba',
  'avi', 'm4v', 'mkv', 'mov', 'mp4', 'mpeg', 'mpg', 'ogv', 'webm',
  'pdf', 'doc', 'docx', 'ppt', 'pptx', 'xls', 'xlsx', 'odt', 'rtf', 'csv',
  'txt', 'md', 'json', 'xml', 'log',
  '7z', 'gz', 'rar', 'tar', 'tgz', 'zip',
  'css', 'js', 'mjs', 'map', 'wasm', 'woff', 'woff2', 'ttf', 'otf', 'glb',
  'gltf', 'obj', 'stl'
]);

const SLUG_SHAPE = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export interface LumineAppHostLink {
  slug: string;
  host: string;
  href: string;
  // the address itself (no path or query): what the "no app live here"
  // link opens, so an embed's query (e.g. one an AI message was tricked into
  // writing) never rides along on that link
  origin: string;
}

export function parseLumineAppHostLink(value: unknown): LumineAppHostLink | null {
  const source = String(value ?? '')
    .replace(/<u>|<\/u>/g, '__')
    .trim();
  // a path on this site (/..., //..., or \... read as one) is never another
  // host's address
  if (!source || /\s/.test(source) || /^[/\\]/.test(source)) return null;
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(source);
  if (hasScheme && !/^https?:\/\//i.test(source)) return null;
  let url: URL;
  try {
    url = new URL(hasScheme ? source : `https://${source}`);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const suffix = `.${LUMINE_APP_HOST_ROOT}`;
  if (!host.endsWith(suffix)) return null;
  const slug = host.slice(0, -suffix.length);
  if (
    slug.length < 3 ||
    slug.length > 40 ||
    !SLUG_SHAPE.test(slug) ||
    slug.includes('--') ||
    RESERVED_LABELS.has(slug) ||
    /^b-?\d+$/.test(slug)
  ) {
    return null;
  }
  // A file the app serves (![](https://my-app.lumine.app/cover.png)) is
  // still an image or a file; only the app's pages are the app.
  const lastSegment = url.pathname.split('/').pop() || '';
  const extension = lastSegment.includes('.')
    ? lastSegment.split('.').pop()!.toLowerCase()
    : '';
  if (FILE_EXTENSIONS.has(extension)) return null;
  return { slug, host, href: url.href, origin: `https://${host}/` };
}

export function isLumineAppHostLink(value: unknown) {
  return parseLumineAppHostLink(value) !== null;
}

// ![](https://alzebra.app/): an app's own (custom) domain, written as the bare
// address with nothing after it, is a candidate for the app's card. The
// address itself is never trusted: the API answers only for a domain that is
// live for a public app (GET /build/app-address/resolve?host=), and the card
// then opens the address the API names. Anything else (a path, a query, a
// port, an IP, Twinkle's or Lumine's own hosts) stays what it was: an image
// or a link card.
export interface AppDomainEmbedLink {
  host: string;
  origin: string;
}

const TWINKLE_HOST_ROOTS = ['twin-kle.com', 'twinkle.network', LUMINE_APP_HOST_ROOT];
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function parseAppDomainEmbedLink(value: unknown): AppDomainEmbedLink | null {
  const source = String(value ?? '').trim();
  if (!source || /\s/.test(source) || !/^https?:\/\//i.test(source)) return null;
  let url: URL;
  try {
    url = new URL(source);
  } catch {
    return null;
  }
  if (url.username || url.password || url.port || url.search || url.hash) return null;
  if (url.pathname !== '/' && url.pathname !== '') return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  const labels = host.split('.');
  if (
    host.length > 253 ||
    labels.length < 2 ||
    !labels.every((label) => DOMAIN_LABEL.test(label)) ||
    /^\d+$/.test(labels[labels.length - 1])
  ) {
    return null;
  }
  if (TWINKLE_HOST_ROOTS.some((root) => host === root || host.endsWith(`.${root}`))) {
    return null;
  }
  return { host, origin: `https://${host}/` };
}

// Keep a Twinkle.app.getShareUrl destination separate from its numeric
// content ID. An app's metadata is shared, but each embed opens its own
// invitation. Only a canonical in-app segment can override the root card.
export function embeddedAppPath(src: string): string | undefined {
  const path = src.split(/[?#]/, 1)[0].replace(/\/$/, '');
  return /^\/app\/[1-9]\d*\/[A-Za-z0-9][A-Za-z0-9-]*$/.test(path)
    ? path
    : undefined;
}
