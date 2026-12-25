import React, {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { css, cx } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Loading from '~/components/Loading';
import ProfilePic from '~/components/ProfilePic';
import { useAppContext } from '~/contexts';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { importWithRecovery } from '~/helpers/lazyImportHelpers';
import { mobileMaxWidth } from '~/constants/css';
import { profileThemeLabel } from '~/constants/profileThemes';
import AvatarCanvas from './AvatarCanvas';
import { setLook } from './looks';
import {
  AVATAR_FRAMES,
  BACKGROUNDS,
  BEARDS,
  CLOTH_COLORS,
  COVERED_HAIR,
  DEFAULT_AVATAR,
  EXTRAS,
  EYE_COLORS,
  EYES,
  findDesignProblem,
  findOption,
  FIXED_COLOR_OUTFITS,
  formatXP,
  GLASSES,
  GLASSES_COLORS,
  GOLD_TRIM_XP,
  HAIR_COLORS,
  HAIRS,
  MOUTHS,
  OUTFITS,
  readDesign,
  SKINS,
  type AvatarDesign,
  type AvatarOption,
  type FrameChoice,
  type FrameKey
} from './catalog';

const SatchelModal = lazy(() =>
  importWithRecovery(() => import('~/components/Satchel/SatchelModal'))
);

export interface MyAvatarState {
  design: AvatarDesign;
  picture: string | null;
  frameChoice: FrameChoice;
  frame: FrameKey | null;
  // false: XP frames are switched off for the whole site
  framesShown: boolean;
  twinkleXP: number;
  wardrobe: Array<{ itemSlug: string; owned: number; available: number }>;
}

type Tab = 'face' | 'hair' | 'clothes' | 'frame';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'face', label: 'Face' },
  { id: 'hair', label: 'Hair' },
  { id: 'clothes', label: 'Clothes' },
  { id: 'frame', label: 'XP frame' }
];
const HAIR_GROUPS = [...new Set(HAIRS.map((hair) => hair.group))];

export default function MyAvatarModal({
  userId,
  profilePicUrl,
  onHide
}: {
  userId: number;
  profilePicUrl?: string;
  onHide: () => void;
}) {
  const loadMyAvatar = useAppContext((v) => v.requestHelpers.loadMyAvatar);
  const saveMyAvatar = useAppContext((v) => v.requestHelpers.saveMyAvatar);
  const saveAvatarFrame = useAppContext(
    (v) => v.requestHelpers.saveAvatarFrame
  );
  const [saved, setSaved] = useState<MyAvatarState | null>(null);
  const [design, setDesign] = useState<AvatarDesign>({ ...DEFAULT_AVATAR });
  const [tab, setTab] = useState<Tab>('face');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [frameSaving, setFrameSaving] = useState(false);
  const [recipeSlug, setRecipeSlug] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // One change at a time: each answer carries the whole avatar, so an older one
  // must never land after a newer one.
  const busy = saving || frameSaving;
  const changesSent = useRef(0);
  // A load was asked for and its answer has not been shown yet.
  const loadWaiting = useRef(false);
  const choicesRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let active = true;
    load();
    async function load() {
      const sentBefore = changesSent.current;
      loadWaiting.current = true;
      try {
        const loaded = readState(await loadMyAvatar(userId));
        if (!active || sentBefore !== changesSent.current) return;
        loadWaiting.current = false;
        setLook(userId, { picture: loaded.picture, frame: loaded.frame });
        // Coming back from the Forge Bench keeps the look being tried on.
        setSaved((before) => {
          if (!before) setDesign(loaded.design);
          return loaded;
        });
      } catch (loadError: any) {
        if (!active || sentBefore !== changesSent.current) return;
        loadWaiting.current = false;
        // With an avatar already on screen, a failed refresh changes nothing.
        if (saved) return;
        setError(
          loadError?.code === 'AVATARS_OFF'
            ? loadError.message
            : failure(loadError, 'Your avatar didn’t load. Try again.', false)
        );
      }
    }
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  const xp = saved?.twinkleXP || 0;
  // A color for something not on (a covering, glasses, an outfit with its own
  // colors) is out of sight, so it never stands in the way of saving.
  const wanted = useMemo(() => {
    if (!saved) return design;
    const { coverColor, glassesColor, outfitColor } = saved.design;
    return {
      ...design,
      ...(!COVERED_HAIR.has(design.hair) && { coverColor }),
      ...(design.glasses === 'none' && { glassesColor }),
      ...(FIXED_COLOR_OUTFITS.has(design.outfit) && { outfitColor })
    };
  }, [design, saved]);
  const changed = useMemo(
    () =>
      saved
        ? (Object.keys(saved.design) as Array<keyof AvatarDesign>).some(
            (key) => saved.design[key] !== wanted[key]
          )
        : false,
    [saved, wanted]
  );
  // Everything can be tried on; this is what still has to be earned to save it.
  const blocker = useMemo(() => {
    if (!saved) return null;
    const problem = findDesignProblem(wanted, xp);
    if (problem) return { message: problem.message, recipe: null };
    for (const option of [
      findOption(OUTFITS, wanted.outfit),
      findOption(EXTRAS, wanted.extra)
    ]) {
      if (!option?.item || wearing(saved.design, option.item)) continue;
      const stock = saved.wardrobe.find((w) => w.itemSlug === option.item);
      if (!stock || stock.owned < 1)
        return {
          message: `You don’t have the ${option.label} yet. Craft it, or trade for one.`,
          recipe: `craft_${option.item}`
        };
      if (stock.available < 1)
        return {
          message: `Your ${option.label} is in an open trade offer.`,
          recipe: null
        };
    }
    return null;
  }, [saved, wanted, xp]);

  const frameOn = saved?.frameChoice !== 'off';
  const tabs = TABS.filter(({ id }) => id !== 'frame' || saved?.framesShown);
  const nextFrame = AVATAR_FRAMES.find((frame) => xp < frame.xp);

  return (
    <Modal
      modalKey="MyAvatar"
      isOpen
      size="lg"
      title="My avatar"
      onClose={onHide}
      footer={
        <div className={footerClass}>
          <div className={noticeClass} role="status">
            {error ? (
              <span className="error">{error}</span>
            ) : blocker ? (
              <>
                <span>{blocker.message}</span>
                {blocker.recipe && (
                  <Button
                    variant="soft"
                    color="logoBlue"
                    onClick={() => setRecipeSlug(blocker.recipe)}
                  >
                    <Icon icon="hammer" />
                    <span style={{ marginLeft: '0.6rem' }}>Open Forge Bench</span>
                  </Button>
                )}
              </>
            ) : justSaved && !changed ? (
              <span>
                {profilePicUrl
                  ? 'Saved. Your photo is still your picture.'
                  : 'Saved. Your avatar is your picture.'}
              </span>
            ) : null}
          </div>
          <Button variant="ghost" onClick={onHide}>
            Close
          </Button>
          <Button
            color="blue"
            variant="solid"
            disabled={!changed || !!blocker || busy}
            loading={saving}
            onClick={handleSave}
          >
            Save avatar
          </Button>
        </div>
      }
    >
      {!saved ? (
        error ? (
          <div style={{ padding: '3rem', textAlign: 'center' }}>
            <Button
              onClick={() => {
                setError('');
                setReloadKey((key) => key + 1);
              }}
            >
              Try again
            </Button>
          </div>
        ) : (
          <Loading />
        )
      ) : (
        <div className={layoutClass}>
          <aside className={previewClass}>
            <AvatarCanvas
              design={design}
              label="Your avatar"
              className={bigAvatarClass}
            />
            <div className={asSeenClass}>
              <div style={{ width: '8rem', flexShrink: 0 }}>
                <ProfilePic
                  avatarSwapShown
                  userId={userId}
                  profilePicUrl={profilePicUrl}
                  size="8rem"
                />
              </div>
              <p>
                {profilePicUrl
                  ? 'What everyone sees. Your avatar shows on hover, or with the small round button.'
                  : 'What everyone sees. With no photo, your saved avatar is your picture.'}
              </p>
            </div>
            {saved.framesShown && (
              <button
                type="button"
                role="switch"
                aria-checked={frameOn}
                disabled={busy}
                className={switchClass}
                onClick={() => handleFrame(frameOn ? 'off' : 'auto')}
              >
                <span>
                  <strong>XP frame on my picture</strong>
                  <small>
                    {frameOn
                      ? saved.frame
                        ? 'On. Everyone sees it.'
                        : `On. Your first frame comes at ${formatXP(AVATAR_FRAMES[0].xp)} XP.`
                      : 'Off. Nobody sees a frame on you.'}
                  </small>
                </span>
                <i aria-hidden="true" data-on={frameOn} />
              </button>
            )}
          </aside>
          <section ref={choicesRef} className={choicesClass}>
            <div className={tabsClass} role="tablist" aria-label="Avatar parts">
              {tabs.map(({ id, label }) => (
                <button
                  key={id}
                  id={`my-avatar-tab-${id}`}
                  type="button"
                  role="tab"
                  aria-selected={tab === id}
                  aria-controls="my-avatar-choices"
                  tabIndex={tab === id ? 0 : -1}
                  onClick={() => openTab(id)}
                  onKeyDown={handleTabKey}
                >
                  {label}
                </button>
              ))}
            </div>
            <div
              id="my-avatar-choices"
              role="tabpanel"
              aria-labelledby={`my-avatar-tab-${tab}`}
            >
            {tab === 'face' && (
              <>
                {swatches('Skin', 'skin', SKINS)}
                {pictures('Eyes', 'eyes', EYES, 'face')}
                {swatches('Eye color', 'eyeColor', EYE_COLORS)}
                {pictures('Mouth', 'mouth', MOUTHS, 'face')}
                {pictures('Beard', 'beard', BEARDS, 'face')}
                {pictures('Glasses', 'glasses', GLASSES, 'face')}
                {design.glasses !== 'none' && swatches('Glasses color', 'glassesColor', GLASSES_COLORS)}
                <div className={flagsClass}>
                  {flag('freckles', 'Freckles')}
                  {flag('hearingAid', 'Hearing aid')}
                </div>
              </>
            )}
            {tab === 'hair' && (
              <>
                {COVERED_HAIR.has(design.hair) && swatches('Covering color', 'coverColor', CLOTH_COLORS)}
                {/* Beards use it too, so it stays with a bald or covered head. */}
                {swatches('Hair color', 'hairColor', HAIR_COLORS)}
                {HAIR_GROUPS.map((group) => pictures(group!, 'hair', HAIRS.filter((hair) => hair.group === group)))}
              </>
            )}
            {tab === 'clothes' && (
              <>
                {pictures('Outfit', 'outfit', OUTFITS)}
                {!FIXED_COLOR_OUTFITS.has(design.outfit) && swatches('Outfit color', 'outfitColor', CLOTH_COLORS)}
                {pictures('On your head', 'extra', EXTRAS)}
                <div className={flagsClass}>
                  {flag('goldTrim', 'Gold trim', GOLD_TRIM_XP)}
                </div>
                {swatches('Background', 'background', BACKGROUNDS)}
              </>
            )}
            {tab === 'frame' && (
              <>
                <p className={hintClass}>
                  Frames unlock on their own as you earn XP. You always keep the
                  ones you’ve earned, whether the frame is on or off.
                </p>
                <div className={ladderClass}>
                  <button
                    type="button"
                    aria-pressed={saved.frameChoice === 'auto'}
                    disabled={busy}
                    onClick={() => handleFrame('auto')}
                  >
                    <span className="rung">
                      <strong>Always my best frame</strong>
                      <small>
                        {nextFrame
                          ? `Next: ${nextFrame.label} at ${formatXP(nextFrame.xp)} XP`
                          : 'You have every frame'}
                      </small>
                    </span>
                  </button>
                  {AVATAR_FRAMES.map((frame) => (
                    <button
                      key={frame.key}
                      type="button"
                      aria-pressed={saved.frameChoice === frame.key}
                      disabled={busy || xp < frame.xp}
                      onClick={() => handleFrame(frame.key)}
                    >
                      <img src={`/img/avatar-frames/${frame.key}.png`} alt="" />
                      <span className="rung">
                        <strong>{frame.label}</strong>
                        <small>
                          {formatXP(frame.xp)} XP, with the{' '}
                          {profileThemeLabel(frame.theme)} theme
                        </small>
                        <small>Also unlocks: {frame.unlocks}</small>
                      </span>
                      {xp < frame.xp && (
                        <Icon icon="lock" aria-label="Not earned yet" />
                      )}
                    </button>
                  ))}
                </div>
              </>
            )}
            </div>
          </section>
        </div>
      )}
      {recipeSlug && (
        <Suspense fallback={null}>
          <SatchelModal
            isOpen
            initialTab="forge"
            initialRecipeSlug={recipeSlug}
            modalLevel={2}
            onClose={() => {
              setRecipeSlug(null);
              setError('');
              setReloadKey((key) => key + 1);
            }}
          />
        </Suspense>
      )}
    </Modal>
  );

  // Plain functions, not components: a choice must keep its focus when tapped.
  function swatches(
    title: string,
    part: keyof AvatarDesign,
    options: AvatarOption[]
  ) {
    return (
      <fieldset key={title} className={groupClass}>
        <legend>
          {title}: <b>{findOption(options, design[part])?.label}</b>
        </legend>
        <div className={swatchesClass}>
          {options.map((option) => {
            const locked = !!option.xp && xp < option.xp;
            const name = lockedName(option, locked);
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={design[part] === option.id}
                aria-label={name}
                title={name}
                data-locked={locked}
                style={{ background: option.colors![0] }}
                onClick={() => choose(part, option.id)}
              >
                {locked && <Icon icon="lock" />}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  function pictures(
    title: string,
    part: keyof AvatarDesign,
    options: AvatarOption[],
    zoom?: 'face'
  ) {
    return (
      <fieldset key={title} className={groupClass}>
        <legend>{title}</legend>
        <div className={picturesClass}>
          {options.map((option) => {
            const locked = !!option.xp && xp < option.xp;
            const unowned =
              !!option.item &&
              !wearing(saved!.design, option.item) &&
              !saved!.wardrobe.some(
                (w) => w.itemSlug === option.item && w.owned > 0
              );
            return (
              <button
                key={option.id}
                type="button"
                aria-pressed={design[part] === option.id}
                aria-label={
                  unowned ? `${option.label}, craft it` : lockedName(option, locked)
                }
                onClick={() => choose(part, option.id)}
              >
                <span className={cx('picture', zoom)}>
                  <Thumbnail design={design} part={part} id={option.id} />
                </span>
                <span>{option.label}</span>
                {(locked || unowned) && (
                  <small>
                    <Icon icon={locked ? 'lock' : 'hammer'} />{' '}
                    {locked ? `${formatXP(option.xp!)} XP` : 'Craft'}
                  </small>
                )}
              </button>
            );
          })}
        </div>
      </fieldset>
    );
  }

  function flag(
    part: 'freckles' | 'hearingAid' | 'goldTrim',
    label: string,
    needed = 0
  ) {
    return (
      <button
        type="button"
        aria-pressed={design[part]}
        onClick={() => choose(part, !design[part])}
      >
        {label}
        {xp < needed && (
          <small>
            <Icon icon="lock" /> {formatXP(needed)} XP
          </small>
        )}
      </button>
    );
  }

  function choose(part: keyof AvatarDesign, value: string | boolean) {
    setError('');
    setJustSaved(false);
    setDesign((current) => ({ ...current, [part]: value }));
  }

  function show(state: MyAvatarState) {
    loadWaiting.current = false;
    setSaved(state);
    setLook(userId, { picture: state.picture, frame: state.frame });
  }

  // Sending a change drops the answer of a load still on its way (a visit to the
  // Forge Bench, say). When the change fails, that answer is asked for again.
  function reloadIfDropped() {
    if (loadWaiting.current) setReloadKey((key) => key + 1);
  }

  // A tab opens at its top, even from halfway down a long one.
  function openTab(id: Tab) {
    setTab(id);
    const choices = choicesRef.current;
    const bar = choices?.querySelector('[role="tablist"]');
    if (
      choices &&
      bar &&
      bar.getBoundingClientRect().top - choices.getBoundingClientRect().top > 1
    )
      choices.scrollIntoView({ block: 'start' });
  }

  function handleTabKey(event: React.KeyboardEvent<HTMLButtonElement>) {
    const at = tabs.findIndex(({ id }) => id === tab);
    const next = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1 + tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const { id } = tabs[next % tabs.length];
    openTab(id);
    document.getElementById(`my-avatar-tab-${id}`)?.focus();
  }

  async function handleSave() {
    if (busy) return;
    changesSent.current++;
    setSaving(true);
    setError('');
    try {
      const state = readState(await saveMyAvatar({ userId, design: wanted }));
      show(state);
      // A choice made while this was saving stays, still to be saved.
      setDesign((current) => (current === design ? state.design : current));
      setJustSaved(true);
    } catch (saveError: any) {
      setError(
        failure(saveError, 'Your avatar wasn’t saved. Try again.')
      );
      reloadIfDropped();
    } finally {
      setSaving(false);
    }
  }

  async function handleFrame(choice: FrameChoice) {
    if (busy || choice === saved?.frameChoice) return;
    changesSent.current++;
    setFrameSaving(true);
    setError('');
    try {
      show(readState(await saveAvatarFrame({ userId, choice })));
    } catch (saveError: any) {
      setError(
        failure(saveError, 'Your frame wasn’t changed. Try again.')
      );
      reloadIfDropped();
    } finally {
      setFrameSaving(false);
    }
  }
}

// An option this page doesn't know yet (a newer server) becomes the default one.
function readState(state: MyAvatarState): MyAvatarState {
  return { ...state, design: readDesign(state.design) };
}

function failure(error: any, fallback: string, useMessage = true) {
  if (isAccountChangedError(error))
    return 'Another account is signed in now. Reload the page.';
  return (
    (useMessage && !error?.isTransportError && error?.message) || fallback
  );
}

// One choice shown on the look being edited.
function Thumbnail({
  design,
  part,
  id
}: {
  design: AvatarDesign;
  part: keyof AvatarDesign;
  id: string;
}) {
  const shown = useMemo(
    () => ({ ...design, [part]: id }),
    [design, id, part]
  );
  return <AvatarCanvas design={shown} />;
}

function wearing(design: AvatarDesign, item: string) {
  return (
    findOption(OUTFITS, design.outfit)?.item === item ||
    findOption(EXTRAS, design.extra)?.item === item
  );
}

function lockedName(option: AvatarOption, locked: boolean) {
  return locked
    ? `${option.label}, unlocks at ${formatXP(option.xp!)} XP`
    : option.label;
}

const layoutClass = css`
  width: 100%;
  display: grid;
  grid-template-columns: 24rem minmax(0, 1fr);
  gap: 2.4rem;
  align-items: start;
  text-align: left;
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    /* Clears the white above the tabs, so the switch keeps its focus ring. */
    gap: 2.2rem;
  }
`;
const previewClass = css`
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  gap: 1.4rem;
  background: #fff;
  @media (max-width: ${mobileMaxWidth}) {
    position: static;
    grid-template-columns: 11rem minmax(0, 1fr);
    align-items: center;
    > button {
      grid-column: 1 / -1;
    }
  }
`;
const bigAvatarClass = css`
  display: block;
  width: 100%;
  aspect-ratio: 1;
  border-radius: 14px;
  image-rendering: pixelated;
`;
const asSeenClass = css`
  display: flex;
  align-items: center;
  gap: 2.4rem;
  padding: 2.8rem 1.4rem 2.2rem 2.4rem;
  border: 1px solid #dbe2ec;
  border-radius: 12px;
  p {
    margin: 0;
    font-size: 1.2rem;
    line-height: 1.45;
    color: #475569;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 2.4rem;
    padding: 2.6rem 1.4rem 2.2rem 2.2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    p {
      font-size: 1.4rem;
    }
  }
`;
const switchClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.1rem 1.3rem;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  background: #f8fafc;
  color: #1e293b;
  text-align: left;
  cursor: pointer;
  strong,
  small {
    display: block;
  }
  strong {
    font-size: 1.35rem;
  }
  small {
    margin-top: 0.3rem;
    font-size: 1.15rem;
    color: #475569;
  }
  i {
    position: relative;
    flex-shrink: 0;
    width: 4.2rem;
    height: 2.4rem;
    border-radius: 999px;
    background: #94a3b8;
  }
  i::after {
    content: '';
    position: absolute;
    top: 0.3rem;
    left: 0.3rem;
    width: 1.8rem;
    height: 1.8rem;
    border-radius: 50%;
    background: #fff;
    transition: transform 160ms ease;
  }
  i[data-on='true'] {
    background: #2563eb;
  }
  i[data-on='true']::after {
    transform: translateX(1.8rem);
  }
  &:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
  @media (prefers-reduced-motion: reduce) {
    i::after {
      transition: none;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    small {
      font-size: 1.4rem;
    }
  }
`;
const choicesClass = css`
  min-width: 0;
  scroll-margin-top: 1.4rem;
  /* A choice reached by keyboard stops below the tabs that stay on top. */
  [role='tabpanel'] button {
    scroll-margin-top: 7.4rem;
  }
  button:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
`;
const tabsClass = css`
  display: flex;
  gap: 0.4rem;
  margin-bottom: 1.6rem;
  border-bottom: 1px solid #dbe2ec;
  button {
    padding: 0.9rem 1.2rem;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: #475569;
    font-size: 1.35rem;
    font-weight: 700;
    cursor: pointer;
  }
  button[aria-selected='true'] {
    border-color: #2563eb;
    color: #1d4ed8;
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      flex: 1;
      padding: 0.9rem 0.3rem;
      font-size: 1.25rem;
    }
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      min-height: 44px;
    }
  }
  /* Always in reach, however long the list of hairstyles. */
  position: sticky;
  top: 0;
  z-index: 3;
  background: #fff;
  box-shadow: 0 -1.4rem 0 #fff;
`;
const groupClass = css`
  min-width: 0;
  margin: 0 0 2rem;
  padding: 0;
  border: 0;
  legend {
    margin-bottom: 0.8rem;
    padding: 0;
    font-size: 1.3rem;
    font-weight: 700;
    color: #1e293b;
  }
  legend b {
    font-weight: 500;
    color: #475569;
  }
`;
const swatchesClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.7rem;
  button {
    display: grid;
    place-items: center;
    width: 3.6rem;
    height: 3.6rem;
    border: 1px solid rgba(30, 41, 59, 0.25);
    border-radius: 50%;
    color: #fff;
    font-size: 1.2rem;
    cursor: pointer;
  }
  button svg {
    filter: drop-shadow(0 0 2px #0f172a) drop-shadow(0 0 1px #0f172a);
  }
  button[aria-pressed='true'] {
    box-shadow:
      0 0 0 3px #fff,
      0 0 0 6px #2563eb;
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      width: 4.4rem;
      height: 4.4rem;
    }
  }
`;
const picturesClass = css`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(8.4rem, 1fr));
  gap: 0.9rem;
  button {
    min-width: 0;
    padding: 0.5rem 0.5rem 0.7rem;
    border: 1px solid #dbe2ec;
    border-radius: 12px;
    background: #fff;
    color: #1e293b;
    font-size: 1.15rem;
    line-height: 1.3;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: #2563eb;
    box-shadow: inset 0 0 0 2px #2563eb;
  }
  .picture {
    display: block;
    overflow: hidden;
    margin-bottom: 0.5rem;
    border-radius: 8px;
  }
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  /* The face fills the thumbnail when that's the part being chosen. */
  .face canvas {
    transform: scale(2.1);
    transform-origin: 50% 57%;
    image-rendering: pixelated;
  }
  small {
    display: block;
    margin-top: 0.3rem;
    font-size: 1.05rem;
    color: #475569;
  }
  button {
    display: flex;
    flex-direction: column;
    justify-content: flex-start;
    align-items: stretch;
    text-align: center;
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      font-size: 1.4rem;
    }
    small {
      font-size: 1.3rem;
    }
  }
`;
const flagsClass = css`
  display: flex;
  flex-wrap: wrap;
  gap: 0.8rem;
  margin-bottom: 2rem;
  button {
    padding: 0.8rem 1.4rem;
    border: 1px solid #cbd5e1;
    border-radius: 999px;
    background: #fff;
    color: #1e293b;
    font-size: 1.25rem;
    font-weight: 600;
    cursor: pointer;
  }
  button[aria-pressed='true'] {
    border-color: #2563eb;
    background: #e8f0fe;
    color: #1d4ed8;
  }
  small {
    margin-left: 0.6rem;
    font-size: 1.1rem;
    font-weight: 500;
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      min-height: 44px;
    }
  }
`;
const hintClass = css`
  margin: 0 0 1.4rem;
  font-size: 1.3rem;
  line-height: 1.5;
  color: #475569;
`;
const ladderClass = css`
  display: grid;
  gap: 0.8rem;
  button {
    display: flex;
    align-items: center;
    gap: 1.2rem;
    width: 100%;
    padding: 0.9rem 1.3rem;
    border: 1px solid #dbe2ec;
    border-radius: 12px;
    background: #fff;
    color: #1e293b;
    text-align: left;
    cursor: pointer;
  }
  button:disabled {
    cursor: default;
    background: #f8fafc;
  }
  button[aria-pressed='true'] {
    border-color: #2563eb;
    box-shadow: inset 0 0 0 2px #2563eb;
  }
  img {
    width: 6.4rem;
    height: 6.4rem;
    object-fit: contain;
    image-rendering: pixelated;
  }
  .rung {
    flex: 1;
    min-width: 0;
  }
  strong,
  small {
    display: block;
  }
  strong {
    font-size: 1.35rem;
  }
  small {
    margin-top: 0.3rem;
    font-size: 1.15rem;
    color: #475569;
  }
  @media (max-width: ${mobileMaxWidth}) {
    small {
      font-size: 1.4rem;
    }
  }
`;
const footerClass = css`
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  width: 100%;
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
  }
`;
const noticeClass = css`
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1rem;
  min-width: 0;
  font-size: 1.25rem;
  line-height: 1.4;
  text-align: left;
  color: #334155;
  .error {
    color: #b42318;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex: 1 0 100%;
  }
  @media (max-width: ${mobileMaxWidth}) {
    &:empty {
      margin-bottom: -1rem;
    }
  }
`;
