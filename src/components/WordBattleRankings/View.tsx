import React from 'react';
import { css, cx } from '@emotion/css';
import {
  WORD_BATTLE_EMPTY_TEXT,
  WORD_BATTLE_LEGEND,
  selectWordBattleRows,
  wordBattleBreakdown,
  wordBattleMedal,
  wordBattleScopeCaption,
  wordBattleScoreLabel,
  type WordBattleRankingRow,
  type WordBattleRankingScope,
  type WordBattleRankingView,
  type WordBattleRankings
} from '~/helpers/wordBattleRankings';

// Presentational Word Battle board shared by Word Master's Rankings panel
// and the Monster Den. The container owns the request; `renderUser` lets it
// plug in Twinkle's ProfilePic + UsernameText (tests use the plain fallback).
export default function WordBattleRankingsView({
  scope,
  view,
  rankings,
  loading = false,
  error = '',
  myId = 0,
  renderUser,
  onScopeChange,
  onViewChange,
  onRetry
}: {
  scope: WordBattleRankingScope;
  view: WordBattleRankingView;
  rankings: WordBattleRankings | null;
  loading?: boolean;
  error?: string;
  myId?: number;
  renderUser?: (row: WordBattleRankingRow) => React.ReactNode;
  onScopeChange: (scope: WordBattleRankingScope) => void;
  onViewChange: (view: WordBattleRankingView) => void;
  onRetry?: () => void;
}) {
  const shown = rankings && rankings.scope === scope ? rankings : null;
  const rows = selectWordBattleRows(shown, view);
  const myRank = shown?.myRank || null;
  const myRowVisible = Boolean(myRank && rows.some((r) => r.id === myRank.id));

  return (
    <div className={rootCls} data-testid="word-battle-rankings">
      <div className={segmentedCls} role="tablist" aria-label="Ranking period">
        <SegmentButton
          active={scope === 'month'}
          onClick={() => onScopeChange('month')}
        >
          This Month
        </SegmentButton>
        <SegmentButton
          active={scope === 'all'}
          onClick={() => onScopeChange('all')}
        >
          All-Time
        </SegmentButton>
      </div>

      <div className={subBarCls}>
        <span className={captionCls}>{wordBattleScopeCaption(shown)}</span>
        <div
          className={cx(segmentedCls, smallSegmentedCls)}
          role="tablist"
          aria-label="Ranking list"
        >
          <SegmentButton
            active={view === 'top30'}
            onClick={() => onViewChange('top30')}
          >
            Top 30
          </SegmentButton>
          <SegmentButton
            active={view === 'aroundMe'}
            onClick={() => onViewChange('aroundMe')}
          >
            Around Me
          </SegmentButton>
        </div>
      </div>

      {myRank && !myRowVisible && (
        <div className={meCardCls} data-testid="word-battle-my-rank">
          <span className="me-label">Your rank</span>
          <span className="me-rank">#{myRank.rank}</span>
          <span className="me-score">{wordBattleScoreLabel(myRank.score)}</span>
        </div>
      )}

      {!shown && error ? (
        <div className={stateCls} role="alert">
          <span>{error}</span>
          {onRetry && (
            <button type="button" className={retryCls} onClick={onRetry}>
              Try again
            </button>
          )}
        </div>
      ) : !shown && loading ? (
        <ol className={listCls} aria-busy="true" aria-label="Loading rankings">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className={ghostRowCls} />
          ))}
        </ol>
      ) : rows.length === 0 ? (
        <div className={stateCls} data-testid="word-battle-empty">
          {WORD_BATTLE_EMPTY_TEXT}
        </div>
      ) : (
        <ol className={listCls} aria-busy={loading || undefined}>
          {rows.map((row) => (
            <RankingRow
              key={row.id}
              row={row}
              isMe={row.id === myId}
              renderUser={renderUser}
            />
          ))}
        </ol>
      )}

      <p className={legendCls} data-testid="word-battle-legend">
        {WORD_BATTLE_LEGEND}
      </p>
    </div>
  );
}

function SegmentButton({
  active,
  onClick,
  children
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={cx(segmentBtnCls, active && segmentBtnActiveCls)}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

function RankingRow({
  row,
  isMe,
  renderUser
}: {
  row: WordBattleRankingRow;
  isMe: boolean;
  renderUser?: (row: WordBattleRankingRow) => React.ReactNode;
}) {
  const medal = wordBattleMedal(row.rank);
  return (
    <li
      className={cx(rowCls, isMe && rowMeCls)}
      data-testid="word-battle-row"
      data-rank={row.rank}
    >
      <span
        className={cx(rankCls, medal && medalCls[medal])}
        aria-label={`Rank ${row.rank}`}
      >
        #{row.rank}
      </span>
      <div className={userCls}>
        <div className="user-name">
          {renderUser ? renderUser(row) : <span>{row.username}</span>}
        </div>
        <span className="user-breakdown">{wordBattleBreakdown(row)}</span>
      </div>
      <span className={scoreCls}>{wordBattleScoreLabel(row.score)}</span>
    </li>
  );
}

const rootCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.8rem;
  min-width: 0;
  font-family: var(--tw-font-ui);
`;

const segmentedCls = css`
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: 0.3rem;
  padding: 0.3rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
`;

const smallSegmentedCls = css`
  flex: 0 0 auto;
  padding: 0.2rem;
  border-radius: 8px;
  button {
    min-height: 2.6rem;
    padding: 0 0.8rem;
    font-size: 1.15rem;
    border-radius: 6px;
  }
`;

const segmentBtnCls = css`
  min-height: 3.2rem;
  padding: 0 0.6rem;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: #475569;
  font-family: inherit;
  font-size: 1.3rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
  &:hover {
    color: #0f172a;
  }
  &:focus-visible {
    outline: 2px solid #418ceb;
    outline-offset: 1px;
  }
`;

const segmentBtnActiveCls = css`
  background: #ffffff;
  border-color: #e2e8f0;
  color: #0f172a;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
`;

const subBarCls = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  min-width: 0;
`;

const captionCls = css`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 1.25rem;
  font-weight: 700;
  color: #64748b;
`;

const meCardCls = css`
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  padding: 0.7rem 1rem;
  border-radius: 10px;
  border: 1px solid #c7d2fe;
  background: #eef2ff;
  color: #3730a3;
  font-size: 1.3rem;
  .me-label {
    font-weight: 600;
  }
  .me-rank {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
  .me-score {
    margin-left: auto;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }
`;

const listCls = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
`;

const rowCls = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  min-width: 0;
  padding: 0.7rem 0.9rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
`;

const rowMeCls = css`
  border-color: #c7d2fe;
  background: #eef2ff;
`;

const rankCls = css`
  flex: 0 0 auto;
  min-width: 3.4rem;
  height: 2.6rem;
  padding: 0 0.4rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-size: 1.2rem;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
`;

const medalCls = {
  gold: css`
    border-color: #fcd34d;
    background: #fffbeb;
    color: #b45309;
  `,
  silver: css`
    border-color: #cbd5e1;
    background: #f1f5f9;
    color: #334155;
  `,
  bronze: css`
    border-color: #fdba74;
    background: #fff7ed;
    color: #9a3412;
  `
};

const userCls = css`
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
  flex: 1 1 auto;
  min-width: 0;
  .user-name {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    font-size: 1.35rem;
    font-weight: 700;
    color: #0f172a;
    > span,
    a {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  }
  .user-breakdown {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.15rem;
    color: #64748b;
    font-variant-numeric: tabular-nums;
  }
`;

const scoreCls = css`
  flex: 0 0 auto;
  font-size: 1.4rem;
  font-weight: 800;
  color: #0f172a;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
`;

const ghostRowCls = css`
  height: 5.2rem;
  border-radius: 10px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
`;

const stateCls = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.8rem;
  padding: 2.4rem 1.4rem;
  border-radius: 10px;
  border: 1px dashed #cbd5e1;
  background: #ffffff;
  color: #475569;
  font-size: 1.35rem;
  line-height: 1.5;
  text-align: center;
`;

const retryCls = css`
  min-height: 3rem;
  padding: 0 1.2rem;
  border-radius: 8px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-family: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  cursor: pointer;
  &:hover {
    background: #f8fafc;
  }
`;

const legendCls = css`
  margin: 0;
  font-size: 1.15rem;
  line-height: 1.4;
  color: #94a3b8;
  text-align: center;
`;
