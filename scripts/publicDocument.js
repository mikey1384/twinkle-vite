const origin = 'https://www.twin-kle.com';
const escapeText = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

function replaceOne(html, pattern, render) {
  const matches = html.match(pattern);
  if (matches?.length !== 1)
    throw new Error('Unexpected Twinkle document template');
  return html.replace(pattern, render);
}

export function decorate(html, path, { title, summary }) {
  const name = escapeText(title);
  const description = escapeText(summary);
  const url = origin + path;
  const tags =
    '<link data-public-document rel="canonical" href="' +
    url +
    '"><meta data-public-document property="og:url" content="' +
    url +
    '">';
  html = replaceOne(
    html,
    /<title>Twinkle<\/title>/g,
    () => '<title>' + name + ' | Twinkle</title>' + tags
  );
  for (const key of [
    'description',
    'og:title',
    'og:description',
    'twitter:title',
    'twitter:description'
  ]) {
    const pattern = new RegExp(
      '(<meta (?:name|property)="' + key + '" content=")([^"]*)(")',
      'g'
    );
    html = replaceOne(
      html,
      pattern,
      (_, prefix, old, suffix) =>
        prefix +
        (key.endsWith('title') ? name : description) +
        suffix +
        ' data-original-content="' +
        old +
        '"'
    );
  }
  // Insert last. Member text must never be treated as a replacement pattern.
  return replaceOne(
    html,
    /(<div id="react-view"[^>]*>)<\/div>/g,
    (_, start) =>
      start +
      '<main style="max-width:44rem;margin:8vh auto;padding:1rem;overflow-wrap:anywhere"><h1>' +
      name +
      '</h1><p>' +
      description +
      '</p></main></div>'
  );
}

export async function serveDocument(req, html, read = fetch) {
  const headers = {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'private, no-store',
    'Vercel-CDN-Cache-Control': 'no-store'
  };
  const shell = (status = 200) => ({ status, headers, html });
  const notIndexed = (status) => {
    headers['X-Robots-Tag'] = 'noindex';
    return shell(status);
  };
  if (!['GET', 'HEAD'].includes(req.method)) return { ...shell(405), html: '' };
  if (req.headers.host !== 'www.twin-kle.com') return notIndexed(404);
  const [path, ...rest] = req.url.split('?');
  const match = /^\/(app|subjects)\/([1-9]\d{0,9})\/?$/.exec(path);
  if (!match) return notIndexed(404);
  // The host matcher and route captures also appear as query keys on Vercel.
  const keys = [...new URLSearchParams(rest.join('?')).keys()];
  if (
    keys.some((key) =>
      /^(runtimeSource|appMcpSession|preview|token|session)$/i.test(key)
    )
  )
    return notIndexed(200);
  if (
    keys.some(
      (key) =>
        !/^(host|kind|docid|utm_[a-z_]+|_twinkleUpdate|_twinkleLazyImportReload|refBuild)$/.test(
          key
        )
    )
  )
    return shell();
  const clean = '/' + match[1] + '/' + match[2];
  try {
    const r = await read(
      'https://api.twinkle.network/public-document' + clean,
      {
        signal: AbortSignal.timeout(1500),
        redirect: 'error',
        cache: 'no-store'
      }
    );
    const data = await r.json();
    if (r.status === 404 && data.status === 'hidden') return notIndexed(404);
    if (r.status === 200 && data.status === 'existing') return shell();
    if (
      r.status !== 200 ||
      data.status !== 'ok' ||
      data.kind !== match[1] ||
      data.id !== Number(match[2]) ||
      typeof data.title !== 'string' ||
      !data.title.trim() ||
      data.title.length > 90 ||
      typeof data.summary !== 'string' ||
      !data.summary.trim() ||
      data.summary.length > 200
    )
      throw new Error('Invalid public document');
    return { ...shell(), html: decorate(html, clean, data) };
  } catch {
    headers['Retry-After'] = '60';
    return shell(503);
  }
}
