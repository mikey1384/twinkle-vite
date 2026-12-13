import React, {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState
} from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';

const RATIO_LIMIT = 600;
const ratios = new Map<string, number>();

function rememberRatio(src: string, image: HTMLImageElement) {
  if (!image.complete || !image.naturalWidth || !image.naturalHeight) return;
  const ratio = image.naturalWidth / image.naturalHeight;
  ratios.delete(src);
  ratios.set(src, ratio);
  if (ratios.size > RATIO_LIMIT) ratios.delete(ratios.keys().next().value!);
  return ratio;
}

// X-style flush media frame (Wave 2, 12-09). The frame spans the full post
// column so its edges line up with the caption, divider and action bar.
//
// fit="fill": the frame takes the height its parent gives it (a fixed feed
//   slot) and the photo covers it. Tall portraits are clamped, never shrunk
//   into a sticker; the uncropped picture is one click away.
// fit="clamp": feed posts. The photo spans the column at its own height up
//   to maxHeight (520px); a taller photo covers the clamped frame.
// fit="natural": the photo keeps its full shape up to maxHeight. Anything it
//   leaves uncovered inside the frame shows a soft blurred copy of the same
//   photo instead of an empty slab.
export default function MediaFrame({
  src,
  alt,
  fit,
  maxHeight = '680px',
  mobileMaxHeight,
  zoomable = false,
  className,
  imgRef,
  onError,
  onLoad
}: {
  src: string;
  alt: string;
  fit: 'fill' | 'clamp' | 'natural';
  maxHeight?: string;
  mobileMaxHeight?: string;
  zoomable?: boolean;
  className?: string;
  imgRef?: React.Ref<HTMLImageElement>;
  onError?: React.ReactEventHandler<HTMLImageElement>;
  onLoad?: React.ReactEventHandler<HTMLImageElement>;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  useImperativeHandle(imgRef, () => imageRef.current!, []);
  const [loadedImage, setLoadedImage] = useState<{
    src: string;
    ratio: number;
  }>();
  const ratio =
    loadedImage?.src === src ? loadedImage.ratio : ratios.get(src);
  // A memory-cache hit can complete before React receives a load event.
  useLayoutEffect(() => {
    const image = imageRef.current;
    const value = image && rememberRatio(src, image);
    if (value) setLoadedImage({ src, ratio: value });
  }, [src]);
  return (
    <div
      className={`${frameClass}${className ? ` ${className}` : ''}`}
      data-media-frame={fit}
      data-loaded={ratio ? 'true' : 'false'}
      data-zoomable={zoomable ? 'true' : undefined}
      style={
        {
          '--media-frame-max-height': maxHeight,
          '--media-frame-mobile-max-height': mobileMaxHeight || maxHeight
        } as React.CSSProperties
      }
    >
      {fit === 'natural' && ratio && (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          className="media-frame__backdrop"
        />
      )}
      <img
        ref={imageRef}
        className="media-frame__image"
        src={src}
        alt={alt}
        style={fit !== 'fill' && ratio ? { aspectRatio: ratio } : undefined}
        loading={ratio ? 'eager' : 'lazy'}
        decoding="async"
        onLoad={(event) => {
          const value = rememberRatio(src, event.currentTarget);
          if (value) setLoadedImage({ src, ratio: value });
          onLoad?.(event);
        }}
        onError={onError}
      />
    </div>
  );
}

export const MEDIA_FRAME_RADIUS = '14px';

const frameClass = css`
  position: relative;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  min-width: 0;
  overflow: hidden;
  isolation: isolate;
  border-radius: ${MEDIA_FRAME_RADIUS};
  border: 1px solid rgba(15, 23, 42, 0.08);
  background: #f8fafc;

  .media-frame__image {
    position: relative;
    z-index: 1;
    display: block;
    min-width: 0;
  }
  &[data-zoomable='true'] .media-frame__image {
    cursor: zoom-in;
  }

  &[data-media-frame='fill'] {
    height: 100%;
    .media-frame__image {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }

  &[data-media-frame='clamp'] {
    max-height: var(--media-frame-max-height);
    &[data-loaded='false'] {
      min-height: 22rem;
    }
    .media-frame__image {
      width: 100%;
      height: auto;
      max-height: var(--media-frame-max-height);
      object-fit: cover;
    }
    @media (max-width: ${mobileMaxWidth}) {
      max-height: var(--media-frame-mobile-max-height);
      .media-frame__image {
        max-height: var(--media-frame-mobile-max-height);
      }
    }
  }

  &[data-media-frame='natural'] {
    max-height: var(--media-frame-max-height);
    &[data-loaded='false'] {
      min-height: 18rem;
    }
    .media-frame__image {
      width: 100%;
      height: auto;
      max-height: var(--media-frame-max-height);
      object-fit: contain;
    }
    .media-frame__backdrop {
      position: absolute;
      inset: -12%;
      z-index: 0;
      width: 124%;
      height: 124%;
      object-fit: cover;
      filter: blur(28px) saturate(1.15);
      opacity: 0.32;
      pointer-events: none;
    }
    @media (max-width: ${mobileMaxWidth}) {
      max-height: var(--media-frame-mobile-max-height);
      .media-frame__image {
        max-height: var(--media-frame-mobile-max-height);
      }
    }
  }
`;
