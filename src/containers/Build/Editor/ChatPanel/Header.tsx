import React, { useEffect, useId, useMemo, useState } from 'react';
import { css } from '@emotion/css';
import AiEnergyCard from '~/components/AiEnergyCard';
import Button from '~/components/Button';
import Icon from '~/components/Icon';
import Modal from '~/components/Modal';
import ProgressBar from '~/components/ProgressBar';
import { Color, mobileMaxWidth } from '~/constants/css';
import { workshopThemeClass } from './workshopTheme';
import {
  BuildAiUsagePolicy,
  BuildCopilotPolicy,
  BuildLumineChatVisibility,
  BuildLumineMode,
  BuildLumineModel,
  BuildLumineModelPreference,
  BuildRunEvent,
  LimitProgressItem,
  LumineModelSelectionControl
} from './types';
import {
  buildLimitProgressItem,
  formatBytes,
  formatStepLabel,
  formatTokenCount
} from './helpers/utils';
import {
  getAdvancedLumineModelOptions,
  getAvailableLumineModes,
  getLumineModelOption,
  getLumineSelectionForMode,
  LUMINE_MODE_LABELS,
  normalizeLumineModelSelection
} from '../helpers/lumineModelSelection';

// The chat panel is a fixed-height flex column. The header used to shrink
// to its min-height with overflow visible, so its wrapped rows (share
// control, Energy bar) painted over the Build plan panel on narrow columns.
// Now it keeps its full height while there is room, is capped at 40% of the
// column, and scrolls inside itself when it must give way (short landscape
// tablets, an open Android keyboard, limits expanded): never over its
// neighbours, never pushing the Composer out.
const headerClass = css`
  /* A small shrink weight: the Build plan panel's body gives way first;
     the header only scrolls once the panel is down to its floor. */
  flex: 0 0.1 auto;
  min-width: 0;
  max-height: 40%;
  overflow-y: auto;
  overscroll-behavior: contain;
  min-height: min(var(--build-workspace-header-height), 40%);
  padding: 0.55rem 1rem 0 1rem;
  background: #fff;
  display: grid;
  align-items: center;
  row-gap: 0.4rem;
  border-bottom: 1px solid var(--ui-border);
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.9rem 1rem;
  }
`;

const headerTopRowClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  flex-wrap: wrap;
`;

const headerTitleClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 800;
  color: var(--chat-text);
  font-size: var(--build-workshop-title-font-size);
`;

const headerActionsClass = css`
  margin-left: auto;
  min-width: 0;
  max-width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.55rem;
  flex-wrap: wrap;
`;

const minimizedRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  min-height: 2.45rem;
`;

const minimizedHeaderClass = css`
  min-height: 0;
  padding: 0.55rem 1rem;
  @media (max-width: ${mobileMaxWidth}) {
    padding: 0.55rem 1rem;
  }
`;

const compactHeaderClass = css`
  flex-shrink: 0;
  min-width: 0;
  display: grid;
  gap: 0.65rem;
  padding: 0.65rem 1rem;
  border-bottom: 1px solid var(--ui-border);
  background: #fff;
`;

const compactToolbarClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem;
  button,
  select {
    min-height: 32px;
  }
`;

const dialogHeaderClass = css`
  width: 100%;
  grid-template-columns: minmax(0, 1fr);
  max-height: none;
  overflow: visible;
  border-bottom: 0;
`;

const noticeLinkClass = css`
  border: 0;
  padding: 0.3rem 0;
  background: none;
  color: #1d4ed8;
  font: inherit;
  font-size: var(--build-workshop-label-font-size);
  text-align: left;
  cursor: pointer;
`;

const headerIconButtonClass = css`
  flex: 0 0 auto;
  width: 2.45rem;
  height: 2.45rem;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--ui-border);
  border-radius: 999px;
  background: #fff;
  color: var(--chat-text);
  font-size: 1.1rem;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background-color 0.15s ease,
    transform 0.15s ease;
  &:hover,
  &:focus-visible {
    border-color: var(--theme-border);
    background: rgba(65, 140, 235, 0.08);
    transform: translateY(-1px);
    outline: none;
  }
`;

const headerPillButtonClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.4rem;
  border: 1px solid var(--ui-border);
  background: #fff;
  color: var(--chat-text);
  border-radius: 999px;
  min-width: 8.5rem;
  padding: 0.42rem 1.1rem;
  font-size: var(--build-workshop-small-font-size);
  font-weight: 800;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
  &:hover,
  &:focus-visible {
    border-color: var(--theme-border);
    transform: translateY(-1px);
    outline: none;
  }
`;

function HeaderMinimizeToggle({
  minimized,
  onToggle
}: {
  minimized: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={minimized ? 'Expand Lumine header' : 'Minimize Lumine header'}
      title={minimized ? 'Expand header' : 'Minimize header'}
      className={headerIconButtonClass}
    >
      <Icon icon={minimized ? 'expand' : 'compress'} />
    </button>
  );
}

interface HeaderProps {
  compact?: boolean;
  short?: boolean;
  copilotPolicy: BuildCopilotPolicy | null;
  aiUsagePolicy: BuildAiUsagePolicy | null;
  lumineChatVisibilityControl?: {
    value: BuildLumineChatVisibility;
    savedValue: BuildLumineChatVisibility;
    loading: boolean;
    error: string;
    onSave: (
      value: BuildLumineChatVisibility
    ) => Promise<boolean | void> | boolean | void;
    teamNotice?: string | null;
    onDismissTeamNotice?: () => void;
    choiceRecorded?: boolean;
  } | null;
  lumineModelSelectionControl?: LumineModelSelectionControl | null;
  pageFeedbackEvents: BuildRunEvent[];
  twinkleCoins: number;
  purchasingGenerationReset: boolean;
  generationResetError: string;
  generationResetUi: {
    resetCost: number;
    resetPurchasesToday: number;
  } | null;
  limitsExpanded: boolean;
  minimized: boolean;
  onPurchaseGenerationReset: () => Promise<void> | void;
  onOpenRuntimeUploadsManager: () => void;
  onToggleLimitsExpanded: () => void;
  onToggleMinimized: () => void;
}

export default function Header({
  compact = false,
  short = false,
  copilotPolicy,
  aiUsagePolicy,
  lumineChatVisibilityControl,
  lumineModelSelectionControl,
  pageFeedbackEvents,
  twinkleCoins,
  purchasingGenerationReset,
  generationResetError,
  generationResetUi,
  limitsExpanded,
  minimized,
  onPurchaseGenerationReset,
  onOpenRuntimeUploadsManager,
  onToggleLimitsExpanded,
  onToggleMinimized
}: HeaderProps) {
  // Presentation choice belongs to the header, not the selected mode or
  // either layout branch. Only the explicit Advanced toggle closes it.
  const [advancedModelsShown, setAdvancedModelsShown] = useState(false);
  const [settingsShown, setSettingsShown] = useState(false);
  useEffect(() => {
    if (!compact && settingsShown) {
      setSettingsShown(false);
      if (limitsExpanded) onToggleLimitsExpanded();
    }
  }, [compact, settingsShown, limitsExpanded, onToggleLimitsExpanded]);
  const dailyGenerationUsage = useMemo(() => {
    if (!aiUsagePolicy) return null;
    if (typeof aiUsagePolicy.energyPercent === 'number') {
      return Math.max(0, Math.min(100, aiUsagePolicy.energyPercent));
    }
    if (Number(aiUsagePolicy.generationRequestsPerDay || 0) <= 0) return null;
    return Math.max(
      0,
      Math.min(
        100,
        (Number(aiUsagePolicy.generationRequestsToday || 0) /
          Number(aiUsagePolicy.generationRequestsPerDay || 1)) *
          100
      )
    );
  }, [aiUsagePolicy]);
  const expandedLimitItems = useMemo(() => {
    if (!copilotPolicy) return [];
    const { limits, usage } = copilotPolicy;
    return [
      buildLimitProgressItem({
        id: 'project-size',
        label: 'Current project size',
        used: usage.currentProjectBytes,
        limit: limits.maxProjectBytes,
        text: `${formatBytes(usage.currentProjectBytes)} / ${formatBytes(limits.maxProjectBytes)}`,
        caption: `${formatBytes(usage.projectBytesRemaining)} left`,
        color: 'pink'
      }),
      buildLimitProgressItem({
        id: 'published-storage',
        label: 'Published build storage',
        used: usage.publishedBuildStorageBytes,
        limit: limits.maxPublishedBuildStorageBytes,
        text: `${formatBytes(usage.publishedBuildStorageBytes)} / ${formatBytes(limits.maxPublishedBuildStorageBytes)}`,
        caption: `${formatBytes(usage.publishedBuildStorageRemaining)} left across ${formatTokenCount(usage.publishedBuildCount)} published build${usage.publishedBuildCount === 1 ? '' : 's'}`,
        color: 'logoBlue'
      }),
      buildLimitProgressItem({
        id: 'runtime-file-storage',
        label: 'Lumine file storage',
        used: usage.runtimeFileStorageBytes,
        limit: limits.maxRuntimeFileStorageBytes,
        text: `${formatBytes(usage.runtimeFileStorageBytes)} / ${formatBytes(limits.maxRuntimeFileStorageBytes)}`,
        caption: copilotPolicy.storageLimitApproval?.karmaAppStorageBytes
          ? `${formatBytes(usage.runtimeFileStorageRemaining)} left for this app · Karma covers ${formatBytes(copilotPolicy.storageLimitApproval.karmaAppStorageBytes)} per app`
          : `${formatBytes(usage.runtimeFileStorageRemaining)} left across ${formatTokenCount(usage.runtimeFileCount)} uploaded file${usage.runtimeFileCount === 1 ? '' : 's'}`,
        color: 'pink'
      }),
      buildLimitProgressItem({
        id: 'project-files',
        label: 'Files in this project',
        used: usage.projectFileCount,
        limit: limits.maxFilesPerProject,
        text: `${formatTokenCount(usage.projectFileCount)} / ${formatTokenCount(limits.maxFilesPerProject)} files`,
        color: 'logoBlue'
      })
    ].filter(Boolean) as LimitProgressItem[];
  }, [copilotPolicy]);
  const visiblePageFeedbackEvents = pageFeedbackEvents.slice(-3).reverse();
  const energyCard =
    dailyGenerationUsage != null ? (
      <AiEnergyCard
        variant="inline"
        energyPercent={dailyGenerationUsage}
        energyPolicy={aiUsagePolicy}
        refillTimeDisplay="popover"
        energySegments={aiUsagePolicy?.energySegments}
        energySegmentsRemaining={aiUsagePolicy?.energySegmentsRemaining}
        resetNeeded={!!generationResetUi}
        resetCost={generationResetUi?.resetCost}
        resetPurchaseNumber={
          generationResetUi
            ? generationResetUi.resetPurchasesToday + 1
            : undefined
        }
        twinkleCoins={twinkleCoins}
        rechargeLoading={purchasingGenerationReset}
        rechargeError={generationResetError}
        onRecharge={
          generationResetUi ? () => onPurchaseGenerationReset() : undefined
        }
      />
    ) : null;

  if (minimized && !compact) {
    return (
      <div className={`${headerClass} ${minimizedHeaderClass}`}>
        <div className={minimizedRowClass}>
          {lumineModelSelectionControl ? (
            <LumineModelSelectionSettings
              control={lumineModelSelectionControl}
              advancedShown={advancedModelsShown}
              onToggleAdvanced={handleToggleAdvancedModels}
              compact
            />
          ) : null}
          {lumineChatVisibilityControl ? (
            <LumineChatVisibilitySettings
              control={lumineChatVisibilityControl}
              compact
            />
          ) : null}
          {energyCard ? (
            <div
              className={css`
                flex: 1 1 ${generationResetUi ? '18rem' : '16rem'};
                min-width: ${generationResetUi ? '18rem' : '16rem'};
              `}
            >
              {energyCard}
            </div>
          ) : null}
          <HeaderMinimizeToggle minimized onToggle={onToggleMinimized} />
        </div>
        {lumineChatVisibilityControl?.teamNotice ? (
          <LumineChatTeamNotice control={lumineChatVisibilityControl} />
        ) : null}
        {visiblePageFeedbackEvents.length > 0 ? (
          <div
            className={css`
              display: grid;
              gap: 0.55rem;
            `}
          >
            {visiblePageFeedbackEvents.map((event) => (
              <FeedbackNotice key={event.id} event={event} />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const expandedHeader = (
    <div className={`${headerClass}${compact ? ` ${dialogHeaderClass}` : ''}`}>
      <div className={headerTopRowClass}>
        <div className={headerTitleClass}>
          <Icon icon="sparkles" />
          Lumine
        </div>
        {lumineModelSelectionControl || lumineChatVisibilityControl ? (
          <div className={headerActionsClass}>
            {lumineModelSelectionControl ? (
              <LumineModelSelectionSettings
                control={lumineModelSelectionControl}
                advancedShown={advancedModelsShown}
                onToggleAdvanced={handleToggleAdvancedModels}
              />
            ) : null}
            {lumineChatVisibilityControl ? (
              <LumineChatVisibilitySettings
                control={lumineChatVisibilityControl}
              />
            ) : null}
          </div>
        ) : null}
      </div>
      {lumineChatVisibilityControl?.teamNotice ? (
        <LumineChatTeamNotice control={lumineChatVisibilityControl} />
      ) : null}
      {copilotPolicy ? (
        <div
          className={css`
            margin-top: 0.4rem;
            margin-bottom: 1rem;
            display: flex;
            flex-direction: column;
            gap: 0.7rem;
            font-size: var(--build-workshop-body-font-size);
            color: var(--chat-text);
          `}
        >
          {energyCard}
          {limitsExpanded ? (
            <div
              className={css`
                margin-top: 0.1rem;
                padding-top: 0.2rem;
                display: flex;
                flex-direction: column;
                gap: 0.8rem;
              `}
            >
              <div
                className={css`
                  display: grid;
                  grid-template-columns: repeat(2, minmax(0, 1fr));
                  gap: 0.8rem;
                  @media (max-width: ${mobileMaxWidth}) {
                    grid-template-columns: 1fr;
                  }
                `}
              >
                {expandedLimitItems.map((item) => (
                  <div
                    key={item.id}
                    className={css`
                      border: 1px solid var(--ui-border);
                      border-radius: 12px;
                      background: #fff;
                      padding: 0.9rem 0.95rem 0.8rem;
                    `}
                  >
                    <div
                      className={css`
                        display: flex;
                        align-items: center;
                        justify-content: space-between;
                        gap: 0.6rem;
                        margin-bottom: 0.35rem;
                      `}
                    >
                      <span
                        className={css`
                          font-size: var(--build-workshop-label-font-size);
                          font-weight: 800;
                          color: var(--chat-text);
                        `}
                      >
                        {item.label}
                      </span>
                      <span
                        className={css`
                          font-size: var(--build-workshop-small-font-size);
                          font-family:
                            'SF Mono', 'Menlo', 'Consolas', monospace;
                          color: var(--chat-text);
                          opacity: 0.7;
                        `}
                      >
                        {Math.round(item.progress)}%
                      </span>
                    </div>
                    <ProgressBar
                      progress={item.progress}
                      text={item.text}
                      color={item.color}
                      style={{ marginTop: '-0.15rem' }}
                    />
                    {item.caption ? (
                      <div
                        className={css`
                          margin-top: 0.38rem;
                          font-size: var(--build-workshop-small-font-size);
                          line-height: 1.35;
                          color: var(--chat-text);
                          opacity: 0.68;
                        `}
                      >
                        {item.caption}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
              <div
                className={css`
                  border: 1px solid var(--ui-border);
                  border-radius: 12px;
                  background: #fff;
                  padding: 0.95rem 1rem;
                  display: grid;
                  grid-template-columns: repeat(2, minmax(0, 1fr));
                  gap: 0.7rem 1rem;
                  @media (max-width: ${mobileMaxWidth}) {
                    grid-template-columns: 1fr;
                  }
                `}
              >
                <LimitStat
                  label="Single file max"
                  value={`${formatTokenCount(copilotPolicy.limits.maxFileLines)} effective lines`}
                />
                <LimitStat
                  label="Uploaded file max"
                  value={formatBytes(copilotPolicy.limits.maxRuntimeFileBytes)}
                />
              </div>
              <div
                className={css`
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  gap: 0.75rem;
                  flex-wrap: wrap;
                  border: 1px solid var(--ui-border);
                  border-radius: 12px;
                  background: #fff;
                  padding: 0.9rem 1rem;
                `}
              >
                <div
                  className={css`
                    display: flex;
                    flex-direction: column;
                    gap: 0.2rem;
                  `}
                >
                  <span
                    className={css`
                      font-size: var(--build-workshop-label-font-size);
                      font-weight: 800;
                      color: var(--chat-text);
                    `}
                  >
                    Manage uploaded files
                  </span>
                  <span
                    className={css`
                      font-size: var(--build-workshop-meta-font-size);
                      color: var(--chat-text);
                      opacity: 0.7;
                    `}
                  >
                    Delete older Lumine file uploads across your builds to free
                    space.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onOpenRuntimeUploadsManager}
                  className={css`
                    border: 1px solid rgba(36, 99, 235, 0.18);
                    background: rgba(59, 130, 246, 0.08);
                    color: #1d4ed8;
                    border-radius: 999px;
                    padding: 0.46rem 0.95rem;
                    font-size: var(--build-workshop-meta-font-size);
                    font-weight: 800;
                    cursor: pointer;
                    white-space: nowrap;
                  `}
                >
                  Manage uploads
                </button>
              </div>
            </div>
          ) : null}
          <div
            className={css`
              display: flex;
              justify-content: center;
              align-items: center;
              flex-wrap: wrap;
              gap: 0.5rem;
              padding-top: 0.65rem;
            `}
          >
            {!compact ? (
              <button
                type="button"
                onClick={onToggleMinimized}
                className={headerPillButtonClass}
                aria-label="Minimize Lumine header"
              >
                <Icon icon="compress" />
                Minimize
              </button>
            ) : null}
            <button
              type="button"
              onClick={onToggleLimitsExpanded}
              className={headerPillButtonClass}
            >
              <Icon icon={limitsExpanded ? 'chevron-up' : 'chevron-down'} />
              {limitsExpanded ? 'Collapse' : 'Expand'}
            </button>
          </div>
        </div>
      ) : null}
      {visiblePageFeedbackEvents.length > 0 ? (
        <div
          className={css`
            display: grid;
            gap: 0.55rem;
          `}
        >
          {visiblePageFeedbackEvents.map((event) => (
            <FeedbackNotice key={event.id} event={event} />
          ))}
        </div>
      ) : null}
    </div>
  );

  if (!compact) return expandedHeader;

  return (
    <>
      <div className={compactHeaderClass} aria-label="Lumine toolbar">
        <div className={compactToolbarClass}>
          {lumineModelSelectionControl ? (
            <LumineModelSelectionSettings
              control={lumineModelSelectionControl}
              advancedShown={false}
              showModeLabel
              onToggleAdvanced={() => {
                setAdvancedModelsShown(true);
                setSettingsShown(true);
              }}
              compact
            />
          ) : (
            <b>Lumine</b>
          )}
          <div className={headerActionsClass}>
            {short && dailyGenerationUsage != null ? (
              <button
                type="button"
                className={headerPillButtonClass}
                aria-label={`AI Energy: ${Math.round(dailyGenerationUsage)}%. Open settings`}
                aria-haspopup="dialog"
                onClick={() => setSettingsShown(true)}
              >
                <Icon icon="bolt" /> {Math.round(dailyGenerationUsage)}%
              </button>
            ) : null}
            {lumineChatVisibilityControl ? (
              <LumineChatVisibilitySettings
                control={lumineChatVisibilityControl}
                compact
              />
            ) : null}
            <button
              type="button"
              className={headerPillButtonClass}
              aria-haspopup="dialog"
              onClick={() => setSettingsShown(true)}
            >
              <Icon icon="sliders" /> Settings
            </button>
          </div>
        </div>
        {!short ? energyCard : null}
        {lumineChatVisibilityControl?.teamNotice ? (
          <button
            type="button"
            className={noticeLinkClass}
            onClick={() => setSettingsShown(true)}
          >
            <Icon icon="users" /> Your team can see this chat · Details
          </button>
        ) : null}
        {visiblePageFeedbackEvents.length > 0 ? (
          <button
            type="button"
            className={noticeLinkClass}
            onClick={() => setSettingsShown(true)}
          >
            <Icon icon="info-circle" /> {visiblePageFeedbackEvents.length}{' '}
            Lumine notice{visiblePageFeedbackEvents.length === 1 ? '' : 's'} ·
            View
          </button>
        ) : null}
      </div>
      <Modal
        isOpen={settingsShown}
        onClose={handleCloseSettings}
        title="Lumine settings"
        aria-label="Lumine settings"
        className={workshopThemeClass}
        size="md"
        bodyPadding="1rem"
      >
        {expandedHeader}
      </Modal>
    </>
  );

  function handleToggleAdvancedModels() {
    setAdvancedModelsShown((shown) => !shown);
  }

  function handleCloseSettings() {
    setSettingsShown(false);
    // The dialog's expanded details must not hide the desktop composer if
    // the panel is widened later.
    if (limitsExpanded) onToggleLimitsExpanded();
  }
}

function LumineModelSelectionSettings({
  control,
  advancedShown,
  onToggleAdvanced,
  compact = false,
  showModeLabel = false
}: {
  control: LumineModelSelectionControl;
  advancedShown: boolean;
  onToggleAdvanced: () => void;
  compact?: boolean;
  showModeLabel?: boolean;
}) {
  const modelDescriptionId = useId();
  const availableModes = getAvailableLumineModes(control.modelOptions);
  const selectedOption = getLumineModelOption(
    control.modelOptions,
    control.value.model,
    control.value.mode
  );
  const advancedModelOptions = getAdvancedLumineModelOptions({
    mode: control.value.mode,
    modelOptions: control.modelOptions
  });
  const hasAdvancedModelOptions = advancedModelOptions.length > 0;
  const showModelDescription =
    advancedShown &&
    hasAdvancedModelOptions &&
    (control.value.mode === 'medium' || control.value.mode === 'superheavy') &&
    Boolean(selectedOption.description);

  return (
    <div
      className={css`
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 0.5rem;
        flex-wrap: wrap;
        max-width: 100%;
        [role='dialog'] & {
          label,
          select,
          button,
          > span {
            font-size: 1.2rem;
          }
          label,
          button {
            min-height: 3.6rem;
          }
          select {
            max-width: 13rem;
          }
        }
      `}
    >
      <LumineSelect
        label="Mode"
        value={control.value.mode}
        disabled={control.loading}
        compact={compact && !showModeLabel}
        icon="robot"
        onChange={handleModeChange}
      >
        {availableModes.map((mode) => (
          <option key={mode} value={mode}>
            {LUMINE_MODE_LABELS[mode]}
          </option>
        ))}
      </LumineSelect>
      {control.value.mode === 'auto' && !compact ? (
        <span
          className={css`
            font-size: 1rem;
            color: #475569;
          `}
        >
          Model chosen per request
        </span>
      ) : null}
      {hasAdvancedModelOptions ? (
        <button
          type="button"
          disabled={control.loading}
          aria-expanded={advancedShown}
          aria-label="Toggle advanced Lumine model choices"
          title="Advanced model choices"
          onClick={onToggleAdvanced}
          className={css`
            min-height: 2.45rem;
            display: inline-flex;
            align-items: center;
            gap: 0.4rem;
            order: ${compact ? -1 : 0};
            border: 1px solid var(--ui-border);
            border-radius: 999px;
            background: #fff;
            padding: ${compact ? '0 0.72rem' : '0 0.85rem'};
            color: #1d4ed8;
            font-size: 1rem;
            font-weight: 900;
            cursor: ${control.loading ? 'not-allowed' : 'pointer'};
          `}
        >
          <Icon icon="gear" />
          {compact ? '' : ' Advanced'}
        </button>
      ) : null}
      {advancedShown && hasAdvancedModelOptions ? (
        <LumineSelect
          label="Model"
          value={selectedOption.model}
          disabled={control.loading}
          compact={compact}
          icon="bolt"
          descriptionId={showModelDescription ? modelDescriptionId : undefined}
          onChange={handleModelChange}
        >
          {advancedModelOptions.map((option) => (
            <option key={option.model} value={option.model}>
              {option.label}
            </option>
          ))}
        </LumineSelect>
      ) : null}
      {showModelDescription ? (
        <span
          id={modelDescriptionId}
          className={css`
            flex-basis: 100%;
            /* Keep the picker width stable when the description changes. */
            contain: ${compact ? 'none' : 'inline-size'};
            text-align: right;
            font-size: 1rem;
            color: #475569;
          `}
        >
          {selectedOption.description}
        </span>
      ) : null}
      {control.error ? (
        <span
          className={css`
            flex-basis: 100%;
            text-align: right;
            color: #be123c;
            font-size: 1rem;
            font-weight: 800;
          `}
        >
          {control.error}
        </span>
      ) : null}
    </div>
  );

  function saveSelection(nextSelection: BuildLumineModelPreference) {
    void Promise.resolve(control.onSave(nextSelection));
  }

  function handleModeChange(value: string) {
    const nextSelection = getLumineSelectionForMode({
      mode: value as BuildLumineMode,
      modelOptions: control.modelOptions
    });
    if (nextSelection) {
      saveSelection(nextSelection);
    }
  }

  function handleModelChange(value: string) {
    const nextOption = getLumineModelOption(
      control.modelOptions,
      value as BuildLumineModel,
      control.value.mode
    );
    saveSelection(
      normalizeLumineModelSelection({
        selection: {
          model: value as BuildLumineModel,
          reasoningEffort: nextOption.defaultReasoningEffort,
          mode: nextOption.mode
        },
        modelOptions: control.modelOptions
      })
    );
  }
}

function LumineSelect({
  label,
  value,
  disabled,
  compact = false,
  icon,
  descriptionId,
  children,
  onChange
}: {
  label: string;
  value: string;
  disabled?: boolean;
  compact?: boolean;
  icon?: string;
  descriptionId?: string;
  children: React.ReactNode;
  onChange: (value: string) => void;
}) {
  if (compact) {
    return (
      <label
        title={label}
        className={css`
          position: relative;
          flex: 0 0 auto;
          width: 2.45rem;
          height: 2.45rem;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid var(--ui-border);
          border-radius: 999px;
          background: #fff;
          color: #1d4ed8;
          font-size: 1.1rem;
          cursor: ${disabled ? 'not-allowed' : 'pointer'};
          transition:
            border-color 0.15s ease,
            background-color 0.15s ease,
            transform 0.15s ease;
          &:focus-within {
            outline: 2px solid currentColor;
            outline-offset: 2px;
          }
          &:hover,
          &:focus-within {
            border-color: var(--theme-border);
            background: rgba(65, 140, 235, 0.08);
            transform: translateY(-1px);
          }
        `}
      >
        {icon ? <Icon icon={icon} /> : null}
        <select
          value={value}
          disabled={disabled}
          aria-label={label}
          aria-describedby={descriptionId}
          onChange={(event) => onChange(event.target.value)}
          className={css`
            position: absolute;
            inset: 0;
            width: 100%;
            height: 100%;
            margin: 0;
            padding: 0;
            border: none;
            background: transparent;
            color: transparent;
            font: inherit;
            cursor: ${disabled ? 'not-allowed' : 'pointer'};
            &:focus,
            &:focus-visible {
              outline: none;
              box-shadow: none;
            }
          `}
        >
          {children}
        </select>
      </label>
    );
  }
  return (
    <label
      className={css`
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        border: 1px solid var(--ui-border);
        border-radius: 8px;
        background: #fff;
        padding: 0.34rem 0.45rem 0.34rem 0.62rem;
        color: var(--chat-text);
        font-size: 1rem;
        font-weight: 900;
      `}
    >
      <span
        className={css`
          opacity: 0.72;
          white-space: nowrap;
        `}
      >
        {label}
      </span>
      <select
        value={value}
        disabled={disabled}
        aria-describedby={descriptionId}
        onChange={(event) => onChange(event.target.value)}
        className={css`
          min-width: 6rem;
          max-width: 10.5rem;
          border: none;
          background: transparent;
          color: #1d4ed8;
          font: inherit;
          font-size: 1rem;
          font-weight: 900;
          cursor: ${disabled ? 'not-allowed' : 'pointer'};
          &:focus-visible {
            outline: 2px solid currentColor;
            outline-offset: 2px;
          }
        `}
      >
        {children}
      </select>
    </label>
  );
}

function LumineChatTeamNotice({
  control
}: {
  control: {
    teamNotice?: string | null;
    onDismissTeamNotice?: () => void;
  };
}) {
  return (
    <div
      role="status"
      className={css`
        margin-top: 0.6rem;
        display: flex;
        align-items: flex-start;
        gap: 0.6rem;
        padding: 0.6rem 0.75rem;
        border: 1px solid rgba(36, 99, 235, 0.25);
        border-radius: 10px;
        background: rgba(65, 140, 235, 0.08);
        color: #1e3a8a;
        font-size: var(--build-workshop-small-font-size);
        font-weight: 700;
        line-height: 1.4;
      `}
    >
      <Icon
        icon="users"
        className={css`
          margin-top: 0.2rem;
          flex: 0 0 auto;
        `}
      />
      <span
        className={css`
          flex: 1 1 auto;
          min-width: 0;
        `}
      >
        {control.teamNotice}
      </span>
      <button
        type="button"
        onClick={control.onDismissTeamNotice}
        className={css`
          flex: 0 0 auto;
          border: 0;
          border-radius: 999px;
          padding: 0.25rem 0.7rem;
          background: #fff;
          color: #1d4ed8;
          font: inherit;
          font-weight: 900;
          cursor: pointer;
          &:hover,
          &:focus-visible {
            background: rgba(65, 140, 235, 0.16);
            outline: none;
          }
        `}
      >
        Got it
      </button>
    </div>
  );
}

function LumineChatVisibilitySettings({
  control,
  compact = false
}: {
  control: {
    value: BuildLumineChatVisibility;
    savedValue: BuildLumineChatVisibility;
    loading: boolean;
    error: string;
    onSave: (
      value: BuildLumineChatVisibility
    ) => Promise<boolean | void> | boolean | void;
    choiceRecorded?: boolean;
  };
  compact?: boolean;
}) {
  const [modalShown, setModalShown] = useState(false);
  const [draftValue, setDraftValue] = useState<BuildLumineChatVisibility>(
    control.value
  );
  const selectedOption = getLumineChatVisibilityOption(control.value);
  // Until the owner has chosen, saving the default (Team) still counts: it
  // records the choice and retires the "shared with your team" notice.
  const changed = draftValue !== control.savedValue || !control.choiceRecorded;

  useEffect(() => {
    if (!modalShown) {
      setDraftValue(control.value);
    }
  }, [control.value, modalShown]);

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={handleOpenModal}
          className={`${headerIconButtonClass} ${css`
            && {
              color: #1d4ed8;
            }
          `}`}
          aria-label={`Share Lumine chat with ${selectedOption.title}`}
          title={`Share Lumine chat with ${selectedOption.title}`}
        >
          <Icon icon={selectedOption.icon} />
        </button>
      ) : (
        <button
          type="button"
          onClick={handleOpenModal}
          className={css`
            border: 1px solid rgba(36, 99, 235, 0.22);
            background: #fff;
            color: var(--chat-text);
            border-radius: 999px;
            min-height: 2.45rem;
            max-width: 100%;
            padding: 0.35rem 0.85rem;
            display: inline-flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 0.1rem 0.45rem;
            text-align: center;
            font-family: inherit;
            font-size: var(--build-workshop-small-font-size);
            font-weight: 900;
            cursor: pointer;
            transition:
              border-color 0.15s ease,
              background-color 0.15s ease,
              transform 0.15s ease;
            &:hover,
            &:focus-visible {
              border-color: var(--theme-border);
              background: rgba(65, 140, 235, 0.08);
              transform: translateY(-1px);
              outline: none;
            }
          `}
          aria-label="Change Lumine chat sharing"
        >
          <span
            className={css`
              opacity: 0.72;
            `}
          >
            Share Lumine chat with
          </span>
          <span
            className={css`
              display: inline-flex;
              align-items: center;
              gap: 0.35rem;
              color: #1d4ed8;
            `}
          >
            <Icon icon={selectedOption.icon} />
            {selectedOption.title}
          </span>
        </button>
      )}

      {modalShown ? (
        <Modal
          modalKey="LumineChatVisibilitySettingsModal"
          isOpen
          onClose={control.loading ? () => {} : handleCloseModal}
          closeOnBackdropClick={!control.loading}
          title="Lumine Chat Sharing"
          size="sm"
          footer={
            <div>
              <Button
                variant="ghost"
                disabled={control.loading}
                onClick={handleCloseModal}
                style={{ marginRight: '0.7rem' }}
              >
                Cancel
              </Button>
              <Button
                color="logoBlue"
                loading={control.loading}
                disabled={control.loading || !changed}
                onClick={handleSave}
              >
                Save
              </Button>
            </div>
          }
        >
          <div
            className={css`
              display: grid;
              gap: 0.7rem;
            `}
          >
            {lumineChatVisibilityOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                disabled={control.loading}
                onClick={() => setDraftValue(option.value)}
                className={css`
                  width: 100%;
                  border: 1px solid
                    ${
                      draftValue === option.value
                        ? '#1d4ed8'
                        : 'var(--ui-border)'
                    };
                  border-radius: 8px;
                  background: ${
                    draftValue === option.value
                      ? 'rgba(65, 140, 235, 0.12)'
                      : '#fff'
                  };
                  color: var(--chat-text);
                  padding: 0.85rem 0.9rem;
                  display: flex;
                  align-items: flex-start;
                  gap: 0.7rem;
                  text-align: left;
                  font-family: inherit;
                  cursor: ${control.loading ? 'not-allowed' : 'pointer'};
                  transition:
                    border-color 0.15s ease,
                    background-color 0.15s ease;
                  &:hover:not(:disabled),
                  &:focus-visible:not(:disabled) {
                    border-color: #1d4ed8;
                    background: rgba(65, 140, 235, 0.08);
                    outline: none;
                  }
                `}
              >
                <span
                  className={css`
                    width: 2rem;
                    height: 2rem;
                    border-radius: 999px;
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    background: rgba(65, 140, 235, 0.12);
                    color: #1d4ed8;
                    flex: 0 0 auto;
                  `}
                >
                  <Icon icon={option.icon} />
                </span>
                <span
                  className={css`
                    display: grid;
                    gap: 0.2rem;
                    min-width: 0;
                  `}
                >
                  <span
                    className={css`
                      font-size: 1.1rem;
                      font-weight: 900;
                    `}
                  >
                    {option.title}
                  </span>
                  <span
                    className={css`
                      color: ${Color.darkGray()};
                      font-size: 1.1rem;
                      line-height: 1.35;
                    `}
                  >
                    {option.description}
                  </span>
                </span>
              </button>
            ))}
            {control.error ? (
              <span
                className={css`
                  color: #be123c;
                  font-size: var(--build-workshop-small-font-size);
                  font-weight: 800;
                `}
              >
                {control.error}
              </span>
            ) : null}
          </div>
        </Modal>
      ) : null}
      {!modalShown && control.error ? (
        <div
          className={css`
            text-align: right;
            color: #be123c;
            font-size: var(--build-workshop-small-font-size);
            font-weight: 800;
          `}
        >
          {control.error}
        </div>
      ) : null}
    </>
  );

  function handleOpenModal() {
    setDraftValue(control.value);
    setModalShown(true);
  }

  function handleCloseModal() {
    if (control.loading) return;
    setDraftValue(control.value);
    setModalShown(false);
  }

  async function handleSave() {
    if (control.loading || !changed) return;
    const result = await control.onSave(draftValue);
    if (result === false) return;
    setModalShown(false);
  }
}

const lumineChatVisibilityOptions: Array<{
  value: BuildLumineChatVisibility;
  title: string;
  description: string;
  icon: string;
}> = [
  {
    value: 'private',
    title: 'Nobody',
    description: 'Only you can see your Lumine chat history.',
    icon: 'lock'
  },
  {
    value: 'collaborators',
    title: 'Team',
    description: 'Team members can see the chat history.',
    icon: 'users'
  }
];

function getLumineChatVisibilityOption(value: BuildLumineChatVisibility) {
  return (
    lumineChatVisibilityOptions.find((option) => option.value === value) ||
    lumineChatVisibilityOptions[0]
  );
}

function FeedbackNotice({ event }: { event: BuildRunEvent }) {
  const normalizedMessage = String(event.message || '').trim();
  if (!normalizedMessage) return null;

  const label = formatStepLabel(
    String(event.phase || 'build').trim() || 'build'
  );
  const normalizedMessageKey = normalizedMessage.toLowerCase();
  const isErrorLike =
    label === 'Error' ||
    normalizedMessageKey.startsWith('unable ') ||
    normalizedMessageKey.startsWith('please wait') ||
    normalizedMessageKey.includes('failed');
  const isWarningLike = normalizedMessageKey.includes(
    'without a thumbnail instead'
  );
  const accentColor = isErrorLike
    ? Color.rose()
    : isWarningLike
      ? '#b45309'
      : '#1d4ed8';
  const backgroundColor = isErrorLike
    ? 'rgba(244, 63, 94, 0.08)'
    : isWarningLike
      ? 'rgba(245, 158, 11, 0.12)'
      : 'rgba(59, 130, 246, 0.08)';
  const borderColor = isErrorLike
    ? 'rgba(244, 63, 94, 0.16)'
    : isWarningLike
      ? 'rgba(245, 158, 11, 0.2)'
      : 'rgba(59, 130, 246, 0.18)';

  return (
    <div
      className={css`
        border: 1px solid ${borderColor};
        border-radius: 12px;
        background: ${backgroundColor};
        padding: 0.7rem 0.8rem;
        display: grid;
        gap: 0.3rem;
      `}
    >
      <div
        className={css`
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          font-size: var(--build-workshop-small-font-size);
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0;
          color: ${accentColor};
        `}
      >
        <Icon icon={isErrorLike ? 'exclamation-triangle' : 'info-circle'} />
        {label}
      </div>
      <div
        className={css`
          font-size: var(--build-workshop-body-font-size);
          line-height: 1.45;
          color: var(--chat-text);
          white-space: pre-wrap;
          word-break: break-word;
        `}
      >
        {normalizedMessage}
      </div>
    </div>
  );
}

function LimitStat({ label, value }: { label: string; value: string }) {
  return (
    <div
      className={css`
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 0.75rem;
        border: 1px solid var(--ui-border);
        border-radius: 10px;
        background: var(--chat-bg);
        padding: 0.7rem 0.8rem;
      `}
    >
      <span
        className={css`
          font-size: var(--build-workshop-meta-font-size);
          font-weight: 700;
          color: var(--chat-text);
          opacity: 0.72;
        `}
      >
        {label}
      </span>
      <span
        className={css`
          font-size: var(--build-workshop-label-font-size);
          font-weight: 800;
          color: var(--chat-text);
          text-transform: capitalize;
        `}
      >
        {value}
      </span>
    </div>
  );
}
