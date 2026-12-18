import React, { useEffect, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import { embedCard } from '~/components/embedCardStyles';
import { useAppContext } from '~/contexts';
import { saveScrollAnchorForElement } from '~/helpers/hooks/useScrollAnchorRestoration';
import { parseNewspaperPath } from '~/helpers/newspaperLinks';

interface CachedEditionSummary {
  dayIndex: number | null;
  dateKey: string;
  headline: string;
  storyCount: number;
  commentCount: number;
  imageUrl: string | null;
  imageKind: string;
}

const summaryCache = new Map<string, CachedEditionSummary | null>();
const inflightRequests = new Map<string, Promise<CachedEditionSummary | null>>();

function formatEmbedDate(dateKey: string): string {
  if (!dateKey) return '';
  const d = new Date(`${dateKey}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateKey;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(d);
}

function summarizeEditionResponse(res: any): CachedEditionSummary | null {
  const wrapper = res?.edition;
  const doc = wrapper?.edition;
  if (!wrapper || !doc) return null;
  const pages: any[] = Array.isArray(doc.pages) ? doc.pages : [];
  const front = pages.find((p) => p?.key === 'front') || pages[0];
  const lead = front?.lead || doc.lead || null;

  let storyCount = 0;
  if (pages.length) {
    for (const p of pages) {
      if (p?.lead) storyCount += 1;
      if (Array.isArray(p?.stories)) storyCount += p.stories.length;
      if (Array.isArray(p?.announcements)) storyCount += p.announcements.length;
    }
  } else {
    if (doc.lead) storyCount += 1;
    if (Array.isArray(doc.highlights)) storyCount += doc.highlights.length;
    if (Array.isArray(doc.briefs)) storyCount += doc.briefs.length;
  }

  const att = lead?.attachment;
  const imageUrl =
    att?.isImage && (att.thumbUrl || att.url)
      ? String(att.thumbUrl || att.url)
      : null;

  return {
    dayIndex: Number.isInteger(Number(wrapper.dayIndex))
      ? Number(wrapper.dayIndex)
      : null,
    dateKey: String(doc.dateKey || ''),
    headline: String(
      doc.masthead?.headline || lead?.headline || 'Twinkle Newspaper'
    ),
    storyCount,
    commentCount: Number(wrapper.commentCount || 0),
    imageUrl,
    imageKind: String(att?.kind || 'photo')
  };
}

export default function NewspaperEmbed({
  path,
  compact,
  wide
}: {
  path: string;
  compact?: boolean;
  wide?: boolean;
}) {
  const getNewspaperCurrent = useAppContext(
    (v) => v.requestHelpers.getNewspaperCurrent
  );
  const getNewspaperEdition = useAppContext(
    (v) => v.requestHelpers.getNewspaperEdition
  );
  const parsed = useMemo(() => parseNewspaperPath(path), [path]);
  const targetPath = parsed?.canonicalPath || '/newspaper';
  const cacheKey =
    parsed?.dayIndex != null
      ? `day:${parsed.dayIndex}:${parsed.revision ?? ''}`
      : 'current';

  const [summary, setSummary] = useState<CachedEditionSummary | null>(() =>
    summaryCache.has(cacheKey) ? summaryCache.get(cacheKey) || null : null
  );
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
    if (summaryCache.has(cacheKey)) {
      setSummary(summaryCache.get(cacheKey) || null);
      return;
    }
    let cancelled = false;
    const existing = inflightRequests.get(cacheKey);
    const promise: Promise<CachedEditionSummary | null> =
      existing ||
      Promise.resolve(
        parsed?.dayIndex != null
          ? getNewspaperEdition({
              dayIndex: parsed.dayIndex,
              revisionNumber: parsed.revision
            })
          : getNewspaperCurrent()
      )
        .then((res: any) => {
          const item = summarizeEditionResponse(res);
          summaryCache.set(cacheKey, item);
          return item;
        })
        .catch(() => {
          summaryCache.set(cacheKey, null);
          return null;
        })
        .finally(() => {
          inflightRequests.delete(cacheKey);
        });
    if (!existing) {
      inflightRequests.set(cacheKey, promise);
    }
    promise.then((item) => {
      if (!cancelled) setSummary(item);
    });
    return () => {
      cancelled = true;
    };
  }, [
    cacheKey,
    getNewspaperCurrent,
    getNewspaperEdition,
    parsed?.dayIndex,
    parsed?.revision
  ]);

  const showImage = Boolean(summary?.imageUrl && !imgFailed);
  const isContained =
    summary?.imageKind === 'ai_card' || summary?.imageKind === 'arena_boss';

  return (
    <div
      className={frameClass}
      data-wide={wide || undefined}
      data-compact={compact || undefined}
      data-testid="newspaper-embed-card"
    >
      <div className="paper-card">
        <div className="paper-body">
          <div className="copy">
            <div className="kicker">
              <Icon icon="newspaper" />
              <span className="kicker-brand">Twinkle Newspaper</span>
              {summary?.dateKey ? (
                <span className="kicker-date">
                  · {formatEmbedDate(summary.dateKey)}
                </span>
              ) : null}
            </div>
            <Link
              {...linkEvents}
              to={targetPath}
              state={{ newspaperEntrySurface: 'embed' }}
              className="headline"
            >
              {summary?.headline || 'Read Today’s Twinkle Newspaper'}
            </Link>
            <div className="meta-row">
              {summary ? (
                <span className="stats">
                  {summary.storyCount}{' '}
                  {summary.storyCount === 1 ? 'story' : 'stories'}
                  {summary.commentCount > 0
                    ? ` · ${summary.commentCount} ${
                        summary.commentCount === 1 ? 'response' : 'responses'
                      }`
                    : ''}
                </span>
              ) : (
                <span className="stats">Daily community newspaper</span>
              )}
              <Link
                {...linkEvents}
                to={targetPath}
                state={{ newspaperEntrySurface: 'embed' }}
                className="cta"
              >
                <span>Read Edition →</span>
              </Link>
            </div>
          </div>

          {showImage ? (
            <Link
              {...linkEvents}
              to={targetPath}
              state={{ newspaperEntrySurface: 'embed' }}
              className="thumb"
              aria-label={summary?.headline || 'Open Twinkle Newspaper'}
            >
              <img
                src={summary!.imageUrl!}
                alt=""
                loading="lazy"
                decoding="async"
                onError={() => setImgFailed(true)}
                style={{
                  objectFit: isContained ? 'contain' : 'cover',
                  objectPosition:
                    summary?.imageKind === 'arena_boss'
                      ? 'center 20%'
                      : 'center center'
                }}
              />
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}

const linkEvents = {
  onClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
    if (
      event.button === 0 &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      saveScrollAnchorForElement(event.currentTarget);
    }
  },
  onAuxClick(event: React.MouseEvent<HTMLAnchorElement>) {
    event.stopPropagation();
  },
  onKeyDown(event: React.KeyboardEvent<HTMLAnchorElement>) {
    if (event.key === 'Enter') event.stopPropagation();
    if (event.key === ' ') {
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.click();
    }
  }
};

const frameClass = css`
  container-type: inline-size;
  width: 100%;
  max-width: 580px;
  &[data-wide] {
    max-width: none;
  }
  min-width: 0;
  align-self: flex-start;
  margin-left: 0;
  white-space: normal;
  text-align: left;

  .paper-card {
    ${embedCard}
    border-color: var(--tw-line, #e2e8f0);
    background: var(--tw-surface, #ffffff);
    overflow: hidden;
    padding: 0;
  }
  .paper-body {
    padding: 14px 16px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
  }
  .copy {
    min-width: 0;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .kicker {
    display: inline-flex;
    align-items: center;
    flex-wrap: wrap;
    column-gap: 6px;
    row-gap: 2px;
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.05em;
    line-height: 1.3;
    text-transform: uppercase;
    color: var(--tw-accent-ink, #1d4ed8);
    svg {
      flex-shrink: 0;
    }
  }
  .kicker-brand,
  .kicker-date {
    white-space: nowrap;
  }
  .headline {
    font-size: 17px;
    font-weight: 800;
    line-height: 1.28;
    color: #0f172a;
    text-decoration: none;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .meta-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 2px;
  }
  .stats {
    font-size: 12px;
    font-weight: 600;
    color: #64748b;
  }
  .cta {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    height: 32px;
    padding: 0 12px;
    border-radius: 8px;
    background: var(--tw-accent, #418ceb);
    color: var(--tw-accent-fg, #ffffff);
    border: 1px solid var(--tw-accent-lip, #2b63a3);
    box-shadow: 0 2px 0 var(--tw-accent-lip, #2b63a3);
    font-size: 12.5px;
    font-weight: 700;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 0.14s ease, transform 0.08s ease;
  }
  @media (hover: hover) and (pointer: fine) {
    .headline:hover {
      color: var(--tw-accent-ink, #1d4ed8);
    }
    .cta:hover {
      background: var(--tw-accent-hover, #357abd);
      color: var(--tw-accent-fg, #ffffff);
    }
  }
  .thumb {
    width: 108px;
    height: 76px;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid var(--tw-line, #e2e8f0);
    background: #f8fafc;
    flex-shrink: 0;
    display: block;
    img {
      width: 100%;
      height: 100%;
      display: block;
    }
  }
  &[data-compact] .paper-body {
    padding: 10px 12px;
    gap: 10px;
  }
  &[data-compact] .headline {
    font-size: 15px;
  }
  &[data-compact] .thumb {
    width: 78px;
    height: 58px;
  }
`;
