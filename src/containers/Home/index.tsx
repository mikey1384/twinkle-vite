import React, { memo, useState } from 'react';
import AlertModal from '~/components/Modals/AlertModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import ProfileWidget from '~/components/ProfileWidget';
import HomeMenuItems from '~/components/HomeMenuItems';
import Notification from '~/components/Notification';
import People from './People';
import Earn from './Earn';
import Groups from './Groups';
import Store from './Store';
import Stories from './Stories';
import { useKeyContext } from '~/contexts';
import { MIKEY_USER_ID } from '~/constants/defaultValues';
import FamilyCard from './FamilyCard';
import LocalContext from './Context';
import Achievements from './Achievements';
import { container, Left, Center, Right } from './Styles';

const TeacherHome = React.lazy(() => import('./TeacherHome'));

function Home({
  onFileUpload,
  section
}: {
  onFileUpload?: (file: any) => void;
  section: string;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const community = (
    <>
      <FamilyCard />
      <Stories />
    </>
  );
  const [alertModalShown, setAlertModalShown] = useState(false);

  return (
    <ErrorBoundary componentPath="Home/index">
      <LocalContext.Provider
        value={{
          onFileUpload
        }}
      >
        <div className={container}>
          <div className={Left}>
            <ProfileWidget />
            <HomeMenuItems style={{ marginTop: '1rem' }} />
          </div>
          <div className={Center}>
            <div
              style={{
                maxWidth: 'calc(700 * var(--px))',
                width: '100%',
                minWidth: 0
              }}
            >
              {section === 'group' && <Groups />}
              {section === 'people' && <People />}
              {section === 'earn' && <Earn />}
              {section === 'achievement' && <Achievements />}
              {section === 'store' && <Store />}
              {section === 'story' &&
                (userId === MIKEY_USER_ID ? (
                  <React.Suspense fallback={<div role="status">Loading Home…</div>}>
                    <TeacherHome>{community}</TeacherHome>
                  </React.Suspense>
                ) : community)}
            </div>
          </div>
          <Notification trackScrollPosition className={Right} location="home" />
          {alertModalShown && (
            <AlertModal
              title="Image is too large (limit: 10mb)"
              content="Please select a smaller image"
              onHide={() => setAlertModalShown(false)}
            />
          )}
        </div>
      </LocalContext.Provider>
    </ErrorBoundary>
  );
}

export default memo(Home);
