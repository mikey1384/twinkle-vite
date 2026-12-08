import React, { useEffect, useMemo } from 'react';
import { css } from '@emotion/css';
import CurrentMonth from './CurrentMonth';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import MonthItem from './MonthItem';
import moment from 'moment';
import Loading from '~/components/Loading';
import { useAppContext, useHomeContext, useNotiContext } from '~/contexts';
import { months } from '~/constants/defaultValues';
import { mobileMaxWidth } from '~/constants/css';

const leaderboardLabel = 'Leaderboard';

const yearCardClass = css`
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

const yearHeadingClass = css`
  margin: 0;
  font-size: 1.85rem;
  font-weight: 800;
  letter-spacing: -0.015em;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.65rem;
  }
`;

const monthsStackClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  position: relative;
`;

export default function YearItem({
  style,
  year,
  currentYear
}: {
  style?: React.CSSProperties;
  year: number;
  currentYear: number;
}) {
  const { standardTimeStamp } = useNotiContext((v) => v.state.todayStats);
  const loadMonthlyLeaderboards = useAppContext(
    (v) => v.requestHelpers.loadMonthlyLeaderboards
  );
  const onLoadMonthlyLeaderboards = useHomeContext(
    (v) => v.actions.onLoadMonthlyLeaderboards
  );
  const leaderboardsObj = useHomeContext((v) => v.state.leaderboardsObj);
  const onSetLeaderboardsExpanded = useHomeContext(
    (v) => v.actions.onSetLeaderboardsExpanded
  );

  const currentMonth = useMemo(
    () => Number(moment.utc(standardTimeStamp || Date.now()).format('M')),
    [standardTimeStamp]
  );

  useEffect(() => {
    if (!leaderboardsObj?.[year]?.loaded) {
      handleLoadMonthlyLeaderboards();
    }
    async function handleLoadMonthlyLeaderboards() {
      const leaderboards = await loadMonthlyLeaderboards(year);
      onLoadMonthlyLeaderboards({ leaderboards, year });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaderboardsObj?.[year]?.loaded]);

  const { expanded, leaderboards } = useMemo(() => {
    return leaderboardsObj?.[year] || {};
  }, [leaderboardsObj, year]);

  const displayedLeaderBoards = useMemo(() => {
    if (!leaderboards) return [];
    if (year === currentYear) {
      return expanded
        ? leaderboards.filter(
            (leaderboard: { month: any }) => leaderboard.month !== currentMonth
          )
        : [];
    }
    return expanded ? leaderboards : [leaderboards[0]];
  }, [currentMonth, currentYear, expanded, leaderboards, year]);

  const showAllButtonShown = useMemo(() => {
    return (
      leaderboardsObj?.[year]?.loaded &&
      !leaderboardsObj?.[year]?.expanded &&
      leaderboards?.length > 1
    );
  }, [leaderboards?.length, leaderboardsObj, year]);

  return (
    <div className={yearCardClass} style={style}>
      <h3 className={yearHeadingClass}>
        {year} {leaderboardLabel}
      </h3>
      {year === currentYear || leaderboardsObj?.[year]?.loaded ? (
        <div className={monthsStackClass}>
          {year === currentYear ? <CurrentMonth /> : null}
          {displayedLeaderBoards.map((leaderboard: any) => (
            <MonthItem
              key={leaderboard.id}
              monthLabel={months?.[leaderboard.month - 1]}
              yearLabel={String(leaderboard.year)}
              top30={leaderboard.rankings}
            />
          ))}
          {!leaderboardsObj?.[year]?.loaded && (
            <Loading style={{ position: 'absolute', height: '3rem' }} />
          )}
          {showAllButtonShown && (
            <LoadMoreButton
              label="Show All"
              onClick={() =>
                onSetLeaderboardsExpanded({ expanded: true, year })
              }
            />
          )}
        </div>
      ) : (
        <Loading />
      )}
    </div>
  );
}
