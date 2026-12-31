import React, { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { currentTimes } from '~/constants/state';
import Modal from '~/components/Modal';
import VideoFrame from '~/components/VideoFrame';
import useStream from '~/components/VideoPlayer/useStream';
import usePreview, {
  SoundButton,
  videoTimeKey
} from '~/components/VideoFrame/usePreview';
import { useContentContext } from '~/contexts';
import ContentFileViewer from '~/components/ContentFileViewer';
import Embedly from '~/components/Embedly';
import Icon from '~/components/Icon';
import { LINK_PREVIEW_FALLBACK_IMAGE } from '~/components/LinkPreviewImage';
import VideoThumbImage from '~/components/VideoThumbImage';
import { buildAttachmentUrl } from '~/helpers/attachmentHelpers';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import type { WideSubjectMediaDescriptor } from './wideSubjectMedia';

export default function SubjectMediaPreview({
  className,
  descriptor,
  subject,
  subjectId,
  userId
}: {
  className: string;
  descriptor: WideSubjectMediaDescriptor;
  subject: any;
  subjectId: number;
  userId: number;
}) {
  if (descriptor.kind === 'attachment') {
    return (
      <AttachmentSurface
        className={className}
        source={{ ...subject, filePath: descriptor.filePath }}
        sourceContentId={subjectId}
        sourceContentType="subject"
        userId={userId}
      />
    );
  }

  if (descriptor.kind === 'videoRoot') {
    return (
      <div className={className} data-subject-media-kind="video-root">
        <VideoThumbImage
          noPaddingBottom
          rewardLevel={descriptor.rewardLevel}
          src={`https://img.youtube.com/vi/${descriptor.videoCode}/mqdefault.jpg`}
          videoId={descriptor.videoId}
        />
      </div>
    );
  }

  return (
    <div className={className} data-subject-media-kind="url-root">
      <Embedly
        contentId={descriptor.urlId}
        contentType="url"
        defaultActualDescription={descriptor.actualDescription}
        defaultActualTitle={descriptor.actualTitle}
        defaultSiteUrl={descriptor.siteUrl}
        defaultThumbUrl={descriptor.thumbUrl || LINK_PREVIEW_FALLBACK_IMAGE}
        extractedUrl={descriptor.url}
        imageOnly
        noLink
      />
    </div>
  );
}

export function AttachmentSurface({
  className,
  source: snapshot,
  previewVideo = false,
  isSecretAttachment = false,
  sourceContentId,
  sourceContentType,
  userId
}: {
  className: string;
  source: any;
  previewVideo?: boolean;
  isSecretAttachment?: boolean;
  sourceContentId: number;
  sourceContentType: string;
  userId: number;
}) {
  // Feed and embedded cards can hold an older snapshot even while open.
  const live = useContentContext(
    (v) => v.state[sourceContentType + sourceContentId]
  );
  const source =
    !isSecretAttachment && live?.filePath && live.fileName
      ? {
          ...snapshot,
          filePath: live.filePath,
          fileName: live.fileName,
          fileSize: live.fileSize,
          thumbUrl: live.thumbUrl
        }
      : snapshot;
  // a higher-level recommender locks Change Image on the attachment
  const attachmentLocked = useRecommenderProtection({
    contentType: sourceContentType,
    maxRecommenderLevel: source?.maxRecommenderLevel,
    recommendations: source?.recommendations,
    ownerId: source?.uploader?.id
  });
  const filePath = source?.filePath || source?.actualFilePath || '';
  const fileName = getAttachmentSurfaceFileName(source, filePath);
  const { extension, fileType } = getFileInfoFromFileName(fileName);
  if (fileType === 'video') {
    return (
      <div className={className} data-attachment-preview-kind={fileType}>
        <VideoAttachmentPreview
          key={filePath + fileName}
          previewVideo={previewVideo}
          contentType={sourceContentType}
          contentId={sourceContentId}
          secret={isSecretAttachment}
          fileName={fileName}
          title={source?.title}
          src={buildAttachmentUrl({
            filePath,
            fileName,
            contentType: sourceContentType
          })}
          thumbUrl={source?.thumbUrl}
        />
      </div>
    );
  }

  const canPreviewInline = fileType === 'image' || Boolean(source?.thumbUrl);

  return (
    <div className={className} data-attachment-preview-kind={fileType}>
      {canPreviewInline ? (
        <ContentFileViewer
          compactMode
          isThumb={fileType !== 'image'}
          contentId={sourceContentId}
          contentType={sourceContentType}
          fileName={fileName}
          filePath={filePath}
          fileSize={source?.fileSize}
          fillPreview={fileType === 'image'}
          fillUnavailablePreview
          previewObjectFit={fileType === 'image' ? 'contain' : undefined}
          thumbUrl={source?.thumbUrl}
          userIsUploader={Number(source?.uploader?.id || 0) === userId}
          attachmentLocked={attachmentLocked}
          videoHeight="100%"
          thumbHeight="100%"
        />
      ) : (
        <AttachmentCard
          extension={extension}
          fileName={fileName}
          fileSize={source?.fileSize}
          fileType={fileType}
        />
      )}
    </div>
  );
}

function getAttachmentSurfaceFileName(source: any, filePath: string) {
  const fileName = source?.fileName || source?.actualFileName;
  if (fileName) return String(fileName);

  const pathName = String(filePath || '')
    .split('?')[0]
    .split('#')[0];
  const pathFileName = pathName.split('/').filter(Boolean).pop() || '';
  try {
    return decodeURIComponent(pathFileName);
  } catch {
    return pathFileName;
  }
}

export function AttachmentCard({
  extension,
  fileName,
  fileSize,
  fileType
}: {
  extension: string;
  fileName: string;
  fileSize?: number | string;
  fileType: string;
}) {
  const kindLabel = getAttachmentKindLabel({ extension, fileType });
  const sizeLabel = formatAttachmentFileSize(fileSize);

  return (
    <div className="home-feed-card__attachment-card">
      <div className="home-feed-card__attachment-card-icon">
        <Icon icon={getAttachmentIcon(fileType)} />
      </div>
      <div className="home-feed-card__attachment-card-copy">
        <span>{kindLabel}</span>
        <strong title={fileName}>{fileName || 'Attached file'}</strong>
        {sizeLabel ? <small>{sizeLabel}</small> : null}
      </div>
      <span className="home-feed-card__attachment-card-extension">
        {extension ? extension.toUpperCase() : 'FILE'}
      </span>
    </div>
  );
}

function VideoAttachmentPreview({
  previewVideo,
  contentType,
  contentId,
  secret,
  fileName,
  title,
  src,
  thumbUrl
}: {
  fileName: string;
  title?: string;
  src: string;
  previewVideo: boolean;
  contentType: string;
  contentId: number;
  secret: boolean;
  thumbUrl?: string;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [open, setOpen] = useState(false);
  const preview = usePreview(frame, video, src, previewVideo && !open, true);
  const timeKey = videoTimeKey(contentType, contentId, src, secret);
  return (
    <div ref={frame} className="home-feed-card__video-attachment">
      {thumbUrl ? (
        <img
          alt={fileName ? `${fileName} video preview` : 'Video preview'}
          loading="lazy"
          src={thumbUrl}
        />
      ) : (
        <video src={src} muted playsInline preload="metadata" />
      )}
      {preview.chosen && (
        <FeedVideo
          video={video}
          src={src}
          ready={preview.ready}
          timeKey={timeKey}
          fail={preview.fail}
        />
      )}
      {previewVideo && (
        <SoundButton
          muted={preview.ready ? true : undefined}
          label="Watch video"
          onTap={() => {
            if (video.current?.currentTime)
              currentTimes[timeKey] = video.current.currentTime;
            // Mounted within the tap: phones only allow sound that way.
            flushSync(() => setOpen(true));
          }}
        />
      )}
      {open && (
        <Modal
          isOpen
          size="xl"
          title={title}
          aria-label={title || 'Video'}
          bodyPadding={0}
          onClose={() => setOpen(false)}
        >
          <VideoFrame
            startNow
            src={src}
            posterUrl={thumbUrl}
            initialTime={currentTimes[timeKey] || 0}
            maxHeight="calc(100dvh - 12rem)"
            mobileMaxHeight="calc(100dvh - 14rem)"
            onProgress={(time) => {
              if (time > 0) currentTimes[timeKey] = time;
            }}
          />
        </Modal>
      )}
      {/* Rendered as a span on purpose: the wide subject media column fills
          every nested div (WideSubjectEmbedPreview's
          `.home-feed-card__target-media-wrap > div > div` helper) to 100% x
          100%, which turned this badge into a full-tile oval. A span escapes
          that helper and keeps its own fixed size. No file-name overlay: the
          stored fileName is the upload's generated name, not a title. */}
      {!preview.ready && (
        <span
          aria-hidden="true"
          className="home-feed-card__video-attachment-play"
        >
          <Icon icon="play" />
        </span>
      )}
    </div>
  );
}

function FeedVideo({
  video,
  src,
  ready,
  timeKey,
  fail
}: {
  video: React.RefObject<HTMLVideoElement | null>;
  src: string;
  ready: boolean;
  timeKey: string;
  fail: () => void;
}) {
  React.useLayoutEffect(() => {
    const element = video.current!;
    element.currentTime = currentTimes[timeKey] || 0;
    return () => {
      if (element.currentTime) currentTimes[timeKey] = element.currentTime;
    };
  }, [video, timeKey]);
  const { videoSrc, fallback } = useStream(video, src, false, true);
  return (
    <video
      ref={video}
      src={videoSrc}
      playsInline
      preload="none"
      disableRemotePlayback
      style={{
        position: 'absolute',
        inset: 0,
        objectFit: 'contain',
        opacity: ready ? 1 : 0
      }}
      onTimeUpdate={(e) => {
        currentTimes[timeKey] = e.currentTarget.currentTime;
      }}
      onError={() => (fallback.current ? fallback.current() : fail())}
    />
  );
}

function getAttachmentIcon(fileType: string) {
  if (fileType === 'image') return 'file-image';
  if (fileType === 'video') return 'file-video';
  if (fileType === 'audio') return 'file-audio';
  if (fileType === 'pdf') return 'file-pdf';
  if (fileType === 'archive') return 'file-archive';
  if (fileType === 'word') return 'file-word';
  return 'file';
}

function getAttachmentKindLabel({
  extension,
  fileType
}: {
  extension: string;
  fileType: string;
}) {
  if (['heic', 'heif'].includes(extension)) return 'Image file';
  if (fileType === 'image') return 'Image';
  if (fileType === 'video') return 'Video';
  if (fileType === 'audio') return 'Audio';
  if (fileType === 'pdf') return 'PDF';
  if (fileType === 'archive') return 'Archive';
  if (fileType === 'word') return 'Document';
  return 'File';
}

function formatAttachmentFileSize(fileSize?: number | string) {
  const bytes = Number(fileSize || 0);
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
