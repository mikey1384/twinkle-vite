import { getMarkdownPreviewPlainText } from '~/helpers/markdownPreviewText';
import { resolveLinkPreviewImageSrc } from '~/helpers/linkPreviewImage';

const IMAGE_EXTENSIONS = new Set([
  'apng',
  'avif',
  'jpg',
  'png',
  'jpeg',
  'bmp',
  'gif',
  'webp',
  'svg',
  'heic',
  'heif'
]);

const VIDEO_EXTENSIONS = new Set([
  'wmv',
  'mov',
  'mp4',
  '3gp',
  'ogg',
  'ogv',
  'webm',
  'm4v',
  'avi',
  'mkv'
]);

function getAttachmentMediaType(fileName: unknown): 'image' | 'video' | '' {
  if (typeof fileName !== 'string') return '';
  const dot = fileName.lastIndexOf('.');
  if (dot <= 0 || dot >= fileName.length - 1) return '';
  const ext = fileName.slice(dot + 1).toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (VIDEO_EXTENSIONS.has(ext)) return 'video';
  return '';
}

export interface FeaturedThumbnail {
  kind: 'image' | 'video';
  src: string;
  alt: string;
}

export interface FeaturedThumbnailOptions {
  buildAttachmentUrl?: (args: {
    filePath?: string;
    fileName?: string;
    contentType: string;
  }) => string;
  cloudFrontUrl?: string;
}

export function getFeaturedExpandLabel(totalCount: number): string {
  const count = Math.floor(Number(totalCount) || 0);
  return count > 0 ? `Show all ${count} featured` : 'Show more';
}

export function mergeFeaturedContentState(item: any, contentState: any): any {
  if (!item) return item;
  if (contentState?.isDeleted || contentState?.notFound) {
    return {
      ...item,
      isDeleted: Boolean(contentState.isDeleted || item.isDeleted),
      notFound: Boolean(contentState.notFound || item.notFound)
    };
  }
  if (!contentState?.loaded) {
    return item;
  }

  const merged: any = { ...item, ...contentState };

  if (contentState.rootObj?.id) {
    merged.rootObj = item.rootObj?.id
      ? { ...item.rootObj, ...contentState.rootObj }
      : contentState.rootObj;
  } else if (item.rootObj) {
    merged.rootObj = item.rootObj;
  }

  if (!contentState.targetObj && item.targetObj) {
    merged.targetObj = item.targetObj;
  }

  if (
    (!Array.isArray(contentState.likes) || contentState.likes.length === 0) &&
    Array.isArray(item.likes) &&
    item.likes.length > 0
  ) {
    merged.likes = item.likes;
  }

  if (contentState.numComments == null && item.numComments != null) {
    merged.numComments = item.numComments;
  }

  if (!contentState.uploader?.username && item.uploader?.username) {
    merged.uploader = item.uploader;
  }

  return merged;
}

export function getFeaturedSubjectExcerpt(description: unknown): string {
  return getMarkdownPreviewPlainText(description);
}

export function getFeaturedSubjectCounts(subject: any): {
  likeCount: number;
  replyCount: number;
} {
  const likeCount = Array.isArray(subject?.likes)
    ? subject.likes.length
    : Math.max(0, Number(subject?.numLikes || 0));
  const replyCount = Math.max(
    0,
    Number(subject?.numComments ?? subject?.commentCount ?? 0)
  );
  return { likeCount, replyCount };
}

export function getFeaturedCommentPreview(comment: any): string {
  if (comment?.secretHidden) return '';
  return getMarkdownPreviewPlainText(comment?.content);
}

export function getFeaturedThumbnail(
  item: any,
  viewerUserId?: number | null,
  options: FeaturedThumbnailOptions = {}
): FeaturedThumbnail | null {
  if (!item || item.secretHidden) return null;

  const isComment = item.contentType === 'comment';
  const contentType = isComment ? 'comment' : 'subject';

  if (item.filePath && viewerUserId) {
    const fileType = getAttachmentMediaType(item.fileName);
    if (fileType === 'image') {
      const src =
        item.thumbUrl ||
        options.buildAttachmentUrl?.({
          filePath: item.filePath,
          fileName: item.fileName,
          contentType
        }) ||
        '';
      if (src) {
        return {
          kind: 'image',
          src,
          alt: String(item.fileName || item.title || 'Attachment')
        };
      }
    }
    if (fileType === 'video' && item.thumbUrl) {
      return {
        kind: 'video',
        src: item.thumbUrl,
        alt: String(item.fileName || item.title || 'Video attachment')
      };
    }
  }

  if (!isComment && item.rootObj?.id) {
    const root = item.rootObj;
    const rootType = root.contentType || item.rootType;
    if (rootType === 'video' && root.content) {
      return {
        kind: 'video',
        src: `https://img.youtube.com/vi/${root.content}/mqdefault.jpg`,
        alt: String(root.title || item.title || 'Video')
      };
    }
    if (rootType === 'url' && root.thumbUrl) {
      const src = resolveLinkPreviewImageSrc({
        src: root.thumbUrl,
        fallbackSrc: '',
        cloudFrontUrl: options.cloudFrontUrl || ''
      });
      if (src) {
        return {
          kind: 'image',
          src,
          alt: String(root.actualTitle || root.title || item.title || 'Link')
        };
      }
    }
  }

  return null;
}

export function getFeaturedAttachmentLabel(
  item: any,
  viewerUserId?: number | null,
  options: FeaturedThumbnailOptions = {}
): string | null {
  if (!item || item.secretHidden || !item.filePath || !viewerUserId) {
    return null;
  }
  if (getFeaturedThumbnail(item, viewerUserId, options)) {
    return null;
  }
  return String(item.fileName || 'Attachment').trim() || 'Attachment';
}
