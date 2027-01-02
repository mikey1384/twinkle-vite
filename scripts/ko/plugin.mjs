// Wraps the interface's own words in ko() (src/ko/index.ts) at build time, only
// where the phrase list has Korean for them, so nothing else changes.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import MagicString from 'magic-string';
import { findStrings } from './strings.mjs';

// No words on screen, or what we send to the server; or their own Korean already.
export const SKIP = /\/src\/(ko|jsx|contexts|liteHost)\/|\/(ParentDashboard|Parents|Guide|GuardianConsent|HagwonCheck|HagwonAsk|Signin|LuminePass)\/|\/ParentEmailChoice\.tsx$|\.d\.ts$/;

export function wrapStrings(code, id, phrases) {
  // plain words inside a sentence are looked up as it is shown (src/ko)
  // "MainNavs/index.tsx|Build": one word may need other Korean here, or have
  // Korean only here
  const here = id.split('/').slice(-2).join('/');
  const known = (text, within) => Object.hasOwn(phrases, within ? `${within}|${text}` : text) || (!within && Object.hasOwn(phrases, `${here}|${text}`));
  const wanted = findStrings(code, id).filter(({ text, kind, within }) => !(within && kind === 'value') && (kind === 'locale' || known(text, within)));
  if (!wanted.length) return null;
  const out = new MagicString(code);
  const used = new Set();
  for (const { start, end, text, raw = text, kind, gaps = [], drop = [], name, not, within } of wanted) {
    // the words as written: ko() finds the phrase and keeps the spaces around it
    const key = JSON.stringify(kind === 'mix' || kind === 'same' ? text : raw);
    if (kind === 'mix') {
      // the pieces stay where they are and become arguments, so words inside
      // them can be wrapped too
      used.add('koMix as __koMix');
      for (const d of drop) out.update(d.start, d.end, d.start === start ? `{__koMix(${key}` : ' ');
      if (!drop.some((d) => d.start === start)) out.appendLeft(start, `{__koMix(${key}`);
      for (const gap of gaps) {
        if (gap.kind === 'braces') {
          out.update(gap.start, gap.start + 1, ', (');
          out.update(gap.end - 1, gap.end, ')');
        } else out.appendLeft(gap.start, ', ');
      }
      out.appendLeft(end, ')}');
    } else if (kind === 'fill') {
      used.add(within ? 'koFillIn as __koFillIn' : 'koFill as __koFill');
      const open = within ? `__koFillIn(${JSON.stringify(`${within}|${text}`)}, ${key}, (` : `__koFill(${key}, (`;
      let at = start;
      gaps.forEach((gap, i) => {
        out.update(at, gap.start, i ? '), (' : open);
        at = gap.end;
      });
      out.update(at, end, '))');
    } else if (kind === 'locale') {
      used.add('koLocale as __koLocale');
      out.update(start, end, `__koLocale('${text}')`);
    } else if (kind === 'same') {
      used.add('koIs as __koIs');
      out.update(start, end, `${not ? '!' : ''}__koIs(${name}, ${key})`);
    } else {
      used.add('ko as __ko');
      const place = `${here}|${text}`;
      const call = Object.hasOwn(phrases, place) ? `__ko(${key}, ${JSON.stringify(place)})` : `__ko(${key})`;
      out.update(start, end, kind === 'attribute' || kind === 'text' ? `{${call}}` : call);
    }
  }
  out.prepend(`import { ${[...used].join(', ')} } from '~/ko';\n`);
  return { code: out.toString(), map: out.generateMap({ source: id, hires: true, includeContent: true }) };
}

export default function koPlugin() {
  const file = resolve('scripts/ko/phrases.json');
  let phrases = {};
  let script = '';
  let path = '/ko.js';
  let base = '/';
  return {
    name: 'twinkle-ko',
    enforce: 'pre',
    configResolved(config) {
      base = config.base.replace(/\/$/, '');
      phrases = JSON.parse(readFileSync(file, 'utf8'));
      // parsed from text: faster than a big object
      script = `window.__twinkleKo=JSON.parse(${JSON.stringify(JSON.stringify(phrases))});`;
      if (config.command === 'build') path = `/assets/ko-${createHash('sha256').update(script).digest('hex').slice(0, 10)}.js`;
    },
    buildStart() {
      if (path !== '/ko.js') this.emitFile({ type: 'asset', fileName: path.slice(1), source: script });
    },
    configureServer(server) {
      server.middlewares.use('/ko.js', (_req, res) => {
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.end(script);
      });
    },
    // Only a page in Korean downloads it, and the app waits for it: labels are
    // read as the app's files load.
    transformIndexHtml: {
      order: 'pre',
      handler: () => [
        {
          tag: 'script',
          injectTo: 'head',
          children: `try{if(localStorage.getItem('twinkle-ui-lang')==='ko'){document.documentElement.lang='ko';document.write('<script src="${base}${path}"><\\/script>')}}catch(e){}`
        }
      ]
    },
    transform(code, id) {
      const path = id.split('?')[0];
      if (!path.includes('/src/') || !/\.tsx?$/.test(path) || SKIP.test(path)) return null;
      return wrapStrings(code, path, phrases);
    }
  };
}
