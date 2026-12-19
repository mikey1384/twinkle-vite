import { getPictureGridClass } from '../grid';
import React, { useMemo } from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Picture from './Picture';
import { objectify } from '~/helpers';

interface Picture {
  id: number | string;
  src: string;
}

interface MoveParams {
  sourceId: number | string;
  targetId: number | string;
}

export default function ReorderInterface({
  pictures,
  reorderedPictureIds,
  onSetReorderedPictureIds
}: {
  pictures: Picture[];
  reorderedPictureIds: (number | string)[];
  onSetReorderedPictureIds: (ids: (number | string)[]) => void;
}) {
  const pictureObj = useMemo(() => {
    return objectify(pictures);
  }, [pictures]);

  const orderedPictures = reorderedPictureIds
    .map((pictureId) => {
      const picture = pictureObj[pictureId];
      if (!picture) {
        console.error(`Picture with id ${pictureId} not found`);
        return null;
      }
      return { pictureId, picture };
    })
    .filter(
      (entry): entry is { pictureId: number | string; picture: Picture } =>
        Boolean(entry)
    );

  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Pictures/ReorderInterface/index">
      <div className={getPictureGridClass(orderedPictures.length)}>
        {orderedPictures.map(({ pictureId, picture }) => (
          <Picture key={pictureId} picture={picture} onMove={handleMove} />
        ))}
      </div>
    </ErrorBoundary>
  );

  function handleMove({ sourceId, targetId }: MoveParams) {
    try {
      const sourceIndex = reorderedPictureIds.indexOf(sourceId);
      const targetIndex = reorderedPictureIds.indexOf(targetId);

      if (sourceIndex === -1 || targetIndex === -1) {
        console.error('Invalid source or target ID in drag and drop operation');
        return;
      }

      const newReorderedPictureIds = [...reorderedPictureIds];
      newReorderedPictureIds.splice(sourceIndex, 1);
      newReorderedPictureIds.splice(targetIndex, 0, sourceId);
      onSetReorderedPictureIds(newReorderedPictureIds);
    } catch (error) {
      console.error('Error during picture reordering:', error);
    }
  }
}
