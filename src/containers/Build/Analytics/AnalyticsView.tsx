import React, { useMemo } from 'react';
import { css, cx } from '@emotion/css';
import { Link } from 'react-router-dom';
import Icon from '~/components/Icon';
import TrendChart from './TrendChart';
import {
  buildHostFilterOptions,
  formatBootMs,
  formatCount,
  formatCountryName,
  formatDayRange,
  formatDuration,
  formatExactCount,
  formatPercent,
  formatSurfaceBadge
} from './formatters';
import type {
  AnalyticsDays,
  AnalyticsSurface,
  AppAnalyticsPayload
} from './types';

const DAY_OPTIONS: AnalyticsDays[] = [7, 30, 90];

const DEVICE_COLORS: Record<'mobile' | 'desktop' | 'tablet' | 'other', string> = {
  mobile: '#2563eb',
  desktop: '#0f766e',
  tablet: '#d97706',
  other: '#94a3b8'
};

export interface BuildAnalyticsViewProps {
  buildId: number;
  data: AppAnalyticsPayload | null;
  loading: boolean;
  error: { status?: number; message: string } | null;
  days: AnalyticsDays;
  surface: AnalyticsSurface;
  host: string | null;
  onDaysChange: (days: AnalyticsDays) => void;
  onFilterChange: (next: { surface: AnalyticsSurface; host: string | null }) => void;
  onRetry: () => void;
}

export function BuildAnalyticsView({
  buildId,
  data,
  loading,
  error,
  days,
  surface,
  host,
  onDaysChange,
  onFilterChange,
  onRetry
}: BuildAnalyticsViewProps) {
  const filterOptions = useMemo(
    () => (data ? buildHostFilterOptions(data.hosts) : []),
    [data]
  );

  const activeFilterId = host
    ? `host:${host}`
    : surface === 'twinkle'
      ? 'surface:twinkle'
      : 'all';

  const liveAppHref = data?.build.primaryUrl || `/app/${buildId}`;
  const isExternalLiveUrl = Boolean(data?.build.primaryUrl);

  const dwellTotal = data
    ? data.dwellBuckets.under10s +
      data.dwellBuckets.from10To60s +
      data.dwellBuckets.from1To5m +
      data.dwellBuckets.over5m
    : 0;

  const dwellItems = data
    ? [
        { key: 'under10s', label: '< 10s', count: data.dwellBuckets.under10s },
        { key: 'from10To60s', label: '10–60s', count: data.dwellBuckets.from10To60s },
        { key: 'from1To5m', label: '1–5m', count: data.dwellBuckets.from1To5m },
        { key: 'over5m', label: '> 5m', count: data.dwellBuckets.over5m }
      ]
    : [];

  const totalDeviceVisitors = data
    ? data.audience.devices.reduce((sum, d) => sum + d.visitors, 0)
    : 0;

  return (
    <div className={pageWrapClass}>
      <div className={containerClass}>
        <header className={headerCardClass}>
          <div className={topNavRowClass}>
            <Link to={`/build/${buildId}`} className={backLinkClass}>
              <Icon icon="arrow-left" />
              <span>Back to Studio</span>
            </Link>
            {isExternalLiveUrl ? (
              <a
                href={liveAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className={liveAppLinkClass}
              >
                <span>Open Live App</span>
                <Icon icon="external-link-alt" />
              </a>
            ) : (
              <Link to={liveAppHref} className={liveAppLinkClass}>
                <span>Open Live App</span>
                <Icon icon="external-link-alt" />
              </Link>
            )}
          </div>

          <div className={titleRowClass}>
            <div className={titleGroupClass}>
              <h1 className={pageTitleClass}>
                {data?.build.title || 'App Analytics'}
              </h1>
              {data?.build.hasCustomDomain && data.build.primaryHost ? (
                <span className={liveDomainBadgeClass}>
                  <span className={liveDotClass} aria-hidden="true" />
                  <span>{data.build.primaryHost}</span>
                </span>
              ) : data?.build.lumineSubdomain ? (
                <span className={subdomainBadgeClass}>
                  <Icon icon="globe" />
                  <span>{data.build.lumineSubdomain}</span>
                </span>
              ) : null}
            </div>

            <div className={segmentedClass} role="group" aria-label="Time window">
              {DAY_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={segmentedBtnClass}
                  aria-pressed={days === opt}
                  onClick={() => onDaysChange(opt)}
                >
                  {opt}d
                </button>
              ))}
            </div>
          </div>

          {filterOptions.length > 0 ? (
            <div
              className={filterStripClass}
              role="group"
              aria-label="Filter by domain or surface"
            >
              {filterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={filterPillClass}
                  aria-pressed={activeFilterId === opt.id}
                  onClick={() =>
                    onFilterChange({ surface: opt.surface, host: opt.host })
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </header>

        {error ? (
          <section className={stateCardClass} role="alert">
            <h2 className={stateTitleClass}>
              {error.status === 403
                ? 'Analytics are only available to this app’s creator'
                : error.status === 404
                  ? 'App not found'
                  : 'We couldn’t load analytics right now'}
            </h2>
            <p className={stateBodyClass}>{error.message}</p>
            <div className={stateActionsClass}>
              {error.status !== 403 && error.status !== 404 ? (
                <button
                  type="button"
                  className={primaryBtnClass}
                  onClick={onRetry}
                >
                  Try again
                </button>
              ) : null}
              <Link to={`/build/${buildId}`} className={secondaryBtnClass}>
                Back to Studio
              </Link>
            </div>
          </section>
        ) : !data && loading ? (
          <section className={stateCardClass} aria-busy="true">
            <div className={loadingRowClass}>
              <Icon icon="spinner" pulse />
              <span>Loading app analytics…</span>
            </div>
          </section>
        ) : data ? (
          <div className={cx(contentStackClass, loading && refreshingClass)}>
            {/* Row 1 — 5 KPI Cards */}
            <section className={kpiGridClass} aria-label="Key metrics">
              <div className={kpiCardClass}>
                <div className={kpiLabelRowClass}>
                  <span className={kpiLabelClass}>Visitors</span>
                  {data.kpis.visitorsDeltaPct !== null ? (
                    <span
                      className={deltaBadgeClass}
                      data-tone={
                        data.kpis.visitorsDeltaPct > 0
                          ? 'up'
                          : data.kpis.visitorsDeltaPct < 0
                            ? 'down'
                            : 'flat'
                      }
                    >
                      {data.kpis.visitorsDeltaPct > 0 ? '+' : ''}
                      {data.kpis.visitorsDeltaPct}%
                    </span>
                  ) : null}
                </div>
                <div className={kpiValueClass}>
                  {formatCount(data.kpis.visitors)}
                </div>
                <div className={kpiSubClass}>
                  {data.kpis.prevVisitors > 0
                    ? `vs ${formatCount(data.kpis.prevVisitors)} prior ${data.window.days}d`
                    : `Last ${data.window.days} days`}
                </div>
              </div>

              <div className={kpiCardClass}>
                <div className={kpiLabelRowClass}>
                  <span className={kpiLabelClass}>Pageviews</span>
                </div>
                <div className={kpiValueClass}>
                  {formatCount(data.kpis.pageviews)}
                </div>
                <div className={kpiSubClass}>
                  {data.kpis.visitors > 0
                    ? `${(data.kpis.pageviews / data.kpis.visitors).toFixed(1)} per visitor`
                    : 'Total site loads'}
                </div>
              </div>

              <div className={kpiCardClass}>
                <div className={kpiLabelRowClass}>
                  <span className={kpiLabelClass}>Engagement</span>
                </div>
                <div className={kpiValueClass}>
                  {surface === 'twinkle' && !host
                    ? '—'
                    : formatPercent(data.kpis.engagedRate)}
                </div>
                <div className={kpiSubClass}>
                  {surface === 'twinkle' && !host
                    ? 'Measured on app address'
                    : `${formatDuration(data.kpis.avgActiveSeconds)} avg active time`}
                </div>
              </div>

              <div className={kpiCardClass}>
                <div className={kpiLabelRowClass}>
                  <span className={kpiLabelClass}>Returning Visitors</span>
                </div>
                <div className={kpiValueClass}>
                  {formatCount(data.kpis.returningVisitors)}
                </div>
                <div className={kpiSubClass}>Visited on 2+ days</div>
              </div>

              <div className={kpiCardClass}>
                <div className={kpiLabelRowClass}>
                  <span className={kpiLabelClass}>Signups Driven</span>
                </div>
                <div className={kpiValueClass}>
                  {formatCount(data.kpis.signupsTotal)}
                </div>
                <div className={kpiSubClass}>
                  {`${formatCount(data.kpis.twinkleSignups)} Twinkle · ${formatCount(data.kpis.appAccountSignups)} App · ${formatCount(data.kpis.bridgeQualified)} Bridge`}
                </div>
              </div>
            </section>

            {/* Row 2 — Interactive SVG Trend Chart */}
            <TrendChart
              series={data.dailySeries}
              dateRangeLabel={formatDayRange(
                data.window.startDayKey,
                data.window.endDayKey
              )}
            />

            {/* Row 3 — Acquisition & Domains/Pages */}
            <div className={twoColGridClass}>
              <section
                className={panelCardClass}
                aria-labelledby="analytics-acquisition-title"
              >
                <div className={sectionHeadClass}>
                  <h2 id="analytics-acquisition-title" className={sectionTitleClass}>
                    Where Visitors Come From
                  </h2>
                </div>

                <div className={barListClass}>
                  {data.channels.map((ch) => (
                    <div key={ch.key} className={barRowClass}>
                      <div className={barRowTopClass}>
                        <span className={barNameClass}>{ch.label}</span>
                        <span className={barMetaClass}>
                          <strong>{formatExactCount(ch.visitors)}</strong>
                          <span>{formatPercent(ch.share, 0)}</span>
                        </span>
                      </div>
                      <div className={barTrackClass}>
                        <div
                          className={barFillClass}
                          style={{
                            width: `${ch.visitors > 0 ? Math.max(2, ch.share * 100) : 0}%`
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className={subSectionClass}>
                  <h3 className={subTitleClass}>Top Referrers</h3>
                  {data.topReferrers.length === 0 ? (
                    <p className={quietNoteClass}>
                      No external referrers recorded in this window yet.
                    </p>
                  ) : (
                    <ul className={compactListClass}>
                      {data.topReferrers.map((ref) => (
                        <li key={ref.bucket} className={compactItemClass}>
                          <span className={itemMainClass}>
                            <span className={itemNameClass}>{ref.label}</span>
                            <span className={itemTagClass}>
                              {formatPercent(ref.engagedRate, 0)} engaged
                            </span>
                          </span>
                          <span className={itemStatClass}>
                            {formatExactCount(ref.visitors)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {(data.utmSources.length > 0 ||
                  data.shareSummary.activeLinks > 0 ||
                  data.shareSummary.rewardedVisits > 0) && (
                  <div className={subSectionClass}>
                    <h3 className={subTitleClass}>Campaigns &amp; Share Links</h3>
                    {data.utmSources.length > 0 ? (
                      <div className={chipRowClass}>
                        {data.utmSources.map((u) => (
                          <span key={u.bucket} className={metaChipClass}>
                            <span>utm: {u.bucket}</span>
                            <strong>{formatCount(u.visitors)}</strong>
                          </span>
                        ))}
                      </div>
                    ) : null}
                    <div className={shareSummaryBoxClass}>
                      <div>
                        <span className={miniLabelClass}>Active share links</span>
                        <strong className={miniValueClass}>
                          {formatExactCount(data.shareSummary.activeLinks)}
                        </strong>
                      </div>
                      <div>
                        <span className={miniLabelClass}>Rewarded visits</span>
                        <strong className={miniValueClass}>
                          {formatExactCount(data.shareSummary.rewardedVisits)}
                        </strong>
                      </div>
                      <div>
                        <span className={miniLabelClass}>Link signups</span>
                        <strong className={miniValueClass}>
                          {formatExactCount(data.shareSummary.signups)}
                        </strong>
                      </div>
                    </div>
                    {data.shareSummary.topLinks.length > 0 ? (
                      <ul className={compactListClass}>
                        {data.shareSummary.topLinks.map((link) => (
                          <li key={link.id} className={compactItemClass}>
                            <span className={itemMainClass}>
                              <span className={itemNameClass}>
                                {link.label || `Code ${link.code}`}
                              </span>
                              <span className={monoTagClass}>?r={link.code}</span>
                            </span>
                            <span className={itemStatClass}>
                              {formatCount(link.rewardedVisits)} visits ·{' '}
                              {formatCount(link.signups)} signups
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                )}
              </section>

              <section
                className={panelCardClass}
                aria-labelledby="analytics-domains-title"
              >
                <div className={sectionHeadClass}>
                  <h2 id="analytics-domains-title" className={sectionTitleClass}>
                    Domains &amp; Top Pages
                  </h2>
                </div>

                <div className={tableWrapClass}>
                  <table className={dataTableClass}>
                    <thead>
                      <tr>
                        <th>Address</th>
                        <th className={numColClass}>Visitors</th>
                        <th className={numColClass}>Views</th>
                        <th className={numColClass}>Avg Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.hosts.map((row) => (
                        <tr key={`${row.surface}:${row.host}`}>
                          <td>
                            <div className={hostCellClass}>
                              <span className={hostNameClass}>{row.label}</span>
                              <span className={surfacePillClass}>
                                {formatSurfaceBadge(row.surface)}
                              </span>
                            </div>
                          </td>
                          <td className={numColClass}>
                            <strong>{formatExactCount(row.visitors)}</strong>
                          </td>
                          <td className={numColClass}>
                            {formatExactCount(row.pageviews)}
                          </td>
                          <td className={numColClass}>
                            {row.avgActiveSeconds !== null
                              ? formatDuration(row.avgActiveSeconds)
                              : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className={subSectionClass}>
                  <h3 className={subTitleClass}>Top Pages</h3>
                  {data.topPaths.length === 0 ? (
                    <p className={quietNoteClass}>
                      Top pages appear here as visitors browse your site.
                    </p>
                  ) : (
                    <ul className={compactListClass}>
                      {data.topPaths.map((item) => (
                        <li key={item.path} className={compactItemClass}>
                          <span className={pathCodeClass}>{item.path}</span>
                          <span className={itemStatClass}>
                            <strong>{formatExactCount(item.visitors)}</strong>
                            <span className={subtleUnitClass}>
                              {' '}
                              ({formatExactCount(item.pageviews)} views)
                            </span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </section>
            </div>

            {/* Row 4 — Engagement & Audience + Site Health & Conversions */}
            <div className={twoColGridClass}>
              <section
                className={panelCardClass}
                aria-labelledby="analytics-audience-title"
              >
                <div className={sectionHeadClass}>
                  <h2 id="analytics-audience-title" className={sectionTitleClass}>
                    Engagement &amp; Audience
                  </h2>
                </div>

                <div className={subSectionFirstClass}>
                  <h3 className={subTitleClass}>Time on Site (Dwell)</h3>
                  {dwellTotal === 0 ? (
                    <p className={quietNoteClass}>
                      Dwell distribution appears once visitors spend time on your hosted address.
                    </p>
                  ) : (
                    <div className={barListClass}>
                      {dwellItems.map((item) => {
                        const share = dwellTotal > 0 ? item.count / dwellTotal : 0;
                        return (
                          <div key={item.key} className={barRowClass}>
                            <div className={barRowTopClass}>
                              <span className={barNameClass}>{item.label}</span>
                              <span className={barMetaClass}>
                                <strong>{formatExactCount(item.count)}</strong>
                                <span>{formatPercent(share, 0)}</span>
                              </span>
                            </div>
                            <div className={barTrackClass}>
                              <div
                                className={barFillTealClass}
                                style={{
                                  width: `${item.count > 0 ? Math.max(2, share * 100) : 0}%`
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className={subSectionClass}>
                  <h3 className={subTitleClass}>Devices</h3>
                  {totalDeviceVisitors === 0 ? (
                    <p className={quietNoteClass}>No device breakdown in this window yet.</p>
                  ) : (
                    <>
                      <div className={splitBarClass} aria-hidden="true">
                        {data.audience.devices
                          .filter((d) => d.visitors > 0)
                          .map((d) => (
                            <div
                              key={d.key}
                              style={{
                                width: `${(d.visitors / totalDeviceVisitors) * 100}%`,
                                background: DEVICE_COLORS[d.key]
                              }}
                            />
                          ))}
                      </div>
                      <div className={deviceLegendClass}>
                        {data.audience.devices
                          .filter((d) => d.visitors > 0 || d.key !== 'other')
                          .map((d) => (
                            <span key={d.key} className={deviceLegendItemClass}>
                              <i
                                className={legendDotClass}
                                style={{ background: DEVICE_COLORS[d.key] }}
                              />
                              <span>{d.label}</span>
                              <strong>{formatPercent(d.share, 0)}</strong>
                            </span>
                          ))}
                      </div>
                    </>
                  )}
                </div>

                <div className={audienceSplitClass}>
                  <div>
                    <h3 className={subTitleClass}>Top Countries</h3>
                    {data.audience.countries.length === 0 ? (
                      <p className={quietNoteClass}>No country data yet.</p>
                    ) : (
                      <ul className={compactListClass}>
                        {data.audience.countries.map((c) => (
                          <li key={c.code} className={compactItemClass}>
                            <span className={itemMainClass}>
                              <span className={isoBadgeClass}>{c.code}</span>
                              <span className={itemNameClass}>
                                {formatCountryName(c.code)}
                              </span>
                            </span>
                            <span className={itemStatClass}>
                              {formatPercent(c.share, 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <h3 className={subTitleClass}>Top Browsers</h3>
                    {data.audience.browsers.length === 0 ? (
                      <p className={quietNoteClass}>No browser data yet.</p>
                    ) : (
                      <ul className={compactListClass}>
                        {data.audience.browsers.map((b) => (
                          <li key={b.key} className={compactItemClass}>
                            <span className={itemNameClass}>{b.label}</span>
                            <span className={itemStatClass}>
                              {formatPercent(b.share, 0)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>

              <section
                className={panelCardClass}
                aria-labelledby="analytics-health-title"
              >
                <div className={sectionHeadClass}>
                  <h2 id="analytics-health-title" className={sectionTitleClass}>
                    Site Health &amp; Conversions
                  </h2>
                  {data.health.visitsWithJsError === 0 ? (
                    <span className={healthyPillClass}>0% JS Errors · Healthy</span>
                  ) : (
                    <span className={warningPillClass}>
                      {formatPercent(data.health.errorRate)} JS Error Rate
                    </span>
                  )}
                </div>

                <div className={healthGridClass}>
                  <div className={healthMetricClass}>
                    <span className={miniLabelClass}>Avg Boot Speed</span>
                    <strong className={healthValueClass}>
                      {formatBootMs(data.health.avgBootMs)}
                    </strong>
                    <span className={miniSubClass}>
                      {data.health.slowBootOver3s > 0
                        ? `${formatCount(data.health.slowBootOver3s)} slow (>3s)`
                        : 'Fast startup'}
                    </span>
                  </div>
                  <div className={healthMetricClass}>
                    <span className={miniLabelClass}>Boot Success</span>
                    <strong className={healthValueClass}>
                      {data.health.bootedVisits > 0
                        ? formatPercent(data.health.bootSuccessRate)
                        : '—'}
                    </strong>
                    <span className={miniSubClass}>
                      {formatCount(data.health.bootedVisits)} booted visits
                    </span>
                  </div>
                  <div className={healthMetricClass}>
                    <span className={miniLabelClass}>JS Error Visits</span>
                    <strong className={healthValueClass}>
                      {formatExactCount(data.health.visitsWithJsError)}
                    </strong>
                    <span className={miniSubClass}>
                      {formatPercent(data.health.errorRate)} of visits
                    </span>
                  </div>
                </div>

                <div className={subSectionClass}>
                  <h3 className={subTitleClass}>Recent Runtime Errors</h3>
                  {data.health.topErrors.length === 0 ? (
                    <p className={quietNoteClass}>
                      No runtime errors recorded during this window.
                    </p>
                  ) : (
                    <ul className={errorListClass}>
                      {data.health.topErrors.map((err, idx) => (
                        <li
                          key={`${err.versionId}:${err.kind}:${idx}`}
                          className={errorItemClass}
                        >
                          <div className={errorHeadClass}>
                            <span className={versionBadgeClass}>
                              {err.versionId > 0 ? `v${err.versionId}` : 'live'}
                            </span>
                            <span className={errorKindClass}>{err.kind}</span>
                            <span className={errorCountClass}>
                              {formatExactCount(err.occurrences)}×
                            </span>
                          </div>
                          <p className={errorMessageClass}>{err.message}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className={subSectionClass}>
                  <h3 className={subTitleClass}>Conversions &amp; Growth</h3>
                  <div className={conversionGridClass}>
                    <div className={conversionRowClass}>
                      <div>
                        <span className={itemNameClass}>Twinkle Signups</span>
                        <span className={conversionSubClass}>
                          New Twinkle members from your app
                        </span>
                      </div>
                      <strong className={conversionValClass}>
                        {formatExactCount(data.kpis.twinkleSignups)}
                      </strong>
                    </div>
                    <div className={conversionRowClass}>
                      <div>
                        <span className={itemNameClass}>App Accounts</span>
                        <span className={conversionSubClass}>
                          Standalone player accounts created
                        </span>
                      </div>
                      <strong className={conversionValClass}>
                        {formatExactCount(data.kpis.appAccountSignups)}
                      </strong>
                    </div>
                    <div className={conversionRowClass}>
                      <div>
                        <span className={itemNameClass}>Bridge Builder</span>
                        <span className={conversionSubClass}>
                          {`${formatExactCount(data.kpis.bridgeSignups)} referred · ${formatExactCount(data.kpis.bridgeQualified)} qualified learners`}
                        </span>
                      </div>
                      <strong className={conversionValClass}>
                        {formatExactCount(data.kpis.bridgeQualified)}
                      </strong>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Styles — Twinkle Profile Theme (--tw-surface, --tw-line, --tw-accent).
// Clean bordered white cards, zero gradients, zero colored top stripes.
// ---------------------------------------------------------------------------

const pageWrapClass = css`
  min-height: 100%;
  background: var(--tw-canvas, #f5f7fa);
  color: var(--tw-ink, #0f172a);
  padding: 2rem 1.8rem 4rem;
  box-sizing: border-box;
  @media (max-width: 640px) {
    padding: 1.2rem 1rem 3rem;
  }
`;

const containerClass = css`
  max-width: 1180px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
`;

const headerCardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  padding: 1.8rem 2rem;
  display: flex;
  flex-direction: column;
  gap: 1.3rem;
  @media (max-width: 640px) {
    padding: 1.4rem;
  }
`;

const topNavRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

const backLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 1.3rem;
  font-weight: 600;
  color: var(--tw-muted, #64748b);
  text-decoration: none;
  &:hover {
    color: var(--tw-ink, #0f172a);
  }
`;

const liveAppLinkClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  font-size: 1.3rem;
  font-weight: 600;
  color: var(--tw-accent-ink, #2563eb);
  text-decoration: none;
  &:hover {
    text-decoration: underline;
  }
`;

const titleRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
`;

const titleGroupClass = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  flex-wrap: wrap;
  min-width: 0;
`;

const pageTitleClass = css`
  margin: 0;
  font-size: 2.3rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--tw-ink, #0f172a);
  @media (max-width: 640px) {
    font-size: 1.95rem;
  }
`;

const liveDomainBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: #ecfdf3;
  border: 1px solid #abefc6;
  color: #067647;
  font-size: 1.2rem;
  font-weight: 700;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const liveDotClass = css`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #16a34a;
  flex-shrink: 0;
`;

const subdomainBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.9rem;
  border-radius: 999px;
  background: var(--tw-accent-tint, #eaf3fe);
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  color: var(--tw-accent-ink, #2563eb);
  font-size: 1.2rem;
  font-weight: 600;
`;

const segmentedClass = css`
  display: inline-flex;
  padding: 3px;
  border-radius: 999px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-canvas, #f8fafc);
  flex-shrink: 0;
`;

const segmentedBtnClass = css`
  border: 0;
  background: transparent;
  padding: 0.5rem 1.2rem;
  border-radius: 999px;
  font: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--tw-muted, #64748b);
  cursor: pointer;
  &[aria-pressed='true'] {
    background: var(--tw-surface, #ffffff);
    color: var(--tw-ink, #0f172a);
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  }
`;

const filterStripClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  padding-top: 1.1rem;
`;

const filterPillClass = css`
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-muted, #64748b);
  padding: 0.45rem 1rem;
  border-radius: 999px;
  font: inherit;
  font-size: 1.22rem;
  font-weight: 600;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  &:hover {
    border-color: var(--tw-line-strong, #cbd5e1);
    color: var(--tw-ink, #0f172a);
  }
  &[aria-pressed='true'] {
    background: var(--tw-accent-tint, #eaf3fe);
    border-color: var(--tw-accent-border, #bfdbfe);
    color: var(--tw-accent-ink, #2563eb);
  }
`;

const contentStackClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.6rem;
  transition: opacity 0.15s ease;
`;

const refreshingClass = css`
  opacity: 0.65;
`;

const kpiGridClass = css`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 1.2rem;
  @media (max-width: 1024px) {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  @media (max-width: 640px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.9rem;
  }
`;

const kpiCardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  padding: 1.5rem 1.6rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  min-width: 0;
  @media (max-width: 640px) {
    padding: 1.2rem;
    &:last-child:nth-child(odd) {
      grid-column: 1 / -1;
    }
  }
`;

const kpiLabelRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
`;

const kpiLabelClass = css`
  font-size: 1.22rem;
  font-weight: 600;
  color: var(--tw-muted, #64748b);
`;

const deltaBadgeClass = css`
  font-size: 1.12rem;
  font-weight: 700;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  &[data-tone='up'] {
    background: #ecfdf3;
    color: #067647;
  }
  &[data-tone='down'] {
    background: #fef3f2;
    color: #b42318;
  }
  &[data-tone='flat'] {
    background: #f1f5f9;
    color: #475569;
  }
`;

const kpiValueClass = css`
  font-size: 2.5rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--tw-ink, #0f172a);
  line-height: 1.15;
  @media (max-width: 640px) {
    font-size: 2.05rem;
  }
`;

const kpiSubClass = css`
  font-size: 1.18rem;
  color: var(--tw-muted, #64748b);
  line-height: 1.35;
  overflow-wrap: anywhere;
`;

const twoColGridClass = css`
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.6rem;
  @media (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`;

const panelCardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  padding: 2rem;
  display: flex;
  flex-direction: column;
  min-width: 0;
  @media (max-width: 640px) {
    padding: 1.4rem;
  }
`;

const sectionHeadClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
  margin-bottom: 1.4rem;
`;

const sectionTitleClass = css`
  margin: 0;
  font-size: 1.6rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const subSectionFirstClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

const subSectionClass = css`
  margin-top: 1.8rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
`;

const subTitleClass = css`
  margin: 0;
  font-size: 1.32rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const barListClass = css`
  display: flex;
  flex-direction: column;
  gap: 1rem;
`;

const barRowClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
`;

const barRowTopClass = css`
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 0.8rem;
  font-size: 1.28rem;
`;

const barNameClass = css`
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
`;

const barMetaClass = css`
  display: inline-flex;
  align-items: baseline;
  gap: 0.65rem;
  color: var(--tw-muted, #64748b);
  font-size: 1.2rem;
  strong {
    color: var(--tw-ink, #0f172a);
    font-weight: 700;
  }
`;

const barTrackClass = css`
  height: 7px;
  border-radius: 999px;
  background: #f1f5f9;
  overflow: hidden;
`;

const barFillClass = css`
  height: 100%;
  border-radius: 999px;
  background: var(--tw-accent, #2563eb);
`;

const barFillTealClass = css`
  height: 100%;
  border-radius: 999px;
  background: #0f766e;
`;

const compactListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
`;

const compactItemClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  font-size: 1.26rem;
  min-width: 0;
`;

const itemMainClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
  min-width: 0;
`;

const itemNameClass = css`
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const itemTagClass = css`
  font-size: 1.12rem;
  color: var(--tw-muted, #64748b);
  white-space: nowrap;
`;

const monoTagClass = css`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.12rem;
  color: var(--tw-muted, #64748b);
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 6px;
  padding: 0.1rem 0.45rem;
`;

const itemStatClass = css`
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
  white-space: nowrap;
`;

const subtleUnitClass = css`
  font-weight: 500;
  color: var(--tw-muted, #64748b);
  font-size: 1.16rem;
`;

const pathCodeClass = css`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.2rem;
  color: var(--tw-ink, #0f172a);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const quietNoteClass = css`
  margin: 0;
  font-size: 1.25rem;
  color: var(--tw-muted, #64748b);
`;

const chipRowClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
`;

const metaChipClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.35rem 0.75rem;
  border-radius: 999px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
  font-size: 1.18rem;
  color: var(--tw-muted, #64748b);
  strong {
    color: var(--tw-ink, #0f172a);
  }
`;

const shareSummaryBoxClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.8rem;
  padding: 1rem 1.2rem;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const miniLabelClass = css`
  display: block;
  font-size: 1.12rem;
  color: var(--tw-muted, #64748b);
`;

const miniValueClass = css`
  display: block;
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--tw-ink, #0f172a);
  margin-top: 0.2rem;
`;

const miniSubClass = css`
  display: block;
  font-size: 1.12rem;
  color: var(--tw-muted, #64748b);
  margin-top: 0.2rem;
`;

const tableWrapClass = css`
  width: 100%;
  overflow-x: auto;
`;

const dataTableClass = css`
  width: 100%;
  border-collapse: collapse;
  font-size: 1.26rem;
  th {
    text-align: left;
    font-size: 1.14rem;
    font-weight: 700;
    color: var(--tw-muted, #64748b);
    padding: 0 0 0.7rem;
    border-bottom: 1px solid var(--tw-line, #e2e8f0);
  }
  td {
    padding: 0.85rem 0;
    border-bottom: 1px solid var(--tw-line, #e2e8f0);
    color: var(--tw-ink, #0f172a);
    vertical-align: middle;
  }
  tbody tr:last-child td {
    border-bottom: 0;
  }
`;

const numColClass = css`
  text-align: right !important;
  white-space: nowrap;
  padding-left: 0.8rem !important;
`;

const hostCellClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
`;

const hostNameClass = css`
  font-weight: 600;
  color: var(--tw-ink, #0f172a);
  overflow-wrap: anywhere;
`;

const surfacePillClass = css`
  font-size: 1.1rem;
  color: var(--tw-muted, #64748b);
`;

const splitBarClass = css`
  display: flex;
  height: 10px;
  border-radius: 999px;
  overflow: hidden;
  background: #f1f5f9;
  gap: 2px;
`;

const deviceLegendClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 1.4rem;
  margin-top: 0.3rem;
`;

const deviceLegendItemClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.22rem;
  color: var(--tw-muted, #64748b);
  strong {
    color: var(--tw-ink, #0f172a);
  }
`;

const legendDotClass = css`
  width: 9px;
  height: 9px;
  border-radius: 50%;
  display: inline-block;
`;

const audienceSplitClass = css`
  margin-top: 1.8rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1.6rem;
  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
  h3 {
    margin-bottom: 0.8rem;
  }
`;

const isoBadgeClass = css`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--tw-muted, #64748b);
  background: #f1f5f9;
  border-radius: 4px;
  padding: 0.1rem 0.4rem;
`;

const healthyPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.3rem 0.85rem;
  border-radius: 999px;
  background: #ecfdf3;
  border: 1px solid #abefc6;
  color: #067647;
  font-size: 1.18rem;
  font-weight: 700;
`;

const warningPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.3rem 0.85rem;
  border-radius: 999px;
  background: #fef3f2;
  border: 1px solid #fecdca;
  color: #b42318;
  font-size: 1.18rem;
  font-weight: 700;
`;

const healthGridClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  @media (max-width: 520px) {
    grid-template-columns: 1fr;
  }
`;

const healthMetricClass = css`
  padding: 1rem 1.2rem;
  border-radius: 10px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const healthValueClass = css`
  display: block;
  font-size: 1.9rem;
  font-weight: 800;
  color: var(--tw-ink, #0f172a);
  margin-top: 0.25rem;
`;

const errorListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const errorItemClass = css`
  padding: 0.9rem 1.05rem;
  border-radius: 8px;
  border: 1px solid #fecdca;
  background: #fffbfa;
`;

const errorHeadClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.3rem;
`;

const versionBadgeClass = css`
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.08rem;
  font-weight: 700;
  background: #fee4e2;
  color: #b42318;
  border-radius: 5px;
  padding: 0.1rem 0.45rem;
`;

const errorKindClass = css`
  font-size: 1.14rem;
  font-weight: 600;
  color: #912018;
`;

const errorCountClass = css`
  margin-left: auto;
  font-size: 1.18rem;
  font-weight: 700;
  color: #b42318;
`;

const errorMessageClass = css`
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1.16rem;
  color: var(--tw-ink, #0f172a);
  overflow-wrap: anywhere;
`;

const conversionGridClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
`;

const conversionRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 1rem;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const conversionSubClass = css`
  display: block;
  font-size: 1.14rem;
  color: var(--tw-muted, #64748b);
  margin-top: 0.15rem;
`;

const conversionValClass = css`
  font-size: 1.7rem;
  font-weight: 800;
  color: var(--tw-ink, #0f172a);
  white-space: nowrap;
`;

const stateCardClass = css`
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  padding: 3rem 2rem;
  text-align: center;
`;

const stateTitleClass = css`
  margin: 0;
  font-size: 1.8rem;
  font-weight: 700;
  color: var(--tw-ink, #0f172a);
`;

const stateBodyClass = css`
  margin: 0.6rem 0 0;
  font-size: 1.35rem;
  color: var(--tw-muted, #64748b);
`;

const stateActionsClass = css`
  margin-top: 1.6rem;
  display: inline-flex;
  gap: 0.8rem;
  flex-wrap: wrap;
  justify-content: center;
`;

const primaryBtnClass = css`
  border: 0;
  border-radius: 999px;
  background: var(--tw-accent, #2563eb);
  color: var(--tw-accent-fg, #ffffff);
  font: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  padding: 0.7rem 1.5rem;
  cursor: pointer;
`;

const secondaryBtnClass = css`
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  border: 1px solid var(--tw-line-strong, #cbd5e1);
  background: var(--tw-surface, #ffffff);
  color: var(--tw-ink, #0f172a);
  font-size: 1.3rem;
  font-weight: 600;
  padding: 0.7rem 1.5rem;
  text-decoration: none;
`;

const loadingRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.45rem;
  color: var(--tw-muted, #64748b);
`;
