// A Lumine app's own public address: its live custom domain (skydash.app),
// else its free <slug>.lumine.app address. The API is the only source
// (twinkle-api helpers/build/appHosting/appSite.ts loadPublicAppAddress):
// the app page's build payload, GET /build/app-address/resolve and
// GET /build/app-address/public. Nothing here ever builds an address out of
// what a post or a link says; it only checks that what the API sent is a
// plain web address before a card opens it or a Share menu copies it.

export interface PublicAppAddress {
  kind: 'domain' | 'free';
  host: string;
  url: string;
}

const HOST_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

export function normalizePublicAppAddress(raw: unknown): PublicAppAddress | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  const kind = value.kind;
  if (kind !== 'domain' && kind !== 'free') return null;
  const host = String(value.host || '').trim().toLowerCase();
  let url: URL;
  try {
    url = new URL(String(value.url || ''));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.search || url.hash) return null;
  if (url.pathname !== '/' && url.pathname !== '') return null;
  // the address is exactly the host the API named (a dev root may carry a port)
  if (url.host.toLowerCase() !== host) return null;
  const labels = url.hostname.toLowerCase().split('.');
  if (labels.length < 2 || !labels.every((label) => HOST_LABEL.test(label))) {
    return null;
  }
  return { kind, host, url: `${url.protocol}//${url.host}/` };
}

export interface AppShareOption {
  key: 'site' | 'site-ambassador' | 'twinkle' | 'site-embed' | 'twinkle-embed';
  icon: string;
  label: string;
  detail?: string;
  text: string;
}

const AMBASSADOR_HANDLE_RE = /^[A-Za-z0-9_.-]{2,32}$/;

// Every Share menu that shares a Lumine app offers the same rows, in the
// same order: the app's own address first (it is the app's real home, and
// what makes its maker proud), optional Ambassador link (?by=handle) when
// signed in, then the Twinkle page, then embeds of each.
// An embed of the app's address opens the app's own site from any post;
// an embed of the Twinkle page opens the app's Twinkle page.
export function getShareOptions({
  shareUrl,
  siteAddress,
  ambassadorHandle
}: {
  shareUrl: string;
  siteAddress?: PublicAppAddress | null;
  ambassadorHandle?: string | null;
}): AppShareOption[] {
  const site = normalizePublicAppAddress(siteAddress);
  if (!site) {
    return [
      { key: 'twinkle', icon: 'link', label: 'Copy link', text: shareUrl },
      {
        key: 'twinkle-embed',
        icon: 'code',
        label: 'Copy embed',
        text: `![](${shareUrl})`
      }
    ];
  }
  const twinkleDisplay = shareUrl.replace(/^https?:\/\/(www\.)?/, '');
  const cleanHandle = String(ambassadorHandle || '').trim();
  const validHandle = AMBASSADOR_HANDLE_RE.test(cleanHandle) ? cleanHandle : '';
  const options: AppShareOption[] = [
    {
      key: 'site',
      icon: 'globe',
      label: `Copy ${site.host}`,
      detail: "The app's own website",
      text: site.url
    }
  ];
  if (validHandle) {
    const ambassadorUrl = `${site.url}?by=${encodeURIComponent(validHandle)}`;
    options.push({
      key: 'site-ambassador',
      icon: 'user-plus',
      label: 'Copy Ambassador link',
      detail: `${site.host}/?by=${validHandle}`,
      text: ambassadorUrl
    });
  }
  options.push(
    {
      key: 'twinkle',
      icon: 'link',
      label: 'Copy Twinkle link',
      detail: twinkleDisplay,
      text: shareUrl
    },
    {
      key: 'site-embed',
      icon: 'code',
      label: 'Copy embed (app address)',
      detail: `Opens ${site.host}`,
      text: `![](${site.url})`
    },
    {
      key: 'twinkle-embed',
      icon: 'code',
      label: 'Copy embed (Twinkle)',
      detail: `Opens ${twinkleDisplay}`,
      text: `![](${shareUrl})`
    }
  );
  return options;
}

// Opens the app's own site in a new tab (the card stays where it is).
export function openPublicAppAddress(address: PublicAppAddress | null | undefined) {
  const site = normalizePublicAppAddress(address);
  if (!site) return false;
  window.open(site.url, '_blank', 'noopener,noreferrer');
  return true;
}
