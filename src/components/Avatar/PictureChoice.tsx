import React, { useEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import { useAppContext } from '~/contexts';
import { cloudFrontURL } from '~/constants/defaultValues';
import { mobileMaxWidth } from '~/constants/css';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { useHoverAvatar } from './HoverAvatar';
import { setLook, useLook, type HoverEffect, type HoverTransition, type Look } from './looks';

const DEFAULT_AVATAR_URL = '/img/default-avatar-4.png';
const HOVER_NOTES: Record<HoverEffect, string> = {
  off: 'Your photo always stays.',
  stay: 'Your avatar shows while the mouse stays on your photo. Phones and tablets always show the photo.',
  peek: 'Your avatar shows for a moment, then your photo comes back. Phones and tablets always show the photo.'
};

const HOVER_CHOICES: Array<{ id: HoverEffect; label: string }> = [
  { id: 'off', label: 'Off' },
  { id: 'stay', label: 'Stay' },
  { id: 'peek', label: 'Quick peek' }
];
const TRANSITIONS: Array<{ id: HoverTransition; label: string }> = [
  { id: 'fade', label: 'Fade' },
  { id: 'flip', label: 'Flip' },
  { id: 'pixels', label: 'Pixels' }
];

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
  const look = useLook(userId);
  const { saving, error, save } = useSavePictureSettings(userId);
  // An API without the setting doesn't send it.
  if (!photoUrl || !look?.shows) return null;
  const { shows } = look;
  const hover = HOVER_CHOICES.find(({ id }) => id === look.hover)?.id || 'off';
  const hoverTransition =
    TRANSITIONS.find(({ id }) => id === look.hoverTransition)?.id || 'fade';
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
            // Not really disabled: that would drop the keyboard focus.
            aria-disabled={saving}
            onClick={() => !saving && shows !== option && save({ shows: option })}
          >
            <img alt="" src={option === 'photo' ? photoUrl : avatarUrl} />
            {option === 'photo' ? 'My photo' : 'My avatar'}
          </button>
        ))}
      </fieldset>
      {shows === 'photo' && (
        <>
          <fieldset>
            <legend>When someone hovers over my photo</legend>
            {HOVER_CHOICES.map(({ id, label }) => (
              <HoverButton
                key={id}
                effect={id}
                transition={hoverTransition}
                label={label}
                chosen={hover === id}
                photoUrl={photoUrl}
                avatarUrl={avatarUrl}
                onChoose={() => hover !== id && save({ hover: id })}
                disabled={saving}
              />
            ))}
          </fieldset>
          <small>
            {HOVER_NOTES[hover]}
          </small>
          {hover !== 'off' && (
            <fieldset>
              <legend>How it changes</legend>
              {TRANSITIONS.map(({ id, label }) => (
                <HoverButton
                  key={id}
                  effect={hover}
                  transition={id}
                  label={label}
                  chosen={hoverTransition === id}
                  photoUrl={photoUrl}
                  avatarUrl={avatarUrl}
                  onChoose={() =>
                    hoverTransition !== id && save({ hoverTransition: id })
                  }
                  disabled={saving}
                />
              ))}
            </fieldset>
          )}
        </>
      )}
      <p role="status">{error}</p>
    </div>
  );
}

// Plays its own effect on the member's own picture: under a mouse, or by a tap
// where there is none.
function HoverButton({
  effect,
  transition,
  label,
  chosen,
  photoUrl,
  avatarUrl,
  disabled,
  onChoose
}: {
  effect: HoverEffect;
  transition?: HoverTransition;
  label: string;
  chosen: boolean;
  photoUrl: string;
  avatarUrl: string;
  disabled: boolean;
  onChoose: () => void;
}) {
  const hoverAvatar = useHoverAvatar({
    effect,
    transition,
    photoUrl,
    avatarUrl
  });
  const usedMouse = useRef(false);
  // On a phone nothing else says the member moved on to another choice.
  const { stop } = hoverAvatar;
  useEffect(() => {
    if (!chosen && !disabled && !usedMouse.current) stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, disabled]);
  return (
    <button
      type="button"
      aria-pressed={chosen}
      // Not really disabled: that would drop the mouse leaving it.
      aria-disabled={disabled}
      onPointerDown={(event) => {
        usedMouse.current = event.pointerType === 'mouse';
      }}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'mouse') return;
        usedMouse.current = true;
        hoverAvatar.start();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') hoverAvatar.stop();
      }}
      onClick={(event) => {
        if (disabled) return;
        onChoose();
        // A mouse already plays it by resting there; a key press has no detail.
        if (usedMouse.current && event.detail) return;
        if (hoverAvatar.shown) hoverAvatar.stop();
        else hoverAvatar.start(0);
      }}
      onBlur={hoverAvatar.stop}
    >
      <span className="sample">
        <img
          alt=""
          src={photoUrl}
          style={hoverAvatar.photoHidden ? { opacity: 0 } : undefined}
        />
        {hoverAvatar.picture()}
      </span>
      {label}
    </button>
  );
}

export function useSavePictureSettings(userId: number) {
  const saveAvatarShown = useAppContext(
    (v) => v.requestHelpers.saveAvatarShown
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  return { saving, error, save };

  async function save(
    change: Pick<Look, 'shows' | 'hover' | 'hoverTransition' | 'frameStyle'>
  ) {
    setSaving(true);
    setError('');
    try {
      const saved = await saveAvatarShown({ userId, ...change });
      // Only what this save changed: another one may still be on its way.
      setLook(
        userId,
        Object.fromEntries(
          Object.keys(change).map((key) => [key, saved[key]])
        )
      );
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

export const choiceClass = css`
  display: grid;
  gap: 1rem;
  width: 100%;
  text-align: left;
  fieldset {
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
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
  .sample {
    position: relative;
    overflow: hidden;
    width: 5.6rem;
    height: 5.6rem;
    border-radius: 50%;
    isolation: isolate;
  }
  small {
    font-size: 1.3rem;
    line-height: 1.4;
    color: #475569;
  }
  fieldset button > img,
  .sample > img:first-child {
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
