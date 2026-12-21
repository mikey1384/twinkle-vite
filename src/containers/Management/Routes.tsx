import PagePin from '~/components/PagePin';
import React, { Suspense } from 'react';
import Notification from '~/components/Notification';
import Loading from '~/components/Loading';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import { Route, Routes, useLocation } from 'react-router-dom';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import InvalidPage from '~/components/InvalidPage';
import { useKeyContext } from '~/contexts';

const Main = lazyWithRetry(() => import('./Main'));
const Tools = lazyWithRetry(() => import('./Tools'));
const ModActivities = lazyWithRetry(() => import('./ModActivities'));
const NotableUsers = lazyWithRetry(() => import('./NotableUsers'));
const NotableUserDetail = lazyWithRetry(
  () => import('./NotableUsers/UserDetail')
);
const AiCosts = lazyWithRetry(() => import('./AiCosts'));
const UserBuckets = lazyWithRetry(() => import('./UserBuckets'));
const Payment = lazyWithRetry(() => import('./Payment'));
const HomeFeedPerformance = lazyWithRetry(
  () => import('./HomeFeedPerformance')
);
const Diagnostics = lazyWithRetry(() => import('./ScrollDiagnostics'));
const BuildWorlds = lazyWithRetry(() => import('./BuildWorlds'));
const AiCards = lazyWithRetry(() => import('./AiCards'));

export default function ManagementRoutes({ className }: { className: string }) {
  const location = useLocation();
  const canViewModActivities = !!useKeyContext(
    (v) => v.myState.canAccessSensitiveManagement
  );
  return (
    <div className={className}>
      <div
        className={css`
          margin-top: 1rem;
          width: CALC(100vw - 54rem);
          min-width: 0;
          margin-left: 1rem;
          @media (max-width: ${mobileMaxWidth}) {
            margin-left: 0;
            width: 100%;
          }
        `}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
          <strong>Management</strong>
          <PagePin />
        </div>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="*" element={<Main />} />
            <Route path="tools" element={<Tools />} />
            <Route
              path="mod-activities"
              element={
                canViewModActivities ? (
                  <ModActivities />
                ) : (
                  <InvalidPage
                    title="For approved teachers and staff only"
                    text="Deleted posts and messages are only available to approved teachers and staff"
                  />
                )
              }
            />
            <Route path="notable-users" element={<NotableUsers />} />
            <Route
              path="notable-users/:userId"
              element={<NotableUserDetail />}
            />
            <Route path="ai-costs" element={<AiCosts />} />
            <Route path="user-buckets" element={<UserBuckets />} />
            <Route path="payment" element={<Payment />} />
            <Route
              path="home-feed-performance"
              element={<HomeFeedPerformance />}
            />
            <Route
              path="diagnostics"
              element={<Diagnostics />}
            />
            <Route
              path="scroll-diagnostics"
              element={<Diagnostics />}
            />
            <Route path="build-worlds" element={<BuildWorlds />} />
            <Route path="ai-card-image" element={<AiCards />} />
          </Routes>
        </Suspense>
      </div>
      <Notification
        className={css`
          width: 31rem;
          overflow-y: scroll;
          -webkit-overflow-scrolling: touch;
          right: 1rem;
          top: 4.5rem;
          bottom: 0;
          position: absolute;
          @media (max-width: ${mobileMaxWidth}) {
            display: none;
          }
        `}
        location={location.pathname.substring(1)}
      />
    </div>
  );
}
