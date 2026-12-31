import React, { memo, useEffect, useRef } from 'react';
import { v1 as uuidv1 } from 'uuid';
import { videoTimeKey } from '~/components/VideoFrame/usePreview';
import VideoFrame from '~/components/VideoFrame';
import { currentTimes } from '~/constants/state';
import { useAppContext, useContentContext } from '~/contexts';
import { returnImageFileFromUrl } from '~/helpers';

// A subject's or comment's uploaded video: VideoFrame plus what belongs to the
// post (where the viewer left off, and saving a picture the post was missing).
function PostVideo({
  filePath,
  contentId,
  contentType,
  isSecretAttachment,
  compact,
  maxHeight,
  onPause,
  onPlay,
  src,
  theme,
  thumbUrl,
  userIsUploader
}: {
  filePath: string;
  contentId: number;
  contentType: string;
  isSecretAttachment?: boolean;
  compact?: boolean;
  maxHeight?: string;
  onPause: () => void;
  onPlay: () => void;
  src: string;
  theme?: string;
  thumbUrl?: string;
  userIsUploader?: boolean;
}) {
  const uploadThumb = useAppContext((v) => v.requestHelpers.uploadThumb);
  const onSetThumbUrl = useContentContext((v) => v.actions.onSetThumbUrl);
  const timeKey = videoTimeKey(contentType, contentId, src, isSecretAttachment);
  const mounted = useRef(false);
  const timeRef = useRef(0);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timeRef.current > 0) currentTimes[timeKey] = timeRef.current;
    };
  }, [timeKey]);

  return (
    <VideoFrame
      previewVideo
      key={src}
      src={src}
      isUploader={userIsUploader}
      posterUrl={thumbUrl}
      themeName={theme}
      initialTime={currentTimes[timeKey] || 0}
      maxHeight={
        maxHeight ||
        (compact ? '320px' : contentType === 'comment' ? '520px' : '680px')
      }
      mobileMaxHeight={
        maxHeight ||
        (compact
          ? '320px'
          : contentType === 'comment'
            ? 'min(520px, 68vh)'
            : 'min(680px, 78vh)')
      }
      onPlay={onPlay}
      onPause={onPause}
      onProgress={(currentTime) => {
        timeRef.current = currentTime;
      }}
      onPosterCaptured={handlePosterCaptured}
    />
  );

  // Only the member who posted it saves the picture for everyone. Other
  // viewers just see the one their own device took.
  async function handlePosterCaptured(imageUrl: string) {
    if (!userIsUploader || !contentId) return;
    try {
      const savedUrl = await uploadThumb({
        sourceFilePath: filePath,
        contentType,
        contentId,
        file: returnImageFileFromUrl({ imageUrl }),
        isSecretAttachment,
        path: uuidv1()
      });
      if (!mounted.current || !savedUrl) return;
      onSetThumbUrl({
        contentId,
        contentType,
        thumbUrl: savedUrl,
        isSecretAttachment
      });
    } catch (error) {
      console.error('Saving the video picture failed:', error);
    }
  }
}

export default memo(PostVideo);
