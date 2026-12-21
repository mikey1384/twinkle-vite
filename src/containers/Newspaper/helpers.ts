import { ALLOWED_TWINKLE_HOSTS } from '../../helpers/newspaperLinks';

export type NewspaperAttachmentKind = 'photo' | 'build' | 'ai_card' | 'arena_boss';

const VALID_ATTACHMENT_KINDS = new Set<string>([
  'photo',
  'build',
  'ai_card',
  'arena_boss'
]);

export const CATEGORY_LABELS: Record<string, string> = {
  announcement: 'Announcement',
  subject: 'Community Post',
  daily_reflection: 'Daily Reflection',
  build_release: 'Lumine Release',
  build_collaboration: 'Collaboration',
  shared_prompt: 'Shared Prompt',
  public_chat: 'Public Chat',
  ai_card_sale: 'AI Card Market',
  daily_reward: 'Daily Milestone',
  wordle: 'Wordle',
  grammarbles: 'Grammarbles',
  roundup: 'Roundup'
};

export const PAGE_LABELS: Record<string, string> = {
  front: 'Front Page',
  community: 'Community',
  notices: 'Notices',
  scores: 'Scores',
  marketplace: 'Marketplace'
};

export interface NormalizedNewspaperStory {
  key: string;
  pageKey: string;
  category: string;
  headline: string;
  summary: string;
  sourceQuote: string;
  url: string;
  occurredAt: number;
  authorUserId: number | null;
  authorUsername: string;
  isRoundup: boolean;
  attachment: {
    isImage: boolean;
    url: string;
    thumbUrl: string | null;
    kind: NewspaperAttachmentKind;
    fileName: string;
  } | null;
  comments: Array<{
    id: number;
    userId: number | null;
    username: string;
    content: string;
  }>;
}

export interface NormalizedNewspaperPage {
  key: string;
  label: string;
  lead: NormalizedNewspaperStory | null;
  announcements: NormalizedNewspaperStory[];
  stories: NormalizedNewspaperStory[];
}

export interface NormalizedNewspaperEdition {
  id: number;
  dayIndex: number;
  dateKey: string;
  revisionNumber: number;
  revisionCount: number;
  generatedAt: number;
  coverageStartedAt: number;
  coverageEndedAt: number;
  sourceEventCount: number;
  commentCount: number;
  likeCount: number;
  viewerLiked: boolean;
  masthead: {
    brandTitle: string;
    motto: string;
    headline: string;
    deck: string;
    editorsNote: string;
  };
  pages: NormalizedNewspaperPage[];
  allStories: NormalizedNewspaperStory[];
}

function toText(value: unknown, max = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function toSafeImageUrl(value: unknown): string | null {
  const raw = toText(value, 1000);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function normalizeStory(raw: any, pageKey: string): NormalizedNewspaperStory | null {
  if (!raw || typeof raw !== 'object') return null;
  const headline = toText(raw.headline, 240);
  if (!headline) return null;

  const rawAttachment =
    raw.attachment && typeof raw.attachment === 'object' ? raw.attachment : null;
  let attachment: NormalizedNewspaperStory['attachment'] = null;
  if (rawAttachment) {
    const isImage = Boolean(rawAttachment.isImage);
    const safeUrl = isImage
      ? toSafeImageUrl(rawAttachment.url) || toSafeImageUrl(rawAttachment.thumbUrl)
      : toSafeImageUrl(rawAttachment.url);
    const safeThumb = isImage ? toSafeImageUrl(rawAttachment.thumbUrl) : null;
    if (safeUrl || safeThumb) {
      const rawKind = toText(rawAttachment.kind, 32);
      attachment = {
        isImage,
        url: safeUrl || safeThumb || '',
        thumbUrl: safeThumb,
        kind: VALID_ATTACHMENT_KINDS.has(rawKind)
          ? (rawKind as NewspaperAttachmentKind)
          : 'photo',
        fileName: toText(rawAttachment.fileName || rawAttachment.label, 120)
      };
    }
  }

  const rawOccurredAt = Number(raw.occurredAt || 0);
  const occurredAt =
    Number.isFinite(rawOccurredAt) && rawOccurredAt > 0
      ? rawOccurredAt > 1e12
        ? Math.floor(rawOccurredAt / 1000)
        : Math.floor(rawOccurredAt)
      : 0;

  const authorUserId =
    Number.isSafeInteger(Number(raw.author?.userId)) &&
    Number(raw.author?.userId) > 0
      ? Number(raw.author.userId)
      : null;

  const comments = Array.isArray(raw.comments)
    ? raw.comments
        .filter((c: any) => c && typeof c.content === 'string' && c.content.trim())
        .map((c: any, idx: number) => ({
          id: Number(c.id || idx + 1),
          userId:
            Number.isSafeInteger(Number(c.userId)) && Number(c.userId) > 0
              ? Number(c.userId)
              : null,
          username: toText(c.username, 60) || 'Member',
          content: toText(c.content, 500)
        }))
    : [];

  return {
    key: toText(raw.eventKey, 200) || `${pageKey}:${headline}`,
    pageKey,
    category: toText(raw.category, 60) || 'subject',
    headline,
    summary: toText(raw.summary, 2000),
    sourceQuote: toText(raw.sourceQuote, 600),
    url: toText(raw.url, 500),
    occurredAt,
    authorUserId,
    authorUsername: toText(raw.author?.username, 80),
    isRoundup:
      raw.category === 'roundup' ||
      Boolean(raw.isRoundup) ||
      (Array.isArray(raw.coveredEventKeys) && raw.coveredEventKeys.length > 1),
    attachment,
    comments
  };
}

export function normalizeNewspaperEdition(
  editionWrapper: any
): NormalizedNewspaperEdition | null {
  if (!editionWrapper || typeof editionWrapper !== 'object') return null;
  const doc =
    editionWrapper.edition && typeof editionWrapper.edition === 'object'
      ? editionWrapper.edition
      : editionWrapper;
  if (!doc || typeof doc !== 'object') return null;

  const pages: NormalizedNewspaperPage[] = [];
  const rawPages: any[] = Array.isArray(doc.pages) ? doc.pages : [];

  if (rawPages.length > 0) {
    for (const rawPage of rawPages) {
      const key = toText(rawPage?.key, 40) || 'front';
      const label =
        toText(rawPage?.label || rawPage?.title, 60) ||
        PAGE_LABELS[key] ||
        key.charAt(0).toUpperCase() + key.slice(1);
      const lead = normalizeStory(rawPage?.lead, key);
      const announcements = (
        Array.isArray(rawPage?.announcements) ? rawPage.announcements : []
      )
        .map((s: any) => normalizeStory(s, key))
        .filter((s: any): s is NormalizedNewspaperStory => Boolean(s));
      const stories = (Array.isArray(rawPage?.stories) ? rawPage.stories : [])
        .map((s: any) => normalizeStory(s, key))
        .filter((s: any): s is NormalizedNewspaperStory => Boolean(s));
      if (!lead && !announcements.length && !stories.length) continue;
      pages.push({ key, label, lead, announcements, stories });
    }
  } else {
    // v1 legacy fallback: Front Page + Community Briefs
    const lead = normalizeStory(doc.lead, 'front');
    const announcements = (
      Array.isArray(doc.announcements) ? doc.announcements : []
    )
      .map((s: any) => normalizeStory(s, 'front'))
      .filter((s: any): s is NormalizedNewspaperStory => Boolean(s));
    const highlights = (Array.isArray(doc.highlights) ? doc.highlights : [])
      .map((s: any) => normalizeStory(s, 'front'))
      .filter((s: any): s is NormalizedNewspaperStory => Boolean(s));
    if (lead || announcements.length || highlights.length) {
      pages.push({
        key: 'front',
        label: 'Front Page',
        lead,
        announcements,
        stories: highlights
      });
    }
    const briefs = (Array.isArray(doc.briefs) ? doc.briefs : [])
      .map((s: any) => normalizeStory(s, 'notices'))
      .filter((s: any): s is NormalizedNewspaperStory => Boolean(s));
    if (briefs.length) {
      pages.push({
        key: 'notices',
        label: 'Community Briefs',
        lead: null,
        announcements: [],
        stories: briefs
      });
    }
  }

  const allStories = pages.flatMap((page) => [
    ...(page.lead ? [page.lead] : []),
    ...page.announcements,
    ...page.stories
  ]);

  return {
    id: Number(editionWrapper.id || 0),
    dayIndex: Number(editionWrapper.dayIndex ?? 0),
    dateKey: toText(doc.dateKey, 20),
    revisionNumber: Number(editionWrapper.revisionNumber || 1),
    revisionCount: Number(editionWrapper.revisionCount || 1),
    generatedAt: Number(editionWrapper.generatedAt || 0),
    coverageStartedAt: Number(editionWrapper.coverageStartedAt || 0),
    coverageEndedAt: Number(editionWrapper.coverageEndedAt || 0),
    sourceEventCount: Number(editionWrapper.sourceEventCount || 0),
    commentCount: Number(editionWrapper.commentCount || 0),
    likeCount: Number(editionWrapper.likeCount || 0),
    viewerLiked: Boolean(editionWrapper.viewerLiked),
    masthead: {
      brandTitle: (() => {
        const rawBrand = toText(doc.masthead?.brandTitle, 80);
        return !rawBrand ||
          /^the\s+twinkle\s+daily$/i.test(rawBrand) ||
          /^twinkle\s+daily$/i.test(rawBrand)
          ? 'Twinkle Newspaper'
          : rawBrand;
      })(),
      motto:
        toText(doc.masthead?.motto, 180) ||
        'Stories, creations, and conversations from across Twinkle',
      headline:
        toText(doc.masthead?.headline, 240) ||
        pages[0]?.lead?.headline ||
        'Twinkle Newspaper',
      deck: toText(doc.masthead?.deck, 500),
      editorsNote: toText(doc.masthead?.editorsNote || doc.editorsNote, 500)
    },
    pages,
    allStories
  };
}

export function formatUtcDateKey(dateKey: string): string {
  if (!dateKey) return '';
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(d);
}

export function formatShortUtcDateKey(dateKey: string): string {
  if (!dateKey) return '';
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(d);
}

export function formatCoverageWindow(startedAt: number, endedAt: number): string {
  if (!startedAt || !endedAt) return '';
  const fmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC'
  });
  return `${fmt.format(new Date(startedAt * 1000))} – ${fmt.format(
    new Date(endedAt * 1000)
  )} UTC`;
}

export function formatPrintTimestamp(unixSec: number): string {
  if (!unixSec) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(new Date(unixSec * 1000));
}

export interface ViewerMentionSummary {
  storyCount: number;
  commentCount: number;
  pageLabels: string[];
  firstMatch: {
    pageKey: string;
    kind: 'story' | 'comment';
    storyKey: string;
  } | null;
}

export function isStoryByViewer(
  story: NormalizedNewspaperStory,
  viewer: { userId?: number | null; username?: string | null }
): boolean {
  const uid = Number(viewer.userId || 0);
  if (uid > 0 && story.authorUserId && story.authorUserId === uid) return true;
  const uname = String(viewer.username || '').trim().toLowerCase();
  if (uname && story.authorUsername.toLowerCase() === uname) return true;
  return false;
}

export function isCommentByViewer(
  comment: { userId: number | null; username: string },
  viewer: { userId?: number | null; username?: string | null }
): boolean {
  const uid = Number(viewer.userId || 0);
  if (uid > 0 && comment.userId && comment.userId === uid) return true;
  const uname = String(viewer.username || '').trim().toLowerCase();
  if (uname && comment.username.toLowerCase() === uname) return true;
  return false;
}

export function findViewerMentions(
  edition: NormalizedNewspaperEdition | null,
  viewer: { userId?: number | null; username?: string | null }
): ViewerMentionSummary {
  if (!edition || (!viewer.userId && !viewer.username)) {
    return { storyCount: 0, commentCount: 0, pageLabels: [], firstMatch: null };
  }
  let storyCount = 0;
  let commentCount = 0;
  const pageLabels = new Set<string>();
  let firstMatch: ViewerMentionSummary['firstMatch'] = null;

  for (const page of edition.pages) {
    const stories = [
      ...(page.lead ? [page.lead] : []),
      ...page.announcements,
      ...page.stories
    ];
    for (const story of stories) {
      if (isStoryByViewer(story, viewer)) {
        storyCount += 1;
        pageLabels.add(page.label);
        if (!firstMatch) {
          firstMatch = { pageKey: page.key, kind: 'story', storyKey: story.key };
        }
      }
      for (const comment of story.comments) {
        if (isCommentByViewer(comment, viewer)) {
          commentCount += 1;
          pageLabels.add(page.label);
          if (!firstMatch) {
            firstMatch = {
              pageKey: page.key,
              kind: 'comment',
              storyKey: story.key
            };
          }
        }
      }
    }
  }

  return {
    storyCount,
    commentCount,
    pageLabels: [...pageLabels],
    firstMatch
  };
}

export function buildEditionShareText(edition: NormalizedNewspaperEdition): string {
  const names: string[] = [];
  const seen = new Set<string>();
  for (const story of edition.allStories) {
    const name = story.authorUsername.trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    names.push(`@${name}`);
    if (names.length >= 6) break;
  }
  const lines = [`Today’s Twinkle Newspaper: "${edition.masthead.headline}"`];
  if (names.length > 0) {
    lines.push(`Featuring ${names.join(' ')}`);
  }
  lines.push(`![](https://www.twin-kle.com/newspaper/${edition.dayIndex})`);
  return lines.join('\n');
}

export type ParsedStoryTarget =
  | {
      mode: 'drawer';
      contentType: 'subject' | 'dailyReflection' | 'video' | 'url';
      contentId: number;
      path: string;
    }
  | {
      mode: 'route';
      path: string;
    }
  | null;

export function parseStoryTarget(rawUrl: string): ParsedStoryTarget {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;
  let path = trimmed;
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (!ALLOWED_TWINKLE_HOSTS.has(parsed.hostname.toLowerCase())) {
        return null;
      }
      path = `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
      return null;
    }
  }
  if (!path.startsWith('/') || path.startsWith('//')) return null;

  const cleanPathname = path.split(/[?#]/, 1)[0].replace(/\/+$/, '');
  // The original paper also uses "/" when no individual source is available.
  if (!cleanPathname) return null;
  const subjectMatch = /^\/subjects\/(\d+)$/.exec(cleanPathname);
  if (subjectMatch) {
    return {
      mode: 'drawer',
      contentType: 'subject',
      contentId: Number(subjectMatch[1]),
      path
    };
  }
  const reflectionMatch = /^\/daily-reflections\/(\d+)$/.exec(cleanPathname);
  if (reflectionMatch) {
    return {
      mode: 'drawer',
      contentType: 'dailyReflection',
      contentId: Number(reflectionMatch[1]),
      path
    };
  }
  const videoMatch = /^\/videos\/(\d+)$/.exec(cleanPathname);
  if (videoMatch) {
    return {
      mode: 'drawer',
      contentType: 'video',
      contentId: Number(videoMatch[1]),
      path
    };
  }
  const linkMatch = /^\/links\/(\d+)$/.exec(cleanPathname);
  if (linkMatch) {
    return {
      mode: 'drawer',
      contentType: 'url',
      contentId: Number(linkMatch[1]),
      path
    };
  }
  return { mode: 'route', path };
}

export function normalizeTelemetryPageKey(
  pageKey: string
): 'front' | 'community' | 'notices' | 'scores' | 'marketplace' | 'other' {
  if (
    pageKey === 'front' ||
    pageKey === 'community' ||
    pageKey === 'notices' ||
    pageKey === 'scores' ||
    pageKey === 'marketplace'
  ) {
    return pageKey;
  }
  return 'other';
}

export function normalizeTelemetryStoryCategory(category: string) {
  const allowed = new Set([
    'announcement',
    'subject',
    'daily_reflection',
    'build_release',
    'build_collaboration',
    'shared_prompt',
    'public_chat',
    'ai_card_sale',
    'daily_reward',
    'wordle',
    'grammarbles',
    'roundup'
  ]);
  return (allowed.has(category) ? category : 'other') as
    | 'announcement'
    | 'subject'
    | 'daily_reflection'
    | 'build_release'
    | 'build_collaboration'
    | 'shared_prompt'
    | 'public_chat'
    | 'ai_card_sale'
    | 'daily_reward'
    | 'wordle'
    | 'grammarbles'
    | 'roundup'
    | 'other';
}
