import React from 'react';
import { css, cx } from '@emotion/css';
import { guestLead } from '~/ko/guestLang';

const underClass = css`
  display: block;
  margin-top: 0.15em;
  font-size: 0.88em;
  font-weight: inherit;
  opacity: 0.86;
  word-break: keep-all;
`;
// English under Korean stays quieter than it, also in a bold title
const quietClass = css`
  && {
    font-size: 0.8em;
    font-weight: 500;
  }
`;
const wholeWords = css`
  word-break: keep-all;
`;

/** Both languages, for signed-out pages that kids, parents and English speakers
 * all use (Mikey, 2027-01-02). Korean comes first on a device set to Korean.
 * `inline` is for buttons. */
export default function BothLanguages({
  en,
  ko,
  inline
}: {
  en: React.ReactNode;
  ko: React.ReactNode;
  inline?: boolean;
}) {
  const english = { lang: 'en', words: en };
  const korean = { lang: 'ko', words: ko };
  const [first, under] =
    guestLead === 'en' ? [english, korean] : [korean, english];
  return inline ? (
    <span>
      <span lang={first.lang}>{first.words}</span> ·{' '}
      <span lang={under.lang}>{under.words}</span>
    </span>
  ) : (
    <>
      <span lang={first.lang} className={wholeWords}>
        {first.words}
      </span>
      <span
        lang={under.lang}
        className={cx(underClass, guestLead !== 'en' && quietClass)}
      >
        {under.words}
      </span>
    </>
  );
}

/** One language when that is enough: both only where the device is set to Korean
 * and the site is in English. */
export function GuestWords(props: React.ComponentProps<typeof BothLanguages>) {
  if (guestLead === 'both') return <BothLanguages {...props} />;
  return guestLead === 'ko' ? (
    <span lang="ko" className={wholeWords}>
      {props.ko}
    </span>
  ) : (
    <>{props.en}</>
  );
}
