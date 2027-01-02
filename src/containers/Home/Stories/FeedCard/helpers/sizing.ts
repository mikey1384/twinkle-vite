import { isNewspaperPath } from '~/helpers/newspaperLinks';
import { isMagazineIssuePath } from '~/containers/Magazine/issue';
import { normalizeRootType } from './navigation';
import { embedStandalonePreviewLinks } from '~/helpers/openWandLinks';
import { getSubjectDisplayDescription } from '~/helpers/bookEmbedHelpers';
import { resolveWideSubjectMedia } from '~/components/Subjects/wideSubjectMedia';
import { isRenderableHomeFeedTargetComment } from './targetComment';
import { isRenderableArenaChallenge } from '~/helpers/arenaChallengeCopy';
import {
  getAICardCollectionEmbedPreviewTitle,
  getInternalEmbedPreviewInfo,
  isAICardEmbedSrc
} from '~/helpers/aiCardEmbedHelpers';
import {
  getFileInfoFromUrl,
  hasStructuredPreviewMarkdown
} from '~/helpers/stringHelpers';
import { isYouTubeVideoUrl } from '~/helpers/youtubeUrlHelpers';
import {
  isLumineAppHostLink,
  parseAppDomainEmbedLink
} from '~/helpers/lumineAppEmbedLinks';
import { CIEL_TWINKLE_ID, ZERO_TWINKLE_ID } from '~/constants/defaultValues';
import { HOME_FEED_MARKDOWN_LINE_HEIGHT_REM } from './typography';

export type FeedCardPreviewKind =
  | 'ai-story'
  | 'picture'
  | 'bounty'
  | 'build'
  | 'daily-goals'
  | 'domain-launch'
  | 'fallback'
  | 'pass'
  | 'reflection'
  | 'shared-topic'
  | 'subject'
  | 'text'
  | 'url'
  | 'video';

export type FeedCardSize =
  | 'attachment-only'
  | 'arena-challenge'
  | 'arena-daily'
  | 'ai-story-listening'
  | 'ai-story-reading'
  | 'bounty'
  | 'build'
  | 'compact'
  | 'compact-desktop'
  | 'domain-launch'
  | 'fallback'
  | 'media'
  | 'media-attachment'
  | 'media-attachment-with-text'
  | 'mission-poster'
  | 'pass'
  | 'picture-post'
  | 'profile'
  | 'reflection'
  | 'reflection-tall'
  | 'reflection-picture'
  | 'reflection-tight'
  | 'rich-image-compact'
  | 'rich-embed'
  | 'rich-embed-compact'
  | 'secret'
  | 'standard'
  | 'subject-media'
  | 'subject-minimal'
  | 'subject-comment-embed'
  | 'subject-rich-embed'
  | 'subject-root'
  | 'subject-root-text'
  | 'subject-secret-compact'
  | 'subject-secret-fit'
  | 'subject-secret-preview'
  | 'subject-secret-media'
  | 'subject-tall'
  | 'tall'
  | 'url';

export type FeedCardTargetSize =
  | 'ai-card'
  | 'arena-challenge'
  | 'build-comment'
  | 'compact'
  | 'fallback'
  | 'media-comment'
  | 'mission-poster'
  | 'picture'
  | 'rich-media-comment'
  | 'shared-prompt'
  | 'standard'
  | 'subject-book'
  | 'subject-embed';
export type FeedCardLayoutAxis = 'desktop' | 'mobile';

export type FeedCardFrameSize =
  | 'comment-with-target-card'
  | 'compact-card'
  | 'fallback-card'
  | 'media-card'
  | 'profile-card'
  | 'reflection-card'
  | 'rich-embed-card'
  | 'standard-card'
  | 'tall-card';

export interface MarkdownImageEmbed {
  alt: string;
  src: string;
  type: 'image' | 'internal' | 'unknown' | 'youtube';
}

export interface MarkdownEmbedFileInfo {
  extension: string;
  fileName: string;
  fileType: string;
}

export interface FeedCardPanelSizing {
  className: string;
  kind: FeedCardPreviewKind;
  mobileTextMaxLines: number;
  reflectionAnswerMaxLines: number;
  size: FeedCardSize;
  subjectDescriptionMaxLines: number;
  textMaxLines: number;
}

export interface FeedCardSubjectPreviewLineLimits {
  descriptionMaxLines: number;
  secretMaxLines: number;
}

export interface FeedCardTargetSizing {
  className: string;
  size: FeedCardTargetSize;
}

export interface FeedCardFrameSizing {
  bodyHeight: string;
  className: string;
  commentEmbedPanelHeight: string;
  commentPreviewHeight: string;
  desktopHeight: string;
  hasCommentPreview: boolean;
  hasTarget: boolean;
  headingHeight: string;
  mobileBodyHeight: string;
  mobileCommentEmbedPanelHeight: string;
  mobileCommentPreviewHeight: string;
  mobileHeight: string;
  mobileHeadingHeight: string;
  mobileSubjectSecretPanelHeight: string;
  placeholderHeight: string;
  size: FeedCardFrameSize;
  subjectSecretPanelHeight: string;
  // A short comment above a target preview: the comment panel hugs its text
  // ('100%' when the panel keeps its bucket height)
  textFitPanelHeight: string;
  mobileTextFitPanelHeight: string;
}

export interface FeedCardSizing {
  card: FeedCardFrameSizing;
  flags: {
    hasAttachment: boolean;
    hasCommentPreview: boolean;
    hasRichTextEmbed: boolean;
    secretHidden: boolean;
  };
  main: FeedCardPanelSizing;
  target: FeedCardTargetSizing | null;
}

interface FeedCardSizingParams {
  content: any;
  rootObj?: any;
  targetObj?: any;
  userId?: number | string;
  // Showcase mode (e.g. profile Notable Activities) renders only the Body —
  // no uploader heading, no actions footer, no comment preview — so the frame
  // height must exclude those reserved regions.
  showcase?: boolean;
}

const KNOWN_CONTENT_TYPES = new Set([
  'aiStory',
  'picture',
  'bounty',
  'build',
  'comment',
  'dailyReflection',
  'pass',
  'sharedTopic',
  'subject',
  'url',
  'video',
  'xpChange',
  'meetupQuestStep',
  'arenaChallenge',
  'domainLaunch'
]);
const PANEL_HEIGHT_REM: Record<
  FeedCardSize,
  { desktop: number; mobile: number }
> = {
  'attachment-only': { desktop: 12, mobile: 11 },
  'arena-challenge': { desktop: 32, mobile: 34 },
  // a daily clear: the question's title (up to two lines) and opening line;
  // phones draw at an 8px root against the 10px floor, hence the smaller value
  'arena-daily': { desktop: 32, mobile: 27.5 },
  'ai-story-listening': { desktop: 18, mobile: 17 },
  'ai-story-reading': { desktop: 20, mobile: 19 },
  bounty: { desktop: 16, mobile: 18 },
  build: { desktop: 18, mobile: 14 },
  compact: { desktop: 11, mobile: 10 },
  'compact-desktop': { desktop: 11, mobile: 19 },
  'domain-launch': { desktop: 27.5, mobile: 38 },
  fallback: { desktop: 20, mobile: 19 },
  media: { desktop: 22, mobile: 20 },
  'media-attachment': { desktop: 40, mobile: 25 },
  'media-attachment-with-text': { desktop: 45, mobile: 31 },
  // a finished mission: its picture, name, one line and rewards
  'mission-poster': { desktop: 36, mobile: 29 },
  pass: { desktop: 18.5, mobile: 17.5 },
  // Picture posts (Wave 2, 12-09): caption above a flush 14px media frame
  // that fills the rest of the slot (GalleryPicture compact)
  'picture-post': { desktop: 46, mobile: 42 },
  profile: { desktop: 24, mobile: 23 },
  reflection: { desktop: 27, mobile: 27 },
  'reflection-tall': { desktop: 34, mobile: 32 },
  // Picture Day: a square picture beside (desktop) or above (phone) the words
  'reflection-picture': { desktop: 30, mobile: 42 },
  'reflection-tight': { desktop: 22, mobile: 21 },
  'rich-image-compact': { desktop: 20, mobile: 15.5 },
  'rich-embed': { desktop: 27, mobile: 25 },
  'rich-embed-compact': { desktop: 21, mobile: 20 },
  secret: { desktop: 12, mobile: 11 },
  standard: { desktop: 20, mobile: 19 },
  // Phone: the hero attachment stacks as a full-width media row under a
  // content-sized copy row (mobilePreviewStyles), so the mobile buckets of
  // the media-bearing subject sizes leave that row at least ~10rem.
  'subject-media': { desktop: 21, mobile: 27 },
  'subject-minimal': { desktop: 12, mobile: 11 },
  'subject-comment-embed': { desktop: 29, mobile: 28 },
  'subject-rich-embed': { desktop: 34, mobile: 36 },
  'subject-root': { desktop: 15.5, mobile: 15.5 },
  'subject-root-text': { desktop: 29, mobile: 27 },
  'subject-secret-compact': { desktop: 19, mobile: 20 },
  // Content-sized at runtime via estimateSubjectSecretBodyHeight; this entry is
  // only a type-required fallback and is not used for the rendered height.
  'subject-secret-fit': { desktop: 16, mobile: 16 },
  'subject-secret-preview': { desktop: 22.5, mobile: 22 },
  'subject-secret-media': { desktop: 25, mobile: 28 },
  'subject-tall': { desktop: 32, mobile: 30 },
  tall: { desktop: 30, mobile: 28 },
  url: { desktop: 25, mobile: 23 }
};

const TARGET_HEIGHT_REM: Record<
  FeedCardTargetSize,
  { desktop: number; mobile: number }
> = {
  // Compact AICardPreview minima; actual content can grow for wrapped names.
  'ai-card': { desktop: 14, mobile: 12 },
  // A comment's Arena challenge root: the compact ArenaChallengePanel (boss
  // battle or daily clear, one shared height since the kind is unknown until
  // the root hydrates). Must match the --size-arena-challenge heights in
  // Body/styles (panelPreviewStyles + mobilePreviewStyles).
  'arena-challenge': { desktop: 16, mobile: 14.5 },
  'build-comment': { desktop: 15.5, mobile: 12 },
  compact: { desktop: 8.5, mobile: 8.5 },
  fallback: { desktop: 13, mobile: 12 },
  // Quoted comment with image/video/file/wand thumbnail: hugs its compact
  // thumbnail row + up to 3 lines of text instead of reserving tall card slack.
  'media-comment': { desktop: 11.2, mobile: 9.8 },
  // A finished mission's poster. Must match the --size-mission-poster target
  // heights in Body/styles (panelPreviewStyles + mobilePreviewStyles).
  'mission-poster': { desktop: 26, mobile: 22 },
  // Estimate the bounded photo plus caption and frame until the card is measured.
  picture: { desktop: 36, mobile: 30 },
  // Quoted comment carrying a tall internal card embed (AI card, subject, book).
  'rich-media-comment': { desktop: 20, mobile: 18 },
  // The prompt target stacks a chip, a title and the instructions well, so it
  // needs more room than a plain standard target to show two lines of prompt.
  'shared-prompt': { desktop: 16, mobile: 15 },
  standard: { desktop: 13, mobile: 12 },
  // Subject target whose description carries a Book Maker card. The card's
  // height follows the column width (see BOOK_EMBED_PREVIEW_HEIGHT_REM), so
  // the target hugs it like the AI card target; this is its smallest height.
  'subject-book': { desktop: 21.5, mobile: 19.5 },
  // Subject target whose description embed got promoted into the embed slot
  // (profile card, image, YouTube). Like the comment embed allowance, the
  // embed's exact height is unknown at sizing time (profile data is
  // lazy-loaded), so this is sized for the common max; taller embeds clip
  // inside the overflow-hidden target panel.
  'subject-embed': { desktop: 23, mobile: 20 }
};

const COMMENT_PREVIEW_HEIGHT_REM = {
  desktop: 7.4,
  mobile: 7.05
};

const CARD_FRAME_REM = {
  desktop: {
    actions: 2.95,
    commentPreviewGap: 0.85,
    gapAfterBody: 0.75,
    gapAfterHeading: 0.75,
    heading: 5.6,
    padding: 1.85,
    targetGap: 0.85
  },
  mobile: {
    actions: 3.1,
    commentPreviewGap: 1,
    gapAfterBody: 0.75,
    gapAfterHeading: 0.75,
    heading: 6.2,
    padding: 0.95,
    targetGap: 0.85
  }
};
const CARD_BORDER_PX = 2;
const REFLECTION_PREVIEW_LAYOUT_REM = {
  answerLineHeight: HOME_FEED_MARKDOWN_LINE_HEIGHT_REM,
  footerMinHeight: 2.35,
  minAnswerLines: 2,
  mobileMasterpieceFooterMinHeight: 4.7,
  paddingY: 2,
  // ReflectionLead: the cover and its label, with the topic beside it
  leadBareHeight: 3,
  leadCoverHeight: 5.8,
  leadLabelHeight: 1.8,
  questionCharsPerLine: {
    desktop: 52,
    mobile: 25
  },
  questionLineHeight: 1.9 * 1.28,
  questionMaxLines: 2,
  rowGap: 0.75
};
const SUBJECT_PREVIEW_LAYOUT_REM = {
  // .home-feed-card__subject-secret-answer--attachment-only min-height (14.8rem;
  // the media-column variant is 12.6rem, so this can over-count by 2.2rem there,
  // which errs toward reserving space rather than clipping).
  attachmentOnlySecretMinHeight: 14.8,
  // .home-feed-card__subject-secret-attachment thumbnail height in the
  // --has-attachment grid (side thumbnail next to the secret text).
  attachmentThumbHeight: 5.4,
  descriptionLineHeight: HOME_FEED_MARKDOWN_LINE_HEIGHT_REM,
  gap: 0.85,
  // Rendered locked banner: the SecretComment pill's 4.2rem min-height plus
  // the secret box's 0.85rem vertical padding × 2 and 1px borders (the
  // --locked override keeps the base padding/border box, so the box's natural
  // height exceeds its 4.9rem min-height). Budgeting it at secretMinHeight
  // (5.4) instead silently eats the whole secret-fit buffer.
  lockedSecretBannerHeight: 6.1,
  minDescriptionLines: 2,
  previewPaddingY: 1.6,
  secretLineHeight: 1.8 * 1.3,
  secretMaxLines: 3,
  secretMinHeight: 5.4,
  secretPaddingY: 1.7,
  titleCharsPerLine: {
    desktop: 44,
    mobile: 38
  },
  titleLineHeight: {
    desktop: 2 * 1.28,
    mobile: 1.5 * 1.28
  },
  titleMaxLines: 2,
  titlePaddingBottom: {
    desktop: 2 * 0.08,
    mobile: 1.5 * 0.08
  }
};
const SUBJECT_ROOT_PREVIEW_LAYOUT_REM = {
  ...SUBJECT_PREVIEW_LAYOUT_REM,
  gap: 0.72,
  previewPaddingY: 0.8,
  titleCharsPerLine: {
    desktop: 52,
    mobile: 34
  },
  titleLineHeight: {
    desktop: 2.064 * 1.12,
    mobile: 2.064 * 1.12
  },
  titlePaddingBottom: {
    desktop: 0,
    mobile: 0
  }
};
const PLAIN_TEXT_PREVIEW_LAYOUT = {
  charsPerLine: {
    desktop: 54,
    mobile: 34
  },
  compactDesktopCharsPerLine: 62,
  compactMaxLines: {
    desktop: 2,
    mobile: 3
  },
  desktopLineHeightBonus: 2,
  mobileLineHeightBonus: 3,
  tallRawLength: 520
};

// A short plain comment above a target (a subject, a build, an Arena
// challenge…) sizes its panel to its own lines, so the target sits right
// under the words instead of below a fixed compact box. The widths are
// deliberately narrower than the real column (wide Korean/CJK characters and
// emoji count double), so the estimate can only over-count lines; RichText
// clamps the preview at the compact bucket's max lines either way.
const TARGET_TEXT_FIT_LAYOUT = {
  charsPerLine: { desktop: 44, mobile: 22 },
  // .home-feed-card__text-preview padding (1rem top and bottom) + rounding
  paddingY: 2.3
};

export function getFeedCardSizing({
  content,
  rootObj,
  targetObj,
  userId,
  showcase = false
}: FeedCardSizingParams): FeedCardSizing {
  const normalizedRootType = normalizeRootType(content?.rootType);
  const resolvedRootObj = hasResolvedRootObj(rootObj)
    ? rootObj
    : content?.rootObj || {};
  const resolvedTargetObj = hasResolvedTargetObj(targetObj)
    ? targetObj
    : content?.targetObj || {};
  const secretHidden = getSecretHidden({
    content,
    rootObj: resolvedRootObj,
    targetObj: resolvedTargetObj,
    userId
  });
  const kind = getPreviewKind(content);
  const flags = {
    hasAttachment: hasAttachment(content),
    hasCommentPreview: showcase ? false : hasCommentPreview(content),
    hasRichTextEmbed: hasRichTextEmbed(content),
    secretHidden
  };
  const size = getMainPanelSize({
    content,
    flags,
    kind,
    rootObj: resolvedRootObj,
    showcase
  });
  const target = getTargetPanelSizing({
    content,
    flags,
    normalizedRootType,
    rootObj: resolvedRootObj,
    targetObj: resolvedTargetObj
  });
  const textFit =
    !showcase && target && size === 'compact' && isTargetTextFitComment(content, flags)
      ? {
          desktop: getTargetTextFitPanelHeight(content, 'desktop'),
          mobile: getTargetTextFitPanelHeight(content, 'mobile')
        }
      : null;
  const main = {
    className: [
      getFeedCardPanelClassName({ flags, kind, size }),
      textFit ? 'home-feed-card__panel-preview--text-fit' : ''
    ]
      .filter(Boolean)
      .join(' '),
    kind,
    mobileTextMaxLines: getTextMaxLines(size, 'mobile'),
    reflectionAnswerMaxLines: getReflectionAnswerMaxLines(size),
    size,
    subjectDescriptionMaxLines: getSubjectDescriptionMaxLines(size),
    textMaxLines: getTextMaxLines(size, 'desktop')
  };
  return {
    card: getFeedCardFrameSizing({
      content,
      hasCommentPreview: flags.hasCommentPreview,
      mainSize: size,
      secretHidden: flags.secretHidden,
      showcase,
      target,
      textFit
    }),
    flags,
    main,
    target
  };
}

function isTargetTextFitComment(
  content: any,
  flags: FeedCardSizing['flags']
) {
  if (content?.contentType !== 'comment') return false;
  if (flags.secretHidden || flags.hasAttachment || flags.hasRichTextEmbed) {
    return false;
  }
  // Zero/Ciel placeholders render the AI Energy sponsor notice, not text
  const uploaderId = Number(content?.uploader?.id || content?.userId || 0);
  if (
    uploaderId === Number(ZERO_TWINKLE_ID) ||
    uploaderId === Number(CIEL_TWINKLE_ID)
  ) {
    return false;
  }
  const text = getPlainTextValue(content);
  return (
    Boolean(text) &&
    !/https?:\/\/|www\./i.test(text) &&
    !hasStructuredPreviewMarkdown(text)
  );
}

function getTargetTextFitPanelHeight(content: any, axis: FeedCardLayoutAxis) {
  const charsPerLine = TARGET_TEXT_FIT_LAYOUT.charsPerLine[axis];
  const lines = getPlainTextValue(content)
    .split(/\r?\n/)
    .map((line: string) => line.replace(/\s+/g, ' ').trim())
    .reduce((count: number, line: string) => {
      let width = 0;
      for (const char of line) {
        width += (char.codePointAt(0) || 0) >= 0x2e80 ? 2 : 1;
      }
      return count + Math.max(1, Math.ceil(width / charsPerLine));
    }, 0);
  const shownLines = Math.min(
    Math.max(1, lines),
    PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines[axis]
  );
  return Math.min(
    PANEL_HEIGHT_REM.compact[axis],
    shownLines * HOME_FEED_MARKDOWN_LINE_HEIGHT_REM[axis] +
      TARGET_TEXT_FIT_LAYOUT.paddingY
  );
}

export function getDailyReflectionAnswerPreviewMaxLines({
  axis = 'desktop',
  content,
  maxLines,
  size
}: {
  axis?: FeedCardLayoutAxis;
  content: any;
  maxLines: number;
  size: FeedCardSize;
}) {
  const maxLineCount = Math.max(1, Math.floor(Number(maxLines) || 0));
  return Math.min(
    maxLineCount,
    getDailyReflectionAnswerLineBudget({ axis, content, size })
  );
}

export function getSharedTopicPreviewMaxLines(main: FeedCardPanelSizing) {
  return Math.min(main.textMaxLines, 4);
}

export function getSubjectPreviewLineLimits({
  axis = 'desktop',
  content,
  hasDescriptionText,
  hasSecretAnswer,
  hasSecretAnswerText,
  hasSecretAttachment,
  hasTitle,
  size
}: {
  axis?: FeedCardLayoutAxis;
  content: any;
  hasDescriptionText: boolean;
  hasSecretAnswer: boolean;
  hasSecretAnswerText: boolean;
  hasSecretAttachment: boolean;
  hasTitle: boolean;
  size: FeedCardSize;
}): FeedCardSubjectPreviewLineLimits {
  const secretMaxLines = getSubjectSecretAnswerMaxLines({
    axis,
    content,
    hasSecretAnswerText
  });

  if (!hasDescriptionText) {
    return {
      descriptionMaxLines: 0,
      secretMaxLines
    };
  }

  return {
    descriptionMaxLines: getSubjectDescriptionLineBudget({
      axis,
      content,
      hasDescriptionText,
      hasSecretAnswer,
      hasSecretAnswerText,
      hasSecretAttachment,
      hasTitle,
      secretMaxLines,
      size
    }),
    secretMaxLines
  };
}

export function hasDailyReflectionMetaBadges(content: any) {
  return Boolean(
    content?.grade === 'Masterpiece' ||
    content?.isRefined ||
    content?.isEdited ||
    Number(content?.xpAwarded || 0) > 0 ||
    Number(content?.streakAtTime || 0) > 0
  );
}

export function removeMarkdownImageEmbeds(text: string) {
  return embedStandalonePreviewLinks(text)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+['"][^'"]*['"])?\)/g, '')
    .trim();
}

export function getMarkdownImageEmbedPreview(
  text: string
): MarkdownImageEmbed | null {
  const embeds = getMarkdownImageEmbeds(text);
  return embeds[0] || null;
}

export function getMarkdownEmbedFileInfo(src: string): MarkdownEmbedFileInfo {
  const fileInfo = getFileInfoFromUrl(src);
  return {
    ...fileInfo,
    fileName: fileInfo.fileName || 'Image unavailable'
  };
}

export function isMarkdownImageFileEmbed(embed?: MarkdownImageEmbed | null) {
  return Boolean(
    embed?.type === 'image' &&
    getMarkdownEmbedFileInfo(embed.src).fileType === 'image'
  );
}

// Markdown image syntax can point at an image-serving endpoint whose final URL
// segment is an opaque id rather than a filename. In that case the extension
// is not evidence of the media type: let the browser attempt the image and
// only fall back to a file card after a confirmed image-load error.
export function shouldAttemptMarkdownImagePreview(
  embed?: MarkdownImageEmbed | null
) {
  if (embed?.type !== 'image') return false;
  const { extension, fileType } = getMarkdownEmbedFileInfo(embed.src);
  return fileType === 'image' || !extension;
}

export function isMarkdownFileEmbed(embed?: MarkdownImageEmbed | null) {
  return Boolean(
    embed?.type === 'image' && !shouldAttemptMarkdownImagePreview(embed)
  );
}

function getSecretHidden({
  content,
  rootObj,
  targetObj,
  userId
}: {
  content: any;
  rootObj: any;
  targetObj: any;
  userId?: number | string;
}) {
  const contentUploaderId =
    content?.uploader?.id || content?.userId || content?.uploaderId || 0;
  const contentSecretHidden =
    content?.contentType === 'subject' &&
    hasSubjectSecret(content) &&
    !content?.secretShown &&
    String(contentUploaderId) !== String(userId || '');
  const subjectUploaderId =
    targetObj?.subject?.uploader?.id || targetObj?.subject?.userId || 0;
  const targetSecretHidden =
    content?.contentType === 'comment' &&
    hasSubjectSecret(targetObj?.subject) &&
    !targetObj?.subject?.secretShown &&
    String(subjectUploaderId) !== String(userId || '');
  const rootSecretHidden =
    content?.contentType === 'comment' &&
    hasSubjectSecret(rootObj) &&
    !rootObj?.secretShown &&
    String(
      rootObj?.uploader?.id || rootObj?.userId || rootObj?.uploaderId || 0
    ) !== String(userId || '');

  return Boolean(contentSecretHidden || targetSecretHidden || rootSecretHidden);
}

function hasSubjectSecret(subject: any) {
  return Boolean(
    subject?.hasSecretAnswer ||
    subject?.hasSecretAttachment ||
    subject?.secretAnswer ||
    subject?.secretAttachment
  );
}

function shouldShowPublicSubjectPreview(content: any) {
  if (content?.contentType !== 'subject') return false;

  return Boolean(
    String(content?.title || '').trim() ||
    String(content?.description || content?.content || '').trim() ||
    content?.filePath ||
    content?.actualFilePath ||
    hasAttachedRootContent(content)
  );
}

function hasResolvedRootObj(rootObj: any) {
  return Boolean(rootObj?.id || rootObj?.notFound);
}

function hasResolvedTargetObj(targetObj: any) {
  return Boolean(
    targetObj?.comment ||
    targetObj?.subject ||
    targetObj?.user ||
    targetObj?.contentType === 'user'
  );
}

function getMainPanelSize({
  content,
  flags,
  kind,
  rootObj,
  showcase = false
}: {
  content: any;
  flags: FeedCardSizing['flags'];
  kind: FeedCardPreviewKind;
  rootObj?: any;
  showcase?: boolean;
}): FeedCardSize {
  if (flags.secretHidden && !shouldShowPublicSubjectPreview(content)) {
    return 'secret';
  }

  if (!KNOWN_CONTENT_TYPES.has(String(content?.contentType || ''))) {
    return 'fallback';
  }

  if (
    !showcase &&
    content?.contentType === 'comment' &&
    !String(content?.content || '').trim() &&
    hasAttachment(content)
  ) {
    return hasPreviewableMediaAttachment(content)
      ? 'media-attachment'
      : 'attachment-only';
  }

  if (content?.contentType === 'subject' && flags.hasRichTextEmbed) {
    if (getSubjectContentSizedEmbedKind(content)) {
      return 'subject-comment-embed';
    }
    return 'subject-rich-embed';
  }

  const compactRichTextEmbedSize = getCompactRichTextEmbedSize(content);
  if (compactRichTextEmbedSize) {
    return compactRichTextEmbedSize;
  }

  if (
    content?.subject &&
    flags.hasRichTextEmbed &&
    isSparseSubjectContent(content)
  ) {
    return 'rich-embed-compact';
  }

  if (flags.hasRichTextEmbed) {
    return 'rich-embed';
  }

  if (kind === 'reflection') {
    return getReflectionPanelSize(content);
  }

  if (kind === 'ai-story') {
    return content?.isListening ? 'ai-story-listening' : 'ai-story-reading';
  }

  if (kind === 'subject') {
    const hasSubjectMediaPreview =
      Boolean(content?.filePath) ||
      hasPromotableSubjectAttachmentEmbed(content);

    if (flags.secretHidden) {
      return getLockedSubjectPanelSize(content);
    }

    if (hasAttachedRootContent(content) && !hasSubjectMediaPreview) {
      return getSubjectWithRootPanelSize(content);
    }

    if (
      !content?.description &&
      !content?.content &&
      !content?.secretAnswer &&
      !content?.secretAttachment &&
      !hasSubjectMediaPreview &&
      !hasAttachedRootContent(content)
    ) {
      return 'subject-minimal';
    }

    // A shown attachment-only secret renders a tall attachment box (min-height
    // ~12.6rem) in the copy column; the compact subject-media height (21rem)
    // can't fit title + that box, so the flex text stack shrinks and
    // clips the title. Let those fall through to getPlainSubjectPanelSize, which
    // sizes secret subjects to fit (secret-media / secret-fit / tall). (Hidden
    // secrets are handled above by getLockedSubjectPanelSize and render only a
    // short locked banner.)
    if (
      hasSubjectMediaPreview &&
      isSparseSubjectContent(content) &&
      !content?.secretAttachment
    ) {
      return 'subject-media';
    }

    return getPlainSubjectPanelSize(content);
  }

  if (kind === 'picture') return 'picture-post';
  if (kind === 'bounty') return 'bounty';
  if (kind === 'domain-launch') return 'domain-launch';

  if (kind === 'build') {
    return 'build';
  }

  if (kind === 'url') {
    return 'url';
  }

  if (kind === 'pass') {
    if (isMissionPoster(content, rootObj)) return 'mission-poster';
    if (content?.contentType !== 'arenaChallenge') return 'pass';
    return content?.kind === 'today' ? 'arena-daily' : 'arena-challenge';
  }

  if (
    !showcase &&
    content?.contentType === 'comment' &&
    hasPreviewableMediaAttachment(content)
  ) {
    return 'media-attachment-with-text';
  }

  if (
    kind === 'daily-goals' ||
    kind === 'shared-topic' ||
    kind === 'video' ||
    flags.hasAttachment
  ) {
    return 'media';
  }

  return getPlainTextPanelSize(content);
}

function getTargetPanelSizing({
  content,
  flags,
  normalizedRootType,
  rootObj,
  targetObj
}: {
  content: any;
  flags: FeedCardSizing['flags'];
  normalizedRootType: string;
  rootObj: any;
  targetObj: any;
}): FeedCardTargetSizing | null {
  const targetSubject = targetObj?.subject;
  const targetComment = targetObj?.comment;
  const targetUser =
    targetObj?.user || (targetObj?.contentType === 'user' ? targetObj : null);

  if (content?.contentType === 'comment' && normalizedRootType === 'user') {
    return targetUser?.id || rootObj?.id || content?.rootId
      ? buildTargetSizing('standard')
      : null;
  }

  if (isRenderableHomeFeedTargetComment(targetComment)) {
    if (flags.secretHidden) return null;

    if (hasTargetCommentBuildEmbed(targetComment)) {
      return buildTargetSizing('build-comment');
    }

    if (hasTargetCommentRichMediaEmbed(targetComment)) {
      return buildTargetSizing('rich-media-comment');
    }

    if (hasTargetCommentMedia(targetComment)) {
      return buildTargetSizing('media-comment');
    }

    return buildTargetSizing(
      isTargetCommentCompact(targetComment) ? 'compact' : 'standard',
      targetComment.filePath ? ['attachment'] : []
    );
  }

  if (targetSubject?.id) {
    return buildTargetSizing(getSubjectTargetSize(targetSubject));
  }

  const hasExpectedRootTarget = Boolean(
    Number(rootObj?.id || content?.rootId || 0) > 0 && normalizedRootType
  );

  if (!hasExpectedRootTarget || rootObj.notFound) {
    return null;
  }

  if (
    content?.contentType !== 'comment' &&
    content?.contentType !== 'subject'
  ) {
    return null;
  }

  if (normalizedRootType === 'picture' && content?.contentType === 'comment') {
    return buildTargetSizing('picture');
  }
  if (normalizedRootType === 'url') {
    return buildTargetSizing('standard', ['url-target']);
  }
  if (normalizedRootType === 'aiCard') {
    return buildTargetSizing('ai-card');
  }
  if (normalizedRootType === 'arenaChallenge') {
    if (content?.contentType !== 'comment') return null;
    // Before the root hydrates, reserve the slot it will most likely fill;
    // once loaded, a challenge the panel can't draw (no exam) reserves none.
    return !rootObj?.id || isRenderableArenaChallenge(rootObj)
      ? buildTargetSizing('arena-challenge')
      : null;
  }

  const standardRootTypes =
    content?.contentType === 'subject'
      ? ['aiStory', 'build', 'subject', 'video']
      : [
          'aiStory',
          'build',
          'dailyReflection',
          'pass',
          'sharedTopic',
          'subject',
          'video',
          'bounty',
          'domainLaunch',
          'spotlightMoment',
          'newspaperEdition',
          'xpChange'
        ];

  if (standardRootTypes.includes(normalizedRootType)) {
    return buildTargetSizing(
      normalizedRootType === 'subject'
        ? getSubjectTargetSize(rootObj)
        : normalizedRootType === 'sharedTopic'
          ? 'shared-prompt'
          : normalizedRootType === 'pass' && isMissionPoster(rootObj, rootObj?.rootObj)
            ? 'mission-poster'
            : 'standard'
    );
  }

  return buildTargetSizing('fallback');
}

function getSubjectTargetSize(subject: any): FeedCardTargetSize {
  const { contentEmbed } = getSubjectTargetDescriptionEmbeds(subject);
  if (!contentEmbed) return 'standard';
  return contentEmbed.type === 'internal' &&
    ['book', 'land'].includes(
      getInternalEmbedPreviewInfo(contentEmbed.src)?.kind || ''
    )
    ? 'subject-book'
    : 'subject-embed';
}

function buildTargetSizing(
  size: FeedCardTargetSize,
  modifiers: string[] = []
): FeedCardTargetSizing {
  const legacyClasses = [
    size === 'compact' ? 'home-feed-card__target-preview--compact' : '',
    modifiers.includes('attachment')
      ? 'home-feed-card__target-preview--attachment'
      : '',
    modifiers.includes('url-target') ? 'home-feed-card__url-target' : '',
    modifiers.includes('url-target-compact')
      ? 'home-feed-card__url-target home-feed-card__url-target-compact'
      : ''
  ].filter(Boolean);

  return {
    className: [
      'home-feed-card__target-preview',
      `home-feed-card__target-preview--size-${size}`,
      ...legacyClasses
    ].join(' '),
    size
  };
}

function getFeedCardFrameSizing({
  content,
  hasCommentPreview,
  mainSize,
  secretHidden,
  showcase = false,
  target,
  textFit = null
}: {
  content: any;
  hasCommentPreview: boolean;
  mainSize: FeedCardSize;
  secretHidden: boolean;
  showcase?: boolean;
  target: FeedCardTargetSizing | null;
  textFit?: Record<FeedCardLayoutAxis, number> | null;
}): FeedCardFrameSizing {
  const desktopBodyHeight = getBodyHeight({
    axis: 'desktop',
    content,
    mainSize,
    secretHidden,
    target,
    textFit
  });
  const mobileBodyHeight = getBodyHeight({
    axis: 'mobile',
    content,
    mainSize,
    secretHidden,
    target,
    textFit
  });
  const desktopCommentPreviewFrameHeight = hasCommentPreview
    ? CARD_FRAME_REM.desktop.commentPreviewGap +
      COMMENT_PREVIEW_HEIGHT_REM.desktop
    : 0;
  const mobileCommentPreviewFrameHeight = hasCommentPreview
    ? CARD_FRAME_REM.mobile.commentPreviewGap +
      COMMENT_PREVIEW_HEIGHT_REM.mobile
    : 0;
  const desktopFrame = CARD_FRAME_REM.desktop;
  const mobileFrame = CARD_FRAME_REM.mobile;
  // Showcase cards render the Body only — drop the heading + actions regions
  // (and the gaps that flank them) so the frame hugs the preview.
  const desktopChromeHeight = showcase
    ? 0
    : desktopFrame.heading +
      desktopFrame.gapAfterHeading +
      desktopFrame.gapAfterBody +
      desktopFrame.actions;
  const mobileChromeHeight = showcase
    ? 0
    : mobileFrame.heading +
      mobileFrame.gapAfterHeading +
      mobileFrame.gapAfterBody +
      mobileFrame.actions;
  const desktopHeight =
    desktopFrame.padding +
    desktopChromeHeight +
    desktopBodyHeight +
    desktopCommentPreviewFrameHeight;
  const mobileHeight =
    mobileFrame.padding +
    mobileChromeHeight +
    mobileBodyHeight +
    mobileCommentPreviewFrameHeight;

  const size = getFeedCardFrameSize({ mainSize, target });

  // The legacy subject-comment-embed bucket covers every natural-height
  // subject embed (comments, AI stories, and compact file rows), so its CSS
  // height cannot be a static rem. Expose the panel-only height (excluding the
  // target) so a target sibling keeps its share of the body.
  const isCommentEmbedPanel = mainSize === 'subject-comment-embed';
  const commentEmbedPanelHeight = isCommentEmbedPanel
    ? toCssFixedHeight(
        estimateCommentEmbedBodyHeight(content, 'desktop', secretHidden)
      )
    : '100%';
  const mobileCommentEmbedPanelHeight = isCommentEmbedPanel
    ? toCssFixedHeight(
        estimateCommentEmbedBodyHeight(content, 'mobile', secretHidden)
      )
    : '100%';

  // Subject-secret panels (shown secrets with no description, and locked
  // subjects) are content-sized like the comment embed above; expose the exact
  // panel height so the CSS var (not a fixed rem) drives it. '100%' for other
  // sizes is an unused fallback.
  const isSubjectSecretFitPanel = mainSize === 'subject-secret-fit';
  const subjectSecretPanelHeight = isSubjectSecretFitPanel
    ? toCssFixedHeight(
        estimateSubjectSecretBodyHeight(content, 'desktop', secretHidden)
      )
    : '100%';
  const mobileSubjectSecretPanelHeight = isSubjectSecretFitPanel
    ? toCssFixedHeight(
        estimateSubjectSecretBodyHeight(content, 'mobile', secretHidden)
      )
    : '100%';

  return {
    bodyHeight: toCssFixedHeight(desktopBodyHeight),
    className: `home-feed-card--size-${size}`,
    commentEmbedPanelHeight,
    mobileSubjectSecretPanelHeight,
    subjectSecretPanelHeight,
    commentPreviewHeight: toCssFixedHeight(COMMENT_PREVIEW_HEIGHT_REM.desktop),
    desktopHeight: toCssFixedHeight(desktopHeight, CARD_BORDER_PX),
    hasCommentPreview,
    hasTarget: Boolean(target),
    headingHeight: toCssFixedHeight(desktopFrame.heading),
    mobileBodyHeight: toCssFixedHeight(mobileBodyHeight),
    mobileCommentEmbedPanelHeight,
    mobileCommentPreviewHeight: toCssFixedHeight(
      COMMENT_PREVIEW_HEIGHT_REM.mobile
    ),
    mobileHeight: toCssFixedHeight(mobileHeight, CARD_BORDER_PX),
    mobileHeadingHeight: toCssFixedHeight(mobileFrame.heading),
    placeholderHeight: toCssFixedHeight(desktopHeight, CARD_BORDER_PX),
    size,
    textFitPanelHeight: textFit ? toCssFixedHeight(textFit.desktop) : '100%',
    mobileTextFitPanelHeight: textFit
      ? toCssFixedHeight(textFit.mobile)
      : '100%'
  };
}

function getBodyHeight({
  axis,
  content,
  mainSize,
  secretHidden,
  target,
  textFit = null
}: {
  axis: 'desktop' | 'mobile';
  content: any;
  mainSize: FeedCardSize;
  secretHidden: boolean;
  target: FeedCardTargetSizing | null;
  textFit?: Record<FeedCardLayoutAxis, number> | null;
}) {
  const panelHeight = textFit
    ? textFit[axis]
    : mainSize === 'subject-comment-embed'
      ? estimateCommentEmbedBodyHeight(content, axis, secretHidden)
      : mainSize === 'subject-secret-fit'
        ? estimateSubjectSecretBodyHeight(content, axis, secretHidden)
        : PANEL_HEIGHT_REM[mainSize][axis];
  const targetHeight = target
    ? CARD_FRAME_REM[axis].targetGap + TARGET_HEIGHT_REM[target.size][axis]
    : 0;

  return panelHeight + targetHeight;
}

// Fixed allowance for the embedded comment card (avatar + header + up to two
// text lines + padding). The comment body is lazy-loaded by id, so its exact
// height is unknown at sizing time; this is sized for the common max and any
// media tile is constrained to fit within it via CSS.
const COMMENT_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 8.2,
  mobile: 7.6
};

// Fixed allowance for the embedded AI-story card (topline chip + 2-line title
// + 3-line body + padding, per compactMainContentPreviewClass). Like the
// comment embed, the story is lazy-loaded by id, so this is the worst-case
// natural height; shorter cards center in the leftover via margin-block auto
// (mainPreviewStyles).
const AI_STORY_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 15.8,
  mobile: 15.8
};

// A single AI card needs room for its thumbnail and clamped details, not the
// full media panel. Allow for the largest thumbnail, text, and normal padding;
// the loaded preview hugs its content within this lazy-load reservation.
const AI_CARD_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 20,
  mobile: 16
};

// Collection header/action, complete detailed thumbnails (including their
// words), padding and a horizontal scrollbar. The strip never crops card art.
const AI_CARD_COLLECTION_PREVIEW_HEIGHT_REM = {
  desktop: 25,
  mobile: 23
};

// The compact RichText file row is content-height rather than a media canvas.
// This includes the row's border and a small rounding allowance.
const FILE_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 5.6,
  mobile: 5.1
};

// Wide subject card (WideSubjectEmbedPreview) in the subject description slot:
// a two-line title, the "Posted by" line and two description lines.
// The embedded subject is lazy-loaded, so like the 'subject-embed' target this
// is sized for the common max; the slot hugs the card and centers the leftover.
const SUBJECT_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 15.2,
  mobile: 17.5
};

// Book Maker card (BookEmbed) in the subject description slot. Its cover is a
// quarter of the card's width at 3:4, so the card's height follows the feed
// column's width (about 12rem on a 320px phone, 22rem on a wide desktop
// column) and the title/description lengths. A fixed worst-case reservation
// left an empty band under the card at most widths, so the body hugs the card
// instead (mainPreviewStyles) and this is the smallest card per axis: the
// body's min-height, never a band.
export const BOOK_EMBED_PREVIEW_HEIGHT_REM = {
  desktop: 15.5,
  mobile: 12
};

function estimateCommentEmbedBodyHeight(
  content: any,
  axis: FeedCardLayoutAxis,
  secretHidden: boolean
) {
  const layout = getSubjectPreviewLayout({
    content,
    size: 'subject-comment-embed'
  });
  const hasTitle = Boolean(content?.title);
  const descriptionText = removeMarkdownImageEmbeds(
    String(content?.description || content?.content || '')
  ).trim();
  const hasDescriptionText = Boolean(descriptionText);
  const descriptionHeight = estimatePreviewDescriptionHeight({
    axis,
    content,
    descriptionLineHeight: layout.descriptionLineHeight[axis],
    descriptionText,
    maxLines: getSubjectNonTallDescriptionMaxLines('subject-comment-embed'),
    wrapSafetyLines: secretHidden ? 1 : 0
  });

  // Body renders a secret answer/attachment or a locked-secret banner AFTER the
  // comment embed (Body/index.tsx). This size is selected before the normal
  // subject sizing that budgets secrets, so mirror Body's showSecretPreview
  // logic here and reserve the secret block height — otherwise the secret clips.
  const secretAnswer = String(content?.secretAnswer || '');
  const hasSecretAnswerText = Boolean(secretAnswer.trim());
  const hasSecretAttachment = Boolean(content?.secretAttachment?.filePath);
  const hasAnySecret = Boolean(
    hasSecretAnswerText ||
    hasSecretAttachment ||
    content?.hasSecretAnswer ||
    content?.hasSecretAttachment
  );
  const secretAnswerDuplicatesDescription =
    hasSecretAnswerText && secretAnswer.trim() === descriptionText;
  const showSecretAnswer =
    !secretHidden &&
    !secretAnswerDuplicatesDescription &&
    (hasSecretAnswerText || hasSecretAttachment);
  const showLockedSecretAnswer = Boolean(secretHidden && hasAnySecret);
  const showSecretPreview = showSecretAnswer || showLockedSecretAnswer;
  const secretHeight = showLockedSecretAnswer
    ? layout.lockedSecretBannerHeight
    : showSecretAnswer
      ? getSubjectSecretAnswerHeight({
          hasSecretAnswerText,
          hasSecretAttachment,
          secretMaxLines: hasSecretAnswerText
            ? getSubjectSecretAnswerMaxLines({
                axis,
                content,
                hasSecretAnswerText
              })
            : 0
        })
      : 0;

  const renderedChildrenCount = [
    hasTitle,
    hasDescriptionText,
    true,
    showSecretPreview
  ].filter(Boolean).length;
  const gapHeight = Math.max(0, renderedChildrenCount - 1) * layout.gap;
  const embedKind = getSubjectContentSizedEmbedKind(content);
  const embedHeight =
    // Public artwork is 42px plus the inset and frame. Descriptions and
    // wrapped titles can grow independently of this minimum, like covers.
    embedKind === 'link'
      ? 6.8
      : embedKind === 'book' || embedKind === 'land' || embedKind === 'magazine'
      ? BOOK_EMBED_PREVIEW_HEIGHT_REM[axis]
      : embedKind === 'aiStory'
      ? AI_STORY_EMBED_PREVIEW_HEIGHT_REM[axis]
      : embedKind === 'aiCard'
        ? AI_CARD_EMBED_PREVIEW_HEIGHT_REM[axis]
        : embedKind === 'aiCardCollection'
          ? AI_CARD_COLLECTION_PREVIEW_HEIGHT_REM[axis]
          : embedKind === 'file'
            ? FILE_EMBED_PREVIEW_HEIGHT_REM[axis]
            : embedKind === 'subject'
              ? SUBJECT_EMBED_PREVIEW_HEIGHT_REM[axis]
              : COMMENT_EMBED_PREVIEW_HEIGHT_REM[axis];

  return (
    layout.previewPaddingY +
    gapHeight +
    (hasTitle
      ? getRenderedSubjectTitleHeight({
          axis,
          content,
          wrapSafetyLines: secretHidden ? 1 : 0
        })
      : 0) +
    descriptionHeight +
    embedHeight +
    secretHeight
  );
}

function getFeedCardFrameSize({
  mainSize,
  target
}: {
  mainSize: FeedCardSize;
  target: FeedCardTargetSizing | null;
}): FeedCardFrameSize {
  if (target) {
    return 'comment-with-target-card';
  }

  if (mainSize === 'fallback') {
    return 'fallback-card';
  }

  if (mainSize === 'profile') {
    return 'profile-card';
  }

  if (
    mainSize === 'rich-image-compact' ||
    mainSize === 'rich-embed' ||
    mainSize === 'rich-embed-compact'
  ) {
    return 'rich-embed-card';
  }

  if (
    mainSize === 'reflection' ||
    mainSize === 'reflection-tight' ||
    mainSize === 'reflection-tall' ||
    mainSize === 'reflection-picture'
  ) {
    return 'reflection-card';
  }

  if (
    mainSize === 'ai-story-listening' ||
    mainSize === 'ai-story-reading' ||
    mainSize === 'media' ||
    mainSize === 'picture-post' ||
    mainSize === 'media-attachment' ||
    mainSize === 'media-attachment-with-text' ||
    mainSize === 'url' ||
    mainSize === 'build' ||
    mainSize === 'mission-poster' ||
    mainSize === 'pass' ||
    mainSize === 'arena-challenge' ||
    mainSize === 'arena-daily' ||
    mainSize === 'subject-media' ||
    mainSize === 'subject-secret-media'
  ) {
    return 'media-card';
  }

  if (
    mainSize === 'tall' ||
    mainSize === 'subject-tall' ||
    mainSize === 'subject-comment-embed' ||
    mainSize === 'subject-rich-embed'
  ) {
    return 'tall-card';
  }

  if (
    mainSize === 'compact' ||
    mainSize === 'attachment-only' ||
    mainSize === 'secret' ||
    mainSize === 'subject-minimal' ||
    mainSize === 'subject-root' ||
    mainSize === 'subject-secret-compact'
  ) {
    return 'compact-card';
  }

  return 'standard-card';
}

function toCssFixedHeight(remValue: number, extraPx = 0) {
  const roundedRem = Number(remValue.toFixed(2));
  const roundedPx = Number((remValue * 10).toFixed(1));
  const baseHeight = `max(${roundedRem}rem, ${roundedPx}px)`;

  return extraPx ? `calc(${baseHeight} + ${extraPx}px)` : baseHeight;
}

function getFeedCardPanelClassName({
  flags,
  kind,
  size
}: {
  flags: FeedCardSizing['flags'];
  kind: FeedCardPreviewKind;
  size: FeedCardSize;
}) {
  const modifierClasses = [
    flags.hasRichTextEmbed && !flags.secretHidden
      ? 'home-feed-card__panel-preview--rich-embed'
      : '',
    flags.hasAttachment && !flags.secretHidden
      ? 'home-feed-card__panel-preview--has-attachment'
      : ''
  ].filter(Boolean);

  return [
    'home-feed-card__panel-preview',
    `home-feed-card__panel-preview--${kind}`,
    `home-feed-card__panel-preview--size-${size}`,
    ...modifierClasses
  ].join(' ');
}

// A whole mission, not one task of one. Its picture is named by missionType.
export function isMissionPassEmbed(embed: MarkdownImageEmbed) {
  return (
    embed.type === 'internal' &&
    Boolean(
      getInternalEmbedPreviewInfo(embed.src)?.normalizedSrc.startsWith(
        '/mission-passes/'
      )
    )
  );
}

export function isMissionPoster(content: any, rootObj?: any) {
  return (
    (content?.contentType || 'pass') === 'pass' &&
    content?.rootType === 'mission' &&
    !rootObj?.isTask
  );
}

function getPreviewKind(content: any): FeedCardPreviewKind {
  if (!KNOWN_CONTENT_TYPES.has(String(content?.contentType || ''))) {
    return 'fallback';
  }

  if (content?.contentType === 'dailyReflection') {
    return 'reflection';
  }

  if (content?.contentType === 'picture') return 'picture';
  if (content?.contentType === 'bounty') return 'bounty';
  if (content?.contentType === 'domainLaunch') return 'domain-launch';

  if (content?.contentType === 'xpChange') {
    return 'daily-goals';
  }

  // a Bridge Builder step milestone is laid out like the achievement pass card
  // so is an Arena challenge's result panel
  if (
    content?.contentType === 'pass' ||
    content?.contentType === 'meetupQuestStep' ||
    content?.contentType === 'arenaChallenge'
  ) {
    return 'pass';
  }

  if (content?.contentType === 'sharedTopic') {
    return 'shared-topic';
  }

  if (content?.contentType === 'url') {
    return 'url';
  }

  if (content?.contentType === 'video') {
    return 'video';
  }

  if (content?.contentType === 'build') {
    return 'build';
  }

  if (content?.contentType === 'aiStory') {
    return 'ai-story';
  }

  if (content?.contentType === 'subject' || content?.subject) {
    return 'subject';
  }

  return 'text';
}

function hasAttachment(content: any) {
  return Boolean(content?.filePath || content?.actualFilePath);
}

function hasPreviewableMediaAttachment(content: any) {
  if (!hasAttachment(content)) return false;

  const fileType = getAttachmentFileType(content);
  return fileType === 'image' || fileType === 'video';
}

function getAttachmentFileType(content: any) {
  const attachmentName = String(
    content?.fileName ||
      content?.actualFileName ||
      content?.filePath ||
      content?.actualFilePath ||
      ''
  );
  const extension =
    attachmentName
      .split('?')[0]
      .split('#')[0]
      .split('.')
      .pop()
      ?.toLowerCase?.() || '';

  if (
    [
      'jpg',
      'png',
      'jpeg',
      'bmp',
      'gif',
      'webp',
      'svg',
      'heic',
      'heif'
    ].includes(extension)
  ) {
    return 'image';
  }

  if (['wmv', 'mov', 'mp4', '3gp', 'ogg', 'm4v'].includes(extension)) {
    return 'video';
  }

  return '';
}

function hasCommentPreview(content: any) {
  if (typeof content?.__homeFeedHasCommentPreview === 'boolean') {
    return content.__homeFeedHasCommentPreview;
  }

  return getPreviewCommentCount(content) > 0;
}

export function getPreviewCommentCount(content: any) {
  const count = Number(
    content?.numComments ??
      content?.commentCount ??
      content?.numReplies ??
      content?.replyCount ??
      content?.numAnswers ??
      content?.answerCount ??
      0
  );
  if (count > 0) return count;

  return Array.isArray(content?.comments)
    ? content.comments.filter((comment: any) => !comment?.isDeleted).length
    : 0;
}

function hasRichTextEmbed(content: any) {
  const text =
    (Number(content?.bookAvailable) === 1 ? getSubjectDisplayDescription(content) : '') ||
    content?.content ||
    content?.description ||
    content?.question ||
    content?.answer ||
    content?.body ||
    '';

  const embedPreview = getMarkdownImageEmbedPreview(String(text));
  if (!embedPreview) {
    return false;
  }

  if (hasPromotableSubjectAttachmentEmbed(content, embedPreview)) {
    return false;
  }

  return true;
}

// Subject description embeds that render a natural-height card (instead of
// stretching to fill the panel) get the content-sized 'subject-comment-embed'
// panel. A fixed 34rem subject-rich-embed panel would leave a large empty gap
// under compact comments, AI stories, single AI cards, file rows, and subjects;
// a collection needs its full card strip as well as any locked-secret banner.
function getSubjectContentSizedEmbedKind(
  content: any
):
  | 'comment'
  | 'aiStory'
  | 'aiCard'
  | 'aiCardCollection'
  | 'file'
  | 'subject'
  | 'book'
  | 'land'
  | 'magazine'
  | 'link'
  | null {
  const embedPreview = getMarkdownImageEmbedPreview(
    getSubjectDisplayDescription(content)
  );
  if (!embedPreview) {
    return null;
  }
  if (isMarkdownFileEmbed(embedPreview)) return 'file';
  if (embedPreview.type !== 'internal') return null;
  const info = getInternalEmbedPreviewInfo(embedPreview.src);
  if (info && isMagazineIssuePath(info.normalizedSrc)) return 'magazine';
  if (info?.kind === 'genericInternal' && !isNewspaperPath(info.normalizedSrc)) return 'link';
  if (info?.kind === 'aiCard' && info.cardId) return 'aiCard';
  if (getAICardCollectionEmbedPreviewTitle(embedPreview.src)) {
    return 'aiCardCollection';
  }
  const kind = info?.kind;
  return kind === 'comment' || kind === 'aiStory' || kind === 'subject' || kind === 'book' || kind === 'land'
    ? kind
    : null;
}

// Shared placement for nested subject previews and target sizing. Files use
// the attachment column when it is free; an existing attachment/root preview
// keeps its place and the description file remains accessible below the copy.
export function getSubjectTargetDescriptionEmbeds(target: any): {
  contentEmbed: MarkdownImageEmbed | null;
  promotedBuildEmbed: MarkdownImageEmbed | null;
  promotedFileEmbed: MarkdownImageEmbed | null;
} {
  const embed = getMarkdownImageEmbedPreview(
    getSubjectDisplayDescription(target)
  );
  if (!embed) {
    return {
      contentEmbed: null,
      promotedBuildEmbed: null,
      promotedFileEmbed: null
    };
  }
  const isBuildEmbed =
    embed.type === 'internal' &&
    getInternalEmbedPreviewInfo(embed.src)?.kind === 'build';
  const promotedBuildEmbed =
    isBuildEmbed && !hasAttachment(target) ? embed : null;
  const promotedFileEmbed =
    isMarkdownFileEmbed(embed) && !resolveWideSubjectMedia(target)
      ? embed
      : null;
  return {
    contentEmbed: promotedBuildEmbed || promotedFileEmbed ? null : embed,
    promotedBuildEmbed,
    promotedFileEmbed
  };
}

function hasPromotableSubjectAttachmentEmbed(
  content: any,
  embed?: MarkdownImageEmbed
) {
  if (content?.contentType !== 'subject' || hasAttachment(content)) {
    return false;
  }

  const embedPreview =
    embed ||
    getMarkdownImageEmbedPreview(
      String(content?.description || content?.content || '')
    );

  return shouldAttemptMarkdownImagePreview(embedPreview);
}

function isSparseSubjectContent(content: any) {
  const title = String(content?.title || '').trim();
  const description = removeMarkdownImageEmbeds(
    String(content?.description || content?.content || '')
  ).trim();
  const secretAnswer = String(content?.secretAnswer || '').trim();

  return (
    title.length + description.length + secretAnswer.length < 180 &&
    !String(content?.instructions || '').trim() &&
    !String(content?.rewardDescription || '').trim()
  );
}

function getSubjectWithRootPanelSize(content: any): FeedCardSize {
  const descriptionLength = getSubjectDescriptionTextLength(content);
  const secretLength = getPlainTextValueLength(content?.secretAnswer);
  const hasDescription = descriptionLength > 0;
  const hasSecret = secretLength > 0 || Boolean(content?.secretAttachment);

  if (content?.secretAttachment) {
    // Same as the plain path: a no-description secret subject content-sizes
    // (the estimator uses the denser --root-compact layout metrics for
    // root-attached subjects). Only reached without a media preview —
    // getMainPanelSize routes media-preview subjects elsewhere.
    if (!hasDescription) {
      return 'subject-secret-fit';
    }
    if (!secretLength && descriptionLength <= 420) {
      return 'subject-secret-media';
    }
    return 'subject-tall';
  }

  if (!hasDescription && !hasSecret) {
    return 'compact';
  }

  if (!hasDescription) {
    return secretLength > 80 ? 'standard' : 'subject-root';
  }

  if (secretLength > 160) {
    return 'subject-tall';
  }

  if (descriptionLength <= 180 && secretLength <= 80) {
    return 'subject-root';
  }

  if (descriptionLength <= 420 && secretLength <= 120) {
    return 'standard';
  }

  if (descriptionLength > 950) {
    return 'subject-tall';
  }

  return 'subject-root-text';
}

function getPlainSubjectPanelSize(content: any): FeedCardSize {
  const descriptionLength = getSubjectDescriptionTextLength(content);
  const hasSubjectMediaPreview =
    Boolean(content?.filePath) || hasPromotableSubjectAttachmentEmbed(content);
  const fitsCompactDescription =
    getSubjectDescriptionPreviewLineCount({
      axis: 'desktop',
      content
    }) <= getSubjectNonTallDescriptionMaxLines('compact') &&
    getSubjectDescriptionPreviewLineCount({
      axis: 'mobile',
      content
    }) <= getSubjectNonTallDescriptionMaxLines('compact');
  const secretLength = getPlainTextValueLength(content?.secretAnswer);

  if (content?.secretAttachment || hasSubjectMediaPreview) {
    // A no-description secret subject renders only title + the secret
    // box, whose height the layout model knows exactly for every variant
    // (text-only, --has-attachment side thumbnail, --attachment-only tall box),
    // so content-size it like the text-only fit path below. A fixed tier here
    // (secret-media/tall) reserves description-sized height that renders as
    // empty space under the secret.
    if (
      content?.secretAttachment &&
      !hasSubjectMediaPreview &&
      descriptionLength === 0
    ) {
      return 'subject-secret-fit';
    }
    if (
      content?.secretAttachment &&
      !secretLength &&
      !hasSubjectMediaPreview &&
      descriptionLength <= 420
    ) {
      return 'subject-secret-media';
    }
    return 'subject-tall';
  }

  if (descriptionLength === 0 && secretLength > 0) {
    return 'subject-secret-fit';
  }

  if (descriptionLength <= 180 && secretLength > 0 && fitsCompactDescription) {
    return getShortPublicSubjectSecretPanelSize(content);
  }

  if (secretLength > 160 || descriptionLength > 750) {
    return 'subject-tall';
  }

  if (
    secretLength === 0 &&
    descriptionLength <= 120 &&
    fitsCompactDescription
  ) {
    return 'compact';
  }

  if (descriptionLength <= 420 && secretLength <= 120) {
    return secretLength > 0 ? 'subject-secret-preview' : 'standard';
  }

  return 'subject-tall';
}

// Extra breathing room (rem) added on top of the measured content height for a
// content-sized subject-secret panel. Covers the slight under-count in the
// shared layout model (it uses a single 0.85rem gap for every child, while the
// rendered secret-preview layout uses a 1rem gap between the text stack and the
// secret box) plus normal rounding, so the secret box never clips.
const SUBJECT_SECRET_FIT_BUFFER_REM = 0.85;

// Rendered `.home-feed-card__subject-title` metrics (mainPreviewStyles): font
// 2.675rem, line-height 1.14, padding-bottom 0.08em. The shared layout model's
// titleLineHeight is derived from the base h3 (2rem / 1.28) and under-counts the
// real title by ~0.5rem per line, so the content-sized fit panel measures the
// title from these rendered values directly — otherwise a two-line title can be
// under-budgeted and clip under the panel's overflow:hidden. Root-attached
// subjects render the denser `--root-compact` title (2.48rem / 1.12).
const RENDERED_SUBJECT_TITLE_LINE_HEIGHT_REM = 2.675 * 1.14;
const RENDERED_SUBJECT_TITLE_PADDING_REM = 2.675 * 0.08;
const RENDERED_ROOT_COMPACT_TITLE_LINE_HEIGHT_REM = 2.48 * 1.12;
const RENDERED_ROOT_COMPACT_TITLE_PADDING_REM = 2.48 * 0.08;

function getRenderedSubjectTitleHeight({
  axis,
  content,
  wrapSafetyLines = 0
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  wrapSafetyLines?: number;
}) {
  const isRootCompact = hasAttachedRootContent(content);
  const layout = isRootCompact
    ? SUBJECT_ROOT_PREVIEW_LAYOUT_REM
    : SUBJECT_PREVIEW_LAYOUT_REM;
  const estimatedTitleLines = estimatePreviewLineCount({
    charsPerLine: layout.titleCharsPerLine[axis],
    maxLines: layout.titleMaxLines,
    value: content?.title
  });
  const titleLines = Math.min(
    layout.titleMaxLines,
    estimatedTitleLines + wrapSafetyLines
  );

  return isRootCompact
    ? titleLines * RENDERED_ROOT_COMPACT_TITLE_LINE_HEIGHT_REM +
        RENDERED_ROOT_COMPACT_TITLE_PADDING_REM
    : titleLines * RENDERED_SUBJECT_TITLE_LINE_HEIGHT_REM +
        RENDERED_SUBJECT_TITLE_PADDING_REM;
}

// Subject whose copy column the layout model can measure exactly (or, for
// structured-markdown descriptions, bound by the preview's own max-height —
// see estimatePreviewDescriptionHeight): title + (clamped)
// description + the secret block. Rather than snap to a
// fixed tier — which reserves unused height (empty gap below the secret box)
// or clips a 2-line title / multi-line secret under the panel's
// overflow:hidden — we content-size the panel. This mirrors the
// subject-comment-embed pattern: compute the exact body height per axis from
// the shared layout model and expose it as a CSS var. Root-attached subjects
// render the denser `--root-compact` layout, so the layout model and title
// metrics switch on that. Handles every secret variant: text-only, text +
// attachment (compact --has-attachment side thumbnail), attachment-only (tall
// box), and the hidden-secret locked banner (short fixed-height row).
function estimateSubjectSecretBodyHeight(
  content: any,
  axis: FeedCardLayoutAxis,
  secretHidden: boolean
) {
  const layout = getSubjectPreviewLayout({
    content,
    size: 'subject-secret-fit'
  });
  const hasTitle = Boolean(content?.title);
  const descriptionText = removeMarkdownImageEmbeds(
    String(content?.description || content?.content || '')
  ).trim();
  const hasDescriptionText = Boolean(descriptionText);
  const descriptionHeight = estimatePreviewDescriptionHeight({
    axis,
    content,
    descriptionLineHeight: layout.descriptionLineHeight[axis],
    descriptionText,
    maxLines: getSubjectNonTallDescriptionMaxLines('subject-secret-fit'),
    wrapSafetyLines: secretHidden ? 1 : 0
  });
  const secretAnswer = String(content?.secretAnswer || '');
  const hasSecretAnswerText = Boolean(secretAnswer.trim());
  // Body renders the attachment surface only when filePath exists, so mirror
  // that here rather than keying off secretAttachment truthiness.
  const hasSecretAttachment = Boolean(content?.secretAttachment?.filePath);
  // Mirror Body's showSecretPreview logic: a hidden secret renders only the
  // short locked banner, so it must be budgeted at the rendered banner height
  // (lockedSecretBannerHeight), not at the hidden text/attachment's size.
  const hasAnySecret = Boolean(
    hasSecretAnswerText ||
    hasSecretAttachment ||
    content?.hasSecretAnswer ||
    content?.hasSecretAttachment
  );
  const secretAnswerDuplicatesDescription =
    hasSecretAnswerText && secretAnswer.trim() === descriptionText;
  const showSecretAnswer =
    !secretHidden &&
    !secretAnswerDuplicatesDescription &&
    (hasSecretAnswerText || hasSecretAttachment);
  const showLockedSecretAnswer = Boolean(secretHidden && hasAnySecret);
  const showSecretPreview = showSecretAnswer || showLockedSecretAnswer;
  // Rendered children in the with-secret-preview column: title,
  // description, secret.
  const renderedChildrenCount = [
    hasTitle,
    hasDescriptionText,
    showSecretPreview
  ].filter(Boolean).length;
  const gapHeight = Math.max(0, renderedChildrenCount - 1) * layout.gap;

  return (
    layout.previewPaddingY +
    gapHeight +
    (hasTitle
      ? getRenderedSubjectTitleHeight({
          axis,
          content,
          wrapSafetyLines: secretHidden ? 1 : 0
        })
      : 0) +
    descriptionHeight +
    (showLockedSecretAnswer
      ? layout.lockedSecretBannerHeight
      : showSecretAnswer
        ? getSubjectSecretAnswerHeight({
            hasSecretAnswerText,
            hasSecretAttachment,
            secretMaxLines: hasSecretAnswerText
              ? getSubjectSecretAnswerMaxLines({
                  axis,
                  content,
                  hasSecretAnswerText
                })
              : 0
          })
        : 0) +
    SUBJECT_SECRET_FIT_BUFFER_REM
  );
}

function getShortPublicSubjectSecretPanelSize(content: any): FeedCardSize {
  const maxSecretLines = Math.max(
    getSubjectSecretAnswerMaxLines({
      axis: 'desktop',
      content,
      hasSecretAnswerText: true
    }),
    getSubjectSecretAnswerMaxLines({
      axis: 'mobile',
      content,
      hasSecretAnswerText: true
    })
  );

  return maxSecretLines <= 2
    ? 'subject-secret-compact'
    : 'subject-secret-preview';
}

function getLockedSubjectPanelSize(content: any): FeedCardSize {
  const descriptionLength = getSubjectDescriptionTextLength(content);
  const hasSubjectMediaPreview =
    Boolean(content?.filePath) || hasPromotableSubjectAttachmentEmbed(content);
  const hasLockedSecret = Boolean(
    content?.hasSecretAnswer ||
    content?.hasSecretAttachment ||
    content?.secretAnswer ||
    content?.secretAttachment
  );

  if (hasSubjectMediaPreview && isSparseSubjectContent(content)) {
    return hasLockedSecret ? 'subject-secret-media' : 'subject-media';
  }

  if (descriptionLength > 420 || hasSubjectMediaPreview) {
    return 'subject-tall';
  }

  // Only copy + the short locked banner render, and the layout model knows
  // both heights exactly (structured-markdown descriptions are bounded by the
  // preview clamp instead — estimatePreviewDescriptionHeight), so content-size
  // the panel like other secret-fit cards. A fixed tier here reserves
  // secret-answer-sized height that renders as an empty gap below the banner.
  return 'subject-secret-fit';
}

export function isAIContentAuthor(source: any) {
  const uploaderId = Number(
    source?.uploader?.id ||
      source?.user?.id ||
      source?.userId ||
      source?.uploaderId ||
      0
  );

  return (
    uploaderId === Number(ZERO_TWINKLE_ID) ||
    uploaderId === Number(CIEL_TWINKLE_ID)
  );
}

function hasAttachedRootContent(content: any) {
  return Boolean(
    content?.contentType === 'subject' &&
    normalizeRootType(content?.rootType) &&
    Number(content?.rootId || 0) > 0
  );
}

function getCompactRichTextEmbedSize(content: any): FeedCardSize | null {
  const embedPreview = getMarkdownImageEmbedPreview(
    String(content?.content || content?.description || '')
  );

  if (!embedPreview) {
    return null;
  }

  const plainTextLength = getPlainTextLength(content);
  if (
    plainTextLength === 0 &&
    embedPreview.type === 'internal' &&
    isAICardEmbedSrc(embedPreview.src)
  ) {
    return null;
  }
  if (isMarkdownFileEmbed(embedPreview)) {
    if (plainTextLength === 0) return 'attachment-only';
    return plainTextLength <= 120 ? 'standard' : null;
  }
  if (shouldAttemptMarkdownImagePreview(embedPreview)) {
    return plainTextLength > 0 && plainTextLength <= 120
      ? 'rich-image-compact'
      : null;
  }

  // On a phone a finished mission's poster sits under the words
  if (
    plainTextLength > 0 &&
    isMissionPassEmbed(embedPreview)
  ) {
    return null;
  }

  return plainTextLength <= 120 ? 'rich-embed-compact' : null;
}

function getPlainTextPanelSize(content: any): FeedCardSize {
  const plainTextLength = getPlainTextLength(content);

  if (isCompactPlainTextPreview(content)) {
    return 'compact';
  }

  if (isDesktopCompactPlainTextPreview(content)) {
    return 'compact-desktop';
  }

  if (plainTextLength > PLAIN_TEXT_PREVIEW_LAYOUT.tallRawLength) {
    return 'tall';
  }

  return 'standard';
}

function getReflectionPanelSize(content: any): FeedCardSize {
  if (content?.picturePath) return 'reflection-picture';
  const answerLength = String(
    content?.answer ||
      content?.reflection ||
      content?.description ||
      content?.content ||
      ''
  ).trim().length;

  if (answerLength <= 180) {
    return 'reflection-tight';
  }

  if (answerLength > 720) {
    return 'reflection-tall';
  }

  return 'reflection';
}

function getTextMaxLines(
  size: FeedCardSize,
  axis: FeedCardLayoutAxis = 'desktop'
) {
  const lineHeightBonus =
    axis === 'mobile'
      ? PLAIN_TEXT_PREVIEW_LAYOUT.mobileLineHeightBonus
      : PLAIN_TEXT_PREVIEW_LAYOUT.desktopLineHeightBonus;

  if (size === 'compact' || size === 'attachment-only') {
    return PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines[axis];
  }

  if (size === 'compact-desktop' && axis === 'desktop') {
    return PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines.desktop;
  }

  if (size === 'media-attachment') {
    return 0;
  }

  if (size === 'media-attachment-with-text') {
    return 2;
  }

  if (size === 'media' || size === 'url') {
    return 4;
  }

  if (size === 'tall') {
    return 8 + lineHeightBonus;
  }

  if (size === 'rich-embed') {
    return 6;
  }

  if (size === 'rich-image-compact' || size === 'rich-embed-compact') {
    return 4;
  }

  if (size === 'fallback') {
    return 5 + lineHeightBonus;
  }

  return 5 + lineHeightBonus;
}

function getReflectionAnswerMaxLines(size: FeedCardSize) {
  return getDailyReflectionAnswerLineBudget({
    axis: 'desktop',
    content: {},
    size
  });
}

function getDailyReflectionAnswerLineBudget({
  axis,
  content,
  size
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  size: FeedCardSize;
}) {
  const layout = REFLECTION_PREVIEW_LAYOUT_REM;
  const questionLines = estimatePreviewLineCount({
    charsPerLine: layout.questionCharsPerLine[axis],
    maxLines: layout.questionMaxLines,
    value: content?.question
  });
  const hasFooter = hasDailyReflectionMetaBadges(content);
  const gapCount = 1 + Number(hasFooter);
  const occupiedHeight =
    layout.paddingY +
    gapCount * layout.rowGap +
    getReflectionLeadHeight(questionLines) +
    (hasFooter ? getDailyReflectionFooterMinHeight({ axis, content }) : 0);
  const panelHeight =
    PANEL_HEIGHT_REM[size]?.[axis] ?? PANEL_HEIGHT_REM.reflection[axis];
  const availableAnswerHeight = panelHeight - occupiedHeight;
  const answerLines = Math.floor(
    availableAnswerHeight / layout.answerLineHeight[axis]
  );

  return Math.max(layout.minAnswerLines, answerLines);
}

function getDailyReflectionFooterMinHeight({
  axis,
  content
}: {
  axis: FeedCardLayoutAxis;
  content: any;
}) {
  const layout = REFLECTION_PREVIEW_LAYOUT_REM;
  const hasMasterpiece = content?.grade === 'Masterpiece';
  const hasProgress =
    Number(content?.xpAwarded || 0) > 0 ||
    Number(content?.streakAtTime || 0) > 0;

  if (axis === 'mobile' && hasMasterpiece && hasProgress) {
    return layout.mobileMasterpieceFooterMinHeight;
  }

  return layout.footerMinHeight;
}

function getReflectionLeadHeight(questionLines: number) {
  const layout = REFLECTION_PREVIEW_LAYOUT_REM;
  if (!questionLines) return layout.leadBareHeight;
  return Math.max(
    layout.leadCoverHeight,
    layout.leadLabelHeight + questionLines * layout.questionLineHeight
  );
}

function estimatePreviewLineCount({
  charsPerLine,
  maxLines,
  value
}: {
  charsPerLine: number;
  maxLines: number;
  value: any;
}) {
  const text = removeMarkdownImageEmbeds(String(value || '')).trim();

  if (!text || maxLines <= 0) {
    return 0;
  }

  const lineCount = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .reduce((count, line) => {
      return count + Math.max(1, Math.ceil(line.length / charsPerLine));
    }, 0);

  return Math.min(maxLines, lineCount);
}

// Structured blocks whose rendered height per source line the flat line model
// cannot bound: headings render at larger font sizes, and code fences, tables,
// and display math render blocks taller than a text line. Lists and paragraph
// breaks only add inter-block margins (≤1em), which the per-boundary allowance
// in estimatePreviewDescriptionHeight covers. A blockquote also has outer
// margins when it is the only block, so it uses the clamp bound below.
const UNBOUNDED_BLOCK_MARKDOWN_REGEXES = [
  /(^|\n)\s{0,3}#{1,6}\s+\S/,
  /(^|\n)\s{0,3}(?:```|~~~)/,
  /(^|\n)\s{0,3}\|.+\|/,
  /\\\[|\\\(|\$\$/
];

// Source lines that render as a real <ul>/<ol> item for human-authored
// content: '*' bullets, numbered items, and '- [x]' task items. The Markdown
// preprocessor (RichText/Markdown/helpers preprocessNonCode) escapes plain
// '-'/'+' bullets and '>' quotes for non-AI content, so those render as flat
// <br>-joined lines with no block margins.
const HUMAN_REAL_LIST_LINE_REGEX =
  /^\s{0,3}(?:\*|\d+[.)])\s+\S|^\s{0,3}-\s\[[x ]\]/;
// AI-authored content skips that escaping, so every list marker renders as a
// real list item. Keep blockquotes separate: unlike lists, RichText does not
// reset their browser-default top and bottom margins.
const AI_REAL_LIST_LINE_REGEX = /^\s{0,3}(?:[-*+]|\d+[.)])\s+\S/;
const AI_REAL_BLOCKQUOTE_MARKDOWN_REGEX = /(^|\n)\s{0,3}>\s+\S/;

// Rendered list items are indented — 3.5ch li margin plus ~2ch for ul's
// list-style-position: inside marker — so their text wraps earlier than the
// full-width chars-per-line model assumes; even a single item can gain a wrap
// line the flat count misses. Marker lines are counted at this much narrower a
// width. The 2-3 marker characters ('1. ', '* ') stay in the counted length
// even though the renderer strips them, keeping the estimate on the reserving
// side.
const LIST_ITEM_INDENT_CH = 6;

// Height (rem) to reserve for a preview description. Plain text renders via
// RichText's line-clamp, so wrapped lines × line-height is exact. Structured
// markdown switches RichText to its block-preserving preview — real
// <ul>/<p>/heading blocks under a max-height of maxLines × line-height — whose
// inter-block margins (li + li: 0.9em, p + p: 1em), blockquote outer margins,
// and narrower block lines the flat line model can't see. For list-only
// structures, count marker lines at the indented width (LIST_ITEM_INDENT_CH)
// and pad one line-height per source-line boundary; reserve the full clamp
// bound when block height is unrelated to source lines. Everything caps at the
// clamp bound: it is the max-height RichText itself enforces, so reserving it
// can leave spare room below the description but can never clip the blocks that
// follow it.
function estimatePreviewDescriptionHeight({
  axis,
  content,
  descriptionLineHeight,
  descriptionText,
  maxLines,
  wrapSafetyLines = 0
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  descriptionLineHeight: number;
  descriptionText: string;
  maxLines: number;
  wrapSafetyLines?: number;
}) {
  if (!descriptionText || maxLines <= 0) {
    return 0;
  }

  const textLines = estimatePreviewLineCount({
    charsPerLine: PLAIN_TEXT_PREVIEW_LAYOUT.charsPerLine[axis],
    maxLines,
    value: descriptionText
  });
  const plainHeight =
    Math.min(maxLines, textLines + wrapSafetyLines) * descriptionLineHeight;

  if (!hasStructuredPreviewMarkdown(descriptionText)) {
    return plainHeight;
  }

  const clampBound = maxLines * descriptionLineHeight;
  if (
    UNBOUNDED_BLOCK_MARKDOWN_REGEXES.some((regex) =>
      regex.test(descriptionText)
    )
  ) {
    return clampBound;
  }

  const contentIsAIAuthored = isAIContentAuthor(content);
  const rendersRealBlockquote =
    contentIsAIAuthored &&
    AI_REAL_BLOCKQUOTE_MARKDOWN_REGEX.test(descriptionText);
  if (rendersRealBlockquote) {
    // A single source line still renders inside <blockquote> with default 1em
    // margins above and below. Source-line boundaries therefore cannot bound
    // its height; use the same max-height that RichText itself enforces.
    return clampBound;
  }

  const listLineRegex = contentIsAIAuthored
    ? AI_REAL_LIST_LINE_REGEX
    : HUMAN_REAL_LIST_LINE_REGEX;
  const sourceLines = descriptionText.split(/\r?\n/);
  const rendersRealListBlocks = sourceLines.some((line) =>
    listLineRegex.test(line)
  );
  if (!rendersRealListBlocks) {
    // Escaped '-'/'+' bullets and '>' quotes render as flat lines, and blank
    // paragraph-break lines are already counted as full lines by the line
    // model (over-covering the 1em p + p margin).
    return plainHeight;
  }

  const charsPerLine = PLAIN_TEXT_PREVIEW_LAYOUT.charsPerLine[axis];
  const indentedTextLines = sourceLines.reduce((count, rawLine) => {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    const lineWidth = listLineRegex.test(rawLine)
      ? charsPerLine - LIST_ITEM_INDENT_CH
      : charsPerLine;
    return count + Math.max(1, Math.ceil(line.length / lineWidth));
  }, 0);
  const blockBoundaries = Math.max(
    0,
    sourceLines.filter((line) => line.trim()).length - 1
  );

  return Math.min(
    clampBound,
    (indentedTextLines + blockBoundaries + wrapSafetyLines) *
      descriptionLineHeight
  );
}

function getSubjectDescriptionMaxLines(size: FeedCardSize) {
  if (isSubjectDescriptionBudgetedSize(size)) {
    return getSubjectDescriptionLineBudget({
      axis: 'desktop',
      content: {},
      hasDescriptionText: true,
      hasSecretAnswer: false,
      hasSecretAnswerText: false,
      hasSecretAttachment: false,
      hasTitle: false,
      secretMaxLines: 0,
      size
    });
  }

  if (size === 'subject-rich-embed') {
    return 3;
  }

  if (size === 'subject-comment-embed') {
    return 3;
  }

  if (size === 'rich-embed') {
    return 5;
  }

  if (size === 'rich-image-compact' || size === 'rich-embed-compact') {
    return 3;
  }

  if (size === 'subject-media') {
    return 5;
  }

  if (size === 'subject-minimal') {
    return 3;
  }

  if (size === 'compact') {
    return 2;
  }

  return 5;
}

function getSubjectDescriptionLineBudget({
  axis,
  content,
  hasDescriptionText,
  hasSecretAnswer,
  hasSecretAnswerText,
  hasSecretAttachment,
  hasTitle,
  secretMaxLines,
  size
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  hasDescriptionText: boolean;
  hasSecretAnswer: boolean;
  hasSecretAnswerText: boolean;
  hasSecretAttachment: boolean;
  hasTitle: boolean;
  secretMaxLines: number;
  size: FeedCardSize;
}) {
  const maxLines = getSubjectDescriptionMaxLineCap({
    axis,
    content,
    size
  });

  if (!hasDescriptionText || !isSubjectDescriptionBudgetedSize(size)) {
    return maxLines;
  }

  const layout = getSubjectPreviewLayout({ content, size });
  const renderedChildrenCount = [
    hasTitle,
    hasDescriptionText,
    hasSecretAnswer
  ].filter(Boolean).length;
  const gapHeight = Math.max(0, renderedChildrenCount - 1) * layout.gap;
  const secretAnswerOverflowBuffer =
    axis === 'desktop' && hasDescriptionText && hasSecretAnswer
      ? layout.descriptionLineHeight[axis] * 1.45
      : 0;
  const occupiedHeight =
    layout.previewPaddingY +
    gapHeight +
    secretAnswerOverflowBuffer +
    (hasTitle
      ? getSubjectTitleHeight({
          axis,
          content,
          size,
          title: content?.title
        })
      : 0) +
    (hasSecretAnswer
      ? getSubjectSecretAnswerHeight({
          hasSecretAnswerText,
          hasSecretAttachment,
          secretMaxLines
        })
      : 0);
  const panelHeight =
    PANEL_HEIGHT_REM[size]?.[axis] ?? PANEL_HEIGHT_REM['subject-tall'][axis];
  const availableDescriptionHeight = panelHeight - occupiedHeight;
  const descriptionLines = Math.floor(
    availableDescriptionHeight / layout.descriptionLineHeight[axis]
  );

  return Math.min(
    maxLines,
    Math.max(layout.minDescriptionLines, descriptionLines)
  );
}

function getSubjectDescriptionMaxLineCap({
  axis,
  content,
  size
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  size: FeedCardSize;
}) {
  if (!isSubjectDescriptionBudgetedSize(size)) {
    return getSubjectNonTallDescriptionMaxLines(size);
  }

  const layout = getSubjectPreviewLayout({ content, size });
  const panelHeight =
    PANEL_HEIGHT_REM[size]?.[axis] ?? PANEL_HEIGHT_REM['subject-tall'][axis];
  return Math.max(
    layout.minDescriptionLines,
    Math.floor(
      (panelHeight - layout.previewPaddingY) /
        layout.descriptionLineHeight[axis]
    )
  );
}

function isSubjectDescriptionBudgetedSize(size: FeedCardSize) {
  return (
    size === 'subject-root' ||
    size === 'subject-root-text' ||
    size === 'subject-secret-media' ||
    size === 'subject-secret-compact' ||
    size === 'subject-secret-preview' ||
    size === 'subject-tall' ||
    size === 'standard'
  );
}

function getSubjectNonTallDescriptionMaxLines(size: FeedCardSize) {
  if (size === 'subject-rich-embed') {
    return 3;
  }

  if (size === 'subject-comment-embed') {
    return 3;
  }

  if (size === 'rich-embed') {
    return 5;
  }

  if (size === 'rich-image-compact' || size === 'rich-embed-compact') {
    return 3;
  }

  if (size === 'subject-media') {
    return 5;
  }

  if (size === 'subject-minimal') {
    return 3;
  }

  if (size === 'compact') {
    return 2;
  }

  return 5;
}

function getSubjectTitleHeight({
  axis,
  content,
  size,
  title
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  size: FeedCardSize;
  title: any;
}) {
  const layout = getSubjectPreviewLayout({ content, size });
  const titleLines = estimatePreviewLineCount({
    charsPerLine: layout.titleCharsPerLine[axis],
    maxLines: layout.titleMaxLines,
    value: title
  });

  return (
    titleLines * layout.titleLineHeight[axis] + layout.titlePaddingBottom[axis]
  );
}

function getSubjectPreviewLayout({
  content,
  size
}: {
  content: any;
  size: FeedCardSize;
}) {
  const useAttachedRootLayout =
    hasAttachedRootContent(content) &&
    (size === 'standard' ||
      size === 'subject-secret-media' ||
      size === 'subject-secret-fit');

  if (
    size === 'subject-root' ||
    size === 'subject-root-text' ||
    useAttachedRootLayout
  ) {
    return SUBJECT_ROOT_PREVIEW_LAYOUT_REM;
  }

  return SUBJECT_PREVIEW_LAYOUT_REM;
}

function getSubjectSecretAnswerHeight({
  hasSecretAnswerText,
  hasSecretAttachment,
  secretMaxLines
}: {
  hasSecretAnswerText: boolean;
  hasSecretAttachment: boolean;
  secretMaxLines: number;
}) {
  const layout = SUBJECT_PREVIEW_LAYOUT_REM;
  const textHeight = hasSecretAnswerText
    ? layout.secretPaddingY + secretMaxLines * layout.secretLineHeight
    : 0;

  // Text + attachment renders the --has-attachment grid: the 5.4rem thumbnail
  // sits beside the text, so the box is padding + whichever column is taller.
  if (hasSecretAttachment && hasSecretAnswerText) {
    return Math.max(
      layout.secretPaddingY + layout.attachmentThumbHeight,
      textHeight
    );
  }

  // Attachment with no text renders the tall --attachment-only box.
  if (hasSecretAttachment) {
    return layout.attachmentOnlySecretMinHeight;
  }

  return Math.max(layout.secretMinHeight, textHeight);
}

function getSubjectSecretAnswerMaxLines({
  axis,
  content,
  hasSecretAnswerText
}: {
  axis: FeedCardLayoutAxis;
  content: any;
  hasSecretAnswerText: boolean;
}) {
  if (!hasSecretAnswerText) {
    return 0;
  }

  return estimatePreviewLineCount({
    charsPerLine: axis === 'desktop' ? 54 : 30,
    maxLines: SUBJECT_PREVIEW_LAYOUT_REM.secretMaxLines,
    value: content?.secretAnswer
  });
}

function getSubjectDescriptionPreviewLineCount({
  axis,
  content
}: {
  axis: FeedCardLayoutAxis;
  content: any;
}) {
  return estimatePreviewLineCount({
    charsPerLine: PLAIN_TEXT_PREVIEW_LAYOUT.charsPerLine[axis],
    maxLines: Number.MAX_SAFE_INTEGER,
    value: content?.description || content?.content || ''
  });
}

function getPlainTextLength(content: any) {
  return getPlainTextValue(content).length;
}

function getPlainTextValue(content: any) {
  return getPlainTextValueLengthSource(
    content?.content ||
      content?.description ||
      content?.answer ||
      content?.body ||
      content?.title ||
      ''
  );
}

function getSubjectDescriptionTextLength(content: any) {
  return getPlainTextValueLength(
    content?.description || content?.content || ''
  );
}

function getPlainTextValueLength(value: any) {
  return getPlainTextValueLengthSource(value).length;
}

function getPlainTextValueLengthSource(value: any) {
  return removeMarkdownImageEmbeds(String(value || '')).trim();
}

function isCompactPlainTextPreview(content: any) {
  if (content?.title || content?.filePath) return false;

  const text = getPlainTextValue(content);
  return (
    estimatePreviewLineCount({
      charsPerLine: PLAIN_TEXT_PREVIEW_LAYOUT.charsPerLine.desktop,
      maxLines: Number.MAX_SAFE_INTEGER,
      value: text
    }) <= PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines.desktop &&
    estimatePreviewLineCount({
      charsPerLine: PLAIN_TEXT_PREVIEW_LAYOUT.charsPerLine.mobile,
      maxLines: Number.MAX_SAFE_INTEGER,
      value: text
    }) <= PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines.mobile
  );
}

function isDesktopCompactPlainTextPreview(content: any) {
  if (content?.title || content?.filePath) return false;

  return (
    estimatePreviewLineCount({
      charsPerLine: PLAIN_TEXT_PREVIEW_LAYOUT.compactDesktopCharsPerLine,
      maxLines: Number.MAX_SAFE_INTEGER,
      value: getPlainTextValue(content)
    }) <= PLAIN_TEXT_PREVIEW_LAYOUT.compactMaxLines.desktop
  );
}

function isTargetCommentCompact(targetComment: any) {
  const content = String(targetComment?.content || '');
  const embedPreview = getMarkdownImageEmbedPreview(content);
  const textWithoutEmbeds = embedPreview
    ? removeMarkdownImageEmbeds(content)
    : content;

  return (
    !textWithoutEmbeds.trim() &&
    Boolean(targetComment?.filePath || embedPreview)
  );
}

function isTargetCommentTileEmbed(embed: MarkdownImageEmbed) {
  const internalInfo = getInternalEmbedPreviewInfo(embed.src);
  if (internalInfo) {
    return internalInfo.kind !== 'comment';
  }
  if (embed.type === 'youtube') {
    return true;
  }
  // Matches CompactCommentEmbedPreview's getMarkdownMediaType image check:
  // external links without an image extension render as a reference line,
  // not a media tile.
  return /\.(apng|avif|gif|hei[cf]|jpe?g|png|webp|svg)(\?|#|$)/i.test(embed.src);
}

function getFirstTargetCommentTileEmbed(targetComment: any) {
  if (
    targetComment?.filePath ||
    targetComment?.actualFilePath ||
    targetComment?.thumbUrl
  ) {
    return null;
  }
  const embeds = getMarkdownImageEmbeds(
    String(targetComment?.content || '')
  ).slice(0, 3);
  return embeds.find(isTargetCommentTileEmbed) || null;
}

function hasTargetCommentMedia(targetComment: any) {
  return Boolean(
    targetComment?.filePath ||
    targetComment?.actualFilePath ||
    targetComment?.thumbUrl ||
    getFirstTargetCommentTileEmbed(targetComment)
  );
}

function hasTargetCommentBuildEmbed(targetComment: any) {
  const embedPreview = getFirstTargetCommentTileEmbed(targetComment);
  return Boolean(
    embedPreview &&
    getInternalEmbedPreviewInfo(embedPreview.src)?.kind === 'build'
  );
}

function hasTargetCommentRichMediaEmbed(targetComment: any) {
  const embedPreview = getFirstTargetCommentTileEmbed(targetComment);
  const kind = embedPreview
    ? getInternalEmbedPreviewInfo(embedPreview.src)?.kind
    : undefined;
  return Boolean(
    kind &&
    kind !== 'build' &&
    kind !== 'wand' &&
    kind !== 'video' &&
    kind !== 'comment'
  );
}

function getMarkdownImageEmbeds(text: string): MarkdownImageEmbed[] {
  if (!text) {
    return [];
  }

  return Array.from(
    embedStandalonePreviewLinks(text).matchAll(
      /!\[([^\]]*)\]\(([^)\s]+)(?:\s+['"][^'"]*['"])?\)/g
    )
  ).map((match) => {
    const src = match[2]?.trim() || '';

    return {
      alt: match[1]?.trim() || '',
      src,
      type: getMarkdownEmbedType(src)
    };
  });
}

function getMarkdownEmbedType(src: string): MarkdownImageEmbed['type'] {
  if (!src) {
    return 'unknown';
  }

  if (isYouTubeVideoUrl(src)) {
    return 'youtube';
  }

  if (isInternalEmbedSrc(src)) {
    return 'internal';
  }

  return 'image';
}

function isInternalEmbedSrc(src: string) {
  // an app's own address (lumine.app or a bare custom domain) is its card, never an image
  if (isLumineAppHostLink(src) || parseAppDomainEmbedLink(src)) {
    return true;
  }

  const internalHostRegex =
    /^(https?:\/\/(?:www\.)?|www\.)(twin-kle\.com|twinkle\.network|localhost:3000)/;

  if (internalHostRegex.test(src)) {
    return true;
  }

  try {
    const url = new URL(src, window.location.origin);
    return (
      url.hostname === window.location.hostname && url.pathname.startsWith('/')
    );
  } catch {
    return src.startsWith('/');
  }
}
