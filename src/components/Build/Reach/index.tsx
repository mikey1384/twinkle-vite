import React, { useEffect, useMemo, useRef, useState } from 'react';
import { css, cx } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Modal from '~/components/Modal';
import Icon from '~/components/Icon';
import { HeaderChip } from '~/components/Build/HeaderChip';
import { useAppContext } from '~/contexts';
import {
  describeReachWeekChange,
  formatReachCount,
  formatReachDate,
  formatReachDayShort,
  formatReachRange,
  reachShareUrl
} from '~/helpers/buildReach';

// Creator Reach & Visits (verClassified's request, Mikey 2026-12-05: free
// for every creator, nothing behind a paywall). The app's owner sees how
// many people visited, whether they came from inside Twinkle or from outside
// links, and who came back. Every number is the server's
// (GET /build/:id/reach); nothing is counted here.

interface ReachPeriod {
  startDay: string;
  endDay: string;
  total: number;
  insideTwinkle: number;
  outside: number;
  outsideLinks: number;
  lumineLink: number;
  externalWeb: number;
  customDomain: number;
  members: number;
  guests: number;
}

export interface BuildReachPayload {
  buildId: number;
  isPublic: boolean;
  allTime: { total: number; onTwinkle: number; onAppAddress: number };
  thisWeek: ReachPeriod;
  previousWeek: ReachPeriod;
  weekChange: { change: number; percent: number | null };
  last28Days: ReachPeriod;
  returning: {
    last7Days: number;
    last28Days: number;
    visitors7d: number;
    visitors28d: number;
  };
  daily: Array<{ day: string; twinkle: number; outside: number; total: number }>;
  weekly: Array<{
    startDay: string;
    endDay: string;
    twinkle: number;
    outside: number;
    total: number;
  }>;
  tracking: { sourceSplitSince: string | null; sourceSplitCoversWindow: boolean };
  bridgeImpact?: {
    signups: number;
    qualified: number;
    inProgress: number;
  };
  share: {
    url: string | null;
    host: string | null;
    kind: 'domain' | 'free' | null;
    appPath: string;
    customDomain: string | null;
    customDomainAvailable: boolean;
    showCustomDomainTip: boolean;
  };
}

type Period = 'week' | 'month';

const BLUE = '#418ceb';
const GREEN = '#28b62c';
const ORANGE = '#ff8c00';
const GOLD = '#ffcb32';
const INK = '#1f2a37';
const MUTED = '#5b6675';
const BORDER = '#e1e6ee';
const CANVAS = '#f5f7fa';

// The owner's "Visits" chip in the Build header strip, beside Players.
export function BuildReachChip({
  buildId,
  appTitle,
  hasUnsavedChanges = false,
  onSaveChanges
}: {
  buildId: number;
  appTitle: string;
  // unsaved editor work, saved before the domain tip leaves the editor
  hasUnsavedChanges?: boolean;
  onSaveChanges?: () => Promise<boolean>;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <HeaderChip
        chip="visits"
        icon="chart-line"
        tone="green"
        label="Visits"
        title="See who’s visiting your app"
        onClick={() => setOpen(true)}
      />
      {open && (
        <BuildReachModal
          buildId={buildId}
          appTitle={appTitle}
          hasUnsavedChanges={hasUnsavedChanges}
          onSaveChanges={onSaveChanges}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

export function BuildReachModal({
  buildId,
  appTitle,
  hasUnsavedChanges = false,
  onSaveChanges,
  onClose
}: {
  buildId: number;
  appTitle: string;
  hasUnsavedChanges?: boolean;
  onSaveChanges?: () => Promise<boolean>;
  onClose: () => void;
}) {
  const loadBuildReach = useAppContext((v) => v.requestHelpers.loadBuildReach);
  const navigate = useNavigate();
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // The domain page is its own page: unsaved editor work is saved first,
  // exactly like the address chip's checkout (AppAddress openCheckout).
  async function handleOpenDomain(): Promise<string> {
    if (hasUnsavedChanges && onSaveChanges) {
      const saved = await onSaveChanges().catch(() => false);
      if (!mountedRef.current) return '';
      if (!saved) return 'Save your changes first, then try again.';
    }
    onClose();
    navigate(`/build/${buildId}/domain`);
    return '';
  }
  const [data, setData] = useState<BuildReachPayload | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError('');
    loadBuildReach(buildId)
      .then((payload: BuildReachPayload) => {
        if (!cancelled) setData(payload);
      })
      .catch((loadError: any) => {
        if (cancelled) return;
        // the server's own words only for "not yours / not found"; anything
        // else (offline, a 500) gets the friendly retry line
        const status = Number(loadError?.status || loadError?.response?.status);
        setError(
          (status === 403 || status === 404) && loadError?.message
            ? loadError.message
            : 'We couldn’t load your visits. Please try again.'
        );
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildId, attempt]);

  async function handleOpenBridgeBuilder() {
    if (hasUnsavedChanges && onSaveChanges) {
      const saved = await onSaveChanges().catch(() => false);
      if (!mountedRef.current || !saved) return;
    }
    onClose();
    navigate('/achievements/bridge-builder');
  }

  async function handleOpenAnalytics() {
    if (hasUnsavedChanges && onSaveChanges) {
      const saved = await onSaveChanges().catch(() => false);
      if (!mountedRef.current || !saved) return;
    }
    onClose();
    navigate(`/build/${buildId}/analytics`);
  }

  return (
    <Modal
      modalKey="BuildReach"
      isOpen
      onClose={onClose}
      size="lg"
      hasHeader={false}
      showCloseButton={false}
      bodyPadding={0}
      closeOnBackdropClick
    >
      <BuildReachDashboard
        appTitle={appTitle}
        data={data}
        error={error}
        onRetry={() => setAttempt((value) => value + 1)}
        onClose={onClose}
        onOpenDomain={handleOpenDomain}
        onOpenBridgeBuilder={handleOpenBridgeBuilder}
        onOpenAnalytics={handleOpenAnalytics}
      />
    </Modal>
  );
}

export function BuildReachDashboard({
  appTitle,
  data,
  error,
  onRetry,
  onClose,
  onOpenDomain,
  onOpenBridgeBuilder,
  onOpenAnalytics
}: {
  appTitle: string;
  data: BuildReachPayload | null;
  error?: string;
  onRetry?: () => void;
  onClose?: () => void;
  onOpenDomain?: () => Promise<string>;
  onOpenBridgeBuilder?: () => void;
  onOpenAnalytics?: () => void;
}) {
  const [period, setPeriod] = useState<Period>('week');

  return (
    <div className={panelClass}>
      <header className={headerClass}>
        <div>
          <h2>Visits</h2>
          {appTitle ? <p className={subtitleClass}>{appTitle}</p> : null}
        </div>
        <div className={headerActionsClass}>
          {onOpenAnalytics ? (
            <button
              type="button"
              className={fullAnalyticsButtonClass}
              onClick={onOpenAnalytics}
            >
              <span>Full Analytics</span>
              <span aria-hidden="true">→</span>
            </button>
          ) : null}
          {onClose ? (
            <button
              type="button"
              className={closeIconClass}
              onClick={onClose}
              aria-label="Close"
            >
              <Icon icon="xmark" />
            </button>
          ) : null}
        </div>
      </header>

      {error ? (
        <div className={cardClass} role="alert">
          <p className={mutedTextClass}>{error}</p>
          {onRetry ? (
            <button type="button" className={primaryButtonClass} onClick={onRetry}>
              Try again
            </button>
          ) : null}
        </div>
      ) : !data ? (
        <div className={cx(cardClass, loadingClass)} aria-busy="true">
          <Icon icon="spinner" pulse /> Counting your visitors…
        </div>
      ) : data.allTime.total === 0 && data.last28Days.total === 0 ? (
        <EmptyState
          data={data}
          onOpenDomain={onOpenDomain}
          onOpenBridgeBuilder={onOpenBridgeBuilder}
        />
      ) : (
        <Filled
          data={data}
          period={period}
          onPeriod={setPeriod}
          onOpenDomain={onOpenDomain}
          onOpenBridgeBuilder={onOpenBridgeBuilder}
        />
      )}
    </div>
  );
}

function EmptyState({
  data,
  onOpenDomain,
  onOpenBridgeBuilder
}: {
  data: BuildReachPayload;
  onOpenDomain?: () => Promise<string>;
  onOpenBridgeBuilder?: () => void;
}) {
  return (
    <>
      <div className={cx(cardClass, emptyClass)}>
        <span className={emptyIconClass} aria-hidden>
          <Icon icon="rocket" />
        </span>
        <h3>
          {data.isPublic
            ? 'Share your link to see your first visitors!'
            : 'Publish your app to see your first visitors!'}
        </h3>
        <p>
          When people open your app, you’ll see how many came, where they came
          from, and who came back to play again.
        </p>
      </div>
      {data.bridgeImpact ? (
        <BridgeImpactCard
          impact={data.bridgeImpact}
          onOpenBridgeBuilder={onOpenBridgeBuilder}
        />
      ) : null}
      <ShareCard data={data} onOpenDomain={onOpenDomain} />
    </>
  );
}

function Filled({
  data,
  period,
  onPeriod,
  onOpenDomain,
  onOpenBridgeBuilder
}: {
  data: BuildReachPayload;
  period: Period;
  onPeriod: (period: Period) => void;
  onOpenDomain?: () => Promise<string>;
  onOpenBridgeBuilder?: () => void;
}) {
  const current = period === 'week' ? data.thisWeek : data.last28Days;
  const returning =
    period === 'week' ? data.returning.last7Days : data.returning.last28Days;
  const change = describeReachWeekChange({
    thisWeek: data.thisWeek.total,
    previousWeek: data.previousWeek.total,
    percent: data.weekChange.percent
  });

  return (
    <>
      <div className={toolbarClass}>
        <div className={segmentedClass} role="group" aria-label="Time range">
          <button
            type="button"
            aria-pressed={period === 'week'}
            onClick={() => onPeriod('week')}
          >
            This week
          </button>
          <button
            type="button"
            aria-pressed={period === 'month'}
            onClick={() => onPeriod('month')}
          >
            Last 4 weeks
          </button>
        </div>
        <span className={allTimeClass}>
          <span>
            <Icon icon="eye" /> All-time visits{' '}
            <b>{formatReachCount(data.allTime.total)}</b>
          </span>
          {data.allTime.onAppAddress > 0 ? (
            <small>
              {formatReachCount(data.allTime.onTwinkle)} on Twinkle ·{' '}
              {formatReachCount(data.allTime.onAppAddress)} on your app’s address
            </small>
          ) : null}
        </span>
      </div>

      <div className={statGridClass}>
        <StatCard
          icon="chart-line"
          accent={BLUE}
          label={period === 'week' ? 'This week' : 'Last 4 weeks'}
          value={current.total}
          note={
            period === 'week' ? (
              <span className={changeClass} data-tone={change.tone}>
                {change.tone === 'up' ? <Icon icon="arrow-up" /> : null}
                {change.tone === 'down' ? <Icon icon="arrow-down" /> : null}
                {change.text}
              </span>
            ) : (
              formatReachRange(current.startDay, current.endDay)
            )
          }
        />
        <StatCard
          icon="users"
          accent={BLUE}
          label="Twinkle people"
          value={current.members}
          note={`${formatReachCount(current.guests)} ${
            current.guests === 1 ? 'guest' : 'guests'
          } too`}
        />
        <StatCard
          icon="globe"
          accent={GREEN}
          label="From outside Twinkle"
          value={current.outside}
          note="Shared links & your app’s address"
        />
        <StatCard
          icon="repeat"
          accent={ORANGE}
          label="Came back"
          value={returning}
          note="About how many visited on 2 or more days"
        />
      </div>

      {data.bridgeImpact ? (
        <BridgeImpactCard
          impact={data.bridgeImpact}
          onOpenBridgeBuilder={onOpenBridgeBuilder}
        />
      ) : null}

      <section className={cardClass} aria-labelledby="reach-chart-title">
        <div className={sectionHeadClass}>
          <h3 id="reach-chart-title">
            {period === 'week' ? 'Visits each day' : 'Visits each week'}
          </h3>
          <Legend />
        </div>
        <VisitsChart
          bars={
            period === 'week'
              ? data.daily.map((entry) => ({
                  key: entry.day,
                  label: formatReachDayShort(entry.day),
                  title: formatReachDate(entry.day),
                  twinkle: entry.twinkle,
                  outside: entry.outside
                }))
              : data.weekly.map((entry, index) => ({
                  key: entry.startDay,
                  label:
                    index === data.weekly.length - 1
                      ? 'This week'
                      : formatReachRange(entry.startDay, entry.endDay),
                  title: formatReachRange(entry.startDay, entry.endDay),
                  twinkle: entry.twinkle,
                  outside: entry.outside
                }))
          }
        />
        <p className={footnoteClass}>Days are counted in UTC.</p>
      </section>

      <section className={cardClass} aria-labelledby="reach-sources-title">
        <div className={sectionHeadClass}>
          <h3 id="reach-sources-title">Where visits came from</h3>
        </div>
        <SourceRows period={current} />
        {data.tracking.sourceSplitSince &&
        data.tracking.sourceSplitSince > current.startDay &&
        data.allTime.onTwinkle > current.insideTwinkle + current.externalWeb ? (
          <p className={footnoteClass}>
            Outside links on Twinkle are counted from{' '}
            {formatReachDate(data.tracking.sourceSplitSince)}. Visits before
            that show as Inside Twinkle.
          </p>
        ) : null}
      </section>

      <ShareCard data={data} onOpenDomain={onOpenDomain} />
    </>
  );
}

function StatCard({
  icon,
  accent,
  label,
  value,
  note
}: {
  icon: string;
  accent: string;
  label: string;
  value: number;
  note: React.ReactNode;
}) {
  return (
    <div className={statCardClass}>
      <span className={statIconClass} style={{ color: accent }} aria-hidden>
        <Icon icon={icon} />
      </span>
      <span className={statLabelClass}>{label}</span>
      <b className={statValueClass}>{formatReachCount(value)}</b>
      <span className={statNoteClass}>{note}</span>
    </div>
  );
}

function Legend() {
  return (
    <ul className={legendClass} aria-label="Colors">
      <li>
        <i style={{ background: BLUE }} /> Inside Twinkle
      </li>
      <li>
        <i style={{ background: GREEN }} /> Outside Twinkle
      </li>
    </ul>
  );
}

interface ChartBar {
  key: string;
  label: string;
  title: string;
  twinkle: number;
  outside: number;
}

function VisitsChart({ bars }: { bars: ChartBar[] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = useMemo(
    () => Math.max(1, ...bars.map((bar) => bar.twinkle + bar.outside)),
    [bars]
  );
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;
    function handlePointerDown(event: PointerEvent) {
      if (!chartRef.current?.contains(event.target as Node)) setActive(null);
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [active]);

  return (
    <div className={chartClass} ref={chartRef}>
      {bars.map((bar, index) => {
        const total = bar.twinkle + bar.outside;
        const isActive = active === bar.key;
        const tooltipEdge =
          index === 0 ? 'start' : index === bars.length - 1 ? 'end' : 'middle';
        return (
          <button
            key={bar.key}
            type="button"
            className={columnClass}
            data-active={isActive ? 'true' : 'false'}
            aria-label={`${bar.title}: ${total} visits, ${bar.twinkle} inside Twinkle, ${bar.outside} from outside Twinkle`}
            onMouseEnter={() => setActive(bar.key)}
            onMouseLeave={() => setActive((value) => (value === bar.key ? null : value))}
            onFocus={() => setActive(bar.key)}
            onBlur={() => setActive((value) => (value === bar.key ? null : value))}
            onClick={() => setActive(bar.key)}
          >
            <span className={barAreaClass}>
              <span
                className={stackClass}
                style={{ height: `${(total / max) * 100}%` }}
              >
                <span className={barTotalClass}>{formatReachCount(total)}</span>
                {bar.outside > 0 ? (
                  <span
                    className={segmentClass}
                    style={{ flexGrow: bar.outside, background: GREEN }}
                  />
                ) : null}
                {bar.twinkle > 0 ? (
                  <span
                    className={segmentClass}
                    style={{ flexGrow: bar.twinkle, background: BLUE }}
                  />
                ) : null}
              </span>
            </span>
            <span className={barLabelClass}>{bar.label}</span>
            {isActive ? (
              <span className={tooltipClass} data-edge={tooltipEdge} role="status">
                <b>{bar.title}</b>
                <span>
                  <i style={{ background: BLUE }} /> Inside Twinkle{' '}
                  <b>{formatReachCount(bar.twinkle)}</b>
                </span>
                <span>
                  <i style={{ background: GREEN }} /> Outside Twinkle{' '}
                  <b>{formatReachCount(bar.outside)}</b>
                </span>
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function SourceRows({ period }: { period: ReachPeriod }) {
  const rows = [
    {
      key: 'twinkle',
      icon: 'home',
      color: BLUE,
      label: 'Inside Twinkle',
      note: 'Opened on Twinkle',
      value: period.insideTwinkle
    },
    {
      key: 'links',
      icon: 'link',
      color: GREEN,
      label: 'Outside web links',
      note:
        period.externalWeb > 0 && period.lumineLink > 0
          ? `${formatReachCount(period.lumineLink)} on your .lumine.app link · ${formatReachCount(period.externalWeb)} from other sites`
          : 'Your .lumine.app link and links shared on other sites',
      value: period.outsideLinks
    },
    {
      key: 'domain',
      icon: 'globe',
      color: GOLD,
      label: 'Custom domain',
      note: 'Your app’s own .app or .com address',
      value: period.customDomain
    }
  ];
  const max = Math.max(1, ...rows.map((row) => row.value));
  return (
    <ul className={sourceListClass}>
      {rows.map((row) => (
        <li key={row.key}>
          <span className={sourceIconClass} style={{ color: row.color }} aria-hidden>
            <Icon icon={row.icon} />
          </span>
          <span className={sourceTextClass}>
            <b>{row.label}</b>
            <small>{row.note}</small>
            <span className={sourceTrackClass} aria-hidden>
              <span
                style={{
                  width: `${row.value > 0 ? Math.max(3, (row.value / max) * 100) : 0}%`,
                  background: row.color
                }}
              />
            </span>
          </span>
          <b className={sourceValueClass}>{formatReachCount(row.value)}</b>
        </li>
      ))}
    </ul>
  );
}

function ShareCard({
  data,
  onOpenDomain
}: {
  data: BuildReachPayload;
  onOpenDomain?: () => Promise<string>;
}) {
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState('');
  const url = reachShareUrl({
    shareUrl: data.share.url,
    appPath: data.share.appPath,
    origin: typeof window !== 'undefined' ? window.location.origin : ''
  });
  const shownHost = data.share.host || url.replace(/^https?:\/\//, '').replace(/\/$/, '');

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  async function handleOpenDomain() {
    if (!onOpenDomain || leaving) return;
    setLeaving(true);
    setLeaveError('');
    const problem = await onOpenDomain();
    // on success the modal (and this card) is gone
    if (problem) {
      setLeaving(false);
      setLeaveError(problem);
    }
  }

  // A private app's page is hidden from everyone else: nothing to share yet.
  if (!data.isPublic) {
    return (
      <section className={cardClass} aria-labelledby="reach-share-title">
        <div className={sectionHeadClass}>
          <h3 id="reach-share-title">Your app’s link</h3>
        </div>
        <p className={footnoteClass} style={{ marginTop: 0 }}>
          Your app is private. Publish it to get a link you can share.
        </p>
      </section>
    );
  }

  async function handleCopy() {
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopyFailed(true);
    }
  }

  return (
    <section className={cardClass} aria-labelledby="reach-share-title">
      <div className={sectionHeadClass}>
        <h3 id="reach-share-title">Your app’s link</h3>
      </div>
      <div className={shareRowClass}>
        <span className={shareHostClass} title={url}>
          <Icon icon="link" />
          <span>{shownHost}</span>
        </span>
        <button
          type="button"
          className={primaryButtonClass}
          onClick={() => void handleCopy()}
          aria-live="polite"
        >
          <Icon icon={copied ? 'check' : 'copy'} />
          <span>{copied ? 'Copied!' : 'Copy link'}</span>
        </button>
      </div>
      {copyFailed ? (
        <p className={footnoteClass}>Couldn’t copy. Press and hold the link to copy it.</p>
      ) : null}
      {data.share.showCustomDomainTip && onOpenDomain ? (
        <button
          type="button"
          className={tipClass}
          onClick={() => void handleOpenDomain()}
          disabled={leaving}
        >
          <Icon icon={leaving ? 'spinner' : 'sparkles'} pulse={leaving} />
          <span>
            People outside Twinkle are finding your app! Give it its own{' '}
            <b>.app</b> or <b>.com</b> address
          </span>
          <Icon icon="chevron-right" />
        </button>
      ) : null}
      {leaveError ? (
        <p className={footnoteClass} role="alert">
          {leaveError}
        </p>
      ) : null}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Styles: Twinkle canvas, white bordered cards, Twinkle blue/green/orange/
// gold, no gradients, no side stripes.
// ---------------------------------------------------------------------------

const panelClass = css`
  background: ${CANVAS};
  padding: 1.8rem;
  min-height: 100%;
  box-sizing: border-box;
  color: ${INK};
  font-family: 'Inter', 'Ubuntu', Helvetica, Arial, sans-serif;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  h2,
  h3 {
    margin: 0;
    color: ${INK};
  }
  @media (max-width: 600px) {
    padding: 1.2rem;
    gap: 1rem;
  }
`;

const headerClass = css`
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  h2 {
    font-size: 2.3rem;
    font-weight: 800;
  }
`;

const subtitleClass = css`
  margin: 0.2rem 0 0;
  color: ${MUTED};
  font-size: 1.4rem;
  font-weight: 600;
`;

const headerActionsClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  flex-shrink: 0;
`;

const fullAnalyticsButtonClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.65rem 1.2rem;
  border-radius: 999px;
  border: 1px solid ${BORDER};
  background: #fff;
  color: ${BLUE};
  font: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, border-color 0.14s ease;
  &:hover {
    background: #eef5ff;
    border-color: #bfd7fb;
  }
  &:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 2px;
  }
`;

const closeIconClass = css`
  flex: none;
  width: 3.4rem;
  height: 3.4rem;
  border-radius: 999px;
  border: 1px solid ${BORDER};
  background: #fff;
  color: ${MUTED};
  font-size: 1.5rem;
  cursor: pointer;
  &:hover {
    color: ${INK};
  }
  &:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 2px;
  }
`;

const cardClass = css`
  background: #fff;
  border: 1px solid ${BORDER};
  border-radius: 12px;
  padding: 1.4rem;
  box-shadow: 0 1px 0 rgba(15, 23, 42, 0.04);
  @media (max-width: 600px) {
    padding: 1.2rem;
  }
`;

const loadingClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  font-size: 1.5rem;
  color: ${MUTED};
`;

const mutedTextClass = css`
  margin: 0 0 1rem;
  color: ${MUTED};
  font-size: 1.5rem;
`;

const toolbarClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
`;

const segmentedClass = css`
  display: inline-flex;
  padding: 0.3rem;
  background: #fff;
  border: 1px solid ${BORDER};
  border-radius: 999px;
  button {
    border: 0;
    background: transparent;
    padding: 0.7rem 1.3rem;
    border-radius: 999px;
    font: inherit;
    font-size: 1.35rem;
    font-weight: 700;
    color: ${MUTED};
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    background: ${BLUE};
    color: #fff;
    box-shadow: 0 2px 0 #2f6fc0;
  }
  button:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 2px;
  }
`;

const allTimeClass = css`
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
  color: ${MUTED};
  font-size: 1.35rem;
  font-weight: 600;
  > span {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }
  b {
    color: ${INK};
    font-size: 1.5rem;
  }
  small {
    font-size: 1.15rem;
    font-weight: 500;
  }
  @media (max-width: 600px) {
    align-items: flex-start;
  }
`;

const statGridClass = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 1rem;
  @media (max-width: 760px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.8rem;
  }
`;

const statCardClass = css`
  background: #fff;
  border: 1px solid ${BORDER};
  border-radius: 12px;
  padding: 1.2rem 1.3rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
`;

const statIconClass = css`
  font-size: 1.6rem;
`;

const statLabelClass = css`
  font-size: 1.3rem;
  font-weight: 700;
  color: ${MUTED};
`;

const statValueClass = css`
  font-size: 2.8rem;
  line-height: 1.1;
  font-weight: 800;
  color: ${INK};
  font-variant-numeric: tabular-nums;
`;

const statNoteClass = css`
  font-size: 1.2rem;
  color: ${MUTED};
  line-height: 1.35;
`;

const changeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-weight: 700;
  &[data-tone='up'],
  &[data-tone='new'] {
    color: #1e7d22;
  }
  &[data-tone='down'] {
    color: #b45309;
  }
`;

const sectionHeadClass = css`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem 1rem;
  margin-bottom: 1.2rem;
  h3 {
    font-size: 1.6rem;
    font-weight: 800;
  }
`;

const legendClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem 1.2rem;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 1.25rem;
  color: ${MUTED};
  font-weight: 600;
  li {
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
  }
  i {
    width: 1.1rem;
    height: 1.1rem;
    border-radius: 3px;
  }
`;

const chartClass = css`
  display: flex;
  align-items: stretch;
  gap: 0.6rem;
  height: 19rem;
  border-bottom: 1px solid ${BORDER};
  position: relative;
  @media (max-width: 600px) {
    height: 16rem;
    gap: 0.35rem;
  }
`;

const columnClass = css`
  position: relative;
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  border: 0;
  background: transparent;
  padding: 0;
  font: inherit;
  cursor: pointer;
  border-radius: 8px;
  &[data-active='true'] {
    background: rgba(65, 140, 235, 0.07);
  }
  &:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 1px;
  }
`;

const barAreaClass = css`
  flex: 1;
  width: 100%;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  align-items: center;
  /* room for the total above the tallest bar */
  padding-top: 2rem;
  min-height: 0;
  box-sizing: border-box;
`;

const barTotalClass = css`
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  padding-bottom: 0.3rem;
  font-size: 1.2rem;
  font-weight: 700;
  color: ${INK};
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
`;

const stackClass = css`
  position: relative;
  width: min(70%, 4.4rem);
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-height: 0;
  > span:nth-of-type(2) {
    border-radius: 4px 4px 0 0;
  }
`;

const segmentClass = css`
  flex-basis: 0;
  min-height: 3px;
`;

const barLabelClass = css`
  padding: 0.5rem 0 0.4rem;
  font-size: 1.2rem;
  font-weight: 600;
  color: ${MUTED};
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
`;

const tooltipClass = css`
  position: absolute;
  bottom: calc(100% - 1.5rem);
  left: 50%;
  transform: translateX(-50%);
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding: 0.8rem 1rem;
  background: #fff;
  border: 1px solid ${BORDER};
  border-radius: 10px;
  box-shadow: 0 6px 18px rgba(15, 23, 42, 0.12);
  font-size: 1.2rem;
  color: ${INK};
  white-space: nowrap;
  text-align: left;
  pointer-events: none;
  &[data-edge='start'] {
    left: 0;
    transform: none;
  }
  &[data-edge='end'] {
    left: auto;
    right: 0;
    transform: none;
  }
  span {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  i {
    width: 0.9rem;
    height: 0.9rem;
    border-radius: 2px;
  }
`;

const sourceListClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 1.1rem;
  li {
    display: flex;
    align-items: center;
    gap: 1rem;
  }
`;

const sourceIconClass = css`
  flex: none;
  width: 3.4rem;
  height: 3.4rem;
  border-radius: 10px;
  background: ${CANVAS};
  border: 1px solid ${BORDER};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.5rem;
`;

const sourceTextClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  b {
    font-size: 1.45rem;
  }
  small {
    font-size: 1.2rem;
    color: ${MUTED};
  }
`;

const sourceTrackClass = css`
  margin-top: 0.3rem;
  height: 0.7rem;
  border-radius: 999px;
  background: #edf1f6;
  overflow: hidden;
  > span {
    display: block;
    height: 100%;
    border-radius: 999px;
  }
`;

const sourceValueClass = css`
  flex: none;
  min-width: 3.5rem;
  text-align: right;
  font-size: 1.8rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
`;

const footnoteClass = css`
  margin: 1rem 0 0;
  font-size: 1.2rem;
  color: ${MUTED};
`;

const shareRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const shareHostClass = css`
  flex: 1 1 18rem;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.9rem 1.1rem;
  background: ${CANVAS};
  border: 1px solid ${BORDER};
  border-radius: 10px;
  font-size: 1.4rem;
  font-weight: 700;
  color: ${INK};
  span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  svg {
    color: ${BLUE};
    flex: none;
  }
`;

const primaryButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.6rem;
  border: 0;
  border-radius: 999px;
  padding: 1rem 1.6rem;
  background: ${BLUE};
  color: #fff;
  font: inherit;
  font-size: 1.4rem;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 3px 0 #2f6fc0;
  transition:
    transform 0.1s ease,
    box-shadow 0.1s ease;
  &:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 0 #2f6fc0;
  }
  &:active {
    transform: translateY(2px);
    box-shadow: 0 1px 0 #2f6fc0;
  }
  &:focus-visible {
    outline: 2px solid ${INK};
    outline-offset: 2px;
  }
`;

const tipClass = css`
  width: 100%;
  margin-top: 1.1rem;
  font: inherit;
  text-align: left;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.9rem 1.1rem;
  border-radius: 10px;
  background: #fff8e1;
  border: 1px solid ${GOLD};
  color: #6b4a00;
  font-size: 1.3rem;
  font-weight: 600;
  text-decoration: none;
  > span {
    flex: 1;
  }
  &:hover:not(:disabled) {
    background: #fff3cc;
  }
  &:disabled {
    cursor: default;
    opacity: 0.8;
  }
  &:focus-visible {
    outline: 2px solid ${ORANGE};
    outline-offset: 2px;
  }
`;

const emptyClass = css`
  text-align: center;
  padding: 2.4rem 1.6rem;
  h3 {
    font-size: 1.9rem;
    font-weight: 800;
    margin: 0.8rem 0 0.6rem;
  }
  p {
    margin: 0 auto;
    max-width: 40rem;
    color: ${MUTED};
    font-size: 1.45rem;
    line-height: 1.5;
  }
`;

function BridgeImpactCard({
  impact,
  onOpenBridgeBuilder
}: {
  impact: { signups: number; qualified: number; inProgress: number };
  onOpenBridgeBuilder?: () => void;
}) {
  return (
    <section className={cardClass} aria-labelledby="reach-bridge-impact-title">
      <div className={bridgeHeadClass}>
        <div>
          <h3 id="reach-bridge-impact-title" className={bridgeTitleClass}>
            <Icon icon="award" style={{ color: BLUE }} /> Bridge Impact
          </h3>
          <p className={bridgeSubClass}>
            New Twinkle learners who joined from this app (counts only — visitor
            identities stay private).
          </p>
        </div>
        {onOpenBridgeBuilder ? (
          <button
            type="button"
            className={bridgeLinkBtnClass}
            onClick={onOpenBridgeBuilder}
          >
            Bridge Builder progress <Icon icon="arrow-right" />
          </button>
        ) : null}
      </div>
      <div className={bridgeMetricsClass}>
        <div className={bridgeMetricTileClass}>
          <span className={bridgeMetricLabelClass}>Sign-ups from this app</span>
          <b className={bridgeMetricValueClass}>
            {formatReachCount(impact.signups)}
          </b>
        </div>
        <div className={bridgeMetricTileClass}>
          <span className={bridgeMetricLabelClass}>Active learners qualified</span>
          <b
            className={bridgeMetricValueClass}
            style={{ color: impact.qualified > 0 ? '#1f7a24' : INK }}
          >
            {formatReachCount(impact.qualified)}
          </b>
        </div>
        <div className={bridgeMetricTileClass}>
          <span className={bridgeMetricLabelClass}>In progress</span>
          <b className={bridgeMetricValueClass}>
            {formatReachCount(impact.inProgress)}
          </b>
        </div>
      </div>
    </section>
  );
}

const emptyIconClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 5.2rem;
  height: 5.2rem;
  border-radius: 999px;
  background: rgba(65, 140, 235, 0.12);
  color: ${BLUE};
  font-size: 2.2rem;
`;

const bridgeHeadClass = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.2rem;
  flex-wrap: wrap;
  margin-bottom: 1.2rem;
`;

const bridgeTitleClass = css`
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 1.6rem;
  font-weight: 800;
  color: ${INK};
`;

const bridgeSubClass = css`
  margin: 0.35rem 0 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: ${MUTED};
`;

const bridgeLinkBtnClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 1.2rem;
  border-radius: 999px;
  border: 1px solid ${BORDER};
  background: ${CANVAS};
  color: ${BLUE};
  font: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  &:hover {
    background: #eaf2fd;
    border-color: #b7d3f8;
  }
  &:focus-visible {
    outline: 2px solid ${BLUE};
    outline-offset: 2px;
  }
`;

const bridgeMetricsClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1rem;
  @media (max-width: 520px) {
    grid-template-columns: 1fr;
  }
`;

const bridgeMetricTileClass = css`
  background: ${CANVAS};
  border: 1px solid ${BORDER};
  border-radius: 10px;
  padding: 1rem 1.2rem;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
`;

const bridgeMetricLabelClass = css`
  font-size: 1.25rem;
  font-weight: 600;
  color: ${MUTED};
`;

const bridgeMetricValueClass = css`
  font-size: 2.2rem;
  font-weight: 800;
  line-height: 1.15;
  color: ${INK};
  font-variant-numeric: tabular-nums;
`;
