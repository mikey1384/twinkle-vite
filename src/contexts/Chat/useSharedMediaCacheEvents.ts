import { useEffect } from 'react';
import { socket } from '~/constants/sockets/api';
import {
  sharedMediaEventChannel,
  sharedMediaInvalidationEvents,
  sharedMediaRemovalEvents
} from '~/helpers/chatSharedMedia';
import type { Dispatch } from '~/types';

// Own invalidation at the Chat provider so cached filters and inactive chats
// receive the same canonical visibility updates as the mounted sidebar.
export default function useSharedMediaCacheEvents(dispatch: Dispatch) {
  useEffect(() => {
    function changed(event: any) {
      const channelId = sharedMediaEventChannel(event);
      if (channelId)
        dispatch({ type: 'INVALIDATE_CHAT_SHARED_MEDIA', channelId });
    }
    function received(event: any) {
      const channelId = sharedMediaEventChannel(event);
      if (channelId && event.message?.fileName)
        dispatch({
          type: 'INVALIDATE_CHAT_SHARED_MEDIA',
          channelId,
          preserve: true
        });
    }
    function removed(event: any) {
      const messageId = Number(event?.messageId);
      if (!Number.isSafeInteger(messageId) || messageId <= 0) return changed(event);
      dispatch({ type: 'REMOVE_CHAT_SHARED_MEDIA_MESSAGE', messageId });
    }
    function thumbnailChanged(event: any) {
      const channelId = sharedMediaEventChannel(event);
      if (channelId)
        dispatch({ type: 'INVALIDATE_CHAT_SHARED_MEDIA', channelId, preserve: true });
    }
    function worldPictureChanged() {
      dispatch({ type: 'REFRESH_CHAT_GAME_PICTURES' });
    }
    function reconnect() {
      // Changes may have been missed while disconnected, in any cached chat.
      dispatch({ type: 'INVALIDATE_CHAT_SHARED_MEDIA' });
    }
    for (const name of sharedMediaInvalidationEvents) socket.on(name, changed);
    for (const name of sharedMediaRemovalEvents) socket.on(name, removed);
    socket.on('chat_attachment_thumbnail_updated', thumbnailChanged);
    socket.on('new_message_received', received);
    socket.on('chat_world_frame', worldPictureChanged);
    socket.on('connect', reconnect);
    return () => {
      for (const name of sharedMediaInvalidationEvents) socket.off(name, changed);
      for (const name of sharedMediaRemovalEvents) socket.off(name, removed);
      socket.off('chat_attachment_thumbnail_updated', thumbnailChanged);
      socket.off('new_message_received', received);
      socket.off('chat_world_frame', worldPictureChanged);
      socket.off('connect', reconnect);
    };
  }, [dispatch]);
}
