import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { css } from '@emotion/css';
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
              <span className={rolePillClass}>Player Chat</span>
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
          <Link
            to={playHref}
            className={`${playBtnClass} ${playLinkOverrideClass}`}
            data-testid="player-strip-play-link"
          >
            <Icon icon="play" />
            <span>Play</span>
          </Link>

          <div ref={menuContainerRef} className={unifiedMenuWrapClass}>
            <button
              type="button"
              className={`${subtleBtnClass} ${overflowTriggerClass}`}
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

      {/* Band 2: App-Specific World Tools Bar */}
      <div className={bandTwoClass} data-testid="player-world-tools">
        {showRegionFilter ? (
          <select
            aria-label="Filter by region"
            data-testid="player-region-select"
            value={selectedRegion}
            onChange={(event) => onSelectRegion(event.target.value)}
            className={`${regionSelectClass}${
              isSearchActive ? ' tools-hide-when-searching' : ''
            }`}
          >
            <option value="">All regions</option>
            {regionOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        ) : null}

        {playerChannel.capabilities.landMarket && onOpenLand ? (
          <button
            type="button"
            data-testid="player-land-btn"
            title="Buy land plots or send land offers"
            onClick={onOpenLand}
            className={`${landBtnClass}${
              isSearchActive ? ' tools-hide-when-searching' : ''
            }`}
          >
            <Icon icon="map" />
            <span>Land</span>
          </button>
        ) : null}

        {playerChannel.capabilities.summonTrade && onOpenTrade ? (
          <button
            type="button"
            data-testid="player-trade-btn"
            title="Trade Firestar summons"
            onClick={onOpenTrade}
            className={`${tradeBtnClass}${
              isSearchActive ? ' tools-hide-when-searching' : ''
            }`}
          >
            <Icon icon="exchange-alt" />
            <span>Trade</span>
          </button>
        ) : null}

        <div
          className={`${spacerClass}${
            isSearchActive ? ' tools-hide-when-searching' : ''
          }`}
        />

        {isSearchActive ? (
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
        ) : (
          <button
            type="button"
            aria-label="Search messages"
            title="Search messages"
            onClick={onToggleSearch}
            className={searchToggleBtnClass}
          >
            <Icon icon="search" />
          </button>
        )}
      </div>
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
  width: 36px;
  height: 36px;
  border-radius: 10px;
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

const rolePillClass = css`
  display: inline-flex;
  align-items: center;
  padding: 0.15rem 0.65rem;
  border-radius: 999px;
  background: ${PLAYER_CHAT_TOKENS.pillBg};
  border: 1px solid ${PLAYER_CHAT_TOKENS.pillBorder};
  color: ${PLAYER_CHAT_TOKENS.pillText};
  font-size: 1.12rem;
  font-weight: 700;
  line-height: 1.25;
  flex-shrink: 0;
  white-space: nowrap;
  @container (max-width: 400px) {
    display: none;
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
    gap: 0.45rem;
  }
`;

const playLinkOverrideClass = css`
  text-decoration: none;
  border-radius: 10px;
  height: 36px;
  min-height: 36px;
  padding: 0 1.2rem;
  &:focus-visible {
    outline: 2px solid ${Color.green()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      color: ${Color.white()};
      text-decoration: none;
    }
  }
  @container (max-width: 520px) {
    padding: 0 0.9rem;
    font-size: 1.2rem;
  }
  @media (pointer: coarse) {
    min-height: 44px;
    height: 44px;
    min-width: 44px;
  }
`;

const overflowTriggerClass = css`
  border-radius: 8px;
  height: 36px;
  min-height: 36px;
  min-width: 36px;
  padding: 0;
  justify-content: center;
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (pointer: coarse) {
    min-height: 44px;
    height: 44px;
    min-width: 44px;
  }
`;

const bandTwoClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem 1.2rem 0.7rem;
  border-top: 1px solid var(--tw-line, ${Color.borderGray(0.45)});
  background: var(--tw-surface-2, ${Color.whiteGray()});
  min-width: 0;
  @container (max-width: 520px) {
    padding: 0.5rem 0.85rem 0.6rem;
    gap: 0.4rem;
    .tools-hide-when-searching {
      display: none !important;
    }
  }
`;

const regionSelectClass = css`
  min-width: 0;
  max-width: 19rem;
  flex: 0 1 auto;
  height: 36px;
  min-height: 36px;
  padding: 0 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
  background: var(--tw-surface, ${Color.white()});
  color: var(--tw-ink, ${Color.blackGray()});
  font: inherit;
  font-size: 1.25rem;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.15s ease, background 0.15s ease;
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      border-color: ${Color.logoBlue(0.55)};
      background: ${Color.highlightGray(0.45)};
    }
  }
  @container (max-width: 520px) {
    max-width: 14rem;
    padding: 0 0.6rem;
    font-size: 1.2rem;
  }
  @media (pointer: coarse) {
    min-height: 44px;
    height: 44px;
    min-width: 44px;
  }
`;

const toolActionBase = `
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.45rem;
  flex: 0 0 auto;
  height: 36px;
  min-height: 36px;
  padding: 0 0.95rem;
  border-radius: 8px;
  font: inherit;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
  @container (max-width: 520px) {
    padding: 0 0.72rem;
    font-size: 1.2rem;
    gap: 0.35rem;
  }
  @media (pointer: coarse) {
    min-height: 44px;
    height: 44px;
    min-width: 44px;
  }
`;

const landBtnClass = css`
  ${toolActionBase}
  background: ${Color.logoBlue(0.1)};
  border: 1px solid ${Color.logoBlue(0.32)};
  color: ${Color.darkOceanBlue()};
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.logoBlue(0.17)};
      border-color: ${Color.logoBlue(0.55)};
    }
  }
`;

const tradeBtnClass = css`
  ${toolActionBase}
  background: ${Color.violet(0.1)};
  border: 1px solid ${Color.violet(0.32)};
  color: ${Color.darkPurple()};
  &:focus-visible {
    outline: 2px solid ${Color.violet()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.violet(0.17)};
      border-color: ${Color.violet(0.55)};
    }
  }
`;

const spacerClass = css`
  flex: 1 1 auto;
  min-width: 0;
`;

const searchToggleBtnClass = css`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: 0 0 auto;
  height: 36px;
  min-height: 36px;
  min-width: 36px;
  padding: 0 0.85rem;
  border-radius: 8px;
  border: 1px solid var(--tw-line, ${Color.borderGray(0.75)});
  background: var(--tw-surface, ${Color.white()});
  color: var(--tw-ink, ${Color.blackGray()});
  font: inherit;
  font-size: 1.25rem;
  cursor: pointer;
  transition: background 0.15s ease, border-color 0.15s ease;
  &:focus-visible {
    outline: 2px solid ${Color.logoBlue()};
    outline-offset: 2px;
  }
  @media (hover: hover) and (pointer: fine) {
    &:hover {
      background: ${Color.highlightGray(0.75)};
      border-color: ${Color.logoBlue(0.5)};
    }
  }
  @media (pointer: coarse) {
    min-height: 44px;
    min-width: 44px;
    height: 44px;
  }
`;

const searchInlineWrapClass = css`
  display: flex;
  align-items: center;
  gap: 0.45rem;
  flex: 1 1 18rem;
  min-width: 0;
  max-width: 26rem;
  height: 36px;
  min-height: 36px;
  padding: 0 0.25rem 0 0.8rem;
  border-radius: 8px;
  border: 1px solid ${Color.logoBlue(0.55)};
  background: var(--tw-surface, ${Color.white()});
  &:focus-within {
    border-color: ${Color.logoBlue()};
    outline: none;
    box-shadow: 0 0 0 1px ${Color.logoBlue()};
  }
  @container (max-width: 520px) {
    flex: 1 1 100%;
    max-width: 100%;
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
