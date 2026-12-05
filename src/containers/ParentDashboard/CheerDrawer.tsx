import React, { useEffect, useRef, useState } from 'react';
import AppCover from './AppCover';
import type { ParentCopy } from './copy';
import type { CheerKind, PortfolioApp } from './types';

// Live Cheer Drawer: a side panel on desktop and a bottom sheet on phones.
// Sends through the real sendParentDashboardCheer request (via onSubmit);
// sending is turned off in the owner's read-only simulated preview.
export default function CheerDrawer({
  t,
  open,
  childName,
  apps,
  activeBuildId,
  cheerKind,
  cheerNote,
  busy,
  readOnly,
  error,
  onSelectApp,
  onSelectKind,
  onChangeNote,
  onSubmit,
  onClose
}: {
  t: ParentCopy;
  open: boolean;
  childName: string;
  apps: PortfolioApp[];
  activeBuildId: number | null;
  cheerKind: CheerKind;
  cheerNote: string;
  busy: boolean;
  readOnly: boolean;
  error: string;
  onSelectApp: (buildId: number) => void;
  onSelectKind: (kind: CheerKind) => void;
  onChangeNote: (note: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);

  const returnFocusRef = useRef<HTMLElement | null>(null);
  // Keep the last app rendered while the panel slides out after closing
  const [shownBuildId, setShownBuildId] = useState<number | null>(activeBuildId);
  useEffect(() => {
    if (open && activeBuildId !== null) setShownBuildId(activeBuildId);
  }, [open, activeBuildId]);
  const displayId = open ? activeBuildId : shownBuildId;
  const appIndex = apps.findIndex((item) => item.buildId === displayId);
  const app = appIndex >= 0 ? apps[appIndex] : null;

  useEffect(() => {
    if (!open) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      (
        panel?.querySelector<HTMLElement>('.pd-quick button') ||
        panel?.querySelector<HTMLElement>('.pd-drawer-x')
      )?.focus();
    }, 80);
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      // Keep keyboard focus inside the modal panel
      const focusable = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input, select'
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && (active === first || !panelRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !panelRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', handleKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflow;
      returnFocusRef.current?.focus?.();
    };
  }, [open, onClose]);

  const kinds: Array<[CheerKind, string]> = [
    ['played_together', t.cheerKindPlayed],
    ['applause', t.cheerKindApplause],
    ['proud_note', t.cheerKindProud]
  ];

  return (
    <>
      <div
        className={`pd-scrim${open ? ' is-open' : ''}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        className={`pd-drawer${open ? ' is-open' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!open}
        aria-labelledby="pd-drawer-title"
      >
        {app ? (
          <>
            <div className="pd-drawer-grab" aria-hidden="true" />
            <div className="pd-drawer-head">
              <div className="pd-drawer-thumb" aria-hidden="true">
                <AppCover
                  title={app.title}
                  thumbnailUrl={app.thumbnailUrl}
                  index={appIndex}
                />
              </div>
              <div className="pd-drawer-titles">
                <h3 id="pd-drawer-title">{app.title}</h3>
                <p>
                  {t.cheerDrawerPre}
                  {childName}
                  {t.cheerDrawerPost}
                </p>
              </div>
              <button
                type="button"
                className="pd-drawer-x"
                aria-label={t.cheerCancelBtn}
                onClick={onClose}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6 6 18"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            {apps.length > 1 ? (
              <div className="pd-seg pd-drawer-apps" role="group" aria-label={t.cheerAppPicker}>
                {apps.map((item) => (
                  <button
                    key={item.buildId}
                    type="button"
                    aria-pressed={item.buildId === app.buildId}
                    onClick={() => onSelectApp(item.buildId)}
                  >
                    {item.title}
                  </button>
                ))}
              </div>
            ) : null}

            <a
              className="pd-together"
              href={app.playUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
                <rect width="34" height="34" rx="11" fill="#418ceb" />
                <path
                  d="M13 10.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L14.2 9.8a.8.8 0 0 0-1.2.7z"
                  fill="#fff"
                />
              </svg>
              <span className="pd-together-copy">
                <b>{t.cheerTogetherTitle}</b>
                <span>{t.cheerTogetherBody}</span>
              </span>
              <svg
                className="pd-together-arrow"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M5 12h14M13 6l6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>

            <div className="pd-eyebrow">{t.cheerQuickLabel}</div>
            <div className="pd-quick" role="group" aria-label={t.cheerQuickLabel}>
              {kinds.map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={cheerKind === kind}
                  onClick={() => onSelectKind(kind)}
                >
                  {label}
                </button>
              ))}
            </div>
            <textarea
              className="pd-drawer-note"
              value={cheerNote}
              maxLength={240}
              aria-label={t.cheerNoteLabel}
              placeholder={t.cheerPlaceholder}
              onChange={(e) => onChangeNote(e.target.value)}
            />

            {error && open ? (
              <p className="pd-drawer-error" role="alert">
                {error}
              </p>
            ) : null}

            {readOnly ? (
              <p className="pd-drawer-readonly" role="note">
                {t.cheerSimDisabled}
              </p>
            ) : null}

            <div className="pd-drawer-foot">
              <button
                type="button"
                className="pd-btn pd-btn-orange"
                disabled={busy || readOnly}
                onClick={onSubmit}
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="#fff" aria-hidden="true">
                  <path d="M12 21s-7.5-4.6-9.6-9.3C1 8.4 3 5 6.4 5c2.1 0 3.6 1.2 4.4 2.5h2.4C14 6.2 15.5 5 17.6 5 21 5 23 8.4 21.6 11.7 19.5 16.4 12 21 12 21z" />
                </svg>
                {busy ? t.cheerSending : t.cheerSendBtn}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </>
  );
}
