import React from 'react';
import { css } from '@emotion/css';
import GameCTAButton from '~/components/Buttons/GameCTAButton';
import {
  headerChipFontFamily,
  HeaderMenu,
  type HeaderMenuItem
} from '~/components/Build/HeaderChip';
import { borderRadius, mobileMaxWidth } from '~/constants/css';
import {
  BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY,
  BUILD_WORKSPACE_COMPACT_MEDIA_QUERY
} from './constants';

// The Studio page frame: header, action row and workspace card. Shared by the
// app editor and Lumine Movies so both rooms look like one studio.

export const headerClass = css`
  padding: 1.2rem 1.8rem;
  background: #fff;
  border-bottom: 1px solid var(--ui-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  flex-wrap: wrap;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: stretch;
    gap: 0.45rem;
    padding: 0.55rem 0.75rem 0.6rem;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    gap: 0.3rem;
    grid-template-columns: minmax(0, 1fr) minmax(0, auto);
    padding: 0.35rem 0.75rem 0.45rem;
  }
`;

export const headerTitleClass = css`
  margin: 0;
  font-size: 2rem;
  color: var(--chat-text);
  font-family: ${headerChipFontFamily};
  font-weight: 900;
  line-height: 1.15;
  min-width: 0;
  max-width: 100%;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 1.45rem;
    line-height: 1.1;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    font-size: 1.35rem;
  }
`;

export const headerTitleRowClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.45rem;
    width: 100%;
  }
`;

export const headerTitleMainClass = css`
  display: flex;
  align-items: center;
  gap: 0.55rem;
  flex-wrap: wrap;
  min-width: 0;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    flex-wrap: nowrap;
    gap: 0.4rem;
    overflow: hidden;
  }
`;

export const headerSubtitleClass = css`
  font-size: 1.1rem;
  color: var(--chat-text);
  opacity: 0.75;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    line-height: 1.2;
    max-width: 100%;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    display: none;
  }
`;

export const headerInfoClass = css`
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  min-width: 0;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    gap: 0.25rem;
    width: 100%;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    grid-column: 1;
    grid-row: 1;
  }
`;

export const headerActionsClass = css`
  display: flex;
  gap: 0.55rem;
  align-items: center;
  flex-wrap: wrap;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: none;
  }
`;

export const headerActionItemClass = css`
  display: contents;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: inline-flex;
    order: var(--mobile-action-order, 10);
  }
`;

export const mobileTitleBadgeGroupClass = css`
  display: none;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.3rem;
    flex: 0 0 auto;
    > * {
      flex: 0 0 auto;
      white-space: nowrap;
    }
  }
`;

export const mobileButtonRowsClass = css`
  display: none;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: flex-start;
    gap: 0.45rem;
    width: 100%;
    overflow-x: auto;
    padding: 0.1rem 0.05rem 0.5rem;
    -webkit-overflow-scrolling: auto;
    scrollbar-width: none;
    &::-webkit-scrollbar {
      display: none;
    }
    > * {
      flex: 0 0 auto;
    }
    button {
      padding: 0.45rem 0.75rem;
      white-space: nowrap;
    }
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    align-self: center;
    grid-column: 2;
    grid-row: 1;
    justify-self: end;
    max-width: min(42vw, 30rem);
    width: auto;
    padding-bottom: 0.4rem;
  }
`;

export const mobileButtonRowClass = css`
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.55rem;
  flex-wrap: wrap;
  width: 100%;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    flex: 0 0 auto;
    flex-wrap: nowrap;
    gap: 0.45rem;
    width: auto;
  }
`;

export const panelShellClass = css`
  display: flex;
  flex-direction: column;
  padding: 0.75rem 1.4rem 1.2rem;
  overflow: hidden;
  min-height: 0;
  flex: 1 1 0;
  @media ${BUILD_WORKSPACE_COMPACT_MEDIA_QUERY} {
    padding: 0.5rem 0.75rem 0.75rem;
  }
  @media ${BUILD_WORKSPACE_COMPACT_LANDSCAPE_MEDIA_QUERY} {
    padding: 0.3rem 0.5rem 0.4rem;
  }
`;

export const shellFrameClass = css`
  flex: 1 1 0;
  min-height: 0;
  border-radius: ${borderRadius};
  border: 1px solid var(--ui-border, #e2e8f0);
  overflow: hidden;
  background: #ffffff;
  aside .aw-sheet-handle {
    background: #ffffff;
  }
`;

export const pageClass = css`
  display: grid;
  grid-template-rows: auto 1fr;
  height: 100%;
  overflow: hidden;
  background: var(--page-bg);
  @media (max-width: ${mobileMaxWidth}) {
    height: calc(100% - var(--mobile-nav-total-height, 7rem));
  }
`;

// The Settings menu: a HeaderMenu whose trigger is a GameCTAButton so it
// visually matches the other header CTAs.
export function SettingsMenuButton({
  menuProps
}: {
  menuProps: HeaderMenuItem[];
}) {
  return (
    <HeaderMenu
      items={menuProps}
      label="Settings"
      renderTrigger={({ open, onToggle, triggerProps }) => (
        <GameCTAButton
          variant="neutral"
          size="md"
          icon="gear"
          toggled={open}
          onClick={onToggle}
          {...triggerProps}
        >
          Settings
        </GameCTAButton>
      )}
    />
  );
}
