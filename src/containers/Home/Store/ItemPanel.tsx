import React, {
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import Icon from '~/components/Icon';
import Button from '~/components/Button';
import ProgressBar from '~/components/ProgressBar';
import { css } from '@emotion/css';
import { addCommasToNumber } from '~/helpers/stringHelpers';
import { karmaPointTable } from '~/constants/defaultValues';
import { Color, mobileMaxWidth } from '~/constants/css';
import { useKeyContext } from '~/contexts';
import { homePanelClass } from '~/theme/homePanels';
import { useHomePanelVars } from '~/theme/hooks/useHomePanelVars';
import { KARMA_ITEM_EMBLEMS } from './karmaItemEmblems';
import MaxLevelItemInfo from './MaxLevelItemInfo';
import { celebrationBadgeClass } from './celebrationBadge';
import {
  BAR_EASE_TRANSITION,
  BAR_FILL_HOLD_MS,
  CELEBRATION_MS,
  celebrationKeepsProgressBar,
  detectKarmaUpgrade,
  shouldShowItemHeader,
  upgradeWasRequested,
  type KarmaUpgradeCelebration
} from './karmaUpgradeCelebration';

type BarPhase = 'idle' | 'fill' | 'reset' | 'ease';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export default function ItemPanel({
  children,
  currentLvl,
  itemKey,
  itemName,
  itemDescription,
  isLeveled,
  locked: notUnlocked,
  hideHeaderWhenUnlocked = false,
  showDescriptionWhenUnlocked = false,
  unlockedStatusLabel,
  loading,
  maxLvl,
  style,
  karmaPoints,
  onUnlock,
  unlocking,
  upgradeIcon
}: {
  children?: React.ReactNode;
  currentLvl?: number;
  itemKey: string;
  // omitted when the item's max-level body carries its own title
  itemName?: string;
  itemDescription?: React.ReactNode;
  isLeveled?: boolean;
  maxLvl?: number;
  karmaPoints?: number;
  locked?: boolean;
  hideHeaderWhenUnlocked?: boolean;
  showDescriptionWhenUnlocked?: boolean;
  unlockedStatusLabel?: string;
  loading?: boolean;
  onUnlock?: () => void;
  style?: React.CSSProperties;
  unlocking?: boolean;
  upgradeIcon?: React.ReactNode;
}) {
  const userId = useKeyContext((v) => v.myState.userId);
  const { accentTint, panelVars, themeStyles } = useHomePanelVars(0.08, {
    neutralSurface: true
  });
  // Settings also uses this panel for items that have no KP requirement.
  const table = Object.hasOwn(karmaPointTable, itemKey)
    ? karmaPointTable[itemKey as keyof typeof karmaPointTable]
    : undefined;
  const requiredKarmaPoints =
    typeof table === 'number' ? table : table?.[currentLvl || 0];
  const previouslyRequiredKarmaPoints =
    isLeveled && currentLvl && typeof table === 'object' ? table[currentLvl - 1] : 0;
  const displayedPreviouslyRequiredKarmaPoints = useMemo(() => {
    if (!previouslyRequiredKarmaPoints) return null;
    return addCommasToNumber(previouslyRequiredKarmaPoints || 0);
  }, [previouslyRequiredKarmaPoints]);
  const displayedRequiredKarmaPoints = useMemo(() => {
    if (!requiredKarmaPoints) return null;
    return addCommasToNumber(requiredKarmaPoints || 0);
  }, [requiredKarmaPoints]);
  const unlockProgress = useMemo(() => {
    if (!requiredKarmaPoints) return 0;
    const denom = Math.max(
      1,
      (requiredKarmaPoints || 0) - previouslyRequiredKarmaPoints
    );
    return Math.floor(
      Math.min(
        Math.max(((karmaPoints || 0) - previouslyRequiredKarmaPoints) * 100, 0) /
          denom,
        100
      )
    );
  }, [karmaPoints, previouslyRequiredKarmaPoints, requiredKarmaPoints]);
  const locked = useMemo(() => {
    return notUnlocked || (isLeveled && (currentLvl || 0) < (maxLvl || 0));
  }, [currentLvl, notUnlocked, isLeveled, maxLvl]);
  const notUpgraded = useMemo(() => {
    return !notUnlocked && isLeveled && (currentLvl || 0) < (maxLvl || 0);
  }, [currentLvl, isLeveled, maxLvl, notUnlocked]);
  const isReady = Boolean(
    locked && requiredKarmaPoints && (karmaPoints || 0) >= requiredKarmaPoints
  );
  const requirementLabel = useMemo(() => {
    if (isReady) return notUpgraded ? 'Ready to upgrade' : 'Ready to unlock';
    return `Requires ${displayedRequiredKarmaPoints} KP`;
  }, [displayedRequiredKarmaPoints, isReady, notUpgraded]);

  const panelStyle = useMemo(
    () =>
      ({
        ...panelVars,
        ['--home-panel-surface' as const]: '#ffffff',
        ['--home-panel-border' as const]: '#e2e8f0',
        ['--home-panel-color' as const]: '#334155',
        ['--home-panel-gap' as const]: '1.2rem',
        ['--home-panel-padding' as const]: '1.9rem 2.2rem',
        ['--home-panel-mobile-padding' as const]: '1.5rem 1.4rem',
        ['--home-panel-card-border' as const]: '#e2e8f0',
        ['--home-panel-tint' as const]:
          themeStyles.hoverBg || accentTint || Color.logoBlue(0.12),
        ...style
      }) as React.CSSProperties,
    [accentTint, panelVars, style, themeStyles.hoverBg]
  );

  const emblemSrc = KARMA_ITEM_EMBLEMS[itemKey] || null;
  const showHeader = shouldShowItemHeader({
    itemName, locked: Boolean(locked), hideHeaderWhenUnlocked,
    isLeveled, currentLvl, maxLvl, hasMaxLevelBody: Boolean(userId && children)
  });

  const upgradeRequestedAtRef = useRef<number | null>(null);
  const snapshotRef = useRef({ userId, notUnlocked: Boolean(notUnlocked), level: currentLvl || 0 });
  const [celebration, setCelebration] = useState<
    (KarmaUpgradeCelebration & { key: number; reducedMotion: boolean }) | null
  >(null);
  const [barPhase, setBarPhase] = useState<BarPhase>('idle');
  const timersRef = useRef<number[]>([]);
  const frameRef = useRef<number | null>(null);

  function clearAnimation() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
  }

  useLayoutEffect(() => clearAnimation, []);

  useLayoutEffect(() => {
    const next = { userId, notUnlocked: Boolean(notUnlocked), level: currentLvl || 0 };
    const prev = snapshotRef.current;
    snapshotRef.current = next;
    if (prev.userId !== userId) {
      clearAnimation();
      upgradeRequestedAtRef.current = null;
      setCelebration(null);
      setBarPhase('idle');
      return;
    }
    if (!upgradeWasRequested(upgradeRequestedAtRef.current, Date.now())) return;
    const detected = detectKarmaUpgrade({ prev, next, isLeveled, maxLvl });
    if (!detected) return;
    upgradeRequestedAtRef.current = null;
    const reducedMotion = prefersReducedMotion();
    clearAnimation();
    setCelebration({ ...detected, key: Date.now(), reducedMotion });
    const keepsBar = celebrationKeepsProgressBar({
      kind: detected.kind, isLeveled, level: next.level, maxLvl
    });
    if (keepsBar && !reducedMotion) {
      setBarPhase('fill');
      timersRef.current.push(window.setTimeout(() => {
        setBarPhase('reset');
        // Let the empty bar paint before easing to the next tier.
        frameRef.current = window.requestAnimationFrame(() => {
          frameRef.current = window.requestAnimationFrame(() => {
            frameRef.current = null;
            setBarPhase('ease');
          });
        });
      }, BAR_FILL_HOLD_MS));
    } else {
      setBarPhase('idle');
    }
    timersRef.current.push(window.setTimeout(() => {
      clearAnimation();
      setCelebration(null);
      setBarPhase('idle');
    }, CELEBRATION_MS));
  }, [currentLvl, isLeveled, maxLvl, notUnlocked, userId]);

  // The badge replaces a status line without moving anything: the footer
  // status beside the Upgrade button the member just pressed, else the
  // max-level body's status pill, else the header's status slot, else a
  // corner of the card.
  const showsFooter = Boolean(userId) && Boolean(locked);
  const showsBody = Boolean(userId) && !locked;
  const maxLevelBody =
    showsBody &&
    React.isValidElement(children) &&
    children.type === MaxLevelItemInfo
      ? (children as React.ReactElement<
          React.ComponentProps<typeof MaxLevelItemInfo>
        >)
      : null;
  const badgePlacement: 'footer' | 'body' | 'header' | 'corner' = showsFooter
    ? 'footer'
    : maxLevelBody
      ? 'body'
      : showHeader
        ? 'header'
        : 'corner';
  const renderedChildren =
    maxLevelBody && celebration
      ? React.cloneElement(maxLevelBody, {
          celebrationLabel: celebration.label,
          celebrationKey: celebration.key
        })
      : children;
  const celebrationBadge = celebration ? (
    <span
      key={`badge-${celebration.key}`}
      className={celebrationBadgeClass}
      role="status"
    >
      {celebration.label}
    </span>
  ) : null;

  const displayedProgress =
    barPhase === 'fill' ? 100 : barPhase === 'reset' ? 0 : unlockProgress;
  const barTransition =
    barPhase === 'fill'
      ? 'width 0.2s ease-out'
      : barPhase === 'reset'
        ? 'none'
        : BAR_EASE_TRANSITION;
  const barColor =
    barPhase === 'fill' ? '#f59e0b' : isReady ? '#16a34a' : '';
  const barFillStyle: React.CSSProperties | undefined =
    barPhase === 'fill'
      ? {
          boxShadow:
            '0 0 12px rgba(245, 158, 11, 0.75), inset 0 0 6px rgba(255, 255, 255, 0.55)',
          background: 'linear-gradient(90deg, #f59e0b, #fbbf24, #fde68a)'
        }
      : undefined;
  const progressStartLabel = isLeveled
    ? displayedPreviouslyRequiredKarmaPoints
      ? `Level ${currentLvl || 1} · ${displayedPreviouslyRequiredKarmaPoints} KP`
      : '0 KP'
    : '0 KP';
  const progressEndLabel = displayedRequiredKarmaPoints
    ? isLeveled
      ? `Level ${(currentLvl || 0) + 1} · ${displayedRequiredKarmaPoints} KP`
      : `${displayedRequiredKarmaPoints} KP`
    : null;

  return (
    <div
      className={`${homePanelClass} ${settingsPanelCardClass}${
        celebration
          ? ` ${
              celebration.reducedMotion
                ? celebratingStillClass
                : celebratingClass
            }`
          : ''
      }`}
      style={panelStyle}
      data-celebrating={celebration ? celebration.kind : undefined}
    >
      {celebration && (
        <>
          {!celebration.reducedMotion && (
            <span
              key={`shimmer-${celebration.key}`}
              className={shimmerLayerClass}
              aria-hidden="true"
            />
          )}
          {badgePlacement === 'corner' && (
            <span className={celebrationCornerClass}>{celebrationBadge}</span>
          )}
        </>
      )}
      {showHeader && (
        <div className={headerRowClass}>
          <div className={titleGroupClass}>
            {emblemSrc ? (
              <span
                data-karma-emblem
                className={`${emblemTileClass} ${
                  locked
                    ? isReady
                      ? emblemTileReadyClass
                      : emblemTileLockedClass
                    : emblemTileUnlockedClass
                }`}
              >
                <img src={emblemSrc} alt={itemName || ''} />
                {isLeveled && (currentLvl || 0) > 0 ? (
                  <span className={emblemLevelBadgeClass}>
                    Lv.{currentLvl}
                  </span>
                ) : null}
              </span>
            ) : locked && onUnlock ? (
              <span
                data-karma-emblem
                className={isReady ? readyIconBadgeClass : lockedIconBadgeClass}
              >
                {upgradeIcon && notUpgraded ? (
                  <span className={compactCustomIconClass}>{upgradeIcon}</span>
                ) : (
                  <Icon icon={isReady ? 'unlock' : 'lock'} />
                )}
              </span>
            ) : null}
            <span className={titleTextClass}>{itemName}</span>
          </div>
          {badgePlacement === 'header' && celebrationBadge ? (
            celebrationBadge
          ) : locked && requiredKarmaPoints ? (
            <span
              data-karma-status-pill
              className={isReady ? readyPillClass : reqPillClass}
            >
              {requirementLabel}
            </span>
          ) : !locked && unlockedStatusLabel ? (
            <span data-karma-status-pill className={readyPillClass}>
              <Icon icon="check" style={{ marginRight: '0.4rem' }} />
              {unlockedStatusLabel}
            </span>
          ) : null}
        </div>
      )}

      {(locked || showDescriptionWhenUnlocked) && itemDescription && (
        <div className={descriptionClass}>{itemDescription}</div>
      )}
      {!requiredKarmaPoints &&
        !userId &&
        !showDescriptionWhenUnlocked &&
        itemDescription && (
          <div className={descriptionClass}>{itemDescription}</div>
        )}

      {userId &&
        (locked ? (
          <>
            {requiredKarmaPoints ? (
              <ProgressBar
                color={barColor}
                progress={displayedProgress}
                fillTransition={barTransition}
                fillStyle={barFillStyle}
                startLabel={progressStartLabel}
                endLabel={progressEndLabel}
              />
            ) : null}

            <div className={unlockFooterRowClass}>
              {badgePlacement === 'footer' && celebrationBadge ? (
                celebrationBadge
              ) : requiredKarmaPoints ? (
                <p className={isReady ? readyStatusTextClass : shortfallTextClass}>
                  {isReady ? (
                    <>
                      <Icon
                        icon="check-circle"
                        style={{ marginRight: '0.5rem' }}
                      />
                      Ready to {notUpgraded ? 'upgrade' : 'unlock'} (
                      {addCommasToNumber(karmaPoints || 0)} /{' '}
                      {displayedRequiredKarmaPoints} KP)
                    </>
                  ) : (
                    <>
                      Need <b>{displayedRequiredKarmaPoints} KP</b> to{' '}
                      {notUpgraded ? 'upgrade' : 'unlock'} · You have{' '}
                      <b>{addCommasToNumber(karmaPoints || 0)} KP</b>
                    </>
                  )}
                </p>
              ) : (
                <span />
              )}
              {onUnlock ? (
                <Button
                  disabled={!isReady}
                  loading={unlocking || loading}
                  variant={isReady ? 'solid' : 'outline'}
                  color={isReady ? 'success' : 'neutral'}
                  tone={isReady ? 'raised' : 'flat'}
                  shape="rounded"
                  size="md"
                  onClick={async () => {
                    upgradeRequestedAtRef.current = Date.now();
                    await onUnlock();
                  }}
                >
                  <Icon icon={notUpgraded ? 'level-up' : 'unlock'} />
                  <span>{notUpgraded ? 'Upgrade' : 'Unlock'}</span>
                </Button>
              ) : (
                <span className={comingSoonBadgeClass}>Coming soon</span>
              )}
            </div>
          </>
        ) : (
          renderedChildren
        ))}
    </div>
  );
}

const settingsPanelCardClass = css`
  border-radius: 14px;
  font-family: var(--tw-font-ui);
  @media (max-width: ${mobileMaxWidth}) {
    border-radius: 0;
  }
`;

const celebrationGold = 'rgba(245, 158, 11, 0.55)';

const celebratingClass = css`
  animation: karmaCardGlow ${CELEBRATION_MS}ms ease-out both;
  [data-karma-emblem] {
    animation: karmaEmblemPop 620ms cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  @keyframes karmaCardGlow {
    0% {
      box-shadow: 0 0 0 0 ${celebrationGold};
    }
    18% {
      box-shadow:
        0 0 0 2px ${celebrationGold},
        0 8px 28px rgba(245, 158, 11, 0.22);
    }
    100% {
      box-shadow: 0 0 0 0 rgba(245, 158, 11, 0);
    }
  }
  @keyframes karmaEmblemPop {
    0% {
      transform: scale(1);
      box-shadow: 0 0 0 0 rgba(245, 158, 11, 0);
    }
    45% {
      transform: scale(1.12);
      box-shadow:
        0 0 0 3px rgba(251, 191, 36, 0.85),
        0 0 18px rgba(245, 158, 11, 0.55);
    }
    100% {
      transform: scale(1);
      box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.35);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    animation: none;
    [data-karma-emblem] {
      animation: none;
    }
  }
`;

// reduced motion: the badge alone, plus a static gold ring on the emblem
const celebratingStillClass = css`
  [data-karma-emblem] {
    box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.7);
  }
`;

const shimmerLayerClass = css`
  position: absolute;
  inset: 0;
  z-index: 2;
  overflow: hidden;
  border-radius: inherit;
  pointer-events: none;
  &::before {
    content: '';
    position: absolute;
    top: -20%;
    bottom: -20%;
    left: 0;
    width: 45%;
    background: linear-gradient(
      105deg,
      rgba(253, 230, 138, 0) 0%,
      rgba(253, 230, 138, 0.55) 45%,
      rgba(255, 251, 235, 0.85) 50%,
      rgba(253, 230, 138, 0.55) 55%,
      rgba(253, 230, 138, 0) 100%
    );
    transform: translateX(-120%) skewX(-12deg);
    animation: karmaShimmer 1.1s cubic-bezier(0.4, 0, 0.2, 1) 0.08s both;
  }
  @keyframes karmaShimmer {
    to {
      transform: translateX(340%) skewX(-12deg);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    display: none;
  }
`;

const celebrationCornerClass = css`
  position: absolute;
  top: 1.2rem;
  right: 1.4rem;
  z-index: 3;
  pointer-events: none;
`;

const headerRowClass = css`
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 0.8rem 1rem;
`;

const titleGroupClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.9rem;
  max-width: 100%;
  flex: 1 1 max-content;
`;

const titleTextClass = css`
  overflow-wrap: anywhere;
  font-weight: 700;
  font-size: 1.75rem;
  line-height: 1.3;
  color: var(--tw-ink, #0f172a);
  @media (max-width: ${mobileMaxWidth}) {
    font-size: 1.6rem;
  }
`;

const emblemTileClass = css`
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 58px;
  height: 58px;
  flex-shrink: 0;
  border-radius: 12px;
  overflow: hidden;
  background: #f8fafc;
  transition:
    filter 0.2s ease,
    box-shadow 0.2s ease,
    border-color 0.2s ease;
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
  @media (max-width: ${mobileMaxWidth}) {
    width: 52px;
    height: 52px;
    border-radius: 10px;
  }
`;

const emblemTileLockedClass = css`
  border: 1px solid #cbd5e1;
  img {
    filter: grayscale(0.75) opacity(0.72);
  }
`;

const emblemTileReadyClass = css`
  border: 1px solid #f59e0b;
  box-shadow:
    0 0 0 2px #f59e0b,
    0 4px 12px rgba(245, 158, 11, 0.28);
`;

const emblemTileUnlockedClass = css`
  border: 1px solid #cbd5e1;
  box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
`;

const emblemLevelBadgeClass = css`
  position: absolute;
  right: 3px;
  bottom: 3px;
  padding: 1px 5px;
  border-radius: 6px;
  background: rgba(15, 23, 42, 0.86);
  color: #ffffff;
  font-size: 10px;
  font-weight: 800;
  line-height: 1.3;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
`;

const lockedIconBadgeClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  flex-shrink: 0;
  border-radius: 10px;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #475569;
  font-size: 1.5rem;
`;

const readyIconBadgeClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 3.6rem;
  height: 3.6rem;
  flex-shrink: 0;
  border-radius: 10px;
  background: #eaf8eb;
  border: 1px solid #bbf7d0;
  color: #15803d;
  font-size: 1.5rem;
`;

const compactCustomIconClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  svg {
    width: 1.6rem !important;
    height: 1.6rem !important;
    font-size: 1.6rem !important;
  }
`;

const reqPillClass = css`
  flex-shrink: 0;
  font-size: 1.3rem;
  padding: 0.35rem 1rem;
  border-radius: 9999px;
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #475569;
  font-weight: 600;
  white-space: nowrap;
`;

const readyPillClass = css`
  flex-shrink: 0;
  font-size: 1.3rem;
  padding: 0.35rem 1rem;
  border-radius: 9999px;
  border: 1px solid #bbf7d0;
  background: #eaf8eb;
  color: #15803d;
  font-weight: 700;
  white-space: nowrap;
`;

const descriptionClass = css`
  margin: 0;
  font-size: 1.45rem;
  font-weight: 400;
  line-height: 1.55;
  color: #475569;
`;

const unlockFooterRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.9rem 1.2rem;
  margin-top: 0.4rem;
`;

const readyStatusTextClass = css`
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  color: #15803d;
`;

const shortfallTextClass = css`
  margin: 0;
  font-size: 1.35rem;
  font-weight: 400;
  color: #64748b;
  b {
    color: #334155;
    font-weight: 600;
  }
`;

const comingSoonBadgeClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.35rem 1rem;
  border-radius: 9999px;
  background: #f1f5f9;
  color: #64748b;
  font-size: 1.3rem;
  font-weight: 600;
`;
