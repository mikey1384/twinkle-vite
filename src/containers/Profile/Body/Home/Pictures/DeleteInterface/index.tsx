import { pictureGrid } from '../grid';
import React from 'react';
import ErrorBoundary from '~/components/ErrorBoundary';
import Picture from './Picture';

export default function DeleteInterface({
  remainingPictures,
  onSetRemainingPictures
}: {
  remainingPictures: any[];
  onSetRemainingPictures: (arg0: any) => any;
}) {
  return (
    <ErrorBoundary componentPath="Profile/Body/Home/Pictures/DeleteInterface/index">
      <div className={pictureGrid}>
        {remainingPictures.length === 0 ? (
          <div style={{ fontSize: '2rem' }}>No Pictures</div>
        ) : (
          remainingPictures.map((picture) => (
            <Picture
              key={picture.id}
              onDelete={(pictureId) =>
                onSetRemainingPictures((pictures: { id: number }[]) =>
                  pictures.filter((picture) => picture.id !== pictureId)
                )
              }
              picture={picture}
            />
          ))
        )}
      </div>
    </ErrorBoundary>
  );
}
