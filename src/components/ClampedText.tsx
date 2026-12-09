import React, { useLayoutEffect, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';

// Line-clamped text with an inline "Read more" / "Show less" toggle that only
// appears when the text actually overflows its clamp.

const textClass = css`
  white-space: pre-wrap;
  overflow-wrap: anywhere;
`;

const clampedClass = css`
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const toggleClass = css`
  display: inline-block;
  margin-top: 0.2rem;
  padding: 0;
  border: none;
  background: none;
  font: inherit;
  font-size: 0.88em;
  font-weight: 700;
  color: var(--tw-accent-ink, #2563eb);
  cursor: pointer;
  &:hover {
    text-decoration: underline;
  }
  &:focus-visible {
    outline: 2px solid var(--tw-accent-ring, #93c5fd);
    outline-offset: 2px;
    border-radius: 4px;
  }
`;

export default function ClampedText({
  text,
  lines = 2,
  className,
  toggleClassName,
  quoted = false
}: {
  text: string;
  lines?: number;
  className?: string;
  toggleClassName?: string;
  quoted?: boolean;
}) {
  const textRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const element = textRef.current;
    if (!element || expanded) return;
    const measure = () =>
      setOverflowing(element.scrollHeight - element.clientHeight > 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [expanded, lines, text]);

  return (
    <div>
      <div
        ref={textRef}
        className={cx(textClass, !expanded && clampedClass, className)}
        style={expanded ? undefined : { WebkitLineClamp: lines }}
      >
        {quoted ? `“${text}”` : text}
      </div>
      {(overflowing || expanded) && (
        <button
          type="button"
          className={cx(toggleClass, toggleClassName)}
          aria-expanded={expanded}
          onClick={(event) => {
            event.stopPropagation();
            setExpanded((value) => !value);
          }}
        >
          {expanded ? 'Show less' : 'Read more'}
        </button>
      )}
    </div>
  );
}
