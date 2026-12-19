import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import type { TradeProjectShare } from '../../Trade/types';

interface PickerShareRow {
  buildId: number;
  title: string;
  thumbnailUrl?: string | null;
  founderUserId: number;
  founderUsername?: string | null;
  isFounder: boolean;
  founderFloorShares: number;
  shares: number;
  escrowedShares: number;
  availableShares: number;
  roleLabel: string;
}

export default function SelectProjectSharesModal({
  type,
  partnerId,
  partnerName,
  selected,
  excludedBuildIds = [],
  isShowMode = false,
  onHide,
  onDone
}: {
  type: 'offer' | 'want';
  partnerId: number;
  partnerName: string;
  selected: TradeProjectShare[];
  excludedBuildIds?: number[];
  isShowMode?: boolean;
  onHide: () => void;
  onDone: (next: TradeProjectShare[]) => void;
}) {
  const loadTradeProjectShares = useAppContext(
    (v) => v.requestHelpers.loadTradeProjectShares
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [rows, setRows] = useState<PickerShareRow[]>([]);
  const [counts, setCounts] = useState<Record<number, number>>(() =>
    Object.fromEntries(selected.map((s) => [s.buildId, s.shares]))
  );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    void loadTradeProjectShares({ partnerId, type })
      .then((res: any) => {
        if (!cancelled) {
          setRows(Array.isArray(res?.results) ? res.results : []);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(
            err?.response?.data?.error ||
              'Could not load Project Shares right now.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadTradeProjectShares, partnerId, type]);

  const excludedSet = new Set(excludedBuildIds.map(Number));

  function maxSelectableShares(row: PickerShareRow) {
    return isShowMode ? row.shares : row.availableShares;
  }

  function updateCount(row: PickerShareRow, rawValue: number) {
    const maxAllowed = maxSelectableShares(row);
    const clamped = Math.max(0, Math.min(maxAllowed, Math.floor(rawValue || 0)));
    setCounts((prev) => {
      const next = { ...prev };
      if (clamped <= 0) delete next[row.buildId];
      else next[row.buildId] = clamped;
      return next;
    });
  }

  function handleConfirm() {
    const nextList: TradeProjectShare[] = [];
    for (const row of rows) {
      const amt = Number(counts[row.buildId] || 0);
      const maxAllowed = maxSelectableShares(row);
      if (amt > 0 && !excludedSet.has(row.buildId)) {
        const finalShares = Math.min(amt, maxAllowed);
        if (finalShares <= 0) continue;
        nextList.push({
          buildId: row.buildId,
          shares: finalShares,
          title: row.title,
          thumbnailUrl: row.thumbnailUrl ?? null,
          isPublic: true,
          founderUserId: row.founderUserId,
          founderUsername: row.founderUsername ?? null,
          ownershipPct: Number(((finalShares / 1000) * 100).toFixed(1))
        });
      }
    }
    onDone(nextList);
  }

  const chosenCount = Object.values(counts).filter((n) => n > 0).length;

  return (
    <Modal
      modalKey="SelectProjectSharesModal"
      isOpen
      size="md"
      modalLevel={2}
      title={
        type === 'offer'
          ? 'Choose your Project Shares'
          : `Choose ${partnerName}'s Project Shares`
      }
      onClose={onHide}
      footer={
        <div className={footerCls}>
          <Button variant="ghost" onClick={onHide}>
            Cancel
          </Button>
          <Button
            variant="solid"
            tone="raised"
            color="logoBlue"
            uppercase={false}
            onClick={handleConfirm}
          >
            {chosenCount > 0
              ? `Use ${chosenCount} Project${chosenCount === 1 ? '' : 's'}`
              : 'Done'}
          </Button>
        </div>
      }
    >
      <div className={bodyCls}>
        <p className="intro-note">
          {isShowMode
            ? 'Showcase any Project Shares you own — nothing moves or leaves escrow in Show items mode.'
            : 'Every published project has 1,000 total shares. Founders always keep a locked Founder Seat (510+ shares).'}
        </p>

        {loading ? (
          <Loading text="Loading Project Shares..." />
        ) : error ? (
          <div className="error-box" role="alert">
            {error}
          </div>
        ) : rows.length === 0 ? (
          <div className="empty-box">
            <Icon icon="chart-pie" size="2x" />
            <strong>
              {type === 'offer'
                ? 'You have no Project Shares yet'
                : `${partnerName} has no tradable Project Shares yet`}
            </strong>
            <p>
              {type === 'offer'
                ? 'Publish an app in Build Studio or get shares from other creators to trade or gift them in Chat.'
                : `${partnerName} does not have any Project Shares open for trading right now.`}
            </p>
          </div>
        ) : (
          <div className="share-list">
            {rows.map((row) => {
              const isExcluded = excludedSet.has(row.buildId);
              const val = Number(counts[row.buildId] || 0);
              const maxAllowed = maxSelectableShares(row);
              const disabled = isExcluded || maxAllowed <= 0;
              return (
                <div className="share-item" key={row.buildId}>
                  <div className="share-thumb">
                    {row.thumbnailUrl ? (
                      <img src={row.thumbnailUrl} alt="" />
                    ) : (
                      <Icon icon="chart-pie" />
                    )}
                  </div>
                  <div className="share-meta">
                    <strong>{row.title}</strong>
                    <div className="share-sub">
                      Owns {row.shares} sh ({(row.shares / 10).toFixed(1)}%) ·{' '}
                      <strong>
                        {isShowMode
                          ? `${row.shares} showable`
                          : `${row.availableShares} available`}
                      </strong>
                      {row.isFounder
                        ? ` · Founder Seat (${row.founderFloorShares}+) locked`
                        : row.escrowedShares > 0
                          ? ` · ${row.escrowedShares} in escrow`
                          : ''}
                    </div>
                    {isExcluded && (
                      <div className="excluded-note">
                        Already selected on the other side of this trade.
                      </div>
                    )}
                  </div>
                  <div className="share-qty-controls">
                    <input
                      type="number"
                      min={0}
                      max={maxAllowed}
                      disabled={disabled}
                      aria-label={`Shares of ${row.title}`}
                      value={val || ''}
                      placeholder="0"
                      onChange={(e) => updateCount(row, Number(e.target.value))}
                    />
                    <div className="presets">
                      {[10, 25].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          disabled={disabled || maxAllowed < preset}
                          onClick={() => updateCount(row, preset)}
                        >
                          {preset}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

const bodyCls = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  .intro-note {
    margin: 0;
    padding: 0.9rem 1.1rem;
    border-radius: 10px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    color: #475569;
    font-size: 1.25rem;
    line-height: 1.45;
  }
  .error-box {
    padding: 1rem 1.2rem;
    border-radius: 10px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #b91c1c;
    font-size: 1.3rem;
  }
  .empty-box {
    padding: 2.4rem 1.4rem;
    border: 1px dashed #cbd5e1;
    border-radius: 12px;
    background: #f8fafc;
    text-align: center;
    color: #475569;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6rem;
    strong {
      color: #0f172a;
      font-size: 1.45rem;
    }
    p {
      margin: 0;
      font-size: 1.25rem;
    }
  }
  .share-list {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }
  .share-item {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem;
    border: 1px solid #e2e8f0;
    border-radius: 12px;
    background: #ffffff;
  }
  .share-thumb {
    width: 48px;
    height: 48px;
    border-radius: 10px;
    overflow: hidden;
    flex: 0 0 auto;
    border: 1px solid #bfdbfe;
    background: #eaf3fe;
    color: #1d4ed8;
    display: grid;
    place-items: center;
    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
  }
  .share-meta {
    flex: 1;
    min-width: 0;
    strong {
      font-size: 1.4rem;
      color: #0f172a;
    }
  }
  .share-sub {
    margin-top: 0.25rem;
    font-size: 1.2rem;
    color: #475569;
  }
  .excluded-note {
    margin-top: 0.2rem;
    font-size: 1.15rem;
    color: #b45309;
    font-weight: 600;
  }
  .share-qty-controls {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.45rem;
    input {
      width: 78px;
      height: 36px;
      padding: 0 0.8rem;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      font-size: 1.35rem;
      font-weight: 700;
      text-align: right;
      color: #0f172a;
    }
    .presets {
      display: flex;
      gap: 0.4rem;
      button {
        border: 1px solid #bfdbfe;
        background: #eaf3fe;
        color: #1d4ed8;
        border-radius: 6px;
        padding: 0.2rem 0.6rem;
        font-size: 1.15rem;
        font-weight: 700;
        cursor: pointer;
        &:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }
      }
    }
  }
`;

const footerCls = css`
  display: flex;
  justify-content: flex-end;
  gap: 0.8rem;
  width: 100%;
`;
