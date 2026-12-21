import PagePin from '~/components/PagePin';
import React, { useMemo } from 'react';
import { assistantVoiceForUserId } from '~/helpers/assistantVoice';
import UsernameText from '~/components/Texts/UsernameText';
import DropdownButton from '~/components/Buttons/DropdownButton';
import RichText from '~/components/Texts/RichText';
import ReadAloudButton from '~/components/Texts/RichText/ReadAloudButton';
import ContentEditor from '~/components/ContentPanel/Body/ContentEditor';
import WritingProvenanceBadge from '~/components/WritingProvenanceBadge';
import RecommenderProtectionNotice from '~/components/RecommenderProtectionNotice';
import Icon from '~/components/Icon';
import { timeSince } from '~/helpers/timeStampHelpers';
import { css } from '@emotion/css';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import { useContentContext, useKeyContext } from '~/contexts';

const addedByLabel = 'Added by';
const editLabel = 'Edit';
const deleteLabel = 'Delete';

export default function Description({
  description,
  onDelete,
  onEditDone,
  linkId,
  timeStamp,
  title,
  uploader,
  url,
  userCanEditThis,
  userIsUploader
}: {
  description?: string;
  onDelete: () => void;
  onEditDone: (v: any) => void;
  linkId: number;
  timeStamp: number;
  title: string;
  uploader: { id: number; username: string };
  url: string;
  userCanEditThis: boolean;
  userIsUploader: boolean;
}) {
  const canDelete = useKeyContext((v) => v.myState.canDelete);
  const canEdit = useKeyContext((v) => v.myState.canEdit);
  const onSetIsEditing = useContentContext((v) => v.actions.onSetIsEditing);
  const { isEditing, maxRecommenderLevel, recommendations, editedAt, isAiPolished } =
    useContentState({
      contentType: 'url',
      contentId: linkId
    });

  // a higher-level recommender locks Edit and Delete for lower moderators;
  // the uploader always keeps them
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'url',
    maxRecommenderLevel,
    recommendations,
    viewerIsOwner: userIsUploader
  });
  const editButtonShown =
    !protectedByRecommender && (userIsUploader || userCanEditThis);

  const editMenuItems = useMemo(() => {
    if (protectedByRecommender) return [];
    const items = [];
    if (userIsUploader || canEdit) {
      items.push({
        label: (
          <>
            <Icon icon="pencil-alt" />
            <span style={{ marginLeft: '1rem' }}>{editLabel}</span>
          </>
        ),
        onClick: () =>
          onSetIsEditing({
            contentId: linkId,
            contentType: 'url',
            isEditing: true
          })
      });
    }
    if (userIsUploader || canDelete) {
      items.push({
        label: (
          <>
            <Icon icon="trash-alt" />
            <span style={{ marginLeft: '1rem' }}>{deleteLabel}</span>
          </>
        ),
        onClick: onDelete
      });
    }
    return items;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canDelete, canEdit, linkId, protectedByRecommender, userIsUploader]);

  if (isEditing) {
    return (
      <div style={{ padding: '1.6rem 1.4rem 0' }}>
        <ContentEditor
          contentId={linkId}
          contentType="url"
          content={url}
          title={title}
          description={description || ''}
          disabled={protectedByRecommender}
          onDismiss={() =>
            onSetIsEditing({ contentId: linkId, contentType: 'url', isEditing: false })
          }
          onEditContent={onEditDone}
        />
        {protectedByRecommender && <RecommenderProtectionNotice />}
      </div>
    );
  }

  return (
    <div style={{ position: 'relative', padding: '1.6rem 1.4rem 0 1.4rem' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: '1rem',
          width: '100%'
        }}
      >
        <div
          style={{
            flex: '1 1 auto',
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '0.45rem'
          }}
        >
          <h2
            className={css`
              margin: 0;
              font-size: 2.1rem;
              font-weight: 800;
              line-height: 1.25;
              letter-spacing: -0.015em;
              color: #0f172a;
              word-break: break-word;
            `}
          >
            {title}
            <PagePin />
          </h2>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              flexWrap: 'wrap',
              color: '#64748b'
            }}
          >
            <small style={{ fontSize: '1.3rem' }}>
              {addedByLabel} <UsernameText user={uploader} /> (
              {timeSince(timeStamp)})
            </small>
            <ReadAloudButton
              text={description || ''}
              contentKey={`url-${linkId}-description`}
              voice={assistantVoiceForUserId(uploader?.id)}
            />
          </div>
        </div>
        {editButtonShown && (
          <DropdownButton
            icon="ellipsis-h"
            style={{ display: 'inline-flex', flexShrink: 0 }}
            menuProps={editMenuItems}
          />
        )}
      </div>
      <div
        style={{
          marginTop: '2rem',
          whiteSpace: 'pre-wrap',
          overflowWrap: 'break-word',
          wordBreak: 'break-word'
        }}
      >
        <RichText contentType="url" contentId={linkId} maxLines={20}>
          {description || ''}
        </RichText>
      </div>
      <WritingProvenanceBadge
        contentType="url"
        contentId={linkId}
        editedAt={editedAt}
        isAiPolished={isAiPolished}
      />
    </div>
  );
}
