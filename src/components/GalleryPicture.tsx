import {
  embedCard,
  embedMedia,
  embedOverlap,
  embedTitle,
  joinedEmbedCard
} from '~/components/embedCardStyles';
import React, { useState } from 'react';
import { css } from '@emotion/css';
import { Link, useLocation } from 'react-router-dom';
import RichText from '~/components/Texts/RichText';
import MediaFrame from '~/components/MediaFrame';
import ImageModal from '~/components/Modals/ImageModal';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { getPlainPreviewText } from '~/helpers/stringHelpers';
import { mobileMaxWidth } from '~/constants/css';
import {
  HOME_FEED_MARKDOWN_FONT_REM,
  HOME_FEED_MARKDOWN_LINE_HEIGHT
} from '~/containers/Home/Stories/FeedCard/helpers/typography';

// Picture posts read like a text post (Wave 2, 12-09): the caption comes
// first in post typography, then the photo in a flush 14px rounded frame.
// Home feed panels clamp the frame at 520px (taller photos cover it), profile
// feed cards (compact) give it the rest of their fixed slot, and the
// permalink shows the whole photo up to 680px and zooms into the existing
// image viewer. Embedded targets always keep the complete photo visible.
export default function GalleryPicture({
  id,
  src,
  caption,
  compact = false,
  embedMode,
  linked = true
}: {
  id: number;
  src: string;
  caption?: string;
  compact?: boolean;
  embedMode?: 'inline' | 'joined';
  linked?: boolean;
}) {
  const { pathname } = useLocation();
  const [viewerShown, setViewerShown] = useState(false);
  const permalink = `/pictures/${id}`;
  const embedded = Boolean(embedMode);
  const onPermalink = !compact && !embedded && pathname === permalink;
  const imageSrc = galleryPictureUrl(src);
  const alt = getPlainPreviewText(caption) || 'Gallery picture';
  const frame = (
    <MediaFrame
      src={imageSrc}
      alt={alt}
      fit={embedded || onPermalink ? 'natural' : compact ? 'fill' : 'clamp'}
      className={embedded ? embeddedMediaClass : undefined}
      maxHeight={embedded ? '30rem' : onPermalink ? '680px' : '520px'}
      mobileMaxHeight={
        embedded ? '24rem' : onPermalink ? 'min(680px, 78vh)' : 'min(480px, 62vh)'
      }
      zoomable={!embedded}
    />
  );
  return (
    <figure
      className={figureClass}
      data-compact={compact}
      data-embedded={embedMode}
    >
      {caption && (
        <figcaption>
          {/* feed slots are a fixed height: RichText itself stops at two lines */}
          <RichText
            contentId={id}
            contentType="picture"
            isPreview={compact}
            lineHeight={embedded ? 1.25 : HOME_FEED_MARKDOWN_LINE_HEIGHT}
            maxLines={compact ? 2 : 100}
            section={embedded ? 'caption-embed' : 'caption'}
          >
            {caption}
          </RichText>
        </figcaption>
      )}
      {onPermalink ? (
        <button
          type="button"
          className={zoomButtonClass}
          aria-label="View full picture"
          onClick={() => setViewerShown(true)}
        >
          {frame}
        </button>
      ) : linked ? (
        <Link
          className={mediaLinkClass}
          to={permalink}
          aria-label="Open picture post"
        >
          {frame}
        </Link>
      ) : (
        <div className={mediaLinkClass}>{frame}</div>
      )}
      {viewerShown && (
        <ImageModal
          altText={alt}
          src={imageSrc}
          onHide={() => setViewerShown(false)}
        />
      )}
    </figure>
  );
}

const figureClass = css`
  margin: 0;
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1rem;

  figcaption {
    margin: 0;
    color: var(--tw-ink, #0f172a);
    font-size: ${HOME_FEED_MARKDOWN_FONT_REM.desktop}rem;
    font-weight: 400;
    @media (max-width: ${mobileMaxWidth}) {
      font-size: ${HOME_FEED_MARKDOWN_FONT_REM.mobile}rem;
    }
  }

  &[data-embedded='inline'] {
    ${embedCard}
  }
  &[data-embedded='joined'] {
    ${joinedEmbedCard}
    margin-top: ${embedOverlap};
  }
  &[data-embedded] {
    figcaption {
      ${embedTitle}
    }
  }

  &[data-compact='true'] {
    height: 100%;
    gap: 0.9rem;
    figcaption {
      flex-shrink: 0;
    }
    > a,
    > div {
      flex: 1 1 auto;
      min-height: 0;
    }
  }
`;

const embeddedMediaClass = css`
  && {
    ${embedMedia}
    border: 0;
  }
`;

const mediaLinkClass = css`
  display: block;
  width: 100%;
  min-width: 0;
  color: inherit;
  text-decoration: none;
`;

const zoomButtonClass = css`
  display: block;
  width: 100%;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  text-align: inherit;
  border-radius: 14px;
  &:focus-visible {
    outline: 2px solid var(--tw-focus, #2563eb);
    outline-offset: 3px;
  }
`;
