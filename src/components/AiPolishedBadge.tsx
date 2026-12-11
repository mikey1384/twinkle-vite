import React from 'react';
import { css, cx } from '@emotion/css';
import { Color } from '~/constants/css';

// The quiet "✨ AI-polished" mark shared by Daily Reflection cards and
// subject/comment provenance metadata: no pill, blue sparkle, italic label.
export const aiPolishedBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  color: ${Color.darkerGray()};
  font-size: 1.2rem;
  line-height: 1.15;
  white-space: nowrap;
`;

export const aiPolishedIconClass = css`
  color: ${Color.logoBlue()};
`;

const interactiveClass = css`
  background: transparent;
  border: 0;
  border-radius: 0.3rem;
  padding: 0;
  margin: 0;
  /* Match the static <span>: undo the UA button font (size stays from
     aiPolishedBadgeClass, so static and interactive render identically). */
  font-family: inherit;
  font-weight: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;

  @media (hover: hover) and (pointer: fine) {
    &:hover [data-ai-polished-label] {
      text-decoration: underline;
      text-underline-offset: 0.2rem;
    }
  }
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
`;

interface StaticProps {
  className?: string;
  onToggle?: undefined;
}

interface InteractiveProps {
  className?: string;
  onToggle: () => void;
  expanded: boolean;
  controlsId: string;
}

export default function AiPolishedBadge(
  props: StaticProps | InteractiveProps
) {
  const content = (
    <>
      <span aria-hidden="true" className={aiPolishedIconClass}>
        ✨
      </span>
      <span data-ai-polished-label style={{ fontStyle: 'italic' }}>
        AI-polished
      </span>
    </>
  );

  if (props.onToggle) {
    const { onToggle, expanded, controlsId, className } = props;
    return (
      <button
        type="button"
        data-polished
        data-feed-card-interactive="true"
        aria-expanded={expanded}
        aria-controls={controlsId}
        className={cx(aiPolishedBadgeClass, interactiveClass, className)}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        {content}
      </button>
    );
  }

  return (
    <span data-polished className={cx(aiPolishedBadgeClass, props.className)}>
      {content}
    </span>
  );
}
