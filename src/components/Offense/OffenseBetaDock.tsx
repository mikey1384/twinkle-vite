import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './offenseBetaDock.css';

export interface OffenseBetaSegOption {
  key: string;
  label: string;
  pressed: boolean;
  onClick: () => void;
}

export interface OffenseBetaRow {
  label: string;
  options: OffenseBetaSegOption[];
}

export interface OffenseBetaNavLink {
  label: string;
  to: string;
}

export default function OffenseBetaDock({
  ariaLabel,
  badgeLabel,
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  inlineInFooter = false,
  simulateActiveLabel = 'Exit Logged-Out Sim',
  simulateIdleLabel = 'Simulate Logged-Out',
  extraRows = [],
  navLinks = [],
  extraActions,
  footerSlot,
  onSelectLang,
  onToggleSimulateLoggedOut,
  onClearCookie
}: {
  ariaLabel: string;
  badgeLabel: string;
  lang: 'ko' | 'en';
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  inlineInFooter?: boolean;
  simulateActiveLabel?: string;
  simulateIdleLabel?: string;
  extraRows?: OffenseBetaRow[];
  navLinks?: OffenseBetaNavLink[];
  extraActions?: React.ReactNode;
  footerSlot?: React.ReactNode;
  onSelectLang: (lang: 'ko' | 'en') => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const navigate = useNavigate();

  return (
    <aside
      className={`ob-beta-dock${inlineInFooter ? ' ob-beta-dock-inline-footer' : ''}`}
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className="ob-beta-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="ob-beta-dot" aria-hidden="true" />
        <span>
          {badgeLabel}
          {loggedOutPreview ? ' · Logged-out' : via ? ` · ${via}` : ''}
        </span>
      </button>

      {expanded ? (
        <div className="ob-beta-panel">
          {extraRows.map((row) => (
            <div key={row.label} className="ob-beta-row">
              <span className="ob-beta-label">{row.label}</span>
              <div className="ob-beta-seg">
                {row.options.map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    aria-pressed={opt.pressed}
                    onClick={opt.onClick}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          ))}

          <div className="ob-beta-row">
            <span className="ob-beta-label">Lang</span>
            <div className="ob-beta-seg">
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

          {navLinks.length > 0 ? (
            <div className="ob-beta-row">
              <span className="ob-beta-label">Views</span>
              <div className="ob-beta-links">
                {navLinks.map((item) => (
                  <button
                    key={item.to}
                    type="button"
                    onClick={() => navigate(item.to)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="ob-beta-actions">
            {isLoggedIn ? (
              <button
                type="button"
                className={`ob-beta-btn${loggedOutPreview ? ' is-active' : ''}`}
                disabled={busy}
                onClick={onToggleSimulateLoggedOut}
              >
                {loggedOutPreview ? simulateActiveLabel : simulateIdleLabel}
              </button>
            ) : null}
            {cookieActive ? (
              <button
                type="button"
                className="ob-beta-btn ob-beta-btn-quiet"
                disabled={busy}
                onClick={onClearCookie}
              >
                Clear Cookie
              </button>
            ) : null}
            {extraActions}
          </div>

          {footerSlot}
        </div>
      ) : null}
    </aside>
  );
}
