import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { addCommasToNumber } from '~/helpers/stringHelpers';

export interface PortfolioHolding {
  buildId: number;
  title: string;
  thumbnailUrl?: string | null;
  isPublic: boolean;
  founderUserId: number;
  founderUsername?: string | null;
  shares: number;
  escrowedShares: number;
  availableShares: number;
  ownershipPercent: number;
  roleLabel: 'founder' | 'team' | 'backer';
  roleGroup: 'built' | 'backed';
  roleNote?: string | null;
  distinctPlayers: number;
  dividends30dCoins: number;
  dividendsAllTimeCoins: number;
  firstAcquiredAt: number;
}

export interface PortfolioPayload {
  userId: number;
  holdings: PortfolioHolding[];
  summary: {
    totalApps: number;
    builtApps: number;
    backedApps: number;
    totalSharesOwned: number;
    dividends30dCoins: number;
    dividendsAllTimeCoins: number;
  };
}

function formatRoleLabel(item: PortfolioHolding) {
  const prefix =
    item.roleLabel === 'founder'
      ? 'Founder'
      : item.roleLabel === 'team'
        ? 'Co-Builder'
        : 'Backer';
  return `${prefix} · ${item.ownershipPercent}%`;
}

export default function ProjectsPortfolio({
  profileId,
  isOwnProfile,
  compact
}: {
  profileId: number;
  isOwnProfile: boolean;
  compact?: (label: string) => React.ReactNode;
}) {
  const loadUserProjectPortfolio = useAppContext(
    (v) => v.requestHelpers.loadUserProjectPortfolio
  );
  const [data, setData] = useState<PortfolioPayload | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [filter, setFilter] = useState<'all' | 'built' | 'backed'>('all');

  useEffect(() => {
    if (!profileId) return;
    let cancelled = false;
    setLoaded(false);
    void loadUserProjectPortfolio(profileId)
      .then((res: PortfolioPayload) => {
        if (!cancelled) {
          setData(res);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
          setLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [loadUserProjectPortfolio, profileId]);

  const holdings = useMemo(() => data?.holdings || [], [data?.holdings]);
  const filtered = useMemo(() => {
    if (filter === 'all') return holdings;
    return holdings.filter((item) => item.roleGroup === filter);
  }, [filter, holdings]);

  if (!loaded || holdings.length === 0) {
    return null;
  }

  const summary = data!.summary;

  if (compact) {
    return (
      <>
        {compact(
          `${summary.totalApps} project${summary.totalApps === 1 ? '' : 's'} · +${addCommasToNumber(summary.dividends30dCoins)} Coins (30d)`
        )}
      </>
    );
  }

  return (
    <section
      className={shelfCls}
      aria-label="Projects I Build and Back"
    >
      <header className="shelf-head">
        <div>
          <h2>Projects I Build &amp; Back</h2>
          <p className="shelf-sub">
            Virtual Project Shares &amp; automatic Creator Royalties
          </p>
        </div>
        <div className="filter-tabs" role="group" aria-label="Filter projects">
          {(
            [
              ['all', `All (${summary.totalApps})`],
              ['built', `Built (${summary.builtApps})`],
              ['backed', `Backed (${summary.backedApps})`]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="filter-btn"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      <div className="kpi-row">
        <div className="kpi-tile">
          <span>Projects</span>
          <strong>
            {summary.totalApps} App{summary.totalApps === 1 ? '' : 's'}
          </strong>
        </div>
        <div className="kpi-tile">
          <span>Shares Held</span>
          <strong>{addCommasToNumber(summary.totalSharesOwned)} sh</strong>
        </div>
        <div className="kpi-tile kpi-tile--wide">
          <span>30d Creator Royalties</span>
          <strong className="coins-val">
            +{addCommasToNumber(summary.dividends30dCoins)} Coins
          </strong>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-filter">
          No projects match this filter yet.
        </div>
      ) : (
        <div className="portfolio-grid">
          {filtered.map((item) => (
            <article className="portfolio-card" key={item.buildId}>
              <div className="card-cover">
                {item.thumbnailUrl ? (
                  <img src={item.thumbnailUrl} alt={item.title} />
                ) : (
                  <div className="cover-fallback">
                    <Icon icon="laptop-code" />
                  </div>
                )}
                <span className="players-badge">
                  {addCommasToNumber(item.distinctPlayers)} players
                </span>
              </div>
              <div className="card-body">
                <div className="title-row">
                  <h3>{item.title}</h3>
                  <span
                    className={`role-chip role-chip--${item.roleLabel}`}
                  >
                    {formatRoleLabel(item)}
                  </span>
                </div>
                {item.roleNote && (
                  <p className="role-note">{item.roleNote}</p>
                )}
                <div className="stats-pair">
                  <div className="stat-box">
                    <span>Shares Owned</span>
                    <strong>
                      {addCommasToNumber(item.shares)} ({item.ownershipPercent}
                      %)
                    </strong>
                  </div>
                  <div className="stat-box">
                    <span>30d Royalties</span>
                    <strong className="coins-val">
                      +{addCommasToNumber(item.dividends30dCoins)} Coins
                    </strong>
                  </div>
                </div>
                <div className="card-actions">
                  <Link className="btn btn--play" to={`/app/${item.buildId}`}>
                    <Icon icon="play" />
                    <span>Play</span>
                  </Link>
                  {(isOwnProfile || item.roleLabel !== 'backer') && (
                    <Link
                      className="btn btn--outline"
                      to={`/build/${item.buildId}`}
                    >
                      <Icon icon="code" />
                      <span>Studio</span>
                    </Link>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const shelfCls = css`
  padding: 16px;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  color: #0f172a;
  box-shadow: 0 2px 0 #e2e8f0;
  font-family: var(--tw-font-ui, Inter, sans-serif);
  display: flex;
  flex-direction: column;
  gap: 14px;

  .shelf-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
    h2 {
      margin: 0;
      font-size: 1.7rem;
      font-weight: 750;
      color: #0f172a;
    }
  }
  .shelf-sub {
    margin: 3px 0 0;
    font-size: 1.25rem;
    color: #475569;
  }
  .filter-tabs {
    display: inline-flex;
    padding: 3px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    gap: 3px;
  }
  .filter-btn {
    border: 1px solid transparent;
    border-radius: 8px;
    background: transparent;
    color: #475569;
    font-size: 1.2rem;
    font-weight: 700;
    padding: 5px 10px;
    cursor: pointer;
    &[aria-pressed='true'] {
      background: #ffffff;
      color: #0f172a;
      border-color: #cbd5e1;
      box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
    }
  }

  .kpi-row {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 10px;
  }
  .kpi-tile {
    padding: 10px 12px;
    border-radius: 10px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    span {
      display: block;
      font-size: 1.15rem;
      color: #475569;
    }
    strong {
      display: block;
      margin-top: 2px;
      font-size: 1.55rem;
      font-weight: 800;
      color: #0f172a;
    }
    .coins-val {
      color: #78350f;
    }
  }

  .portfolio-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .portfolio-card {
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    overflow: hidden;
    background: #ffffff;
    display: flex;
    flex-direction: column;
  }
  .card-cover {
    position: relative;
    aspect-ratio: 16 / 9;
    background: #eff6ff;
    border-bottom: 1px solid #e2e8f0;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }
  .cover-fallback {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    color: #2563eb;
    font-size: 2.4rem;
  }
  .players-badge {
    position: absolute;
    left: 8px;
    bottom: 8px;
    background: rgba(15, 23, 42, 0.82);
    color: #ffffff;
    font-size: 1.1rem;
    font-weight: 700;
    padding: 3px 8px;
    border-radius: 7px;
  }
  .card-body {
    padding: 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    flex: 1;
  }
  .title-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    h3 {
      margin: 0;
      font-size: 1.5rem;
      font-weight: 750;
      color: #0f172a;
    }
  }
  .role-chip {
    flex: 0 0 auto;
    padding: 3px 8px;
    border-radius: 8px;
    font-size: 1.1rem;
    font-weight: 700;
    border: 1px solid #e2e8f0;
    white-space: nowrap;
  }
  .role-chip--founder {
    background: #eaf3fe;
    border-color: #bfdbfe;
    color: #1d4ed8;
  }
  .role-chip--team {
    background: #f0fdfa;
    border-color: #99f6e4;
    color: #0f766e;
  }
  .role-chip--backer {
    background: #fffbeb;
    border-color: #fde68a;
    color: #78350f;
  }
  .role-note {
    margin: 0;
    font-size: 1.2rem;
    color: #475569;
    line-height: 1.4;
  }
  .stats-pair {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .stat-box {
    padding: 7px 9px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    span {
      display: block;
      font-size: 1.1rem;
      color: #475569;
    }
    strong {
      display: block;
      margin-top: 2px;
      font-size: 1.3rem;
      font-weight: 750;
      color: #0f172a;
    }
    .coins-val {
      color: #78350f;
    }
  }
  .card-actions {
    margin-top: auto;
    padding-top: 4px;
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }
  .btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 12px;
    border-radius: 9px;
    font-size: 1.25rem;
    font-weight: 700;
    text-decoration: none;
  }
  .btn--play {
    background: #15803d;
    color: #ffffff;
    border: 1px solid #166534;
    box-shadow: 0 2px 0 #14532d;
  }
  .btn--outline {
    background: #ffffff;
    color: #1e293b;
    border: 1px solid #cbd5e1;
  }
  .empty-filter {
    padding: 20px;
    text-align: center;
    color: #475569;
    font-size: 1.3rem;
    background: #f8fafc;
    border-radius: 10px;
    border: 1px dashed #cbd5e1;
  }

  @media (max-width: 640px) {
    .filter-btn {
      min-height: 36px;
      padding: 6px 12px;
    }
    .kpi-row {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
    .kpi-tile--wide {
      grid-column: 1 / -1;
    }
    .portfolio-grid {
      grid-template-columns: minmax(0, 1fr);
    }
  }
`;
