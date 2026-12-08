import React, { useMemo } from 'react';
import ProfilePic from '~/components/ProfilePic';
import { Color, mobileMaxWidth } from '~/constants/css';
import { css } from '@emotion/css';
import { useNavigate } from 'react-router-dom';
import Link from '~/components/Link';
import RankBadge from '~/components/RankBadge';

const cardWrapClass = css`
  display: flex;
  flex-direction: column;
  border-radius: 12px;
  border: 1px solid #e2e8f0;
  overflow: hidden;
  background: #ffffff;
  min-width: 0;
`;

const avatarZoneClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 1.4rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.85rem;
  }
`;

const footerZoneClass = css`
  padding: 0.85rem 0.75rem;
  text-align: center;
  background: #0f172a;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.65rem 0.5rem;
  }
`;

export default function TopRanker({
  userId,
  profilePicUrl,
  style,
  username,
  rank
}: {
  userId: number;
  profilePicUrl: string;
  style?: React.CSSProperties;
  username: string;
  rank: number;
}) {
  const navigate = useNavigate();
  const rankColor = useMemo(() => {
    return rank === 1 ? Color.gold() : rank === 2 ? '#ffffff' : Color.bronze();
  }, [rank]);
  const backgroundColor = useMemo(() => {
    return rank === 1
      ? Color.gold(0.35)
      : rank === 2
        ? '#f1f5f9'
        : Color.brownOrange(0.24);
  }, [rank]);

  return (
    <div className={cardWrapClass} style={{ width: '31%', ...style }}>
      <div
        className={avatarZoneClass}
        style={{ background: backgroundColor }}
      >
        <ProfilePic
          className={css`
            width: 100%;
          `}
          userId={userId}
          onClick={() => navigate(`/users/${username}`)}
          profilePicUrl={profilePicUrl}
        />
      </div>
      <div className={footerZoneClass}>
        <RankBadge rank={rank} style={{ margin: '0 auto' }} />
        <Link
          style={{
            width: '100%',
            fontWeight: 700,
            fontSize: '1.3rem',
            color: rankColor,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
          to={`/users/${username}`}
        >
          {username}
        </Link>
      </div>
    </div>
  );
}
