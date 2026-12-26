import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { css } from '@emotion/css';
import Icon from '~/components/Icon';
import { APP_SHELL_EMOJI_DOCK_VAR } from '~/constants/appShell';
import { Z_INDEX } from '~/constants/zIndex';
import {
  calculateMobileKeyboardInset,
  editableElementIsFocused
} from '~/containers/App/hooks/useMobileKeyboardInset';
import { modalStack } from '~/helpers/modalStack';

// Room left under the text box for its own buttons, such as Post.
const ROOM_BELOW = 68;
const ROOM_ABOVE = 12;
// Our search box and one whole row of results.
const SEARCH_MIN = 112;
let phoneKeyboardHeight = 0;
// Going straight from one box's smiley to another's opens the new dock before the
// old one closes, so only the newest may give the room back.
let roomOwner: HTMLElement | null = null;
// Where the page itself scrolls, a box at its very end needs room to rise.
// One for all docks, or each switch between boxes would add another.
const spacer = document.createElement('div');
spacer.setAttribute('aria-hidden', 'true');

function readKeyboardHeight() {
  const view = window.visualViewport;
  if (!view || Math.abs((view.scale || 1) - 1) > 0.01) return 0;
  return calculateMobileKeyboardInset({
    layoutHeight: document.documentElement.clientHeight,
    visualViewportHeight: view.height,
    visualViewportOffsetTop: view.offsetTop
  });
}

// Called while the phone keyboard is still up, so ours can take its exact place.
export function rememberKeyboardHeight() {
  const height = readKeyboardHeight();
  if (height > 200) phoneKeyboardHeight = height;
}

// The emoji keyboard on a phone. It sits where the phone's own keyboard sits,
// and the app makes room for it the same way, so the text box stays in view.
export default function EmojiDock({
  anchorRef,
  children,
  fieldRef,
  label,
  onDelete,
  onDismiss
}: {
  anchorRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
  fieldRef: React.RefObject<HTMLElement | null>;
  label: string;
  // False once there is nothing left to delete.
  onDelete: () => boolean;
  onDismiss: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const dismissRef = useRef(onDismiss);
  dismissRef.current = onDismiss;
  const deleteRef = useRef(onDelete);
  deleteRef.current = onDelete;
  const repeatRef = useRef(0);

  useLayoutEffect(() => {
    const root = document.documentElement;
    const panel = panelRef.current!;
    const field = fieldRef.current;
    document.body.append(spacer);
    let shownHeight = 0;
    let shownAt = '';
    let searching: boolean | null = null;
    let width = root.clientWidth;
    let fullHeight = root.clientHeight;
    let changedAt = 0;
    // Height given up while searching, so the end of a long message can be seen.
    let squeeze = 0;
    let fullSize = 0;
    let below = 0;
    roomOwner = panel;
    place();
    const observer = new ResizeObserver(() => reveal());
    // To measure itself a text box shrinks to nothing for a moment, which can
    // scroll it away and still leave its size as it was, so watch for that too.
    const remeasured = new MutationObserver(() => reveal());
    if (field) {
      observer.observe(field);
      remeasured.observe(field, { attributes: true, attributeFilter: ['style'] });
    }
    const view = window.visualViewport;
    view?.addEventListener('resize', handleResize);
    view?.addEventListener('scroll', place);
    window.addEventListener('resize', handleResize);
    panel.addEventListener('focusin', place);
    panel.addEventListener('focusout', place);
    return () => {
      observer.disconnect();
      remeasured.disconnect();
      view?.removeEventListener('resize', handleResize);
      view?.removeEventListener('scroll', place);
      window.removeEventListener('resize', handleResize);
      panel.removeEventListener('focusin', place);
      panel.removeEventListener('focusout', place);
      if (roomOwner !== panel) return;
      roomOwner = null;
      spacer.remove();
      root.style.removeProperty(APP_SHELL_EMOJI_DOCK_VAR);
    };

    function handleResize() {
      const turned = width !== root.clientWidth;
      width = root.clientWidth;
      if (turned) fullHeight = 0;
      place();
      // Browser bars also come and go while someone scrolls up to read, so only
      // bring the box back while the keyboards trade places or the phone turns.
      if (turned || Date.now() - changedAt < 1000) reveal();
    }

    function place() {
      if (roomOwner !== panel) return;
      if (!field?.isConnected) return dismissRef.current();
      const screen = root.clientHeight;
      fullHeight = Math.max(fullHeight, screen);
      // Only our own search box may bring up the phone keyboard; sit on top of it.
      // Safari slides its view down the page for a keyboard and Android may shrink
      // the page instead. Either way less of it is seen, so go by that.
      const typing = panel.contains(document.activeElement) && editableElementIsFocused();
      const view = window.visualViewport;
      const seen = view && Math.abs((view.scale || 1) - 1) <= 0.01 ? view.height : screen;
      const isSearching = typing && fullHeight - seen > 120;
      below = isSearching ? readKeyboardHeight() : 0;
      if (!isSearching) squeeze = 0;
      const wanted = phoneKeyboardHeight || Math.min(360, Math.max(290, screen * 0.42));
      fullSize = Math.round(Math.min(wanted, isSearching ? Math.max(172, seen * 0.5) : screen * 0.5));
      panel.toggleAttribute('data-searching', isSearching);
      panel.style.bottom = `${below}px`;
      resize();
      const at = `${fullSize + below},${isSearching ? view?.offsetTop || 0 : 0}`;
      const moved = shownAt !== at;
      const resized = shownAt.split(',')[0] !== at.split(',')[0];
      shownAt = at;
      if (searching !== isSearching) {
        searching = isSearching;
        changedAt = Date.now();
        reveal();
      } else if (moved && Date.now() - changedAt < 1000) {
        // The phone's keyboard is still sliding in or out.
        reveal();
      } else if (resized && isSearching) {
        // The phone's keyboard changed size, such as for another language.
        makeRoom();
      }
    }

    function resize() {
      const height = Math.max(Math.min(SEARCH_MIN, fullSize), fullSize - squeeze);
      panel.style.height = `${height}px`;
      if (shownHeight === height + below) return;
      shownHeight = height + below;
      root.style.setProperty(APP_SHELL_EMOJI_DOCK_VAR, `${shownHeight}px`);
    }

    // Chat has nothing to scroll, so while searching there the panel gives way.
    // Measured at full size each time, so a shorter message gives the room back.
    function makeRoom() {
      squeeze = 0;
      resize();
      const hidden = () => Math.ceil(field!.getBoundingClientRect().bottom - (root.clientHeight - shownHeight));
      // Not for a box that someone has scrolled out of sight.
      const inSight = field!.getBoundingClientRect().top < root.clientHeight - shownHeight;
      const covered = searching && inSight ? hidden() : 0;
      if (covered <= 0) return;
      squeeze = covered;
      resize();
      // Where the box moves down along with the panel, shrinking gains nothing.
      if (hidden() < covered) return;
      squeeze = 0;
      resize();
    }

    function reveal() {
      if (roomOwner !== panel || !field?.isConnected) return;
      squeeze = 0;
      resize();
      const page = document.scrollingElement || root;
      const parents: HTMLElement[] = [];
      let fixed = false;
      for (let parent = field.parentElement; parent && parent !== document.body && !fixed; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        fixed = style.position === 'fixed';
        if (/auto|scroll/.test(style.overflowY)) parents.push(parent);
      }
      const app = document.getElementById('App');
      const pageScrolls = !fixed && (!app || getComputedStyle(app).overflowY === 'visible');
      if (pageScrolls) {
        // Measured without the spacer, which can move the page; put it back.
        const at = page.scrollTop;
        spacer.style.cssText = 'display:none';
        spacer.style.cssText = `position:absolute;left:0;width:1px;height:1px;pointer-events:none;top:${page.scrollHeight + shownHeight - 1}px`;
        page.scrollTop = at;
      }
      const floor = root.clientHeight - shownHeight;
      const ceiling = searching ? window.visualViewport?.offsetTop || 0 : 0;
      for (const parent of parents) bring(parent, parent.getBoundingClientRect());
      if (pageScrolls) bring(page, { top: 0, bottom: floor });
      makeRoom();

      function bring(scroller: Element, frame: { top: number; bottom: number }) {
        const top = Math.max(ceiling, frame.top) + ROOM_ABOVE;
        const bottom = Math.min(floor, frame.bottom) - ROOM_BELOW;
        // A box too tall to show whole keeps its lower end, where the smiley is, in view.
        const box = field!.getBoundingClientRect();
        const start = Math.max(box.top, box.bottom - Math.max(40, bottom - top));
        if (box.bottom > bottom) scroller.scrollTop += box.bottom - bottom;
        else if (start < top) scroller.scrollTop -= top - start;
      }
    }
  }, [fieldRef]);

  useEffect(() => {
    let focusTimer = 0;
    let closeTimer = 0;
    let isPressed = false;
    const isTypingElsewhere = () => !panelRef.current?.contains(document.activeElement) && editableElementIsFocused();
    // Back in a text box: the phone's keyboard takes over. A tap focuses before
    // it clicks, and a long press or a drag may never click. Closing meanwhile
    // would move the page under the finger, so wait until it has let go.
    function handleFocus() {
      window.clearTimeout(focusTimer);
      focusTimer = window.setTimeout(() => { if (!isPressed && isTypingElsewhere()) dismissRef.current(); }, 120);
    }
    function handlePress() {
      isPressed = true;
    }
    function handleRelease() {
      isPressed = false;
      handleFocus();
    }
    // A finished tap, not a touch, so the page can be scrolled with this open
    // and a tapped button does not move away before it is pressed.
    function handleOutside(event: Event) {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !anchorRef.current?.contains(target)) {
        closeTimer = window.setTimeout(() => dismissRef.current(), 0);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      dismissRef.current();
    }
    document.addEventListener('focusin', handleFocus);
    document.addEventListener('pointerdown', handlePress, true);
    document.addEventListener('pointerup', handleRelease, true);
    document.addEventListener('pointercancel', handleRelease, true);
    document.addEventListener('click', handleOutside, true);
    document.addEventListener('keydown', handleKey, true);
    document.addEventListener('visibilitychange', stopDeleting);
    window.addEventListener('blur', stopDeleting);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearTimeout(closeTimer);
      stopDeleting();
      document.removeEventListener('focusin', handleFocus);
      document.removeEventListener('pointerdown', handlePress, true);
      document.removeEventListener('pointerup', handleRelease, true);
      document.removeEventListener('pointercancel', handleRelease, true);
      document.removeEventListener('click', handleOutside, true);
      document.removeEventListener('keydown', handleKey, true);
      document.removeEventListener('visibilitychange', stopDeleting);
      window.removeEventListener('blur', stopDeleting);
    };
  }, [anchorRef]);

  return createPortal(
    <div
      ref={panelRef}
      role="dialog"
      data-popup-extension
      aria-label={label}
      className={dockClass}
      style={{ zIndex: modalStack.getOverlayZIndexAboveModals(Z_INDEX.popoverElevated) }}
      // A tapped button must not take the search box's focus and move the
      // panel before the tap lands.
      onMouseDown={(event) => { if (!(event.target instanceof HTMLInputElement)) event.preventDefault(); }}
      onClick={(event) => event.stopPropagation()}
      onKeyUp={(event) => event.stopPropagation()}
    >
      <div className={contentClass}>{children}</div>
      <div className={barClass} data-keys>
        <button type="button" onClick={onDismiss}>Done</button>
        <button
          type="button"
          aria-label="Delete"
          onPointerDown={startDeleting}
          onPointerUp={stopDeleting}
          onPointerCancel={stopDeleting}
          onPointerLeave={stopDeleting}
          onLostPointerCapture={stopDeleting}
          // A finger that slides off the key stays tied to it, so look.
          onPointerMove={(event) => {
            const key = event.currentTarget.getBoundingClientRect();
            if (event.clientX < key.left || event.clientX > key.right || event.clientY < key.top || event.clientY > key.bottom) stopDeleting();
          }}
          onContextMenu={(event) => event.preventDefault()}
          // A press made without a pointer, such as by a screen reader.
          onClick={(event) => { if (event.detail === 0) deleteRef.current(); }}
        >
          <Icon icon={['far', 'delete-left']} />
        </button>
      </div>
    </div>,
    document.getElementById('outer-layer') || document.body
  );

  // Holding the key keeps deleting, as on the phone's keyboard.
  function startDeleting(event: React.PointerEvent) {
    stopDeleting();
    if (event.button !== 0 || !deleteRef.current()) return;
    const again = () => {
      if (deleteRef.current()) repeatRef.current = window.setTimeout(again, 90);
    };
    repeatRef.current = window.setTimeout(again, 450);
  }

  function stopDeleting() {
    window.clearTimeout(repeatRef.current);
  }
}

const dockClass = css`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  padding: 0 env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
  border-top: 1px solid #dce3ed;
  background: #fff;
  color: #334155;
  pointer-events: auto;
  text-align: left;
  /* Over the phone's keyboard there is only room to search. */
  &[data-searching] { padding-bottom: 0; }
  &[data-searching] [role='tablist'], &[data-searching] [data-keys] { display: none; }
  /* Held sideways, height is scarce and width is not: the keys go to the side. */
  @media (max-height: 480px) and (orientation: landscape) { flex-direction: row; }
`;
const contentClass = css`
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  /* A phone held sideways has room for emoji or a search box, not both. */
  @media (max-height: 480px) and (orientation: landscape) {
    --emoji-row: 40px;
    && h4 { margin: 0; }
    [role='tabpanel'] { padding-top: 2px; }
    input[type='search']:not(:focus) { display: none; }
  }
`;
const barClass = css`
  display: flex;
  flex: none;
  justify-content: space-between;
  border-top: 1px solid #e2e8f0;
  button {
    min-width: 64px;
    height: 44px;
    padding: 0 16px;
    border: 0;
    background: none;
    color: #1d5fb8;
    font: inherit;
    font-size: calc(15 * var(--px));
    font-weight: 600;
    cursor: pointer;
    touch-action: manipulation;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
    &:focus-visible { outline: 2px solid #334155; outline-offset: -2px; }
  }
  button:last-child { color: #334155; font-size: 21px; }
  @media (max-height: 480px) and (orientation: landscape) {
    flex-direction: column;
    border-top: 0;
    border-left: 1px solid #e2e8f0;
  }
`;
