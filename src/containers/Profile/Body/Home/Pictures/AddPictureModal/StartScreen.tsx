import React, { useState } from 'react';
import {
  getTactileActionClass,
  TactileActionButton
} from '~/components/ContentActions';
import Icon from '~/components/Icon';
import AlertModal from '~/components/Modals/AlertModal';
import ErrorBoundary from '~/components/ErrorBoundary';
import ImageEditModal from '~/components/Modals/ImageEditModal';
import { useAppContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { MAX_PROFILE_PIC_SIZE } from '~/constants/defaultValues';
import UploadButton from '~/components/Buttons/UploadButton';
import { getCanonicalProfilePictureState } from '~/helpers/profileCanonicalState';

const uploadLabel = `From your ${isMobile(navigator) ? 'device' : 'computer'}`;

export default function StartScreen({
  navigateTo,
  onHide
}: {
  navigateTo: (arg0: any) => any;
  onHide: () => any;
}) {
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const [alertModalShown, setAlertModalShown] = useState(false);
  const [imageEditModalShown, setImageEditModalShown] = useState(false);
  const [imageUri, setImageUri] = useState(null);

  return (
    <ErrorBoundary
      componentPath="Profile/Body/Home/Pictures/AddPictureModal/StartScreen/index"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: '1rem',
        width: '100%'
      }}
    >
      <UploadButton
        variant="composer"
        icon="upload"
        iconSize="1x"
        text={uploadLabel}
        aria-label={uploadLabel}
        accept="image/*"
        className={getTactileActionClass()}
        onFileSelect={handlePicture}
      />
      <TactileActionButton onClick={() => navigateTo('archive')}>
        <Icon icon="image" />
        <span>From your archive</span>
      </TactileActionButton>
      {alertModalShown && (
        <AlertModal
          title="Image is too large (limit: 10mb)"
          content="Please select a smaller image"
          onHide={() => setAlertModalShown(false)}
        />
      )}
      {imageEditModalShown && (
        <ImageEditModal
          hasDescription
          aspectFixed={false}
          imageUri={imageUri}
          onEditDone={handleImageEditDone}
          onHide={() => {
            setImageUri(null);
            setImageEditModalShown(false);
          }}
        />
      )}
    </ErrorBoundary>
  );

  function handleImageEditDone(data: unknown) {
    const canonicalState = getCanonicalProfilePictureState(data);
    onSetUserState({
      userId: canonicalState.userId,
      newState: { pictures: canonicalState.pictures }
    });
    onHide();
  }

  function handlePicture(file: File) {
    setImageEditModalShown(true);
    const reader = new FileReader();
    if (file.size / 1000 > MAX_PROFILE_PIC_SIZE) {
      return setAlertModalShown(true);
    }
    reader.onload = (upload: any) => {
      setImageUri(upload.target.result);
    };
    reader.readAsDataURL(file);
  }
}
