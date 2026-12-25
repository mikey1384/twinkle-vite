import React, { useEffect, useRef, useState } from 'react';
import Loading from '~/components/Loading';
import { captureVideoFrames, pickPosterIndex } from '~/helpers/videoPoster';
import { getVideoFormat, reportVideoPosterFailure } from '~/helpers/videoTelemetry';

const THUMBNAIL_CHOICES = 9;

export default function ExtractedThumb({
  isHidden,
  src,
  onThumbnailLoad,
  style,
  thumbUrl,
  onThumbnailLoadFail
}: {
  isHidden?: boolean;
  src: string;
  onThumbnailLoad?: (data: {
    thumbnails: string[];
    selectedIndex: number;
  }) => void;
  style?: React.CSSProperties;
  thumbUrl?: string;
  onThumbnailLoadFail?: () => void;
}) {
  const [captured, setCaptured] = useState<{ src: string; url: string }>();
  const [loadingThumb, setLoadingThumb] = useState(false);
  const [brokenUrl, setBrokenUrl] = useState('');
  const callbacksRef = useRef({ onThumbnailLoad, onThumbnailLoadFail });
  callbacksRef.current = { onThumbnailLoad, onThumbnailLoadFail };
  const thumbnail =
    thumbUrl || (captured?.src === src ? captured.url : undefined);

  useEffect(() => {
    if (thumbUrl || !src) return;
    const controller = new AbortController();
    loadThumbnails();
    return () => controller.abort();

    async function loadThumbnails() {
      setLoadingThumb(true);
      let thumbnails: string[] = [];
      try {
        thumbnails = await captureVideoFrames({
          src,
          count: THUMBNAIL_CHOICES,
          signal: controller.signal
        });
      } catch (error) {
        if (!controller.signal.aborted) console.error(error);
      }
      if (controller.signal.aborted) return;
      setLoadingThumb(false);
      if (!thumbnails.length) {
        reportVideoPosterFailure(getVideoFormat(src));
        callbacksRef.current.onThumbnailLoadFail?.();
        return;
      }
      const selectedIndex = pickPosterIndex(thumbnails.length);
      setCaptured({ src, url: thumbnails[selectedIndex] });
      callbacksRef.current.onThumbnailLoad?.({ thumbnails, selectedIndex });
    }
  }, [src, thumbUrl]);

  if (isHidden) return null;
  if (thumbnail && thumbnail !== brokenUrl) {
    return (
      <img
        style={{ objectFit: 'cover', ...style }}
        src={thumbnail}
        alt="video thumbnail"
        loading="lazy"
        onError={() => setBrokenUrl(thumbnail)}
      />
    );
  }
  return (
    <div style={style}>
      {loadingThumb && <Loading style={{ width: '100%', height: '100%' }} />}
    </div>
  );
}
