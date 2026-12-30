import ChangeVideo from '~/components/ContentFileViewer/ChangeVideo';
import React from 'react';
import ContentFileViewer from '~/components/ContentFileViewer';
import LoginToViewContent from '~/components/LoginToViewContent';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';

export default function FileViewer({
  contentType,
  filePath,
  secretHidden,
  userId,
  theme,
  contentId,
  fileName = '',
  fileSize = 0,
  thumbUrl,
  byUser,
  fileType,
  rewardLevel,
  userIsUploader,
  onSetMediaStarted
}: {
  contentType: string;
  filePath?: string;
  secretHidden?: boolean;
  userId?: number;
  theme?: string;
  contentId: number;
  fileName?: string;
  fileSize?: string | number;
  thumbUrl?: string;
  byUser: boolean;
  fileType: string;
  rewardLevel?: number;
  userIsUploader: boolean;
  onSetMediaStarted: (v: {
    contentType: string;
    contentId: number;
    started: boolean;
  }) => void;
}) {
  // the panel's own post state: a higher-level recommender locks Change Image
  const { maxRecommenderLevel, recommendations } = useContentState({
    contentType,
    contentId
  });
  const attachmentLocked = useRecommenderProtection({
    contentType,
    maxRecommenderLevel,
    recommendations,
    viewerIsOwner: userIsUploader
  });
  if (
    (contentType !== 'subject' && contentType !== 'comment') ||
    !filePath ||
    (contentType === 'comment' && secretHidden)
  ) {
    return null;
  }
  if (!userId) return <LoginToViewContent />;
  return (
    <>
      <ContentFileViewer
        theme={theme}
        contentId={contentId}
        contentType={contentType}
        fileName={fileName}
        filePath={filePath}
        fileSize={fileSize}
        thumbUrl={thumbUrl}
        framedImage={contentType === 'subject'}
        userIsUploader={userIsUploader}
        attachmentLocked={attachmentLocked}
        onMediaPause={() =>
          onSetMediaStarted({ contentType, contentId, started: false })
        }
        onMediaPlay={() =>
          onSetMediaStarted({ contentType, contentId, started: true })
        }
        videoHeight="100%"
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginTop: byUser ? '1.7rem' : '1rem',
          ...(fileType === 'audio'
            ? {
                padding: '1rem'
              }
            : {}),
          marginBottom: rewardLevel ? '1.5rem' : 0
        }}
      />
      {fileType === 'video' && (
        <ChangeVideo
          key={contentType + contentId + filePath}
          contentType={contentType}
          contentId={contentId}
          userIsUploader={userIsUploader}
          attachmentLocked={attachmentLocked}
        />
      )}
    </>
  );
}
