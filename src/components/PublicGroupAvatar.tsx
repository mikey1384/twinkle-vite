import React, { useState } from 'react';
import { css } from '@emotion/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import { Color } from '~/constants/css';
import { publicGroupArtwork, getPublicGroupInitial } from '~/helpers/publicGroupFeed';
import useSizedImage from '~/helpers/hooks/useSizedImage';
import { getColorFromName } from '~/helpers/stringHelpers';

export default function PublicGroupAvatar({
  name,
  projectUrl,
  thumbPath,
  compact = false
}: {
  name: string;
  projectUrl?: string | null;
  thumbPath?: string | null;
  compact?: boolean;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const artwork = publicGroupArtwork(projectUrl, thumbPath, cloudFrontURL, failed);

  // Measure the actual slot (sidebar, link row or Groups page). A missing
  // resized copy first retries the original, then the group's other artwork.
  const image = useSizedImage({
    src: artwork?.url || '',
    fit: 'cover',
    aspect: artwork?.isProject ? 16 / 9 : 1,
    onError: () => {
      if (artwork) setFailed((urls) => [...urls, artwork.url]);
    }
  });

  return (
    <div
      className={css`
        display: flex;
        align-items: center;
        justify-content: center;
        width: ${compact ? '1.6rem' : '100%'};
        height: ${compact ? '1.6rem' : '100%'};
        flex-shrink: 0;
        margin-right: ${compact ? '0.8rem' : '0'};
        overflow: hidden;
        border-radius: ${artwork?.isProject ? '18%' : '50%'};
        border: ${compact ? '1px solid rgba(148, 163, 184, 0.35)' : 'none'};
        background-color: ${artwork ? Color.lightGray() : getColorFromName(name)};
        font-size: ${compact ? '1.1rem' : '3rem'};
        font-weight: bold;
        color: white;
        img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
      `}
    >
      {artwork ? (
        <img
          key={artwork.url}
          {...image}
          alt={name}
          loading="lazy"
        />
      ) : getPublicGroupInitial(name)}
    </div>
  );
}
