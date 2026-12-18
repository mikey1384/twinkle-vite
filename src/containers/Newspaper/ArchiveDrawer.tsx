import React, { useEffect, useState } from 'react';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { useAppContext } from '~/contexts';
import { formatShortUtcDateKey } from './helpers';

const backdropClass = css`
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  z-index: 900;
  display: flex;
  justify-content: flex-end;
`;

const sheetClass = css`
  width: min(440px, 100vw);
  height: 100%;
  background: #fffdf7;
  border-left: 1px solid #e5dccb;
  display: flex;
  flex-direction: column;
  box-shadow: -12px 0 32px rgba(15, 23, 42, 0.16);
`;

const headerClass = css`
  padding: 16px 20px;
  border-bottom: 1px solid #e5dccb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  background: #ffffff;
`;

const listClass = css`
  flex: 1;
  overflow-y: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

const itemBtnClass = css`
  width: 100%;
  text-align: left;
  padding: 14px 16px;
  border-radius: 10px;
  border: 1px solid #e5dccb;
  background: #ffffff;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  transition: border-color 0.14s ease, background-color 0.14s ease;
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: #d97706;
      background: #fffbeb;
    }
  }
`;

export default function ArchiveDrawer({
  open,
  activeDayIndex,
  onClose,
  onSelectDayIndex
}: {
  open: boolean;
  activeDayIndex: number | null;
  onClose: () => void;
  onSelectDayIndex: (dayIndex: number) => void;
}) {
  const listNewspaperEditions = useAppContext(
    (v) => v.requestHelpers.listNewspaperEditions
  );
  const [editions, setEditions] = useState<any[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    listNewspaperEditions({ limit: 12 })
      .then((res: any) => {
        if (cancelled) return;
        setEditions(Array.isArray(res?.editions) ? res.editions : []);
        setCursor(res?.cursor ?? null);
        setHasMore(Boolean(res?.hasMore));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, listNewspaperEditions]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  async function handleLoadMore() {
    if (loadingMore || !hasMore || cursor == null) return;
    setLoadingMore(true);
    try {
      const res = await listNewspaperEditions({ limit: 12, cursor });
      const incoming = Array.isArray(res?.editions) ? res.editions : [];
      setEditions((prev) => {
        const seen = new Set(prev.map((e) => Number(e.dayIndex)));
        return [...prev, ...incoming.filter((e: any) => !seen.has(Number(e.dayIndex)))];
      });
      setCursor(res?.cursor ?? null);
      setHasMore(Boolean(res?.hasMore));
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div
      className={backdropClass}
      role="dialog"
      aria-modal="true"
      aria-label="Newspaper Archive"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={sheetClass}>
        <div className={headerClass}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon icon="history" style={{ color: '#d97706' }} />
            <strong style={{ fontSize: '16px', color: '#0f172a' }}>
              Past Editions
            </strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              height: '32px',
              padding: '0 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#ffffff',
              color: '#334155',
              fontWeight: 700,
              fontSize: '13px',
              cursor: 'pointer'
            }}
          >
            Close
          </button>
        </div>

        <div className={listClass}>
          {loading ? (
            <div style={{ fontSize: '14px', color: '#64748b', padding: '16px 0' }}>
              Opening archive…
            </div>
          ) : editions.length === 0 ? (
            <div style={{ fontSize: '14px', color: '#64748b', padding: '16px 0' }}>
              No archived editions yet.
            </div>
          ) : (
            <>
              {editions.map((item) => {
                const isSelected = activeDayIndex === Number(item.dayIndex);
                return (
                  <button
                    key={item.dayIndex}
                    type="button"
                    className={itemBtnClass}
                    style={
                      isSelected
                        ? { borderColor: '#2563eb', background: '#eff6ff' }
                        : undefined
                    }
                    onClick={() => {
                      onSelectDayIndex(Number(item.dayIndex));
                      onClose();
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        color: '#b45309'
                      }}
                    >
                      <span>{formatShortUtcDateKey(item.dateKey)}</span>
                      <span style={{ color: '#64748b', fontWeight: 600 }}>
                        {item.sourceEventCount || 0} events
                        {item.commentCount > 0
                          ? ` · ${item.commentCount} responses`
                          : ''}
                        {item.revisionCount > 1
                          ? ` · ${item.revisionCount} runs`
                          : ''}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '15px',
                        fontWeight: 800,
                        color: '#0f172a',
                        lineHeight: 1.3
                      }}
                    >
                      {item.headline}
                    </div>
                    {item.deck ? (
                      <div
                        style={{
                          fontSize: '13px',
                          color: '#475569',
                          lineHeight: 1.4,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {item.deck}
                      </div>
                    ) : null}
                  </button>
                );
              })}
              {hasMore ? (
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  style={{
                    height: '38px',
                    borderRadius: '9px',
                    border: '1px solid #cbd5e1',
                    background: '#ffffff',
                    color: '#1e293b',
                    fontWeight: 700,
                    fontSize: '13.5px',
                    cursor: 'pointer'
                  }}
                >
                  {loadingMore ? 'Loading older editions…' : 'Load older editions'}
                </button>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
