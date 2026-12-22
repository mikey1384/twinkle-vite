import React, { useMemo, useRef, useState } from 'react';
import FullTextReveal from '~/components/Texts/FullTextReveal';
import { css } from '@emotion/css';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useChatContext } from '~/contexts';
import { isMobile, textIsOverflown } from '~/helpers';
import { cloudFrontURL } from '~/constants/defaultValues';

const deviceIsMobile = isMobile(navigator);

export default function ChannelDetails({
  channelId,
  channelName,
  style,
  thumbPath,
  coverImageUrl,
  subLabel,
  badge
}: {
  channelId: number;
  channelName: string;
  style?: React.CSSProperties;
  thumbPath?: string | null;
  coverImageUrl?: string | null;
  subLabel?: React.ReactNode;
  badge?: string;
}) {
  const customChannelName = useChatContext((v) => v.state.customChannelNames[channelId]);
  const [channelNameHovered, setChannelNameHovered] = useState(false);
  const ChannelNameRef: React.RefObject<any> = useRef(null);
  const thumbUrl = useMemo(() => {
    const raw = thumbPath
      ? `${cloudFrontURL}/thumbs/${thumbPath}/thumb.png`
      : coverImageUrl || null;
    if (!raw) return null;
    const cleaned = raw.replace(/[\r\n\u0000-\u001f\u007f]/g, '').trim();
    return cleaned || null;
  }, [coverImageUrl, thumbPath]);
  const cssThumbUrl = useMemo(
    () => (thumbUrl ? thumbUrl.replace(/\\/g, '\\\\').replace(/"/g, '\\"') : null),
    [thumbUrl]
  );
  return (
    <div
      style={{
        ...style,
        marginTop: 0
      }}
    >
      <div
        onClick={() => setChannelNameHovered((hovered) => !hovered)}
        className={css`
          width: 100%;
          line-height: 1.5;
          border-radius: var(--chat-panel-radius, 14px)
            var(--chat-panel-radius, 14px) 0 0;
          ${thumbUrl
            ? `
          position: relative;
          min-height: 9rem;
          padding: 1rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 0.4rem;
          color: #fff;
          background: linear-gradient(
              to bottom,
              rgba(0, 0, 0, 0.6),
              rgba(0, 0, 0, 0.45)
            ),
            url("${cssThumbUrl}") center / cover no-repeat;
          text-shadow: 0 1px 2px rgba(0,0,0,0.9);
          `
            : `
          padding: 1rem 1rem 0.25rem;
          text-align: center;
          `}
          font-size: ${thumbUrl ? '2rem' : '2.5rem'};
          font-weight: 700;
          color: ${thumbUrl ? '#fff' : Color.darkerGray()};
          @media (max-width: ${mobileMaxWidth}) {
            width: 100%;
            font-size: 1.7rem;
            ${thumbUrl ? 'min-height: 6.5rem;' : ''}
          }
        `}
      >
        <p
          ref={ChannelNameRef}
          style={{
            width: '100%',
            whiteSpace: 'nowrap',
            textOverflow: 'ellipsis',
            overflow: 'hidden',
            cursor: 'default',
            margin: 0
          }}
          onMouseEnter={handleMouseOver}
          onMouseLeave={() => setChannelNameHovered(false)}
        >
          {customChannelName || channelName}
        </p>
        {badge ? (
          <div
            className={css`
              display: inline-flex;
              align-items: center;
              justify-content: center;
              margin-top: 0.35rem;
              padding: 0.15rem 0.65rem;
              border-radius: 6px;
              border: 1px solid
                ${thumbUrl ? Color.white(0.45) : Color.logoBlue(0.28)};
              background: ${thumbUrl ? Color.black(0.35) : Color.logoBlue(0.09)};
              color: ${thumbUrl ? Color.white() : Color.darkOceanBlue()};
              font-size: 1.15rem;
              font-weight: 700;
              line-height: 1.3;
              text-shadow: none;
            `}
          >
            {badge}
          </div>
        ) : null}
        {thumbUrl && subLabel ? (
          <div
            className={css`
              font-size: 1.4rem;
              opacity: 0.95;
              color: #fff;
              text-shadow: 0 1px 1px rgba(0, 0, 0, 0.7);
              @media (max-width: ${mobileMaxWidth}) {
                font-size: 1.2rem;
              }
            `}
          >
            {subLabel}
          </div>
        ) : null}
      </div>
      <FullTextReveal
        style={{ width: '100%', fontSize: '1.5rem' }}
        show={channelNameHovered}
        direction="left"
        text={customChannelName || channelName || ''}
      />
    </div>
  );

  function handleMouseOver() {
    if (textIsOverflown(ChannelNameRef.current) && !deviceIsMobile) {
      setChannelNameHovered(true);
    }
  }
}
