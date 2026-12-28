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
const HagwonStudents = lazyWithRetry(() => import('./HagwonStudents'));
const NotableUsers = lazyWithRetry(() => import('./NotableUsers'));
const NotableUserDetail = lazyWithRetry(
  () => import('./NotableUsers/UserDetail')
);
const AiCosts = lazyWithRetry(() => import('./AiCosts'));
const UserBuckets = lazyWithRetry(() => import('./UserBuckets'));
const Letters = lazyWithRetry(() => import('./Letters'));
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
            margin-top: 0;
            margin-left: 0;
            width: 100%;
          }
        `}
      >
        <div className={titleRowClass}>
          <h1>Management</h1>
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
            {/* the server decides whose branch it is */}
            <Route path="hagwon-students" element={<HagwonStudents />} />
            <Route path="notable-users" element={<NotableUsers />} />
            <Route
              path="notable-users/:userId"
              element={<NotableUserDetail />}
            />
            <Route path="ai-costs" element={<AiCosts />} />
            <Route path="user-buckets" element={<UserBuckets />} />
            <Route path="letters" element={<Letters />} />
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

// Same title as Explore. The side padding is SectionPanel's, so the title
// starts where the panel text below it does.
const titleRowClass = css`
  display: flex;
  align-items: center;
  min-height: 40px;
  padding: 0 1.8rem;
  h1 {
    margin: 0;
    font-size: calc(28 * var(--px));
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.2;
    color: #0f172a;
  }
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0 1.4rem;
    h1 {
      font-size: calc(22 * var(--px));
    }
  }
`;
