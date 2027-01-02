import React, { Suspense, useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { css } from '@emotion/css';
import { mobileMaxWidth } from '~/constants/css';
import Loading from '~/components/Loading';
import { useAppContext } from '~/contexts';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import Waiting from './Waiting';

const Learner = lazyWithRetry(() => import('./Learner'));

const Magazine = lazyWithRetry(() => import('~/containers/Magazine'));
const Guide = lazyWithRetry(() => import('~/containers/Guide'));
const MagazineArticle = lazyWithRetry(
  () => import('~/containers/Magazine/ArticleRedirect')
);
const ParentDashboard = lazyWithRetry(
  () => import('~/containers/ParentDashboard')
);

// The whole website for a grown-up outside the children's community (server:
// auth/limitedAccounts.ts). A parent has the parent page, the guide and the magazine;
// someone who is waiting, or a Learner, has the learning pages; someone turned
// down has one page. Every other address leads there, but for the pages opened
// from an email.
export default function LimitedAccount({
  kind,
  emailedPages
}: {
  kind: string;
  emailedPages: React.ReactNode;
}) {
  const auth = useAppContext((v) => v.requestHelpers.auth);
  const recordLogout = useAppContext((v) => v.requestHelpers.recordLogout);
  const onForgetMe = useAppContext((v) => v.user.actions.onLogout);
  const { pathname } = useLocation();
  useEffect(() => {
    document.getElementById('App')?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [pathname]);

  function onLogout() {
    void recordLogout(auth());
    onForgetMe();
  }

  // #App scrolls on a computer; on a phone the page itself does
  return (
    <div id="App" className={frame}>
      <Suspense fallback={<Loading />}>
        {kind === 'parent' ? (
          <Routes>
            {emailedPages}
            {magazinePages}
            <Route
              path="/parent"
              element={<ParentDashboard onLogout={onLogout} />}
            />
            <Route path="*" element={<Navigate to="/parent" replace />} />
          </Routes>
        ) : kind === 'waiting' || kind === 'learner' ? (
          <Routes>
            {emailedPages}
            {magazinePages}
            <Route
              path="*"
              element={<Learner kind={kind} onLogout={onLogout} />}
            />
          </Routes>
        ) : (
          <Routes>
            {emailedPages}
            <Route path="*" element={<Waiting onLogout={onLogout} />} />
          </Routes>
        )}
      </Suspense>
    </div>
  );
}

const magazinePages = (
  <>
    <Route path="/guide" element={<Guide canOpen={false} />} />
    <Route path="/magazine/:issue?" element={<Magazine />} />
    <Route path="/magazine/:issue/:story" element={<MagazineArticle />} />
    <Route path="/magazine/:issue/ko/:story" element={<MagazineArticle />} />
  </>
);

const frame = css`
  @media (max-width: ${mobileMaxWidth}) {
    &#App {
      height: auto;
      min-height: 100%;
      overflow-y: visible;
    }
  }
`;
