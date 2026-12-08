import React, { useMemo } from 'react';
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
  itemName: string;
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
  const requiredKarmaPoints = useMemo(() => {
    if (!isLeveled) {
      return karmaPointTable[itemKey];
    }
    return karmaPointTable[itemKey][currentLvl || 0];
  }, [currentLvl, isLeveled, itemKey]);
  const previouslyRequiredKarmaPoints = useMemo(() => {
    if (!isLeveled || !currentLvl) {
      return 0;
    }
    return karmaPointTable[itemKey][currentLvl - 1];
  }, [currentLvl, isLeveled, itemKey]);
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
  const showHeader = Boolean(
    itemName && (locked || !hideHeaderWhenUnlocked)
  );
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
      className={`${homePanelClass} ${settingsPanelCardClass}`}
      style={panelStyle}
    >
      {showHeader && (
        <div className={headerRowClass}>
          <div className={titleGroupClass}>
            {emblemSrc ? (
              <span
                className={`${emblemTileClass} ${
                  locked
                    ? isReady
                      ? emblemTileReadyClass
                      : emblemTileLockedClass
                    : emblemTileUnlockedClass
                }`}
              >
                <img src={emblemSrc} alt={itemName} />
                {isLeveled && (currentLvl || 0) > 0 ? (
                  <span className={emblemLevelBadgeClass}>
                    Lv.{currentLvl}
                  </span>
                ) : null}
              </span>
            ) : locked && onUnlock ? (
              <span className={isReady ? readyIconBadgeClass : lockedIconBadgeClass}>
                {upgradeIcon && notUpgraded ? (
                  <span className={compactCustomIconClass}>{upgradeIcon}</span>
                ) : (
                  <Icon icon={isReady ? 'unlock' : 'lock'} />
                )}
              </span>
            ) : null}
            <span className={titleTextClass}>{itemName}</span>
          </div>
          {locked && requiredKarmaPoints ? (
            <span className={isReady ? readyPillClass : reqPillClass}>
              {requirementLabel}
            </span>
          ) : !locked && unlockedStatusLabel ? (
            <span className={readyPillClass}>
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
                color={isReady ? '#16a34a' : ''}
                progress={unlockProgress}
                startLabel={progressStartLabel}
                endLabel={progressEndLabel}
              />
            ) : null}

            <div className={unlockFooterRowClass}>
              {requiredKarmaPoints ? (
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
          children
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
