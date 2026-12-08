import React, { useMemo, useState } from 'react';
import Icon from '~/components/Icon';
import ConfirmModal from '~/components/Modals/ConfirmModal';
import { css } from '@emotion/css';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { Color, borderRadius, innerBorderRadius } from '~/constants/css';
import { useAppContext, useContentContext } from '~/contexts';
import { useRoleColor } from '~/theme/hooks/useRoleColor';
import { getCanonicalDeletedProfilePicture } from '~/helpers/profileCanonicalState';

const width = 25;

export default function ArchivedPicture({
  onSelect,
  picture,
  selectedPictureIds,
  style,
  onDeleteArchivedPicture
}: {
  onSelect: (id: number) => any;
  picture: { id: number; src: string };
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
      {!isSelected && (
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
      {confirmModalShown && (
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
    const data = await deleteArchivedPicture(picture.id);
    const canonicalDeletion = getCanonicalDeletedProfilePicture(data);
    onDeleteContent({ contentId: canonicalDeletion.pictureId, contentType: 'picture' });
    onDeleteArchivedPicture(canonicalDeletion.pictureId);
  }
}
