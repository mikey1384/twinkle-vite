import React, { useEffect, useRef, useState } from 'react';
import Icon from '~/components/Icon';
import { useAppContext, useChatContext, useKeyContext } from '~/contexts';
import { useNavigate } from 'react-router-dom';
import { cx } from '@emotion/css';
import QuickAccessPortrait from './Portrait';
import QuickAccessSettingsModal from './SettingsModal';
import useChatQuickAccessRefresh from '~/helpers/hooks/useChatQuickAccessRefresh';
import {
  getQuickAccessGridVars,
  MAX_GRID_FACES,
  MAX_TINY_GRID_FACES,
  quickAccessButtonClass,
  quickAccessCircleClass,
  quickAccessClass
} from './styles';
import type { ChatQuickAccessMode, ChatQuickAccessPartner } from './types';

export default function ChatQuickAccess() {
  const banned = useKeyContext((v) => v.myState.banned);
  const username = useKeyContext((v) => v.myState.username);
  const userId = useKeyContext((v) => v.myState.userId);
  const profilePicUrl = useKeyContext((v) => v.myState.profilePicUrl);
  const partners = useChatContext(
    (v) => v.state.quickAccess?.partners || EMPTY_PARTNERS
  ) as ChatQuickAccessPartner[];
  const mode = useChatContext(
    (v) => v.state.quickAccess?.mode || 'automatic'
  ) as ChatQuickAccessMode;
  const selectedChannelId = useChatContext((v) => v.state.selectedChannelId);
  const loadDMChannel = useAppContext((v) => v.requestHelpers.loadDMChannel);
  const onOpenNewChatTab = useChatContext((v) => v.actions.onOpenNewChatTab);
  const onUpdateSelectedChannelId = useChatContext(
    (v) => v.actions.onUpdateSelectedChannelId
  );
  const refreshChatQuickAccess = useChatQuickAccessRefresh();
  const [loadingPartnerId, setLoadingPartnerId] = useState<number | null>(null);
  const [settingsShown, setSettingsShown] = useState(false);
  const [atEnd, setAtEnd] = useState(false);
  const facesRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const faces = facesRef.current;
    if (!faces) return;
    const observer = new ResizeObserver(() => setAtEnd(isScrolledToEnd(faces)));
    observer.observe(faces);
    return () => observer.disconnect();
  }, [partners.length]);

  return (
    <>
      <div
        className={quickAccessClass}
        style={getQuickAccessGridVars(partners.length)}
        data-scrolls={partners.length > MAX_GRID_FACES}
        data-scrolls-tiny={partners.length > MAX_TINY_GRID_FACES}
      >
        <div
          ref={facesRef}
          aria-label="Chat quick access"
          className="quick-access-faces"
          onScroll={handleScroll}
        >
          {partners.map((partner) => (
            <QuickAccessPortrait
              key={partner.id}
              partner={partner}
              loading={loadingPartnerId === partner.id}
              disabled={partner.isAi && !!banned?.aiChat}
              selected={
                !!partner.channelId &&
                Number(partner.channelId) === Number(selectedChannelId)
              }
              onClick={handlePartnerClick}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label={atEnd ? 'Back to the first faces' : 'Show more faces'}
          title={atEnd ? 'Back to the first faces' : 'Show more faces'}
          onClick={handleShowMore}
          className={cx(quickAccessButtonClass, 'quick-access-more')}
        >
          <span className={quickAccessCircleClass}>
            <Icon icon={atEnd ? 'chevron-left' : 'chevron-right'} />
          </span>
        </button>
        <button
          type="button"
          aria-label="Customize chat quick access"
          title="Customize quick access"
          onClick={() => setSettingsShown(true)}
          className={cx(quickAccessButtonClass, 'quick-access-gear')}
        >
          <span className={quickAccessCircleClass}>
            <Icon icon="cog" />
          </span>
        </button>
      </div>
      {settingsShown ? (
        <QuickAccessSettingsModal
          mode={mode}
          initialPartners={partners}
          onHide={() => setSettingsShown(false)}
        />
      ) : null}
    </>
  );

  function handleScroll() {
    const faces = facesRef.current;
    if (!faces) return;
    setAtEnd(isScrolledToEnd(faces));
  }

  function handleShowMore() {
    const faces = facesRef.current;
    if (!faces) return;
    // measured now: the row can resize or change without scrolling
    const isAtEnd = isScrolledToEnd(faces);
    faces.scrollTo({
      left: isAtEnd ? 0 : faces.scrollLeft + faces.clientWidth,
      behavior: 'smooth'
    });
  }

  async function handlePartnerClick(partner: ChatQuickAccessPartner) {
    if (loadingPartnerId !== null) return;
    if (partner.pathId && partner.channelId) {
      onUpdateSelectedChannelId(partner.channelId);
      navigate(`/chat/${partner.pathId}`);
      return;
    }

    setLoadingPartnerId(partner.id);
    try {
      const { channelId, pathId } = await loadDMChannel({
        recipient: { id: partner.id }
      });
      if (pathId) {
        void refreshChatQuickAccess();
        onUpdateSelectedChannelId(channelId);
        navigate(`/chat/${pathId}`);
        return;
      }
      onOpenNewChatTab({
        user: { username, id: userId, profilePicUrl },
        recipient: {
          username: partner.username,
          id: partner.id,
          profilePicUrl: partner.profilePicUrl || undefined
        }
      });
      setTimeout(() => navigate('/chat/new'), 0);
    } catch (error) {
      console.error('Failed to open quick-access chat:', error);
    } finally {
      setLoadingPartnerId(null);
    }
  }
}

const EMPTY_PARTNERS: ChatQuickAccessPartner[] = [];

function isScrolledToEnd(faces: HTMLDivElement) {
  return (
    faces.scrollWidth > faces.clientWidth &&
    faces.scrollLeft + faces.clientWidth >= faces.scrollWidth - 2
  );
}
