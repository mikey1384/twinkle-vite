import { noHoverQuery } from '~/styles/hover';
import UsernameText from '~/components/Texts/UsernameText';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import LumineCampaignOffer from '~/components/LumineCampaignOffer';
import { mobileMaxWidth } from '~/constants/css';
import {
  CHAMPION_BONUS_LABEL,
  hasChampionBonus,
  readCampaignPayout
} from '~/helpers/lumineCampaignPayout';
import {
  formatDwell,
  formatPromoterStartDate,
  formatPromoterStartTitle,
  formatSeriesDate,
  getPromoterStartedAt,
  getPromoterZeroActivityNote,
  readTrafficSources,
  scaleSeries,
  engagedPercent,
  isFocusedPromoter,
  listPromotedApps,
  readPromoterSummary,
  type CreatedShareLink,
  type PromotedByOther,
  type PromoterAnalyticsDay,
  type PromoterFocus,
  type PromoterSummary,
  type ShareAnalyticsReport,
  type ShareAnalyticsTab,
  type ShareCampaignLink,
  type ShareTrafficSource
} from './shareAnalytics';

const LABEL_MAX = 60;

// Kept local (not stringHelpers) so this view stays free of app-env imports.
function addCommasToNumber(value: number) {
  return (Number(value) || 0).toLocaleString('en-US');
}

function plural(n: number, word: string) {
  return `${word}${Number(n) === 1 ? '' : 's'}`;
}

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
}

// A focus request from a promotion.started notification (or its URL).
// `token` changes on every tap so a second tap re-focuses the same card.
export type PromoterFocusRequest = PromoterFocus & { token?: string };

export function hasPromoterFocusTarget(
  focus: PromoterFocus | null | undefined
): boolean {
  return (
    !!focus && ((focus.promoterUserId ?? 0) > 0 || (focus.buildId ?? 0) > 0)
  );
}

// Any server-counted impact: visits, joins, activations or royalties.
function hasPromoterActivity(p: PromotedByOther): boolean {
  return (
    (Number(p.outsideVisits) || 0) > 0 ||
    (Number(p.memberVisits) || 0) > 0 ||
    (Number(p.signupsJoined) || 0) > 0 ||
    (Number(p.signupsActivated) || 0) > 0 ||
    (Number(p.royaltyKpEarned) || 0) > 0
  );
}

const SUMMARY_PREVIEW = 3;

// Mini analytics for standalone campaign links: create form, KPI strip,
// 14-day bars and per-link cards. Presentational only — the container
// (ShareAnalyticsPanel) owns requests; every number is the server's.
export default function ShareAnalyticsView({
  report,
  error = '',
  creating = false,
  createError = '',
  createdLink = null,
  createdCopyFailed = false,
  copiedKey = null,
  archivingId = null,
  loadingMore = false,
  onLoadMore,
  onCreate,
  onCopy,
  onArchive,
  onRetry,
  onOpenBuild,
  onOpenApp,
  onOpenProfile,
  initialTab,
  promoterFocus = null,
  loadingFocusedReport = false,
  nowMs
}: {
  report: ShareAnalyticsReport | null;
  error?: string;
  creating?: boolean;
  createError?: string;
  createdLink?: CreatedShareLink | null;
  createdCopyFailed?: boolean;
  copiedKey?: string | null;
  archivingId?: number | null;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  onCreate: (input: { buildId: number; label: string }) => void;
  onCopy: (url: string, key: string) => void;
  onArchive: (linkId: number) => void;
  onRetry: () => void;
  onOpenBuild: (buildId: number) => void;
  onOpenApp?: (buildId: number) => void;
  onOpenProfile?: (username: string) => void;
  initialTab?: ShareAnalyticsTab;
  promoterFocus?: PromoterFocusRequest | null;
  // A fresh read for the current focus token is still in flight.
  loadingFocusedReport?: boolean;
  nowMs?: number;
}) {
  const focusKey = promoterFocus
    ? `${promoterFocus.token ?? ''}|${promoterFocus.promoterUserId ?? ''}|${
        promoterFocus.buildId ?? ''
      }`
    : '';
  const [tab, setTab] = useState<ShareAnalyticsTab>(
    initialTab ?? (promoterFocus ? 'promoters' : 'campaigns')
  );
  const [appFilter, setAppFilter] = useState<number | null>(null);
  const [seenFocusKey, setSeenFocusKey] = useState(focusKey);
  if (seenFocusKey !== focusKey) {
    // A new notification tap: show Promoters across every app so the
    // focused card is visible.
    setSeenFocusKey(focusKey);
    if (focusKey) {
      setTab('promoters');
      setAppFilter(null);
    }
  }
  const panelRootRef = useRef<HTMLDivElement | null>(null);
  const promotersPaneRef = useRef<HTMLDivElement | null>(null);
  const scrolledFocusKeyRef = useRef('');
  const featured = useMemo(() => report?.featuredAppsToShare || [], [report]);
  const ownApps = featured.filter((a) => a.isOwnApp);
  const communityApps = featured.filter((a) => !a.isOwnApp);
  const [selectedBuildId, setSelectedBuildId] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [confirmArchiveId, setConfirmArchiveId] = useState<number | null>(null);
  const effectiveBuildId =
    selectedBuildId != null &&
    featured.some((a) => a.buildId === selectedBuildId)
      ? selectedBuildId
      : (featured[0]?.buildId ?? null);
  const selectedApp =
    featured.find((a) => a.buildId === effectiveBuildId) || null;
  const selectedPayout = readCampaignPayout(selectedApp);

  useEffect(() => {
    if (confirmArchiveId == null) return;
    const timer = setTimeout(() => setConfirmArchiveId(null), 4000);
    return () => clearTimeout(timer);
  }, [confirmArchiveId]);

  // The single owner of deep-link scrolling, once per focus request and only
  // against a report read for that request: the focused card, else the
  // missing-promotion notice, else (no target ids) the Promoters tab top.
  useEffect(() => {
    if (!focusKey || tab !== 'promoters' || !report) return;
    if (loadingFocusedReport) return;
    if (scrolledFocusKeyRef.current === focusKey) return;
    const pane = promotersPaneRef.current;
    if (!pane) return;
    scrolledFocusKeyRef.current = focusKey;
    const behavior: ScrollBehavior = prefersReducedMotion() ? 'auto' : 'smooth';
    const target =
      pane.querySelector<HTMLElement>('[data-focused="true"]') ||
      pane.querySelector<HTMLElement>(
        '[data-testid="promoter-focus-missing"]'
      );
    if (target) {
      target.scrollIntoView?.({ behavior, block: 'center' });
    } else {
      (panelRootRef.current || pane).scrollIntoView?.({
        behavior,
        block: 'start'
      });
    }
  }, [focusKey, tab, report, loadingFocusedReport]);

  if (!report) {
    return (
      <div className={panelCls}>
        <div className={errorRowCls} role="alert">
          <span>{error || 'Could not load your campaign stats.'}</span>
          <Button variant="outline" color="neutral" size="sm" onClick={onRetry}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const { summary } = report;
  const bars = scaleSeries(report.dailySeries || []);
  const seriesHasData = bars.some((b) => b.visitPct > 0);
  const links = report.links || [];
  const topLinkId =
    links.length > 0 && links[0].kpEarned > 0 ? links[0].id : null;
  const promoters = report.promotedByOthers || [];
  const promoterSummary = readPromoterSummary(report);
  const promoterCount = promoterSummary.totalPromoters;
  const showTabs =
    promoters.length > 0 || promoterFocus != null || promoterCount > 0;
  const activeTab: ShareAnalyticsTab = showTabs ? tab : 'campaigns';
  const createdPayout = readCampaignPayout(createdLink);

  return (
    <div
      ref={panelRootRef}
      className={panelCls}
      data-testid="share-analytics-panel"
    >
      {showTabs && (
        <TabSwitcher
          active={activeTab}
          promoterCount={promoterCount}
          onChange={setTab}
        />
      )}
      {activeTab === 'promoters' ? (
        <div
          ref={promotersPaneRef}
          id="share-analytics-tabpanel-promoters"
          role="tabpanel"
          aria-labelledby="share-analytics-tab-promoters"
          className={paneCls}
          data-testid="promoter-analytics"
        >
          <PromoterAnalytics
            summary={promoterSummary}
            series={report.promoterDailySeries || []}
            promoters={promoters}
            focus={promoterFocus}
            loadingFocus={loadingFocusedReport}
            appFilter={appFilter}
            onAppFilterChange={setAppFilter}
            onOpenApp={onOpenApp}
            onOpenProfile={onOpenProfile}
            nowMs={nowMs}
          />
        </div>
      ) : (
        <div
          id="share-analytics-tabpanel-campaigns"
          role={showTabs ? 'tabpanel' : undefined}
          aria-labelledby={
            showTabs ? 'share-analytics-tab-campaigns' : undefined
          }
          className={paneCls}
        >
          {/* Create link */}
          <form
            className={createFormCls}
            onSubmit={(e) => {
              e.preventDefault();
              if (effectiveBuildId == null || creating) return;
              onCreate({ buildId: effectiveBuildId, label });
            }}
          >
            <div className={sectionHeadCls}>
              <span className="title">Create a campaign link</span>
              <span className="sub">
                One link per place you share, so you can see which one works.
              </span>
            </div>
            {featured.length === 0 ? (
              <p className={mutedTextCls}>
                No apps are ready to share yet. Publish a Lumine app with its
                own address, or check back soon for community picks.
              </p>
            ) : (
              <>
                <div className={createFieldsCls}>
                  <label className="field">
                    <span className="field-label">App</span>
                    <select
                      className={inputCls}
                      value={effectiveBuildId ?? ''}
                      disabled={creating}
                      onChange={(e) =>
                        setSelectedBuildId(Number(e.target.value))
                      }
                    >
                      {ownApps.length > 0 && (
                        <optgroup label="Your apps">
                          {ownApps.map((a) => (
                            <option key={a.buildId} value={a.buildId}>
                              {a.appTitle}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {communityApps.length > 0 && (
                        <optgroup label="Popular community apps">
                          {communityApps.map((a) => (
                            <option key={a.buildId} value={a.buildId}>
                              {a.appTitle}
                            </option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">
                      Campaign label (optional)
                    </span>
                    <input
                      className={inputCls}
                      type="text"
                      value={label}
                      maxLength={LABEL_MAX}
                      disabled={creating}
                      placeholder="Where are you sharing? e.g. Class KakaoTalk, Discord"
                      onChange={(e) =>
                        setLabel(e.target.value.slice(0, LABEL_MAX))
                      }
                    />
                  </label>
                </div>
                {selectedPayout && (
                  <LumineCampaignOffer payout={selectedPayout} />
                )}
                <div className={createActionsCls}>
                  {selectedApp && (
                    <span className={hostHintCls}>
                      <Icon icon="globe" />
                      <span>{selectedApp.host}</span>
                    </span>
                  )}
                  <Button
                    type="submit"
                    variant="solid"
                    color="logoBlue"
                    size="sm"
                    shape="rounded"
                    loading={creating}
                    disabled={creating || effectiveBuildId == null}
                    icon="link"
                  >
                    {creating ? 'Creating...' : 'Create & Copy Link'}
                  </Button>
                </div>
              </>
            )}
            {createError && (
              <div className={errorRowCls} role="alert">
                <span>{createError}</span>
              </div>
            )}
            {createdLink?.url && (
              <div className={createdBoxCls} role="status">
                <div className="created-copy">
                  <span className="created-title">
                    <Icon icon="circle-check" />
                    {copiedKey === `created-${createdLink.id}`
                      ? 'Link copied — paste it anywhere outside Twinkle'
                      : createdCopyFailed
                        ? 'Link ready — copy it below'
                        : 'Link ready'}
                  </span>
                  <code className="created-url">{createdLink.url}</code>
                </div>
                <Button
                  variant="outline"
                  color="neutral"
                  size="sm"
                  shape="rounded"
                  icon={
                    copiedKey === `created-${createdLink.id}` ? 'check' : 'copy'
                  }
                  onClick={() =>
                    onCopy(createdLink.url, `created-${createdLink.id}`)
                  }
                >
                  {copiedKey === `created-${createdLink.id}`
                    ? 'Copied'
                    : 'Copy'}
                </Button>
                {createdPayout && (
                  <LumineCampaignOffer
                    payout={createdPayout}
                    className={createdOfferCls}
                  />
                )}
              </div>
            )}
          </form>

          {/* KPI strip */}
          <div className={kpiStripCls} aria-label="Last 14 days">
            <KpiTile
              label="Outside Visitors"
              value={addCommasToNumber(summary.outsideVisits)}
              sub={`Today: ${summary.todayOutsideVisits}/${summary.dailyOutsideCap} paid`}
            />
            <KpiTile
              label="Engaged Visits"
              value={addCommasToNumber(summary.engagedOutsideVisits)}
              sub={`${Math.round((Number(summary.engagedRate) || 0) * 100)}% · avg ${formatDwell(summary.avgDwellSec)}`}
            />
            <KpiTile
              label="New Learners Joined"
              value={addCommasToNumber(summary.signupsJoined)}
              sub={`${summary.signupsActivated} active / ${summary.signupsJoined} joined`}
            />
            <KpiTile
              label="KP Earned"
              value={`+${addCommasToNumber(summary.totalKpEarned)} KP`}
              sub={`Visits ${addCommasToNumber(summary.cpcKpEarned)} · Signups ${addCommasToNumber(summary.cpaKpEarned)} · Royalties ${addCommasToNumber(summary.royaltyKpEarned)}`}
              highlight
            />
          </div>

          {promoters.length > 0 && (
            <PromotersSummaryBar
              promoters={promoters}
              promoterCount={promoterCount}
              onView={() => setTab('promoters')}
              onOpenApp={onOpenApp}
              onOpenProfile={onOpenProfile}
            />
          )}

          {/* 14-day chart */}
          <SeriesChart
            title="Outside visitors · last 14 days"
            ariaLabel="Outside visitors per day, last 14 days"
            bars={bars}
            hasData={seriesHasData}
            emptyNote="No outside visitors yet. Share a link where your friends hang out — the first visits show up here."
            describe={(day, dateLabel) =>
              `${dateLabel}: ${day.outsideVisits} outside ${plural(
                day.outsideVisits,
                'visit'
              )}, ${day.engagedVisits} engaged, ${day.signups} ${plural(
                day.signups,
                'signup'
              )}, +${day.kpEarned} KP`
            }
            tipLines={(day) => [
              `${addCommasToNumber(day.outsideVisits)} visits`,
              `${addCommasToNumber(day.engagedVisits)} engaged`,
              `${addCommasToNumber(day.signups)} ${plural(day.signups, 'signup')}`,
              `+${addCommasToNumber(day.kpEarned)} KP`
            ]}
          />

          {/* Per-link table */}
          <div className={linksCardCls}>
            <div className={sectionHeadCls}>
              <span className="title">Your campaign links</span>
              {error && (
                <span className={inlineErrorCls} role="alert">
                  {error}
                </span>
              )}
            </div>
            {links.length === 0 ? (
              <p className={mutedTextCls}>
                Links you create appear here with their own visitors, signups
                and KP.
              </p>
            ) : (
              <ul className={linkListCls}>
                {links.map((link) => (
                  <CampaignLinkRow
                    key={link.id}
                    link={link}
                    isTop={link.id === topLinkId}
                    copied={copiedKey === `link-${link.id}`}
                    archiving={archivingId === link.id}
                    confirmingArchive={confirmArchiveId === link.id}
                    archiveDisabled={archivingId !== null}
                    onCopy={() =>
                      link.url && onCopy(link.url, `link-${link.id}`)
                    }
                    onArchive={() => {
                      if (confirmArchiveId === link.id) {
                        setConfirmArchiveId(null);
                        onArchive(link.id);
                      } else {
                        setConfirmArchiveId(link.id);
                      }
                    }}
                    onOpenBuild={onOpenBuild}
                  />
                ))}
              </ul>
            )}
            {report.nextCursor && onLoadMore && (
              <Button
                variant="outline"
                color="neutral"
                size="sm"
                shape="rounded"
                loading={loadingMore}
                disabled={loadingMore}
                onClick={onLoadMore}
                style={{ alignSelf: 'center' }}
              >
                {loadingMore ? 'Loading...' : 'Show more links'}
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function TabSwitcher({
  active,
  promoterCount,
  onChange
}: {
  active: ShareAnalyticsTab;
  promoterCount: number;
  onChange: (tab: ShareAnalyticsTab) => void;
}) {
  const tabs: Array<{ key: ShareAnalyticsTab; label: string }> = [
    { key: 'campaigns', label: 'My Campaigns' },
    { key: 'promoters', label: 'Promoters' }
  ];
  return (
    <div
      className={tabListCls}
      role="tablist"
      aria-label="Campaign analytics views"
      onKeyDown={handleKeyDown}
    >
      {tabs.map((t) => {
        const selected = active === t.key;
        return (
          <button
            key={t.key}
            id={`share-analytics-tab-${t.key}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={`share-analytics-tabpanel-${t.key}`}
            tabIndex={selected ? 0 : -1}
            className={cx(tabCls, selected && tabActiveCls)}
            onClick={() => onChange(t.key)}
          >
            <span>{t.label}</span>
            {t.key === 'promoters' && promoterCount > 0 && (
              <span className="tab-count">
                {addCommasToNumber(promoterCount)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next: ShareAnalyticsTab =
      active === 'campaigns' ? 'promoters' : 'campaigns';
    onChange(next);
    event.currentTarget
      .querySelector<HTMLButtonElement>(`#share-analytics-tab-${next}`)
      ?.focus();
  }
}

// Compact invitation on My Campaigns: who is sharing the viewer's apps,
// and a 1-click jump into the full promoter analytics.
function PromotersSummaryBar({
  promoters,
  promoterCount,
  onView,
  onOpenApp,
  onOpenProfile
}: {
  promoters: PromotedByOther[];
  promoterCount: number;
  onView: () => void;
  onOpenApp?: (buildId: number) => void;
  onOpenProfile?: (username: string) => void;
}) {
  const preview = promoters.slice(0, SUMMARY_PREVIEW);
  const more = promoters.length - preview.length;
  return (
    <div className={summaryBarCls} data-testid="promoters-summary-bar">
      <div className="summary-copy">
        <span className="summary-title">
          Members promoting your apps{' '}
          <span className="summary-count">
            ({addCommasToNumber(promoterCount || promoters.length)})
          </span>
        </span>
        <span className="summary-sub">
          Royalties their links earn you appear in KP Earned.
        </span>
        <ul className="summary-who">
          {preview.map((p) => (
            <li key={`${p.promoterUserId}-${p.buildId}`}>
              <ProfileLink
                userId={p.promoterUserId}
                username={p.username}
                onOpen={onOpenProfile}
              />
              <span className="summary-dot" aria-hidden="true">
                ·
              </span>
              <a
                className="summary-app"
                href={`/app/${p.buildId}`}
                onClick={(e) => {
                  if (!onOpenApp) return;
                  e.preventDefault();
                  onOpenApp(p.buildId);
                }}
              >
                {p.appTitle}
              </a>
            </li>
          ))}
          {more > 0 && <li className="summary-more">+{more} more</li>}
        </ul>
      </div>
      <Button
        variant="soft"
        color="logoBlue"
        size="sm"
        shape="rounded"
        trailingIcon="arrow-right"
        onClick={onView}
      >
        View promoter analytics
      </Button>
    </div>
  );
}

function ProfileLink({
  userId,
  username,
  className = 'promoter-name',
  onOpen
}: {
  userId: number;
  username: string;
  className?: string;
  onOpen?: (username: string) => void;
}) {
  return (
    <UsernameText style={{ minWidth: 0 }} user={{ id: userId, username }}>
      <a
        className={className}
        href={`/users/${encodeURIComponent(username)}`}
        onClick={(e) => {
          if (!onOpen) return;
          e.preventDefault();
          onOpen(username);
        }}
      >
        {username}
      </a>
    </UsernameText>
  );
}

// Promoters tab: creator-side totals, 14-day series and ranked
// (promoter, app) cards. Server order is the ranking.
function PromoterAnalytics({
  summary,
  series,
  promoters,
  focus,
  loadingFocus,
  appFilter,
  onAppFilterChange,
  onOpenApp,
  onOpenProfile,
  nowMs
}: {
  summary: PromoterSummary;
  series: PromoterAnalyticsDay[];
  promoters: PromotedByOther[];
  focus: PromoterFocusRequest | null;
  loadingFocus: boolean;
  appFilter: number | null;
  onAppFilterChange: (buildId: number | null) => void;
  onOpenApp?: (buildId: number) => void;
  onOpenProfile?: (username: string) => void;
  nowMs?: number;
}) {
  const bars = scaleSeries(series);
  const seriesHasData = bars.some((b) => b.visitPct > 0);
  const apps = listPromotedApps(promoters);
  const activeFilter =
    appFilter != null && apps.some((a) => a.buildId === appFilter)
      ? appFilter
      : null;
  const ranked = promoters.map((p, index) => ({ p, rank: index + 1 }));
  const visible =
    activeFilter == null
      ? ranked
      : ranked.filter(({ p }) => p.buildId === activeFilter);
  const top = promoters[0];
  const topHasImpact = !!top && hasPromoterActivity(top);
  // Only a real target can be "missing"; a plain ?panel=promoters just
  // opens the tab. While a fresh read for this tap is in flight, a promoter
  // created moments ago isn't judged missing against the old report.
  const focusFound = promoters.some((p) => isFocusedPromoter(p, focus));
  const awaitingFocus =
    hasPromoterFocusTarget(focus) && !focusFound && loadingFocus;
  const focusMissing =
    hasPromoterFocusTarget(focus) && !focusFound && !loadingFocus;
  const focusBuildId = Number(focus?.buildId) || 0;

  return (
    <>
      <div className={kpiStripCls} aria-label="Promoters, last 14 days">
        <KpiTile
          label="Promoter Visitors"
          value={addCommasToNumber(summary.outsideVisits)}
          sub={`${addCommasToNumber(summary.activePromoters)} active ${plural(
            summary.activePromoters,
            'promoter'
          )} · ${addCommasToNumber(summary.memberVisits)} member ${plural(
            summary.memberVisits,
            'click'
          )}`}
        />
        <KpiTile
          label="Engaged Visits"
          value={addCommasToNumber(summary.engagedOutsideVisits)}
          sub={`${engagedPercent(summary.engagedRate)}% · avg ${formatDwell(
            summary.avgDwellSec
          )}`}
        />
        <KpiTile
          label="New Learners Joined"
          value={addCommasToNumber(summary.signupsJoined)}
          sub={`${summary.signupsActivated} active / ${summary.signupsJoined} joined`}
        />
        <KpiTile
          label="Royalties Earned"
          value={`+${addCommasToNumber(summary.royaltyKpEarned)} KP`}
          sub="From member promotions"
          warm
        />
      </div>

      <SeriesChart
        title="Promoter traffic · last 14 days"
        ariaLabel="Visits from members promoting your apps, per day, last 14 days"
        bars={bars}
        hasData={seriesHasData}
        emptyNote="No outside visits in the last 14 days."
        describe={(day, dateLabel) =>
          `${dateLabel}: ${day.outsideVisits} outside ${plural(
            day.outsideVisits,
            'visit'
          )}, ${day.engagedVisits} engaged, ${day.signups} ${plural(
            day.signups,
            'signup'
          )}, +${day.royaltyKpEarned} royalty KP`
        }
        tipLines={(day) => [
          `${addCommasToNumber(day.outsideVisits)} outside ${plural(
            day.outsideVisits,
            'visit'
          )}`,
          `${addCommasToNumber(day.engagedVisits)} engaged`,
          `${addCommasToNumber(day.signups)} ${plural(day.signups, 'signup')}`,
          `+${addCommasToNumber(day.royaltyKpEarned)} royalty KP`
        ]}
      />

      <div className={linksCardCls}>
        <div className={sectionHeadCls}>
          <span className="title">Promoter performance</span>
          <span className="sub">Ranked by impact · last 14 days</span>
        </div>

        {apps.length > 1 && (
          <div className={filterRowCls} role="group" aria-label="Filter by app">
            <FilterPill
              label="All apps"
              selected={activeFilter == null}
              onClick={() => onAppFilterChange(null)}
            />
            {apps.map((a) => (
              <FilterPill
                key={a.buildId}
                label={a.appTitle}
                selected={activeFilter === a.buildId}
                onClick={() => onAppFilterChange(a.buildId)}
              />
            ))}
          </div>
        )}

        {awaitingFocus && (
          <p
            className={mutedTextCls}
            role="status"
            data-testid="promoter-focus-loading"
          >
            Looking for this promotion…
          </p>
        )}

        {focusMissing && (
          <div
            className={focusNoticeCls}
            role="status"
            data-testid="promoter-focus-missing"
          >
            <div className="notice-copy">
              <span className="notice-title">
                This promotion isn&apos;t in your list right now
              </span>
              <span className="notice-sub">
                The link may have been archived before anyone visited, or the
                app may no longer be public. If it brings in visitors, it will
                appear here.
              </span>
            </div>
            {focusBuildId > 0 && (
              <OpenAppLink buildId={focusBuildId} onOpenApp={onOpenApp} />
            )}
          </div>
        )}

        {promoters.length === 0 ? (
          !focusMissing &&
          !awaitingFocus && (
            <p className={mutedTextCls}>
              No members are promoting your apps yet. When someone shares one,
              their visits, signups and your royalties appear here.
            </p>
          )
        ) : (
          <ol className={promoterListCls} data-testid="promoted-by-others">
            {visible.map(({ p, rank }) => (
              <PromoterCard
                key={`${p.promoterUserId}-${p.buildId}`}
                promoter={p}
                rank={rank}
                isTop={rank === 1 && topHasImpact}
                focused={isFocusedPromoter(p, focus)}
                onOpenApp={onOpenApp}
                onOpenProfile={onOpenProfile}
                nowMs={nowMs}
              />
            ))}
          </ol>
        )}
      </div>
    </>
  );
}

function FilterPill({
  label,
  selected,
  onClick
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cx(filterPillCls, selected && filterPillActiveCls)}
      aria-pressed={selected}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

function OpenAppLink({
  buildId,
  onOpenApp
}: {
  buildId: number;
  onOpenApp?: (buildId: number) => void;
}) {
  return (
    <a
      className={openAppCls}
      href={`/app/${buildId}`}
      onClick={(e) => {
        if (!onOpenApp) return;
        e.preventDefault();
        onOpenApp(buildId);
      }}
    >
      Open App →
    </a>
  );
}

function PromoterCard({
  promoter: p,
  rank,
  isTop,
  focused,
  onOpenApp,
  onOpenProfile,
  nowMs
}: {
  promoter: PromotedByOther;
  rank: number;
  isTop: boolean;
  focused: boolean;
  onOpenApp?: (buildId: number) => void;
  onOpenProfile?: (username: string) => void;
  nowMs?: number;
}) {
  const outside = Number(p.outsideVisits) || 0;
  const member = Number(p.memberVisits) || 0;
  const signups = Number(p.signupsJoined) || 0;
  const activated = Number(p.signupsActivated) || 0;
  const royaltyKp = Number(p.royaltyKpEarned) || 0;
  const isActive = p.hasActiveLink !== false;
  const noActivity = !hasPromoterActivity(p);
  const effectiveNowMs = nowMs ?? Date.now();
  const startedAt = getPromoterStartedAt(p);
  const startedLabel = formatPromoterStartDate(startedAt, {
    nowMs: effectiveNowMs
  });
  const startedTitle = formatPromoterStartTitle(startedAt);
  const startedIso =
    startedAt != null ? new Date(startedAt * 1000).toISOString() : undefined;
  const trafficSources = readTrafficSources(p.trafficSources);
  return (
    <li
      className={cx(promoterCardCls, focused && promoterCardFocusedCls)}
      data-testid="promoter-card"
      data-focused={focused ? 'true' : undefined}
    >
      <div className="pc-head">
        <span className="pc-rank" aria-label={`Rank ${rank}`}>
          {rank}
        </span>
        <div className="pc-who">
          <div className="pc-name-row">
            <ProfileLink
              userId={p.promoterUserId}
              username={p.username}
              className="pc-name"
              onOpen={onOpenProfile}
            />
            <span className={cx(statusPillCls, !isActive && statusRecentCls)}>
              {isActive ? 'Active' : 'Recent'}
            </span>
            {isTop && <span className={topBadgeCls}>Top driver</span>}
          </div>
          <div className="pc-meta-row">
            <span className="pc-app">
              <Icon icon="rocket" />
              <span>{p.appTitle}</span>
            </span>
            {startedLabel && startedIso && (
              <span className="pc-started-group">
                <span className="pc-meta-dot" aria-hidden="true">
                  ·
                </span>
                <time
                  className="pc-started"
                  dateTime={startedIso}
                  title={startedTitle}
                  data-testid="promoter-started"
                >
                  {startedLabel}
                </time>
              </span>
            )}
          </div>
        </div>
        <OpenAppLink buildId={p.buildId} onOpenApp={onOpenApp} />
      </div>
      <dl className={promoterStatsCls}>
        <div>
          <dt>Outside visits</dt>
          <dd>{addCommasToNumber(outside)}</dd>
          <span className="stat-sub">{addCommasToNumber(member)} member</span>
        </div>
        <div>
          <dt>Engaged</dt>
          <dd>{addCommasToNumber(Number(p.engagedOutsideVisits) || 0)}</dd>
          <span className="stat-sub">
            {engagedPercent(p.engagedRate)}% · {formatDwell(p.avgDwellSec ?? 0)}
          </span>
        </div>
        <div>
          <dt>Signups</dt>
          <dd>{addCommasToNumber(signups)}</dd>
          <span className="stat-sub">
            {addCommasToNumber(activated)} active
          </span>
        </div>
        <div>
          <dt>Your royalties</dt>
          <dd className="kp">
            +{addCommasToNumber(royaltyKp)} KP
          </dd>
        </div>
      </dl>
      {trafficSources.length > 0 && (
        <TrafficSourcesRow
          sources={trafficSources}
          testId="promoter-traffic-sources"
        />
      )}
      {noActivity && (
        <p className="pc-note">
          {getPromoterZeroActivityNote(p, effectiveNowMs)}
        </p>
      )}
    </li>
  );
}

function TrafficSourcesRow({
  sources,
  testId
}: {
  sources: ShareTrafficSource[];
  testId: string;
}) {
  if (sources.length === 0) return null;
  return (
    <div className={trafficSourcesCls} data-testid={testId}>
      <span className="ts-label">Where visits came from</span>
      <ul className="ts-list" aria-label="Where visits came from">
        {sources.map((src, index) => (
          <li
            key={`${src.key}-${index}`}
            className={trafficSourceChipCls}
            data-source-key={src.key}
          >
            <span className="ts-name">{src.label}</span>
            <span className="ts-dot" aria-hidden="true">
              ·
            </span>
            <span className="ts-count">{addCommasToNumber(src.visits)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Shared 14-day bar chart: hover or keyboard focus shows the day's tooltip.
function SeriesChart<T extends { date: string }>({
  title,
  ariaLabel,
  bars,
  hasData,
  emptyNote,
  describe,
  tipLines
}: {
  title: string;
  ariaLabel: string;
  bars: Array<{ day: T; visitPct: number; engagedPct: number }>;
  hasData: boolean;
  emptyNote: string;
  describe: (day: T, dateLabel: string) => string;
  tipLines: (day: T) => string[];
}) {
  return (
    <div className={chartCardCls}>
      <div className={sectionHeadCls}>
        <span className="title">{title}</span>
        <span className={legendCls} aria-hidden="true">
          <span className="swatch visits" /> Visits
          <span className="swatch engaged" /> Engaged
        </span>
      </div>
      <div className={chartCls} role="group" aria-label={ariaLabel}>
        {bars.map(({ day, visitPct, engagedPct }) => {
          const dateLabel = formatSeriesDate(day.date);
          return (
            <div
              key={day.date}
              className="bar-col"
              tabIndex={0}
              aria-label={describe(day, dateLabel)}
            >
              <div className="bar-track">
                <div
                  className="bar visits"
                  style={{ height: `${Math.max(visitPct, 2)}%` }}
                />
                {engagedPct > 0 && (
                  <div
                    className="bar engaged"
                    style={{ height: `${engagedPct}%` }}
                  />
                )}
              </div>
              <div className="bar-tip" role="presentation">
                <strong>{dateLabel}</strong>
                {tipLines(day).map((line, i) => (
                  <span key={i}>{line}</span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {bars.length > 0 && (
        <div className={axisCls} aria-hidden="true">
          <span>{formatSeriesDate(bars[0].day.date)}</span>
          <span>{formatSeriesDate(bars[bars.length - 1].day.date)}</span>
        </div>
      )}
      {!hasData && <p className={mutedTextCls}>{emptyNote}</p>}
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  highlight = false,
  warm = false
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
  warm?: boolean;
}) {
  return (
    <div
      className={cx(
        kpiTileCls,
        (highlight || warm) && kpiTileKpCls,
        warm && kpiTileWarmCls
      )}
    >
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-sub">{sub}</span>
    </div>
  );
}

function CampaignLinkRow({
  link,
  isTop,
  copied,
  archiving,
  confirmingArchive,
  archiveDisabled,
  onCopy,
  onArchive,
  onOpenBuild
}: {
  link: ShareCampaignLink;
  isTop: boolean;
  copied: boolean;
  archiving: boolean;
  confirmingArchive: boolean;
  archiveDisabled: boolean;
  onCopy: () => void;
  onArchive: () => void;
  onOpenBuild: (buildId: number) => void;
}) {
  const trafficSources = readTrafficSources(link.trafficSources);
  return (
    <li className={cx(linkRowCls, link.isArchived && linkRowArchivedCls)}>
      <div className="link-main">
        <div className="link-thumb" aria-hidden="true">
          {link.appThumbUrl ? (
            <img src={link.appThumbUrl} alt="" loading="lazy" />
          ) : (
            <Icon icon="rocket" />
          )}
        </div>
        <div className="link-copy">
          <div className="link-title-row">
            <span className="link-app">{link.appTitle}</span>
            {isTop && <span className={topBadgeCls}>Top link</span>}
            {hasChampionBonus(link) && (
              <span
                className={championChipCls}
                data-testid="link-champion-badge"
              >
                {CHAMPION_BONUS_LABEL}
              </span>
            )}
            {link.isArchived && (
              <span className={archivedBadgeCls}>Archived</span>
            )}
          </div>
          <span className="link-label">{link.label}</span>
          {link.url ? (
            <code className="link-url" title={link.url}>
              {link.host || link.url}
              <span className="link-code">/?r={link.code}</span>
            </code>
          ) : (
            <span className="link-unavailable">App unavailable right now</span>
          )}
        </div>
        <div className="link-actions">
          {link.url && !link.isArchived && (
            <Button
              variant="outline"
              color="neutral"
              size="sm"
              shape="rounded"
              icon={copied ? 'check' : 'copy'}
              onClick={onCopy}
            >
              {copied ? 'Copied' : 'Copy'}
            </Button>
          )}
          {!link.isArchived && (
            <Button
              variant="ghost"
              color={confirmingArchive ? 'danger' : 'neutral'}
              size="sm"
              shape="rounded"
              icon="archive"
              loading={archiving}
              disabled={archiveDisabled}
              onClick={onArchive}
            >
              {confirmingArchive ? 'Archive?' : 'Archive'}
            </Button>
          )}
        </div>
      </div>
      <dl className={linkStatsCls}>
        <div>
          <dt>Visitors</dt>
          <dd>{addCommasToNumber(link.outsideVisits)}</dd>
        </div>
        <div>
          <dt>Avg dwell</dt>
          <dd>{formatDwell(link.avgDwellSec)}</dd>
        </div>
        <div>
          <dt>Signups</dt>
          <dd>{addCommasToNumber(link.signupsJoined)}</dd>
        </div>
        <div>
          <dt>KP earned</dt>
          <dd className="kp">+{addCommasToNumber(link.kpEarned)}</dd>
        </div>
      </dl>
      {trafficSources.length > 0 && (
        <TrafficSourcesRow
          sources={trafficSources}
          testId="link-traffic-sources"
        />
      )}
      {link.showCustomDomainTip && (
        <a
          className={domainTipCls}
          href={`/build/${link.buildId}`}
          onClick={(e) => {
            e.preventDefault();
            onOpenBuild(link.buildId);
          }}
        >
          <Icon icon="globe" />
          <span>
            Real visitors are arriving — get a custom .com domain for cleaner
            share links →
          </span>
        </a>
      )}
    </li>
  );
}

const panelCls = css`
  margin-top: 0.75rem;
  scroll-margin-top: 6rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
  font-family: var(--tw-font-ui);
`;

const sectionHeadCls = css`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.4rem 1rem;
  .title {
    font-size: 1.4rem;
    font-weight: 700;
    color: #0f172a;
  }
  .sub {
    font-size: 1.25rem;
    color: #64748b;
  }
`;

const cardBase = `
  padding: 1.15rem 1.3rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
`;

const createFormCls = css`
  ${cardBase}
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const createFieldsCls = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr);
  gap: 0.75rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
  }
  .field-label {
    font-size: 1.2rem;
    font-weight: 700;
    color: #334155;
  }
`;

const inputCls = css`
  width: 100%;
  min-height: 3.8rem;
  padding: 0 1rem;
  border-radius: 10px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 1.35rem;
  font-family: inherit;
  &:focus {
    outline: none;
    border-color: #418ceb;
    box-shadow: 0 0 0 3px rgba(65, 140, 235, 0.18);
  }
  &:disabled {
    background: #f8fafc;
  }
`;

const createActionsCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.6rem;
`;

const hostHintCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-width: 0;
  font-size: 1.25rem;
  color: #475569;
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const createdBoxCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  border: 1px solid #bbf7d0;
  background: #f0fdf4;
  .created-copy {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    min-width: 0;
    flex: 1 1 22rem;
  }
  .created-title {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    font-size: 1.3rem;
    font-weight: 700;
    color: #166534;
  }
  .created-url {
    font-size: 1.25rem;
    color: #0f172a;
    word-break: break-all;
    user-select: all;
  }
`;

const createdOfferCls = css`
  flex: 1 1 100%;
  background: #ffffff;
`;

const paneCls = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  min-width: 0;
`;

const tabListCls = css`
  display: inline-flex;
  align-self: flex-start;
  gap: 0.25rem;
  padding: 0.3rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f1f5f9;
  max-width: 100%;
`;

const tabCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 3.4rem;
  padding: 0 1.2rem;
  border: 1px solid transparent;
  border-radius: 9px;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition:
    background-color 0.15s ease,
    color 0.15s ease,
    border-color 0.15s ease;
  &:hover {
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 1px;
  }
  .tab-count {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 2rem;
    padding: 0.05rem 0.55rem;
    border-radius: 999px;
    background: #e2e8f0;
    color: #334155;
    font-size: 1.1rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const tabActiveCls = css`
  border-color: #e2e8f0;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  .tab-count {
    background: #dbeafe;
    color: #1d4ed8;
  }
`;

const summaryBarCls = css`
  ${cardBase}
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.8rem 1.2rem;
  .summary-copy {
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
    min-width: 0;
    flex: 1 1 26rem;
  }
  .summary-title {
    font-size: 1.4rem;
    font-weight: 700;
    color: #0f172a;
  }
  .summary-count {
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
  .summary-sub {
    font-size: 1.2rem;
    color: #64748b;
  }
  .summary-who {
    list-style: none;
    margin: 0.2rem 0 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .summary-who li {
    display: inline-flex;
    align-items: baseline;
    gap: 0.35rem;
    max-width: 100%;
    min-width: 0;
    padding: 0.25rem 0.7rem;
    border-radius: 999px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    font-size: 1.2rem;
    color: #64748b;
  }
  .summary-who a {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-weight: 700;
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
      border-radius: 4px;
    }
  }
  .promoter-name {
    color: #0f172a;
  }
  .summary-app {
    color: #2563eb;
  }
  .summary-more {
    font-weight: 600;
  }
`;

const filterRowCls = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
`;

const filterPillCls = css`
  display: inline-flex;
  align-items: center;
  max-width: 100%;
  min-height: 2.9rem;
  padding: 0 0.95rem;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #475569;
  font-family: inherit;
  font-size: 1.2rem;
  font-weight: 700;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:hover {
    border-color: #cbd5e1;
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
`;

const filterPillActiveCls = css`
  border-color: #0f172a;
  background: #0f172a;
  color: #ffffff;
  &:hover {
    border-color: #0f172a;
    color: #ffffff;
  }
`;

const promoterListCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const promoterCardCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.95rem 1rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  scroll-margin: 6rem 0;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
  .pc-head {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-width: 0;
    @media (max-width: ${mobileMaxWidth}) {
      gap: 0.65rem;
    }
  }
  .pc-rank {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 2.8rem;
    height: 2.8rem;
    flex-shrink: 0;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #475569;
    font-size: 1.25rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .pc-who {
    display: flex;
    flex-direction: column;
    gap: 0.2rem;
    min-width: 0;
    flex: 1 1 auto;
  }
  .pc-name-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
    min-width: 0;
  }
  .pc-name {
    min-width: 0;
    overflow-wrap: anywhere;
    font-size: 1.45rem;
    font-weight: 800;
    color: #0f172a;
    text-decoration: none;
    &:hover {
      text-decoration: underline;
    }
    &:focus-visible {
      outline: 2px solid #2563eb;
      outline-offset: 2px;
      border-radius: 4px;
    }
  }
  .pc-meta-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.2rem 0.45rem;
    min-width: 0;
    @media (max-width: ${mobileMaxWidth}) {
      flex-direction: column;
      align-items: flex-start;
      gap: 0.15rem;
    }
  }
  .pc-app {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    min-width: 0;
    max-width: 100%;
    font-size: 1.2rem;
    color: #475569;
    span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .pc-started-group {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .pc-meta-dot {
    color: #94a3b8;
    font-size: 1.2rem;
    flex-shrink: 0;
    @media (max-width: ${mobileMaxWidth}) {
      display: none;
    }
  }
  .pc-started {
    font-size: 1.2rem;
    color: #475569;
    white-space: nowrap;
    flex-shrink: 0;
    font-variant-numeric: tabular-nums;
  }
  .pc-note {
    margin: 0;
    font-size: 1.2rem;
    line-height: 1.45;
    color: #475569;
  }
  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const promoterCardFocusedCls = css`
  border-color: #2563eb;
  background: #ffffff;
  box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.16);
`;

const promoterStatsCls = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem 0.75rem;
  margin: 0;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  div {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  dt {
    font-size: 1.1rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  dd {
    margin: 0;
    font-size: 1.5rem;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  dd.kp {
    color: #92400e;
  }
  .stat-sub {
    font-size: 1.1rem;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
`;

const trafficSourcesCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.45rem 0.65rem;
  padding-top: 0.65rem;
  border-top: 1px solid #e2e8f0;
  .ts-label {
    font-size: 1.15rem;
    font-weight: 700;
    color: #475569;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .ts-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    min-width: 0;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-direction: column;
    align-items: flex-start;
    gap: 0.4rem;
  }
`;

const trafficSourceChipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  max-width: 100%;
  min-width: 0;
  padding: 0.25rem 0.65rem;
  border-radius: 8px;
  border: 1px solid #94a3b8;
  background: #ffffff;
  font-size: 1.2rem;
  line-height: 1.35;
  .ts-name {
    font-weight: 600;
    color: #1e293b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ts-dot {
    color: #64748b;
    flex-shrink: 0;
  }
  .ts-count {
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
    flex-shrink: 0;
  }
`;

const statusPillCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.05rem 0.6rem;
  border-radius: 999px;
  border: 1px solid #a7f3d0;
  background: #ecfdf5;
  color: #047857;
  font-size: 1.1rem;
  font-weight: 700;
`;

const statusRecentCls = css`
  border-color: #e2e8f0;
  background: #f1f5f9;
  color: #64748b;
`;

const openAppCls = css`
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  min-height: 3rem;
  padding: 0 1rem;
  border-radius: 999px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 1.25rem;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  &:hover {
    border-color: #94a3b8;
    background: #f8fafc;
  }
  &:focus-visible {
    outline: 2px solid #2563eb;
    outline-offset: 2px;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 0.8rem;
  }
`;

const focusNoticeCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  padding: 0.85rem 1rem;
  border-radius: 10px;
  border: 1px solid #bfdbfe;
  background: #eff6ff;
  .notice-copy {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    min-width: 0;
    flex: 1 1 24rem;
  }
  .notice-title {
    font-size: 1.3rem;
    font-weight: 700;
    color: #1e3a8a;
  }
  .notice-sub {
    font-size: 1.2rem;
    line-height: 1.45;
    color: #334155;
  }
`;

const kpiStripCls = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.75rem;
  @media (max-width: 900px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const kpiTileCls = css`
  ${cardBase}
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
  .kpi-label {
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: #64748b;
  }
  .kpi-value {
    font-size: 2.2rem;
    font-weight: 800;
    line-height: 1.2;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  .kpi-sub {
    font-size: 1.2rem;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
`;

const kpiTileKpCls = css`
  .kpi-value {
    color: #92400e;
  }
`;

const kpiTileWarmCls = css`
  border-color: #fde68a;
  background: #fffbeb;
  .kpi-label {
    color: #b45309;
  }
`;

const chartCardCls = css`
  ${cardBase}
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const legendCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.2rem;
  color: #64748b;
  .swatch {
    display: inline-block;
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 3px;
  }
  .swatch.visits {
    background: #4f8ff7;
  }
  .swatch.engaged {
    margin-left: 0.6rem;
    background: #1d4ed8;
  }
`;

const chartCls = css`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  align-items: end;
  gap: 0.45rem;
  height: 12rem;
  padding-bottom: 0.2rem;
  border-bottom: 1px solid #e2e8f0;
  .bar-col {
    position: relative;
    height: 100%;
    display: flex;
    align-items: flex-end;
    border-radius: 6px 6px 0 0;
    outline: none;
    cursor: default;
  }
  .bar-track {
    position: relative;
    width: 100%;
    height: 100%;
    display: flex;
    align-items: flex-end;
  }
  .bar {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    border-radius: 5px 5px 0 0;
    transition: height 0.35s ease;
  }
  /* Visits >= 3:1 on white; engaged stays a clearly darker royal blue. */
  .bar.visits {
    background: #4f8ff7;
  }
  .bar.engaged {
    background: #1d4ed8;
  }
  .bar-col:hover .bar.visits,
  .bar-col:focus-visible .bar.visits {
    background: #3b82f6;
  }
  .bar-col:focus-visible {
    box-shadow: 0 0 0 2px #2563eb;
  }
  .bar-tip {
    position: absolute;
    bottom: calc(100% + 0.4rem);
    left: 50%;
    z-index: 2;
    display: none;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 10rem;
    padding: 0.6rem 0.8rem;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #0f172a;
    color: #e2e8f0;
    font-size: 1.15rem;
    line-height: 1.35;
    white-space: nowrap;
    transform: translateX(-50%);
    box-shadow: 0 6px 16px rgba(15, 23, 42, 0.18);
    pointer-events: none;
    font-variant-numeric: tabular-nums;
    strong {
      color: #ffffff;
    }
  }
  .bar-col:first-of-type .bar-tip,
  .bar-col:nth-of-type(2) .bar-tip {
    left: 0;
    transform: none;
  }
  .bar-col:last-of-type .bar-tip,
  .bar-col:nth-last-of-type(2) .bar-tip {
    left: auto;
    right: 0;
    transform: none;
  }
  @media ${noHoverQuery} {
    .bar-col:focus .bar-tip {
      display: flex;
    }
  }
  .bar-col:hover .bar-tip,
  .bar-col:focus-visible .bar-tip {
    display: flex;
  }
  @media (prefers-reduced-motion: reduce) {
    .bar {
      transition: none;
    }
  }
`;

const axisCls = css`
  display: flex;
  justify-content: space-between;
  font-size: 1.15rem;
  color: #475569;
  margin-top: -0.4rem;
`;

const linksCardCls = css`
  ${cardBase}
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const linkListCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const linkRowCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 0.95rem 1rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  .link-main {
    display: flex;
    align-items: flex-start;
    gap: 0.85rem;
    @media (max-width: ${mobileMaxWidth}) {
      flex-wrap: wrap;
    }
  }
  .link-thumb {
    width: 4rem;
    height: 4rem;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    border: 1px solid #e2e8f0;
    background: #ffffff;
    color: #059669;
    overflow: hidden;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  }
  .link-copy {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
    min-width: 0;
    flex: 1 1 auto;
  }
  .link-title-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.45rem;
  }
  .link-app,
  .link-label {
    overflow-wrap: anywhere;
  }
  .link-app {
    font-size: 1.4rem;
    font-weight: 700;
    color: #0f172a;
  }
  .link-label {
    font-size: 1.25rem;
    color: #475569;
  }
  .link-url {
    font-size: 1.2rem;
    color: #2563eb;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .link-code {
    color: #64748b;
  }
  .link-unavailable {
    font-size: 1.2rem;
    color: #94a3b8;
  }
  .link-actions {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    flex-shrink: 0;
    @media (max-width: ${mobileMaxWidth}) {
      width: 100%;
    }
  }
`;

const linkRowArchivedCls = css`
  background: #ffffff;
  border-color: #e2e8f0;
  .link-thumb {
    opacity: 0.7;
  }
  .link-app,
  dd:not(.kp) {
    color: #334155;
  }
`;

const linkStatsCls = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0;
  div {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  dt {
    font-size: 1.1rem;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  dd {
    margin: 0;
    font-size: 1.45rem;
    font-weight: 800;
    color: #0f172a;
    font-variant-numeric: tabular-nums;
  }
  dd.kp {
    color: #92400e;
  }
`;

const topBadgeCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.05rem 0.6rem;
  border-radius: 999px;
  border: 1px solid #fde68a;
  background: #fffbeb;
  color: #92400e;
  font-size: 1.1rem;
  font-weight: 700;
`;

const championChipCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.05rem 0.55rem;
  border-radius: 6px;
  border: 1px solid #f59e0b;
  background: #ffffff;
  color: #b45309;
  font-size: 1.1rem;
  font-weight: 800;
  white-space: nowrap;
`;

const archivedBadgeCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.05rem 0.6rem;
  border-radius: 999px;
  border: 1px solid #e2e8f0;
  background: #f1f5f9;
  color: #64748b;
  font-size: 1.1rem;
  font-weight: 700;
`;

const domainTipCls = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  width: fit-content;
  max-width: 100%;
  padding: 0.5rem 0.85rem;
  border-radius: 8px;
  border: 1px solid #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
  font-size: 1.25rem;
  font-weight: 600;
  text-decoration: none;
  &:hover {
    border-color: #a5b4fc;
    background: #e0e7ff;
  }
  &:focus-visible {
    outline: 2px solid #6366f1;
    outline-offset: 2px;
  }
`;

const mutedTextCls = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: #64748b;
`;

const errorRowCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem 1rem;
  border-radius: 10px;
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #991b1b;
  font-size: 1.3rem;
`;

const inlineErrorCls = css`
  font-size: 1.2rem;
  color: #b91c1c;
`;
