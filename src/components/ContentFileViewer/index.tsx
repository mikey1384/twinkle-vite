import React, { useMemo } from 'react';
import FileInfo from './FileInfo';
import ImagePreview from './ImagePreview';
import MediaPlayer from './MediaPlayer';
import PostVideo from './PostVideo';
import VideoThumb from './VideoThumb';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Color } from '~/constants/css';
import { getFileInfoFromFileName } from '~/helpers/stringHelpers';
import { buildAttachmentUrl } from '~/helpers/attachmentHelpers';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export default function ContentFileViewer({
  className,
  compactMode = false,
  contentId,
  contentType,
  isSecretAttachment,
  isThumb,
  filePath,
  fileName,
  fileSize,
  disableImageModal,
  fillUnavailablePreview,
  fillPreview,
  framedImage,
  userIsUploader,
  attachmentLocked,
  onMediaPause = () => null,
  onMediaPlay = () => null,
  previewObjectFit,
  style,
  theme,
  thumbHeight,
  thumbUrl,
  videoHeight,
  videoMaxHeight,
  modalOverModal
}: {
  className?: string;
  compactMode?: boolean;
  contentId?: number;
  contentType: string;
  isSecretAttachment?: boolean;
  isThumb?: boolean;
  filePath: string;
  fileName?: string;
  fileSize?: string | number;
  disableImageModal?: boolean;
  fillUnavailablePreview?: boolean;
  fillPreview?: boolean;
  framedImage?: boolean;
  userIsUploader?: boolean;
  // protected by a higher-level recommender: no Change Image
  attachmentLocked?: boolean;
  onMediaPause?: () => void;
  onMediaPlay?: () => void;
  previewObjectFit?: React.CSSProperties['objectFit'];
  style?: React.CSSProperties;
  theme?: string;
  thumbHeight?: string;
  thumbUrl?: string;
  videoHeight?: string;
  videoMaxHeight?: string;
  modalOverModal?: boolean;
}) {
  const { color: linkColor } = useRoleColor('link', {
    themeName: theme,
    fallback: 'logoBlue'
  });
  const isDisplayedOnHome = useMemo(
    () => contentType === 'subject' || contentType === 'comment',
    [contentType]
  );
  const { fileType } = useMemo(
    () => getFileInfoFromFileName(fileName || ''),
    [fileName]
  );
  const src = useMemo(() => {
    return buildAttachmentUrl({
      filePath,
      fileName,
      contentType
    });
  }, [contentType, fileName, filePath]);

  return (
    <ErrorBoundary componentPath="ContentFileViewer/index">
      <div
        className={className}
        style={{
          width: '100%',
          padding:
            contentType !== 'chat' &&
            !['image', 'video', 'audio'].includes(fileType)
              ? '1rem'
              : '',
          backgroundColor: isThumb ? Color.whiteGray() : '',
          ...style
        }}
        data-modal-over-modal={modalOverModal ? 'true' : undefined}
      >
        {fileType === 'image' ? (
          <ErrorBoundary componentPath="ContentFileViewer/ImagePreview">
            <ImagePreview
              compactMode={compactMode}
              isThumb={isThumb}
              userIsUploader={userIsUploader}
              src={thumbUrl || src}
              originalSrc={src}
              fileName={fileName || ''}
              contentType={contentType}
              contentId={contentId}
              disableImageModal={disableImageModal}
              fillPreview={fillPreview}
              framed={framedImage}
              fillUnavailablePreview={fillUnavailablePreview}
              previewObjectFit={previewObjectFit}
              isReplaceable={
                ['subject', 'comment'].includes(contentType) && !isThumb
              }
              attachmentLocked={attachmentLocked}
            />
          </ErrorBoundary>
        ) : fileType === 'video' && isDisplayedOnHome ? (
          <ErrorBoundary componentPath="ContentFileViewer/PostVideo">
            {isThumb ? (
              <VideoThumb
                key={src}
                height={thumbHeight}
                src={src}
                theme={theme}
                thumbUrl={thumbUrl}
              />
            ) : (
              <PostVideo
                key={src}
                filePath={filePath}
                compact={compactMode}
                contentId={contentId || 0}
                contentType={contentType}
                isSecretAttachment={isSecretAttachment}
                maxHeight={videoMaxHeight}
                onPlay={onMediaPlay}
                onPause={onMediaPause}
                src={src}
                theme={theme}
                thumbUrl={thumbUrl}
                userIsUploader={userIsUploader}
              />
            )}
          </ErrorBoundary>
        ) : fileType === 'video' || (fileType === 'audio' && !isThumb) ? (
          <div
            style={{
              width: '100%',
              display: 'flex',
              justifyContent: 'center',
              flexDirection: 'column'
            }}
          >
            {!isThumb && (
              <div
                style={{
                  width: '100%',
                  padding: isDisplayedOnHome ? '0 1rem 0 1rem' : ''
                }}
              >
                <div
                  style={{
                    maxWidth: '100%',
                    textOverflow: 'ellipsis',
                    overflow: 'hidden'
                  }}
                >
                  <a
                    style={{
                      fontWeight: 'bold',
                      color: linkColor,
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical'
                    }}
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {fileName}
                  </a>
                </div>
              </div>
            )}
            <ErrorBoundary componentPath="ContentFileViewer/MediaPlayer">
              <MediaPlayer
                contentId={contentId || 0}
                contentType={contentType}
                fileType={fileType}
                isThumb={isThumb || false}
                isSecretAttachment={isSecretAttachment || false}
                onPlay={onMediaPlay}
                onPause={onMediaPause}
                src={src}
                thumbUrl={thumbUrl || ''}
                userIsUploader={userIsUploader}
                thumbHeight={thumbHeight}
                videoHeight={videoHeight}
              />
            </ErrorBoundary>
          </div>
        ) : (
          <ErrorBoundary componentPath="ContentFileViewer/FileInfo">
            <FileInfo
              isThumb={isThumb}
              fileName={fileName || ''}
              fileType={fileType}
              fileSize={fileSize || 0}
              theme={theme}
              src={src}
            />
          </ErrorBoundary>
        )}
      </div>
    </ErrorBoundary>
  );
}
