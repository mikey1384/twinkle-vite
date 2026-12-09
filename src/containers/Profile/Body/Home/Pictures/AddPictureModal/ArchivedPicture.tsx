import React, { useMemo, useState } from 'react';
import Icon from '~/components/Icon';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { css } from '@emotion/css';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { Color, borderRadius, innerBorderRadius } from '~/constants/css';
import { useAppContext, useContentContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { getCanonicalDeletedProfilePicture } from '~/helpers/profileCanonicalState';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';
import RecommenderProtectionNotice from '~/components/RecommenderProtectionNotice';
import { describeContentMutationError } from '~/helpers/contentPermissions';

const width = 25;

export default function ArchivedPicture({
  onSelect,
  picture,
  selectedPictureIds,
  style,
  onDeleteArchivedPicture
}: {
  onSelect: (id: number) => any;
  picture: { id: number; src: string; maxRecommenderLevel?: number };
  selectedPictureIds: number[];
  style?: React.CSSProperties;
  onDeleteArchivedPicture: (id: number) => any;
}) {
  const itemSelectedRole = useRoleColor('itemSelected', {
    fallback: 'logoBlue'
  });
  const itemSelectedColor = itemSelectedRole.colorKey || 'logoBlue';
  const itemSelectedOpacity = itemSelectedRole.defaultOpacity ?? 0.8;
  const onDeleteContent = useContentContext((v) => v.actions.onDeleteContent);
  const deleteArchivedPicture = useAppContext(
    (v) => v.requestHelpers.deleteArchivedPicture
  );
  const imageUrl = galleryPictureUrl(picture?.src);
  const [confirmModalShown, setConfirmModalShown] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  // the archive row's level, then live state: a higher-level recommender
  // rules out permanent deletion (selecting it for the gallery still works)
  const {
    maxRecommenderLevel: liveMaxRecommenderLevel,
    recommendations
  } = useContentState({ contentType: 'picture', contentId: picture.id });
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'picture',
    maxRecommenderLevel: liveMaxRecommenderLevel ?? picture.maxRecommenderLevel,
    recommendations,
    // the archive lists only the signed-in member's own pictures
    viewerIsOwner: true
  });
  const isSelected = useMemo(
    () => selectedPictureIds.includes(picture.id),
    [picture.id, selectedPictureIds]
  );

  return (
    <div
      className={css`
        background: #fff;
        position: relative;
        width: CALC(${width}% - 2rem);
        padding-bottom: CALC(${width}% - 2rem - 2px);
      `}
      style={{
        ...style,
        borderRadius,
        boxShadow: isSelected
          ? `0 0 5px ${Color[itemSelectedColor](itemSelectedOpacity)}`
          : '',
        border: isSelected
          ? `5px solid ${Color[itemSelectedColor](itemSelectedOpacity)}`
          : '1px solid var(--ui-border)'
      }}
    >
      <img
        loading="lazy"
        onClick={() => onSelect(picture.id)}
        style={{
          borderRadius: isSelected ? 0 : innerBorderRadius,
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          objectPosition: 'center'
        }}
        src={imageUrl}
      />
      {!isSelected && !protectedByRecommender && (
        <div
          onClick={() => setConfirmModalShown(true)}
          style={{
            cursor: 'pointer',
            position: 'absolute',
            width: 'CALC(2rem + 8px)',
            height: 'CALC(2rem + 8px)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            top: 3,
            right: 3,
            background: Color.black(),
            borderRadius: '50%'
          }}
        >
          <Icon style={{ color: '#fff', fontSize: '2rem' }} icon="times" />
        </div>
      )}
      {deleteError && (
        <RecommenderProtectionNotice
          message={deleteError}
          style={{
            position: 'absolute',
            left: 4,
            right: 4,
            bottom: 4,
            margin: 0,
            fontSize: '1.1rem'
          }}
        />
      )}
      {confirmModalShown && !protectedByRecommender && (
        <ConfirmModal
          modalOverModal
          onHide={() => setConfirmModalShown(false)}
          title="Permanently Delete Picture"
          onConfirm={handleImageDelete}
        />
      )}
    </div>
  );

  async function handleImageDelete() {
    if (protectedByRecommender) {
      setConfirmModalShown(false);
      return;
    }
    setDeleteError('');
    let data;
    try {
      data = await deleteArchivedPicture(picture.id);
    } catch (error) {
      console.error(error);
      setConfirmModalShown(false);
      setDeleteError(
        describeContentMutationError(
          error,
          'Could not delete this picture. Please try again.'
        )
      );
      return;
    }
    const canonicalDeletion = getCanonicalDeletedProfilePicture(data);
    onDeleteContent({ contentId: canonicalDeletion.pictureId, contentType: 'picture' });
    onDeleteArchivedPicture(canonicalDeletion.pictureId);
  }
}
