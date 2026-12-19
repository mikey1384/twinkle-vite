import React from 'react';
import { Link } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import MarketSparkline from '~/components/Market/MarketSparkline';
import type { AICardQuality } from '~/components/Market/types';
import { mobileMaxWidth } from '~/constants/css';
import { getSatchelIconUri } from '~/components/Satchel/itemArt';
import type {
  MarketTapeItem,
  TradeMarketCategory,
  TradeMarketSummaryPayload
} from '~/components/Satchel/types';
import { trackEvent } from '~/helpers/analytics';
import { reportFeatureHealth } from '~/helpers/featureHealthBeacon';

export type DiscoverMarketReportStatus = 'loading' | 'ready' | 'unavailable';

function addCommasToNumber(value: number): string {
  return Math.round(Number(value) || 0).toLocaleString('en-US');
}

function formatCompactCoins(value: number): string {
  const n = Math.max(0, Math.round(Number(value) || 0));
  if (n >= 1_000_000) {
    const scaled = n / 1_000_000;
    return `${scaled >= 10 ? scaled.toFixed(0) : scaled.toFixed(1)}M`;
  }
  if (n >= 10_000) {
    return `${(n / 1_000).toFixed(1)}k`;
  }
  return addCommasToNumber(n);
}

function formatDeltaBadge(deltaPct: number | null): {
  text: string;
  tone: 'up' | 'down' | 'flat';
} | null {
  if (deltaPct === null || !Number.isFinite(deltaPct)) return null;
  if (deltaPct > 0) return { text: `+${deltaPct.toFixed(1)}%`, tone: 'up' };
  if (deltaPct < 0) return { text: `${deltaPct.toFixed(1)}%`, tone: 'down' };
  return { text: '0.0%', tone: 'flat' };
}

function formatRelativeTime(unixSec: number): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const diff = Math.max(0, nowSec - Math.floor(Number(unixSec) || nowSec));
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

function categoryBadgeLabel(category: TradeMarketCategory): string {
  if (category === 'project_shares') return 'Shares';
  if (category === 'ai_cards') return 'AI Card';
  return 'Material';
}

function formatQualityLabel(quality: string | null): string {
  if (!quality) return 'Mystery';
  return quality.charAt(0).toUpperCase() + quality.slice(1);
}

export default function DiscoverMarketReport({
  summary,
  status,
  hideOpenTradeButton = false
}: {
  summary: TradeMarketSummaryPayload | null;
  status: DiscoverMarketReportStatus;
  hideOpenTradeButton?: boolean;
}) {
  if (status === 'unavailable' && !summary) {
    return null;
  }

  function handleOpenTradeClick() {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'see_all',
      detail: 'trade_market_report',
      attemptKey: `trade_market_report:${Date.now()}`
    });
    trackEvent('discover_select', {
      shelf: 'trade_market_report',
      action: 'see_all',
      tab: 'all',
      content_type: 'trade'
    });
    trackEvent('explore_navigate', {
      tab: 'trade',
      entry_surface: 'market_report'
    });
  }

  function handleCardClick(category: TradeMarketCategory) {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'shelf_open',
      detail: `market_report_${category}`,
      attemptKey: `market_card:${category}:${Date.now()}`
    });
    trackEvent('discover_select', {
      shelf: 'trade_market_report',
      action: 'open',
      tab: category,
      content_type: 'trade'
    });
    trackEvent('explore_navigate', {
      tab: 'trade',
      entry_surface: 'market_report'
    });
  }

  function handleTapeClick(item: MarketTapeItem) {
    reportFeatureHealth({
      feature: 'explore_engagement',
      outcome: 'shelf_open',
      detail: 'market_report_tape',
      attemptKey: `market_tape:${item.category}:${item.targetId ?? item.createdAt}`
    });
    trackEvent('discover_select', {
      shelf: 'trade_market_report',
      action: 'open',
      tab: 'tape',
      content_type: 'trade'
    });
    trackEvent('explore_navigate', {
      tab: 'trade',
      entry_surface: 'market_report'
    });
  }

  if (status === 'loading' && !summary) {
    return (
      <section
        className={reportCardClass}
        data-testid="discover-market-report"
        aria-label="Twinkle Trade Market Report loading"
      >
        <div className={topBarClass}>
          <div className={titleGroupClass}>
            <span className={eyebrowTagClass}>
              <Icon icon="chart-line" />
              <span>Twinkle Trade</span>
            </span>
            <h2 className={headingClass}>Market Report</h2>
          </div>
          {!hideOpenTradeButton ? (
            <Link
              to="/trade"
              className={openTradeBtnClass}
              onClick={handleOpenTradeClick}
            >
              <span>Open Trade</span>
              <Icon icon="arrow-right" />
            </Link>
          ) : null}
        </div>
        <div className={skeletonGridClass} aria-hidden="true">
          <div className={skeletonBoxClass} />
          <div className={skeletonBoxClass} />
          <div className={skeletonBoxClass} />
        </div>
      </section>
    );
  }

  if (!summary) return null;

  const { pulse24h, projectShares, aiCards, materials, recentTape } = summary;
  const tapeIsListingsOnly =
    recentTape.length > 0 && recentTape.every((row) => row.kind === 'listing');
  const featuredQualityBenchmarks = (
    ['rare', 'elite', 'legendary'] as AICardQuality[]
  )
    .map((q) => aiCards.qualityBenchmarks?.[q])
    .filter(
      (b): b is NonNullable<typeof b> =>
        Boolean(b && typeof b.medianPrice === 'number' && b.medianPrice > 0)
    );

  return (
    <section
      className={reportCardClass}
      data-testid="discover-market-report"
      aria-label="Twinkle Trade Market Report"
    >
      {/* Top Bar */}
      <div className={topBarClass}>
        <div className={topLeftClass}>
          <div className={titleGroupClass}>
            <span className={eyebrowTagClass}>
              <Icon icon="chart-line" />
              <span>Twinkle Trade</span>
            </span>
            <h2 className={headingClass}>Market Report</h2>
          </div>

          <div
            className={pulseStripClass}
            data-testid="market-report-pulse"
            aria-label="24-hour market pulse"
          >
            <span className={pulseBadgeClass}>
              <span className="pulse-label">24h Volume</span>
              <strong className="pulse-value">
                <Icon icon="coins" style={{ color: '#d97706', fontSize: '11px' }} />{' '}
                {formatCompactCoins(pulse24h.coinVolume24h)}
              </strong>
            </span>
            <span className={pulseBadgeClass}>
              <span className="pulse-label">Trades</span>
              <strong className="pulse-value">
                {addCommasToNumber(pulse24h.trades24h)}
              </strong>
            </span>
            <span className={pulseBadgeClass}>
              <span className="pulse-label">Active Listings</span>
              <strong className="pulse-value">
                {addCommasToNumber(pulse24h.activeListings)}
              </strong>
            </span>
            {pulse24h.activeBids > 0 ? (
              <span className={pulseBadgeClass}>
                <span className="pulse-label">Bids</span>
                <strong className="pulse-value">
                  {addCommasToNumber(pulse24h.activeBids)}
                </strong>
              </span>
            ) : null}
          </div>
        </div>

        {!hideOpenTradeButton ? (
          <Link
            to="/trade"
            className={openTradeBtnClass}
            data-testid="market-report-open-trade"
            onClick={handleOpenTradeClick}
          >
            <span>Open Trade</span>
            <Icon icon="arrow-right" />
          </Link>
        ) : null}
      </div>

      {/* 3 Market Snapshot Cards */}
      <div className={snapshotGridClass} data-testid="market-report-cards">
        {/* 1. Project Shares */}
        <Link
          to="/trade?category=project_shares"
          className={snapshotCardClass}
          data-testid="market-card-project-shares"
          onClick={() => handleCardClick('project_shares')}
        >
          <div className={cardHeadClass}>
            <div className={cardTitleRowClass}>
              <span className={cardIconWrapClass}>
                <Icon icon="chart-line" />
              </span>
              <span className={cardTitleClass}>Project Shares</span>
            </div>
            <span className={cardMetaPillClass}>
              {projectShares.activeMarkets > 0
                ? `${addCommasToNumber(projectShares.activeMarkets)} ${
                    projectShares.activeMarkets === 1 ? 'market' : 'markets'
                  }`
                : 'Quiet'}
              <Icon icon="chevron-right" style={{ fontSize: '10px' }} />
            </span>
          </div>

          <div className={cardStatStripClass}>
            <span>
              <strong>{addCommasToNumber(projectShares.activeOrders)}</strong>{' '}
              open orders
            </span>
            <span className="stat-dot" aria-hidden="true">
              ·
            </span>
            <span>
              <strong>{formatCompactCoins(projectShares.coinVolume24h)}</strong>{' '}
              24h vol
            </span>
          </div>

          {projectShares.topMovers.length > 0 ? (
            <div className={rowListClass}>
              {projectShares.topMovers.slice(0, 3).map((mover) => {
                const delta = formatDeltaBadge(mover.deltaPct);
                return (
                  <div key={mover.buildId} className={tickerRowClass}>
                    <div className={tickerNameWrapClass}>
                      <span className={tickerNameClass}>{mover.title}</span>
                      <span className={tickerSubClass}>
                        {mover.openListings > 0
                          ? `${mover.sharesForSale} listed`
                          : mover.bestBidCoins
                            ? `Bid ${addCommasToNumber(mover.bestBidCoins)}`
                            : `${mover.trades24h} ${
                                mover.trades24h === 1 ? 'trade' : 'trades'
                              }`}
                      </span>
                    </div>
                    <div className={tickerRightClass}>
                      <MarketSparkline
                        points={mover.sparkline}
                        width={46}
                        height={18}
                        tone={
                          delta?.tone === 'up'
                            ? 'up'
                            : delta?.tone === 'down'
                              ? 'down'
                              : undefined
                        }
                        ariaLabel={`${mover.title} 7-day trend`}
                      />
                      <span className={tickerPriceClass}>
                        {addCommasToNumber(mover.priceCoins)}
                      </span>
                      {delta ? (
                        <span
                          className={cx(
                            deltaPillClass,
                            delta.tone === 'up' && deltaUpClass,
                            delta.tone === 'down' && deltaDownClass
                          )}
                        >
                          {delta.text}
                        </span>
                      ) : (
                        <span className={deltaPillClass}>
                          {mover.priceSource === 'bid'
                            ? 'Bid'
                            : mover.priceSource === 'last_trade'
                              ? 'Last'
                              : 'Ask'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className={quietCardCopyClass}>
              No active Project Share orders yet. Browse live apps and place a
              bid in Trade.
            </p>
          )}
        </Link>

        {/* 2. AI Cards */}
        <Link
          to="/trade?category=ai_cards"
          className={snapshotCardClass}
          data-testid="market-card-ai-cards"
          onClick={() => handleCardClick('ai_cards')}
        >
          <div className={cardHeadClass}>
            <div className={cardTitleRowClass}>
              <span className={cardIconWrapClass}>
                <Icon icon="sparkles" />
              </span>
              <span className={cardTitleClass}>AI Cards</span>
            </div>
            <span className={cardMetaPillClass}>
              {addCommasToNumber(aiCards.activeListings)} listed
              <Icon icon="chevron-right" style={{ fontSize: '10px' }} />
            </span>
          </div>

          <div className={cardStatStripClass}>
            <span>
              Floor:{' '}
              <strong>
                {aiCards.floorPrice != null
                  ? `${addCommasToNumber(aiCards.floorPrice)} Coins`
                  : '—'}
              </strong>
            </span>
            <span className="stat-dot" aria-hidden="true">
              ·
            </span>
            <span>
              <strong>{addCommasToNumber(aiCards.trades24h)}</strong>{' '}
              {aiCards.trades24h === 1 ? 'sale' : 'sales'}
            </span>
          </div>

          {featuredQualityBenchmarks.length > 0 ? (
            <div
              className={benchmarkStripClass}
              data-testid="market-report-ai-benchmarks"
              aria-label="Typical AI Card sold prices by quality"
            >
              {featuredQualityBenchmarks.map((b) => (
                <span key={b.quality} className={benchmarkPillClass}>
                  <span className="bm-label">
                    {formatQualityLabel(b.quality)}
                  </span>
                  <strong className="bm-val">
                    ~{formatCompactCoins(b.medianPrice || 0)}
                  </strong>
                  <MarketSparkline
                    points={b.sparkline}
                    width={30}
                    height={12}
                    ariaLabel={`${formatQualityLabel(b.quality)} 7-day trend`}
                  />
                </span>
              ))}
            </div>
          ) : null}

          {aiCards.biggestSale24h || aiCards.hotListings.length > 0 ? (
            <div className={rowListClass}>
              {aiCards.biggestSale24h ? (
                <div className={cx(tickerRowClass, highlightRowClass)}>
                  <div className={tickerNameWrapClass}>
                    <span className={tickerNameClass}>
                      {aiCards.biggestSale24h.label}
                    </span>
                    <span className={tickerSubClass}>
                      Top 24h sale ·{' '}
                      {formatQualityLabel(aiCards.biggestSale24h.quality)} Lv.
                      {aiCards.biggestSale24h.level}
                    </span>
                  </div>
                  <div className={tickerRightClass}>
                    <span className={tickerPriceClass}>
                      {addCommasToNumber(aiCards.biggestSale24h.priceCoins)}
                    </span>
                    <span className={cx(deltaPillClass, accentBadgeClass)}>
                      Sold
                    </span>
                  </div>
                </div>
              ) : null}

              {aiCards.hotListings
                .slice(0, aiCards.biggestSale24h ? 2 : 3)
                .map((card) => (
                  <div key={card.cardId} className={tickerRowClass}>
                    <div className={tickerNameWrapClass}>
                      <span className={tickerNameClass}>{card.label}</span>
                      <span className={tickerSubClass}>
                        {formatQualityLabel(card.quality)} · Lv.{card.level}
                      </span>
                    </div>
                    <div className={tickerRightClass}>
                      <span className={tickerPriceClass}>
                        {addCommasToNumber(card.priceCoins)}
                      </span>
                      <span className={deltaPillClass}>Ask</span>
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <p className={quietCardCopyClass}>
              No AI Cards listed right now. Browse offers or list a card from
              your collection.
            </p>
          )}
        </Link>

        {/* 3. Materials & Catalysts */}
        <Link
          to="/trade?category=materials"
          className={snapshotCardClass}
          data-testid="market-card-materials"
          onClick={() => handleCardClick('materials')}
        >
          <div className={cardHeadClass}>
            <div className={cardTitleRowClass}>
              <span className={cardIconWrapClass}>
                <Icon icon="briefcase" />
              </span>
              <span className={cardTitleClass}>Materials &amp; Catalysts</span>
            </div>
            <span className={cardMetaPillClass}>
              {addCommasToNumber(materials.activeListings)} listed
              <Icon icon="chevron-right" style={{ fontSize: '10px' }} />
            </span>
          </div>

          <div className={cardStatStripClass}>
            <span>
              Floor:{' '}
              <strong>
                {materials.floorPrice != null
                  ? `${addCommasToNumber(materials.floorPrice)} Coins`
                  : '—'}
              </strong>
            </span>
            <span className="stat-dot" aria-hidden="true">
              ·
            </span>
            <span>
              <strong>{formatCompactCoins(materials.coinVolume24h)}</strong> 24h
              vol
            </span>
          </div>

          {materials.trendingItems.length > 0 ? (
            <div className={rowListClass}>
              {materials.trendingItems.slice(0, 3).map((item) => {
                const delta = formatDeltaBadge(item.deltaPct);
                const price = item.floorPrice ?? item.lastTradePrice;
                return (
                  <div key={item.itemSlug} className={tickerRowClass}>
                    <div className={materialItemLeftClass}>
                      <img
                        src={getSatchelIconUri(item.iconKey)}
                        alt=""
                        className={materialMiniIconClass}
                      />
                      <div className={tickerNameWrapClass}>
                        <span className={tickerNameClass}>{item.name}</span>
                        <span className={tickerSubClass}>
                          {item.totalQty > 0
                            ? `${addCommasToNumber(item.totalQty)} avail`
                            : `${item.trades24h} ${
                                item.trades24h === 1 ? 'trade' : 'trades'
                              }`}
                        </span>
                      </div>
                    </div>
                    <div className={tickerRightClass}>
                      <MarketSparkline
                        points={item.sparkline}
                        width={46}
                        height={18}
                        tone={
                          delta?.tone === 'up'
                            ? 'up'
                            : delta?.tone === 'down'
                              ? 'down'
                              : undefined
                        }
                        ariaLabel={`${item.name} 7-day trend`}
                      />
                      <span className={tickerPriceClass}>
                        {price != null ? addCommasToNumber(price) : '—'}
                      </span>
                      {delta ? (
                        <span
                          className={cx(
                            deltaPillClass,
                            delta.tone === 'up' && deltaUpClass,
                            delta.tone === 'down' && deltaDownClass
                          )}
                        >
                          {delta.text}
                        </span>
                      ) : (
                        <span className={deltaPillClass}>
                          {item.floorPrice != null ? 'Floor' : 'Last'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className={quietCardCopyClass}>
              Materials order book is quiet right now. List crafting drops or
              place a buy order.
            </p>
          )}
        </Link>
      </div>

      {/* Recent Market Tape */}
      <div className={tapeSectionClass} data-testid="market-report-tape">
        <div className={tapeHeaderClass}>
          <span className={tapeHeadingClass}>
            {tapeIsListingsOnly ? 'Active Order Book' : 'Recent Market Tape'}
          </span>
          <span className={tapeSubNoteClass}>
            {tapeIsListingsOnly
              ? 'Live asks across Twinkle Trade'
              : 'Latest completed trades (24h)'}
          </span>
        </div>

        {recentTape.length > 0 ? (
          <div className={tapeListClass}>
            {recentTape.slice(0, 4).map((row, idx) => {
              const delta = formatDeltaBadge(row.deltaPct);
              return (
                <Link
                  key={`${row.category}-${row.targetId ?? idx}-${row.createdAt}`}
                  to={`/trade?category=${row.category}`}
                  className={tapeRowClass}
                  onClick={() => handleTapeClick(row)}
                >
                  <div className={tapeRowLeftClass}>
                    <span className={tapeCatPillClass}>
                      {categoryBadgeLabel(row.category)}
                    </span>
                    <span className={tapeLabelClass}>{row.label}</span>
                    <span className={tapeSublabelClass}>{row.sublabel}</span>
                  </div>
                  <div className={tapeRowRightClass}>
                    <span className={tapePriceClass}>
                      <Icon
                        icon="coins"
                        style={{ color: '#d97706', fontSize: '11px' }}
                      />{' '}
                      {addCommasToNumber(row.priceCoins)}
                    </span>
                    {delta ? (
                      <span
                        className={cx(
                          deltaPillClass,
                          delta.tone === 'up' && deltaUpClass,
                          delta.tone === 'down' && deltaDownClass
                        )}
                      >
                        {delta.text}
                      </span>
                    ) : null}
                    <span className={tapeTimeClass}>
                      {formatRelativeTime(row.createdAt)}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className={quietTapeClass} data-testid="market-report-quiet-tape">
            <span>
              Quiet market right now — no trades or active listings yet.
            </span>
            {!hideOpenTradeButton ? (
              <Link
                to="/trade"
                className={quietTapeLinkClass}
                onClick={handleOpenTradeClick}
              >
                Visit Twinkle Trade →
              </Link>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

const reportCardClass = css`
  width: 100%;
  min-width: 0;
  border-radius: 14px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04);
  padding: 20px 22px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 16px;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 16px;
    gap: 14px;
  }
`;

const topBarClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const topLeftClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 14px;
  min-width: 0;
`;

const titleGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
`;

const eyebrowTagClass = css`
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
  white-space: nowrap;
`;

const headingClass = css`
  margin: 0;
  font-size: 19px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #0f172a;
  line-height: 1.2;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 17px;
  }
`;

const pulseStripClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
`;

const pulseBadgeClass = css`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 7px;
  background: #f8fafc;
  border: 1px solid var(--tw-line, #e2e8f0);
  font-size: 12px;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  .pulse-label {
    color: #64748b;
    font-weight: 600;
  }
  .pulse-value {
    color: #0f172a;
    font-weight: 800;
  }
`;

const openTradeBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 9px;
  background: var(--tw-accent-tint, #eff6ff);
  border: 1px solid var(--tw-accent-border, #bfdbfe);
  color: var(--tw-accent-ink, #1d4ed8);
  font-size: 13.5px;
  font-weight: 700;
  text-decoration: none;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-accent, #418ceb);
      border-color: var(--tw-accent, #418ceb);
      color: var(--tw-accent-fg, #ffffff);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    height: 38px;
  }
`;

const snapshotGridClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
`;

const snapshotCardClass = css`
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 14px 15px;
  border-radius: 11px;
  border: 1px solid var(--tw-line, #e2e8f0);
  background: #f8fafc;
  text-decoration: none;
  color: inherit;
  transition: border-color 0.14s ease, background-color 0.14s ease,
    box-shadow 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-surface, #ffffff);
      border-color: var(--tw-accent-border, #bfdbfe);
      box-shadow: 0 3px 12px rgba(15, 23, 42, 0.05);
    }
  }
`;

const cardHeadClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
`;

const cardTitleRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
`;

const cardIconWrapClass = css`
  width: 24px;
  height: 24px;
  border-radius: 6px;
  background: var(--tw-accent-tint, #eff6ff);
  color: var(--tw-accent-ink, #1d4ed8);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11.5px;
  flex-shrink: 0;
`;

const cardTitleClass = css`
  font-size: 14.5px;
  font-weight: 800;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const cardMetaPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  font-weight: 700;
  color: #475569;
  white-space: nowrap;
  flex-shrink: 0;
`;

const cardStatStripClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  font-size: 12.5px;
  color: #475569;
  font-variant-numeric: tabular-nums;
  padding-bottom: 8px;
  border-bottom: 1px solid #e2e8f0;
  strong {
    color: #0f172a;
    font-weight: 800;
  }
  .stat-dot {
    color: #cbd5e1;
  }
`;

const rowListClass = css`
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
`;

const tickerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
  padding: 6px 8px;
  border-radius: 8px;
  background: var(--tw-surface, #ffffff);
  border: 1px solid #edf2f7;
`;

const highlightRowClass = css`
  background: var(--tw-accent-tint, #eff6ff);
  border-color: var(--tw-accent-border, #bfdbfe);
`;

const materialItemLeftClass = css`
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex: 1;
`;

const materialMiniIconClass = css`
  width: 22px;
  height: 22px;
  image-rendering: pixelated;
  flex-shrink: 0;
`;

const tickerNameWrapClass = css`
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
`;

const tickerNameClass = css`
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const tickerSubClass = css`
  font-size: 11.5px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const tickerRightClass = css`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
`;

const tickerPriceClass = css`
  font-size: 13px;
  font-weight: 800;
  color: #0f172a;
`;

const deltaPillClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2px 6px;
  border-radius: 5px;
  font-size: 11px;
  font-weight: 800;
  background: #f1f5f9;
  color: #475569;
  font-variant-numeric: tabular-nums;
`;

const deltaUpClass = css`
  background: #ecfdf5;
  color: #047857;
`;

const deltaDownClass = css`
  background: #fff1f2;
  color: #be123c;
`;

const accentBadgeClass = css`
  background: var(--tw-surface, #ffffff);
  color: var(--tw-accent-ink, #1d4ed8);
`;

const quietCardCopyClass = css`
  margin: 2px 0 0;
  font-size: 12.5px;
  line-height: 1.45;
  color: #64748b;
`;

const tapeSectionClass = css`
  border-top: 1px solid var(--tw-line, #e2e8f0);
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
`;

const tapeHeaderClass = css`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
`;

const tapeHeadingClass = css`
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #334155;
`;

const tapeSubNoteClass = css`
  font-size: 12px;
  color: #64748b;
`;

const tapeListClass = css`
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
`;

const tapeRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 7px 10px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid transparent;
  text-decoration: none;
  color: inherit;
  min-width: 0;
  transition: background-color 0.12s ease, border-color 0.12s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: var(--tw-accent-tint, #eff6ff);
      border-color: var(--tw-accent-border, #bfdbfe);
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
    gap: 4px 8px;
    padding: 8px 10px;
  }
`;

const tapeRowLeftClass = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 200px;
`;

const tapeCatPillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: 5px;
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  color: #334155;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  flex-shrink: 0;
`;

const tapeLabelClass = css`
  font-size: 13px;
  font-weight: 700;
  color: #0f172a;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const tapeSublabelClass = css`
  font-size: 12px;
  color: #64748b;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  @media (max-width: ${mobileMaxWidth}) {
    display: none;
  }
`;

const tapeRowRightClass = css`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
  font-variant-numeric: tabular-nums;
`;

const tapePriceClass = css`
  font-size: 13px;
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
`;

const tapeTimeClass = css`
  font-size: 11.5px;
  color: #64748b;
  min-width: 48px;
  text-align: right;
  white-space: nowrap;
`;

const quietTapeClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 9px;
  background: #f8fafc;
  font-size: 13px;
  color: #64748b;
`;

const quietTapeLinkClass = css`
  font-weight: 700;
  color: var(--tw-accent-ink, #1d4ed8);
  text-decoration: none;
  white-space: nowrap;
  &:hover {
    text-decoration: underline;
  }
`;

const skeletonGridClass = css`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  @media (max-width: 900px) {
    grid-template-columns: minmax(0, 1fr);
  }
`;

const skeletonBoxClass = css`
  height: 142px;
  border-radius: 11px;
  background: #f1f5f9;
`;

const benchmarkStripClass = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
`;

const benchmarkPillClass = css`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 6px;
  background: var(--tw-surface, #ffffff);
  border: 1px solid var(--tw-line, #e2e8f0);
  font-size: 11.5px;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  .bm-label {
    color: #64748b;
    font-weight: 600;
  }
  .bm-val {
    color: #0f172a;
    font-weight: 800;
  }
`;
