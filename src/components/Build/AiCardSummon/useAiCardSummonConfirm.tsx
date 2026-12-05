import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { css } from '@emotion/css';
import Modal from '~/components/Modal';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import AiEnergyCard from '~/components/AiEnergyCard';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useAppContext } from '~/contexts';
import type { AiEnergyDisplayPolicy } from '~/helpers/aiEnergyDisplay';
import {
  createCoinConfirmArming,
  type CoinConfirmArming,
  type CoinConfirmState
} from '~/components/Build/Coins/coinConfirmArming';
import {
  boxVisible,
  dialogButtons,
  isFullscreen,
  leaveFullscreenAndPointerLock,
  makeInert,
  touchPrimaryDevice
} from '~/components/Build/Coins/useCoinConfirm';

// Twinkle.aiCards.summon: the website's own "Summon an AI Card?" box. It
// lives outside the app frame, so app code can neither draw, skip nor press
// it, and only the member's tap here summons (the bridge then runs the same
// summon request as AI Cards in chat, with the member's own session). It is
// armed exactly like the Coins box (coinConfirmArming.ts): while it is open
// the app frame is inert and any fullscreen or pointer lock is ended;
// Summon turns on only after the box has really been visible for a moment
// and, with a mouse, after this page saw the mouse move over the box; a
// tap/click that starts on Summon, or Enter on it (never Space), confirms.
// The box shows only Twinkle's own words and the app's name from Twinkle's
// records, never text the app sent.
const TICK_MS = 100;
const FULLSCREEN_GIVE_UP_MS = 2000;

export interface AiCardSummonConfirmRequest {
  appTitle: string;
}

const bodyClass = css`
  display: grid;
  gap: 1.2rem;
  width: 100%;
  text-align: left;
  font-size: 1.6rem;
  line-height: 1.5;
  color: ${Color.darkerGray()};
  p {
    margin: 0;
  }
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.5rem;
  }
`;
const leadClass = css`
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 1.2rem;
`;
const badgeClass = css`
  width: 4.8rem;
  height: 4.8rem;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${Color.logoBlue(0.1)};
  color: ${Color.logoBlue()};
  font-size: 2.2rem;
`;
const leadTextClass = css`
  min-width: 0;
  overflow-wrap: anywhere;
  strong {
    font-weight: 700;
  }
`;
const noteClass = css`
  font-size: 1.4rem;
  color: ${Color.gray()};
`;
const hintBoxClass = css`
  display: grid;
  > * {
    grid-area: 1 / 1;
    margin: 0;
    font-size: 1.3rem;
    color: ${Color.gray()};
  }
`;
const hintSizerClass = css`
  visibility: hidden;
`;
const paleClass = css`
  opacity: 0.5;
  cursor: default;
`;
const confirmWrapClass = css`
  display: inline-flex;
`;

const HINT_KEYS = [
  'hidden',
  'move',
  'wait',
  'click',
  'tap',
  'keyWait',
  'keyReach',
  'keyEnter'
] as const;
type HintKey = (typeof HINT_KEYS)[number];
function hintText(key: HintKey) {
  switch (key) {
    case 'hidden':
      return 'Summon turns on once this box is fully on screen.';
    case 'move':
      return 'Move your mouse over this box to turn on Summon.';
    case 'wait':
      return 'Summon turns on in a moment.';
    case 'click':
      return 'Click Summon to confirm.';
    case 'tap':
      return 'Tap Summon to confirm.';
    case 'keyWait':
      return 'Summon turns on in a moment. Then press Enter on it.';
    case 'keyReach':
      return 'Press Tab to reach Summon, then Enter.';
    case 'keyEnter':
      return 'Press Enter to confirm. Space does not confirm.';
  }
}
function hintFor(state: CoinConfirmState): HintKey {
  if (!state.visible) return 'hidden';
  if (state.mode === 'keyboard')
    return !state.armed ? 'keyWait' : state.buyFocused ? 'keyEnter' : 'keyReach';
  if (state.mode === 'touch') return state.armed ? 'tap' : 'wait';
  if (state.armed) return 'click';
  return state.moved ? 'wait' : 'move';
}

let nextSessionId = 0;
// The box closes itself (as a cancel) well before the app's SDK request
// gives up at 10 minutes, so a late tap can never summon a card the app
// would never hear about.
export const AI_CARD_SUMMON_BOX_MAX_MS = 5 * 60 * 1000;

export default function useAiCardSummonConfirm({
  frameRootRef
}: {
  // The element holding the app's iframe; inert while the box is open.
  frameRootRef?: React.RefObject<HTMLElement | null>;
} = {}) {
  const getAiEnergyPolicy = useAppContext(
    (v) => v.requestHelpers.getAiEnergyPolicy
  );
  const getAiEnergyPolicyRef = useRef(getAiEnergyPolicy);
  getAiEnergyPolicyRef.current = getAiEnergyPolicy;
  const resolverRef = useRef<((confirmed: boolean) => void) | null>(null);
  const [session, setSession] = useState<{
    id: number;
    request: AiCardSummonConfirmRequest;
  } | null>(null);
  const [energyPolicy, setEnergyPolicy] =
    useState<AiEnergyDisplayPolicy | null>(null);
  const [armed, setArmed] = useState(false);
  const [hintKey, setHintKey] = useState<HintKey>('wait');
  const hintId = useId();
  const summonRef = useRef<HTMLButtonElement | null>(null);
  const summonWrapRef = useRef<HTMLSpanElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const armingRef = useRef<CoinConfirmArming | null>(null);
  const cancelSessionRef = useRef<() => void>(() => undefined);
  cancelSessionRef.current = () => resolve(false);

  useEffect(() => {
    if (!session) return;
    const giveUp = window.setTimeout(
      () => cancelSessionRef.current(),
      AI_CARD_SUMMON_BOX_MAX_MS
    );
    return () => window.clearTimeout(giveUp);
  }, [session]);

  // The member's canonical AI Energy, read fresh for each box.
  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    setEnergyPolicy(null);
    Promise.resolve(getAiEnergyPolicyRef.current?.())
      .then((result: any) => {
        if (!cancelled) setEnergyPolicy(result?.aiUsagePolicy || null);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [session]);

  useLayoutEffect(() => {
    if (!session) return;
    const doc = document;
    const arming = createCoinConfirmArming({ touchPrimary: touchPrimaryDevice() });
    armingRef.current = arming;
    setArmed(false);
    setHintKey(hintFor(arming.state()));
    const openedAt = performance.now();
    leaveFullscreenAndPointerLock(doc);
    const releaseFrame = makeInert(frameRootRef?.current || null);
    let focusedCancel = false;
    let lastPoint: { x: number; y: number } | null = null;
    const now = () => performance.now();
    const summonRect = () =>
      summonWrapRef.current?.getBoundingClientRect() || null;
    const insideRect = (rect: DOMRect | null, x: number, y: number) =>
      Boolean(rect && x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom);
    const boxRect = () =>
      summonWrapRef.current?.closest('[role="dialog"]')?.getBoundingClientRect() || null;
    const sync = () => {
      const state = arming.state();
      setArmed(state.armed);
      setHintKey(hintFor(state));
    };
    const tick = () => {
      if (isFullscreen(doc) && now() - openedAt > FULLSCREEN_GIVE_UP_MS) {
        cancelSessionRef.current();
        return;
      }
      arming.tick(boxVisible(doc, summonWrapRef.current), now());
      // Start on Cancel, never on Summon; once, after the box mounts.
      if (!focusedCancel && cancelRef.current) {
        focusedCancel = true;
        cancelRef.current.focus({ preventScroll: true });
      }
      sync();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!event.isTrusted || event.pointerType !== 'mouse') return;
      const { clientX: x, clientY: y } = event;
      const moved =
        Boolean(event.movementX || event.movementY) ||
        Boolean(lastPoint && (lastPoint.x !== x || lastPoint.y !== y));
      lastPoint = { x, y };
      arming.tick(boxVisible(doc, summonWrapRef.current), now());
      arming.mouseMove({ moved, overBox: insideRect(boxRect(), x, y) }, now());
      sync();
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!event.isTrusted) return;
      const input = event.pointerType === 'mouse' ? 'mouse' : 'touch';
      arming.press(input, insideRect(summonRect(), event.clientX, event.clientY), now());
      sync();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      const onSummon = doc.activeElement === summonRef.current;
      const { block } = arming.keyDown(event.key, { onBuy: onSummon, repeat: event.repeat }, now());
      if (block) event.preventDefault();
      if (!block && event.key === 'Tab' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        const buttons = dialogButtons(summonWrapRef.current);
        if (buttons.length) {
          event.preventDefault();
          const at = buttons.indexOf(doc.activeElement as HTMLElement);
          const next =
            at < 0
              ? event.shiftKey
                ? buttons.length - 1
                : 0
              : (at + (event.shiftKey ? -1 : 1) + buttons.length) % buttons.length;
          buttons[next].focus();
        }
      }
      sync();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (!event.isTrusted) return;
      const { block } = arming.keyUp(event.key, doc.activeElement === summonRef.current, now());
      if (block) event.preventDefault();
    };
    const onFocusIn = (event: FocusEvent) => {
      arming.buyFocus(event.target === summonRef.current);
      sync();
    };
    const onWindowBlur = () => arming.resetKeys();
    const onFullscreenChange = () => {
      // The app took fullscreen back while the box was open: Cancel.
      if (isFullscreen(doc)) {
        cancelSessionRef.current();
        return;
      }
      tick();
    };
    doc.addEventListener('pointermove', onPointerMove, true);
    doc.addEventListener('pointerdown', onPointerDown, true);
    doc.addEventListener('keydown', onKeyDown, true);
    doc.addEventListener('keyup', onKeyUp, true);
    doc.addEventListener('focusin', onFocusIn, true);
    window.addEventListener('blur', onWindowBlur);
    doc.addEventListener('visibilitychange', tick);
    doc.addEventListener('fullscreenchange', onFullscreenChange);
    doc.addEventListener('webkitfullscreenchange', onFullscreenChange);
    const timer = window.setInterval(tick, TICK_MS);
    tick();
    return () => {
      window.clearInterval(timer);
      doc.removeEventListener('pointermove', onPointerMove, true);
      doc.removeEventListener('pointerdown', onPointerDown, true);
      doc.removeEventListener('keydown', onKeyDown, true);
      doc.removeEventListener('keyup', onKeyUp, true);
      doc.removeEventListener('focusin', onFocusIn, true);
      window.removeEventListener('blur', onWindowBlur);
      doc.removeEventListener('visibilitychange', tick);
      doc.removeEventListener('fullscreenchange', onFullscreenChange);
      doc.removeEventListener('webkitfullscreenchange', onFullscreenChange);
      releaseFrame();
      if (armingRef.current === arming) armingRef.current = null;
    };
  }, [session, frameRootRef]);

  useEffect(
    () => () => {
      resolverRef.current?.(false);
      resolverRef.current = null;
    },
    []
  );

  function requestAiCardSummonConfirm(next: AiCardSummonConfirmRequest) {
    resolverRef.current?.(false);
    // A new box never inherits the last one's armed state.
    setArmed(false);
    armingRef.current = null;
    setSession({ id: ++nextSessionId, request: next });
    return new Promise<boolean>((resolvePromise) => {
      resolverRef.current = resolvePromise;
    });
  }
  function resolve(confirmed: boolean) {
    const done = resolverRef.current;
    resolverRef.current = null;
    setArmed(false);
    armingRef.current = null;
    setSession(null);
    done?.(confirmed);
  }
  function handleSummon(event?: React.MouseEvent) {
    // Every press the arming rules refuse (not on yet, a resting cursor, a
    // held or early key, Space, a script's click) does nothing.
    if (!event) return;
    const trusted = event.nativeEvent?.isTrusted !== false;
    if (!armingRef.current?.canConfirm({ detail: event.detail, trusted }, performance.now())) return;
    resolve(true);
  }

  const aiCardSummonModal = session ? (
    <Modal
      key={session.id}
      modalKey="AiCardSummonConfirmModal"
      isOpen
      onClose={() => resolve(false)}
      hasHeader
      title="Summon an AI Card?"
      size="md"
      modalLevel={2}
      priority
      closeOnBackdropClick
      footer={
        <>
          <Button
            buttonRef={cancelRef}
            variant="ghost"
            style={{ marginRight: '0.7rem' }}
            onClick={() => resolve(false)}
          >
            Cancel
          </Button>
          <span ref={summonWrapRef} className={confirmWrapClass}>
            <Button
              buttonRef={summonRef}
              aria-disabled={!armed}
              aria-describedby={hintId}
              className={armed ? undefined : paleClass}
              color="logoBlue"
              onClick={handleSummon}
            >
              <Icon icon="bolt" style={{ marginRight: '0.7rem' }} />
              Summon
            </Button>
          </span>
        </>
      }
    >
      <div className={bodyClass}>
        <div className={leadClass}>
          <span className={badgeClass} aria-hidden="true">
            <Icon icon="bolt" />
          </span>
          <p className={leadTextClass}>
            <strong>{session.request.appTitle}</strong> wants to summon a new
            AI Card for you.
          </p>
        </div>
        <p>
          Summoning uses your AI Energy, just like summoning in AI Cards. The
          new card goes to your collection.
        </p>
        {energyPolicy ? (
          <AiEnergyCard
            variant="inline"
            energyPercent={energyPolicy.energyPercent ?? 0}
            energyPolicy={energyPolicy}
            showRefillTime={false}
          />
        ) : null}
        <p className={noteClass}>
          Twinkle picks your card. Nothing happens unless you tap Summon.
        </p>
        <div className={hintBoxClass}>
          {HINT_KEYS.map((key) => (
            <span key={key} className={hintSizerClass} aria-hidden="true">
              {hintText(key)}
            </span>
          ))}
          <p id={hintId} aria-live="polite">
            {hintText(hintKey)}
          </p>
        </div>
      </div>
    </Modal>
  ) : null;

  return { aiCardSummonModal, requestAiCardSummonConfirm };
}
