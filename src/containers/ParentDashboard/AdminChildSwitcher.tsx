import React, { useState } from 'react';
import { PARENT_COPY, type ParentLang } from './copy';

export interface AdminCandidate {
  userId: number;
  username: string;
  writeMode: 'live' | 'simulated';
  isPinnedTestAccount: boolean;
  roleNote: { ko: string; en: string };
}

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
      className={`pd-owner-switcher${simulatedWrites ? ' is-simulated' : ''}`}
      aria-label={t.ownerBarTitle}
    >
      <div className="pd-owner-top">
        <div className="pd-owner-title-row">
          <span className="pd-owner-tag">{t.ownerBarTitle}</span>
          <span
            className={`pd-write-pill ${
              simulatedWrites ? 'pd-write-pill-sim' : 'pd-write-pill-live'
            }`}
          >
            {simulatedWrites ? t.ownerSimBadge : t.ownerLiveBadge}
          </span>
        </div>

        <form className="pd-owner-search" onSubmit={handleSubmit}>
          <input
            type="text"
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

      <div className="pd-owner-presets" role="group" aria-label="Pinned test accounts">
        {pinnedAccounts.map((acc) => {
          const active = acc.userId === currentChildId;
          return (
            <button
              key={acc.userId}
              type="button"
              className={`pd-preset-chip${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => onSelectChild(acc.userId)}
            >
              <span className="pd-preset-dot pd-dot-live" aria-hidden="true" />
              <span className="pd-preset-name">{acc.username}</span>
              <span className="pd-preset-id">#{acc.userId}</span>
            </button>
          );
        })}
        {simulatedWrites &&
        !pinnedAccounts.some((acc) => acc.userId === currentChildId) ? (
          <span className="pd-preset-chip is-active is-sim-chip">
            <span className="pd-preset-dot pd-dot-sim" aria-hidden="true" />
            <span className="pd-preset-name">{currentChildUsername}</span>
            <span className="pd-preset-id">#{currentChildId}</span>
          </span>
        ) : null}
      </div>

      {searchResults.length > 0 ? (
        <div className="pd-owner-results">
          {searchResults.map((cand) => {
            const active = cand.userId === currentChildId;
            return (
              <button
                key={cand.userId}
                type="button"
                className={`pd-search-result${active ? ' is-active' : ''}`}
                onClick={() => onSelectChild(cand.userId)}
              >
                <span className="pd-search-result-main">
                  <strong>{cand.username}</strong>{' '}
                  <span className="pd-preset-id">#{cand.userId}</span>
                </span>
                <span
                  className={`pd-write-pill-sm ${
                    cand.writeMode === 'live' ? 'is-live' : 'is-sim'
                  }`}
                >
                  {cand.writeMode === 'live' ? 'LIVE' : 'READ-ONLY'}
                </span>
              </button>
            );
          })}
        </div>
      ) : null}

      {simulatedWrites ? (
        <div className="pd-owner-sim-notice" role="status">
          {t.ownerSimBanner}
        </div>
      ) : null}
    </section>
  );
}
