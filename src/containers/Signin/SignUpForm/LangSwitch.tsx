import React from 'react';
import { css } from '@emotion/css';
import type { ParentLang } from '~/containers/ParentDashboard/copy';

export default function LangSwitch({
  lang,
  onChange
}: {
  lang: ParentLang;
  onChange: (lang: ParentLang) => void;
}) {
  return (
    <div
      className={switchClass}
      role="group"
      aria-label={lang === 'ko' ? '언어' : 'Language'}
    >
      {(['ko', 'en'] as const).map((value) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-pressed={lang === value}
          onClick={() => onChange(value)}
        >
          {value === 'ko' ? '한국어' : 'English'}
        </button>
      ))}
    </div>
  );
}

const switchClass = css`
  display: flex;
  width: fit-content;
  margin: 0 0 calc(14 * var(--px)) auto;
  padding: calc(3 * var(--px));
  border-radius: var(--tw-radius-md, 12px);
  background: var(--tw-well, #f1f5f9);
  button {
    min-height: calc(34 * var(--px));
    padding: 0 calc(12 * var(--px));
    border: 0;
    border-radius: calc(9 * var(--px));
    background: none;
    font: inherit;
    font-size: calc(13.5 * var(--px));
    font-weight: 700;
    color: var(--tw-muted, #64748b);
    cursor: pointer;
    &[aria-pressed='true'] {
      background: var(--tw-surface, #ffffff);
      color: var(--tw-ink, #0f172a);
      box-shadow: 0 1px 3px rgba(15, 23, 42, 0.14);
    }
    &:focus-visible {
      outline: none;
      box-shadow: 0 0 0 3px var(--tw-accent-ring, rgba(65, 140, 235, 0.22));
    }
  }
`;
