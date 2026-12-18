import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import {
  LUMINE_DUTY_MODE_OPTIONS,
  type LumineDutyMode,
  type ProjectChannelState
} from './types';
import {
  consolidatedChatHeaderStripClass,
  desktopOnlyActionClass,
  dutyChipClass,
  dutySelectClass,
  dutySelectLeadingIconClass,
  dutySelectWrapClass,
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
  projectStripStudioSubRowClass,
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
  dutySaving,
  onDutyModeChange,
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
  dutySaving: boolean;
  onDutyModeChange: (mode: LumineDutyMode) => void;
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

  const dutyMode = state.link?.lumineDutyMode || 'owner_only';
  const dutyMeta =
    LUMINE_DUTY_MODE_OPTIONS.find((opt) => opt.value === dutyMode) ||
    LUMINE_DUTY_MODE_OPTIONS[0];
  const versionLabel =
    state.build.latestVersionNumber > 0
      ? `v${state.build.latestVersionNumber}`
      : state.build.isPublic
        ? 'Live'
        : 'Draft';

  const isConsolidatedChatHeader =
    surface === 'chat' && Boolean(chatHeaderExtras);

  const dutyControl = state.permissions.isFounder ? (
    <span className={dutySelectWrapClass}>
      <span className={dutySelectLeadingIconClass} aria-hidden="true">
        <Icon icon="sparkles" />
      </span>
      <select
        aria-label="Lumine On Duty mode"
        className={dutySelectClass}
        value={dutyMode}
        disabled={dutySaving}
        onChange={(e) => onDutyModeChange(e.target.value as LumineDutyMode)}
      >
        {LUMINE_DUTY_MODE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            Lumine: {opt.shortLabel}
          </option>
        ))}
      </select>
    </span>
  ) : (
    <span className={dutyChipClass} title={dutyMeta.description}>
      <Icon icon="sparkles" />
      Lumine: {dutyMeta.shortLabel}
    </span>
  );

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
              <Icon icon="comments" />
              <span>
                {state.channel?.channelName || 'Team Channel'}
                {state.channel
                  ? ` · ${state.channel.memberCount} ${state.channel.memberCount === 1 ? 'member' : 'members'}`
                  : ''}
              </span>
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
                {state.build.title.slice(0, 1).toUpperCase() || 'B'}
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
                    &middot; {state.channel.memberCount}{' '}
                    {state.channel.memberCount === 1 ? 'member' : 'members'}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        )}

        <div className={projectStripActionsClass}>
          <div className={desktopOnlyActionClass}>{dutyControl}</div>
          <button
            type="button"
            className={`${subtleBtnClass} ${desktopOnlyActionClass}`}
            onClick={onOpenCliGuide}
            title="Build with your own AI subscription via Lumine CLI"
            aria-label="Use via Lumine CLI"
          >
            <Icon icon="code" />
          </button>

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
                  Archived Forum ({archivedForumThreadCount})
                </button>
              ) : null}
            </>
          )}

          {/* Unified menu: always shown on consolidated /chat header (so native group settings/search/pins/favorite/leave + Unlink stay 1-tap away without a second bar), and shown at <=520px or when Studio has extra team items */}
          <div
            ref={menuContainerRef}
            className={
              isConsolidatedChatHeader ||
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
                  {dutyControl}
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
                  <button
                    type="button"
                    className={subtleBtnClass}
                    onClick={() => {
                      setOverflowOpen(false);
                      onOpenCliGuide();
                    }}
                  >
                    <Icon icon="code" />
                    Use via Lumine CLI
                  </button>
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
                      Archived Forum ({archivedForumThreadCount})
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
