import { parseLandLink } from './landLinks';
import {
  embedStandaloneBookLinks,
  mapMarkdownProseLines
} from './bookEmbedHelpers';

// The one parser for Open Wand Card links. A Wand card is `/wand/<id>` with a
// positive integer id, either as a site path or as an HTTPS URL on Twinkle's
// own hosts (twin-kle.com, twinkle.network, with or without www., also
// pasted without the scheme). `/wand/nope`, protocol-relative or external
// hosts (`//evil.example/wand/42`) and plain-HTTP URLs are not Wand cards.
const WAND_HOSTS = new Set([
  'twin-kle.com',
  'www.twin-kle.com',
  'twinkle.network',
  'www.twinkle.network'
]);
const WAND_PATH = /^\/wand\/([1-9]\d{0,15})\/?$/;
const BARE_WAND_HOST = /^(?:www\.)?(?:twin-kle\.com|twinkle\.network)\//i;

export interface OpenWandLink {
  cardId: number;
  // canonical site path, `/wand/<id>`
  path: string;
}

export function parseOpenWandLink(src: unknown): OpenWandLink | null {
  const raw = String(src ?? '').trim();
  if (!raw || /\s/.test(raw)) return null;

  let pathname: string;
  if (raw.startsWith('/') && !raw.startsWith('//')) {
    pathname = raw.split(/[?#]/)[0];
  } else {
    const absolute =
      /^https:\/\//i.test(raw)
        ? raw
        : BARE_WAND_HOST.test(raw)
          ? `https://${raw}`
          : null;
    if (!absolute) return null;
    let url: URL;
    try {
      url = new URL(absolute);
    } catch {
      return null;
    }
    if (url.protocol !== 'https:' || !WAND_HOSTS.has(url.hostname)) {
      return null;
    }
    if (url.port || url.username || url.password) return null;
    pathname = url.pathname;
  }

  const match = pathname.match(WAND_PATH);
  if (!match) return null;
  const cardId = Number(match[1]);
  if (!Number.isSafeInteger(cardId) || cardId <= 0) return null;
  return { cardId, path: `/wand/${cardId}` };
}

export function isOpenWandLink(src: unknown) {
  return parseOpenWandLink(src) !== null;
}

// A Wand link pasted alone on its own line previews like the Markdown embed
// the Wand button writes (`![Wand card](/wand/<id>)`). Inline links and
// fenced or HTML code stay as written.
export function embedStandaloneWandLinks(text: string) {
  if (!text || !text.includes('/wand/')) return text;
  return mapMarkdownProseLines(text, (line) => {
    const candidate = line.match(/^ {0,3}(\S+)\s*$/)?.[1];
    const wand = candidate ? parseOpenWandLink(candidate) : null;
    return wand ? `![Wand card](${wand.path})` : line;
  });
}

// The same for a land link, and for the invitation the game used to copy
// ([Visit X in Firestar’s World](link)): both draw the land's card.
function embedStandaloneLandLinks(text: string) {
  if (!text || !text.includes('/visit-')) return text;
  return mapMarkdownProseLines(text, (line) => {
    const words = line.trim();
    const invitation = /^\[(Visit .+ in Firestar[’']s World)\]\((\S+)\)$/.exec(words);
    const land = /^ {0,3}\S/.test(line)
      ? parseLandLink(invitation ? invitation[2] : words)
      : null;
    return land ? `![Land card](${land.path})` : line;
  });
}

// Feed and comment previews: standalone book, land and Wand links become embeds
// before the Markdown image extractors read the text.
export function embedStandalonePreviewLinks(text: string) {
  return embedStandaloneLandLinks(
    embedStandaloneWandLinks(embedStandaloneBookLinks(text))
  );
}
