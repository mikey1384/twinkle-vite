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
import FamilyCard from './FamilyCard';
import PickedWorkCard from './PickedWorkCard';
import Trailblazers from './Trailblazers';
import LocalContext from './Context';
import Achievements from './Achievements';
import { container, Left, Center, Right } from './Styles';

function Home({
  onFileUpload,
  section
}: {
  onFileUpload?: (file: any) => void;
  section: string;
}) {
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
              {section === 'story' && (
                <>
                  <PickedWorkCard />
                  <Trailblazers />
                  <FamilyCard />
                  <Stories />
                </>
              )}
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
