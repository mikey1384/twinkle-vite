import React from 'react';
import { css } from '@emotion/css';

const koreanClass = css`
  display: block;
  margin-top: 0.15em;
  font-size: 0.88em;
  font-weight: inherit;
  opacity: 0.86;
  word-break: keep-all;
`;

/** English with Korean under it, for signed-out pages that kids, parents and
 * English speakers all use (Mikey, 2027-01-02). `inline` is for buttons. */
export default function BothLanguages({
  en,
  ko,
  inline
}: {
  en: React.ReactNode;
  ko: React.ReactNode;
  inline?: boolean;
}) {
  if (inline) {
    return (
      <span>
        {en} · <span lang="ko">{ko}</span>
      </span>
    );
  }
  return (
    <>
      {en}
      <span lang="ko" className={koreanClass}>
        {ko}
      </span>
    </>
  );
}
