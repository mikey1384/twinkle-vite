import React from 'react';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import { isLumineHost } from '~/constants/siteBrand';
import { PARENT_COPY, type ParentLang } from './copy';

// The bar on top of every page for parents.
export default function ParentHeader({
  lang,
  onSelectLang,
  onHome,
  links,
  newReplies = 0,
  onFeedback,
  onSignOut
}: {
  lang: ParentLang;
  onSelectLang: (lang: ParentLang) => void;
  onHome: () => void;
  links?: React.ReactNode;
  // answers they haven't opened yet
  newReplies?: number;
  onFeedback?: () => void;
  onSignOut?: () => void;
}) {
  const t = PARENT_COPY[lang];
  return (
    <header className="pd-header">
      <div className="pd-shell pd-header-inner">
        <button
          type="button"
          className="pd-brand"
          aria-label={`${isLumineHost ? 'Lumine' : t.brandTitle} ${t.brandSub}`}
          onClick={onHome}
        >
          <span className="pd-brand-logo">
            <TwinkleLogo
              alwaysVisible
              linkHome={false}
              style={{ width: 'auto', height: 'auto' }}
            />
          </span>
          <span className="pd-brand-divider" aria-hidden="true" />
          <span className="pd-brand-sub">{t.brandSub}</span>
        </button>
        {links}
        <div className="pd-header-right">
          {onFeedback ? (
            <button
              type="button"
              className="pd-feedback-open"
              aria-label={newReplies ? `${t.feedbackOpen}. ${t.feedbackNew}` : t.feedbackOpen}
              onClick={onFeedback}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="is-long">{t.feedbackOpen}</span>
              <span className="is-short">{t.feedbackOpenShort}</span>
              {newReplies ? <i aria-hidden="true" /> : null}
            </button>
          ) : null}
          {onSignOut ? (
            <button type="button" className="pd-signout" onClick={onSignOut}>
              {t.navSignOut}
            </button>
          ) : null}
          <div
            className="pd-seg pd-lang-seg"
            role="group"
            aria-label={t.langLabel}
          >
            <button
              type="button"
              aria-pressed={lang === 'ko'}
              onClick={() => onSelectLang('ko')}
            >
              한국어
            </button>
            <button
              type="button"
              aria-pressed={lang === 'en'}
              onClick={() => onSelectLang('en')}
            >
              EN
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
