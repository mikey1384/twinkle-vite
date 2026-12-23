import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Icon from '~/components/Icon';
import { TactileActionButton } from '~/components/ContentActions';
import { useKeyContext } from '~/contexts';

export default function NoPictures({
  numPics,
  onAddButtonClick,
  profileId
}: {
  numPics: number;
  onAddButtonClick: () => void;
  profileId: number;
}) {
  const userId = useKeyContext((v) => v.myState.userId);

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Pictures/NoPictures/index">
      {profileId === userId && numPics > 0 ? (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            lineHeight: 2,
            marginTop: '2rem',
            marginBottom: '2rem'
          }}
        >
          <TactileActionButton onClick={onAddButtonClick}>
            <Icon icon="plus" />
            <span>Add Pictures</span>
          </TactileActionButton>
        </div>
      ) : null}
    </ErrorBoundary>
  );
}
