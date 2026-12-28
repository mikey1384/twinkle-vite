import React, { useMemo } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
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
  background: #ffffff;
  min-width: 0;
`;

const avatarZoneClass = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  /* The top has room for the XP frame, which may lean over the card's sides. */
  padding: 22% 1.4rem 1.6rem;
  border-radius: 11px 11px 0 0;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 24% 0.85rem 1.4rem;
  }
`;

const footerZoneClass = css`
  padding: 0.85rem 0.75rem;
  text-align: center;
  background: #0f172a;
  border-radius: 0 0 11px 11px;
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
          simpleFrame
          userId={userId}
          onClick={() => navigate(`/users/${username}`)}
          profilePicUrl={profilePicUrl}
        />
      </div>
      <div className={footerZoneClass}>
        <RankBadge rank={rank} style={{ margin: '0 auto' }} />
        <UsernameText
          user={{ id: userId, username, profilePicUrl }}
          style={{
            width: '100%',
            fontSize: '1.3rem',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap'
          }}
        >
          <Link
            style={{ fontWeight: 700, color: rankColor }}
            to={`/users/${username}`}
          >
            {username}
          </Link>
        </UsernameText>
      </div>
    </div>
  );
}
