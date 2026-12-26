import React from 'react';
import KarmaStoreChip from '~/components/KarmaStoreChip';
import ProfilePic from '~/components/ProfilePic';
import ErrorBoundary from '~/components/ErrorBoundary';
import WelcomeMessage from './WelcomeMessage';
import Icon from '~/components/Icon';
import {
  Color,
  desktopMinWidth,
  mobileMaxWidth,
  tabletMaxWidth,
  borderRadius
} from '~/constants/css';
import { useNavigate } from 'react-router-dom';
import { css } from '@emotion/css';
import { useAppContext, useKeyContext } from '~/contexts';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const container = css`
  width: 100%;
  margin-top: 1rem;
  border-radius: ${borderRadius};
  border-top-left-radius: 0;
  border-bottom-left-radius: 0;
  border: 1px solid #e2e8f0;
  border-left: none;
  background: #ffffff;
  box-shadow: none;
  display: flex;
  flex-direction: column;
  padding: 1.4rem 1.4rem 1.2rem;
  gap: 1.1rem;
  font-family: var(--tw-font-ui, Inter, sans-serif);
  overflow: visible;

  .heading {
    padding: 0.2rem 0.2rem 0;
    display: flex;
    gap: 1.1rem;
    align-items: center;
    background: transparent;
    cursor: pointer;
    .widget__profile-pic {
      --profile-pic-size: 5.2rem;
      border-radius: 50%;
      box-shadow: 0 0 0 1px #e2e8f0;
      flex-shrink: 0;
    }
    .titles {
      flex: 1 1 auto;
      min-width: 0;
      text-align: left;
      display: flex;
      flex-direction: column;
      gap: 0.15rem;
      .real-name {
        color: #0f172a;
        font-weight: 700;
        font-size: 1.65rem;
        line-height: 1.25;
        letter-spacing: -0.015em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .username {
        color: #64748b;
        font-size: 1.25rem;
        font-weight: 500;
        line-height: 1.3;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      &.no-realname {
        .username {
          color: #0f172a;
          font-size: 1.65rem;
          font-weight: 700;
          letter-spacing: -0.015em;
        }
      }
    }
  }

  .karma-row {
    width: 100%;
  }

  /* Tablet: stack name under avatar to avoid overflow */
  @media (max-width: ${tabletMaxWidth}) {
    padding: 1.2rem 1rem 1rem;
    .heading {
      flex-direction: column;
      align-items: center;
      gap: 0.7rem;
      .widget__profile-pic {
        --profile-pic-size: 5rem;
      }
      .titles {
        text-align: center;
        width: 100%;
        min-width: 0;
      }
    }
  }

  .details {
    padding-top: 0.9rem;
    border-top: 1px solid #f1f5f9;
    display: flex;
    flex-direction: column;
    gap: 0.8rem;
    background: transparent;
    font-size: 1.35rem;
    &.logged-out {
      padding-top: 0;
      border-top: none;
    }
    .login-message {
      font-size: 1.8rem;
      color: #0f172a;
      font-weight: 700;
    }
  }

  .navigation {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    width: 100%;
  }

  .navigation-item {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0.7rem 0.9rem;
    border-radius: 10px;
    background: transparent;
    border: 1px solid transparent;
    font-weight: 600;
    font-size: 1.35rem;
    line-height: 1.3;
    color: #334155;
    gap: 0.85rem;
    cursor: pointer;
    transition:
      background-color 0.15s ease,
      border-color 0.15s ease,
      color 0.15s ease;
    .navigation-icon {
      width: 1.6rem;
      text-align: center;
      color: #64748b;
      flex-shrink: 0;
      transition: color 0.15s ease;
    }
    &:hover {
      background: var(--profile-widget-hover-bg, #f8fafc);
      border-color: var(--profile-widget-accent-border, #e2e8f0);
      color: var(--profile-widget-accent, ${Color.logoBlue()});
      .navigation-icon {
        color: var(--profile-widget-accent, ${Color.logoBlue()});
      }
    }
  }

  @media (min-width: ${desktopMinWidth}) and (max-height: 760px) {
    margin-top: 0.6rem;
    padding: 1rem 1.1rem 0.9rem;
    gap: 0.75rem;
    .heading {
      gap: 0.85rem;
      .widget__profile-pic {
        --profile-pic-size: 4.4rem;
      }
      .titles {
        .real-name {
          font-size: 1.5rem;
        }
        .username {
          font-size: 1.15rem;
        }
        &.no-realname {
          .username {
            font-size: 1.5rem;
          }
        }
      }
    }
    .details {
      padding-top: 0.65rem;
      gap: 0.45rem;
    }
    .navigation {
      gap: 0.15rem;
    }
    .navigation-item {
      padding: 0.5rem 0.75rem;
      font-size: 1.3rem;
    }
  }

  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
    border-left: 0;
    border-right: 0;
    padding: 1.4rem;
    .heading {
      flex-direction: row;
      align-items: center;
      /* Room for the XP frame beside the name. */
      gap: 1.2rem;
      .widget__profile-pic {
        --profile-pic-size: 5.8rem;
      }
      .titles {
        text-align: left;
        .real-name {
          font-size: 1.9rem;
        }
        .username {
          font-size: 1.35rem;
        }
        &.no-realname {
          .username {
            font-size: 1.9rem;
          }
        }
      }
    }
    .details {
      .login-message {
        font-size: 2rem;
        text-align: center;
      }
    }
  }
`;

export default function ProfileWidget() {
  const navigate = useNavigate();
  const onOpenSigninModal = useAppContext(
    (v) => v.user.actions.onOpenSigninModal
  );
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const realName = useKeyContext((v) => v.myState.realName);
  const userId = useKeyContext((v) => v.myState.userId);
  const username = useKeyContext((v) => v.myState.username);
  const { themeStyles, accentColor: defaultAccent } = useHomePanelVars(0.08);
  const themeBg = themeStyles.hoverBg || 'transparent';
  const homeMenuItemActiveRole = useRoleColor('homeMenuItemActive', {
    fallback: 'logoBlue'
  });
  const accentColor = React.useMemo(() => {
    return homeMenuItemActiveRole.getColor() || defaultAccent;
  }, [homeMenuItemActiveRole, defaultAccent]);
  const accentBorderColor = React.useMemo(() => {
    return homeMenuItemActiveRole.getColor(0.35) || '#e2e8f0';
  }, [homeMenuItemActiveRole]);

  return (
    <ErrorBoundary componentPath="ProfileWidget/index">
      <div
        className={container}
        style={{
          ['--profile-widget-bg' as any]: themeBg,
          ['--profile-widget-hover-bg' as any]: themeBg,
          ['--profile-widget-accent' as any]: accentColor,
          ['--profile-widget-accent-border' as any]: accentBorderColor
        }}
      >
        {username ? (
          <>
            <div
              className="heading"
              onClick={() => (username ? navigate(`/users/${username}`) : null)}
            >
              <ProfilePic
                className="widget__profile-pic"
                style={{ cursor: userId ? 'pointer' : 'default' }}
                userId={userId}
                profilePicUrl={profilePicUrl}
              />
              <div className={`titles ${!realName ? 'no-realname' : ''}`}>
                {realName ? <div className="real-name">{realName}</div> : null}
                <div className="username">@{username}</div>
              </div>
            </div>
            <div className="karma-row">
              <KarmaStoreChip variant="row" />
            </div>
          </>
        ) : null}
        <div className={`details ${!userId ? 'logged-out' : ''}`}>
          {userId ? (
            <div className="navigation">
              <div
                className="navigation-item"
                onClick={() => navigate(`/users/${username}`)}
              >
                <Icon icon="user" className="navigation-icon" />
                <span>My Profile</span>
              </div>
              <div
                className="navigation-item"
                onClick={() => navigate(`/ai-cards/?search[owner]=${username}`)}
              >
                <Icon icon="cards-blank" className="navigation-icon" />
                <span>My AI Cards</span>
              </div>
              <div
                className="navigation-item"
                onClick={() => navigate(`/ai-cards/?search[isBuyNow]=true`)}
              >
                <Icon icon="money-bill-trend-up" className="navigation-icon" />
                <span>Buy Cards</span>
              </div>
              <div
                className="navigation-item"
                onClick={() => navigate('/friends')}
              >
                <Icon icon="user-group" className="navigation-icon" />
                <span>My Friends</span>
              </div>
            </div>
          ) : null}
          <WelcomeMessage userId={userId} openSigninModal={onOpenSigninModal} />
        </div>
      </div>
    </ErrorBoundary>
  );
}
