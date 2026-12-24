import React, { useEffect } from 'react';
import Icon from '~/components/Icon';
import FilterBar from '~/components/FilterBar';
import { useChatContext } from '~/contexts';
import { css } from '@emotion/css';
import { Color } from '~/constants/css';
import useLumineChats from './hooks/useLumineChats';
import type { PlayerRoomsState } from './hooks/usePlayerRooms';

export default function Tabs({
  playerRooms,
  style
}: {
  playerRooms: PlayerRoomsState;
  style?: React.CSSProperties;
}) {
  const favoriteChannelIds = useChatContext((v) => v.state.favoriteChannelIds);
  const { hasUnread, isAvailable: isLumineAvailable } =
    useLumineChats(playerRooms);
  const selectedChatTab = useChatContext((v) => v.state.selectedChatTab);
  const onSelectChatTab = useChatContext((v) => v.actions.onSelectChatTab);
  const isLumineTabStranded = selectedChatTab === 'lumine' && !isLumineAvailable;
  useEffect(() => {
    if (isLumineTabStranded) onSelectChatTab('home');
  }, [isLumineTabStranded, onSelectChatTab]);
  if (!favoriteChannelIds?.length && !isLumineAvailable) return null;

  return (
    <FilterBar
      className={css`
        padding: 4px;
        > .nav-section {
          min-width: 0;
          gap: 4px;
        }
        > .nav-section > nav {
          min-width: 0;
          padding: 0.65rem 0.5rem;
        }
        @container chat-channels (max-width: 180px) {
          padding-inline: 3px;
          > .nav-section { gap: 2px; }
          > .nav-section > nav { padding-inline: 0.3rem; }
        }
@media (width > 1512px) { @container chat-channels (max-width: 18rem) {
          padding-inline: 3px;
          > .nav-section { gap: 2px; }
          > .nav-section > nav { padding-inline: 0.3rem; }
        } }
        @media (pointer: coarse) {
          && > .nav-section > nav { min-height: 44px; }
        }
      `}
      style={{
        fontSize: 'calc(15 * var(--px))',
        marginTop: '0.75rem',
        ...style
      }}
    >
      <nav
        role="button"
        tabIndex={0}
        aria-label="All channels"
        aria-pressed={selectedChatTab === 'home'}
        title="All channels"
        className={selectedChatTab === 'home' ? 'active' : ''}
        onClick={() => onSelectChatTab('home')}
        onKeyDown={(event) => handleKeyDown(event, 'home')}
      >
        <Icon icon="home" />
      </nav>
      {favoriteChannelIds.length > 0 && (
        <nav
          role="button"
          tabIndex={0}
          aria-label="Favorite channels"
          aria-pressed={selectedChatTab === 'favorite'}
          title="Favorite channels"
          className={selectedChatTab === 'favorite' ? 'active' : ''}
          onClick={() => onSelectChatTab('favorite')}
          onKeyDown={(event) => handleKeyDown(event, 'favorite')}
        >
          <Icon icon="star" />
        </nav>
      )}
      {isLumineAvailable && (
        <nav
          role="button"
          tabIndex={0}
          aria-label={
            hasUnread ? 'Lumine chats, unread team messages' : 'Lumine chats'
          }
          aria-pressed={selectedChatTab === 'lumine'}
          title="Lumine chats"
          className={selectedChatTab === 'lumine' ? 'active' : ''}
          onClick={() => onSelectChatTab('lumine')}
          onKeyDown={(event) => handleKeyDown(event, 'lumine')}
        >
          <span className={lumineTabClass}>
            <Icon icon="sparkles" />
            <b>Lumine</b>
            {hasUnread && <span className="dot" aria-hidden="true" />}
          </span>
        </nav>
      )}
    </FilterBar>
  );

  function handleKeyDown(
    event: React.KeyboardEvent<HTMLElement>,
    tab: 'home' | 'favorite' | 'lumine'
  ) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectChatTab(tab);
    }
  }
}

const lumineTabClass = css`
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  b {
    font-size: 1.3rem;
  }
  .dot {
    width: 9px;
    height: 9px;
    flex: none;
    border-radius: 50%;
    background: ${Color.logoBlue()};
  }
  @container chat-channels (max-width: 180px) {
    b {
      display: none;
    }
  }
`;
