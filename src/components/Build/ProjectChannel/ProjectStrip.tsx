import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import type { ProjectChannelChatContextValue } from './ChatContext';
import { lazyWithRetry } from '~/helpers/lazyImportHelpers';
import { getProjectChannelDisplayedMemberCount } from '~/helpers/projectChannelMemberCount';
import RunnerSelectorPill from './RunnerSelectorPill';
import BranchMainStatus from './BranchMainStatus';
import { useBranchMainUpdate } from './useBranchMainUpdate';
import ProjectUpdateBar from './ProjectUpdateBar';
import { canUpdateFromChat } from './projectUpdate';
import ShareholderAskSettings from './ShareholderAskSettings';
import type {
  LumineDutyMode,
  ProjectChannelCliAgent,
  ProjectChannelState
} from './types';
import {
  consolidatedChatHeaderStripClass,
  desktopOnlyActionClass,
  menuDividerClass,
  menuNativeItemBtnClass,
  mobileOnlyMenuSectionClass,
  mobileOverflowMenuClass,
  mobileOverflowWrapClass,
  openStudioBtnClass,
  playBtnClass,
  projectStripActionsClass,
  projectStripClass,
  projectStripContainerClass,
  projectStripIdentityClass,
  projectStripMetaClass,
  projectStripStudioMemberCountClass,
  projectStripStudioSubRowClass,
  projectStripStudioTitleClass,
  projectStripSubRowClass,
  projectStripThumbClass,
  projectStripTitleClass,
  projectStripTitleRowClass,
  settingsLabelClass,
  subtleBtnClass,
  unifiedMenuWrapClass,
  versionPillClass
} from './styles';

const BranchSuggestionDialog = lazyWithRetry(() => import('./BranchSuggestionDialog'));

export interface ConsolidatedChatMenuItem {
  key: string;
  label: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  onClick: () => void;
}

export interface ConsolidatedChatHeaderExtras {
  branchReview?: ProjectChannelChatContextValue['branchReview'];
  activeSubchannelId?: number;
  hasActiveLumineRun?: boolean;
  draftActivityKey?: string;
  nativeMenuItems: ConsolidatedChatMenuItem[];
  isSearchActive?: boolean;
  searchInput?: React.ReactNode;
  onCloseSearch?: () => void;
  onOpenInPlacePreview?: () => void;
}

export default function ProjectStrip({
  surface,
  state,
  viewerUserId = 0,
  cliDutyBusy = false,
  onSetDefaultRunner,
  onAssignCliAgent,
  onUpdateCliAgent,
  onRemoveCliAgent,
  onOpenPlay,
  onOpenStudio,
  onOpenInChat,
  onOpenCliGuide,
  onUnlink,
  onOpenArchivedForum,
  archivedForumThreadCount = 0,
  chatHeaderExtras,
  studioTeamMenuItems,
  shareholderAskSettingBusy = false,
  onToggleShareholderAskSetting
}: {
  surface: 'chat' | 'studio';
  state: ProjectChannelState;
  viewerUserId?: number;
  cliDutyBusy?: boolean;
  dutySaving?: boolean;
  shareholderAskSettingBusy?: boolean;
  onToggleShareholderAskSetting?: (allowShareholderAsk: boolean) => Promise<void> | void;
  onDutyModeChange?: (mode: LumineDutyMode) => void;
  onSetDefaultRunner?: (defaultCliAgentId: number | null) => Promise<void> | void;
  onAssignCliAgent?: (input: {
    agentName: string;
    providerLabel?: string;
    dailyTaskLimit?: number | null;
    setAsDefault?: boolean;
  }) => Promise<ProjectChannelCliAgent | null | void> | void;
  onUpdateCliAgent?: (input: {
    agentId: number;
    isEnabled?: boolean;
    dailyTaskLimit?: number | null;
  }) => Promise<void> | void;
  onRemoveCliAgent?: (agentId: number) => Promise<void> | void;
  onOpenPlay: () => void;
  onOpenStudio: () => void;
  onOpenInChat?: () => void;
  onOpenCliGuide: () => void;
  onUnlink?: () => void;
  onOpenArchivedForum?: () => void;
  archivedForumThreadCount?: number;
  chatHeaderExtras?: ConsolidatedChatHeaderExtras;
  studioTeamMenuItems?: ConsolidatedChatMenuItem[];
}) {
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!overflowOpen) return;
    function handlePointerDown(event: MouseEvent) {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(event.target as Node)
      ) {
        setOverflowOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOverflowOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [overflowOpen]);

  const activeBranch = state.activeBranch || null;
  const mainUpdate = useBranchMainUpdate(
    state,
    viewerUserId,
    surface === 'chat' ? chatHeaderExtras?.activeSubchannelId || 0 : 0,
    Boolean(chatHeaderExtras?.hasActiveLumineRun)
  );
  const review = mainUpdate && activeBranch?.canSuggestToMain &&
    chatHeaderExtras?.branchReview?.branchBuildId === activeBranch.branchBuildId
    ? chatHeaderExtras.branchReview : undefined;
  const isBranchRoom = Boolean(activeBranch);
  const versionLabel = activeBranch
    ? activeBranch.status === 'archived'
      ? `Merged · v${activeBranch.latestVersionNumber || 1}`
      : `Branch v${mainUpdate?.version || activeBranch.latestVersionNumber || 1}`
    : state.build.projectKind === 'movie'
      ? 'Movie'
      : state.build.latestVersionNumber > 0
      ? `v${state.build.latestVersionNumber}`
      : state.build.isPublic
        ? 'Live'
        : 'Draft';

  const isConsolidatedChatHeader =
    surface === 'chat' && Boolean(chatHeaderExtras);
  const displayedMemberCount = state.channel
    ? getProjectChannelDisplayedMemberCount(
        state.channel.memberCount,
        state.link
      )
    : 0;

  if (isConsolidatedChatHeader && chatHeaderExtras?.isSearchActive) {
    return (
      <div className={projectStripContainerClass}>
        <div
          className={`${projectStripClass} ${consolidatedChatHeaderStripClass}`}
          data-testid="project-strip-chat"
        >
          <div style={{ flex: '1 1 auto', minWidth: 0 }}>
            {chatHeaderExtras.searchInput}
          </div>
          {chatHeaderExtras.onCloseSearch ? (
            <button
              type="button"
              className={subtleBtnClass}
              onClick={chatHeaderExtras.onCloseSearch}
            >
              Done
            </button>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className={projectStripContainerClass}>
      <div
        className={`${projectStripClass}${isConsolidatedChatHeader ? ` ${consolidatedChatHeaderStripClass}` : ''}`}
        data-testid={
          surface === 'chat' ? 'project-strip-chat' : 'project-strip-studio'
        }
      >
        {surface === 'studio' ? (
          <div className={projectStripIdentityClass}>
            <div className={projectStripStudioSubRowClass}>
              <Icon icon="comments" style={{ flexShrink: 0, color: '#4f46e5' }} />
              <span className={projectStripStudioTitleClass}>
                {state.channel?.channelName || 'Team Channel'}
              </span>
              {state.channel ? (
                <span
                  className={projectStripStudioMemberCountClass}
                  title={`${displayedMemberCount} ${displayedMemberCount === 1 ? 'member' : 'members'}`}
                >
                  &middot; {displayedMemberCount}
                </span>
              ) : null}
            </div>
          </div>
        ) : (
          <div className={projectStripIdentityClass}>
            {state.build.thumbnailUrl ? (
              <img
                src={state.build.thumbnailUrl}
                alt={state.build.title}
                className={projectStripThumbClass}
              />
            ) : (
              <div className={projectStripThumbClass} aria-hidden="true">
                <Icon
                  icon={
                    state.build.projectKind === 'movie' ? 'film' : 'sparkles'
                  }
                />
              </div>
            )}
            <div className={projectStripMetaClass}>
              <div className={projectStripTitleRowClass}>
                <span className={projectStripTitleClass}>
                  {activeBranch ? activeBranch.label : state.build.title}
                </span>
                <span className={versionPillClass}>{versionLabel}</span>
              </div>
              <div className={projectStripSubRowClass}>
                {activeBranch ? (
                  <span>
                    {Number(activeBranch.ownerUserId) === Number(viewerUserId)
                      ? 'Your branch · Your Lumine'
                      : `${activeBranch.ownerUsername || 'Teammate'}’s branch`}
                    {activeBranch.status === 'archived' ? ' · Read-only' : ''}
                  </span>
                ) : (
                  <>
                    <span>By {state.build.ownerUsername}</span>
                    {state.channel ? (
                      <span>
                        {' '}
                        &middot; {displayedMemberCount}{' '}
                        {displayedMemberCount === 1 ? 'member' : 'members'}
                      </span>
                    ) : null}
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        <div className={projectStripActionsClass}>
          {state.build.projectKind !== 'movie' &&
          state.link &&
          state.permissions.isFounder &&
          !isBranchRoom ? (
            <RunnerSelectorPill
              key={state.build.id}
              buildId={state.build.id}
              buildTitle={state.build.title}
              ownerUserId={state.build.ownerId}
              ownerUsername={state.build.ownerUsername}
              cliDuty={state.cliDuty}
              batteryOffers={state.batteryOffers}
              isFounder={state.permissions.isFounder}
              canAssignAgent={state.permissions.canWrite}
              viewerUserId={viewerUserId}
              busy={cliDutyBusy}
              onSetDefaultRunner={onSetDefaultRunner}
              onAssignAgent={onAssignCliAgent}
              onUpdateAgent={onUpdateCliAgent}
              onRemoveAgent={onRemoveCliAgent}
            />
          ) : null}
          {state.link &&
          state.build.projectKind !== 'movie' &&
          state.permissions.isFounder &&
          !isBranchRoom &&
          onToggleShareholderAskSetting ? (
            <button
              type="button"
              className={subtleBtnClass}
              aria-label="Project settings"
              title="Project settings"
              aria-expanded={settingsOpen}
              data-testid="project-settings-toggle-btn"
              onClick={() => setSettingsOpen((prev) => !prev)}
            >
              <Icon icon="cog" />
              <span className={settingsLabelClass}>Settings</span>
            </button>
          ) : null}
          {surface === 'chat' ? (
            <>
              {review ? (
                <button
                  type="button"
                  className={playBtnClass}
                  onClick={() => review.open()}
                  title="Review your saved changes in Team Chat"
                >
                  <Icon icon="code-branch" />
                  Suggest to Main
                </button>
              ) : (
                state.build.projectKind !== 'movie' && (
                  <button
                    type="button"
                    className={playBtnClass}
                    onClick={onOpenPlay}
                  >
                    <Icon icon="play" />
                    Play
                  </button>
                )
              )}
              <button
                type="button"
                className={`${openStudioBtnClass} ${desktopOnlyActionClass}`}
                onClick={onOpenStudio}
              >
                {isBranchRoom ? 'Open Branch' : 'Open Studio'} &rarr;
              </button>
            </>
          ) : (
            <>
              {onOpenInChat && state.channel ? (
                <button
                  type="button"
                  className={`${subtleBtnClass} ${desktopOnlyActionClass}`}
                  onClick={onOpenInChat}
                >
                  <Icon icon="comments" />
                  Open in Chat
                </button>
              ) : null}
              {archivedForumThreadCount > 0 && onOpenArchivedForum ? (
                <button
                  type="button"
                  className={`${subtleBtnClass} ${desktopOnlyActionClass}`}
                  onClick={onOpenArchivedForum}
                  title="View read-only historical Build Forum posts"
                >
                  Archive ({archivedForumThreadCount})
                </button>
              ) : null}
            </>
          )}

          {/* Unified menu: clean single overflow menu on /chat and Studio */}
          <div
            ref={menuContainerRef}
            className={
              isConsolidatedChatHeader ||
              surface === 'chat' ||
              (studioTeamMenuItems && studioTeamMenuItems.length > 0)
                ? unifiedMenuWrapClass
                : mobileOverflowWrapClass
            }
          >
            <button
              type="button"
              className={subtleBtnClass}
              aria-label="Project channel options"
              aria-expanded={overflowOpen}
              onClick={() => setOverflowOpen((prev) => !prev)}
            >
              <Icon icon="bars" />
            </button>
            {overflowOpen ? (
              <div className={mobileOverflowMenuClass} role="menu">
                <div className={mobileOnlyMenuSectionClass}>
                  {surface === 'chat' &&
                  state.build.projectKind !== 'movie' &&
                  chatHeaderExtras?.onOpenInPlacePreview ? (
                    <button
                      type="button"
                      className={subtleBtnClass}
                      onClick={() => {
                        setOverflowOpen(false);
                        chatHeaderExtras.onOpenInPlacePreview?.();
                      }}
                    >
                      <Icon icon="sparkles" />
                      Preview &amp; Changes
                    </button>
                  ) : null}
                  {surface === 'chat' ? (
                    <button
                      type="button"
                      className={openStudioBtnClass}
                      onClick={() => {
                        setOverflowOpen(false);
                        onOpenStudio();
                      }}
                    >
                      {isBranchRoom ? 'Open Branch' : 'Open Studio'} &rarr;
                    </button>
                  ) : onOpenInChat && state.channel ? (
                    <button
                      type="button"
                      className={subtleBtnClass}
                      onClick={() => {
                        setOverflowOpen(false);
                        onOpenInChat();
                      }}
                    >
                      <Icon icon="comments" />
                      Open in Chat
                    </button>
                  ) : null}
                  {surface === 'studio' &&
                  archivedForumThreadCount > 0 &&
                  onOpenArchivedForum ? (
                    <button
                      type="button"
                      className={subtleBtnClass}
                      onClick={() => {
                        setOverflowOpen(false);
                        onOpenArchivedForum();
                      }}
                    >
                      Archive ({archivedForumThreadCount})
                    </button>
                  ) : null}
                </div>

                {surface === 'chat' &&
                state.build.projectKind !== 'movie' &&
                chatHeaderExtras?.onOpenInPlacePreview ? (
                  <button
                    type="button"
                    className={`${menuNativeItemBtnClass} ${desktopOnlyActionClass}`}
                    onClick={() => {
                      setOverflowOpen(false);
                      chatHeaderExtras.onOpenInPlacePreview?.();
                    }}
                  >
                    <Icon icon="sparkles" />
                    <span>Preview &amp; Changes</span>
                  </button>
                ) : null}

                {state.build.projectKind !== 'movie' ? (
                  <button
                    type="button"
                    className={menuNativeItemBtnClass}
                    aria-label="Use via Lumine CLI"
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenCliGuide();
                    }}
                  >
                    <Icon icon="code" />
                    <span>Use via Lumine CLI</span>
                  </button>
                ) : null}

                {studioTeamMenuItems && studioTeamMenuItems.length > 0 ? (
                  <>
                    <div className={menuDividerClass} />
                    {studioTeamMenuItems.map((item) => (
                      <React.Fragment key={item.key}>
                        {item.separatorBefore ? (
                          <div className={menuDividerClass} />
                        ) : null}
                        <button
                          type="button"
                          className={menuNativeItemBtnClass}
                          disabled={item.disabled}
                          style={item.danger ? { color: '#b91c1c' } : undefined}
                          onClick={() => {
                            setOverflowOpen(false);
                            item.onClick();
                          }}
                        >
                          {item.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </>
                ) : null}

                {isConsolidatedChatHeader &&
                chatHeaderExtras &&
                chatHeaderExtras.nativeMenuItems.length > 0 ? (
                  <>
                    <div className={menuDividerClass} />
                    {chatHeaderExtras.nativeMenuItems.map((item) => (
                      <React.Fragment key={item.key}>
                        {item.separatorBefore ? (
                          <div className={menuDividerClass} />
                        ) : null}
                        <button
                          type="button"
                          className={menuNativeItemBtnClass}
                          disabled={item.disabled}
                          style={item.danger ? { color: '#b91c1c' } : undefined}
                          onClick={() => {
                            setOverflowOpen(false);
                            item.onClick();
                          }}
                        >
                          {item.label}
                        </button>
                      </React.Fragment>
                    ))}
                  </>
                ) : null}

                {onUnlink && state.build.projectKind !== 'movie' ? (
                  <>
                    <div className={menuDividerClass} />
                    <button
                      type="button"
                      className={menuNativeItemBtnClass}
                      style={{ color: '#b91c1c' }}
                      onClick={() => {
                        setOverflowOpen(false);
                        onUnlink();
                      }}
                    >
                      <Icon icon="times" />
                      <span>Unlink Project Channel</span>
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
      {review?.requested && state.link && mainUpdate && (
        <React.Suspense fallback={<div role="status">Opening suggestion…</div>}>
          <BranchSuggestionDialog
            key={review.branchBuildId}
            build={state.build}
            link={state.link}
            requestedRevision={review.requested.revisionHash}
            branchBuildId={review.branchBuildId}
            main={mainUpdate}
            onOpen={onOpenStudio}
            onClose={review.close}
          />
        </React.Suspense>
      )}
      {mainUpdate && (
        <BranchMainStatus
          status={mainUpdate.status}
          onCheck={mainUpdate.onCheck}
          onUpdate={mainUpdate.onUpdate}
          onOpen={onOpenStudio}
        />
      )}
      {chatHeaderExtras &&
      surface === 'chat' &&
      canUpdateFromChat(state, chatHeaderExtras.activeSubchannelId) ? (
        <ProjectUpdateBar
          key={state.build.id}
          buildId={state.build.id}
          publishedArtifactVersionId={state.build.publishedArtifactVersionId}
          managesRewards={state.permissions.isFounder}
          draftActivityKey={chatHeaderExtras.draftActivityKey || ''}
        />
      ) : null}
      {state.link &&
      state.build.projectKind !== 'movie' &&
      state.permissions.isFounder &&
      !isBranchRoom &&
      settingsOpen &&
      onToggleShareholderAskSetting ? (
        <ShareholderAskSettings
          allowShareholderAsk={Boolean(
            state.shareholderAsk?.allowShareholderAsk
          )}
          hasOpenRequest={Boolean(
            state.shareholderAsk?.requests?.some((r) => r.status === 'open')
          )}
          busy={shareholderAskSettingBusy}
          onToggle={onToggleShareholderAskSetting}
        />
      ) : null}
    </div>
  );
}
