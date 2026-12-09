import React, { useEffect, useMemo, useState } from 'react';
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
  formatSeriesDate,
  scaleSeries,
  type CreatedShareLink,
  type PromotedByOther,
  type ShareAnalyticsReport,
  type ShareCampaignLink
} from './shareAnalytics';

const LABEL_MAX = 60;

// Kept local (not stringHelpers) so this view stays free of app-env imports.
function addCommasToNumber(value: number) {
  return (Number(value) || 0).toLocaleString('en-US');
}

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
  onOpenProfile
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
}) {
  const featured = useMemo(
    () => report?.featuredAppsToShare || [],
    [report]
  );
  const ownApps = featured.filter((a) => a.isOwnApp);
  const communityApps = featured.filter((a) => !a.isOwnApp);
  const [selectedBuildId, setSelectedBuildId] = useState<number | null>(null);
  const [label, setLabel] = useState('');
  const [confirmArchiveId, setConfirmArchiveId] = useState<number | null>(
    null
  );
  const effectiveBuildId =
    selectedBuildId != null &&
    featured.some((a) => a.buildId === selectedBuildId)
      ? selectedBuildId
      : featured[0]?.buildId ?? null;
  const selectedApp =
    featured.find((a) => a.buildId === effectiveBuildId) || null;
  const selectedPayout = readCampaignPayout(selectedApp);

  useEffect(() => {
    if (confirmArchiveId == null) return;
    const timer = setTimeout(() => setConfirmArchiveId(null), 4000);
    return () => clearTimeout(timer);
  }, [confirmArchiveId]);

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
  const createdPayout = readCampaignPayout(createdLink);

  return (
    <div className={panelCls} data-testid="share-analytics-panel">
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
            No apps are ready to share yet. Publish a Lumine app with its own
            address, or check back soon for community picks.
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
                  onChange={(e) => setSelectedBuildId(Number(e.target.value))}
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
                <span className="field-label">Campaign label (optional)</span>
                <input
                  className={inputCls}
                  type="text"
                  value={label}
                  maxLength={LABEL_MAX}
                  disabled={creating}
                  placeholder="Where are you sharing? e.g. Class KakaoTalk, Discord"
                  onChange={(e) => setLabel(e.target.value.slice(0, LABEL_MAX))}
                />
              </label>
            </div>
            {selectedPayout && <LumineCampaignOffer payout={selectedPayout} />}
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
              icon={copiedKey === `created-${createdLink.id}` ? 'check' : 'copy'}
              onClick={() =>
                onCopy(createdLink.url, `created-${createdLink.id}`)
              }
            >
              {copiedKey === `created-${createdLink.id}` ? 'Copied' : 'Copy'}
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
        <PromotersShelf
          promoters={promoters}
          onOpenApp={onOpenApp}
          onOpenProfile={onOpenProfile}
        />
      )}

      {/* 14-day chart */}
      <div className={chartCardCls}>
        <div className={sectionHeadCls}>
          <span className="title">Outside visitors · last 14 days</span>
          <span className={legendCls} aria-hidden="true">
            <span className="swatch visits" /> Visits
            <span className="swatch engaged" /> Engaged
          </span>
        </div>
        <div
          className={chartCls}
          role="group"
          aria-label="Outside visitors per day, last 14 days"
        >
          {bars.map(({ day, visitPct, engagedPct }) => {
            const dateLabel = formatSeriesDate(day.date);
            const summaryText = `${dateLabel}: ${day.outsideVisits} outside visit${
              day.outsideVisits === 1 ? '' : 's'
            }, ${day.engagedVisits} engaged, ${day.signups} signup${
              day.signups === 1 ? '' : 's'
            }, +${day.kpEarned} KP`;
            return (
              <div
                key={day.date}
                className="bar-col"
                tabIndex={0}
                aria-label={summaryText}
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
                  <span>{addCommasToNumber(day.outsideVisits)} visits</span>
                  <span>{addCommasToNumber(day.engagedVisits)} engaged</span>
                  <span>
                    {addCommasToNumber(day.signups)} signup
                    {day.signups === 1 ? '' : 's'}
                  </span>
                  <span>+{addCommasToNumber(day.kpEarned)} KP</span>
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
        {!seriesHasData && (
          <p className={mutedTextCls}>
            No outside visitors yet. Share a link where your friends hang out —
            the first visits show up here.
          </p>
        )}
      </div>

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
            Links you create appear here with their own visitors, signups and
            KP.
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
                onCopy={() => link.url && onCopy(link.url, `link-${link.id}`)}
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
  );
}

// Members currently promoting the viewer's apps (server list, newest active
// link first). Royalty totals stay in the KP Earned tile.
function PromotersShelf({
  promoters,
  onOpenApp,
  onOpenProfile
}: {
  promoters: PromotedByOther[];
  onOpenApp?: (buildId: number) => void;
  onOpenProfile?: (username: string) => void;
}) {
  return (
    <div className={promotersCardCls} data-testid="promoted-by-others">
      <div className={sectionHeadCls}>
        <span className="title">Members promoting your apps</span>
        <span className="sub">
          Royalties their links earn you appear in KP Earned.
        </span>
      </div>
      <ul className={promoterListCls}>
        {promoters.map((p) => (
          <li key={`${p.promoterUserId}-${p.buildId}`}>
            <a
              className="promoter-name"
              href={`/users/${encodeURIComponent(p.username)}`}
              onClick={(e) => {
                if (!onOpenProfile) return;
                e.preventDefault();
                onOpenProfile(p.username);
              }}
            >
              {p.username}
            </a>
            <span className="promoter-verb">is sharing</span>
            <a
              className="promoter-app"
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
      </ul>
    </div>
  );
}

function KpiTile({
  label,
  value,
  sub,
  highlight = false
}: {
  label: string;
  value: string;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div className={cx(kpiTileCls, highlight && kpiTileKpCls)}>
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
              <span className={championChipCls} data-testid="link-champion-badge">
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

const promotersCardCls = css`
  ${cardBase}
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const promoterListCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(22rem, 1fr));
  gap: 0.5rem;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
  }
  li {
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    min-width: 0;
    padding: 0.7rem 0.9rem;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    font-size: 1.3rem;
    color: #475569;
  }
  a {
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
    flex: 0 1 auto;
    color: #0f172a;
  }
  .promoter-verb {
    flex: 0 0 auto;
  }
  .promoter-app {
    flex: 1 1 auto;
    color: #2563eb;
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
    background: #bfdbfe;
  }
  .swatch.engaged {
    margin-left: 0.6rem;
    background: #2563eb;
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
  .bar.visits {
    background: #bfdbfe;
  }
  .bar.engaged {
    background: #2563eb;
  }
  .bar-col:hover .bar.visits,
  .bar-col:focus-visible .bar.visits {
    background: #93c5fd;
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
  color: #94a3b8;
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
  opacity: 0.75;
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
