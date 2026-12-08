import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAppContext } from '~/contexts';
import TwinkleLogo from '~/containers/App/Header/TwinkleLogo';
import {
  SHOWCASE_COPY,
  SHOWCASE_NEWS_PAGE_LABELS,
  type ShowcaseLang
} from './copy';

// The Twinkle Newspaper is Lumine app #1929. Its current edition is served by
// the public, unauthenticated GET /build/1929/news/current endpoint, the same
// one the Newspaper app reads, so /showcase shows the real paper or nothing.
export const TWINKLE_NEWSPAPER_BUILD_ID = 1929;

export type ShowcaseNewsAttachmentKind = 'photo' | 'build' | 'ai_card' | 'arena_boss';

const VALID_ATTACHMENT_KINDS = new Set<string>(['photo', 'build', 'ai_card', 'arena_boss']);

export interface ShowcaseNewsStory {
  key: string;
  pageKey: string;
  category: string;
  occurredAt: number;
  headline: string;
  summary: string;
  sourceQuote: string;
  authorName: string;
  imageUrl: string | null;
  imageKind: ShowcaseNewsAttachmentKind | null;
}

export interface ShowcaseNewsPage {
  key: string;
  stories: ShowcaseNewsStory[];
}

export interface ShowcaseNewsEdition {
  dateKey: string;
  pages: ShowcaseNewsPage[];
  allStories: ShowcaseNewsStory[];
  readingMinutes: number;
}

function toText(value: unknown, max = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, max);
}

function toHttpsImage(value: unknown): string | null {
  const raw = toText(value, 1000);
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function normalizeStory(raw: any, pageKey: string): ShowcaseNewsStory | null {
  if (!raw || typeof raw !== 'object') return null;
  const headline = toText(raw.headline, 200);
  if (!headline) return null;
  const attachment = raw.attachment && typeof raw.attachment === 'object' ? raw.attachment : null;
  const imageUrl =
    attachment && attachment.isImage
      ? toHttpsImage(attachment.thumbUrl) || toHttpsImage(attachment.url)
      : null;
  const rawKind = toText(attachment?.kind, 32);
  const imageKind: ShowcaseNewsAttachmentKind | null = imageUrl
    ? VALID_ATTACHMENT_KINDS.has(rawKind)
      ? (rawKind as ShowcaseNewsAttachmentKind)
      : 'photo'
    : null;
  const occurredAtNum = Number(raw.occurredAt);
  const occurredAtRaw =
    Number.isFinite(occurredAtNum) && occurredAtNum > 0 ? occurredAtNum : 0;
  return {
    key: toText(raw.eventKey, 200) || `${pageKey}:${headline}`,
    pageKey,
    category: toText(raw.category, 60),
    // event timestamps are unix seconds; tolerate milliseconds too
    occurredAt: occurredAtRaw > 1e12 ? Math.floor(occurredAtRaw / 1000) : occurredAtRaw,
    headline,
    summary: toText(raw.summary, 1200),
    sourceQuote: toText(raw.sourceQuote, 600),
    authorName: toText(raw.author?.username, 80),
    imageUrl,
    imageKind
  };
}

export function normalizeShowcaseNewsEdition(state: any): ShowcaseNewsEdition | null {
  const edition = state?.edition?.edition;
  if (!edition || typeof edition !== 'object') return null;
  const seen = new Set<string>();
  const pages: ShowcaseNewsPage[] = [];
  const rawPages: any[] = Array.isArray(edition.pages) ? edition.pages : [];

  const pushPage = (key: string, items: any[]) => {
    const stories: ShowcaseNewsStory[] = [];
    for (const item of items) {
      const story = normalizeStory(item, key);
      if (!story || seen.has(story.key)) continue;
      seen.add(story.key);
      stories.push(story);
    }
    if (!stories.length) return;
    // Merge repeated page keys so tab keys stay unique.
    const existing = pages.find((page) => page.key === key);
    if (existing) existing.stories.push(...stories);
    else pages.push({ key, stories });
  };

  if (rawPages.length) {
    for (const page of rawPages) {
      const key = toText(page?.key, 40) || 'front';
      pushPage(key, [
        ...(Array.isArray(page?.announcements) ? page.announcements : []),
        page?.lead,
        ...(Array.isArray(page?.stories) ? page.stories : [])
      ]);
    }
  } else {
    // version 1 editions: lead + highlights + briefs
    pushPage('front', [
      ...(Array.isArray(edition.announcements) ? edition.announcements : []),
      edition.lead,
      ...(Array.isArray(edition.highlights) ? edition.highlights : [])
    ]);
    pushPage('notices', Array.isArray(edition.briefs) ? edition.briefs : []);
  }

  const allStories = pages.flatMap((page) => page.stories);
  if (!allStories.length) return null;
  const words = allStories.reduce(
    (sum, story) =>
      sum + `${story.headline} ${story.summary} ${story.sourceQuote}`.split(/\s+/).length,
    0
  );
  return {
    dateKey: toText(edition.dateKey, 20),
    pages,
    allStories,
    readingMinutes: Math.max(1, Math.round(words / 200))
  };
}

export function useShowcaseNewspaper(enabled: boolean) {
  const getBuildTwinkleNews = useAppContext(
    (v) => v.requestHelpers.getBuildTwinkleNews
  );
  const [edition, setEdition] = useState<ShowcaseNewsEdition | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'ready' | 'unavailable'>('idle');

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus('loading');
    (async () => {
      try {
        const state = await getBuildTwinkleNews({ buildId: TWINKLE_NEWSPAPER_BUILD_ID });
        if (cancelled) return;
        const normalized = normalizeShowcaseNewsEdition(state);
        setEdition(normalized);
        setStatus(normalized ? 'ready' : 'unavailable');
      } catch {
        if (cancelled) return;
        setEdition(null);
        setStatus('unavailable');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, getBuildTwinkleNews]);

  return { edition, status };
}

export function formatRelativeTime(unixSeconds: number, lang: ShowcaseLang) {
  if (!unixSeconds || !Number.isFinite(unixSeconds)) return '';
  const diff = Math.round(unixSeconds - Date.now() / 1000);
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(lang === 'ko' ? 'ko' : 'en', { numeric: 'auto' });
  if (abs < 60) return rtf.format(0, 'minute');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}

const PAGE_TONES: Record<string, { color: string; tint: string }> = {
  front: { color: '#418ceb', tint: '#eaf3fe' },
  community: { color: '#28b62c', tint: '#eaf8eb' },
  notices: { color: '#ff8c00', tint: '#fff7ed' },
  scores: { color: '#422006', tint: '#fff8e1' },
  marketplace: { color: '#64748b', tint: '#f1f5f9' }
};

export function newsPageTone(pageKey: string) {
  return Object.prototype.hasOwnProperty.call(PAGE_TONES, pageKey)
    ? PAGE_TONES[pageKey]
    : PAGE_TONES.marketplace;
}

export function newsPageLabel(pageKey: string, lang: ShowcaseLang) {
  const labels: Record<string, string> = SHOWCASE_NEWS_PAGE_LABELS[lang];
  return Object.prototype.hasOwnProperty.call(labels, pageKey)
    ? labels[pageKey]
    : labels.front;
}

function artKindClass(kind: ShowcaseNewsAttachmentKind | null) {
  if (kind === 'ai_card') return ' is-ai-card';
  if (kind === 'arena_boss') return ' is-arena-boss';
  if (kind === 'build') return ' is-build';
  return '';
}

function LeadStoryCard({
  story,
  lang,
  onOpen
}: {
  story: ShowcaseNewsStory;
  lang: ShowcaseLang;
  onOpen: (key: string) => void;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showArt = Boolean(story.imageUrl && failedSrc !== story.imageUrl);
  if (showArt) {
    return (
      <button type="button" className="ls-lead" onClick={() => onOpen(story.key)}>
        <span className={`ls-lead-art${artKindClass(story.imageKind)}`}>
          <img
            src={story.imageUrl!}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(story.imageUrl)}
          />
        </span>
        <Kicker pageKey={story.pageKey} lang={lang} />
        <span className="ls-lead-h">{story.headline}</span>
        {story.summary ? <span className="ls-dek">{story.summary}</span> : null}
        <Byline story={story} lang={lang} />
      </button>
    );
  }

  const tone = newsPageTone(story.pageKey);
  return (
    <button
      type="button"
      className="ls-lead ls-lead-text"
      onClick={() => onOpen(story.key)}
    >
      <span
        className="ls-lead-badge"
        style={{ background: tone.tint, color: tone.color }}
      >
        <i style={{ background: tone.color }} aria-hidden="true" />
        {newsPageLabel(story.pageKey, lang)}
      </span>
      <span className="ls-lead-h">{story.headline}</span>
      {story.summary ? (
        <span className="ls-dek ls-dek-text">{story.summary}</span>
      ) : null}
      {story.sourceQuote ? (
        <span className="ls-lead-quote">
          “{story.sourceQuote}”
          {story.authorName ? <small>— {story.authorName}</small> : null}
        </span>
      ) : null}
      <Byline story={story} lang={lang} />
    </button>
  );
}

function BriefStoryCard({
  story,
  lang,
  onOpen
}: {
  story: ShowcaseNewsStory;
  lang: ShowcaseLang;
  onOpen: (key: string) => void;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showArt = Boolean(story.imageUrl && failedSrc !== story.imageUrl);
  return (
    <button
      type="button"
      className={`ls-brief${showArt ? '' : ' is-text-only'}`}
      onClick={() => onOpen(story.key)}
    >
      {showArt ? (
        <span className={`ls-brief-art${artKindClass(story.imageKind)}`}>
          <img
            src={story.imageUrl!}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(story.imageUrl)}
          />
        </span>
      ) : null}
      <span className="ls-brief-txt">
        <Kicker pageKey={story.pageKey} lang={lang} />
        <span className="ls-brief-h">{story.headline}</span>
        <Byline story={story} lang={lang} />
      </span>
    </button>
  );
}

function ReaderStoryArt({ story }: { story: ShowcaseNewsStory }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!story.imageUrl || failedSrc === story.imageUrl) return null;
  return (
    <span className={`ls-lead-art ls-r-art${artKindClass(story.imageKind)}`}>
      <img
        src={story.imageUrl}
        alt=""
        loading="lazy"
        decoding="async"
        onError={() => setFailedSrc(story.imageUrl)}
      />
    </span>
  );
}

function Kicker({ pageKey, lang }: { pageKey: string; lang: ShowcaseLang }) {
  const tone = newsPageTone(pageKey);
  return (
    <span className="ls-kicker" style={{ color: tone.color }}>
      <i style={{ background: tone.color }} aria-hidden="true" />
      {newsPageLabel(pageKey, lang)}
    </span>
  );
}

function Byline({ story, lang }: { story: ShowcaseNewsStory; lang: ShowcaseLang }) {
  const copy = SHOWCASE_COPY[lang];
  const when = formatRelativeTime(story.occurredAt, lang);
  if (!story.authorName && !when) return null;
  return (
    <span className="ls-byline">
      {story.authorName ? (
        <>
          <span className="ls-byline-av" aria-hidden="true">
            {story.authorName.slice(0, 1).toUpperCase()}
          </span>
          <span>{copy.npBy(story.authorName)}</span>
        </>
      ) : null}
      {story.authorName && when ? <i className="ls-byline-dot" aria-hidden="true" /> : null}
      {when ? <span>{when}</span> : null}
    </span>
  );
}

export function NewspaperMastIcon({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="15" height="16" rx="2.5" stroke="#fff" strokeWidth="2" />
      <path d="M18 8h2.5v9.5A2.5 2.5 0 0 1 18 20" stroke="#fff" strokeWidth="2" />
      <rect x="6" y="7.5" width="9" height="4" rx="1" fill="#61e265" />
      <path d="M6 14.5h9M6 17h6" stroke="#418ceb" strokeWidth="2" />
    </svg>
  );
}

export function NewspaperSection({
  lang,
  edition,
  status
}: {
  lang: ShowcaseLang;
  edition: ShowcaseNewsEdition | null;
  status: 'idle' | 'loading' | 'ready' | 'unavailable';
}) {
  const copy = SHOWCASE_COPY[lang];
  const [tab, setTab] = useState('top');
  const [readerOpen, setReaderOpen] = useState(false);
  const [readerTarget, setReaderTarget] = useState<string | null>(null);

  const tabs = useMemo(() => {
    if (!edition) return [];
    return [
      { key: 'top', label: copy.npTopStories },
      ...edition.pages
        .filter((page) => page.key !== 'front')
        .map((page) => ({ key: page.key, label: newsPageLabel(page.key, lang) }))
    ];
  }, [copy.npTopStories, edition, lang]);

  useEffect(() => {
    if (!tabs.some((t) => t.key === tab)) setTab('top');
  }, [tab, tabs]);

  const visibleStories = useMemo(() => {
    if (!edition) return [];
    if (tab === 'top') {
      const front = edition.pages.find((page) => page.key === 'front');
      return (front?.stories.length ? front.stories : edition.allStories).slice(0, 4);
    }
    return (edition.pages.find((page) => page.key === tab)?.stories || []).slice(0, 4);
  }, [edition, tab]);

  const openReader = useCallback((storyKey: string | null) => {
    setReaderTarget(storyKey);
    setReaderOpen(true);
  }, []);

  const [lead, ...side] = visibleStories;

  return (
    <section className="ls-sec" id="newspaper">
      <div className="ls-wrap">
        <div className="ls-card ls-paper">
          <div className="ls-mast">
            <div className="ls-mast-l">
              <span className="ls-mast-ico">
                <NewspaperMastIcon />
              </span>
              <div>
                <div className="ls-mast-name">
                  <span className="ls-mast-logo">
                    <TwinkleLogo alwaysVisible linkHome={false} style={{ width: 'auto', height: 'auto' }} />
                  </span>
                  <span>{copy.npName}</span>
                </div>
                <span className="ls-mast-tag">{copy.npTag}</span>
              </div>
            </div>
            {edition ? (
              <div className="ls-mast-r">
                <b>{edition.dateKey ? copy.npDate(edition.dateKey) : copy.pulseLatest}</b>
                <span>{copy.npDaily}</span>
              </div>
            ) : null}
          </div>

          {status !== 'ready' || !edition ? (
            <div className="ls-paper-empty" role="status">
              {status === 'unavailable' ? copy.npUnavailable : copy.npLoading}
            </div>
          ) : (
            <>
              <div className="ls-tabs-row">
                {tabs.length > 1 ? (
                  <div className="ls-seg ls-tabs" role="group" aria-label={copy.npName}>
                    {tabs.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={tab === t.key}
                        onClick={() => setTab(t.key)}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                ) : (
                  <span />
                )}
                <span className="ls-free">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#28b62c" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                  {copy.npFree}
                </span>
              </div>

              <div className={`ls-front${side.length ? '' : ' is-single'}`} key={tab}>
                {lead ? (
                  <LeadStoryCard story={lead} lang={lang} onOpen={openReader} />
                ) : null}
                {side.length ? (
                  <div className="ls-side">
                    <span className="ls-side-h">
                      {tab === 'top' ? copy.npTopStories : newsPageLabel(tab, lang)}
                    </span>
                    {side.map((story) => (
                      <BriefStoryCard
                        key={story.key}
                        story={story}
                        lang={lang}
                        onOpen={openReader}
                      />
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="ls-paper-foot">
                <p>{copy.npStories(edition.allStories.length, edition.readingMinutes)}</p>
                <button type="button" className="ls-btn ls-btn-blue" onClick={() => openReader(null)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 5.5C4.5 4 8 4 12 6c4-2 7.5-2 10-.5V19c-2.5-1.5-6-1.5-10 .5-4-2-7.5-2-10-.5z" />
                    <path d="M12 6v13.5" />
                  </svg>
                  {copy.npReadAll}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {readerOpen && edition ? (
        <NewspaperReader
          lang={lang}
          edition={edition}
          targetKey={readerTarget}
          onClose={() => setReaderOpen(false)}
        />
      ) : null}
    </section>
  );
}

function NewspaperReader({
  lang,
  edition,
  targetKey,
  onClose
}: {
  lang: ShowcaseLang;
  edition: ShowcaseNewsEdition;
  targetKey: string | null;
  onClose: () => void;
}) {
  const copy = SHOWCASE_COPY[lang];
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // The app shell may scroll #App instead of the document; lock both.
    const appEl = document.getElementById('App');
    const prevAppOverflow = appEl ? appEl.style.overflow : '';
    if (appEl) appEl.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      // Keep Tab focus inside the dialog (aria-modal).
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const focusables = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
        )
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !dialogRef.current.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !dialogRef.current.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    closeRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = prevOverflow;
      if (appEl) appEl.style.overflow = prevAppOverflow;
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocus && prevFocus.isConnected) prevFocus.focus({ preventScroll: true });
    };
  }, []);

  const scrollToStory = useCallback((key: string) => {
    const body = bodyRef.current;
    if (!body) return;
    const target = body.querySelector<HTMLElement>(`[data-story-key="${CSS.escape(key)}"]`);
    if (target) body.scrollTo({ top: target.offsetTop - 12, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!targetKey) return;
    const raf = window.requestAnimationFrame(() => scrollToStory(targetKey));
    return () => window.cancelAnimationFrame(raf);
  }, [scrollToStory, targetKey]);

  const editionLabel = edition.dateKey ? copy.npDate(edition.dateKey) : copy.pulseLatest;

  return (
    <div
      className="ls-reader-scrim"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="ls-reader"
        role="dialog"
        aria-modal="true"
        aria-label={`${copy.npName} · ${editionLabel}`}
      >
        <div className="ls-reader-top">
          <span className="ls-reader-logo">
            <TwinkleLogo alwaysVisible linkHome={false} style={{ width: 'auto', height: 'auto' }} />
          </span>
          <span className="ls-reader-ed">
            {copy.npName} · {editionLabel}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="ls-reader-x"
            aria-label={copy.npClose}
            onClick={onClose}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M3 3l8 8M11 3l-8 8" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <div className="ls-reader-body" ref={bodyRef}>
          <nav className="ls-toc" aria-label={copy.npContents}>
            <b>{copy.npContents}</b>
            <ol>
              {edition.allStories.map((story, index) => (
                <li key={story.key}>
                  <button type="button" onClick={() => scrollToStory(story.key)}>
                    <span>{String(index + 1).padStart(2, '0')}</span>
                    {story.headline}
                  </button>
                </li>
              ))}
            </ol>
          </nav>
          {edition.allStories.map((story) => (
            <article key={story.key} className="ls-r-story" data-story-key={story.key}>
              <Kicker pageKey={story.pageKey} lang={lang} />
              <h2>{story.headline}</h2>
              <Byline story={story} lang={lang} />
              <ReaderStoryArt story={story} />
              {story.summary
                ? story.summary
                    .split(/\n+/)
                    .filter(Boolean)
                    .map((para, i) => (
                      <p key={i} className="ls-r-txt">
                        {para}
                      </p>
                    ))
                : null}
              {story.sourceQuote ? (
                <blockquote className="ls-r-pull">
                  “{story.sourceQuote}”
                  {story.authorName ? <small>— {story.authorName}</small> : null}
                </blockquote>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
