import React, { useMemo, useState } from 'react';
import ImageModal from '~/components/Modals/ImageModal';
import { borderRadius, innerBorderRadius } from '~/constants/css';
import { Link } from 'react-router-dom';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { css } from '@emotion/css';
import { useAppContext, useContentContext } from '~/contexts';

export default function Frame({
  forCarousel,
  numPictures,
  onUpdatePictureCaption,
  picture,
  style,
  userIsUploader
}: {
  forCarousel?: boolean;
  numPictures: number;
  onUpdatePictureCaption: (arg0: any) => any;
  picture: any;
  style: React.CSSProperties;
  userIsUploader: boolean;
}) {
  const onSetContentState = useContentContext(
    (v) => v.actions.onSetContentState
  );
  const updateUserPictureCaption = useAppContext(
    (v) => v.requestHelpers.updateUserPictureCaption
  );
  const imageUrl = galleryPictureUrl(picture?.src);
  const [imageModalShown, setImageModalShown] = useState(false);
  const width = useMemo(() => Math.min(100 / numPictures, 33), [numPictures]);
  const frameWidth = useMemo(
    () => (forCarousel ? 100 : width),
    [forCarousel, width]
  );

  return (
    <div
      style={style}
      className={css`
        background: #fff;
        position: relative;
        border: 1px solid var(--ui-border);
        border-radius: ${borderRadius};
        width: ${frameWidth}%;
        height: CALC(${frameWidth}% - 2px);
        padding-bottom: CALC(${frameWidth}% - ${numPictures}px);
      `}
    >
      {imageUrl && (
        <button
          type="button"
          aria-label={picture.caption || 'View gallery picture'}
          onClick={() => setImageModalShown(true)}
          style={{
            position: 'absolute',
            inset: 0,
            padding: 0,
            border: 0,
            background: 'transparent'
          }}
        >
          <img
            alt={picture.caption || 'Gallery picture'}
            loading="lazy"
            draggable={false}
            style={{
              cursor: 'pointer',
              borderRadius: innerBorderRadius,
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              right: 0,
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center'
            }}
            src={imageUrl}
          />
        </button>
      )}
      {imageModalShown && (
        <ImageModal
          extraActions={
            <Link to={`/pictures/${picture.id}`}>View post &amp; comments</Link>
          }
          hasCaption
          caption={picture?.caption}
          downloadable={false}
          src={imageUrl}
          userIsUploader={userIsUploader}
          onEditCaption={handleEditCaption}
          onHide={() => setImageModalShown(false)}
        />
      )}
    </div>
  );

  async function handleEditCaption(text: string) {
    const data = await updateUserPictureCaption({
      caption: text,
      pictureId: picture.id
    });
    onUpdatePictureCaption(data);
    const saved = data.pictures.find(
      (p: { id: number }) => p.id === picture.id
    );
    if (saved)
      onSetContentState({
        contentType: 'picture',
        contentId: picture.id,
        newState: { caption: saved.caption }
      });
  }
}
