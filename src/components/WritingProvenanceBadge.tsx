import EditedBadge from '~/components/EditedBadge';
import React, { useId, useState } from 'react';
import { css } from '@emotion/css';
import { useContentContext } from '~/contexts';
import AiPolishedBadge from '~/components/AiPolishedBadge';
import type { WritingProvenanceFields } from '~/types';

const metadataClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin: 0.4rem 0;
  font-size: 1.15rem;
  line-height: 1.4;

  > span:not([data-polished]):not([data-edited]) {
    border-radius: 999px;
    padding: 0.2rem 0.65rem;
    color: #475569;
    background: #f1f5f9;
  }
  /* The quiet AI-polished mark sits beside the pills, centred on their
     row, with a touch of extra breathing room after a pill. */
  > [data-polished] {
    margin-inline-start: 0.2rem;
  }
  > * + [data-edited]::before {
    content: '·';
    margin-inline: 0.15rem 0.45rem;
  }
  > p {
    flex-basis: 100%;
    margin: 0.25rem 0;
    padding: 0.65rem 0.9rem;
    border-inline-start: 2px solid #d3cce4;
    color: #475569;
    font-size: 1.3rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
`;

export default function WritingProvenanceBadge({
  editedAt,
  typingDurationSec,
  isCopyPasted,
  isAiPolished,
  originalContent: snapshotDraft,
  contentId,
  contentType
}: WritingProvenanceFields & { contentId?: number; contentType?: string }) {
  // An edit can invalidate the original while this feed card still holds its snapshot.
  const draftRemoved = useContentContext((v) =>
    contentId && contentType ? v.state[contentType + contentId]?.originalContent === null : false
  );
  const originalContent = draftRemoved ? null : snapshotDraft;
  const [expanded, setExpanded] = useState(false);
  const draftId = useId();
  const seconds = Math.floor(typingDurationSec || 0);
  const minutes = Math.floor(seconds / 60);
  const typed = seconds >= 5 && !isCopyPasted;
  if (!typed && !isCopyPasted && !isAiPolished && !(Number(editedAt) > 0)) return null;

  return (
    <div className={metadataClass}>
      {typed && <span>Typed in {minutes > 0 ? `${minutes}m ` : ''}{seconds % 60}s</span>}
      {!!isCopyPasted && <span>Pasted</span>}
      {!!isAiPolished && (
        originalContent ? (
          <AiPolishedBadge
            expanded={expanded}
            controlsId={draftId}
            onToggle={() => setExpanded((open) => !open)}
          />
        ) : <AiPolishedBadge />
      )}
      <EditedBadge editedAt={editedAt} />
      {!!isAiPolished && originalContent && (
        <p id={draftId} hidden={!expanded} data-feed-card-interactive="true">
          <strong>Original draft:</strong>{' '}{originalContent}
        </p>
      )}
    </div>
  );
}
