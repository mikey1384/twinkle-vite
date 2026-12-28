import React, { useLayoutEffect, useRef } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { PAPER, paperTextButtonCls } from '../paperTheme';

export const REFLECTION_TOPIC_MAX_LENGTH = 200;

// The line above the writing on a Free Page (Mikey 12-28: "ideally user should
// be able to change that topic"). The word or advice is only a suggestion: the
// member can change it, or take it away and post with no topic at all.
export default function TopicField({
  topic,
  disabled,
  onChange
}: {
  topic: string;
  disabled?: boolean;
  onChange: (topic: string) => void;
}) {
  const fieldRef = useRef<HTMLTextAreaElement | null>(null);

  useLayoutEffect(() => {
    const field = fieldRef.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
  }, [topic]);

  return (
    <div className={wrapCls}>
      <textarea
        ref={fieldRef}
        aria-label="Topic (optional)"
        className={fieldCls}
        disabled={disabled}
        maxLength={REFLECTION_TOPIC_MAX_LENGTH}
        placeholder="Add a title (optional)"
        rows={1}
        value={topic}
        // one line of text, however it wraps
        onChange={(event) => onChange(event.target.value.replace(/\n/g, ' '))}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.preventDefault();
        }}
      />
      <div className={hintCls}>
        {topic.trim() ? (
          <>
            <span>Tap to change it, or</span>
            <button
              type="button"
              className={paperTextButtonCls}
              disabled={disabled}
              onClick={() => {
                onChange('');
                fieldRef.current?.focus();
              }}
            >
              remove it
            </button>
          </>
        ) : (
          <span>Leave it empty and no title shows</span>
        )}
      </div>
    </div>
  );
}

const wrapCls = css`
  width: 100%;
  max-width: calc(560 * var(--px));
  margin: 0 auto 1.2rem;
`;

const fieldCls = css`
  display: block;
  width: 100%;
  padding: 0.4rem 0.4rem 0.6rem;
  border: none;
  border-bottom: 2px solid ${PAPER.lineStrong};
  border-radius: 0;
  outline: none;
  background: none;
  color: ${PAPER.ink};
  font-family: ${PAPER.serif};
  font-size: 2.2rem;
  font-weight: 600;
  line-height: 1.3;
  text-align: center;
  resize: none;
  overflow: hidden;
  &:focus {
    border-bottom-color: ${PAPER.accent};
  }
  &::placeholder {
    color: ${PAPER.inkSoft};
    font-weight: 500;
    opacity: 1;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.9rem;
  }
`;

const hintCls = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  min-height: 2.8rem;
  color: ${PAPER.inkSoft};
  font-size: 1.3rem;
  button {
    padding: 0.3rem 0.2rem;
    font-size: 1.3rem;
    text-decoration: underline;
  }
`;
