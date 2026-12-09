import React, {
  startTransition,
  useEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import { css, cx } from '@emotion/css';
import ErrorBoundary from '~/components/ErrorBoundary';
import {
  groupRouletteLegend,
  normalizeRouletteSegments,
  pickRouletteTargetAngle,
  segmentFill,
  type RouletteSegment
} from '~/helpers/rouletteGeometry';

const DEFAULT_WHEEL_SIZE = 280;
const DEFAULT_SPIN_DURATION = 3200;
const MIN_SPIN_DURATION = 1500;
const MAX_SPIN_DURATION = 4200;
const INITIAL_FAST_SPINS = 15;
// The wheel is drawn in a 200-unit box and scales with its container, so a
// narrow phone shrinks it without a CSS transform (which kept its old space).
const VIEW = 200;
const CENTER = VIEW / 2;
const WEDGE_RADIUS = 80;
const PEG_COUNT = 24;

export {
  groupRouletteLegend,
  normalizeRouletteSegments,
  pickRouletteTargetAngle,
  segmentFill
} from '~/helpers/rouletteGeometry';
export type {
  NormalizedRouletteSegment,
  RouletteSegment
} from '~/helpers/rouletteGeometry';

export interface RouletteOutcome<TData = unknown> {
  outcomeKey: string;
  message?: string;
  data?: TData;
}

export type RouletteResolveResult<TData = unknown> =
  | {
      type: 'outcome';
      outcome: RouletteOutcome<TData>;
    }
  | {
      type: 'cancel';
    };

interface RouletteProps<TData = unknown> {
  segments: RouletteSegment[];
  spinButtonDisabled?: boolean;
  spinButtonLabel?: React.ReactNode;
  spinButtonDisabledLabel?: React.ReactNode;
  costLabel?: React.ReactNode;
  onResolveOutcome: () => Promise<RouletteResolveResult<TData>>;
  onOutcomeResolved?: (outcome: RouletteOutcome<TData>) => void;
  onSpinComplete?: (outcome: RouletteOutcome<TData>) => void;
  onCancel?: () => void;
  onError?: (error: unknown) => void;
  wheelSize?: number;
  // The odds strip under the wheel (each segment's share of the weights).
  showLegend?: boolean;
  // Replaces the default odds strip (Bonus Chance's honest odds panel).
  legend?: React.ReactNode;
  // The landed result's card body; the server message by default.
  renderOutcome?: (outcome: RouletteOutcome<TData>) => React.ReactNode;
  // Shown under the result once the wheel stops (WordModal's
  // "Next · Battle <word>"), never while it spins.
  postSpinAction?: (outcome: RouletteOutcome<TData>) => React.ReactNode;
}

export default function Roulette<TData = unknown>(props: RouletteProps<TData>) {
  return (
    <ErrorBoundary componentPath="components/Roulette">
      <RouletteInner {...props} />
    </ErrorBoundary>
  );
}

function polar(angleDeg: number, radius: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CENTER + radius * Math.sin(rad),
    y: CENTER - radius * Math.cos(rad)
  };
}

// A wedge from startDeg to endDeg, clockwise from 12 o'clock (the same
// origin the spin math and the old conic-gradient used).
function wedgePath(startDeg: number, endDeg: number) {
  if (endDeg - startDeg >= 359.999) {
    return `M ${CENTER} ${CENTER - WEDGE_RADIUS} A ${WEDGE_RADIUS} ${WEDGE_RADIUS} 0 1 1 ${CENTER - 0.01} ${CENTER - WEDGE_RADIUS} Z`;
  }
  const a = polar(startDeg, WEDGE_RADIUS);
  const b = polar(endDeg, WEDGE_RADIUS);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${CENTER} ${CENTER} L ${a.x} ${a.y} A ${WEDGE_RADIUS} ${WEDGE_RADIUS} 0 ${large} 1 ${b.x} ${b.y} Z`;
}


function RouletteInner<TData = unknown>({
  segments,
  spinButtonDisabled = false,
  spinButtonLabel = 'Spin',
  spinButtonDisabledLabel,
  costLabel,
  onResolveOutcome,
  onOutcomeResolved,
  onSpinComplete,
  onCancel,
  onError,
  wheelSize = DEFAULT_WHEEL_SIZE,
  showLegend = true,
  legend,
  renderOutcome,
  postSpinAction
}: RouletteProps<TData>) {
  // The landed outcome, set once when the wheel stops (one render, after the
  // animation: nothing re-renders while it spins).
  const [landed, setLanded] = useState<RouletteOutcome<TData> | null>(null);
  const [hasSpun, setHasSpun] = useState(false);

  const wheelRef = useRef<HTMLDivElement>(null);
  const labelContainerRef = useRef<SVGGElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const currentAngleRef = useRef(0);
  const animationRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const targetAngleRef = useRef<number>(0);
  const spinDurationRef = useRef(DEFAULT_SPIN_DURATION);
  const isSpinningRef = useRef(false);
  const resolvedOutcomeRef = useRef<RouletteOutcome<TData> | null>(null);

  const normalizedSegments = useMemo(
    () => normalizeRouletteSegments(segments),
    [segments]
  );
  const legendGroups = useMemo(
    () => groupRouletteLegend(normalizedSegments),
    [normalizedSegments]
  );

  const pegs = useMemo(
    () =>
      Array.from({ length: PEG_COUNT }, (_, index) =>
        polar((index / PEG_COUNT) * 360, 92)
      ),
    []
  );

  const wheelBoxStyles = useMemo(
    () => css`
      position: relative;
      width: 100%;
      max-width: calc(${wheelSize} * var(--px));
      aspect-ratio: 1;
    `,
    [wheelSize]
  );

  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  return (
    <div className={rootStyles} data-roulette="">
      <div className={wheelBoxStyles}>
        {/* Static bezel: metallic ring and its tick pegs. */}
        <svg className={layerStyles} viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
          <defs>
            <linearGradient id="roulette-bezel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#f8fafc" />
              <stop offset="0.5" stopColor="#e2e8f0" />
              <stop offset="1" stopColor="#cbd5e1" />
            </linearGradient>
          </defs>
          <circle cx={CENTER} cy={CENTER} r={99} fill="url(#roulette-bezel)" stroke="#cbd5e1" strokeWidth={1} />
          <circle cx={CENTER} cy={CENTER} r={85} fill="#1e293b" />
          {pegs.map((peg, index) => (
            <circle key={index} cx={peg.x} cy={peg.y} r={2.1} fill="#ffffff" stroke="#94a3b8" strokeWidth={0.8} />
          ))}
        </svg>
        {/* The wheel turns this layer; its labels fade while it blurs. */}
        <div ref={wheelRef} className={cx(layerStyles, spinLayerStyles)}>
          <svg className={layerStyles} viewBox={`0 0 ${VIEW} ${VIEW}`} role="img" aria-label="Roulette wheel">
            {normalizedSegments.map((segment, index) => (
              <path
                key={index}
                d={wedgePath(segment.startAngle, segment.startAngle + segment.size)}
                fill={segmentFill(segment)}
                stroke="#ffffff"
                strokeWidth={1.6}
                strokeLinejoin="round"
                data-wedge={segment.key}
              />
            ))}
            {normalizedSegments.map((segment, index) =>
              segment.rim ? (
                <path
                  key={`rim-${index}`}
                  className={rimStyles}
                  d={wedgePath(
                    segment.startAngle + 0.6,
                    segment.startAngle + segment.size - 0.6
                  )}
                  fill="none"
                  stroke={segment.rim}
                  strokeWidth={1.4}
                  strokeLinejoin="round"
                  data-wedge-rim={segment.key}
                />
              ) : null
            )}
            {/* Inner shadow ring for depth, flat fills kept crisp. */}
            <circle cx={CENTER} cy={CENTER} r={WEDGE_RADIUS - 2} fill="none" stroke="rgba(15,23,42,0.18)" strokeWidth={4} />
            <g ref={labelContainerRef} className={labelGroupStyles}>
              {normalizedSegments.map((segment, index) => {
                const mid = segment.startAngle + segment.size / 2;
                // A notch too narrow for a radial word carries one upright
                // glyph near the rim, where the wedge is widest.
                const notch = segment.size < 14;
                const at = polar(mid, WEDGE_RADIUS * (notch ? 0.86 : 0.6));
                const small = segment.size < 50 || segment.label.length > 6;
                // Radial labels, flipped on the left half so none reads
                // upside down.
                let rotation = notch ? 0 : mid - 90;
                if (rotation > 90 && rotation < 270) rotation -= 180;
                return (
                  <text
                    key={index}
                    x={at.x}
                    y={at.y}
                    transform={`rotate(${rotation} ${at.x} ${at.y})`}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={segment.labelColor || '#ffffff'}
                    fontSize={notch ? 9 : small ? 9.5 : 12}
                    fontWeight={800}
                    style={{ letterSpacing: '0.02em' }}
                  >
                    {segment.label}
                  </text>
                );
              })}
            </g>
          </svg>
        </div>
        {/* Recessed center medallion with a coin. */}
        <svg className={cx(layerStyles, hubStyles)} viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
          <circle cx={CENTER} cy={CENTER} r={19} fill="#ffffff" stroke="#e2e8f0" strokeWidth={1} />
          <circle cx={CENTER} cy={CENTER} r={14} fill="#0f172a" />
          <circle cx={CENTER} cy={CENTER} r={8} fill="#f5b800" stroke="#d99b00" strokeWidth={1.4} />
          <path d={`M ${CENTER - 3.5} ${CENTER - 3} H ${CENTER + 3.5} M ${CENTER} ${CENTER - 3} V ${CENTER + 4}`} stroke="#7a5200" strokeWidth={1.6} strokeLinecap="round" fill="none" />
        </svg>
        {/* 12 o'clock pointer, pointing down into the wheel. */}
        <div ref={pointerRef} className={pointerStyles} aria-hidden="true">
          <svg viewBox="0 0 34 42" width="100%" height="100%">
            <path d="M17 41 L3 12 A15 15 0 1 1 31 12 Z" fill="#0f172a" stroke="#ffffff" strokeWidth={2} strokeLinejoin="round" />
            <circle cx={17} cy={12} r={4} fill="#f5b800" />
          </svg>
        </div>
      </div>

      {legend ??
        (showLegend && legendGroups.length > 0 && (
          <div className={legendStyles}>
            {legendGroups.map((group) => (
              <span key={group.key}>
                <i style={{ background: group.fill }} />
                {group.label}
                <b>{group.share}%</b>
              </span>
            ))}
          </div>
        ))}

      {!hasSpun && (
        <div className={spinAreaStyles}>
          <button
            type="button"
            className={spinButtonStyles}
            onClick={handleSpin}
            disabled={spinButtonDisabled}
          >
            {spinButtonDisabled
              ? (spinButtonDisabledLabel ?? spinButtonLabel)
              : spinButtonLabel}
          </button>
          {costLabel}
        </div>
      )}
      {landed && (
        <div className={resultAreaStyles} data-roulette-result={landed.outcomeKey}>
          {(renderOutcome || landed.message) && (
            <div className={outcomeCardStyles}>
              {renderOutcome ? renderOutcome(landed) : (
                <div className={outcomeMessageStyles}>{landed.message}</div>
              )}
            </div>
          )}
          {postSpinAction?.(landed)}
        </div>
      )}
    </div>
  );

  async function handleSpin() {
    if (spinButtonDisabled || hasSpun || isSpinningRef.current) return;
    if (!normalizedSegments.length) return;

    isSpinningRef.current = true;
    resolvedOutcomeRef.current = null;
    startTransition(() => {
      setHasSpun(true);
      setLanded(null);
    });

    resetVisualState();

    let spinAngle = 0;
    const warmupStartTime = Date.now();
    const MAX_ROTATION_SPEED = 720;

    function warmUpSpin() {
      const elapsedTime = Date.now() - warmupStartTime;
      const speed = Math.min((elapsedTime / 20) * 20, MAX_ROTATION_SPEED);

      spinAngle += speed * (20 / 1000);
      currentAngleRef.current = spinAngle;

      if (wheelRef.current) {
        wheelRef.current.style.transform = `rotate(${spinAngle}deg)`;
        wheelRef.current.style.filter = 'blur(0px)';
      }
      if (labelContainerRef.current) {
        labelContainerRef.current.style.opacity = '0';
      }

      animationRef.current = requestAnimationFrame(warmUpSpin);
    }

    animationRef.current = requestAnimationFrame(warmUpSpin);

    let resolved: RouletteResolveResult<TData>;
    try {
      resolved = await onResolveOutcome();
    } catch (error: unknown) {
      resetSpinState();
      onError?.(error);
      return;
    }

    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = 0;
    }

    if (resolved.type === 'cancel') {
      resetSpinState();
      onCancel?.();
      return;
    }

    resolvedOutcomeRef.current = resolved.outcome;
    onOutcomeResolved?.(resolved.outcome);

    const warmupElapsed = Date.now() - warmupStartTime;
    const targetTotal = DEFAULT_SPIN_DURATION;
    const adjustedDuration = Math.max(
      MIN_SPIN_DURATION,
      Math.min(MAX_SPIN_DURATION, targetTotal - warmupElapsed)
    );
    spinDurationRef.current = adjustedDuration;

    const angleForOutcome = getTargetAngleForOutcome(
      resolved.outcome.outcomeKey
    );
    targetAngleRef.current =
      angleForOutcome + Math.floor(spinAngle / 360) * 360;
    startTimeRef.current = 0;
    animationRef.current = requestAnimationFrame(animate);
  }

  function animate(timestamp: number) {
    if (!startTimeRef.current) {
      startTimeRef.current = timestamp;
    }
    const elapsed = timestamp - startTimeRef.current;
    const spinDuration = spinDurationRef.current || DEFAULT_SPIN_DURATION;
    const progress = Math.min(elapsed / spinDuration, 1);

    function customEaseOut(t: number) {
      const fastPhase = Math.pow(1 - t, 2);
      const slowPhase = Math.pow(1 - t, 3);
      return 1 - (fastPhase * 0.7 + slowPhase * 0.3);
    }

    const easedProgress = customEaseOut(progress);

    const newOpacity = progress < 0.7 ? 0 : (progress - 0.7) / 0.3;
    if (labelContainerRef.current) {
      labelContainerRef.current.style.opacity = String(newOpacity);
    }

    const blurAmount = progress < 0.6 ? 3 : (0.8 - progress) * 7.5;
    const finalBlur = Math.max(0, blurAmount);

    const totalSpins = INITIAL_FAST_SPINS + 2;
    const newAngle =
      (360 * totalSpins + targetAngleRef.current) * easedProgress;
    currentAngleRef.current = newAngle;

    if (wheelRef.current) {
      wheelRef.current.style.transform = `rotate(${newAngle}deg)`;
      wheelRef.current.style.filter = `blur(${finalBlur}px)`;
    }

    // The pointer flicks as pegs pass, slower as the wheel slows.
    if (pointerRef.current) {
      const flick = progress < 0.92 ? Math.sin(newAngle / 7.5) * (1 - progress) * 12 : 0;
      pointerRef.current.style.transform = `rotate(${flick}deg)`;
    }

    if (progress >= 1) {
      isSpinningRef.current = false;
      if (labelContainerRef.current) {
        labelContainerRef.current.style.opacity = '1';
      }
      if (pointerRef.current) pointerRef.current.style.transform = '';

      const outcome = resolvedOutcomeRef.current;
      startTransition(() => {
        setLanded(outcome);
        if (outcome) {
          onSpinComplete?.(outcome);
        }
      });
      return;
    }
    animationRef.current = requestAnimationFrame(animate);
  }

  function getTargetAngleForOutcome(outcomeKey: string) {
    return pickRouletteTargetAngle(normalizedSegments, outcomeKey) ?? 0;
  }

  function resetVisualState() {
    currentAngleRef.current = 0;
    if (pointerRef.current) pointerRef.current.style.transform = '';
    if (wheelRef.current) {
      wheelRef.current.style.transform = 'rotate(0deg)';
      wheelRef.current.style.filter = 'blur(0px)';
    }
    if (labelContainerRef.current) {
      labelContainerRef.current.style.opacity = '1';
    }
    startTimeRef.current = 0;
    spinDurationRef.current = DEFAULT_SPIN_DURATION;
  }

  function resetSpinState() {
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = 0;
    }
    resolvedOutcomeRef.current = null;
    isSpinningRef.current = false;
    resetVisualState();
    startTransition(() => {
      setLanded(null);
      setHasSpun(false);
    });
  }
}

const rootStyles = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.6rem;
  width: 100%;
`;

const layerStyles = css`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  overflow: visible;
`;

const spinLayerStyles = css`
  will-change: transform, filter;
`;

const hubStyles = css`
  pointer-events: none;
  filter: drop-shadow(0 2px 2px rgba(15, 23, 42, 0.25));
`;

const labelGroupStyles = css`
  transition: opacity 0.3s ease;
  text-shadow: 0 1px 1px rgba(0, 0, 0, 0.25);
`;

const rimStyles = css`
  filter: drop-shadow(0 0 1.6px rgba(255, 211, 77, 0.95));
  animation: roulette-rim-shimmer 2.4s ease-in-out infinite;
  @keyframes roulette-rim-shimmer {
    0%,
    100% {
      opacity: 0.75;
    }
    50% {
      opacity: 1;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const pointerStyles = css`
  position: absolute;
  top: -4%;
  left: 50%;
  width: 11%;
  height: 14%;
  margin-left: -5.5%;
  z-index: 3;
  transform-origin: 50% 28%;
  filter: drop-shadow(0 3px 2px rgba(15, 23, 42, 0.35));
`;

const legendStyles = css`
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem 1.4rem;
  font-size: 1.2rem;
  color: #64748b;
  span {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
  }
  i {
    width: 1rem;
    height: 1rem;
    border-radius: 3px;
    display: inline-block;
  }
  b {
    color: #334155;
    font-weight: 700;
  }
`;

const spinAreaStyles = css`
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6rem;
`;

const spinButtonStyles = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  min-height: 5rem;
  padding: 0 2.4rem;
  font-size: 1.6rem;
  font-weight: 700;
  color: #ffffff;
  border: 1px solid #1f56d8;
  border-radius: 14px;
  cursor: pointer;
  background: #2563eb;
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.22),
    0 3px 0 #1d4ed8,
    0 8px 16px -8px rgba(37, 99, 235, 0.6);
  transition:
    transform 0.08s ease,
    box-shadow 0.08s ease,
    background-color 0.15s ease;
  &:hover:not(:disabled) {
    background: #2f6ef0;
  }
  &:active:not(:disabled) {
    transform: translateY(2px);
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.22),
      0 1px 0 #1d4ed8;
  }
  &:disabled {
    cursor: not-allowed;
    background: #94a3b8;
    border-color: #94a3b8;
    box-shadow: 0 3px 0 #64748b;
  }
`;

const resultAreaStyles = css`
  width: 100%;
  display: grid;
  gap: 1.2rem;
  animation: roulette-result-in 0.4s ease both;
  @keyframes roulette-result-in {
    from {
      opacity: 0;
      transform: translateY(8px);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const outcomeCardStyles = css`
  display: flex;
  align-items: center;
  gap: 1.4rem;
  width: 100%;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 1.4rem 1.6rem;
  box-shadow:
    0 2px 0 #e2e8f0,
    0 12px 24px -14px rgba(15, 23, 42, 0.3);
`;

const outcomeMessageStyles = css`
  flex: 1;
  text-align: center;
  font-size: 1.6rem;
  font-weight: 700;
  color: #0f172a;
`;
