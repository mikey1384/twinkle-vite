import React from 'react';
import InvalidPage from '~/components/InvalidPage';
import Feeds from './Feeds';
import { mobileNavClearanceClass } from '../mobileNavClearance';
import { useParams } from 'react-router-dom';
import { useProfileState } from '~/helpers/hooks';

const filterTable = {
  all: 'all',
  ['ai-stories']: 'aiStory',
  comments: 'comment',
  reflections: 'dailyReflection',
  subjects: 'subject',
  videos: 'video',
  links: 'url'
};

export default function LikedPosts({
  selectedTheme
}: {
  selectedTheme: string;
}) {
  const { section = '', username = '' } = useParams();
  const {
    likes: {
      [section]: profileFeeds,
      [`${section}LoadMoreButton`]: loadMoreButton,
      [`${section}Loaded`]: loaded
    }
  } = useProfileState(username);

  if (!profileFeeds) {
    return <InvalidPage compact className={mobileNavClearanceClass} />;
  }

  return (
    <Feeds
      feeds={profileFeeds}
      filterTable={filterTable}
      loaded={loaded}
      loadMoreButton={loadMoreButton}
      section={section}
      selectedTheme={selectedTheme}
      username={username}
    />
  );
}
