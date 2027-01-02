import React, { useEffect, useRef, useState } from 'react';
import { useAppContext, useKeyContext } from '~/contexts';
import { isMobile } from '~/helpers';
import { isProfileAppearanceFresh } from '~/helpers/profileAppearance';
import { User } from '~/types';
import UserPopup from './index';
import LumineCard, { isLumineName } from './LumineCard';

const deviceIsMobile = isMobile(navigator);
const HOVER_DELAY_MS = 500;
// A pointer only crossing a name asks for nothing. Well under HOVER_DELAY_MS,
// so the card still opens when it always did.
const HOVER_LOAD_DELAY_MS = 150;

interface PopupContext {
  x: number;
  y: number;
  width: number;
  height: number;
}
type ExtraPopupProps = Pick<
  React.ComponentProps<typeof UserPopup>,
  | 'wordMasterContext'
  | 'wordMasterPoints'
  | 'wordMasterLabel'
  | 'activityContext'
  | 'activityPoints'
  | 'focusOnOpen'
>;

// The site's profile card for a member: hover (desktop, after a short pause)
// or tap/click shows UserPopup next to the trigger, loading the full profile
// when the cached copy is stale. Username text and member avatars share it,
// so a face behaves exactly like a name.
//
// Wiring: put `triggerRef` and `onMouseLeave` on the element the card anchors
// to, `onMouseEnter` and `onClick` on the clickable part (often the same
// element), and render `popup` inside the anchor. A trigger whose tap must keep
// its own action (switching chats) wires hover only and calls `hide` on tap.
// A name whose member id is unknown (an @mention) is looked up on that same
// hover or tap; a name nobody has opens no card. Lumine, the robot without an
// account, has a card of its own and nothing to load.
export default function useUserPopupTrigger<T extends HTMLElement>({
  user: givenUser,
  onShownChange,
  popupProps
}: {
  user: User;
  onShownChange?: (shown: boolean) => void;
  popupProps?: ExtraPopupProps;
}) {
  const [loading, setLoading] = useState(false);
  const [found, setFound] = useState<{
    name: string;
    user: User | null;
  } | null>(null);
  const lookup =
    !givenUser.id && found?.name === givenUser.username ? found : null;
  const user = lookup?.user || givenUser;
  const isLumine = isLumineName(user);
  const nobodyHasName = !!lookup && !lookup.user;
  const cachedLoaded = useAppContext(
    (v) => v.user.state.userObj[user.id]?.loaded
  );
  const cachedAppearanceLoadedAt = useAppContext(
    (v) => v.user.state.userObj[user.id]?.profileAppearanceLoadedAt
  );
  const cachedLevel = useAppContext(
    (v) => v.user.state.userObj[user.id]?.level
  );
  const cachedTwinkleXP = useAppContext(
    (v) => v.user.state.userObj[user.id]?.twinkleXP
  );
  const cachedUnlockedAchievementIds = useAppContext(
    (v) => v.user.state.userObj[user.id]?.unlockedAchievementIds
  );
  const cachedChessMaxLevelUnlocked = useAppContext(
    (v) => v.user.state.userObj[user.id]?.chessMaxLevelUnlocked
  );
  const loadProfile = useAppContext((v) => v.requestHelpers.loadProfile);
  const loadProfileViaUsername = useAppContext(
    (v) => v.requestHelpers.loadProfileViaUsername
  );
  const onSetUserState = useAppContext((v) => v.user.actions.onSetUserState);
  const myId = useKeyContext((v) => v.myState.userId);

  const triggerRef = useRef<T | null>(null);
  const loadTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const showTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const hideTimerRef2 = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined
  );
  const mouseEntered = useRef(false);
  // A window opened from the card (friendship card, username history) is a
  // React child of the trigger, so its Escape and the pointer leaving it reach
  // the trigger too. While one is open, neither closes the card under it.
  const heldRef = useRef(false);
  const [popupContext, setPopupContext] = useState<PopupContext | null>(null);
  const shown = !!popupContext && (isLumine || !!user.id);
  const shownRef = useRef(false);
  const onShownChangeRef = useRef(onShownChange);
  onShownChangeRef.current = onShownChange;

  useEffect(() => {
    shownRef.current = shown;
    onShownChangeRef.current?.(shown);
  }, [shown]);

  useEffect(
    () => () => {
      clearTimeout(loadTimerRef.current);
      clearTimeout(showTimerRef.current);
      clearTimeout(hideTimerRef.current);
      clearTimeout(hideTimerRef2.current);
    },
    []
  );

  const cardProps = {
    triggerRef,
    onMouseEnter: () => {
      clearTimeout(hideTimerRef.current);
      clearTimeout(hideTimerRef2.current);
    },
    onMouseLeave: () => {
      hideTimerRef2.current = setTimeout(() => {
        if (!heldRef.current) setPopupContext(null);
      }, HOVER_DELAY_MS);
    }
  };
  const popup = popupContext && isLumine ? (
    <LumineCard
      {...cardProps}
      popupContext={popupContext}
      focusLabel={popupProps?.focusOnOpen ? 'Lumine' : undefined}
      onHide={hide}
    />
  ) : popupContext && user.id ? (
    <UserPopup
      {...cardProps}
      onHold={(held) => {
        heldRef.current = held;
      }}
      isLoading={loading}
      popupContext={popupContext}
      myId={myId}
      user={user}
      onHide={() => setPopupContext(null)}
      onSetPopupContext={setPopupContext}
      {...popupProps}
    />
  ) : null;

  return {
    triggerRef,
    shown,
    popup,
    onMouseEnter: handleMouseEnter,
    onMouseLeave: deviceIsMobile ? undefined : handleMouseLeave,
    onClick: handleClick,
    hide
  };

  // Closes the card and cancels a pending hover, for triggers whose tap does
  // something else (a chat-switch portrait). False: a window opened from it is
  // up, and the key or tap belongs to that.
  function hide() {
    if (heldRef.current) return false;
    mouseEntered.current = false;
    clearTimeout(loadTimerRef.current);
    clearTimeout(showTimerRef.current);
    setPopupContext(null);
    return true;
  }

  function anchorRect(): PopupContext {
    const rect = triggerRef.current?.getBoundingClientRect?.();
    return {
      x: rect?.left || 0,
      y: rect?.top || 0,
      width: rect?.width || 0,
      height: rect?.height || 0
    };
  }

  function shouldLoadProfile() {
    if (isLumine) return false;
    return (
      !isProfileAppearanceFresh(cachedAppearanceLoadedAt) ||
      (cachedTwinkleXP == null && user.twinkleXP == null) ||
      cachedLevel == null ||
      (!cachedUnlockedAchievementIds && !user.unlockedAchievementIds) ||
      (!cachedLoaded &&
        cachedChessMaxLevelUnlocked == null &&
        user.chessMaxLevelUnlocked == null)
    );
  }

  function handleMouseEnter() {
    mouseEntered.current = true;
    if (heldRef.current) return;
    if (!user.username || nobodyHasName || deviceIsMobile) return;
    const context = anchorRect();
    clearTimeout(hideTimerRef.current);
    clearTimeout(hideTimerRef2.current);
    clearTimeout(loadTimerRef.current);
    clearTimeout(showTimerRef.current);
    if (shouldLoadProfile()) {
      loadTimerRef.current = setTimeout(() => {
        setLoading(!cachedLoaded);
        refreshProfile();
      }, HOVER_LOAD_DELAY_MS);
    }
    showTimerRef.current = setTimeout(
      () => setPopupContext(context),
      HOVER_DELAY_MS
    );
  }

  async function handleClick(
    event: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>
  ) {
    event.stopPropagation();
    if (!user.username || nobodyHasName || heldRef.current) return;
    const context = anchorRect();
    clearTimeout(loadTimerRef.current);
    if (shouldLoadProfile() && !shownRef.current) {
      setLoading(!cachedLoaded);
      setPopupContext(context);
      await refreshProfile();
    } else {
      setPopupContext(shownRef.current ? null : context);
    }
  }

  async function refreshProfile() {
    try {
      if (user.id) {
        const data = await loadProfile(user.id);
        if (data?.id === user.id) keepProfile(data);
      } else {
        const { user: data } = await loadProfileViaUsername(user.username);
        if (data?.id) keepProfile(data);
        else setPopupContext(null);
        setFound({
          name: user.username,
          user: data?.id
            ? {
                id: data.id,
                username: data.username,
                profilePicUrl: data.profilePicUrl
              }
            : null
        });
      }
    } catch {
      // The request helper reports the error. Keep the available identity
      // usable, clear the spinner, and let the next interaction retry.
      if (!user.id) setPopupContext(null);
    } finally {
      setLoading(false);
    }
  }

  function keepProfile(data: any) {
    onSetUserState({
      userId: data.id,
      newState: { ...data, loaded: true }
    });
  }

  function handleMouseLeave() {
    mouseEntered.current = false;
    clearTimeout(loadTimerRef.current);
    clearTimeout(showTimerRef.current);
    hideTimerRef.current = setTimeout(() => {
      if (!heldRef.current) setPopupContext(null);
    }, HOVER_DELAY_MS);
  }
}
