import React, { useEffect, useState } from 'react';
import UsernameText from '~/components/Texts/UsernameText';
import LoadMoreButton from '~/components/Buttons/LoadMoreButton';
import Loading from '~/components/Loading';
import VideoThumbImage from '~/components/VideoThumbImage';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import Link from '~/components/Link';
import InvalidPage from '~/components/InvalidPage';
import ErrorBoundary from '~/components/ErrorBoundary';
import { Color } from '~/constants/css';
import { useAppContext, useContentContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import { useRoleColor } from '~/theme/hooks/useRoleColor';

const eitherRemovedOrNeverExistedLabel =
  'It is either removed or never existed in the first place';
const loadingLabel = 'Loading';
const playlistNotExistLabel = 'Playlist does not exist';
const uploadedByLabel = 'Uploaded by';

export default function Playlist({
  onLinkClick = () => null,
  playlistId
}: {
  onLinkClick?: () => void;
  playlistId: string | number;
}) {
  const loadPlaylistVideos = useAppContext(
    (v) => v.requestHelpers.loadPlaylistVideos
  );
  const onSetContentState = useContentContext(
    (v) => v.actions.onSetContentState
  );
  const { getColor: getLinkColor } = useRoleColor('link', {
    fallback: 'blue'
  });
  const { getColor: getUserLinkColor } = useRoleColor('userLink', {
    fallback: 'logoBlue'
  });
  const linkColor = getLinkColor();
  const userLinkColor = getUserLinkColor();

  const { loadMoreShown, videos, loaded } = useContentState({
    contentType: 'playlist',
    contentId: playlistId
  });
  const onLoadPlaylistVideos = useContentContext(
    (v) => v.actions.onLoadPlaylistVideos
  );
  const onLoadMorePlaylistVideos = useContentContext(
    (v) => v.actions.onLoadMorePlaylistVideos
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!loaded) {
      handleLoadPlaylistVideos();
    }
    async function handleLoadPlaylistVideos() {
      const {
        title,
        editedAt,
        isAiPolished,
        results: videos,
        loadMoreButton
      } = await loadPlaylistVideos({
        playlistId
      });
      onSetContentState({
        contentType: 'playlist',
        contentId: Number(playlistId),
        newState: { title, editedAt, isAiPolished }
      });
      for (const video of videos) {
        onSetContentState({
          contentId: video.id,
          contentType: 'video',
          newState: video
        });
      }
      onLoadPlaylistVideos({
        playlistId,
        videos,
        loadMoreShown: loadMoreButton
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <ErrorBoundary componentPath="Playlist">
      {videos.length === 0 ? (
        loaded ? (
          <InvalidPage
            title={playlistNotExistLabel}
            text={eitherRemovedOrNeverExistedLabel}
          />
        ) : (
          <Loading text={`${loadingLabel}...`} />
        )
      ) : null}
      {videos
        .map((video: any) => video.id)
        .map((videoId: any, index: number) => {
          return (
            <PlaylistVideoItem
              key={videoId}
              index={index}
              linkColor={linkColor}
              onLinkClick={onLinkClick}
              playlistId={playlistId}
              userLinkColor={userLinkColor}
              videoId={videoId}
            />
          );
        })}
      {loadMoreShown && (
        <LoadMoreButton
          style={{ marginTop: '1.5em' }}
          loading={loading}
          filled
          onClick={handleLoadMoreVideos}
        />
      )}
    </ErrorBoundary>
  );

  async function handleLoadMoreVideos() {
    setLoading(true);
    const { results: loadedVideos, loadMoreButton } = await loadPlaylistVideos({
      playlistId,
      shownVideos: videos
    });
    for (const video of loadedVideos) {
      onSetContentState({
        contentId: video.id,
        contentType: 'video',
        newState: video
      });
    }
    onLoadMorePlaylistVideos({
      playlistId,
      videos: loadedVideos,
      loadMoreShown: loadMoreButton
    });
    setLoading(false);
  }
}

function PlaylistVideoItem({
  index,
  linkColor,
  onLinkClick,
  playlistId,
  userLinkColor,
  videoId
}: {
  index: number;
  linkColor: string;
  onLinkClick: () => void;
  playlistId: string | number;
  userLinkColor: string;
  videoId: number | string;
}) {
  const video = useContentState({
    contentType: 'video',
    contentId: videoId
  });

  return (
    <div
      data-scroll-anchor-id={`playlist:${playlistId}:video:${videoId}`}
      data-scroll-anchor-secondary-id={String(videoId)}
      data-scroll-anchor-content-key={`video:${videoId}`}
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        width: '100%',
        marginTop: index !== 0 ? '1rem' : 0
      }}
    >
      <div style={{ width: '35%' }}>
        <Link
          onClick={onLinkClick}
          to={`/videos/${videoId}?playlist=${playlistId}`}
        >
          <VideoThumbImage
            rewardLevel={video.rewardLevel}
            videoId={Number(videoId)}
            src={`https://img.youtube.com/vi/${video.content}/mqdefault.jpg`}
          />
        </Link>
      </div>
      <div style={{ width: '60%' }}>
        <Link
          style={{
            color: video.byUser ? userLinkColor : linkColor,
            fontSize: '2rem',
            fontWeight: 'bold',
            lineHeight: 1.5
          }}
          onClick={onLinkClick}
          to={`/videos/${video.id}?playlist=${playlistId}`}
        >
          {video.title}
        </Link>
        <div style={{ color: Color.gray(), fontSize: '1.5rem' }}>
          {uploadedByLabel}{' '}
          <UsernameText
            plain
            user={{ id: video.uploaderId, username: video.uploaderName }}
          />
        </div>
        <WritingProvenanceBadge {...video} />
      </div>
    </div>
  );
}
