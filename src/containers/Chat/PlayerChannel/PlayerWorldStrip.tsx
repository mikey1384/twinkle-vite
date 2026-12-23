import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css, cx } from '@emotion/css';
import Icon from '~/components/Icon';
import { Color } from '~/constants/css';
import { renderText } from '~/helpers/stringHelpers';
import type { ConsolidatedChatMenuItem } from '~/components/Build/ProjectChannel/ProjectStrip';
import {
  menuDividerClass,
  menuNativeItemBtnClass,
  mobileOverflowMenuClass,
  playBtnClass,
  subtleBtnClass,
  unifiedMenuWrapClass
} from '~/components/Build/ProjectChannel/styles';
import {
  buildPlayerPlayHref,
  type PlayerChannelSummary,
  type PlayerRegionOption
} from '~/contexts/Chat/playerRooms';
import { PLAYER_CHAT_TOKENS } from './tokens';

export default function PlayerWorldStrip({
  playerChannel,
  onlineCount,
  memberCount,
  selectedRegion,
  regionOptions,
  onSelectRegion,
  onOpenLand,
  onOpenTrade,
  isSearchActive,
  searchText,
  onSearch,
  onToggleSearch,
  onCloseSearch,
  onOpenMenu,
  nativeMenuItems
}: {
  playerChannel: PlayerChannelSummary;
  onlineCount: number;
  memberCount: number;
  selectedRegion: string;
  regionOptions: readonly PlayerRegionOption[];
  onSelectRegion: (regionId: string) => void;
  onOpenLand?: () => void;
  onOpenTrade?: () => void;
  isSearchActive: boolean;
  searchText: string;
  onSearch: (text: string) => void;
  onToggleSearch: () => void;
  onCloseSearch: () => void;
  onOpenMenu?: () => void;
  nativeMenuItems: ConsolidatedChatMenuItem[];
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

  const playHref = buildPlayerPlayHref(
    playerChannel.worldKey,
    playerChannel.playUrl,
    selectedRegion
  );
  const showPresenceLine =
    onlineCount > 0
      ? `${onlineCount} online`
      : memberCount > 0
        ? `${memberCount} ${memberCount === 1 ? 'player' : 'players'}`
        : 'Player Chat';
  const showRegionFilter =
    playerChannel.capabilities.regionFilter && regionOptions.length > 0;
  const showLand = playerChannel.capabilities.landMarket && !!onOpenLand;
  const showTrade = playerChannel.capabilities.summonTrade && !!onOpenTrade;

  return (
    <div
      className={playerStripContainerClass}
      data-testid="player-world-strip"
      data-search-active={isSearchActive ? 'true' : 'false'}
    >
      {/* Band 1: App Identity & Primary Actions */}
      <div className={bandOneClass}>
        <div className={identityClass}>
          {playerChannel.buildThumbnailUrl ? (
            <img
              src={playerChannel.buildThumbnailUrl}
              alt={playerChannel.displayName}
              className={thumbClass}
            />
          ) : (
            <div className={thumbClass} aria-hidden="true">
              <Icon
                icon={playerChannel.worldKey === 'firestar' ? 'cubes' : 'globe'}
              />
            </div>
          )}
          <div className={metaClass}>
            <div className={titleRowClass} data-testid="player-chat-header-title">
              <h2 className={titleClass}>{playerChannel.displayName}</h2>
            </div>
            <div className={subRowClass}>
              {onlineCount > 0 ? (
                <span className={onlineDotClass} aria-hidden="true" />
              ) : null}
              <span>{showPresenceLine}</span>
            </div>
          </div>
        </div>

        <div className={actionsClass}>
          <button
            type="button"
            aria-label="Search messages"
            title="Search messages"
            aria-expanded={isSearchActive}
            onClick={isSearchActive ? onCloseSearch : onToggleSearch}
            className={cx(subtleBtnClass, controlClass, squareClass)}
          >
            <Icon icon="search" />
          </button>
          <Link
            to={playHref}
            className={cx(playBtnClass, controlClass, playLinkClass)}
            data-testid="player-strip-play-link"
          >
            <Icon icon="play" />
            <span>Play</span>
          </Link>

          <div ref={menuContainerRef} className={unifiedMenuWrapClass}>
            <button
              type="button"
              className={cx(subtleBtnClass, controlClass, squareClass)}
              aria-label="Player chat options"
              aria-expanded={overflowOpen}
              onClick={() => {
                setOverflowOpen((prev) => {
                  const next = !prev;
                  if (next) onOpenMenu?.();
                  return next;
                });
              }}
            >
              <Icon icon="bars" />
            </button>
            {overflowOpen ? (
              <div className={mobileOverflowMenuClass} role="menu">
                {nativeMenuItems.map((item) => (
                  <React.Fragment key={item.key}>
                    {item.separatorBefore ? (
                      <div className={menuDividerClass} />
                    ) : null}
                    <button
                      type="button"
                      className={menuNativeItemBtnClass}
                      disabled={item.disabled}
                      style={
                        item.danger ? { color: Color.darkRed() } : undefined
                      }
                      onClick={() => {
                        setOverflowOpen(false);
                        item.onClick();
                      }}
                    >
                      {item.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Band 2: the world's own tools, or the search field while searching */}
      {isSearchActive ? (
        <div className={bandTwoClass} data-testid="player-world-tools">
          <div className={searchInlineWrapClass}>
            <Icon icon="search" className={searchInlineIconClass} />
            <input
              type="text"
              placeholder="Search messages…"
              aria-label="Search messages"
              autoFocus
              value={searchText}
              onChange={(event) => onSearch(renderText(event.target.value))}
              className={searchInlineInputClass}
            />
            <button
              type="button"
              aria-label="Close search"
              title="Close search"
              onClick={onCloseSearch}
              className={searchCloseBtnClass}
            >
              <Icon icon="times" />
            </button>
          </div>
        </div>
      ) : showRegionFilter || showLand || showTrade ? (
        <div className={bandTwoClass} data-testid="player-world-tools">
          {showRegionFilter ? (
            <span className={cx(subtleBtnClass, controlClass, toolClass, regionClass)}>
              {/* The native list opens from a full-size target over this. */}
              <span aria-hidden="true">
                {regionOptions.find((option) => option.id === selectedRegion)
                  ?.label || 'All regions'}
              </span>
              <Icon icon="chevron-down" />
              <select
                aria-label="Filter by region"
                data-testid="player-region-select"
                value={selectedRegion}
                onChange={(event) => onSelectRegion(event.target.value)}
              >
                <option value="">All regions</option>
                {regionOptions.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </span>
          ) : null}
          {showLand ? (
            <button
              type="button"
              data-testid="player-land-btn"
              title="Buy land plots or send land offers"
              onClick={onOpenLand}
              className={cx(subtleBtnClass, controlClass, toolClass)}
            >
              <Icon icon="map" />
              <span>Land</span>
            </button>
          ) : null}
          {showTrade ? (
            <button
              type="button"
              data-testid="player-trade-btn"
              title="Trade Firestar summons"
              onClick={onOpenTrade}
              className={cx(subtleBtnClass, controlClass, toolClass)}
            >
              <Icon icon="exchange-alt" />
              <span>Trade</span>
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

const playerStripContainerClass = css`
  container-type: inline-size;
  flex-shrink: 0;
  width: 100%;
  min-width: 0;
  background: var(--tw-surface, ${Color.white()});
`;

const bandOneClass = css`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.9rem;
  min-height: 52px;
  padding: 0.75rem 1.2rem;
  flex-wrap: nowrap;
  min-width: 0;
  @container (max-width: 520px) {
    min-height: 48px;
    padding: 0.6rem 0.9rem;
    gap: 0.55rem;
  }
`;

const identityClass = css`
  display: flex;
  align-items: center;
  gap: 0.9rem;
  min-width: 0;
  flex: 1 1 auto;
  @container (max-width: 520px) {
    gap: 0.65rem;
  }
`;

const thumbClass = css`
  width: calc(36 * var(--px));
  height: calc(36 * var(--px));
  border-radius: calc(10 * var(--px));
  object-fit: cover;
  flex-shrink: 0;
  background-color: ${PLAYER_CHAT_TOKENS.accent};
  color: ${Color.white()};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-weight: 800;
  font-size: 1.5rem;
  border: 1px solid ${PLAYER_CHAT_TOKENS.thumbBorder};
  @container (max-width: 520px) {
    width: 30px;
    height: 30px;
    border-radius: 8px;
    font-size: 1.35rem;
  }
`;

const metaClass = css`
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-width: 0;
  gap: 0.15rem;
`;

const titleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
  max-width: 100%;
`;

const titleClass = css`
  margin: 0;
  font-weight: 800;
  font-size: 1.5rem;
  line-height: 1.25;
  color: var(--chat-text, ${Color.black()});
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  @container (max-width: 520px) {
    font-size: 1.32rem;
  }
`;

const subRowClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 1.2rem;
  color: var(--tw-muted, ${Color.darkGray()});
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  min-width: 0;
  @container (max-width: 520px) {
    font-size: 1.12rem;
  }
`;

const onlineDotClass = css`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${Color.limeGreen()};
  flex-shrink: 0;
`;

const actionsClass = css`
  display: flex;
  align-items: center;
  gap: 0.65rem;
  flex-shrink: 0;
  flex-wrap: nowrap;
  @container (max-width: 520px) {
    gap: 0.8rem;
  }
`;

// One height and corner for every control in both rows. A finger gets a 44px
// target around the button, not a bigger button.
const controlClass = css`
  && {
    position: relative;
    height: calc(36 * var(--px));
    min-height: calc(36 * var(--px));
    border-radius: calc(10 * var(--px));
    &::after {
      content: '';
      position: absolute;
      inset: -5px -3px;
    }
    &:focus-visible,
    &:has(select:focus-visible) {
      outline: 2px solid var(--tw-focus-border, #64748b);
      outline-offset: 2px;
    }
  }
`;

const squareClass = css`
  && {
    width: calc(38 * var(--px));
    min-width: calc(38 * var(--px));
    padding: 0;
  }
`;

const playLinkClass = css`
  && {
    text-decoration: none;
    @media (hover: hover) and (pointer: fine) {
      &:hover {
        color: ${Color.white()};
        text-decoration: none;
      }
    }
  }
`;

const bandTwoClass = css`
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 4px 1.2rem 1rem;
  min-width: 0;
  @container (max-width: 520px) {
    padding: 4px 0.9rem 0.9rem;
  }
`;

// Three matching buttons. They share a phone's row and stay natural on desktop.
const toolClass = css`
  && {
    min-width: 0;
    padding: 0 1.2rem;
    font-weight: 600;
    @container (max-width: 520px) {
      flex: 1 1 0;
    }
  }
`;

const regionClass = css`
  && {
    justify-content: space-between;
    gap: 1rem;
    max-width: 19rem;
    > span {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    > select {
      position: absolute;
      inset: -5px -3px;
      z-index: 1;
      width: calc(100% + 6px);
      height: calc(100% + 10px);
      opacity: 0;
      cursor: pointer;
      /* 16px keeps iOS from zooming in when the list opens */
      font-size: 16px;
    }
    > svg {
      flex: none;
      font-size: 1rem;
      color: var(--tw-muted, #64748b);
    }
    @container (max-width: 520px) {
      flex: 1.35 1 0;
      max-width: none;
    }
  }
`;

const searchInlineWrapClass = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex: 1 1 100%;
  min-width: 0;
  height: calc(36 * var(--px));
  min-height: calc(36 * var(--px));
  padding: 0 0.25rem 0 0.8rem;
  border-radius: calc(10 * var(--px));
  border: 1px solid ${Color.logoBlue(0.55)};
  background: var(--tw-surface, ${Color.white()});
  &:focus-within {
    border-color: ${Color.logoBlue()};
    outline: none;
    box-shadow: 0 0 0 1px ${Color.logoBlue()};
  }
  @media (pointer: coarse) {
    min-height: 44px;
    height: 44px;
  }
`;

const searchInlineIconClass = css`
  color: var(--tw-muted, ${Color.darkGray()});
  font-size: 1.2rem;
  flex-shrink: 0;
`;

const searchInlineInputClass = css`
  flex: 1 1 0;
  min-width: 0;
  border: 0;
  background: transparent;
  color: var(--tw-ink, ${Color.black()});
  font: inherit;
  font-size: 1.25rem;
  outline: none;
  &:focus,
  &:focus-visible {
    outline: none;
    box-shadow: none;
  }
  @media (pointer: coarse) {
    font-size: calc(16 * var(--px));
  }
`;

const searchCloseBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--tw-muted, ${Color.darkGray()});
  cursor: pointer;
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 1px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.highlightGray(0.85)};
      color: var(--tw-ink, ${Color.black()});
    }
  }
  @media (pointer: coarse) {
    min-width: 44px;
    min-height: 44px;
  }
`;
