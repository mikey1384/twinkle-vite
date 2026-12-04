import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import CloseButton from '~/components/Buttons/CloseButton';
import ErrorBoundary from '~/components/ErrorBoundary';
import ExtractedThumb from '~/components/ExtractedThumb';
import FileIcon from '~/components/FileIcon';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import WebsiteContent from './WebsiteContent';
import FileContent from '~/components/FileContent';
import useImageThumbnailTouchDrag from '~/helpers/hooks/useImageThumbnailTouchDrag';
import { Color } from '~/constants/css';
import { Attachment as AttachmentType } from '~/types';

const compactRowClass = css`
  display: flex;
  align-items: center;
  gap: calc(9 * var(--px));
  min-width: 0;
  max-width: 100%;
`;

const compactTileClass = css`
  position: relative;
  width: var(--input-attachment-size, calc(56 * var(--px)));
  height: var(--input-attachment-size, calc(56 * var(--px)));
  border-radius: calc(10 * var(--px));
  border: 1px solid #cbd5e1;
  background: #f8fafc;
  color: #334155;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
`;

const compactMediaClass = css`
  width: 100%;
  height: 100%;
  border-radius: inherit;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
`;

const compactRemoveBtnClass = css`
  position: absolute;
  top: calc(-6 * var(--px));
  right: calc(-6 * var(--px));
  z-index: 2;
  width: calc(20 * var(--px));
  height: calc(20 * var(--px));
  border-radius: 50%;
  border: 2px solid #ffffff;
  background: #334155;
  color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: calc(10 * var(--px));
  cursor: pointer;
  padding: 0;
  line-height: 1;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;

  &::after {
    content: '';
    position: absolute;
    inset: calc(-6 * var(--px));
  }

  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }

  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: #0f172a;
    }
  }
`;

const compactMetaClass = css`
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: calc(1.5 * var(--px));
  font-size: calc(12 * var(--px));
  color: #64748b;

  strong {
    display: block;
    color: #1e293b;
    font-size: calc(12.5 * var(--px));
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

export default function Attachment({
  attachment,
  attachment: { contentType = 'file', fileType },
  compactTile = false,
  onClose,
  onDragStart,
  onDragEnd,
  onDragEmbed,
  embedUploading,
  onThumbnailLoad,
  style
}: {
  attachment: AttachmentType;
  compactTile?: boolean;
  onClose: () => void;
  onDragStart?: (event: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd?: (event: React.DragEvent<HTMLDivElement>) => void;
  // Called when the thumbnail is dropped onto the text area via touch drag.
  onDragEmbed?: () => void;
  embedUploading?: boolean;
  onThumbnailLoad?: (data: {
    thumbnails: string[];
    selectedIndex: number;
  }) => void;
  style?: React.CSSProperties;
}) {
  const [compactVideoSrc, setCompactVideoSrc] = useState('');

  useEffect(() => {
    if (!compactTile || contentType !== 'file' || fileType !== 'video' || !attachment.file) {
      setCompactVideoSrc('');
      return;
    }
    const url = URL.createObjectURL(attachment.file);
    setCompactVideoSrc(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [attachment.file, compactTile, contentType, fileType]);

  // Drag-to-embed produces ![](url), which only makes sense for images. Gate
  // both the native (mouse) and touch paths to image thumbnails so a non-image
  // file attachment can't be dragged into broken image markdown.
  const isImageThumbnail =
    contentType === 'file' && fileType === 'image' && !!attachment.imageUrl;
  const isDraggable = !!onDragStart && isImageThumbnail;
  const touchEnabled = !!onDragEmbed && isImageThumbnail;

  // The touch drop path (onDragEmbed) is self-contained: it reads the
  // attachment file directly and clears the attachment on success. It must NOT
  // set the shared `draggedFile` state (used only by the native mouse-drop
  // path), or a later native file drop would upload this stale attachment
  // instead of the dropped file. So we wire only onDrop here.
  const { thumbHandlers, ghost } = useImageThumbnailTouchDrag({
    enabled: touchEnabled,
    previewUrl: attachment.imageUrl,
    isValidDropTarget: (el) =>
      !!el && (el as HTMLElement).tagName === 'TEXTAREA',
    onDrop: onDragEmbed || (() => {})
  });

  if (compactTile && contentType === 'file') {
    const fileName = attachment.file?.name || 'Attachment';
    return (
      <ErrorBoundary
        componentPath="Attachment/index"
        draggable={isDraggable}
        onDragStart={isDraggable ? handleDragStart : undefined}
        onDragEnd={onDragEnd ?? undefined}
        style={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
          maxWidth: '100%',
          cursor: isDraggable ? 'grab' : undefined,
          ...style
        }}
      >
        <div className={compactRowClass}>
          <div
            {...thumbHandlers}
            className={compactTileClass}
            style={{
              touchAction: touchEnabled ? 'none' : undefined,
              opacity: embedUploading ? 0.5 : 1
            }}
          >
            <button
              type="button"
              data-attachment-no-drag
              data-attachment-remove
              className={compactRemoveBtnClass}
              aria-label="Remove attachment"
              title="Remove attachment"
              onMouseDown={(e) => e.preventDefault()}
              onPointerDown={(e) => {
                if (e.pointerType !== 'touch') e.preventDefault();
              }}
              onClick={onClose}
            >
              <Icon icon="times" />
            </button>
            {compactVideoSrc && (
              <ExtractedThumb
                key={compactVideoSrc}
                isHidden
                src={compactVideoSrc}
                onThumbnailLoad={onThumbnailLoad}
              />
            )}
            <div className={compactMediaClass}>
              {isImageThumbnail ? (
                <img
                  src={attachment.imageUrl}
                  alt={fileName}
                  draggable={false}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    display: 'block',
                    cursor: isDraggable ? 'grab' : undefined
                  }}
                />
              ) : (
                <FileIcon size="2x" fileType={fileType || 'other'} />
              )}
            </div>
            {embedUploading && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  pointerEvents: 'none'
                }}
              >
                <Loading />
              </div>
            )}
          </div>
          <div className={compactMetaClass}>
            <strong title={fileName}>{fileName}</strong>
            <span>{embedUploading ? 'Embedding...' : 'Ready to post'}</span>
          </div>
        </div>
        {ghost}
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary
      componentPath="Attachment/index"
      draggable={isDraggable}
      onDragStart={isDraggable ? handleDragStart : undefined}
      onDragEnd={onDragEnd ?? undefined}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        position: 'relative',
        // Don't let the flex parent stretch the tile to the textarea's height;
        // the drag handle should only cover the thumbnail, not a tall column.
        alignSelf: 'flex-start',
        cursor: isDraggable ? 'grab' : undefined,
        ...style
      }}
    >
      <div
        {...thumbHandlers}
        style={{
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          touchAction: touchEnabled ? 'none' : undefined,
          opacity: embedUploading ? 0.5 : 1
        }}
      >
        <span data-attachment-no-drag>
          <CloseButton onClick={onClose} />
        </span>
        {contentType === 'file' ? (
          <FileContent
            file={attachment.file}
            fileType={fileType}
            imageUrl={attachment.imageUrl}
            imageDraggable={false}
            imageCursor={isDraggable ? 'grab' : undefined}
            onThumbnailLoad={onThumbnailLoad}
          />
        ) : (
          <WebsiteContent attachment={attachment} />
        )}
        {embedUploading && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              pointerEvents: 'none'
            }}
          >
            <Loading />
          </div>
        )}
      </div>
      {ghost}
    </ErrorBoundary>
  );

  function handleDragStart(event: React.DragEvent<HTMLDivElement>) {
    if (!onDragStart) return;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      // Firefox aborts a drag unless dataTransfer is populated during
      // dragstart; an empty payload is enough to keep the drag alive. The
      // drop target (Textarea) reads the dragged File from React state, not
      // from dataTransfer, so no real payload is needed here.
      event.dataTransfer.setData('text/plain', '');
    }
    onDragStart(event);
  }
}
