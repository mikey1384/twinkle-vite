import React, { useState } from 'react';
import ImageModal from '~/components/Modals/ImageModal';
import { borderRadius, innerBorderRadius } from '~/constants/css';
import { Link } from 'react-router-dom';
import { galleryPictureUrl } from '~/helpers/profileGalleryPicture';
import { getPlainPreviewText } from '~/helpers/stringHelpers';
import { css } from '@emotion/css';
import { useAppContext, useContentContext } from '~/contexts';
import { useContentState } from '~/helpers/hooks';
import useRecommenderProtection from '~/helpers/hooks/useRecommenderProtection';

export default function Frame({
  counts,
  onUpdatePictureCaption,
  picture,
  userIsUploader
}: {
  counts?: { likes: number; comments: number; recommendations: number };
  onUpdatePictureCaption: (arg0: any) => any;
  picture: any;
  userIsUploader: boolean;
}) {
  const onSetContentState = useContentContext(
    (v) => v.actions.onSetContentState
  );
  const updateUserPictureCaption = useAppContext(
    (v) => v.requestHelpers.updateUserPictureCaption
  );
  const imageUrl = galleryPictureUrl(picture?.src);
  const captionText = getPlainPreviewText(picture?.caption);
  const [imageModalShown, setImageModalShown] = useState(false);
  // the gallery row's level on first paint, then the picture post's live
  // recommendation state: a higher-level recommender locks the caption
  const {
    maxRecommenderLevel: liveMaxRecommenderLevel,
    recommendations
  } = useContentState({ contentType: 'picture', contentId: picture?.id });
  const protectedByRecommender = useRecommenderProtection({
    contentType: 'picture',
    maxRecommenderLevel:
      liveMaxRecommenderLevel ?? picture?.maxRecommenderLevel,
    recommendations,
    viewerIsOwner: userIsUploader
  });
  const canEditCaption = userIsUploader && !protectedByRecommender;
  return (
    <div
      className={css`
        background: #fff;
        position: relative;
        border: 1px solid var(--ui-border);
        border-radius: ${borderRadius};
        width: 100%;
        aspect-ratio: 4 / 3;
        overflow: hidden;
        .stats,
        .edit {
          position: absolute;
          border-radius: 20px;
          background: #fff;
          padding: 3px 7px;
          color: #334155;
          font:
            650 11px/1.4 Inter,
            sans-serif;
        }
        .stats {
          bottom: 6px;
          left: 6px;
          pointer-events: none;
        }
        .edit {
          right: 6px;
          top: 6px;
          border: 1px solid #e2e8f0;
          cursor: pointer;
        }
      `}
    >
      {imageUrl && (
        <Link
          to={`/pictures/${picture.id}`}
          aria-label={captionText || 'View gallery picture'}
          style={{
            position: 'absolute',
            inset: 0,
            padding: 0,
            border: 0,
            background: 'transparent'
          }}
        >
          <img
            alt={captionText || 'Gallery picture'}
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
        </Link>
      )}
      {counts && (
        <span
          className="stats"
          aria-label={`${counts.likes} likes, ${counts.comments} comments, ${counts.recommendations} recommendations`}
        >
          ♥ {counts.likes} · 💬 {counts.comments} · ★ {counts.recommendations}
        </span>
      )}
      {canEditCaption && (
        <button
          className="edit"
          aria-label="Edit picture caption"
          onClick={() => setImageModalShown(true)}
        >
          Edit
        </button>
      )}
      {imageModalShown && (
        <ImageModal
          extraActions={
            <Link to={`/pictures/${picture.id}`}>View post &amp; comments</Link>
          }
          hasCaption
          caption={picture?.caption}
          editedAt={picture.editedAt}
          isAiPolished={picture.isAiPolished}
          downloadable={false}
          src={imageUrl}
          userIsUploader={canEditCaption}
          onEditCaption={handleEditCaption}
          onHide={() => setImageModalShown(false)}
        />
      )}
    </div>
  );

  async function handleEditCaption(text: string, polishOriginal?: string) {
    if (!canEditCaption) return;
    const data = await updateUserPictureCaption({
      caption: text,
      polishOriginal,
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
        newState: { caption: saved.caption, editedAt: saved.editedAt, isAiPolished: saved.isAiPolished }
      });
  }
}
