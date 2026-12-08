import React from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';

export default function GalleryPicture({
  id,
  src,
  caption,
  compact = false,
  linked = true
}: {
  id: number;
  src: string;
  caption?: string;
  compact?: boolean;
  linked?: boolean;
}) {
  const image = (
    <img
      loading="lazy"
      src={galleryPictureUrl(src)}
      alt={caption || 'Gallery picture'}
    />
  );
  return (
    <figure className={frame} data-compact={compact}>
      {linked ? (
        <Link to={`/pictures/${id}`} aria-label="Open picture post">
          {image}
        </Link>
      ) : (
        image
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

const frame = css`
  margin: 0;
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;

  a {
    display: block;
    min-height: 0;
  }
  img {
    display: block;
    width: 100%;
    max-height: min(68vh, 40rem);
    object-fit: contain;
    border-radius: 0.8rem;
  }
  figcaption {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  &[data-compact='true'] {
    height: 100%;
    a {
      flex: 1;
    }
    img {
      height: 100%;
    }
    figcaption {
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
  }
`;
