import { canHover } from '~/styles/hover';
import React, { useEffect, useRef, useState } from 'react';
import { useDragSort } from '~/helpers/hooks';
import FullTextReveal from '~/components/Texts/FullTextRevealFromOuterLayer';
import VideoThumbImage from '~/components/VideoThumbImage';
import { textIsOverflown } from '~/helpers';
import { mobileFullTextRevealShowDuration } from '~/constants/defaultValues';
import { mobileMaxWidth, borderRadius } from '~/constants/css';
import { css } from '@emotion/css';

export default function SortableThumb({
  id,
  onMove,
  video
}: {
  id: number;
  onMove: (arg0: any) => void;
  video: any;
}) {
  const [titleContext, setTitleContext] = useState(null);
  const timerRef: React.RefObject<any> = useRef(null);
  const ThumbLabelContainerRef: React.RefObject<any> = useRef(null);
  const ThumbLabelRef: React.RefObject<any> = useRef(null);
  const { isDragging, dragProps } = useDragSort({
    group: 'playlistThumb',
    id,
    onMove
  });

  useEffect(() => {
    if (titleContext && !canHover()) {
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setTitleContext(null);
      }, mobileFullTextRevealShowDuration);
    }
  }, [titleContext]);

  return (
    <div
      {...dragProps}
      key={video.id}
      className={css`
        width: 16%;
        @media (max-width: ${mobileMaxWidth}) {
          width: 32%;
        }
      `}
      style={{
        opacity: isDragging ? 0.5 : 1,
        margin: '0.3%',
        cursor: 'pointer',
        touchAction: 'none',
        boxShadow: 'none',
        background: 'transparent',
        borderRadius,
        overflow: 'hidden'
      }}
    >
      <div
        style={{
          display: 'flex',
          width: '100%',
          flexDirection: 'column',
          alignItems: 'flex-end'
        }}
      >
        <div style={{ width: '100%' }}>
          <VideoThumbImage
            videoId={video.id}
            rewardLevel={video.rewardLevel}
            src={`https://img.youtube.com/vi/${video.content}/mqdefault.jpg`}
          />
        </div>
        <div
          style={{
            width: '100%',
            padding: '0.4rem 0'
          }}
        >
          <div
            ref={ThumbLabelContainerRef}
            onMouseOver={showFullTitle}
            onClick={() => {
              if (!canHover()) showFullTitle();
            }}
            onMouseLeave={() => setTitleContext(null)}
          >
            <p
              ref={ThumbLabelRef}
              style={{
                marginTop: '1rem',
                fontWeight: 'bold',
                whiteSpace: 'nowrap',
                textOverflow: 'ellipsis',
                overflow: 'hidden',
                lineHeight: 'normal'
              }}
            >
              {video.title}
            </p>
            {titleContext && (
              <FullTextReveal
                style={{ fontSize: '1.3rem' }}
                textContext={titleContext}
                text={video.title}
              />
            )}
          </div>
          <p
            style={{
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              fontSize: '1.3rem',
              lineHeight: 2
            }}
          >
            {video.uploaderName}
          </p>
        </div>
      </div>
    </div>
  );

  function showFullTitle() {
    if (textIsOverflown(ThumbLabelRef.current)) {
      const parentElementDimensions =
        ThumbLabelContainerRef.current?.getBoundingClientRect?.() || {
          x: 0,
          y: 0,
          width: 0,
          height: 0
        };
      setTitleContext(parentElementDimensions);
    }
  }
}
