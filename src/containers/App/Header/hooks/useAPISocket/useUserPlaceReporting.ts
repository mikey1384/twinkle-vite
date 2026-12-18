import { useEffect, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import {
  CIEL_TWINKLE_ID,
  GENERAL_CHAT_ID,
  ZERO_TWINKLE_ID
} from '~/constants/defaultValues';
import { TWINKLE_SOCKET_AUTH_READY_EVENT } from '~/constants/socketEvents';
import { socket } from '~/constants/sockets/api';
import { useChatContext, useKeyContext } from '~/contexts';
import { parseChannelPath } from '~/helpers';
import useUserPlace, { userPlaceRegistry } from '~/helpers/hooks/useUserPlace';
import { isSocketAuthReadyForUser } from '~/helpers/socketAuthReady';
import {
  resolveRoutePlace,
  USER_PLACE_DEBOUNCE_MS
} from '~/helpers/userPlace';

export default function useUserPlaceReporting() {
  const { pathname = '', search = '' } = useLocation();
  const userId = useKeyContext((v) => v.myState.userId);
  const chatType = useChatContext((v) => v.state.chatType);
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const selectedChannelId = useChatContext((v) => v.state.selectedChannelId);
  const zeroChannelId = useChatContext((v) => v.state.zeroChannelId);
  const cielChannelId = useChatContext((v) => v.state.cielChannelId);

  const routePlace = useMemo(
    () =>
      resolveRoutePlace(pathname, search, {
        userId,
        chatType,
        selectedChannelId,
        channelsObj,
        generalChatId: GENERAL_CHAT_ID,
        zeroUserId: ZERO_TWINKLE_ID,
        cielUserId: CIEL_TWINKLE_ID,
        zeroChannelId,
        cielChannelId,
        parseChannelPath
      }),
    [
      channelsObj,
      chatType,
      cielChannelId,
      pathname,
      search,
      selectedChannelId,
      userId,
      zeroChannelId
    ]
  );

  // Priority 0 route fallback: higher-priority sub-views (5) and foreground
  // modals/docks (10) override this cleanly without touching ActivityBadge or LiveNow.
  useUserPlace(routePlace, { active: Boolean(userId), priority: 0 });

  useEffect(() => {
    if (!userId) return;
    let stopped = false;
    let lastKey = '';
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    function report(force = false) {
      if (stopped || !isSocketAuthReadyForUser(userId)) return;
      const place = userPlaceRegistry.get(userId);
      const key = JSON.stringify(place);
      if (!force && key === lastKey) return;
      lastKey = key;
      socket.emit('set_user_place', place);
    }

    function scheduleReport() {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => report(false), USER_PLACE_DEBOUNCE_MS);
    }

    function authOrOnlineReady() {
      clearTimeout(debounceTimer);
      report(true);
    }

    function pageShown(event: PageTransitionEvent) {
      if (event.persisted) {
        clearTimeout(debounceTimer);
        report(true);
      }
    }

    function disconnected() {
      clearTimeout(debounceTimer);
      lastKey = '';
    }

    function pageHidden() {
      clearTimeout(debounceTimer);
      if (isSocketAuthReadyForUser(userId)) {
        socket.emit('set_user_place', null);
      }
      lastKey = '';
    }

    const unsubscribe = userPlaceRegistry.subscribe(scheduleReport);
    window.addEventListener('pagehide', pageHidden);
    window.addEventListener('pageshow', pageShown);
    window.addEventListener(TWINKLE_SOCKET_AUTH_READY_EVENT, authOrOnlineReady);
    socket.on('online_acknowledged', authOrOnlineReady);
    socket.on('disconnect', disconnected);
    report(true);

    return () => {
      pageHidden();
      stopped = true;
      unsubscribe();
      clearTimeout(debounceTimer);
      window.removeEventListener('pagehide', pageHidden);
      window.removeEventListener('pageshow', pageShown);
      window.removeEventListener(
        TWINKLE_SOCKET_AUTH_READY_EVENT,
        authOrOnlineReady
      );
      socket.off('online_acknowledged', authOrOnlineReady);
      socket.off('disconnect', disconnected);
    };
  }, [userId]);
}
