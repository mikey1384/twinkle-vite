import React, { useState } from 'react';
import ImageModal from '~/components/Modals/ImageModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import { mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';

export default function ImagePreview({
  src,
  originalSrc,
  alt,
  fileName,
  onSetImageWorks
}: {
  src: string;
  originalSrc?: string;
  alt?: string;
  fileName: string;
  onSetImageWorks: (works: boolean) => void;
}) {
  const [imageModalShown, setImageModalShown] = useState(false);
  return (
    <ErrorBoundary componentPath="Chat/Message/MessageBody/FileAttachment/ImagePreview">
      <div
        style={{
          display: 'flex',
          height: '100%',
          width: 'auto',
          justifyContent: 'center',
          alignItems: 'center'
        }}
      >
        <img
          alt={alt ?? fileName}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              setImageModalShown(true);
            }
          }}
          loading="lazy"
          style={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            cursor: 'pointer'
          }}
          className={css`
            height: 25vw;
            @media (max-width: ${mobileMaxWidth}) {
              height: 50vw;
            }
          `}
          src={src}
          rel={fileName}
          onClick={() => setImageModalShown(true)}
          onError={() => onSetImageWorks(false)}
        />
        {imageModalShown && (
          <ImageModal
            onHide={() => setImageModalShown(false)}
            fileName={fileName}
            src={src}
            downloadSrc={originalSrc || src}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
