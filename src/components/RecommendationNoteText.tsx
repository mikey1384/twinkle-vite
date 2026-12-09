import React, { useState } from 'react';
import { css } from '@emotion/css';
import { shouldCollapseNote, truncateNote } from '~/helpers/recommendationNotes';

const noteTextCss = css`
  white-space: pre-wrap;
  word-break: break-word;
  overflow-wrap: anywhere;
`;

const toggleCss = css`
  display: inline;
  margin-left: 0.35em;
  padding: 0;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 0.92em;
  font-style: normal;
  font-weight: 700;
  opacity: 0.78;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    opacity: 1;
  }
`;

// One saved recommendation note, everywhere it is shown (the strip on feed
// cards, posts and comments, and the Recommenders list): newlines kept, long
// notes collapsed to a short preview with a quiet Show more / Show less.
export default function RecommendationNoteText({
  text,
  className,
  style
}: {
  text: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [expanded, setExpanded] = useState(false);
  const note = String(text || '').trim();
  if (!note) return null;
  const collapsible = shouldCollapseNote(note);
  return (
    <>
      <q
        className={`${noteTextCss}${className ? ` ${className}` : ''}`}
        style={style}
      >
        {collapsible && !expanded ? truncateNote(note) : note}
      </q>
      {collapsible && (
        <button
          type="button"
          className={toggleCss}
          aria-expanded={expanded}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </>
  );
}
