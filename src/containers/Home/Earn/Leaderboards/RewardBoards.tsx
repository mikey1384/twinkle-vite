import React, { useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import { css } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import FilterBar from '~/components/FilterBar';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Link from '~/components/Link';
import TopRanker from './YearItem/TopRanker';
import { useHomeContext, useKeyContext } from '~/contexts';
import { readEarnRewardBoardPeriod } from '~/contexts/Home/earnCache';
import { Color, mobileMaxWidth } from '~/constants/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { useEarnHub, type EarnHubPeriod } from '../Bounties/useEarnHub';
import { useEarnStandings } from './useEarnStandings';

const PERIODS: Array<[EarnHubPeriod, string]> = [
  ['day', 'Today'],
  ['week', 'This week'],
  ['all', 'All time']
];

// Two boards fed by the reward ledger: who earned the most from apps, and
// whose apps paid the most. Both come from the server; nothing is computed
// from anything an app or a client submits.
export default function RewardBoards({ kind }: { kind: 'apps' | 'creators' }) {
  const userId = useKeyContext((v) => v.myState.userId);
  // Kept in HomeContext (viewer-scoped, reset on logout / account switch) so
  // coming back to /earn restores the same period as well as the same tab.
  // Logged-out visitors keep a plain local period.
  const storedPeriod: EarnHubPeriod = useHomeContext((v) =>
    readEarnRewardBoardPeriod(v.state, userId)
  );
  const onSetEarnRewardBoardPeriod = useHomeContext(
    (v) => v.actions.onSetEarnRewardBoardPeriod
  );
  const [guestPeriod, setGuestPeriod] = useState<EarnHubPeriod>('week');
  const period = userId ? storedPeriod : guestPeriod;
  const { hub, loading } = useEarnHub(period);
  const title =
    kind === 'apps' ? 'Earned from apps' : 'Whose apps paid the most';
  const standings = useEarnStandings(hub?.standings, loading, kind === 'apps');
  const rows =
    kind === 'apps' ? standings.entries : hub?.creators.entries || [];
  const me = kind === 'apps' ? hub?.standings.me : null;
  const meVisible = !me || rows.some((row) => row.userId === me.userId);
  return (
    <ErrorBoundary componentPath="Home/Earn/Leaderboards/RewardBoards">
      <div className={cardShellClass}>
        <div className={headClass}>
          <h3 className={titleClass}>{title}</h3>
          <div className={periodFilterWrapClass}>
            <FilterBar
              bordered
              style={{
                marginBottom: 0,
                height: '3.8rem',
                minHeight: '3.8rem',
                fontSize: '1.3rem'
              }}
            >
              {PERIODS.map(([key, label]) => (
                <nav
                  key={key}
                  className={period === key ? 'active' : ''}
                  onClick={() => handleSetPeriod(key)}
                >
                  {label}
                </nav>
              ))}
            </FilterBar>
          </div>
        </div>
        {loading && !hub ? (
          <Loading style={{ height: '8rem' }} />
        ) : !hub ? (
          <div className={emptyClass}>
            Standings could not be loaded right now. Try again in a moment.
          </div>
        ) : rows.length === 0 ? (
          <div className={emptyClass}>
            {kind === 'apps'
              ? period === 'day'
                ? 'Nobody has earned from an app yet today. Be the first.'
                : 'Nothing earned from apps yet. Open a bounty above to start the board.'
              : 'No apps have paid out yet. Build one and your name goes here.'}
          </div>
        ) : (
          <>
            {kind === 'apps' && (
              <div className={top3Class}>
                {(rows as any[]).slice(0, 3).map((row) => (
                  <TopRanker
                    key={row.userId}
                    userId={row.userId}
                    username={row.username || 'member'}
                    profilePicUrl={row.profilePicUrl || ''}
                    rank={row.rank}
                    style={{ flex: '1 1 0', minWidth: 0, maxWidth: '32%' }}
                  />
                ))}
              </div>
            )}
            <ol className={listClass}>
              {(rows as any[]).map((row) => (
                <Row
                  key={row.userId}
                  row={row}
                  kind={kind}
                  you={row.userId === userId}
                />
              ))}
              {me && !meVisible && (
                <>
                  <li className={gapClass}>…</li>
                  <Row
                    row={{ ...me, username: me.username || 'You' }}
                    kind="apps"
                    you
                  />
                </>
              )}
            </ol>
            {kind === 'apps' && standings.nextCursor && (
              <div style={{ marginTop: '0.8rem' }}>
                {standings.error && (
                  <p
                    role="status"
                    style={{ textAlign: 'center', marginBottom: '0.8rem' }}
                  >
                    Could not load more standings. Please try again.
                  </p>
                )}
                <LoadMoreButton
                  onClick={standings.loadMore}
                  loading={standings.loadingMore}
                  disabled={loading || standings.loadingMore}
                  label={standings.error ? 'Try again' : 'Load more'}
                />
              </div>
            )}
          </>
        )}
      </div>
    </ErrorBoundary>
  );

  function handleSetPeriod(next: EarnHubPeriod) {
    if (!userId) return setGuestPeriod(next);
    onSetEarnRewardBoardPeriod({ viewerId: userId, period: next });
  }
}

function Row({
  row,
  kind,
  you
}: {
  row: any;
  kind: 'apps' | 'creators';
  you: boolean;
}) {
  const detail =
    kind === 'apps'
      ? `${row.claims} ${row.claims === 1 ? 'reward' : 'rewards'} from ${row.apps} ${row.apps === 1 ? 'app' : 'apps'}`
      : `${(row.apps || []).join(', ') || 'no app yet'} · ${row.players} ${row.players === 1 ? 'player' : 'players'} paid`;
  return (
    <li className={`${rowClass} ${you ? 'you' : ''}`}>
      <span className={rankClass}>#{row.rank}</span>
      <span className={whoClass}>
        {row.username ? (
          <UsernameText user={{ id: row.userId, username: row.username }}>
            <Link to={`/users/${row.username}`} style={{ fontWeight: 700 }}>
              {row.username}
            </Link>
          </UsernameText>
        ) : (
          <b>member</b>
        )}
        <small>{you ? `you · ${detail}` : detail}</small>
      </span>
      <span className={rewardMetaClass}>
        <span className={xpValueClass}>
          <span style={{ color: Color.logoGreen() }}>
            {addCommasToNumber(row.xp)}
          </span>{' '}
          <span style={{ color: Color.gold() }}>XP</span>
        </span>
        {row.coins ? (
          <span className={coinValueClass}>
            <Icon icon="coins" /> {addCommasToNumber(row.coins)}
          </span>
        ) : null}
      </span>
    </li>
  );
}

const cardShellClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
  padding: 1.8rem 2rem;
  border-radius: 14px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-family: var(--tw-font-ui);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.3rem 1.2rem;
    border-radius: 12px;
  }
`;

const headClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
`;

const titleClass = css`
  margin: 0;
  font-size: 1.8rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.6rem;
  }
`;

const periodFilterWrapClass = css`
  width: auto;
  min-width: 24rem;
  max-width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    width: 100%;
    min-width: 0;
  }
`;

const emptyClass = css`
  text-align: center;
  font-weight: 600;
  padding: 2rem 1rem;
  font-size: 1.45rem;
  color: #64748b;
`;

const top3Class = css`
  display: flex;
  justify-content: center;
  gap: 1rem;
  margin: 0.25rem 0 0.5rem;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.65rem;
  }
`;

const listClass = css`
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.65rem;
`;

const rowClass = css`
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 1.1rem;
  padding: 0.95rem 1.2rem;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  font-size: 1.4rem;
  background: #f8fafc;
  &.you {
    border-color: ${Color.logoBlue(0.6)};
    background: ${Color.logoBlue(0.06)};
  }
  @media (max-width: ${mobileMaxWidth}) {
    display: grid;
    grid-template-columns: 3.2rem minmax(0, 1fr);
    gap: 0.55rem 0.8rem;
    padding: 0.85rem 1rem;
  }
`;

const rankClass = css`
  min-width: 3.2rem;
  font-weight: 800;
  color: #64748b;
  font-variant-numeric: tabular-nums;
  @media (max-width: ${mobileMaxWidth}) {
    grid-row: 1 / 3;
  }
`;

const whoClass = css`
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  > small {
    font-size: 1.2rem;
    color: #64748b;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const rewardMetaClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  flex-wrap: wrap;
  justify-content: flex-end;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  @media (max-width: ${mobileMaxWidth}) {
    grid-column: 2;
    justify-self: start;
    white-space: normal;
  }
`;

const xpValueClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.3rem 0.75rem;
  border-radius: 8px;
  border: 1px solid #e2e8f0;
  background: #ffffff;
  font-size: 1.3rem;
  font-weight: 800;
`;

const coinValueClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.3rem 0.75rem;
  border-radius: 8px;
  border: 1px solid #fde68a;
  background: #fffbeb;
  color: ${Color.brownOrange()};
  font-size: 1.3rem;
  font-weight: 800;
`;

const gapClass = css`
  text-align: center;
  color: #94a3b8;
`;
