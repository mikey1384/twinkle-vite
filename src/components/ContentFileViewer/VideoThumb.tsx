import React, { memo, useState } from 'react';
import { css } from '@emotion/css';
import ExtractedThumb from '~/components/ExtractedThumb';
import Icon from '~/components/Icon';
import { getVideoFrameColors } from '~/components/VideoFrame/appearance';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

// The small still of a video in a preview card. The card itself is the button,
// so this only shows; an empty picture shows the tint, not a hole.
function VideoThumb({
  height = '7rem',
  src,
  theme,
  thumbUrl
}: {
  height?: string;
  src: string;
  theme?: string;
  thumbUrl?: string;
}) {
  const [brokenUrl, setBrokenUrl] = useState('');
  const { themeName } = useRoleColor('link', { themeName: theme });
  const colors = getVideoFrameColors(themeName);
  const savedThumb = thumbUrl && thumbUrl !== brokenUrl ? thumbUrl : '';

  return (
    <span
      className={thumbClass}
      style={{ height, minHeight: '5rem', background: colors.tint }}
    >
      {savedThumb ? (
        <img
          src={savedThumb}
          alt="Video"
          loading="lazy"
          onError={() => setBrokenUrl(savedThumb)}
        />
      ) : (
        <ExtractedThumb src={src} style={{ width: '100%', height: '100%' }} />
      )}
      <span className="video-thumb__play" aria-hidden="true">
        <Icon icon="play" />
      </span>
    </span>
  );
}

const thumbClass = css`
  position: relative;
  display: block;
  width: 100%;
  overflow: hidden;
  > img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .video-thumb__play {
    position: absolute;
    top: 50%;
    left: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 3.2rem;
    height: 3.2rem;
    padding-left: 0.3rem;
    box-sizing: border-box;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    color: #fff;
    font-size: 1.3rem;
    transform: translate(-50%, -50%);
  }
`;

export default memo(VideoThumb);
