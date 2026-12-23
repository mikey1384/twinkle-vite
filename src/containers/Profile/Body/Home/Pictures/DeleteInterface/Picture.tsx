import React from 'react';
import Icon from '~/components/Icon';
import { css } from '@emotion/css';
import { getPlainPreviewText } from '~/helpers/stringHelpers';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { Color, borderRadius, innerBorderRadius } from '~/constants/css';

export default function Picture({
  onDelete,
  picture
}: {
  picture: any;
  onDelete: (arg0: any) => any;
}) {
  const imageUrl = galleryPictureUrl(picture?.src);

  return (
    <div
      className={css`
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
      <button
        type="button"
        aria-label={`Remove ${getPlainPreviewText(picture.caption) || 'picture'} from gallery`}
        onClick={() => onDelete(picture.id)}
        style={{
          cursor: 'pointer',
          position: 'absolute',
          width: 'CALC(2rem + 8px)',
          height: 'CALC(2rem + 8px)',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          top: 3,
          right: 3,
          background: Color.black(),
          border: 0,
          borderRadius: '50%'
        }}
      >
        <Icon style={{ color: '#fff', fontSize: '2rem' }} icon="times" />
      </button>
    </div>
  );
}
