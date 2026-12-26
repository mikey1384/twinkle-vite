import React from 'react';
import { css } from '@emotion/css';
import { cloudFrontURL } from '~/constants/defaultValues';
import AvatarFrame from './AvatarFrame';
import { frameArtFor, useLook } from './looks';
import { choiceClass, useSavePictureSettings } from './PictureChoice';

const STYLES = [
  { id: 'match', label: 'Match my picture' },
  { id: 'painted', label: 'Painted' },
  { id: 'pixel', label: 'Pixel' }
] as const;

// How the member's XP frame is drawn, each shown on their own picture. Saved at
// once, apart from which frame they wear.
export default function FrameStyleChoice({
  userId,
  photoUrl
}: {
  userId: number;
  photoUrl?: string;
}) {
  const look = useLook(userId);
  const { saving, error, save } = useSavePictureSettings(userId);
  // No frame on them (off, or none earned), or an API without the setting
  if (!look?.frame || !look.frameStyle) return null;
  const { frame } = look;
  const chosen =
    STYLES.find(({ id }) => id === look.frameStyle)?.id || 'match';
  const avatarShown = !photoUrl || look.shows === 'avatar';
  const avatarUrl = look.picture
    ? `${cloudFrontURL}${look.picture}`
    : '/img/default-avatar-4.png';

  return (
    <div className={choiceClass}>
      <fieldset>
        <legend>Frame style</legend>
        {STYLES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={chosen === id}
            // Not really disabled: that would drop the keyboard focus.
            aria-disabled={saving}
            onClick={() => !saving && chosen !== id && save({ frameStyle: id })}
          >
            <span className={sampleClass}>
              <img alt="" src={avatarShown ? avatarUrl : photoUrl} />
              <AvatarFrame frame={frame} art={frameArtFor(id, avatarShown)} />
            </span>
            {label}
          </button>
        ))}
      </fieldset>
      <small>
        Match gives a photo a painted frame and an avatar a pixel frame.
      </small>
      <p role="status">{error}</p>
    </div>
  );
}

const sampleClass = css`
  container-type: size;
  position: relative;
  width: 6.4rem;
  height: 6.4rem;
  margin: 2rem 0 1.4rem;
  > img:first-child {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
  }
`;
