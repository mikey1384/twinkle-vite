import React from 'react';
import { css } from '@emotion/css';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { borderRadius, innerBorderRadius } from '~/constants/css';
import { useDragSort } from '~/helpers/hooks';

export default function Picture({
  picture,
  onMove
}: {
  picture: any;
  onMove: (arg0: any) => any;
}) {
  const imageUrl = galleryPictureUrl(picture?.src);
  const { isDragging, dragProps } = useDragSort({
    group: 'profilePicture',
    id: picture.id,
    onMove
  });

  return (
    <div
      {...dragProps}
      className={css`
        cursor: pointer;
        touch-action: none;
        opacity: ${isDragging ? 0.5 : 1};
        background: black;
        position: relative;
        border: 1px solid var(--ui-border);
        border-radius: ${borderRadius};
        width: 100%;
        aspect-ratio: 4 / 3;
      `}
    >
      <img
        loading="lazy"
        style={{
          borderRadius: innerBorderRadius,
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: 'center'
        }}
        src={imageUrl}
      />
    </div>
  );
}
