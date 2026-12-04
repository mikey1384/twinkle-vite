import React, { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ShowcaseEntryMode,
  ShowcaseGameItem,
  ShowcaseLang
} from './copy';

export interface BetaOgPreviewPayload {
  buildId: number;
  lang: 'ko' | 'en';
  creatorKind: 'student' | 'flagship';
  shareImagePipelineEligible: boolean;
  shareImageUrl: string | null;
  og: {
    siteName: string;
    pageTitle: string;
    ogTitle: string;
    description: string;
    url: string;
    imageUrl: string | null;
    imageWidth: number | null;
    imageHeight: number | null;
    twitterCard: string;
    metaTagsHtml: string;
  };
  kakaoWarnings: string[];
}

export default function BetaTesterBar({
  entryMode,
  lang,
  via,
  isLoggedIn,
  loggedOutPreview,
  cookieActive,
  busy,
  games,
  onSelectEntry,
  onSelectLang,
  onToggleSimulateLoggedOut,
  onClearCookie,
  onInspectOg
}: {
  entryMode: ShowcaseEntryMode;
  lang: ShowcaseLang;
  via: string | null;
  isLoggedIn: boolean;
  loggedOutPreview: boolean;
  cookieActive: boolean;
  busy: boolean;
  games: ShowcaseGameItem[];
  onSelectEntry: (mode: ShowcaseEntryMode, from?: string) => void;
  onSelectLang: (lang: ShowcaseLang) => void;
  onToggleSimulateLoggedOut: () => void;
  onClearCookie: () => void;
  onInspectOg: (buildId: number, lang: ShowcaseLang) => Promise<BetaOgPreviewPayload | null>;
}) {
  const [expanded, setExpanded] = useState(false);
  const [ogOpen, setOgOpen] = useState(false);
  const [ogBuildId, setOgBuildId] = useState<number>(games[0]?.buildId || 1499);
  const [ogLoading, setOgLoading] = useState(false);
  const [ogData, setOgData] = useState<BetaOgPreviewPayload | null>(null);
  const [ogError, setOgError] = useState<string | null>(null);
  const ogReqSeqRef = useRef(0);

  const runOgInspect = useCallback(
    async (targetId: number, targetLang: ShowcaseLang = lang) => {
      const seq = ++ogReqSeqRef.current;
      setOgBuildId(targetId);
      setOgLoading(true);
      setOgError(null);
      try {
        const result = await onInspectOg(targetId, targetLang);
        if (seq === ogReqSeqRef.current) {
          setOgData(result);
        }
      } catch (error: any) {
        if (seq === ogReqSeqRef.current) {
          setOgError(error?.message || 'Failed to load OG preview');
        }
      } finally {
        if (seq === ogReqSeqRef.current) {
          setOgLoading(false);
        }
      }
    },
    [lang, onInspectOg]
  );

  useEffect(() => {
    if (!ogOpen) return;
    void runOgInspect(ogBuildId, lang);
  }, [lang, ogBuildId, ogOpen, runOgInspect]);

  return (
    <aside className="ls-beta-dock" aria-label="Owner beta controls">
      <button
        type="button"
        className="ls-beta-toggle"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        <span className="ls-beta-dot" aria-hidden="true" />
        <span>
          Beta{loggedOutPreview ? ' · Logged-out' : via ? ` · ${via}` : ''}
        </span>
      </button>

      {expanded ? (
        <div className="ls-beta-panel">
          <div className="ls-beta-row">
            <span className="ls-beta-label">Entry</span>
            <div className="ls-beta-seg">
              <button
                type="button"
                aria-pressed={entryMode === 'default'}
                onClick={() => onSelectEntry('default')}
              >
                default
              </button>
              <button
                type="button"
                aria-pressed={entryMode === 'stage5'}
                onClick={() => onSelectEntry('stage5')}
              >
                @stage_5
              </button>
              <button
                type="button"
                aria-pressed={entryMode === 'badge'}
                onClick={() => onSelectEntry('badge', 'alzebra')}
              >
                badge:alzebra
              </button>
            </div>
          </div>

          <div className="ls-beta-row">
            <span className="ls-beta-label">Lang</span>
            <div className="ls-beta-seg">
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

          <div className="ls-beta-actions">
            {isLoggedIn ? (
              <button
                type="button"
                className={`ls-beta-btn${loggedOutPreview ? ' is-active' : ''}`}
                disabled={busy}
                onClick={onToggleSimulateLoggedOut}
              >
                {loggedOutPreview
                  ? 'Exit Logged-Out Simulation'
                  : 'Simulate Logged-Out Visitor'}
              </button>
            ) : null}
            {cookieActive ? (
              <button
                type="button"
                className="ls-beta-btn ls-beta-btn-quiet"
                disabled={busy}
                onClick={onClearCookie}
              >
                Clear Cookie
              </button>
            ) : null}
            <button
              type="button"
              className="ls-beta-btn ls-beta-btn-quiet"
              onClick={() => {
                const next = !ogOpen;
                if (next && games[0]?.buildId && !games.some((g) => g.buildId === ogBuildId)) {
                  setOgBuildId(games[0].buildId);
                }
                setOgOpen(next);
              }}
            >
              {ogOpen ? 'Hide OG Check' : 'Kakao OG Check'}
            </button>
          </div>

          {ogOpen ? (
            <div className="ls-beta-og">
              <div className="ls-beta-og-tabs">
                {games.map((g) => (
                  <button
                    key={g.buildId}
                    type="button"
                    aria-pressed={ogBuildId === g.buildId}
                    onClick={() => setOgBuildId(g.buildId)}
                  >
                    {g.title}
                  </button>
                ))}
              </div>
              {ogLoading ? (
                <p className="ls-beta-og-note">Loading OG preview…</p>
              ) : ogError ? (
                <p className="ls-beta-og-err">{ogError}</p>
              ) : ogData ? (
                <div className="ls-beta-og-card">
                  <div className="ls-beta-og-meta">
                    <b>{ogData.og.ogTitle}</b>
                    <span>{ogData.og.description}</span>
                    <em>
                      {ogData.og.siteName} · {ogData.og.imageWidth || '—'}×
                      {ogData.og.imageHeight || '—'} · {ogData.og.url}
                    </em>
                  </div>
                  {ogData.kakaoWarnings.length ? (
                    <ul className="ls-beta-og-warn">
                      {ogData.kakaoWarnings.map((w) => (
                        <li key={w}>{w}</li>
                      ))}
                    </ul>
                  ) : null}
                  <pre className="ls-beta-og-code">{ogData.og.metaTagsHtml}</pre>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </aside>
  );
}
