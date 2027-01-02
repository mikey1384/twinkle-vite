import React, { useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Color,
  desktopMinWidth,
  mobileMaxWidth,
  tabletMaxWidth,
  borderRadius,
  getThemeStyles
} from '~/constants/css';
import { isMobile } from '~/helpers';
import { resetAppShellScroll } from '~/helpers/appShellScroll';
import {
  useAppContext,
  useHomeContext,
  useKeyContext,
  useNotiContext
} from '~/contexts';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import ErrorBoundary from '~/components/ErrorBoundary';
import RecentGroupItems from './RecentGroupItems';
import { useRootTheme } from '~/theme/RootThemeProvider';
import { SITE_FULL_NAME } from '~/constants/siteBrand';

const peopleLabel = 'People';
const postsLabel = 'Posts';
const achievementsLabel = 'Achievements';
const apprenticeLabel = "Mikey's Apprentice";
const deviceIsMobile = isMobile(navigator);

export default function HomeMenuItems({
  style = {},
  children,
  onClose
}: {
  /** more rows, under the last one (the phone menu's) */
  children?: React.ReactNode;
  style?: React.CSSProperties;
  onClose?: () => void;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const { themeName } = useRootTheme();
  const { standardTimeStamp } = useNotiContext((v) => v.state.todayStats);
  const location = useLocation();
  const navigate = useNavigate();
  const onSetProfilesLoaded = useAppContext(
    (v) => v.user.actions.onSetProfilesLoaded
  );
  const onResetGroups = useHomeContext((v) => v.actions.onResetGroups);
  const managementLevel = useKeyContext((v) => v.myState.managementLevel);
  const homeMenuItemActive = useKeyContext(
    (v) => v.theme.homeMenuItemActive.color
  );
  const activeColorFn = useMemo(() => {
    const candidate = Color[homeMenuItemActive];
    return typeof candidate === 'function'
      ? (candidate as (opacity?: number) => string)
      : null;
  }, [homeMenuItemActive]);
  const homeMenuItemActiveColor = useMemo(() => {
    if (activeColorFn) return activeColorFn();
    return Color.logoBlue();
  }, [activeColorFn]);
  const activeContentColor = useMemo(() => {
    if (activeColorFn) return activeColorFn();
    return Color.logoBlue();
  }, [activeColorFn]);
  const hoverAccentColor = useMemo(() => {
    if (activeColorFn) return activeColorFn();
    return Color.logoBlue();
  }, [activeColorFn]);
  const isVanta = themeName === 'vantaBlack';
  const hoverBg = useMemo(
    () => getThemeStyles(themeName, 0.12).bg,
    [themeName]
  );
  const outlineAccent = useMemo(() => {
    return isVanta
      ? 'rgba(0,0,0,0.9)'
      : activeColorFn
      ? activeColorFn(0.4)
      : 'var(--ui-border)';
  }, [activeColorFn, isVanta]);
  const year = useMemo(() => {
    return new Date(standardTimeStamp || Date.now()).getFullYear();
  }, [standardTimeStamp]);

  return (
    <ErrorBoundary componentPath="HomeMenuItems">
      <div
        className={`unselectable ${css`
          width: 100%;
          flex: 0 0 auto;
          min-height: 0;
          overflow-y: visible;
          position: relative;
          background: #fff;
          &::before {
            content: '';
            display: none;
          }
          display: flex;
          flex-direction: column;
          font-size: 1.7rem;
          border: none;
          border-radius: ${borderRadius};
          border-left: 0;
          border-top-left-radius: 0;
          border-bottom-left-radius: 0;
          padding: 0.6rem 0 0.8rem;
          box-shadow: none;
          > nav {
            position: relative;
            z-index: 1;
            height: 4.8rem;
            margin: 0.6rem 0;
            width: 100%;
            cursor: pointer;
            touch-action: manipulation;
            display: flex;
            align-items: center;
            color: ${Color.gray()};
            justify-content: center;
            transition: transform 0.18s ease;
            > a {
              width: 100%;
              height: 100%;
              min-width: 0;
              text-align: left;
              display: flex;
              align-items: center;
              justify-content: flex-start;
              color: ${Color.darkGray()};
              text-decoration: none;
            }
            .homemenu__item {
              /* fill the row minus its side margins; width: 100% plus
                 margins overflowed the column sideways */
              flex: 1 1 auto;
              width: auto;
              height: 100%;
              margin: 0.4rem 1rem;
              display: flex;
              align-items: center;
              gap: 1.1rem;
              padding: 1.2rem 1.5rem;
              border-radius: ${borderRadius};
              background: transparent;
              border: 1px solid transparent;
              box-shadow: none;
              min-width: 0;
              overflow: hidden;
              transition: background 0.18s ease, border-color 0.18s ease,
                color 0.18s ease, transform 0.06s ease;
              > .selection {
                display: none;
              }
              > .icon {
                padding-left: 0.2rem;
                color: ${Color.darkerGray()};
                flex: 0 0 auto;
                /* one width, so every label starts at the same spot */
                box-sizing: content-box;
                width: 1.3em;
                text-align: center;
              }
              > .label {
                padding-left: 0.4rem;
                font-weight: 600;
                flex: 1 1 auto;
                min-width: 0;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                /* longer labels (Mikey's Apprentice) step down a size so
                   they fit beside the shorter ones */
                &.label--long {
                  font-size: 0.85em;
                }
              }
            }
          }
          @media (hover: hover) and (pointer: fine) {
            > nav:hover {
              transform: translateX(4px);
              .homemenu__item {
                background: ${isVanta ? hoverBg : 'var(--tw-surface, #ffffff)'};
                border-color: ${isVanta
                  ? 'rgba(0,0,0,0.9)'
                  : 'var(--tw-line, #e2e8f0)'};
                box-shadow: 0 12px 20px -14px rgba(15, 23, 42, 0.22);
                > .icon,
                > .label {
                  color: ${isVanta ? Color.darkGray() : hoverAccentColor};
                }
              }
              a {
                color: ${isVanta ? Color.darkGray() : hoverAccentColor};
              }
            }
          }
          > nav.active {
            .homemenu__item {
              /* Crisp white chip with the pure profile color on the text and
                 icon, never a washed-out tint of it (Mikey 12-08). */
              background: ${isVanta
                ? 'rgba(0,0,0,0.7)'
                : 'var(--tw-surface, #ffffff)'};
              > .selection {
                background: ${homeMenuItemActiveColor};
                border: 1px solid ${homeMenuItemActiveColor};
                box-shadow: 0 0 1px ${homeMenuItemActiveColor};
              }
              > .icon,
              > .label {
                color: ${isVanta ? '#ffffff' : activeContentColor};
              }
              border: 1px solid
                ${isVanta ? 'rgba(0,0,0,0.9)' : 'var(--tw-line, #e2e8f0)'};
              box-shadow: ${isVanta
                ? `0 16px 26px -18px ${outlineAccent}`
                : 'var(--tw-shadow-card, 0 1px 2px rgba(15, 23, 42, 0.04), 0 2px 8px rgba(15, 23, 42, 0.04))'};
            }
            font-weight: bold;
            color: ${isVanta ? '#ffffff' : activeContentColor};
            a {
              color: ${isVanta ? '#ffffff' : activeContentColor};
            }
          }
          @media (max-width: ${tabletMaxWidth}) {
            font-size: 1.5rem;
            > nav {
              .homemenu__item {
                margin: 0 0.6rem;
                > .icon {
                  padding-left: 0;
                }
                > .label {
                  padding-left: 0;
                }
              }
            }
          }
          @media (min-width: ${desktopMinWidth}) and (max-height: 760px) {
            font-size: 1.45rem;
            padding: 0.3rem 0 0.4rem;
            > nav {
              height: 4rem;
              margin: 0.2rem 0;
              .homemenu__item {
                padding: 0.8rem 1.1rem;
              }
            }
          }
          @media (max-width: ${mobileMaxWidth}) {
            font-size: 2rem;
            background: #fff;
            &::before {
              display: none;
            }
            border-radius: 0;
            border-left: 0;
            border-right: 0;
            > nav {
              height: 5rem;
              margin: 0.6rem 0;
              a {
                justify-content: center;
                padding: 0;
              }
              .homemenu__item {
                margin: 0.45rem 0.4rem;
                border-radius: ${borderRadius};
                > .icon {
                  padding-left: 0.5rem;
                }
                > .label {
                  padding-left: 1.6rem;
                }
              }
            }
            > nav.active {
              .homemenu__item {
                > .selection {
                  margin-left: 0;
                }
              }
            }
          }
          /* the centered frame (styles.css) leaves space at the edge */
          @media (width > 2268px) {
            border-left: 1px solid var(--ui-border);
          }
        `}`}
        style={style}
      >
        <nav
          className={location.pathname === '/' ? 'active' : ''}
          onClick={handleStoryClick}
        >
          <a
            href="/"
            onClick={(e) => e.preventDefault()}
          >
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="book" size="1x" />
              </div>
              <div className="label">{postsLabel}</div>
            </div>
          </a>
        </nav>
        <nav
          className={location.pathname === '/users' ? 'active' : ''}
          onClick={handleOnPeopleClick}
        >
          <a href="/users" onClick={(e) => e.preventDefault()}>
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="users" size="1x" />
              </div>
              <div className="label">{peopleLabel}</div>
            </div>
          </a>
        </nav>
        <nav
          className={location.pathname === '/groups' ? 'active' : ''}
          onClick={() => {
            onResetGroups();
            navigate('/groups');
          }}
        >
          <a href="/groups" onClick={(e) => e.preventDefault()}>
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="comments" size="1x" />
              </div>
              <div className="label">Groups</div>
            </div>
          </a>
        </nav>
        {userId && <RecentGroupItems />}
        <nav
          data-twinkle-guide="earn-entry"
          className={location.pathname === '/earn' ? 'active' : ''}
          onClick={() => navigate('/earn')}
        >
          <a href="/earn" onClick={(e) => e.preventDefault()}>
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="bolt" size="1x" />
              </div>
              <div className="label">XP & KP</div>
            </div>
          </a>
        </nav>
        <nav
          className={location.pathname === '/achievements' ? 'active' : ''}
          onClick={() => navigate('/achievements')}
        >
          <a href="/achievements" onClick={(e) => e.preventDefault()}>
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="award" size="1x" />
              </div>
              <div className="label">{achievementsLabel}</div>
            </div>
          </a>
        </nav>
        <nav
          className={location.pathname === '/settings' ? 'active' : ''}
          onClick={() => navigate('/settings')}
        >
          <a href="/settings" onClick={(e) => e.preventDefault()}>
            <div className="homemenu__item">
              <div className="selection" />
              <div className="icon">
                <Icon icon="sliders-h" size="1x" />
              </div>
              <div className="label">Settings</div>
            </div>
          </a>
        </nav>
        {/* Mikey's Apprentice role page (Mikey 11-15): a plain permanent item
            like its neighbours, no badge or banner. Members only (12-09). */}
        {userId ? (
          <nav
            className={location.pathname === '/apprentice' ? 'active' : ''}
            onClick={() => navigate('/apprentice')}
          >
            <a href="/apprentice" onClick={(e) => e.preventDefault()}>
              <div className="homemenu__item">
                <div className="selection" />
                <div className="icon">
                  <Icon icon="user-graduate" size="1x" />
                </div>
                <div className="label label--long">{apprenticeLabel}</div>
              </div>
            </a>
          </nav>
        ) : null}
        {managementLevel > 0 && deviceIsMobile && (
          <nav
            className={
              location.pathname.split('/')[1] === 'management' ? 'active' : ''
            }
            onClick={() => navigate('/management')}
          >
            <a href="/management" onClick={(e) => e.preventDefault()}>
              <div className="homemenu__item">
                <div className="selection" />
                <div className="icon">
                  <Icon icon="user-group-crown" size="1x" />
                </div>
                <span className="label">Manage</span>
              </div>
            </a>
          </nav>
        )}
        {children}
        <div
          style={{
            fontSize: '1.1rem',
            display: 'flex',
            justifyContent: 'flex-start',
            marginTop: '1.5rem',
            marginLeft: '1rem',
            marginBottom: '0.5rem',
            color: Color.gray()
          }}
        >
          <div>
            © {year} {SITE_FULL_NAME} ·{' '}
            <Link to="/privacy" style={{ color: Color.gray() }}>
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );

  function handleStoryClick() {
    if (location.pathname === '/') {
      resetAppShellScroll();
      onClose?.();
      return;
    }
    navigate('/');
  }

  function handleOnPeopleClick() {
    if (deviceIsMobile) {
      onSetProfilesLoaded(false);
    }
    if (location.pathname === '/users') {
      resetAppShellScroll();
      onClose?.();
      return;
    }
    navigate('/users');
  }
}
