import React from 'react';
import { Link } from 'react-router-dom';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import type { PASS_COPY } from './copy';

type PassCopy = (typeof PASS_COPY)['ko'] | (typeof PASS_COPY)['en'];

// Quiet footer: wordmark, plain links, and the required seller / legal notice
// (kept in small print here instead of as header badges).
export default function PassFooter({ t }: { t: PassCopy }) {
  return (
    <footer className="lp-site-foot">
      <div className="lp-site-foot-row">
        <span className="lp-site-foot-logo">
          <TwinkleLogo alwaysVisible linkHome={false} style={{ width: 'auto', height: 'auto' }} />
        </span>
        <nav aria-label="Footer">
          <Link to="/privacy">{t.footerPrivacy}</Link>
          <a href="mailto:support@twinkle.network">{t.footerHelp}</a>
        </nav>
        <span>{t.footerCopy}</span>
      </div>
      <div className="lp-legal">
        <p>{t.arenaExclusionBody}</p>
        <p>{t.footerLegal}</p>
        <p>{t.footerSeller}</p>
      </div>
    </footer>
  );
}
