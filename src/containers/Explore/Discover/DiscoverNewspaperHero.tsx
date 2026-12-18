import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { mobileMaxWidth } from '~/constants/css';
import { trackEvent } from '~/helpers/analytics';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

const heroCardClass = css`
  width: 100%;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  overflow: hidden;
  box-sizing: border-box;
`;

const heroBodyClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(220px, 0.65fr);
  gap: 24px;
  padding: 22px 24px;
  align-items: center;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: 1fr;
    gap: 16px;
    padding: 18px;
  }
`;

const eyebrowRowClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 10px;
`;

const newspaperTagClass = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  border-radius: 6px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
`;

const metaDateClass = css`
  font-size: 12.5px;
  font-weight: 600;
  color: #475569;
`;

const metaStatsClass = css`
  font-size: 12px;
  font-weight: 600;
  color: #475569;
  background: #f1f5f9;
  border-radius: 6px;
  padding: 2px 8px;
`;

const headlineClass = css`
  margin: 0 0 8px;
  font-size: 24px;
  font-weight: 800;
  line-height: 1.24;
  letter-spacing: -0.02em;
  color: #0f172a;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  cursor: pointer;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 20px;
  }
`;

const deckClass = css`
  margin: 0;
  font-size: 14.5px;
  line-height: 1.5;
  color: #334155;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const actionsRowClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
`;

const primaryCtaClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 38px;
  padding: 0 16px;
  border-radius: 9px;
  background: var(--tw-accent, #418ceb);
  color: var(--tw-accent-fg, #ffffff);
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  border: 1px solid var(--tw-accent-lip, #2b63a3);
  box-shadow: 0 3px 0 var(--tw-accent-lip, #2b63a3);
  transition: background-color 0.14s ease, transform 0.08s ease, box-shadow 0.08s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-accent-hover, #357abd);
      color: var(--tw-accent-fg, #ffffff);
    }
  }
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 var(--tw-accent-lip, #2b63a3);
  }
`;

const secondaryCtaClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 38px;
  padding: 0 14px;
  border-radius: 9px;
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  color: #1e293b;
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  transition: border-color 0.14s ease, background-color 0.14s ease, color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-accent-tint, #eff6ff);
      border-color: var(--tw-accent-border, #bfdbfe);
      color: var(--tw-accent-ink, #1d4ed8);
    }
  }
`;

const artworkStageClass = css`
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: 10px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  @media (max-width: ${mobileMaxWidth}) {
    aspect-ratio: 2 / 1;
    max-height: 190px;
  }
`;

const quoteInsetClass = css`
  width: 100%;
  border-radius: 10px;
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  background: var(--tw-accent-tint, #eff6ff);
  padding: 16px 18px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

const quoteLabelClass = css`
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--tw-accent-ink, #1d4ed8);
`;

const quoteTextClass = css`
  margin: 0;
  font-size: 13.5px;
  line-height: 1.45;
  color: #334155;
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
`;

const subHeadlineItemClass = css`
  font-size: 13px;
  font-weight: 700;
  color: #1e293b;
  line-height: 1.35;
  padding-top: 6px;
  border-top: 1px solid var(--tw-accent-border, #dbeafe);
  &:first-of-type {
    padding-top: 0;
    border-top: none;
  }
`;

function formatDateKey(dateKey: string): string {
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

function extractFrontSummary(newspaperState: any) {
  const wrapper = newspaperState?.edition;
  const doc = wrapper?.edition;
  if (!wrapper || !doc) return null;

  const pages: any[] = Array.isArray(doc.pages) ? doc.pages : [];
  const front = pages.find((p) => p?.key === 'front') || pages[0];
  const lead = front?.lead || doc.lead || null;

  const allStories: any[] = [];
  if (pages.length) {
    for (const p of pages) {
      if (p?.lead) allStories.push(p.lead);
      if (Array.isArray(p?.stories)) allStories.push(...p.stories);
      if (Array.isArray(p?.announcements)) allStories.push(...p.announcements);
    }
  } else {
    if (doc.lead) allStories.push(doc.lead);
    if (Array.isArray(doc.highlights)) allStories.push(...doc.highlights);
    if (Array.isArray(doc.briefs)) allStories.push(...doc.briefs);
  }

  const attachment = lead?.attachment;
  const imageUrl =
    attachment?.isImage && (attachment.thumbUrl || attachment.url)
      ? String(attachment.thumbUrl || attachment.url)
      : null;
  const imageKind = String(attachment?.kind || 'photo');

  const subHeadlines = allStories
    .filter((s) => s?.headline && s.headline !== lead?.headline)
    .slice(0, 2)
    .map((s) => String(s.headline));

  return {
    editionId: Number(wrapper.id || 0),
    dayIndex: Number(wrapper.dayIndex),
    dateKey: String(doc.dateKey || ''),
    headline: String(
      doc.masthead?.headline || lead?.headline || 'Twinkle Newspaper'
    ),
    deck: String(doc.masthead?.deck || lead?.summary || ''),
    storyCount: allStories.length,
    commentCount: Number(wrapper.commentCount || 0),
    imageUrl,
    imageKind,
    sourceQuote: String(lead?.sourceQuote || '').trim(),
    subHeadlines
  };
}

export default function DiscoverNewspaperHero({
  newspaper,
  status
}: {
  newspaper: any | null;
  status: 'loading' | 'ready' | 'unavailable';
}) {
  const navigate = useNavigate();
  const [imgFailedUrl, setImgFailedUrl] = useState('');
  const summary = useMemo(() => extractFrontSummary(newspaper), [newspaper]);

  useEffect(() => {
    setImgFailedUrl('');
  }, [summary?.imageUrl]);

  function trackHeroAction(
    detail: 'read_today' | 'past_issues' | 'magazine' | 'lead_story',
    tab: 'read_today' | 'past_issues' | 'magazine',
    contentType: 'newspaper' | 'magazine'
  ) {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'hero_click',
      detail,
      attemptKey: `${detail}:${Date.now()}`
    });
    trackEvent('discover_select', {
      shelf: 'newspaper_hero',
      action: detail === 'lead_story' ? 'open' : 'cta',
      tab,
      content_type: contentType
    });
    if (contentType === 'newspaper') {
      trackEvent('explore_navigate', {
        tab: 'newspaper',
        entry_surface: 'hero'
      });
    }
  }

  if (status === 'loading' && !summary) {
    return (
      <section className={heroCardClass} data-testid="discover-newspaper-hero">
        <div className={heroBodyClass}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div className={eyebrowRowClass}>
              <span className={newspaperTagClass}>
                <Icon icon="newspaper" /> Twinkle Newspaper
              </span>
            </div>
            <div
              style={{
                height: '26px',
                width: '72%',
                borderRadius: '6px',
                background: '#e2e8f0'
              }}
            />
            <div
              style={{
                height: '16px',
                width: '88%',
                borderRadius: '6px',
                background: '#f1f5f9'
              }}
            />
          </div>
          <div
            style={{
              aspectRatio: '16 / 10',
              borderRadius: '10px',
              background: '#f1f5f9'
            }}
          />
        </div>
      </section>
    );
  }

  if (!summary) {
    return (
      <section className={heroCardClass} data-testid="discover-newspaper-hero">
        <div className={heroBodyClass}>
          <div>
            <div className={eyebrowRowClass}>
              <span className={newspaperTagClass}>
                <Icon icon="newspaper" /> Twinkle Newspaper
              </span>
            </div>
            <h2 className={headlineClass} style={{ cursor: 'default' }}>
              Today’s Twinkle Newspaper is waiting for the presses
            </h2>
            <p className={deckClass}>
              Open the newsstand to start today’s edition or browse the Twinkle
              World Magazine.
            </p>
            <div className={actionsRowClass}>
              <Link
                to="/newspaper"
                state={{ newspaperEntrySurface: 'discover_hero' }}
                className={primaryCtaClass}
                onClick={() =>
                  trackHeroAction('read_today', 'read_today', 'newspaper')
                }
              >
                <span>Open Newspaper</span>
                <Icon icon="arrow-right" />
              </Link>
              <Link
                to="/magazine"
                className={secondaryCtaClass}
                onClick={() =>
                  trackHeroAction('magazine', 'magazine', 'magazine')
                }
              >
                <Icon icon="book-open" />
                <span>Twinkle World Magazine</span>
              </Link>
            </div>
          </div>
          <div className={quoteInsetClass}>
            <span className={quoteLabelClass}>Twinkle Newspaper</span>
            <p className={quoteTextClass}>
              Fresh community builds, stories, reflections, and daily poll
              results—all compiled into one front page every day.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const showArtwork = Boolean(
    summary.imageUrl && imgFailedUrl !== summary.imageUrl
  );
  const isContainedArt =
    summary.imageKind === 'ai_card' || summary.imageKind === 'arena_boss';

  const openTodayPaper = (detail: 'lead_story' | 'read_today') => {
    trackHeroAction(detail, 'read_today', 'newspaper');
    navigate('/newspaper', {
      state: { newspaperEntrySurface: 'discover_hero' }
    });
  };

  return (
    <section className={heroCardClass} data-testid="discover-newspaper-hero">
      <div className={heroBodyClass}>
        <div style={{ minWidth: 0 }}>
          <div className={eyebrowRowClass}>
            <span className={newspaperTagClass}>
              <Icon icon="newspaper" /> Twinkle Newspaper
            </span>
            {summary.dateKey ? (
              <span className={metaDateClass}>
                {formatDateKey(summary.dateKey)}
              </span>
            ) : null}
            <span className={metaStatsClass}>
              {summary.storyCount}{' '}
              {summary.storyCount === 1 ? 'story' : 'stories'}
              {summary.commentCount > 0
                ? ` · ${summary.commentCount} ${
                    summary.commentCount === 1 ? 'response' : 'responses'
                  }`
                : ''}
            </span>
          </div>

          <h2
            className={headlineClass}
            onClick={() => openTodayPaper('lead_story')}
          >
            {summary.headline}
          </h2>
          {summary.deck ? <p className={deckClass}>{summary.deck}</p> : null}

          <div className={actionsRowClass}>
            <Link
              to="/newspaper"
              state={{ newspaperEntrySurface: 'discover_hero' }}
              className={primaryCtaClass}
              onClick={() =>
                trackHeroAction('read_today', 'read_today', 'newspaper')
              }
            >
              <span>Read Today’s Paper</span>
              <Icon icon="arrow-right" />
            </Link>
            <Link
              to="/newspaper?archive=1"
              state={{ newspaperEntrySurface: 'discover_hero' }}
              className={secondaryCtaClass}
              onClick={() =>
                trackHeroAction('past_issues', 'past_issues', 'newspaper')
              }
            >
              <Icon icon="history" />
              <span>Past Issues</span>
            </Link>
            <Link
              to="/magazine"
              className={secondaryCtaClass}
              onClick={() =>
                trackHeroAction('magazine', 'magazine', 'magazine')
              }
            >
              <Icon icon="book-open" />
              <span>Twinkle World Magazine</span>
            </Link>
          </div>
        </div>

        {showArtwork ? (
          <div
            className={artworkStageClass}
            role="button"
            tabIndex={0}
            aria-label={`Read ${summary.headline}`}
            onClick={() => openTodayPaper('lead_story')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openTodayPaper('lead_story');
              }
            }}
          >
            <img
              src={summary.imageUrl!}
              alt={summary.headline}
              loading="lazy"
              decoding="async"
              onError={() => setImgFailedUrl(summary.imageUrl || '')}
              style={{
                width: '100%',
                height: '100%',
                display: 'block',
                objectFit: isContainedArt ? 'contain' : 'cover',
                objectPosition:
                  summary.imageKind === 'arena_boss'
                    ? 'center 20%'
                    : 'center center',
                padding: isContainedArt ? '6px' : 0,
                boxSizing: 'border-box'
              }}
            />
          </div>
        ) : (
          <div className={quoteInsetClass}>
            <span className={quoteLabelClass}>
              {summary.sourceQuote ? 'Front Page Highlight' : 'Also in Today’s Paper'}
            </span>
            {summary.sourceQuote ? (
              <p className={quoteTextClass}>“{summary.sourceQuote}”</p>
            ) : summary.subHeadlines.length > 0 ? (
              summary.subHeadlines.map((item, idx) => (
                <div key={idx} className={subHeadlineItemClass}>
                  {item}
                </div>
              ))
            ) : (
              <p className={quoteTextClass}>
                Catch up on today’s community stories, fresh Lumine builds, and
                reader poll inside.
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
