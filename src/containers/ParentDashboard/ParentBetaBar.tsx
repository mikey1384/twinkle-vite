import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ParentLang } from './copy';

export default function ParentBetaBar({
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  onSelectLang,
  onToggleSimulateLoggedOut,
  onClearCookie
}: {
  lang: ParentLang;
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  onSelectLang: (lang: ParentLang) => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();

  return (
    <aside className="pd-beta-dock" aria-label="Piece C Owner Beta Controls">
      <button
        type="button"
        className="pd-beta-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="pd-beta-dot" aria-hidden="true" />
        <span>
          Beta C{loggedOutPreview ? ' · Logged-out' : via ? ` · ${via}` : ''}
        </span>
      </button>

      {expanded ? (
        <div className="pd-beta-panel">
          <div className="pd-beta-row">
            <span className="pd-beta-label">Lang</span>
            <div className="pd-beta-seg">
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
                English
              </button>
            </div>
          </div>

          <div className="pd-beta-row">
            <span className="pd-beta-label">Views</span>
            <div className="pd-beta-links">
              <button type="button" onClick={() => navigate(`/showcase?lang=${lang}`)}>
                Showcase
              </button>
              <button type="button" onClick={() => navigate(`/lumine-pass?lang=${lang}`)}>
                Lumine Pass
              </button>
              <button type="button" onClick={() => navigate(`/billing/manage?lang=${lang}`)}>
                Billing
              </button>
              <button type="button" onClick={() => navigate('/')}>
                Twinkle Home
              </button>
            </div>
          </div>

          <div className="pd-beta-actions">
            {isLoggedIn ? (
              <button
                type="button"
                className={`pd-beta-btn${loggedOutPreview ? ' is-active' : ''}`}
                disabled={busy}
                onClick={onToggleSimulateLoggedOut}
              >
                {loggedOutPreview ? 'Exit Logged-Out Sim' : 'Simulate Logged-Out'}
              </button>
            ) : null}
            {cookieActive ? (
              <button
                type="button"
                className="pd-beta-btn pd-beta-btn-quiet"
                disabled={busy}
                onClick={onClearCookie}
              >
                Clear Cookie
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </aside>
  );
}
