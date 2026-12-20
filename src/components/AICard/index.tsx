import { canHover } from '~/styles/hover';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Card from './Card';
import { useGesture } from '@use-gesture/react';
import { cardProps } from '~/constants/defaultValues';
import { useSpring } from '@react-spring/web';
import { Card as CardType } from '~/types';
import { isMobile, isTablet } from '~/helpers';
import { isEdition2AICard } from '~/helpers/aiCardQualityLayers';
import { isTotalMysteryQuality } from '~/components/AICard/totalMysteryGlow';
import { useChatContext } from '~/contexts';
import { prefersReducedMotion } from './AICardRitualEffect';
import type { AICardDefinitionItem } from './CardBack';
import {
  CLASSIC_MAX_ROTATE_X,
  CLASSIC_MAX_ROTATE_Y,
  CLASSIC_ROTATE_X_FACTOR,
  CLASSIC_ROTATE_Y_FACTOR,
  beginTouchTilt,
  clearCompatibilityMouseIgnore,
  clearPendingTouchClickSuppression,
  computeClassicGlossyVars,
  computeClassicTouchTilt,
  computeEd2TiltTarget,
  computeNormalizedCardPoint,
  createTouchTiltGestureState,
  endTouchTilt,
  isInteractiveCardTarget,
  isTouchOrPenPointer,
  markTouchMouseIgnore,
  moveTouchTilt,
  resetTouchTiltGesture,
  shouldIgnoreCompatibilityMouseEvent,
  shouldSuppressClickForPointerEndType,
  shouldSuppressTouchTiltClick
} from './touchTilt';

const deviceIsMobile =
  typeof navigator !== 'undefined' &&
  (isMobile(navigator) || isTablet(navigator));

const ED2_OPTICS_CSS_VARS = [
  '--glare-x',
  '--glare-y',
  '--glare-angle',
  '--fresnel',
  '--diffraction-hue',
  '--bevel-glint-x',
  '--bevel-glint-y',
  '--bevel-light-angle',
  '--bevel-bloom',
  '--bevel-bloom-x',
  '--bevel-bloom-y'
] as const;

// Edition 2+ 3D damped spring constants (60Hz / 120Hz frame-rate independent)
const SPRING_STIFFNESS = 220;
const SPRING_DAMPING = 20;
const SPRING_MASS = 1.35;

// Fixed overhead-front-left studio light L = normalize(-0.24, -0.34, 0.91)
const LIGHT_X = -0.2398;
const LIGHT_Y = -0.3397;
const LIGHT_Z = 0.9092;
// Blinn-Phong half-vector H = normalize(L + V) where V = (0, 0, 1)
const HALF_LEN = Math.hypot(LIGHT_X, LIGHT_Y, LIGHT_Z + 1);
const HALF_X = LIGHT_X / HALF_LEN;
const HALF_Y = LIGHT_Y / HALF_LEN;
const HALF_Z = (LIGHT_Z + 1) / HALF_LEN;
const REST_SPEC_BOOST = Math.pow(Math.max(0, HALF_Z), 14);
const REST_BEVEL_GLINT_X = 20;
const REST_BEVEL_GLINT_Y = 14;
const REST_BEVEL_ANGLE_DEG = 140.2;

function getCardEntranceTimingVars(cardId: unknown): Record<string, string> {
  const numericId = Math.abs(Math.floor(Number(cardId) || 1));
  const hash = Math.imul(numericId, 2654435761) >>> 0;
  // Subtle natural entrance stagger (0.22s..0.52s) for Platinum-style one-time metal glint
  const glintDelay = 0.22 + (hash % 7) * 0.05;
  const starmanPhase = -((hash % 11600) / 1000);
  // Per-card organic glow phase offset so neighboring cards never breathe in robotic unison
  const glowPhase = -(((hash >>> 5) % 9400) / 1000);
  return {
    '--metal-glint-delay': `${glintDelay.toFixed(2)}s`,
    '--starman-phase': `${starmanPhase.toFixed(2)}s`,
    '--glow-phase': `${glowPhase.toFixed(2)}s`
  };
}

export default function AICard({
  animateOnMouseLeave,
  card,
  compact = false,
  detailShown,
  flippable = false,
  fluid = false,
  fullSize = false,
  initialFlipped = false,
  onClick,
  onFlipChange,
  overrideDefinitions,
  touchTilt = false
}: {
  animateOnMouseLeave?: boolean;
  card: CardType;
  compact?: boolean;
  detailShown?: boolean;
  flippable?: boolean;
  fluid?: boolean;
  // The card's own detail view: show the original art, not a smaller copy.
  fullSize?: boolean;
  initialFlipped?: boolean;
  onClick?: () => void;
  onFlipChange?: (flipped: boolean) => void;
  overrideDefinitions?: AICardDefinitionItem[];
  // Explicit inspection-surface opt-in (AICardModal only) so grids/feeds never hijack scrolling.
  touchTilt?: boolean;
}) {
  const [isAnimated, setIsAnimated] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const WrapperRef = useRef<HTMLDivElement | null>(null);
  const CardRef = useRef<HTMLDivElement | null>(null);
  const touchGestureRef = useRef(createTouchTiltGestureState());
  const windowPointerFallbackCleanupRef = useRef<(() => void) | null>(null);
  const cardState = useChatContext((v) => v.state.cardObj[card.id]);
  const resolvedQuality = cardState?.quality ?? card?.quality;
  const resolvedIsBurned = Boolean(cardState?.isBurned ?? card?.isBurned);
  const resolvedIsBurning = Boolean(cardState?.isBurning ?? card?.isBurning);
  const resolvedEdition = cardState?.edition ?? card?.edition;
  const isEdition2 = isEdition2AICard({ edition: resolvedEdition });

  const hasQualityLayers =
    !resolvedIsBurned && (cardProps[resolvedQuality]?.length || 0) > 0;
  const hasEd2TiltCraft =
    hasQualityLayers ||
    (!resolvedIsBurned && isTotalMysteryQuality(resolvedQuality));
  const isClassicGlossy =
    !isEdition2 &&
    !resolvedIsBurned &&
    Boolean(cardProps[resolvedQuality]?.includes('glossy'));
  const reducedMotion = prefersReducedMotion();
  const touchTiltEnabled = Boolean(
    touchTilt && !reducedMotion && !resolvedIsBurning
  );

  const hasEd2TiltCraftRef = useRef(hasEd2TiltCraft);
  hasEd2TiltCraftRef.current = hasEd2TiltCraft;

  // Edition 2+ zero-lag rAF damped spring state (0% idle CPU, zero React re-renders!)
  const springRef = useRef({
    rx: 0,
    ry: 0,
    lift: 0,
    scale: 1,
    vrx: 0,
    vry: 0,
    vlift: 0,
    vscale: 0,
    targetRx: 0,
    targetRy: 0,
    targetLift: 0,
    targetScale: 1,
    rafId: 0 as number,
    lastTime: 0
  });

  function applyEd2OpticsFrame(
    el: HTMLDivElement,
    rxDeg: number,
    ryDeg: number,
    liftPx: number,
    scaleVal: number
  ) {
    // 1. Update 3D card transform & optical reflection CSS vars in the exact same frame!
    if (
      Math.abs(rxDeg) < 0.01 &&
      Math.abs(ryDeg) < 0.01 &&
      Math.abs(liftPx) < 0.02 &&
      Math.abs(scaleVal - 1) < 0.0005
    ) {
      el.style.transform = '';
    } else {
      el.style.transform = `perspective(860px) translate3d(0, ${liftPx.toFixed(
        2
      )}px, 0) rotateX(${rxDeg.toFixed(2)}deg) rotateY(${ryDeg.toFixed(
        2
      )}deg) scale(${scaleVal.toFixed(4)})`;
    }

    if (!hasEd2TiltCraftRef.current) return;

    const rx = (rxDeg * Math.PI) / 180;
    const ry = (ryDeg * Math.PI) / 180;

    // 2. Real 3D surface normal N of the tilted card plane
    const nx = Math.sin(ry) * Math.cos(rx);
    const ny = -Math.sin(rx);
    const nz = Math.cos(ry) * Math.cos(rx);

    // 3. True reflection vector R = 2*(N·L)*N - L & Blinn-Phong specular peak (N·H)^14
    const ndotl = nx * LIGHT_X + ny * LIGHT_Y + nz * LIGHT_Z;
    const rxv = 2 * ndotl * nx - LIGHT_X;
    const ryv = 2 * ndotl * ny - LIGHT_Y;
    const ndoth = Math.max(0, nx * HALF_X + ny * HALF_Y + nz * HALF_Z);
    const specBoost = Math.pow(ndoth, 14);

    const glareX = Math.max(0, Math.min(100, 50 + (rxv + LIGHT_X) * 105));
    const glareY = Math.max(0, Math.min(100, 50 + (ryv + LIGHT_Y) * 105));
    const glareAngle = 128 + nx * 170 - ny * 130;

    // 4. Real Schlick Fresnel grazing boost normalized cleanly to 0..1 for ±16° tilt
    const ndotv = Math.max(0.05, nz);
    const tiltMag = Math.min(1, Math.hypot(nx, ny) / 0.34);
    const rawFresnel = 0.08 + 0.92 * Math.pow(1 - ndotv, 2.2);
    const fresnel = Math.min(
      1,
      Math.max(0, (rawFresnel - 0.08) * 16 + tiltMag * 0.42 + specBoost * 0.25)
    );

    // 5. True holographic diffraction grating rainbow phase shift (degrees)
    const diffractionHue = nx * 185 - ny * 140;

    // 6. Physical 3D tilt-coupled metallic bevel lighting & directional colored rim bloom
    // Smoothly blends from overhead-left rest studio light (20%, 14%, 140.2deg) to whichever
    // bevel edge turns into the light — zero snap on hover enter or settle back to rest!
    const tiltBlend = Math.min(1, tiltMag * 1.15);
    const targetBevelX = Math.max(4, Math.min(96, 50 + nx * 175));
    const targetBevelY = Math.max(4, Math.min(96, 50 + ny * 195));
    const bevelGlintX =
      REST_BEVEL_GLINT_X * (1 - tiltBlend) + targetBevelX * tiltBlend;
    const bevelGlintY =
      REST_BEVEL_GLINT_Y * (1 - tiltBlend) + targetBevelY * tiltBlend;

    const bevelDx = 50 - bevelGlintX;
    const bevelDy = 50 - bevelGlintY;
    const bevelDist = Math.hypot(bevelDx, bevelDy);
    const bevelLightAngle =
      bevelDist > 4
        ? (Math.atan2(bevelDx, -bevelDy) * 180) / Math.PI
        : REST_BEVEL_ANGLE_DEG;

    const specLift = Math.max(0, specBoost - REST_SPEC_BOOST * 0.65);
    const activeTiltWeight = Math.min(1, tiltMag * 1.65);
    const bevelBloom =
      activeTiltWeight *
      Math.min(1, Math.max(0, fresnel * 0.72 + specLift * 0.65 + tiltMag * 0.28));
    const bloomReach = 1.8 + bevelBloom * 1.6;
    const bevelBloomX = ((bevelGlintX - 50) / 50) * bloomReach;
    const bevelBloomY = ((bevelGlintY - 50) / 50) * bloomReach;

    el.style.setProperty('--glare-x', `${glareX.toFixed(1)}%`);
    el.style.setProperty('--glare-y', `${glareY.toFixed(1)}%`);
    el.style.setProperty('--glare-angle', `${glareAngle.toFixed(1)}deg`);
    el.style.setProperty('--fresnel', (fresnel * activeTiltWeight).toFixed(3));
    el.style.setProperty('--diffraction-hue', `${diffractionHue.toFixed(1)}deg`);
    el.style.setProperty('--bevel-glint-x', `${bevelGlintX.toFixed(1)}%`);
    el.style.setProperty('--bevel-glint-y', `${bevelGlintY.toFixed(1)}%`);
    el.style.setProperty('--bevel-light-angle', `${bevelLightAngle.toFixed(1)}deg`);
    el.style.setProperty('--bevel-bloom', bevelBloom.toFixed(3));
    el.style.setProperty('--bevel-bloom-x', `${bevelBloomX.toFixed(2)}px`);
    el.style.setProperty('--bevel-bloom-y', `${bevelBloomY.toFixed(2)}px`);
  }

  function stepEd2Spring(now: number) {
    const s = springRef.current;
    const el = CardRef.current;
    if (!el) {
      s.rafId = 0;
      return;
    }

    const dt = s.lastTime
      ? Math.min(0.032, Math.max(0.004, (now - s.lastTime) / 1000))
      : 1 / 60;
    s.lastTime = now;

    // Integrate damped harmonic oscillator for rx, ry, lift, scale
    const arx =
      (SPRING_STIFFNESS * (s.targetRx - s.rx) - SPRING_DAMPING * s.vrx) /
      SPRING_MASS;
    const ary =
      (SPRING_STIFFNESS * (s.targetRy - s.ry) - SPRING_DAMPING * s.vry) /
      SPRING_MASS;
    const alift =
      (SPRING_STIFFNESS * (s.targetLift - s.lift) - SPRING_DAMPING * s.vlift) /
      SPRING_MASS;
    const ascale =
      (SPRING_STIFFNESS * (s.targetScale - s.scale) -
        SPRING_DAMPING * s.vscale) /
      SPRING_MASS;

    s.vrx += arx * dt;
    s.vry += ary * dt;
    s.vlift += alift * dt;
    s.vscale += ascale * dt;

    s.rx += s.vrx * dt;
    s.ry += s.vry * dt;
    s.lift += s.vlift * dt;
    s.scale += s.vscale * dt;

    const settled =
      Math.abs(s.targetRx - s.rx) < 0.02 &&
      Math.abs(s.targetRy - s.ry) < 0.02 &&
      Math.abs(s.targetLift - s.lift) < 0.03 &&
      Math.abs(s.targetScale - s.scale) < 0.0005 &&
      Math.abs(s.vrx) < 0.05 &&
      Math.abs(s.vry) < 0.05 &&
      Math.abs(s.vlift) < 0.05 &&
      Math.abs(s.vscale) < 0.002;

    if (settled) {
      s.rx = s.targetRx;
      s.ry = s.targetRy;
      s.lift = s.targetLift;
      s.scale = s.targetScale;
      s.vrx = 0;
      s.vry = 0;
      s.vlift = 0;
      s.vscale = 0;
      s.rafId = 0;
      s.lastTime = 0;
      applyEd2OpticsFrame(el, s.rx, s.ry, s.lift, s.scale);
      return;
    }

    applyEd2OpticsFrame(el, s.rx, s.ry, s.lift, s.scale);
    s.rafId = window.requestAnimationFrame(stepEd2Spring);
  }

  function wakeEd2Spring() {
    const s = springRef.current;
    if (!s.rafId && typeof window !== 'undefined') {
      s.lastTime = 0;
      s.rafId = window.requestAnimationFrame(stepEd2Spring);
    }
  }
  const wakeEd2SpringRef = useRef(wakeEd2Spring);
  wakeEd2SpringRef.current = wakeEd2Spring;

  // Classic Edition (edition = 1) keeps its exact original react-spring + useGesture physics untouched.
  const [{ x, y, rotateX, rotateY, rotateZ, scale }, api] = useSpring(() => ({
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
    scale: 1,
    zoom: 0,
    x: 0,
    y: 0,
    config: { mass: 2, tension: 250, friction: 20 }
  }));

  useEffect(() => {
    const springState = springRef.current;
    const touchGestureState = touchGestureRef.current;
    const clearTiltRuntime = () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (springState.rafId) {
        window.cancelAnimationFrame(springState.rafId);
        springState.rafId = 0;
      }
      springState.rx = 0;
      springState.ry = 0;
      springState.lift = 0;
      springState.scale = 1;
      springState.vrx = 0;
      springState.vry = 0;
      springState.vlift = 0;
      springState.vscale = 0;
      springState.targetRx = 0;
      springState.targetRy = 0;
      springState.targetLift = 0;
      springState.targetScale = 1;
      springState.lastTime = 0;
      windowPointerFallbackCleanupRef.current?.();
      windowPointerFallbackCleanupRef.current = null;
      resetTouchTiltGesture(touchGestureState);
      if (!isEdition2) {
        api.start({ rotateX: 0, rotateY: 0, scale: 1, immediate: true });
      }
      if (CardRef.current) {
        delete CardRef.current.dataset.touchTilting;
        if (isEdition2) {
          CardRef.current.style.transform = '';
          for (const prop of ED2_OPTICS_CSS_VARS) {
            CardRef.current.style.removeProperty(prop);
          }
        } else {
          CardRef.current.style.setProperty('--classic-grad-pos', '50% 50%');
          CardRef.current.style.setProperty('--classic-sprk-pos', '50% 50%');
          CardRef.current.style.setProperty('--classic-sprk-opc', '1');
        }
      }
    };
    clearTiltRuntime();

    const handleInterruptedSession = () => {
      if (touchGestureState.activePointerId === null) return;
      windowPointerFallbackCleanupRef.current?.();
      windowPointerFallbackCleanupRef.current = null;
      resetTouchTiltGesture(touchGestureState);
      if (CardRef.current) {
        delete CardRef.current.dataset.touchTilting;
      }
      if (isEdition2) {
        springState.targetRx = 0;
        springState.targetRy = 0;
        springState.targetLift = 0;
        springState.targetScale = 1;
        if (!reducedMotion) {
          wakeEd2SpringRef.current();
        }
      } else {
        api.start({ rotateX: 0, rotateY: 0, scale: 1 });
        if (CardRef.current) {
          CardRef.current.style.setProperty('--classic-grad-pos', '50% 50%');
          CardRef.current.style.setProperty('--classic-sprk-pos', '50% 50%');
          CardRef.current.style.setProperty('--classic-sprk-opc', '1');
        }
      }
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.hidden) {
        handleInterruptedSession();
      }
    };

    if (touchTiltEnabled && typeof window !== 'undefined') {
      window.addEventListener('blur', handleInterruptedSession);
      if (typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', handleVisibilityChange);
      }
    }

    return () => {
      if (touchTiltEnabled && typeof window !== 'undefined') {
        window.removeEventListener('blur', handleInterruptedSession);
        if (typeof document !== 'undefined') {
          document.removeEventListener(
            'visibilitychange',
            handleVisibilityChange
          );
        }
      }
      clearTiltRuntime();
    };
  }, [
    isEdition2,
    card?.id,
    reducedMotion,
    resolvedIsBurned,
    touchTiltEnabled,
    api
  ]);

  // useGesture invokes every handler key it sees, including undefined ones.
  const bind = useGesture(
    !isEdition2 && !deviceIsMobile && !reducedMotion
      ? {
          onMove: ({ xy: [px, py], event }) => {
            if (
              !canHover() ||
              ('pointerType' in event && isTouchOrPenPointer(event.pointerType)) ||
              shouldIgnoreCompatibilityMouseEvent(
                touchGestureRef.current,
                Date.now()
              )
            ) {
              return;
            }
            if (CardRef.current && CardRef.current.getBoundingClientRect) {
              const { left, top, width, height } =
                CardRef.current.getBoundingClientRect();
              const centerX = left + width / 2;
              const centerY = top + height / 2;
              const relativeX = px - centerX;
              const relativeY = py - centerY;
              return api.start({
                rotateX: calcClassicX(relativeY),
                rotateY: calcClassicY(relativeX),
                scale: 1
              });
            }
          },
          onHover: ({ hovering }) => {
            if (
              shouldIgnoreCompatibilityMouseEvent(
                touchGestureRef.current,
                Date.now()
              )
            ) {
              return;
            }
            return !hovering && api.start({ rotateX: 0, rotateY: 0, scale: 1 });
          }
        }
      : {}
  );

  const cardStyle = useMemo(
    () =>
      isEdition2
        ? ({
            willChange: 'transform, opacity',
            ...getCardEntranceTimingVars(card?.id)
          } as React.CSSProperties)
        : {
            transform: 'perspective(600px)',
            x,
            y,
            rotateX,
            rotateY,
            rotateZ,
            scale,
            willChange: 'transform, opacity'
          },
    [isEdition2, card?.id, x, y, rotateX, rotateY, rotateZ, scale]
  );

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        width: fluid ? '100%' : undefined
      }}
      className="unselectable"
    >
      <div
        ref={WrapperRef}
        style={{
          cursor: onClick ? 'pointer' : 'default',
          width: fluid ? '100%' : undefined
        }}
        onClick={onClick}
      >
        <Card
          card={card}
          compact={compact}
          bind={bind}
          detailShown={detailShown}
          flippable={flippable}
          fluid={fluid}
          fullSize={fullSize}
          initialFlipped={initialFlipped}
          innerRef={CardRef}
          isAnimated={isAnimated}
          cardStyle={cardStyle}
          onClearPendingClickSuppression={
            touchTiltEnabled ? handleClearPendingClickSuppression : undefined
          }
          onFlipChange={onFlipChange}
          onMouseLeave={handleMouseLeave}
          onMouseMove={handleMouseMove}
          onMousePointerActivity={
            touchTiltEnabled ? handleMousePointerActivity : undefined
          }
          onTouchLostPointerCapture={
            touchTiltEnabled ? handleTouchPointerEnd : undefined
          }
          onTouchPointerCancel={
            touchTiltEnabled ? handleTouchPointerEnd : undefined
          }
          onTouchPointerDown={
            touchTiltEnabled ? handleTouchPointerDown : undefined
          }
          onTouchPointerMove={
            touchTiltEnabled ? handleTouchPointerMove : undefined
          }
          onTouchPointerUp={
            touchTiltEnabled ? handleTouchPointerEnd : undefined
          }
          overrideDefinitions={overrideDefinitions}
          shouldSuppressClick={
            touchTiltEnabled ? handleShouldSuppressClick : undefined
          }
          touchTiltEnabled={touchTiltEnabled}
        />
      </div>
    </div>
  );

  function calcClassicX(py: number) {
    let next = py * CLASSIC_ROTATE_X_FACTOR;
    if (Math.abs(next) > CLASSIC_MAX_ROTATE_X) {
      next = next < 0 ? -CLASSIC_MAX_ROTATE_X : CLASSIC_MAX_ROTATE_X;
    }
    return next;
  }

  function calcClassicY(px: number) {
    let next = px * CLASSIC_ROTATE_Y_FACTOR;
    if (Math.abs(next) > CLASSIC_MAX_ROTATE_Y) {
      next = next < 0 ? -CLASSIC_MAX_ROTATE_Y : CLASSIC_MAX_ROTATE_Y;
    }
    return next;
  }

  function applyTiltAtPoint(
    clientX: number,
    clientY: number,
    source: 'mouse' | 'touch'
  ) {
    const boundsEl = WrapperRef.current || CardRef.current;
    if (!CardRef.current || !boundsEl || reducedMotion) return;
    const point = computeNormalizedCardPoint(
      clientX,
      clientY,
      boundsEl.getBoundingClientRect()
    );
    if (!point) return;

    if (isEdition2) {
      const target = computeEd2TiltTarget({
        normX: point.normX,
        normY: point.normY,
        hasTiltCraft: hasEd2TiltCraft
      });
      const s = springRef.current;
      s.targetRx = target.targetRx;
      s.targetRy = target.targetRy;
      s.targetLift = target.targetLift;
      s.targetScale = target.targetScale;
      wakeEd2Spring();
    } else {
      if (source === 'touch') {
        const classicTilt = computeClassicTouchTilt({
          normX: point.normX,
          normY: point.normY
        });
        api.start({
          rotateX: classicTilt.rotateX,
          rotateY: classicTilt.rotateY,
          scale: classicTilt.scale
        });
      }
      if (isClassicGlossy) {
        const glossyVars = computeClassicGlossyVars(point);
        CardRef.current.style.setProperty(
          '--classic-grad-pos',
          glossyVars.gradPos
        );
        CardRef.current.style.setProperty(
          '--classic-sprk-pos',
          glossyVars.sprkPos
        );
        CardRef.current.style.setProperty(
          '--classic-sprk-opc',
          glossyVars.sprkOpc
        );
      }
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (isAnimated) {
      setIsAnimated(false);
    }
  }

  function resetTouchTiltToRest() {
    if (CardRef.current) {
      delete CardRef.current.dataset.touchTilting;
    }
    if (isEdition2) {
      const s = springRef.current;
      s.targetRx = 0;
      s.targetRy = 0;
      s.targetLift = 0;
      s.targetScale = 1;
      if (!reducedMotion) {
        wakeEd2Spring();
      }
    } else {
      api.start({ rotateX: 0, rotateY: 0, scale: 1 });
      if (CardRef.current) {
        CardRef.current.style.setProperty('--classic-grad-pos', '50% 50%');
        CardRef.current.style.setProperty('--classic-sprk-pos', '50% 50%');
        CardRef.current.style.setProperty('--classic-sprk-opc', '1');
      }
    }
  }

  function attachWindowPointerFallback(pointerId: number) {
    windowPointerFallbackCleanupRef.current?.();
    windowPointerFallbackCleanupRef.current = null;
    if (typeof window === 'undefined') return;

    const handleWindowPointerEnd = (nativeEvent: PointerEvent) => {
      if (nativeEvent.pointerId !== pointerId) return;
      cleanup();
      const { ended } = endTouchTilt(touchGestureRef.current, {
        pointerId: nativeEvent.pointerId,
        now: Date.now(),
        suppressClick: shouldSuppressClickForPointerEndType(nativeEvent.type)
      });
      if (ended) {
        resetTouchTiltToRest();
      }
    };
    const cleanup = () => {
      window.removeEventListener('pointerup', handleWindowPointerEnd);
      window.removeEventListener('pointercancel', handleWindowPointerEnd);
      if (windowPointerFallbackCleanupRef.current === cleanup) {
        windowPointerFallbackCleanupRef.current = null;
      }
    };
    windowPointerFallbackCleanupRef.current = cleanup;
    window.addEventListener('pointerup', handleWindowPointerEnd);
    window.addEventListener('pointercancel', handleWindowPointerEnd);
  }

  function handleTouchPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!touchTiltEnabled) return;
    if (!isTouchOrPenPointer(event.pointerType)) {
      clearPendingTouchClickSuppression(touchGestureRef.current);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target && !event.currentTarget.contains(target)) {
      clearPendingTouchClickSuppression(touchGestureRef.current);
      return;
    }
    if (isInteractiveCardTarget(target)) {
      clearPendingTouchClickSuppression(touchGestureRef.current);
      markTouchMouseIgnore(touchGestureRef.current, Date.now());
      return;
    }
    const { started } = beginTouchTilt(touchGestureRef.current, {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      isPrimary: event.isPrimary
    });
    if (!started) return;
    windowPointerFallbackCleanupRef.current?.();
    windowPointerFallbackCleanupRef.current = null;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      attachWindowPointerFallback(event.pointerId);
    }
    if (CardRef.current) {
      CardRef.current.dataset.touchTilting = 'true';
    }
    applyTiltAtPoint(event.clientX, event.clientY, 'touch');
  }

  function handleTouchPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!touchTiltEnabled || !isTouchOrPenPointer(event.pointerType)) return;
    const { active } = moveTouchTilt(touchGestureRef.current, {
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY
    });
    if (!active) return;
    applyTiltAtPoint(event.clientX, event.clientY, 'touch');
  }

  function handleTouchPointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    const { ended } = endTouchTilt(touchGestureRef.current, {
      pointerId: event.pointerId,
      now: Date.now(),
      suppressClick: shouldSuppressClickForPointerEndType(event.type)
    });
    if (!ended) return;
    windowPointerFallbackCleanupRef.current?.();
    windowPointerFallbackCleanupRef.current = null;
    if (event.type === 'pointerup' || event.type === 'pointercancel') {
      try {
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore if pointer capture was already released by the browser.
      }
    }
    resetTouchTiltToRest();
  }

  function handleMousePointerActivity() {
    clearCompatibilityMouseIgnore(touchGestureRef.current);
  }

  function handleClearPendingClickSuppression() {
    clearPendingTouchClickSuppression(touchGestureRef.current);
  }

  function handleShouldSuppressClick() {
    return shouldSuppressTouchTiltClick(touchGestureRef.current, Date.now());
  }

  function handleMouseLeave() {
    if (
      shouldIgnoreCompatibilityMouseEvent(touchGestureRef.current, Date.now())
    ) {
      return;
    }
    if (isEdition2) {
      // Smoothly coast card tilt + reflection glare + Fresnel + diffraction hue back to rest!
      const s = springRef.current;
      s.targetRx = 0;
      s.targetRy = 0;
      s.targetLift = 0;
      s.targetScale = 1;
      if (!deviceIsMobile && !reducedMotion) {
        wakeEd2Spring();
      }
    } else if (CardRef.current) {
      CardRef.current.style.setProperty('--classic-grad-pos', '50% 50%');
      CardRef.current.style.setProperty('--classic-sprk-pos', '50% 50%');
      CardRef.current.style.setProperty('--classic-sprk-opc', '1');
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    if (
      animateOnMouseLeave &&
      !resolvedIsBurned &&
      (!isEdition2 || hasEd2TiltCraft) &&
      !reducedMotion
    ) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        setIsAnimated(true);
      }, 500);
    }
  }

  function handleMouseMove(event: React.MouseEvent<HTMLDivElement>) {
    const nativeMouse = event.nativeEvent as MouseEvent & {
      sourceCapabilities?: { firesTouchEvents?: boolean };
    };
    if (
      reducedMotion ||
      deviceIsMobile ||
      !canHover() ||
      nativeMouse?.sourceCapabilities?.firesTouchEvents ||
      shouldIgnoreCompatibilityMouseEvent(touchGestureRef.current, Date.now())
    ) {
      return;
    }
    applyTiltAtPoint(event.clientX, event.clientY, 'mouse');
  }
}
