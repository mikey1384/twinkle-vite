import React from 'react';
import { css, cx } from '@emotion/css';
import { countGuest } from '~/helpers/koreanCounts';
import { uiLang } from './index';
import { guestLead, pickGuestUiLang } from './guestLang';
import { switchUiLang } from './useUiLang';

/** 한국어 | English, in plain sight (Mikey, 2027-01-02: not inside the menu). */
export default function LangSwitch({
  userId,
  wide,
  className
}: {
  // 0: someone who isn't logged in
  userId: number;
  wide?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label="언어 · Language"
      className={cx(
        className,
        css`
          display: ${wide ? 'flex' : 'inline-flex'};
          flex-shrink: 0;
          margin: ${wide ? '12px 12px 0' : '0 12px 0 0'};
          padding: 2px;
          border: 1px solid var(--ui-border);
          border-radius: 999px;
          background: #f3f4f6;
          button {
            flex: 1;
            min-height: ${wide ? '40px' : '26px'};
            padding: 0 10px;
            border: 0;
            border-radius: 999px;
            background: none;
            color: #6b7280;
            font: inherit;
            font-size: ${wide ? '15px' : '12px'};
            font-weight: 700;
            white-space: nowrap;
            cursor: pointer;
          }
          button[aria-pressed='true'] {
            background: #fff;
            color: #1f2937;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
            cursor: default;
          }
          @media (max-width: 1100px) {
            button {
              padding: 0 ${wide ? '10px' : '8px'};
            }
          }
        `
      )}
    >
      {(['ko', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={uiLang === lang}
          onClick={() => {
            if (!userId) {
              // English on a Korean device also puts the explanations in English
              if (uiLang !== lang || guestLead === 'both') {
                countGuest(lang === 'ko' ? 'to_korean' : 'to_english');
                pickGuestUiLang(lang);
              }
            } else if (uiLang !== lang) switchUiLang(userId);
          }}
        >
          {lang === 'ko' ? '한국어' : wide ? 'English' : 'EN'}
        </button>
      ))}
    </div>
  );
}
