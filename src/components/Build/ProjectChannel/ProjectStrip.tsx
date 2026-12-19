import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { getProjectChannelDisplayedMemberCount } from '~/helpers/projectChannelMemberCount';
import RunnerSelectorPill from './RunnerSelectorPill';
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
  subtleBtnClass,
  unifiedMenuWrapClass,
  versionPillClass
} from './styles';

export interface ConsolidatedChatMenuItem {
  key: string;
  label: React.ReactNode;
  disabled?: boolean;
  danger?: boolean;
  separatorBefore?: boolean;
  onClick: () => void;
}

export interface ConsolidatedChatHeaderExtras {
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
  studioTeamMenuItems
}: {
  surface: 'chat' | 'studio';
  state: ProjectChannelState;
  viewerUserId?: number;
  cliDutyBusy?: boolean;
  dutySaving?: boolean;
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

  const versionLabel =
    state.build.latestVersionNumber > 0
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
                <Icon icon="sparkles" />
              </div>
            )}
            <div className={projectStripMetaClass}>
              <div className={projectStripTitleRowClass}>
                <span className={projectStripTitleClass}>
                  {state.build.title}
                </span>
                <span className={versionPillClass}>{versionLabel}</span>
              </div>
              <div className={projectStripSubRowClass}>
                <span>By {state.build.ownerUsername}</span>
                {state.channel ? (
                  <span>
                    {' '}
                    &middot; {displayedMemberCount}{' '}
                    {displayedMemberCount === 1 ? 'member' : 'members'}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}

        <div className={projectStripActionsClass}>
          {state.link && state.permissions.isFounder ? (
            <RunnerSelectorPill
              key={state.build.id}
              buildId={state.build.id}
              cliDuty={state.cliDuty}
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
          {surface === 'chat' ? (
            <>
              <button
                type="button"
                className={playBtnClass}
                onClick={onOpenPlay}
              >
                <Icon icon="play" />
                Play
              </button>
              <button
                type="button"
                className={`${openStudioBtnClass} ${desktopOnlyActionClass}`}
                onClick={onOpenStudio}
              >
                Open Studio &rarr;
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
                      Open Studio &rarr;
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

                {onUnlink ? (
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
    </div>
  );
}
