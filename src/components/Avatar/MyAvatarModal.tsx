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
import { cloudFrontURL } from '~/constants/defaultValues';
import { useAppContext } from '~/contexts';
import { isAccountChangedError } from '~/helpers/authTokenIdentity';
import { importWithRecovery } from '~/helpers/lazyImportHelpers';
import { enlargedWindowShorterThan, mobileMaxWidth } from '~/constants/css';
import AvatarCanvas from './AvatarCanvas';
import { frameUrl } from './frameArt';
import { readFrame, XP_FRAMES, type FrameKey } from './frames';
import FrameStyleChoice from './FrameStyleChoice';
import { frameArtFor, getLook, setLook, useLook, type Look } from './looks';
import PictureChoice from './PictureChoice';
import { switchClass } from './switchClass';
import {
  AVATAR_UNLOCKS,
  BACKGROUNDS,
  BEARDS,
  canWearEarrings,
  canWearScarf,
  CLOTH_COLORS,
  COVERED_HAIR,
  DEFAULT_AVATAR,
  EARRINGS,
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
  HEADWEAR,
  headwearFits,
  MOUTHS,
  OUTFITS,
  readDesign,
  SCARVES,
  SKINS,
  wornHeadwear,
  type AvatarDesign,
  type AvatarOption,
} from './catalog';

const SatchelModal = lazy(() =>
  importWithRecovery(() => import('~/components/Satchel/SatchelModal'))
);

export interface MyAvatarState {
  design: AvatarDesign;
  picture: string | null;
  // Anything but 'off' is on
  frameChoice: string;
  frame: FrameKey | null;
  // false: XP frames are switched off for the whole site
  framesShown: boolean;
  // Missing from an API without these settings
  shows?: 'photo' | 'avatar';
  hover?: Look['hover'];
  hoverTransition?: Look['hoverTransition'];
  frameStyle?: Look['frameStyle'];
  // false: an API without the free accessories, which would drop them on saving
  freeAccessories?: boolean;
  twinkleXP: number;
  wardrobe: Array<{ itemSlug: string; owned: number; available: number }>;
}

// Everything about the avatar itself, one part at a time. How others see the
// member (photo or avatar, XP frame) is not a part of it and has its own page.
type Part =
  | 'skin'
  | 'eyes'
  | 'mouth'
  | 'hair'
  | 'beard'
  | 'glasses'
  | 'head'
  | 'ears'
  | 'scarf'
  | 'outfit'
  | 'background';
// Hairstyles are shown without a hat over them.
const BARE_HEAD = { extra: 'none', headwear: 'none' };
type Zoom = 'face' | 'close' | 'mouth' | 'neck';
// The button shows the member's own avatar, wearing an example when that part
// is empty.
const PARTS: Array<{
  id: Part;
  label: string;
  zoom?: Zoom;
  example?: (
    design: AvatarDesign,
    freeAccessories?: boolean
  ) => Partial<AvatarDesign>;
}> = [
  { id: 'skin', label: 'Skin', zoom: 'face' },
  { id: 'eyes', label: 'Eyes', zoom: 'close' },
  { id: 'mouth', label: 'Mouth', zoom: 'mouth' },
  { id: 'hair', label: 'Hair', example: () => BARE_HEAD },
  {
    id: 'beard',
    label: 'Beard',
    zoom: 'face',
    example: ({ beard }) => (beard === 'none' ? { beard: 'full' } : {})
  },
  {
    id: 'glasses',
    label: 'Glasses',
    zoom: 'face',
    example: ({ glasses }) => (glasses === 'none' ? { glasses: 'round' } : {})
  },
  {
    id: 'head',
    label: 'On head',
    example: (design, freeAccessories) =>
      design.extra !== 'none' || wornHeadwear(design) !== 'none'
        ? {}
        : !freeAccessories || COVERED_HAIR.has(design.hair)
          ? { extra: 'crown' }
          : { headwear: 'cap' }
  },
  {
    id: 'ears',
    label: 'Ears',
    zoom: 'face',
    example: ({ earrings, hearingAid }, freeAccessories) =>
      earrings !== 'none' || hearingAid
        ? {}
        : freeAccessories
          ? { earrings: 'hoops' }
          : { hearingAid: true }
  },
  {
    id: 'scarf',
    label: 'Scarf',
    zoom: 'neck',
    example: ({ scarf }) => (scarf === 'none' ? { scarf: 'scarf' } : {})
  },
  { id: 'outfit', label: 'Outfit', zoom: 'neck' },
  { id: 'background', label: 'Backdrop' }
];
type View = 'look' | 'others';
const VIEWS: Array<{ id: View; label: string }> = [
  { id: 'look', label: 'My look' },
  { id: 'others', label: 'How others see me' }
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
  const [view, setView] = useState<View>('look');
  const viewRef = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>('skin');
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
  const partsRef = useRef<HTMLDivElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    load();
    async function load() {
      const sentBefore = changesSent.current;
      const lookBefore = getLook(userId);
      loadWaiting.current = true;
      try {
        const loaded = readState(await loadMyAvatar(userId));
        if (!active || sentBefore !== changesSent.current) return;
        loadWaiting.current = false;
        setLook(userId, {
          // Unless one was changed here meanwhile: PictureChoice saves these.
          ...(getLook(userId) === lookBefore && {
            shows: loaded.shows,
            hover: loaded.hover,
            hoverTransition: loaded.hoverTransition,
            frameStyle: loaded.frameStyle
          }),
          picture: loaded.picture,
          frame: loaded.frame
        });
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
    const { coverColor, glassesColor, outfitColor, headwearColor, scarfColor } =
      saved.design;
    return {
      ...design,
      ...(!COVERED_HAIR.has(design.hair) && { coverColor }),
      ...(design.glasses === 'none' && { glassesColor }),
      ...(wornHeadwear(design) === 'none' && { headwearColor }),
      ...((design.scarf === 'none' || !canWearScarf(design)) && { scarfColor }),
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
  const parts = PARTS.filter(
    ({ id }) => id !== 'scarf' || saved?.freeAccessories
  );
  const look = useLook(userId);
  const shows = look?.shows;
  const photoUrl = profilePicUrl
    ? `${cloudFrontURL}${profilePicUrl}`
    : undefined;
  // The list draws each frame the way it would look on this member.
  const frameArt = frameArtFor(
    look?.frameStyle,
    !profilePicUrl || shows === 'avatar'
  );
  const nextFrame = XP_FRAMES.find((frame) => xp < frame.xp);
  const myFrame = XP_FRAMES.filter((frame) => xp >= frame.xp).pop();
  const nextUnlock = AVATAR_UNLOCKS.find(
    ({ theme }) => theme === nextFrame?.key
  )?.unlocks;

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
                {profilePicUrl && shows !== 'avatar'
                  ? 'Saved. Your photo is still your picture.'
                  : 'Saved. Your avatar is your picture.'}
              </span>
            ) : null}
          </div>
          <Button variant="ghost" onClick={onHide}>
            Close
          </Button>
          {/* The other page saves by itself. */}
          {(view === 'look' || changed) && (
            <Button
              color="blue"
              variant="solid"
              disabled={!changed || !!blocker || busy}
              loading={saving}
              onClick={handleSave}
            >
              Save avatar
            </Button>
          )}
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
        <div style={{ width: '100%', minWidth: 0 }}>
          <div className={viewsClass} role="tablist" aria-label="My avatar">
            {VIEWS.map(({ id, label }) => (
              <button
                key={id}
                id={`my-avatar-view-${id}`}
                type="button"
                role="tab"
                aria-selected={view === id}
                aria-controls="my-avatar-view"
                tabIndex={view === id ? 0 : -1}
                onClick={() => openView(id)}
                onKeyDown={(event) =>
                  moveTab(event, VIEWS, view, openView, 'view')
                }
              >
                {label}
              </button>
            ))}
          </div>
          <div
            ref={viewRef}
            id="my-avatar-view"
            className={viewClass}
            role="tabpanel"
            aria-labelledby={`my-avatar-view-${view}`}
          >
            {view === 'look' ? renderLook(saved) : renderOthers(saved)}
          </div>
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

  function renderLook(saved: MyAvatarState) {
    return (
      <div className={layoutClass}>
        <div className={previewClass}>
          <AvatarCanvas
            design={design}
            label="Your avatar"
            className={bigAvatarClass}
          />
        </div>
        <div className={choicesClass}>
          <div
            ref={partsRef}
            className={partsClass}
            role="tablist"
            aria-label="Avatar parts"
          >
            {parts.map(({ id, label, zoom, example }) => (
              <button
                key={id}
                id={`my-avatar-part-${id}`}
                type="button"
                role="tab"
                aria-selected={part === id}
                aria-controls="my-avatar-choices"
                tabIndex={part === id ? 0 : -1}
                onClick={() => openPart(id)}
                onKeyDown={(event) =>
                  moveTab(event, parts, part, openPart, 'part')
                }
              >
                <span className={cx('picture', zoom)}>
                  <Thumbnail design={design} change={example?.(design, saved.freeAccessories) || {}} />
                </span>
                {label}
              </button>
            ))}
          </div>
          <div
            ref={choicesRef}
            id="my-avatar-choices"
            className={panelClass}
            role="tabpanel"
            aria-labelledby={`my-avatar-part-${part}`}
          >
            {renderPart(saved)}
          </div>
        </div>
      </div>
    );
  }

  function renderPart({ freeAccessories }: MyAvatarState) {
    switch (part) {
      case 'skin':
        return (
          <>
            {swatches('Skin', 'skin', SKINS)}
            <div className={flagsClass}>{flag('freckles', 'Freckles')}</div>
          </>
        );
      case 'eyes':
        return (
          <>
            {swatches('Eye color', 'eyeColor', EYE_COLORS)}
            {pictures('Eyes', 'eyes', EYES, 'face')}
          </>
        );
      case 'mouth':
        return pictures('Mouth', 'mouth', MOUTHS, 'face');
      case 'hair':
        return (
          <>
            {COVERED_HAIR.has(design.hair) &&
              swatches('Covering color', 'coverColor', CLOTH_COLORS)}
            {/* Beards use it too, so it stays with a bald or covered head. */}
            {swatches('Hair color', 'hairColor', HAIR_COLORS)}
            {HAIR_GROUPS.map((group) =>
              pictures(
                group!,
                'hair',
                HAIRS.filter((hair) => hair.group === group)
              )
            )}
          </>
        );
      case 'beard':
        return (
          <>
            {pictures('Beard', 'beard', BEARDS, 'face')}
            <p className={hintClass}>A beard has the color of your hair.</p>
          </>
        );
      case 'glasses':
        return (
          <>
            {swatches(
              'Glasses color',
              'glassesColor',
              GLASSES_COLORS,
              design.glasses !== 'none'
            )}
            {pictures('Glasses', 'glasses', GLASSES, 'face')}
          </>
        );
      case 'head':
        return (
          <>
            {freeAccessories &&
              swatches(
                'Color',
                'headwearColor',
                CLOTH_COLORS,
                wornHeadwear(design) !== 'none'
              )}
            {pictures(
              'On your head',
              'extra',
              freeAccessories ? HEAD_PIECES : EXTRAS
            )}
          </>
        );
      case 'ears':
        return (
          <>
            {freeAccessories &&
              pictures('Earrings', 'earrings', EARRINGS, 'face')}
            <div className={flagsClass}>
              {flag('hearingAid', 'Hearing aid')}
            </div>
          </>
        );
      case 'scarf':
        return (
          <>
            {swatches(
              'Scarf color',
              'scarfColor',
              CLOTH_COLORS,
              design.scarf !== 'none' && canWearScarf(design)
            )}
            {pictures('Scarf', 'scarf', SCARVES)}
          </>
        );
      case 'outfit':
        return (
          <>
            {swatches(
              'Outfit color',
              'outfitColor',
              CLOTH_COLORS,
              !FIXED_COLOR_OUTFITS.has(design.outfit)
            )}
            {pictures('Outfit', 'outfit', OUTFITS)}
            <div className={flagsClass}>
              {flag('goldTrim', 'Gold trim', GOLD_TRIM_XP)}
            </div>
          </>
        );
      case 'background':
        return swatches('Background', 'background', BACKGROUNDS);
    }
  }

  function renderOthers(saved: MyAvatarState) {
    return (
      <div className={othersClass}>
        <div>
          <div className={onTopClass}>
            <div className={asSeenClass}>
              <div style={{ width: '8rem', flexShrink: 0 }}>
                <ProfilePic
                  userId={userId}
                  profilePicUrl={profilePicUrl}
                  size="8rem"
                />
              </div>
              <p>
                {profilePicUrl
                  ? shows
                    ? 'What everyone sees. Changes here are saved right away.'
                    : 'Everyone sees your photo. Your avatar shows only if you have no photo.'
                  : 'What everyone sees. With no photo, your saved avatar is your picture.'}
              </p>
            </div>
          </div>
            <PictureChoice
              userId={userId}
              photoUrl={photoUrl}
            />
        </div>
        {saved.framesShown && (
          <div>
              <button
                type="button"
                role="switch"
                aria-checked={frameOn}
                // Not disabled: that would drop the keyboard's place. handleFrame waits.
                aria-disabled={busy}
                className={switchClass}
                onClick={() => handleFrame(frameOn ? 'off' : 'auto')}
              >
                <span>
                  <strong>XP frame on my picture</strong>
                  <small>
                    {frameOn
                      ? saved.frame
                        ? 'On. Everyone sees it.'
                        : `On. Your first frame comes at ${formatXP(XP_FRAMES[0].xp)} XP.`
                      : 'Off. Nobody sees a frame on you.'}
                  </small>
                </span>
                <i aria-hidden="true" data-on={frameOn} />
              </button>
                <FrameStyleChoice userId={userId} photoUrl={photoUrl} />
                <div>
                  <p className={beltTitleClass}>
                    {myFrame
                      ? `Your frame color: ${myFrame.label}`
                      : 'No frame color yet'}
                  </p>
                  <p className={hintClass}>
                    {nextFrame
                      ? `Next: ${nextFrame.label} at ${formatXP(nextFrame.xp)} XP${
                          nextUnlock
                            ? `, with ${nextUnlock[0].toLowerCase()}${nextUnlock.slice(1)}`
                            : ''
                        }. `
                      : 'That’s the highest one. '}
                    Your frame always has the highest theme color you’ve
                    earned.
                  </p>
                  <ol className={beltsClass} aria-label="Frame colors">
                    {XP_FRAMES.map((frame) => (
                      <li
                        key={frame.key}
                        data-earned={xp >= frame.xp}
                        aria-current={frame === myFrame ? 'step' : undefined}
                      >
                        <img
                          data-art={frameArt}
                          src={frameUrl(frame.key, frameArt, '320')}
                          alt=""
                          loading="lazy"
                        />
                        <strong>{frame.label}</strong>
                        <small>{formatXP(frame.xp)} XP</small>
                        {(frame === myFrame || frame === nextFrame) && (
                          <em>{frame === myFrame ? 'Yours' : 'Next'}</em>
                        )}
                      </li>
                    ))}
                  </ol>
                </div>
          </div>
        )}
      </div>
    );
  }

  // Plain functions, not components: a choice must keep its focus when tapped.
  function swatches(
    title: string,
    part: keyof AvatarDesign,
    options: AvatarOption[],
    // false: nothing on the avatar has this color right now
    inUse = true
  ) {
    return (
      <fieldset key={title} className={groupClass} disabled={!inUse}>
        <legend>
          {title}:{' '}
          <b>{inUse ? findOption(options, design[part])?.label : 'not in use'}</b>
        </legend>
        <div className={swatchesClass}>
          {freeFirst(options).map((option) => {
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
          {freeFirst(options).map((option) => {
            const locked = !!option.xp && xp < option.xp;
            const change = pick(part, option.id);
            const chosen =
              part === 'extra' && design.extra === 'none'
                ? design.headwear === option.id
                : design[part] === option.id;
            const fits = pieceFits(part, option.id, design);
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
                aria-pressed={chosen}
                disabled={!fits && !chosen}
                aria-label={
                  !fits ? `${option.label}, ${(chosen ? HIDDEN : NO_FIT).toLowerCase()}` : unowned ? `${option.label}, craft it` : lockedName(option, locked)
                }
                onClick={() => choose(part, option.id)}
              >
                <span className={cx('picture', zoom)}>
                  <Thumbnail
                    design={design}
                    change={part === 'hair' ? { ...change, ...BARE_HEAD } : change}
                  />
                </span>
                <span>{option.label}</span>
                {!fits && <small>{chosen ? HIDDEN : NO_FIT}</small>}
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
    setDesign((current) => ({ ...current, ...pick(part, value) }));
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

  // A page opens at its top, even from far down the other one.
  function openView(id: View) {
    setView(id);
    if (id !== view) viewRef.current?.scrollIntoView({ block: 'start' });
  }

  // A part opens at its top, even from halfway down a long one.
  function openPart(id: Part) {
    setPart(id);
    const choices = choicesRef.current;
    const bar = partsRef.current?.getBoundingClientRect();
    if (!choices || !bar) return;
    choices.style.setProperty('--parts-height', `${Math.ceil(bar.height)}px`);
    if (choices.getBoundingClientRect().top < bar.bottom)
      choices.scrollIntoView({ block: 'start' });
  }

  function moveTab<Id extends string>(
    event: React.KeyboardEvent<HTMLButtonElement>,
    list: Array<{ id: Id }>,
    current: Id,
    open: (id: Id) => void,
    kind: 'view' | 'part'
  ) {
    const at = list.findIndex(({ id }) => id === current);
    const next = {
      ArrowRight: at + 1,
      ArrowLeft: at - 1 + list.length,
      Home: 0,
      End: list.length - 1
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    const { id } = list[next % list.length];
    open(id);
    document.getElementById(`my-avatar-${kind}-${id}`)?.focus();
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

  async function handleFrame(choice: 'auto' | 'off') {
    if (busy) return;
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
  return {
    ...state,
    frame: readFrame(state.frame),
    freeAccessories: 'headwear' in state.design,
    design: readDesign(state.design)
  };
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
  change
}: {
  design: AvatarDesign;
  change: Partial<AvatarDesign>;
}) {
  const key = JSON.stringify(change);
  const shown = useMemo(
    () => ({ ...design, ...JSON.parse(key) }),
    [design, key]
  );
  return <AvatarCanvas design={shown} />;
}

// One thing on the head at a time: a free piece takes a crafted one off, and
// the other way round. The two are kept apart because crafted ones are items.
const FREE_HEAD_PIECES = HEADWEAR.filter(({ id }) => id !== 'none');
const HEAD_PIECES = [EXTRAS[0], ...FREE_HEAD_PIECES, ...EXTRAS.slice(1)];

function pick(
  part: keyof AvatarDesign,
  value: string | boolean
): Partial<AvatarDesign> {
  if (part !== 'extra') return { [part]: value };
  return FREE_HEAD_PIECES.some(({ id }) => id === value)
    ? { extra: 'none', headwear: value as string }
    : { extra: value as string, headwear: 'none' };
}

// What anyone can wear comes first, then what XP unlocks, then crafted pieces.
function freeFirst(options: AvatarOption[]) {
  const rank = (option: AvatarOption) => (option.item ? 2 : option.xp ? 1 : 0);
  return [...options].sort((a, b) => rank(a) - rank(b));
}

const NO_FIT = 'Not with this look';
// Picked earlier, and out of sight under a covering picked later
const HIDDEN = 'Hidden by this look';

function pieceFits(part: keyof AvatarDesign, id: string, design: AvatarDesign) {
  if (id === 'none') return true;
  if (part === 'extra' && FREE_HEAD_PIECES.some((piece) => piece.id === id))
    return headwearFits(id, design.hair);
  if (part === 'earrings') return canWearEarrings(design);
  if (part === 'scarf') return canWearScarf(design);
  return true;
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

// How far down the parts stick, below the two pages' own buttons
// Grows with the page's letters on very wide screens
const VIEWS_HEIGHT = 'max(48px, 4.8rem)';
const PARTS_TOP = `calc(${VIEWS_HEIGHT} + 1.2rem)`;

// Too short to keep anything on top while the choices scroll
const SHORT_WINDOW = `(max-height: 520px), ${enlargedWindowShorterThan(520)}`;

const viewClass = css`
  /* 18px: the window's own padding */
  scroll-margin-top: calc(18px + ${PARTS_TOP});
`;
const viewsClass = css`
  position: sticky;
  top: 0;
  z-index: 4;
  display: flex;
  gap: 0.4rem;
  width: 100%;
  height: ${VIEWS_HEIGHT};
  margin-bottom: 1.2rem;
  background: #fff;
  box-shadow: 0 -1.8rem 0 #fff;
  border-bottom: 1px solid #dbe2ec;
  button {
    min-height: 44px;
    padding: 0.9rem 1.4rem;
    border: 0;
    border-bottom: 3px solid transparent;
    background: none;
    color: #475569;
    font-size: 1.45rem;
    font-weight: 700;
    cursor: pointer;
  }
  button[aria-selected='true'] {
    border-color: #2563eb;
    color: #1d4ed8;
  }
  button:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: -3px;
  }
  @media ${SHORT_WINDOW} {
    position: static;
  }
`;
/* The avatar and the parts stay on top while the choices scroll under them. On
   a phone they share one row, so both are items of this flex box. */
const layoutClass = css`
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 2.4rem;
  text-align: left;
  @media (max-width: ${mobileMaxWidth}) {
    flex-wrap: wrap;
    align-items: stretch;
    gap: 0;
  }
`;
const previewClass = css`
  position: sticky;
  top: ${PARTS_TOP};
  z-index: 3;
  flex: 0 0 24rem;
  background: #fff;
  @media (max-width: ${mobileMaxWidth}) {
    flex-basis: 11.4rem;
    display: flex;
    align-items: center;
    padding-right: 1rem;
    border-bottom: 1px solid #dbe2ec;
    box-shadow: 0 -1.4rem 0 #fff;
  }
  @media ${SHORT_WINDOW} {
    position: static;
  }
`;
const othersClass = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 2.4rem;
  text-align: left;
  > div {
    display: grid;
    gap: 1.4rem;
    align-content: start;
    min-width: 0;
  }
  button {
    scroll-margin-top: calc(16rem + ${PARTS_TOP});
  }
  @media (max-width: ${mobileMaxWidth}) {
    grid-template-columns: minmax(0, 1fr);
    gap: 1.4rem;
    /* One column, so the picture on top stays in view through all of it */
    > div {
      display: contents;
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
// Stays in view, with a line where the choices slide under it
const onTopClass = css`
  position: sticky;
  top: ${PARTS_TOP};
  z-index: 3;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid #dbe2ec;
  background: #fff;
  box-shadow: 0 -1.4rem 0 4px #fff;
  @media ${SHORT_WINDOW} {
    position: static;
  }
`;
const asSeenClass = css`
  display: flex;
  align-items: center;
  gap: 3.4rem;
  padding: 3.1rem 1.4rem 1.9rem 2.4rem;
  border: 1px solid #dbe2ec;
  border-radius: 12px;
  p {
    margin: 0;
    font-size: 1.2rem;
    line-height: 1.45;
    color: #475569;
  }
  @media (max-width: ${mobileMaxWidth}) {
    gap: 3.4rem;
    padding: 3rem 1.4rem 1.8rem 2.2rem;
  }
  @media (max-width: ${mobileMaxWidth}) {
    p {
      font-size: 1.4rem;
    }
  }
`;
const choicesClass = css`
  flex: 1;
  min-width: 0;
  @media (max-width: ${mobileMaxWidth}) {
    display: contents;
  }
  button:focus-visible {
    outline: 3px solid #3876d3;
    outline-offset: 2px;
  }
`;
const partsClass = css`
  position: sticky;
  top: ${PARTS_TOP};
  z-index: 3;
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 0.6rem;
  padding-bottom: 0.8rem;
  border-bottom: 1px solid #dbe2ec;
  background: #fff;
  /* 4px: nothing shows beside it while scrolling under */
  box-shadow: 0 -1.4rem 0 4px #fff;
  button {
    min-width: 0;
    min-height: 44px;
    padding: 0.4rem 0.2rem 0.5rem;
    border: 1px solid #dbe2ec;
    border-radius: 10px;
    background: #fff;
    color: #1e293b;
    font-size: 1.25rem;
    font-weight: 600;
    line-height: 1.2;
    text-align: center;
    cursor: pointer;
  }
  button[aria-selected='true'] {
    border-color: #2563eb;
    background: #e8f0fe;
    color: #1d4ed8;
    box-shadow: inset 0 0 0 1px #2563eb;
  }
  .picture {
    display: block;
    overflow: hidden;
    width: 4.4rem;
    margin: 0 auto 0.3rem;
    border-radius: 8px;
  }
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 1;
  }
  .face canvas {
    transform: scale(1.7);
    transform-origin: 50% 57%;
  }
  .close canvas {
    transform: scale(3.6);
    transform-origin: 50% 53%;
  }
  .mouth canvas {
    transform: scale(4.4);
    transform-origin: 50% 65%;
  }
  .neck canvas {
    transform: scale(1.5);
    transform-origin: 50% 100%;
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex: 1;
    min-width: 0;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 0.4rem;
    button {
      padding: 0.3rem 0 0.4rem;
      font-size: 1.5rem;
      letter-spacing: -0.02em;
    }
    .picture {
      width: 3.4rem;
      margin-bottom: 0.2rem;
    }
  }
  /* The longest names fit their buttons on the narrowest phones too. */
  @media (max-width: 359px) {
    button {
      font-size: 1.25rem;
    }
  }
  @media ${SHORT_WINDOW} {
    position: static;
  }
`;
const panelClass = css`
  /* A choice reached by keyboard stops below the parts that stay on top. */
  /* 18px: the window's own padding above them */
  scroll-margin-top: calc(var(--parts-height, 180px) + 18px + ${PARTS_TOP});
  /* The window keeps its size from part to part. */
  min-height: min(38rem, 44vh);
  padding-top: 1.2rem;
  button {
    scroll-margin-top: calc(var(--parts-height, 180px) + 30px + ${PARTS_TOP});
  }
  @media (max-width: ${mobileMaxWidth}) {
    flex: 0 0 100%;
    min-width: 0;
    min-height: 50vh;
  }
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
  fieldset:disabled & {
    opacity: 0.4;
  }
  fieldset:disabled & button {
    cursor: default;
    box-shadow: none;
  }
  button svg {
    filter: drop-shadow(0 0 2px #0f172a) drop-shadow(0 0 1px #0f172a);
  }
  button[aria-pressed='true'] {
    box-shadow:
      0 0 0 2px #fff,
      0 0 0 4.5px #2563eb;
  }
  @media (max-width: ${mobileMaxWidth}) {
    button {
      width: 44px;
      height: 44px;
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
  button:disabled {
    cursor: default;
    background: #f8fafc;
    color: #64748b;
  }
  button:disabled .picture {
    opacity: 0.45;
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
    min-height: 36px;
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
const beltTitleClass = css`
  margin: 0 0 0.4rem;
  font-size: 1.3rem;
  font-weight: 700;
  color: #1e293b;
`;
const beltsClass = css`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.8rem 0.6rem;
  margin: 0;
  padding: 0;
  list-style: none;
  li {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 0.8rem 0.2rem;
    border: 1px solid transparent;
    border-radius: 12px;
    color: #1e293b;
    text-align: center;
  }
  li[aria-current] {
    border-color: #2563eb;
    background: #e8f0fe;
  }
  img {
    width: 5.6rem;
    height: 5.6rem;
    object-fit: contain;
    &[data-art='pixel'] {
      image-rendering: pixelated;
    }
  }
  li[data-earned='false'] img {
    opacity: 0.4;
  }
  strong {
    margin-top: 0.4rem;
    font-size: 1.2rem;
    line-height: 1.25;
  }
  small {
    margin-top: 0.2rem;
    font-size: 1.05rem;
    color: #475569;
  }
  em {
    margin-top: 0.3rem;
    font-size: 1.1rem;
    font-style: normal;
    font-weight: 700;
    color: #1d4ed8;
  }
  @media (max-width: ${mobileMaxWidth}) {
    strong {
      font-size: 1.5rem;
    }
    small {
      font-size: 1.3rem;
    }
    em {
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
