import React, { useMemo, useState } from 'react';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Button from '~/components/Button';
import TopRanker from './TopRanker';
import Top30Modal from './Top30Modal';

const containerClass = css`
  display: flex;
  flex-direction: column;
  gap: 1.2rem;
  padding: 1.4rem 1.5rem;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 1.15rem 1rem;
    gap: 1rem;
  }
`;

const headerRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const monthTitleClass = css`
  margin: 0;
  font-size: 1.65rem;
  font-weight: 700;
  color: #0f172a;
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.5rem;
  }
`;

const podiumRowClass = css`
  display: flex;
  justify-content: center;
  gap: 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    gap: 0.65rem;
  }
`;

const emptyClass = css`
  padding: 1.2rem 0.6rem;
  text-align: center;
  font-size: 1.4rem;
  font-weight: 600;
  color: #64748b;
`;

export default function MonthItem({
  monthLabel,
  yearLabel,
  style,
  top30
}: {
  monthLabel: string;
  yearLabel: string;
  style?: React.CSSProperties;
  top30: any[];
}) {
  const [top30ModalShown, setTop30ModalShown] = useState(false);
  const top3 = useMemo(() => {
    return top30?.slice(0, 3);
  }, [top30]);

  return (
    <div className={containerClass} style={style}>
      <div className={headerRowClass}>
        <h4 className={monthTitleClass}>{monthLabel}</h4>
        {top3?.length === 3 && (
          <Button
            variant="outline"
            color="neutral"
            shape="rounded"
            size="sm"
            onClick={() => setTop30ModalShown(true)}
          >
            Show Top 30
          </Button>
        )}
      </div>
      <div className={podiumRowClass}>
        {top3?.length > 0 ? (
          top3.map((user) => (
            <TopRanker
              key={user.id}
              style={{ flex: '1 1 0', minWidth: 0, maxWidth: '32%' }}
              username={user.username}
              profilePicUrl={user.profilePicUrl}
              userId={user.id}
              rank={Number(user.rank)}
            />
          ))
        ) : (
          <div className={emptyClass}>
            {`Be the first to join this month's leaderboard by earning XP`}
          </div>
        )}
      </div>
      {top30ModalShown && (
        <Top30Modal
          month={monthLabel}
          year={yearLabel}
          users={top30}
          onHide={() => setTop30ModalShown(false)}
        />
      )}
    </div>
  );
}
