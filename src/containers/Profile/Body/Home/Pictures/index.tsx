import React, { useEffect, useMemo, useState } from 'react';
import SectionPanel from '~/components/SectionPanel';
import Button from '~/components/Button';
import DropdownButton from '~/components/Buttons/DropdownButton';
import Frame from './Frame';
import Icon from '~/components/Icon';
import DeleteInterface from './DeleteInterface';
import AddPictureModal from './AddPictureModal';
import { useAppContext, useKeyContext } from '~/contexts';
import { getPictureGridClass } from './grid';
import ErrorBoundary from '~/components/ErrorBoundary';
import ReorderInterface from './ReorderInterface';
import NoPictures from './NoPictures';
import { getCanonicalProfilePictureState } from '~/helpers/profileCanonicalState';
const addPictureLabel = 'Add Picture';
const deleteLabel = 'Delete';
const deletePicturesLabel = 'Delete Pictures';
const picturesLabel = 'Pictures';
const reorderLabel = 'Reorder';
const reorderPicturesByDraggingLabel = 'Reorder Pictures by Dragging Them';

export default function Pictures({
  numPics,
  profileId,
  pictures,
  counts,
  selectedTheme
}: {
  numPics: number;
  profileId: number;
  pictures: any[];
  counts?: Record<
    number,
    { likes: number; comments: number; recommendations: number }
  >;
  selectedTheme: string;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const banned = useKeyContext((v) => v.myState.banned);
  const [expanded, setExpanded] = useState(false);
  const [saveDisabled, setSaveDisabled] = useState(false);
  const [addPictureModalShown, setAddPictureModalShown] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);
  const [deleteMode, setDeleteMode] = useState(false);
  const [reorderedPictureIds, setReorderedPictureIds] = useState<number[]>([]);
  const [remainingPictures, setRemainingPictures] = useState(pictures || []);
  const deleteProfilePictures = useAppContext(
    (v) => v.requestHelpers.deleteProfilePictures
  );
  const reorderProfilePictures = useAppContext(
    (v) => v.requestHelpers.reorderProfilePictures
  );
  const updateUserPictures = useAppContext(
    (v) => v.requestHelpers.updateUserPictures
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const addPictureButtonDisabled = useMemo(() => {
    return pictures.length >= numPics;
  }, [numPics, pictures]);

  useEffect(() => {
    setReorderedPictureIds(pictures.map((picture) => Number(picture.id)));
    setRemainingPictures(pictures);
  }, [pictures]);

  const menuButtons = useMemo(() => {
    if (userId !== profileId || !pictures) return null;
    return deleteMode || reorderMode ? (
      <div style={{ display: 'flex' }}>
        <Button color="vantaBlack" variant="ghost" onClick={handleCancel}>
          Cancel
        </Button>
        <Button
          loading={saveDisabled}
          variant="soft"
          tone="raised"
          disabled={saveDisabled}
          style={{ marginLeft: '1rem' }}
          onClick={handleConfirm}
        >
          Save
        </Button>
      </div>
    ) : (
      <div style={{ display: 'flex' }}>
        <Button
          disabled={addPictureButtonDisabled}
          color="darkerGray"
          variant="solid"
          tone="raised"
          onClick={() => setAddPictureModalShown(true)}
        >
          <Icon icon="plus" />
          <span style={{ marginLeft: '0.7rem' }}>
            {addPictureLabel} ({pictures.length}/{numPics})
          </span>
        </Button>
        <DropdownButton
          variant="solid"
          tone="raised"
          icon="ellipsis-h"
          color="darkerGray"
          style={{ marginLeft: '1rem' }}
          menuProps={[
            ...(pictures.length > 1
              ? [
                  {
                    label: (
                      <>
                        <Icon icon="sort" />
                        <span style={{ marginLeft: '1rem' }}>
                          {reorderLabel}
                        </span>
                      </>
                    ),
                    onClick: () => setReorderMode(true)
                  }
                ]
              : []),
            {
              label: (
                <>
                  <Icon icon="trash-alt" />
                  <span style={{ marginLeft: '1rem' }}>{deleteLabel}</span>
                </>
              ),
              onClick: () => setDeleteMode(true)
            }
          ]}
        />
      </div>
    );

    function handleCancel() {
      if (deleteMode) {
        handlePictureDeleteCancel();
      } else {
        handlePictureReorderCancel();
      }
    }

    function handlePictureDeleteCancel() {
      setDeleteMode(false);
      setRemainingPictures(pictures);
    }

    function handlePictureReorderCancel() {
      setReorderMode(false);
      setReorderedPictureIds(pictures.map((picture) => Number(picture.id)));
    }

    function handleConfirm() {
      if (deleteMode) {
        handlePictureDeleteConfirm();
      } else {
        handlePictureReorderConfirm();
      }
    }

    async function handlePictureDeleteConfirm() {
      setSaveDisabled(true);
      try {
        const data = await deleteProfilePictures(remainingPictures);
        const canonicalState = getCanonicalProfilePictureState(data);
        onSetUserState({
          userId: canonicalState.userId,
          newState: { pictures: canonicalState.pictures }
        });
        setDeleteMode(false);
      } catch (error) {
        console.error('Failed to delete profile pictures:', error);
      } finally {
        setSaveDisabled(false);
      }
    }

    async function handlePictureReorderConfirm() {
      setSaveDisabled(true);
      try {
        const data = await reorderProfilePictures(reorderedPictureIds);
        const canonicalState = getCanonicalProfilePictureState(data);
        onSetUserState({
          userId: canonicalState.userId,
          newState: { pictures: canonicalState.pictures }
        });
        setReorderMode(false);
      } catch (error) {
        console.error('Failed to reorder profile pictures:', error);
      } finally {
        setSaveDisabled(false);
      }
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    deleteMode,
    userId,
    profileId,
    reorderMode,
    numPics,
    pictures,
    remainingPictures,
    reorderedPictureIds,
    saveDisabled
  ]);

  if (profileId !== userId && (!pictures || pictures.length === 0)) {
    return null;
  }

  const displayedPictures = expanded ? pictures : pictures.slice(0, 8);

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Pictures/index">
      {pictures && pictures.length > 0 ? (
        <SectionPanel
          elevated
          button={menuButtons}
          customColorTheme={selectedTheme}
          loaded
          title={
            deleteMode
              ? deletePicturesLabel
              : reorderMode
                ? reorderPicturesByDraggingLabel
                : picturesLabel
          }
        >
          <div>
            {deleteMode ? (
              <DeleteInterface
                remainingPictures={remainingPictures}
                onSetRemainingPictures={setRemainingPictures}
              />
            ) : reorderMode ? (
              <ReorderInterface
                reorderedPictureIds={reorderedPictureIds}
                pictures={pictures}
                onSetReorderedPictureIds={(pictureIds: (string | number)[]) =>
                  setReorderedPictureIds(
                    pictureIds.map((pictureId) => Number(pictureId))
                  )
                }
              />
            ) : (
              <>
                <div className={getPictureGridClass(displayedPictures.length)}>
                  {displayedPictures.map((picture) => (
                    <Frame
                      key={picture.id}
                      picture={picture}
                      counts={counts?.[picture.id]}
                      userIsUploader={profileId === userId}
                      onUpdatePictureCaption={handleUpdatePictureCaption}
                    />
                  ))}
                </div>
                {pictures.length > 8 && (
                  <Button
                    variant="outline"
                    aria-expanded={expanded}
                    style={{ width: '100%', marginTop: 12 }}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded
                      ? 'Show fewer pictures'
                      : `Show all ${pictures.length} pictures`}
                  </Button>
                )}
              </>
            )}
          </div>
        </SectionPanel>
      ) : (
        <NoPictures
          onAddButtonClick={() => setAddPictureModalShown(true)}
          profileId={profileId}
          numPics={numPics}
        />
      )}
      {addPictureModalShown && (
        <AddPictureModal
          onHide={() => setAddPictureModalShown(false)}
          onConfirm={handleAddPictures}
          currentPictures={pictures}
          maxNumSelectable={numPics - pictures.length}
        />
      )}
    </ErrorBoundary>
  );

  async function handleAddPictures({
    selectedPictureIds
  }: {
    selectedPictureIds: number[];
  }) {
    if (banned?.posting) {
      return false;
    }
    const data = await updateUserPictures([
      ...selectedPictureIds,
      ...pictures.map((picture) => Number(picture.id))
    ]);
    const canonicalState = getCanonicalProfilePictureState(data);
    onSetUserState({
      userId: canonicalState.userId,
      newState: { pictures: canonicalState.pictures }
    });
    return true;
  }

  function handleUpdatePictureCaption(data: unknown) {
    const canonicalState = getCanonicalProfilePictureState(data);
    onSetUserState({
      userId: canonicalState.userId,
      newState: { pictures: canonicalState.pictures }
    });
  }
}
