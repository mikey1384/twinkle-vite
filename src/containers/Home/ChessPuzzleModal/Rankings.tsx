import React, { useEffect, useMemo, useState } from 'react';
import FilterBar from '~/components/FilterBar';import Loading from '~/components/Loading';
import Leaderboard from './Leaderboard';
import { useAppContext, useKeyContext } from '~/contexts';
import { css } from '@emotion/css';

const myRankingLabel = 'My Ranking';
const top30Label = 'Top 30';

export default function Rankings({ isActive = true }: { isActive?: boolean }) {
  const loadChessRankings = useAppContext(
    (v) => v.requestHelpers.loadChessRankings
  );
  const myId = useKeyContext((v) => v.myState.userId);
  const [rankingsTab, setRankingsTab] = useState<'all' | 'top30'>('all');
  const [loading, setLoading] = useState(true);
  const [allRanks, setAllRanks] = useState<any[]>([]);
  const [top30s, setTop30s] = useState<any[]>([]);
  const [myRank, setMyRank] = useState<number | null>(null);
  const wrapperClass = useMemo(
    () =>
      css`
        width: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        overflow: hidden;
      `,
    []
  );
  const listHostClass = useMemo(
    () =>
      css`
        flex: 1;
        min-height: 0;
        width: 100%;
        display: flex;
        justify-content: center;
        overflow: hidden;
        padding-top: ${myRank ? '1.5rem' : '0.5rem'};
      `,
    [myRank]
  );

  const users = useMemo(
    () => (rankingsTab === 'all' ? allRanks : top30s),
    [allRanks, rankingsTab, top30s]
  );

  useEffect(() => {
    if (!isActive) return;
    setLoading(true);
    (async () => {
      try {
        const { all, top30s, myRank } = await loadChessRankings();
        setAllRanks(all || []);
        setTop30s(top30s || []);
        setMyRank(myRank ?? null);
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  if (loading) return <Loading style={{ height: 'CALC(100vh - 30rem)' }} />;

  return (
    <div
      className={wrapperClass}
      style={{
        height: 'CALC(100vh - 32rem)'
      }}
    >
      {!!myRank && (
        <FilterBar
          bordered
          style={{
            width: 'calc(100% - 3rem)',
            maxWidth: '28rem',
            height: '3.8rem',
            fontSize: '1.4rem',
            marginTop: '1.2rem',
            marginBottom: '0.4rem'
          }}
        >
          <nav
            className={rankingsTab === 'all' ? 'active' : ''}
            onClick={() => setRankingsTab('all')}
          >
            {myRankingLabel}
          </nav>
          <nav
            className={rankingsTab === 'top30' ? 'active' : ''}
            onClick={() => setRankingsTab('top30')}
          >
            {top30Label}
          </nav>
        </FilterBar>
      )}

      <div className={listHostClass}>
        <Leaderboard users={users} myId={myId} />
      </div>
    </div>
  );
}
