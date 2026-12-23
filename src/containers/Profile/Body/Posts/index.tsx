import React from 'react';
import InvalidPage from '~/components/InvalidPage';
import Feeds from './Feeds';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import { Route, Routes, useParams } from 'react-router-dom';
import { useProfileState } from '~/helpers/hooks';

const filterTable = {
  all: 'all',
  bounties: 'bounty',
  ['ai-stories']: 'aiStory',
  comments: 'comment',
  likes: 'like',
  reflections: 'dailyReflection',
  watched: 'watched',
  subjects: 'subject',
  videos: 'video',
  links: 'url'
};

export default function Posts({ selectedTheme }: { selectedTheme: string }) {
  const { section = '', username = '' } = useParams();
  const {
    posts: {
      [section]: profileFeeds,
      [section + 'ByUser']: byUserFeeds = [],
      [`${section}LoadMoreButton`]: loadMoreButton,
      [`${section}ByUserLoadMoreButton`]: byUserLoadMoreButton,
      [`${section}Loaded`]: loaded,
      [`${section}ByUserLoaded`]: byUserloaded
    }
  } = useProfileState(username);

  if (!profileFeeds) {
    return <InvalidPage compact className={mobileNavClearanceClass} />;
  }

  return (
    <Routes>
      <Route
        path={`/:filter`}
        element={
          <Feeds
            feeds={byUserFeeds}
            filterTable={filterTable}
            loaded={byUserloaded}
            loadMoreButton={byUserLoadMoreButton}
            section={section}
            selectedTheme={selectedTheme}
            username={username}
          />
        }
      />
      <Route
        path="*"
        element={
          <Feeds
            feeds={profileFeeds}
            filterTable={filterTable}
            loaded={loaded}
            loadMoreButton={loadMoreButton}
            section={section}
            selectedTheme={selectedTheme}
            username={username}
          />
        }
      />
    </Routes>
  );
}
