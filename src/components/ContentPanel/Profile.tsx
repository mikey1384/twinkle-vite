import React from 'react';
import ProfilePic from '~/components/ProfilePic';
import { useLook } from '~/components/Avatar/looks';
import RankBar from '~/components/RankBar';
import ScopedTheme from '~/theme/ScopedTheme';
import UserDetails from '~/components/UserDetails';
import { css } from '@emotion/css';
import { useChatContext, useKeyContext } from '~/contexts';
import { User } from '~/types';

const profileContainerCSS = css`
  display: flex;
  flex-direction: column;
`;

const profileHeaderCSS = css`
  padding: 1rem;
  display: flex;
  justify-content: space-between;
  width: 100%;
`;

const profilePicContainerCSS = css`
  display: flex;
  justify-content: center;
  flex-direction: column;
`;

const rankBarCSS = css`
  margin: 0 1rem 1rem;
`;

export default function Profile({ profile }: { profile: User }) {
  const chatStatus = useChatContext((v) => v.state.chatStatus);
  const userId = useKeyContext((v) => v.myState.userId);
  const look = useLook(profile.id);

  return (
    <div className={profileContainerCSS}>
      <div className={profileHeaderCSS}>
        <div className={profilePicContainerCSS}>
          <ProfilePic
            style={
              look?.frame
                ? {
                    // Smaller, with room for the drawn XP frame around it
                    width: '12rem',
                    margin: '3.8rem 3.4rem 3rem 2rem',
                    cursor: 'pointer'
                  }
                : { width: '15rem', cursor: 'pointer' }
            }
            userId={profile.id}
            profilePicUrl={profile.profilePicUrl || ''}
            online={chatStatus[profile.id]?.isOnline}
            statusShown
            large
          />
        </div>
        <UserDetails
          noLink
          small
          unEditable
          profile={profile}
          style={{
            width: 'CALC(100% - 18rem)',
            marginLeft: '1rem',
            fontSize: '1.5rem'
          }}
          userId={userId}
        />
      </div>
      {!!profile.twinkleXP && (
        <ScopedTheme theme={(profile.profileTheme as any) || 'logoBlue'}>
          <RankBar profile={profile} className={rankBarCSS} />
        </ScopedTheme>
      )}
    </div>
  );
}
