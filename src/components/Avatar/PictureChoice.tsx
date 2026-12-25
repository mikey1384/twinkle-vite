import React, { useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { cloudFrontURL } from '~/constants/defaultValues';
import { mobileMaxWidth } from '~/constants/css';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { setLook, useLook } from './looks';
import { switchClass } from './switchClass';

const DEFAULT_AVATAR_URL = '/img/default-avatar-4.png';

// What a member's own profile picture shows everyone: their photo or their
// avatar. Saved at once, and the photo itself is never changed.
export default function PictureChoice({
  userId,
  photoUrl
}: {
  userId: number;
  // The whole address. Without a photo there is nothing to choose.
  photoUrl?: string;
}) {
  const saveAvatarShown = useAppContext(
    (v) => v.requestHelpers.saveAvatarShown
  );
  const look = useLook(userId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // An API without the setting doesn't send it.
  if (!photoUrl || !look?.shows) return null;
  const { shows, hover } = look;
  const avatarUrl = look.picture
    ? `${cloudFrontURL}${look.picture}`
    : DEFAULT_AVATAR_URL;

  return (
    <div className={choiceClass}>
      <fieldset>
        <legend>My picture shows</legend>
        {(['photo', 'avatar'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={shows === option}
            disabled={saving}
            onClick={() => shows !== option && save({ shows: option })}
          >
            <img alt="" src={option === 'photo' ? photoUrl : avatarUrl} />
            {option === 'photo' ? 'My photo' : 'My avatar'}
          </button>
        ))}
      </fieldset>
      {shows === 'photo' && (
        <button
          type="button"
          role="switch"
          aria-checked={!!hover}
          disabled={saving}
          className={switchClass}
          onClick={() => save({ hover: !hover })}
        >
          <span>
            <strong>Show my avatar when people hover over my photo</strong>
            <small>
              Works with a mouse. Phones and tablets always show your photo.
            </small>
          </span>
          <i aria-hidden="true" data-on={!!hover} />
        </button>
      )}
      <p role="status">{error}</p>
    </div>
  );

  async function save(change: { shows?: 'photo' | 'avatar'; hover?: boolean }) {
    setSaving(true);
    setError('');
    try {
      const saved = await saveAvatarShown({ userId, ...change });
      setLook(userId, { shows: saved.shows, hover: saved.hover });
    } catch (saveError: any) {
      setError(
        isAccountChangedError(saveError)
          ? 'Another account is signed in now. Reload the page.'
          : (!saveError?.isTransportError && saveError?.message) ||
              'Your picture wasn’t changed. Try again.'
      );
    } finally {
      setSaving(false);
    }
  }
}

const choiceClass = css`
  display: grid;
  gap: 1rem;
  width: 100%;
  text-align: left;
  fieldset {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.8rem;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 0.8rem;
    padding: 0;
    font-size: 1.3rem;
    font-weight: 700;
    color: #1e293b;
  }
  fieldset button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
    padding: 1rem 0.6rem;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background: #fff;
    color: #1e293b;
    font-size: 1.25rem;
    font-weight: 600;
    cursor: pointer;
  }
  fieldset button[aria-pressed='true'] {
    border-color: #2563eb;
    box-shadow: inset 0 0 0 2px #2563eb;
    color: #1d4ed8;
  }
  fieldset button:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
  img {
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 50%;
    object-fit: cover;
  }
  p {
    margin: 0;
    font-size: 1.25rem;
    color: #b42318;
  }
  p:empty {
    display: none;
  }
  @media (max-width: ${mobileMaxWidth}) {
    fieldset button {
      font-size: 1.4rem;
    }
  }
`;
