import React, { useEffect, useState } from 'react';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import type { PassLang } from './copy';
import { useFamilyFonts } from './useFamilyFonts';

export interface PassHeaderLink {
  key: string;
  label: string;
  onClick: () => void;
}

// Shared sticky header for every Family Membership route (/lumine-pass,
// /lumine-pass/parent, /lumine-pass/success, /billing/manage, /term-pass):
// the real Twinkle wordmark (switches to Lumine on lumine.app), a quiet page
// label, optional section links, and the KO/EN toggle.
export default function PassHeader({
  lang,
  subLabel,
  links = [],
  onHome,
  onSelectLang
}: {
  lang: PassLang;
  subLabel: string;
  links?: PassHeaderLink[];
  onHome: () => void;
  onSelectLang: (lang: PassLang) => void;
}) {
  const [scrolled, setScrolled] = useState(false);
  useFamilyFonts();

  useEffect(() => {
    // The app shell scrolls either the document or #App, so listen in the
    // capture phase (element scroll events do not bubble) and read both.
    const onScroll = () => {
      const appTop = document.getElementById('App')?.scrollTop || 0;
      setScrolled(Math.max(window.scrollY, appTop) > 8);
    };
    onScroll();
    document.addEventListener('scroll', onScroll, {
      capture: true,
      passive: true
    });
    return () =>
      document.removeEventListener('scroll', onScroll, { capture: true });
  }, []);

  return (
    <header className={`lp-header${scrolled ? ' is-scrolled' : ''}`}>
      <div className="lp-shell lp-header-inner">
        <button type="button" className="lp-brand" onClick={onHome}>
          <span className="lp-brand-logo">
            <TwinkleLogo
              alwaysVisible
              linkHome={false}
              style={{ width: 'auto', height: 'auto' }}
            />
          </span>
          <span className="lp-brand-sep" aria-hidden="true" />
          <span className="lp-brand-sub">{subLabel}</span>
        </button>

        {links.length > 0 ? (
          <nav className="lp-nav" aria-label={lang === 'ko' ? '페이지 메뉴' : 'Page'}>
            {links.map((link) => (
              <button
                key={link.key}
                type="button"
                className="lp-nav-link"
                onClick={link.onClick}
              >
                {link.label}
              </button>
            ))}
          </nav>
        ) : null}

        <div
          className="lp-lang-toggle"
          role="group"
          aria-label={lang === 'ko' ? '언어' : 'Language'}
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
    </header>
  );
}
