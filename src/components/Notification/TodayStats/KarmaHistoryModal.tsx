import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import moment from 'moment';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import LegacyModalLayout from '~/components/Modal/LegacyModalLayout';
import Button from '~/components/Button';
import Loading from '~/components/Loading';
import { Color, mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useAppContext, useKeyContext, useNotiContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

export interface KarmaHistoryCursor {
  lastCreatedAt: number;
  lastId: number;
}

export interface KarmaHistoryEntry {
  id: number;
  source: string;
  label?: string;
  amount: number;
  refType?: string;
  refId?: number;
  note?: string;
  contextLabel?: string;
  targetTitle?: string | null;
  targetPath?: string | null;
  createdAt: number;
}

export interface KarmaHistoryResponse {
  totalKarmaPoints: number;
  kpGainedToday: number;
  todayStartTs: number;
  todayEndTs: number;
  entries: KarmaHistoryEntry[];
  loadMoreShown: boolean;
  nextCursor?: KarmaHistoryCursor | null;
}

const SOURCE_LABELS: Record<string, string> = {
  recommend_note: 'Praised a post',
  peer_helper: 'Helped a peer',
  creator_ripple: 'Inspired a reply',
  app_share_visit: 'Shared app visit',
  app_share_royalty: 'Creator app royalty',
  app_referral: 'App signup referral',
  sponsor: 'Sponsored a build',
  welcome_scout: 'Welcome bonus',
  scout: 'Spotted a great post',
  creator: 'Post recognized by community',
  admin_adjust: 'Karma adjustment'
};

export function getKarmaHistorySourceLabel(
  source: string,
  refType?: string
): string {
  if (source === 'admin_adjust' && refType === 'big_donor_kp') {
    return 'Community donation bonus';
  }
  return SOURCE_LABELS[source] || 'Karma award';
}

export function groupKarmaHistoryEntries(
  entries: KarmaHistoryEntry[],
  todayStartTs: number
): {
  today: KarmaHistoryEntry[];
  earlier: KarmaHistoryEntry[];
} {
  if (!(todayStartTs > 0)) {
    return { today: [], earlier: entries };
  }
  const today: KarmaHistoryEntry[] = [];
  const earlier: KarmaHistoryEntry[] = [];
  for (const entry of entries) {
    if (Number(entry.createdAt || 0) >= todayStartTs) {
      today.push(entry);
    } else {
      earlier.push(entry);
    }
  }
  return { today, earlier };
}

export function formatSignedKp(amount: number): string {
  const num = Number(amount || 0);
  const absFormatted = addCommasToNumber(Math.abs(num));
  if (num > 0) return `+${absFormatted} KP`;
  if (num < 0) return `-${absFormatted} KP`;
  return '0 KP';
}

const KP_STAR_COLOR = '#f59e0b';

const bodyWrapCls = css`
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  font-family: var(--tw-font-ui);
`;

const summaryCardCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 1rem 1.2rem;
  padding: 1.2rem 1.4rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: var(--tw-surface, #ffffff);
`;

const summaryMetricsCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  min-width: 0;
`;

const summaryTodayCls = css`
  display: inline-flex;
  align-items: baseline;
  gap: 0.4rem;
  font-size: 1.85rem;
  font-weight: 800;
  line-height: 1.2;
  letter-spacing: -0.015em;
  font-variant-numeric: tabular-nums;
  color: var(--tw-ink, #0f172a);
  .kp-star {
    color: ${KP_STAR_COLOR};
    font-size: 1.55rem;
    align-self: center;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.65rem;
  }
`;

const summaryTotalCls = css`
  font-size: 1.3rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--tw-muted, #64748b);
`;

const listViewportCls = css`
  width: 100%;
  max-height: 52vh;
  overflow-y: auto;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: var(--tw-surface, #ffffff);
`;

const groupHeadingCls = css`
  position: sticky;
  top: 0;
  z-index: 1;
  padding: 0.7rem 1.3rem;
  font-size: 1.15rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--tw-muted, #64748b);
  background: var(--tw-surface-2, #f8fafc);
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
`;

const rowItemCls = css`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1.2rem;
  padding: 1.15rem 1.3rem;
  border-bottom: 1px solid var(--tw-line, #e2e8f0);
  &:last-child {
    border-bottom: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1rem 1.1rem;
    gap: 0.85rem;
  }
`;

const rowMainCls = css`
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
`;

const rowTitleLineCls = css`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.5rem;
`;

const rowTitleCls = css`
  font-size: 1.45rem;
  font-weight: 700;
  line-height: 1.3;
  color: var(--tw-ink, #0f172a);
`;

const contextBadgeCls = css`
  display: inline-flex;
  align-items: center;
  padding: 0.12rem 0.55rem;
  border-radius: 9999px;
  font-size: 1.15rem;
  font-weight: 600;
  color: var(--tw-muted, #475569);
  background: var(--tw-surface-2, #f1f5f9);
  border: 1px solid var(--tw-line, #e2e8f0);
`;

const rowTargetLinkCls = css`
  display: block;
  max-width: 100%;
  font-size: 1.35rem;
  font-weight: 600;
  line-height: 1.35;
  color: var(--tw-accent, ${Color.logoBlue()});
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  &:hover,
  &:focus-visible {
    text-decoration: underline;
  }
`;

const rowNoteCls = css`
  margin: 0;
  font-size: 1.3rem;
  line-height: 1.45;
  color: var(--tw-ink-2, #475569);
  word-break: break-word;
`;

const rowTimeCls = css`
  font-size: 1.2rem;
  color: var(--tw-muted, #64748b);
`;

const amountBadgeCls = css`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  padding: 0.28rem 0.75rem;
  border-radius: 9999px;
  font-size: 1.3rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: var(--tw-karma-bg, #fffbeb);
  border: 1px solid var(--tw-karma-border, #fde68a);
  color: var(--tw-karma-ink, #92400e);
  &[data-negative='true'] {
    background: #fef2f2;
    border-color: #fecaca;
    color: #b91c1c;
  }
`;

const stateBoxCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 0.9rem;
  padding: 3rem 1.8rem;
  border: 1px solid var(--tw-line, #e2e8f0);
  border-radius: 12px;
  background: var(--tw-surface, #ffffff);
  p {
    margin: 0;
    font-size: 1.4rem;
    line-height: 1.5;
    color: var(--tw-muted, #64748b);
    max-width: 34rem;
  }
  strong {
    font-size: 1.55rem;
    color: var(--tw-ink, #0f172a);
  }
`;

const showMoreWrapCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
  padding: 1rem 1.2rem;
  border-top: 1px solid var(--tw-line, #e2e8f0);
  background: var(--tw-surface, #ffffff);
`;

const inlineErrorCls = css`
  font-size: 1.25rem;
  color: #b91c1c;
`;

export default function KarmaHistoryModal({
  initialKpGainedToday = 0,
  onHide
}: {
  initialKpGainedToday?: number;
  onHide: () => void;
}) {
  const navigate = useNavigate();
  const userId = useKeyContext((v) => v.myState.userId);
  const myKarmaPoints = useKeyContext((v) => v.myState.karmaPoints);
  const loadKarmaHistory = useAppContext(
    (v) => v.requestHelpers.loadKarmaHistory
  );
  const onSetUserState = useAppContext((v) => v.user?.actions?.onSetUserState);
  const onUpdateTodayStats = useNotiContext(
    (v) => v.actions?.onUpdateTodayStats
  );
  const buttonRole = useRoleColor('button', { fallback: 'logoBlue' });
  const buttonColor = buttonRole.colorKey;

  const [entries, setEntries] = useState<KarmaHistoryEntry[]>([]);
  const [totalKarmaPoints, setTotalKarmaPoints] = useState<number | null>(null);
  const [kpGainedToday, setKpGainedToday] = useState<number | null>(null);
  const [todayStartTs, setTodayStartTs] = useState<number>(0);
  const [loadMoreShown, setLoadMoreShown] = useState(false);
  const [nextCursor, setNextCursor] = useState<KarmaHistoryCursor | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const loadingMoreRef = useRef(false);
  const requestSeqRef = useRef(0);
  const loadKarmaHistoryRef = useRef(loadKarmaHistory);
  loadKarmaHistoryRef.current = loadKarmaHistory;
  const onSetUserStateRef = useRef(onSetUserState);
  onSetUserStateRef.current = onSetUserState;
  const onUpdateTodayStatsRef = useRef(onUpdateTodayStats);
  onUpdateTodayStatsRef.current = onUpdateTodayStats;

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    loadingMoreRef.current = false;
    setLoading(true);
    setLoadingMore(false);
    setErrorMessage(null);
    setLoadMoreError(null);

    async function fetchInitial() {
      try {
        const data: KarmaHistoryResponse = await loadKarmaHistoryRef.current();
        if (seq !== requestSeqRef.current) return;
        const nextEntries = Array.isArray(data?.entries) ? data.entries : [];
        const nextTotal = Math.max(0, Number(data?.totalKarmaPoints || 0));
        const nextToday = Math.max(0, Number(data?.kpGainedToday || 0));
        const nextTodayStart = Number(data?.todayStartTs || 0);
        setEntries(nextEntries);
        setTotalKarmaPoints(nextTotal);
        setKpGainedToday(nextToday);
        setTodayStartTs(nextTodayStart);
        setLoadMoreShown(Boolean(data?.loadMoreShown));
        setNextCursor(data?.nextCursor || null);
        if (userId && typeof onSetUserStateRef.current === 'function') {
          onSetUserStateRef.current({
            userId,
            newState: { karmaPoints: nextTotal }
          });
        }
        if (typeof onUpdateTodayStatsRef.current === 'function') {
          onUpdateTodayStatsRef.current({
            newStats: { kpGainedToday: nextToday }
          });
        }
      } catch (error) {
        if (seq !== requestSeqRef.current) return;
        console.error('Error loading Karma history:', error);
        setErrorMessage('Could not load Karma history. Please try again.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    }

    fetchInitial();
    return () => {
      requestSeqRef.current += 1;
    };
  }, [userId, reloadNonce]);

  const handleLoadMore = useCallback(
    async (event?: React.MouseEvent) => {
      event?.stopPropagation();
      if (loadingMoreRef.current || !loadMoreShown || entries.length === 0) {
        return;
      }
      const lastEntry = entries[entries.length - 1];
      const cursor = nextCursor || {
        lastCreatedAt: lastEntry.createdAt,
        lastId: lastEntry.id
      };
      const seq = requestSeqRef.current;
      loadingMoreRef.current = true;
      setLoadingMore(true);
      setLoadMoreError(null);
      try {
        const data: KarmaHistoryResponse = await loadKarmaHistoryRef.current({
          lastCreatedAt: cursor.lastCreatedAt,
          lastId: cursor.lastId
        });
        if (seq !== requestSeqRef.current) return;
        const moreEntries = Array.isArray(data?.entries) ? data.entries : [];
        setEntries((prev) => {
          const seen = new Set(prev.map((item) => item.id));
          const merged = [...prev];
          for (const item of moreEntries) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              merged.push(item);
            }
          }
          return merged;
        });
        setLoadMoreShown(Boolean(data?.loadMoreShown));
        setNextCursor(data?.nextCursor || null);
      } catch (error) {
        if (seq !== requestSeqRef.current) return;
        console.error('Error loading more Karma history:', error);
        setLoadMoreError('Could not load more awards. Please try again.');
      } finally {
        if (seq === requestSeqRef.current) {
          loadingMoreRef.current = false;
          setLoadingMore(false);
        }
      }
    },
    [entries, loadMoreShown, nextCursor]
  );

  const handleOpenKarmaStore = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      onHide();
      navigate('/settings');
    },
    [navigate, onHide]
  );

  const grouped = useMemo(
    () => groupKarmaHistoryEntries(entries, todayStartTs),
    [entries, todayStartTs]
  );

  const displayedTodayKp =
    kpGainedToday !== null ? kpGainedToday : Math.max(0, initialKpGainedToday);
  const displayedTotalKp =
    totalKarmaPoints !== null
      ? totalKarmaPoints
      : typeof myKarmaPoints === 'number'
        ? myKarmaPoints
        : null;

  function renderRow(entry: KarmaHistoryEntry) {
    const title =
      entry.label || getKarmaHistorySourceLabel(entry.source, entry.refType);
    const timestamp = entry.createdAt
      ? moment.unix(entry.createdAt).format('lll')
      : '';
    const isNegative = Number(entry.amount || 0) < 0;

    return (
      <div key={entry.id} className={rowItemCls}>
        <div className={rowMainCls}>
          <div className={rowTitleLineCls}>
            <span className={rowTitleCls}>{title}</span>
            {entry.contextLabel ? (
              <span className={contextBadgeCls}>{entry.contextLabel}</span>
            ) : null}
          </div>
          {entry.targetTitle && entry.targetPath ? (
            <Link
              to={entry.targetPath}
              className={rowTargetLinkCls}
              onClick={(event) => {
                event.stopPropagation();
                onHide();
              }}
            >
              {entry.targetTitle}
            </Link>
          ) : null}
          {entry.note ? <p className={rowNoteCls}>{entry.note}</p> : null}
          {timestamp ? <span className={rowTimeCls}>{timestamp}</span> : null}
        </div>
        <span
          className={amountBadgeCls}
          data-negative={isNegative ? 'true' : undefined}
        >
          {formatSignedKp(entry.amount)}
        </span>
      </div>
    );
  }

  return (
    <Modal
      modalKey="KarmaHistoryModal"
      aria-label="Karma Award History"
      isOpen
      onClose={onHide}
      hasHeader={false}
      bodyPadding={0}
      size="md"
    >
      <LegacyModalLayout>
        <header>Karma Award History</header>
        <main>
          <div
            className={bodyWrapCls}
            onClick={(event) => event.stopPropagation()}
          >
            <div className={summaryCardCls}>
                <div className={summaryMetricsCls}>
                  <div className={summaryTodayCls}>
                    <span className="kp-star" aria-hidden="true">
                      ★
                    </span>
                    <span>
                      +{addCommasToNumber(displayedTodayKp)} KP today
                    </span>
                  </div>
                  <div className={summaryTotalCls}>
                    {displayedTotalKp !== null
                      ? `${addCommasToNumber(displayedTotalKp)} KP total`
                      : 'Loading total…'}
                  </div>
                </div>
                <Button
                  color={buttonColor}
                  variant="soft"
                  tone="raised"
                  size="sm"
                  uppercase={false}
                  onClick={handleOpenKarmaStore}
                >
                  Open Karma Store →
                </Button>
              </div>

              {loading ? (
                <Loading />
              ) : errorMessage ? (
                <div className={stateBoxCls} role="alert">
                  <strong>Something went wrong</strong>
                  <p>{errorMessage}</p>
                  <Button
                    color={buttonColor}
                    variant="soft"
                    tone="raised"
                    size="sm"
                    uppercase={false}
                    onClick={(event) => {
                      event.stopPropagation();
                      setReloadNonce((n) => n + 1);
                    }}
                  >
                    Try again
                  </Button>
                </div>
              ) : entries.length === 0 ? (
                <div className={stateBoxCls}>
                  <strong>No Karma awards yet</strong>
                  <p>
                    Karma grows when you praise posts with thoughtful notes,
                    help peers, or share Lumine apps.
                  </p>
                  <Button
                    color={buttonColor}
                    variant="soft"
                    tone="raised"
                    size="sm"
                    uppercase={false}
                    onClick={handleOpenKarmaStore}
                  >
                    Open Karma Store →
                  </Button>
                </div>
              ) : (
                <div className={listViewportCls}>
                  {grouped.today.length > 0 ? (
                    <section aria-label="Today">
                      <div className={groupHeadingCls}>Today</div>
                      <div>{grouped.today.map(renderRow)}</div>
                    </section>
                  ) : null}
                  {grouped.earlier.length > 0 ? (
                    <section aria-label="Earlier">
                      <div className={groupHeadingCls}>Earlier</div>
                      <div>{grouped.earlier.map(renderRow)}</div>
                    </section>
                  ) : null}
                  {loadMoreShown ? (
                    <div className={showMoreWrapCls}>
                      {loadMoreError ? (
                        <div className={inlineErrorCls} role="alert">
                          {loadMoreError}
                        </div>
                      ) : null}
                      <Button
                        color={buttonColor}
                        variant="soft"
                        tone="raised"
                        size="sm"
                        uppercase={false}
                        loading={loadingMore}
                        disabled={loadingMore}
                        onClick={handleLoadMore}
                      >
                        Show more
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </main>
          <footer>
            <Button
              variant="ghost"
              onClick={(event) => {
                event.stopPropagation();
                onHide();
              }}
            >
              Close
            </Button>
          </footer>
      </LegacyModalLayout>
    </Modal>
  );
}
