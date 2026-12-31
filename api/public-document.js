import { readFileSync } from 'node:fs';
import { serveDocument } from '../scripts/publicDocument.js';

// Cache the immutable shell only. The function builder may run before Vite,
// so verify even a bundled file belongs to this exact deployment.
async function loadTemplate() {
  const host = process.env.VERCEL_URL;
  const origin = 'https://' + host;
  try {
    const html = readFileSync('dist/twinkle.html', 'utf8');
    if (!host || html.includes(origin + '/assets/')) return html;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  if (!/^[a-z0-9-]+\.vercel\.app$/.test(host))
    throw new Error('Missing deployment');
  const result = await fetch(origin + '/twinkle.html', {
    signal: AbortSignal.timeout(2000),
    redirect: 'error'
  });
  if (result.ok) {
    const html = await result.text();
    if (html.includes(origin + '/assets/') && html.includes('id="react-view"'))
      return html;
  }
  throw new Error('Missing shell');
}

let template;
export default async function handler(req, res) {
  // Vercel preserves the incoming path. Only that path selects a document.
  const path = req.url;
  let html;
  try {
    html = await (template ??= loadTemplate());
  } catch {
    template = undefined;
    // The rewrite explicitly excludes this key. Never redirect off-site.
    if (
      /^\/(app|subjects)\/[1-9]\d{0,9}\/?(\?.*)?$/.test(path) &&
      !path.includes('_twinkleStatic')
    ) {
      res.writeHead(307, {
        Location: path + (path.includes('?') ? '&' : '?') + '_twinkleStatic=1',
        'Cache-Control': 'private, no-store'
      });
    } else res.writeHead(503, { 'Retry-After': '60' });
    return res.end();
  }
  const response = await serveDocument(req, html);
  res.writeHead(response.status, response.headers);
  res.end(req.method === 'HEAD' ? undefined : response.html);
}
