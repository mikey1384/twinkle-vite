import React, { useEffect, useMemo, useRef, useState } from 'react';
import Card from './Card';
import { useGesture } from '@use-gesture/react';
import { useSpring } from '@react-spring/web';
import { Card as CardType } from '~/types';
import { isMobile, isTablet } from '~/helpers';
import { prefersReducedMotion } from './collectorTheme';

const deviceIsMobile = isMobile(navigator) || isTablet(navigator);

const MAX_ROTATE_X = 14;
const MAX_ROTATE_Y = 14;

const ROTATE_X_FACTOR = -0.055;
const ROTATE_Y_FACTOR = 0.095;

export default function AICard({
  animateOnMouseLeave,
  card,
  compact = false,
  detailShown,
  flippable = false,
  fullSize = false,
  onClick,
  ritualMuted = true
}: {
  animateOnMouseLeave?: boolean;
  card: CardType;
  compact?: boolean;
  detailShown?: boolean;
  flippable?: boolean;
  // The card's own detail view: show the original art, not a smaller copy.
  fullSize?: boolean;
  onClick?: () => void;
  ritualMuted?: boolean;
}) {
  const [isAnimated, setIsAnimated] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const CardRef = useRef<HTMLDivElement | null>(null);
  const interactiveTiltEnabled = !deviceIsMobile && !compact;

  const [{ x, y, rotateX, rotateY, rotateZ }, api] = useSpring(() => ({
    rotateX: 0,
    rotateY: 0,
    rotateZ: 0,
    scale: 1,
    zoom: 0,
    x: 0,
    y: 0,
    config: { mass: 2, tension: 260, friction: 22 }
  }));

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const bind = useGesture({
    onMove: interactiveTiltEnabled
      ? ({ xy: [px, py] }) => {
          if (prefersReducedMotion()) return;
          if (CardRef.current && CardRef.current.getBoundingClientRect) {
            const { left, top, width, height } =
              CardRef.current.getBoundingClientRect();

            const centerX = left + width / 2;
            const centerY = top + height / 2;

            const relativeX = px - centerX;
            const relativeY = py - centerY;
            return api.start({
              rotateX: calcX(relativeY),
              rotateY: calcY(relativeX),
              scale: fullSize ? 1.04 : 1.07
            });
          }
        }
      : undefined,
    onHover: interactiveTiltEnabled
      ? ({ hovering }) =>
          !hovering && api.start({ rotateX: 0, rotateY: 0, scale: 1 })
      : undefined
  });

  const cardStyle = useMemo(
    () =>
      interactiveTiltEnabled
        ? {
            transform: 'perspective(900px)',
            x,
            y,
            rotateX,
            rotateY,
            rotateZ,
            display: 'flex',
            alignItems: 'center',
            willChange: 'transform, opacity'
          }
        : {
            display: 'flex',
            alignItems: 'center'
          },
    [interactiveTiltEnabled, x, y, rotateX, rotateY, rotateZ]
  );

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center'
      }}
      className="unselectable"
    >
      <div
        style={{
          cursor: onClick || flippable ? 'pointer' : 'default'
        }}
        onClick={onClick}
      >
        <Card
          card={card}
          compact={compact}
          bind={bind}
          detailShown={detailShown}
          flippable={flippable}
          fullSize={fullSize}
          hasExternalClickHandler={!!onClick}
          innerRef={CardRef}
          isAnimated={isAnimated}
          cardStyle={cardStyle}
          onMouseLeave={handleMouseLeave}
          onMouseMove={handleMouseMove}
          ritualMuted={ritualMuted}
        />
      </div>
    </div>
  );

  function calcX(py: number) {
    let nextRotateX = py * ROTATE_X_FACTOR;

    if (Math.abs(nextRotateX) > MAX_ROTATE_X) {
      nextRotateX = nextRotateX < 0 ? -MAX_ROTATE_X : MAX_ROTATE_X;
    }

    return nextRotateX;
  }

  function calcY(px: number) {
    let nextRotateY = px * ROTATE_Y_FACTOR;

    if (Math.abs(nextRotateY) > MAX_ROTATE_Y) {
      nextRotateY = nextRotateY < 0 ? -MAX_ROTATE_Y : MAX_ROTATE_Y;
    }

    return nextRotateY;
  }

  function handleMouseLeave() {
    if (CardRef.current) {
      CardRef.current.style.setProperty('--card-mx', '50%');
      CardRef.current.style.setProperty('--card-my', '50%');
      CardRef.current.style.setProperty('--card-sheen-opacity', '0');
    }
    if (animateOnMouseLeave && !card.isBurned && !prefersReducedMotion()) {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        setIsAnimated(true);
      }, 500);
    }
  }

  function handleMouseMove(event: React.MouseEvent) {
    if (!interactiveTiltEnabled || !CardRef.current || prefersReducedMotion()) {
      return;
    }
    const { left, top, width, height } =
      CardRef.current.getBoundingClientRect();
    if (!width || !height) return;
    const pctX = Math.max(0, Math.min(100, ((event.clientX - left) / width) * 100));
    const pctY = Math.max(0, Math.min(100, ((event.clientY - top) / height) * 100));
    const distFromCenter = Math.hypot(pctX - 50, pctY - 50) / 70.71;
    const sheenOpacity = Math.min(0.95, 0.35 + distFromCenter * 0.55);

    CardRef.current.style.setProperty('--card-mx', `${pctX.toFixed(1)}%`);
    CardRef.current.style.setProperty('--card-my', `${pctY.toFixed(1)}%`);
    CardRef.current.style.setProperty(
      '--card-sheen-opacity',
      sheenOpacity.toFixed(2)
    );
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (isAnimated) {
      setIsAnimated(false);
    }
  }
}
