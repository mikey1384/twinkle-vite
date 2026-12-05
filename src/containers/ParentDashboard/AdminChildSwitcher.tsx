import React, { useState } from 'react';
import { PARENT_COPY, type ParentLang } from './copy';

export interface AdminCandidate {
  userId: number;
  username: string;
  writeMode: 'live' | 'simulated';
  isPinnedTestAccount: boolean;
  roleNote: { ko: string; en: string };
}

// Slim Owner Admin "Designate Child" ribbon that sits above the header.
// Pinned live test accounts (two-way writes) vs amber read-only simulated
// preview for real members (0 DB writes). Scrolls sideways on phones.
export default function AdminChildSwitcher({
  lang,
  currentChildId,
  currentChildUsername,
  simulatedWrites,
  pinnedAccounts,
  searchResults,
  searching,
  onSelectChild,
  onSearch
}: {
  lang: ParentLang;
  currentChildId: number;
  currentChildUsername: string;
  simulatedWrites: boolean;
  pinnedAccounts: AdminCandidate[];
  searchResults: AdminCandidate[];
  searching: boolean;
  onSelectChild: (childUserId: number) => void;
  onSearch: (q: string) => void;
}) {
  const t = PARENT_COPY[lang];
  const [query, setQuery] = useState('');

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSearch(query.trim());
  }

  return (
    <section
      className={`pd-owner${simulatedWrites ? ' is-simulated' : ''}`}
      aria-label={`${t.ownerBarTitle} · ${t.ownerBarSub}`}
    >
      <div className="pd-shell pd-owner-strip">
        <div className="pd-owner-tag">
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          <span>{t.ownerBarTitle}</span>
          <small>· {t.ownerBarSub}</small>
        </div>

        <span
          className={`pd-write-pill ${
            simulatedWrites ? 'is-sim' : 'is-live'
          }`}
        >
          <i aria-hidden="true" />
          {simulatedWrites ? t.ownerSimBadge : t.ownerLiveBadge}
        </span>

        <div
          className="pd-owner-accts"
          role="group"
          aria-label={t.ownerPresetsLabel}
        >
          {pinnedAccounts.map((acc) => {
            const active = acc.userId === currentChildId;
            return (
              <button
                key={acc.userId}
                type="button"
                className="pd-acct"
                aria-pressed={active}
                onClick={() => onSelectChild(acc.userId)}
              >
                <i className="pd-acct-dot" aria-hidden="true" />
                {acc.username}
                <span className="pd-acct-id">#{acc.userId}</span>
              </button>
            );
          })}
          {simulatedWrites &&
          !pinnedAccounts.some((acc) => acc.userId === currentChildId) ? (
            <span className="pd-acct is-sim" aria-current="true">
              <i className="pd-acct-dot" aria-hidden="true" />
              {currentChildUsername}
              <span className="pd-acct-id">#{currentChildId}</span>
            </span>
          ) : null}
        </div>

        <form className="pd-owner-search" onSubmit={handleSubmit} role="search">
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.ownerSearchPlaceholder}
            aria-label={t.ownerSearchPlaceholder}
          />
          <button type="submit" disabled={searching}>
            {t.ownerSearchBtn}
          </button>
        </form>
      </div>

      {searchResults.length > 0 ? (
        <div className="pd-shell pd-owner-results">
          {searchResults.map((cand) => {
            const active = cand.userId === currentChildId;
            return (
              <button
                key={cand.userId}
                type="button"
                className="pd-acct pd-owner-result"
                aria-pressed={active}
                onClick={() => onSelectChild(cand.userId)}
              >
                <strong>{cand.username}</strong>
                <span className="pd-acct-id">#{cand.userId}</span>
                <span
                  className={`pd-result-mode ${
                    cand.writeMode === 'live' ? 'is-live' : 'is-sim'
                  }`}
                >
                  {cand.writeMode === 'live' ? t.ownerResultLive : t.ownerResultSim}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {simulatedWrites ? (
        <div className="pd-owner-sim-notice" role="status">
          <div className="pd-shell">{t.ownerSimBanner}</div>
        </div>
      ) : null}
    </section>
  );
}
