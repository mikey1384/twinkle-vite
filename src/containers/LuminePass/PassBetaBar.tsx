import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PassLang } from './copy';

export type OriginPreviewMode = 'stage5' | 'academy_wall';

export default function PassBetaBar({
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  originPreview,
  onSelectLang,
  onSelectOriginPreview,
  onToggleSimulateLoggedOut,
  onClearCookie
}: {
  lang: PassLang;
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  originPreview?: OriginPreviewMode;
  onSelectLang: (lang: PassLang) => void;
  onSelectOriginPreview?: (mode: OriginPreviewMode) => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();

  return (
    <aside className="lp-beta-dock" aria-label="Piece A Owner Beta Controls">
      <button
        type="button"
        className="lp-beta-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="lp-beta-dot" aria-hidden="true" />
        <span>
          Beta A{loggedOutPreview ? ' · Logged-out' : via ? ` · ${via}` : ''}
        </span>
      </button>

      {expanded ? (
        <div className="lp-beta-panel">
          <div className="lp-beta-row">
            <span className="lp-beta-label">Lang</span>
            <div className="lp-beta-seg">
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

          {onSelectOriginPreview && originPreview ? (
            <div className="lp-beta-row">
              <span className="lp-beta-label">Origin</span>
              <div className="lp-beta-seg">
                <button
                  type="button"
                  aria-pressed={originPreview === 'stage5'}
                  onClick={() => onSelectOriginPreview('stage5')}
                >
                  twinkle.network
                </button>
                <button
                  type="button"
                  aria-pressed={originPreview === 'academy_wall'}
                  onClick={() => onSelectOriginPreview('academy_wall')}
                >
                  twin-kle.com wall
                </button>
              </div>
            </div>
          ) : null}

          <div className="lp-beta-row">
            <span className="lp-beta-label">Views</span>
            <div className="lp-beta-links">
              <button type="button" onClick={() => navigate(`/lumine-pass?lang=${lang}`)}>
                Offer
              </button>
              <button type="button" onClick={() => navigate(`/lumine-pass/parent?lang=${lang}`)}>
                Parent
              </button>
              <button type="button" onClick={() => navigate(`/billing/manage?lang=${lang}`)}>
                Manage
              </button>
              <button type="button" onClick={() => navigate(`/term-pass?lang=${lang}`)}>
                Term Pass
              </button>
              <button type="button" onClick={() => navigate(`/showcase?lang=${lang}`)}>
                Showcase
              </button>
            </div>
          </div>

          <div className="lp-beta-actions">
            {isLoggedIn ? (
              <button
                type="button"
                className={`lp-beta-btn${loggedOutPreview ? ' is-active' : ''}`}
                disabled={busy}
                onClick={onToggleSimulateLoggedOut}
              >
                {loggedOutPreview ? 'Exit Logged-Out Sim' : 'Simulate Logged-Out'}
              </button>
            ) : null}
            {cookieActive ? (
              <button
                type="button"
                className="lp-beta-btn lp-beta-btn-quiet"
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
