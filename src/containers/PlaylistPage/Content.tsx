import PagePin from '~/components/PagePin';
import React, { useMemo, useRef } from 'react';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import Playlist from '~/components/Playlist';
import BookFinder from './BookFinder';
import { isNovelNotes } from './novelNotes';
import { useParams } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { useContentState } from '~/helpers/hooks';
import { useScrollAnchorRestoration } from '~/helpers/hooks/useScrollAnchorRestoration';

export default function Content() {
  const { contentId = 0 } = useParams();
  const { videos, loaded, title, editedAt, isAiPolished } = useContentState({
    contentType: 'playlist',
    contentId: Number(contentId)
  });
  const playlistRef = useRef<HTMLDivElement | null>(null);
  const border = useMemo(
    () => (videos?.length && loaded ? '1px solid var(--ui-border)' : ''),
    [videos, loaded]
  );
  const background = useMemo(
    () => (videos?.length && loaded ? '#fff' : 'none'),
    [videos, loaded]
  );
  useScrollAnchorRestoration({
    anchorKey: `playlist:${contentId}`,
    containerRef: playlistRef,
    initialScroll: { type: 'top' },
    itemsReady: loaded && videos?.length > 0
  });
  return (
    <div
      ref={playlistRef}
      style={{
        border,
        background,
        padding: '1rem'
      }}
      className={css`
        @media (max-width: ${mobileMaxWidth}) {
          border-top: none !important;
          border-left: none !important;
          border-right: none !important;
        }
      `}
    >
      {(title || loaded) && (
        <p style={{ fontSize: '3rem', fontWeight: 'bold' }}>
          {title}
          <PagePin />
        </p>
      )}
      <WritingProvenanceBadge editedAt={editedAt} isAiPolished={isAiPolished} />
      <div style={{ marginTop: '1rem' }}>
        {isNovelNotes(videos || []) ? (
          <BookFinder playlistId={Number(contentId)} />
        ) : (
          <Playlist playlistId={contentId} />
        )}
      </div>
    </div>
  );
}
