import { SITE_NAME } from '~/constants/siteBrand';
import { parseBookLink } from './bookEmbedHelpers';
import { parseLandLink } from './landLinks';
import { parseOpenWandLink } from './openWandLinks';
import {
  parseAppDomainEmbedLink,
  parseLumineAppHostLink
} from './lumineAppEmbedLinks';
import { processInternalLink } from './internalLinkHelpers';

export const AI_CARD_GROUP_ATTR = 'data-ai-card-group';
export const MAX_AI_CARD_GROUP_SIZE = 50;

export type InternalEmbedPreviewKind =
  | 'achievement'
  | 'aiCard'
  | 'aiStory'
  | 'build'
  | 'book'
  | 'land'
  | 'comment'
  | 'dailyReflection'
  | 'genericInternal'
  | 'mission'
  | 'profile'
  | 'sharedPrompt'
  | 'subject'
  | 'url'
  | 'video'
  | 'wand';

export interface InternalEmbedPreviewInfo {
  // a Lumine app's own address (<slug>.lumine.app): kind 'build' with no
  // contentId until its slug is resolved (hooks/useLumineAppHostBuildId)
  appSlug?: string;
  // an app's own custom domain written as a bare address (alzebra.app): kind
  // 'build' with no contentId until the API confirms a public app lives there
  appHost?: string;
  cardId?: number;
  contentId?: number;
  contentType?: string;
  icon: string;
  kind: InternalEmbedPreviewKind;
  label: string;
  normalizedSrc: string;
}

export interface AICardCollectionPreviewTitleFilters {
  cardCount?: number | null;
  color?: string | null;
  engine?: string | null;
  isBuyNow?: string | null;
  isMystery?: string | boolean | null;
  isTotalMystery?: string | boolean | null;
  owner?: string | null;
  quality?: string | null;
  style?: string | null;
  word?: string | null;
}

const internalHosts = new Set([
  'localhost',
  '127.0.0.1',
  'twin-kle.com',
  'twinkle.local',
  'twinkle.network',
  'www.twin-kle.com',
  'www.twinkle.network'
]);

export function isOpenWandEmbedSrc(src: string) {
  return parseOpenWandLink(src) !== null;
}

// Home FeedCard: an Open Wand Card is a full card (header, description and
// four buttons), so with text it stacks full-width under the copy instead of
// squeezing into the thumbnail column beside it.
export function getRichEmbedPreviewLayout({
  hasText,
  internalKind
}: {
  hasText: boolean;
  internalKind?: InternalEmbedPreviewKind | null;
}): 'stacked-full-width' | 'side-by-side' | 'embed-only' {
  if (internalKind === 'wand') return 'stacked-full-width';
  return hasText ? 'side-by-side' : 'embed-only';
}

export function isAICardEmbedSrc(src: string) {
  return getInternalEmbedPreviewInfo(src)?.kind === 'aiCard';
}

export function extractSingleAICardId(src: string): number | null {
  if (typeof src !== 'string') return null;
  const cleanedSrc = unescapeMarkdownUrlChars(src)
    .replace(/<u>|<\/u>/g, '__')
    .trim();
  if (!cleanedSrc) return null;

  const { isInternalLink, replacedLink } = processInternalLink(cleanedSrc);
  if (!isInternalLink || !replacedLink || replacedLink.startsWith('//')) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(
      replacedLink.startsWith('/') ? replacedLink : `/${replacedLink}`,
      'https://twinkle.local'
    );
  } catch {
    return null;
  }

  const segments = url.pathname.split('/').filter(Boolean);
  const isAICardsRoute =
    (segments.length === 1 && segments[0] === 'ai-cards') ||
    (segments.length === 2 &&
      segments[0] === 'chat' &&
      segments[1] === 'ai-cards');
  if (!isAICardsRoute) return null;

  for (const [key, value] of url.searchParams.entries()) {
    if (key.startsWith('search[') && value.trim()) {
      return null;
    }
  }

  const rawCardId = url.searchParams.get('cardId')?.trim();
  if (!rawCardId || !/^[1-9]\d*$/.test(rawCardId)) return null;

  const cardId = Number(rawCardId);
  return Number.isSafeInteger(cardId) && cardId > 0 ? cardId : null;
}

export function parseAICardGroupIds(value: unknown): number[] {
  if (typeof value !== 'string') return [];
  const trimmed = value.trim();
  if (!trimmed) return [];

  const ids: number[] = [];
  for (const part of trimmed.split(',')) {
    if (ids.length >= MAX_AI_CARD_GROUP_SIZE) break;
    const token = part.trim();
    if (!/^[1-9]\d*$/.test(token)) continue;
    const id = Number(token);
    if (Number.isSafeInteger(id) && id > 0) {
      ids.push(id);
    }
  }
  return ids;
}

function unescapeMarkdownUrlChars(text: string): string {
  if (
    !(
      text.includes('\\=') ||
      text.includes('%5C=') ||
      text.includes('\\-') ||
      text.includes('\\_') ||
      text.includes('%5C-') ||
      text.includes('%5C_') ||
      text.includes('%5F')
    )
  ) {
    return text;
  }

  return text
    .replace(/%5C/gi, '\\')
    .replace(/\\=/g, '=')
    .replace(/\\-/g, '-')
    .replace(/\\_/g, '_')
    .replace(/%5F/gi, '_');
}

export function getAICardCollectionEmbedPreviewTitle(src: string) {
  const parsed = parseInternalEmbedSrc(src);
  if (!parsed) return '';

  const { parts, searchParams } = parsed;
  const linkType = parts[0] || '';
  const linkSubType = parts[1] || '';
  const isAICardsLink =
    linkType === 'ai-cards' ||
    (linkType === 'chat' && linkSubType === 'ai-cards');
  if (!isAICardsLink) return '';

  const cardId = getPositiveNumber(
    searchParams.get('cardId') ||
      (linkType === 'ai-cards' ? parts[1] : parts[2])
  );
  if (cardId) return '';

  return getAICardCollectionPreviewTitle({
    color: getAICardSearchParam(searchParams, 'color'),
    engine: getAICardSearchParam(searchParams, 'engine'),
    isBuyNow: getAICardSearchParam(searchParams, 'isBuyNow'),
    isMystery: getAICardSearchParam(searchParams, 'isMystery'),
    isTotalMystery: getAICardSearchParam(searchParams, 'isTotalMystery'),
    owner: getAICardSearchParam(searchParams, 'owner'),
    quality: getAICardSearchParam(searchParams, 'quality'),
    style: getAICardSearchParam(searchParams, 'style'),
    word: getAICardSearchParam(searchParams, 'word')
  });
}

export function getAICardCollectionPreviewTitle({
  cardCount,
  color,
  engine,
  isBuyNow,
  isMystery,
  isTotalMystery,
  owner,
  quality,
  style,
  word
}: AICardCollectionPreviewTitleFilters) {
  const totalMysteryFilterEnabled =
    isTotalMystery === true || isTotalMystery === 'true';
  const mysteryFilterEnabled =
    totalMysteryFilterEnabled || isMystery === true || isMystery === 'true';
  const displayedEngine = mysteryFilterEnabled ? '' : engine;
  const displayedQuality = totalMysteryFilterEnabled ? '' : quality;
  const displayedWord = totalMysteryFilterEnabled ? '' : word;
  if (
    !color &&
    !displayedEngine &&
    !isBuyNow &&
    !mysteryFilterEnabled &&
    !owner &&
    !displayedQuality &&
    !style &&
    !displayedWord
  ) {
    return '';
  }

  const cardNoun = Number(cardCount) === 1 ? 'card' : 'cards';
  const mysteryLabel = totalMysteryFilterEnabled
    ? 'complete mystery '
    : mysteryFilterEnabled
      ? 'mystery '
      : '';
  const titleParts = [];
  if (owner) {
    titleParts.push(`${owner}'s`);
  }
  if (color) {
    titleParts.push(
      `${color} ${displayedQuality ? `${displayedQuality} ` : ''}${
        displayedEngine ? `${displayedEngine} ` : ''
      }${mysteryLabel}${cardNoun}`
    );
  } else if (displayedQuality) {
    titleParts.push(
      `${displayedQuality} ${
        displayedEngine ? `${displayedEngine} ` : ''
      }${mysteryLabel}${cardNoun}`
    );
  } else {
    titleParts.push(
      `${displayedEngine ? `${displayedEngine} ` : ''}${mysteryLabel}${cardNoun}`
    );
  }
  if (style && !mysteryFilterEnabled) {
    titleParts.push(`with "${style}" art style`);
  }
  if (displayedWord) {
    titleParts.push(`containing the word "${displayedWord}"`);
  }
  if (isBuyNow) {
    titleParts.push('you can buy now');
  }
  return titleParts.filter(Boolean).join(' ');
}

export function getInternalEmbedPreviewInfo(
  src: string
): InternalEmbedPreviewInfo | null {
  // An Open Wand Card (one parser: helpers/openWandLinks). Checked first so
  // a scheme-less `twin-kle.com/wand/42` is never read as an app domain.
  const wand = parseOpenWandLink(src);
  if (wand) {
    return {
      contentId: wand.cardId,
      icon: 'wand-magic-sparkles',
      kind: 'wand',
      label: 'Wand card',
      normalizedSrc: wand.path
    };
  }
  const lumineAppLink = parseLumineAppHostLink(src);
  if (lumineAppLink) {
    return {
      appSlug: lumineAppLink.slug,
      contentType: 'build',
      icon: 'rocket',
      kind: 'build',
      label: 'Lumine App',
      normalizedSrc: lumineAppLink.href
    };
  }
  const appDomainLink = parseAppDomainEmbedLink(src);
  if (appDomainLink) {
    // unverified until the API names a public app there: neutral until then
    // (the resolved tile labels itself "Lumine App")
    return {
      appHost: appDomainLink.host,
      contentType: 'build',
      icon: 'globe',
      kind: 'build',
      label: 'Website',
      normalizedSrc: appDomainLink.origin
    };
  }
  const parsed = parseInternalEmbedSrc(src);
  if (!parsed) return null;

  const { normalizedSrc, parts, searchParams } = parsed;
  const book = parseBookLink(normalizedSrc);
  if (book) {
    return {
      contentId: book.subjectId,
      icon: 'book-open',
      kind: 'book',
      label: 'Book',
      normalizedSrc: book.path
    };
  }
  const land = parseLandLink(normalizedSrc);
  if (land) {
    return {
      contentId: land.receiptId,
      icon: 'map-marker-alt',
      kind: 'land',
      label: 'Land',
      normalizedSrc: land.path
    };
  }
  const linkType = parts[0] || '';
  const linkSubType = parts[1] || '';

  if (linkType === 'ai-cards') {
    return {
      cardId: getPositiveNumber(searchParams.get('cardId') || parts[1]),
      icon: 'sparkles',
      kind: 'aiCard',
      label: 'AI card',
      normalizedSrc
    };
  }

  if (linkType === 'chat' && linkSubType === 'ai-cards') {
    return {
      cardId: getPositiveNumber(searchParams.get('cardId') || parts[2]),
      icon: 'sparkles',
      kind: 'aiCard',
      label: 'AI card',
      normalizedSrc
    };
  }

  if (['app', 'apps', 'build', 'builds'].includes(linkType)) {
    return {
      contentId: getPositiveNumber(parts[1] || searchParams.get('id')),
      contentType: 'build',
      icon: 'rocket',
      kind: 'build',
      label: 'Lumine App',
      normalizedSrc
    };
  }

  if (linkType === 'users') {
    return {
      contentId: getPositiveNumber(parts[1]),
      contentType: 'user',
      icon: 'user',
      kind: 'profile',
      label: 'Profile',
      normalizedSrc
    };
  }

  if (linkType === 'subjects') {
    return getMainContentPreviewInfo({
      contentType: 'subject',
      icon: 'comments',
      kind: 'subject',
      label: 'Subject',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'comments') {
    return getMainContentPreviewInfo({
      contentType: 'comment',
      icon: 'comment',
      kind: 'comment',
      label: 'Comment',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'videos') {
    return getMainContentPreviewInfo({
      contentType: 'video',
      icon: 'play',
      kind: 'video',
      label: 'Video',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'links') {
    return getMainContentPreviewInfo({
      contentType: 'url',
      icon: 'link',
      kind: 'url',
      label: 'Link',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'ai-stories') {
    return getMainContentPreviewInfo({
      contentType: 'aiStory',
      icon: 'book-open',
      kind: 'aiStory',
      label: 'AI Story',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'daily-reflections') {
    return getMainContentPreviewInfo({
      contentType: 'dailyReflection',
      icon: 'sparkles',
      kind: 'dailyReflection',
      label: 'Daily Reflection',
      normalizedSrc,
      parts
    });
  }

  if (linkType === 'missions') {
    return {
      contentId: getPositiveNumber(parts[1]),
      contentType: 'mission',
      icon: 'clipboard-check',
      kind: 'mission',
      label: 'Mission',
      normalizedSrc
    };
  }

  if (linkType === 'mission-passes') {
    return {
      contentId: getPositiveNumber(parts[1]),
      icon: 'clipboard-check',
      kind: 'mission',
      label: 'Finished mission',
      normalizedSrc
    };
  }

  if (linkType === 'shared-prompts') {
    return {
      contentId: getPositiveNumber(parts[1]),
      icon: 'book',
      kind: 'sharedPrompt',
      label: 'Shared prompt',
      normalizedSrc
    };
  }

  // `/wand/nope`, an external or protocol-relative host: not a Wand card,
  // and not any other internal embed either.
  if (linkType === 'wand') return null;

  if (linkType === 'achievement-unlocks') {
    return {
      contentId: getPositiveNumber(parts[1]),
      icon: 'trophy',
      kind: 'achievement',
      label: 'Achievement',
      normalizedSrc
    };
  }

  if (linkType === 'achievements') {
    return {
      icon: 'certificate',
      kind: 'achievement',
      label: 'Achievement',
      normalizedSrc
    };
  }

  return {
    icon: 'globe',
    kind: 'genericInternal',
    label: `${SITE_NAME} content`,
    normalizedSrc
  };
}

export function getInternalEmbedCommentLabel(
  info: InternalEmbedPreviewInfo | null
) {
  if (!info) return 'shared a link';
  // a bare domain is only a website until the API confirms an app lives there
  if (info.appHost) return 'shared a link';
  if (info.kind === 'aiCard') return 'shared an AI card';
  if (info.kind === 'aiStory') return 'shared an AI story';
  if (info.kind === 'build') return 'shared an app';
  if (info.kind === 'book') return 'shared a book';
  if (info.kind === 'land') return 'shared a land';
  if (info.kind === 'comment') return 'shared a comment';
  if (info.kind === 'dailyReflection') return 'shared a reflection';
  if (info.kind === 'mission') return 'shared a mission';
  if (info.kind === 'profile') return 'shared a profile';
  if (info.kind === 'sharedPrompt') return 'shared a prompt';
  if (info.kind === 'subject') return 'shared a subject';
  if (info.kind === 'url') return 'shared a link';
  if (info.kind === 'video') return 'shared a video';
  if (info.kind === 'achievement') return 'shared an achievement';
  if (info.kind === 'wand') return 'shared a Wand card';
  return `shared ${SITE_NAME} content`;
}

function getMainContentPreviewInfo({
  contentType,
  icon,
  kind,
  label,
  normalizedSrc,
  parts
}: {
  contentType: string;
  icon: string;
  kind: InternalEmbedPreviewKind;
  label: string;
  normalizedSrc: string;
  parts: string[];
}): InternalEmbedPreviewInfo {
  return {
    contentId: getPositiveNumber(parts[1]),
    contentType,
    icon,
    kind,
    label,
    normalizedSrc
  };
}

function parseInternalEmbedSrc(src: string) {
  const normalizedSrc = String(src || '')
    .replace(/<u>|<\/u>/g, '__')
    .trim();
  if (!normalizedSrc) return null;

  const hasProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(normalizedSrc);
  const urlSrc = normalizedSrc.startsWith('www.')
    ? `https://${normalizedSrc}`
    : normalizedSrc;

  try {
    const url = new URL(urlSrc, 'https://twinkle.local');
    // `//host/path` is protocol-relative: its host must be one of ours.
    const isRelative =
      !hasProtocol &&
      !normalizedSrc.startsWith('www.') &&
      !normalizedSrc.startsWith('//');
    if (!isRelative && !internalHosts.has(url.hostname)) {
      return null;
    }
    const pathname = url.pathname.startsWith('/')
      ? url.pathname
      : `/${url.pathname}`;
    const parts = pathname.replace(/^\/+/, '').split('/').filter(Boolean);
    if (!parts.length) return null;

    return {
      normalizedSrc: `${pathname}${url.search}${url.hash}`,
      parts,
      searchParams: url.searchParams
    };
  } catch {
    const pathname = normalizedSrc.split('?')[0].split('#')[0];
    const parts = pathname.replace(/^\/+/, '').split('/').filter(Boolean);
    if (!parts.length) return null;

    return {
      normalizedSrc: pathname.startsWith('/')
        ? normalizedSrc
        : `/${normalizedSrc}`,
      parts,
      searchParams: new URLSearchParams(
        normalizedSrc.includes('?')
          ? normalizedSrc.split('?')[1].split('#')[0]
          : ''
      )
    };
  }
}

function getPositiveNumber(value: string | number | null | undefined) {
  const number = Math.floor(Number(value || 0));
  return number > 0 ? number : undefined;
}

function getAICardSearchParam(searchParams: URLSearchParams, key: string) {
  return searchParams.get(`search[${key}]`) || searchParams.get(key);
}
