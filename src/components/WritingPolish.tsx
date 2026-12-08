import React from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import type useWritingProvenance from '~/helpers/hooks/useWritingProvenance';

interface Props {
  writing: ReturnType<typeof useWritingProvenance>;
  disabled?: boolean;
}

const chip = css`
  border: 1px solid #dddaf2;
  border-radius: 999px;
  background: #f6f5fd;
  color: #504881;
  font: inherit;
  font-size: 1.2rem;
  font-weight: 600;
  padding: 0.45rem 0.8rem;
  white-space: nowrap;
  cursor: pointer;
  &:disabled {
    opacity: 0.5;
    cursor: default;
  }
`;
const strip = css`
  background: #f7f7fc;
  color: #424052;
  border-radius: 0.8rem;
  font-size: 1.35rem;
  line-height: 1.5;
  padding: 0.8rem 1rem;
  margin: 0.5rem 0;
  & p {
    margin: 0 0 0.6rem;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    max-height: 18rem;
    overflow: auto;
  }
  & button + button {
    margin-left: 0.5rem;
  }
`;

export function WritingPolishButton({ writing, disabled }: Props) {
  const request = useAppContext((v) => v.requestHelpers.polishWriting);
  if (writing.polished) {
    return (
      <button
        type="button"
        className={chip}
        disabled={disabled}
        onClick={writing.revert}
      >
        ✨ <span data-polish-label>AI-polished · </span>Revert
      </button>
    );
  }
  return (
    <button
      type="button"
      className={chip}
      title="Polish with AI"
      aria-label="Polish with AI"
      disabled={disabled || !writing.canPolish || writing.pending}
      onClick={() => void writing.polish(request)}
    >
      {writing.pending ? (
        '…'
      ) : (
        <>
          ✨<span data-polish-label> Polish</span>
        </>
      )}
    </button>
  );
}

export function WritingPolishPreview({ writing, disabled }: Props) {
  if (!writing.preview && !writing.notice) return null;
  return (
    <div className={strip} aria-live="polite">
      {writing.preview ? (
        <>
          <p>{writing.preview}</p>
          <button
            type="button"
            className={chip}
            disabled={disabled}
            onClick={writing.accept}
          >
            Use polished
          </button>
          <button type="button" className={chip} onClick={writing.dismiss}>
            Keep original
          </button>
        </>
      ) : (
        writing.notice
      )}
    </div>
  );
}
