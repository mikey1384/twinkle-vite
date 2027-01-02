import React, { Suspense, useEffect, useMemo } from 'react';
import { mobileMaxWidth } from '~/constants/css';
import { useViewContext } from '~/contexts';
import FilterBar from '~/components/FilterBar';
import Loading from '~/components/Loading';
import {
  matchPath,
  Navigate,
  Routes,
  Route,
  useParams,
  useLocation,
  useNavigate
} from 'react-router-dom';
import { css } from '@emotion/css';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import { SITE_NAME } from '~/constants/siteBrand';

const Highlights = lazyWithRetry(() => import('./Highlights'));
const Home = lazyWithRetry(() => import('./Home'));
const Achievements = lazyWithRetry(() => import('./Achievements'));
const LikedPosts = lazyWithRetry(() => import('./LikedPosts'));
const Posts = lazyWithRetry(() => import('./Posts'));
const profileLabel = 'Profile';
const achievementsLabel = 'Achievements';
const watchedLabel = 'Watched';
const likesLabel = 'Likes';
const postsLabel = 'Posts';

export default function Body({
  profile,
  selectedTheme
}: {
  profile: { id: number; username: string; canViewHighlights?: boolean };
  selectedTheme: string;
}) {
  const onSetPageTitle = useViewContext((v) => v.actions.onSetPageTitle);
  const navigate = useNavigate();
  const location = useLocation();
  const { username } = useParams();

  const highlightsMatch = !!matchPath(
    '/users/:username/highlights',
    location.pathname
  );
  const mainMatch = useMemo(
    () =>
      matchPath(
        {
          path: '/users/:username'
        },
        location.pathname
      ),
    [location.pathname]
  );
  const achievementsMatch = useMemo(
    () =>
      matchPath(
        {
          path: '/users/:username/achievements'
        },
        location.pathname
      ),
    [location.pathname]
  );
  const watchedMatch = useMemo(
    () =>
      matchPath(
        {
          path: '/users/:username/watched'
        },
        location.pathname
      ),
    [location.pathname]
  );
  const likesMatch = useMemo(
    () =>
      matchPath(
        {
          path: '/users/:username/likes/:section'
        },
        location.pathname
      ),
    [location.pathname]
  );
  useEffect(() => {
    const postsMatch =
      !highlightsMatch &&
      !mainMatch &&
      !achievementsMatch &&
      !watchedMatch &&
      !likesMatch;
    const subTitle = highlightsMatch
      ? 'Highlights'
      : achievementsMatch
        ? achievementsLabel
        : watchedMatch
          ? watchedLabel
          : likesMatch
            ? likesLabel
            : postsMatch
              ? postsLabel
              : '';
    if (username) {
      onSetPageTitle(
        `${subTitle ? `${subTitle} | ` : ''}${
          subTitle ? username : `${username} | ${SITE_NAME}`
        }`
      );
    }
    return () => onSetPageTitle('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    username,
    highlightsMatch,
    mainMatch,
    achievementsMatch,
    watchedMatch,
    likesMatch
  ]);

  return (
    <div
      className={css`
        width: 100%;
        @media (max-width: ${mobileMaxWidth}) {
          width: 100%;
        }
      `}
    >
      <div
        data-twinkle-guide="profile-tabs"
        className={css`
          width: 100%;
          border-bottom: none;
          background: #ffffff;
        `}
      >
        <FilterBar
          variant="underline"
          style={{ margin: 0, borderBottom: 'none' }}
          color={selectedTheme}
          className={css`
            /* On desktop, indent tabs so "Profile" starts under username column */
            > .nav-section {
              padding-left: 29rem;
              padding-right: 1.6rem;
            }
            @media (max-width: 1024px) {
              > .nav-section {
                padding-left: 24rem;
                overflow-x: auto;
              }
              /* a tab's word is never broken over two lines */
              > .nav-section > nav {
                flex: 1 0 auto;
                padding-left: 0.8rem;
                padding-right: 0.8rem;
              }
              > .nav-section > nav > a {
                white-space: nowrap;
              }
            }
            @media (max-width: ${mobileMaxWidth}) {
              font-size: 1.25rem;
              > .nav-section {
                padding-left: 0.4rem;
                padding-right: 0.4rem;
                gap: 0;
                justify-content: space-between;
                overflow-x: auto;
                -webkit-overflow-scrolling: touch;
              }
              > .nav-section > nav {
                flex: 0 0 auto;
                padding: 0.9rem 0.5rem;
              }
              > .nav-section > nav > a {
                white-space: nowrap;
              }
            }
          `}
        >
          <nav
            className={mainMatch ? 'active' : ''}
            style={{ cursor: 'pointer' }}
            onClick={() => (mainMatch ? null : navigate(`/users/${username}`))}
          >
            <a>{profileLabel}</a>
          </nav>
          {profile.canViewHighlights && (
            <nav
              className={highlightsMatch ? 'active' : ''}
              style={{ cursor: 'pointer' }}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                if (!highlightsMatch) navigate(`/users/${username}/highlights`);
              }}
            >
              <a
                href={`/users/${username}/highlights`}
                className={css`
                  &:focus-visible {
                    outline: 2px solid currentColor;
                    outline-offset: 3px;
                  }
                `}
              >
                Highlights
              </a>
            </nav>
          )}
          <nav
            className={achievementsMatch ? 'active' : ''}
            style={{ cursor: 'pointer' }}
            onClick={() =>
              achievementsMatch
                ? null
                : navigate(`/users/${username}/achievements`)
            }
          >
            <a>{achievementsLabel}</a>
          </nav>
          <nav
            className={watchedMatch ? 'active' : ''}
            style={{ cursor: 'pointer' }}
            onClick={() =>
              watchedMatch ? null : navigate(`/users/${username}/watched`)
            }
          >
            <a>{watchedLabel}</a>
          </nav>
          <nav
            className={likesMatch ? 'active' : ''}
            style={{ cursor: 'pointer' }}
            onClick={() =>
              likesMatch ? null : navigate(`/users/${username}/likes/all`)
            }
          >
            <a>{likesLabel}</a>
          </nav>
          <nav
            className={
              !highlightsMatch &&
              !mainMatch &&
              !achievementsMatch &&
              !watchedMatch &&
              !likesMatch
                ? 'active'
                : ''
            }
            style={{ cursor: 'pointer' }}
            onClick={() =>
              location.pathname === `/users/${username}/all`
                ? null
                : navigate(`/users/${username}/all`)
            }
          >
            <a>{postsLabel}</a>
          </nav>
        </FilterBar>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
        <div
          className={css`
            display: flex;
            margin: 1rem 0 0 0;
            width: 100%;
            justify-content: center;
            @media (max-width: ${mobileMaxWidth}) {
              margin-top: 1rem;
            }
          `}
        >
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route
                path="/highlights"
                element={
                  <Highlights key={profile.id} username={profile.username} />
                }
              />
              <Route
                path="/achievements"
                element={
                  <Achievements
                    profile={profile}
                    selectedTheme={selectedTheme}
                  />
                }
              />
              <Route
                path="/likes"
                element={
                  <Navigate
                    replace
                    to={{ pathname: './all', search: location.search }}
                  />
                }
              />
              <Route
                path="/likes/:section"
                element={<LikedPosts selectedTheme={selectedTheme} />}
              />
              <Route
                path="/:section/*"
                element={<Posts selectedTheme={selectedTheme} />}
              />
              <Route
                path="*"
                element={
                  <Home
                    key={profile.id}
                    profile={profile}
                    selectedTheme={selectedTheme}
                  />
                }
              />
            </Routes>
          </Suspense>
        </div>
      </div>
    </div>
  );
}
