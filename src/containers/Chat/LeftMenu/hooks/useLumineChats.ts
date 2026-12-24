import { useMemo } from 'react';
import { useChatContext, useKeyContext } from '~/contexts';
import {
  groupLumineChannels,
  LUMINE_CHAT_KINDS,
  lumineTabHasUnread
} from '~/contexts/Chat/lumineChats';
import {
  filterUnjoinedPlayerRooms,
  isPlayerRoomJoined
} from '~/contexts/Chat/playerRooms';
import type { PlayerRoomsState } from './usePlayerRooms';

export default function useLumineChats({ rooms, failed }: PlayerRoomsState) {
  const userId = useKeyContext((v) => v.myState.userId);
  const channelsObj = useChatContext((v) => v.state.channelsObj);
  const homeChannelIds = useChatContext((v) => v.state.homeChannelIds);
  const favoriteChannelIds = useChatContext((v) => v.state.favoriteChannelIds);
  const lumineChannelIds = useChatContext((v) => v.state.lumineChannelIds);

  return useMemo(() => {
    // a room joined just now is in no list yet, only among the open chats
    const joinedRoomIds = rooms
      .filter((room) =>
        isPlayerRoomJoined({
          room,
          userId,
          homeChannelIds,
          favoriteChannelIds,
          channelsObj
        })
      )
      .map(({ channelId }) => channelId);
    const groups = groupLumineChannels({
      channelsObj,
      homeChannelIds,
      favoriteChannelIds,
      lumineChannelIds: {
        ...lumineChannelIds,
        player: [...(lumineChannelIds?.player || []), ...joinedRoomIds]
      }
    });
    const listedPlayerIds = new Set(groups.player.map(({ id }) => Number(id)));
    const unjoinedRooms = filterUnjoinedPlayerRooms({
      rooms,
      userId,
      homeChannelIds,
      favoriteChannelIds,
      channelsObj
    }).filter((room) => !listedPlayerIds.has(room.channelId));
    const roomsFailed = failed && rooms.length === 0;
    return {
      groups,
      unjoinedRooms,
      roomsFailed,
      hasUnread: lumineTabHasUnread(groups),
      // a failed load keeps the tab, where Try again is
      isAvailable:
        roomsFailed ||
        unjoinedRooms.length > 0 ||
        LUMINE_CHAT_KINDS.some((kind) => groups[kind].length > 0)
    };
  }, [
    channelsObj,
    failed,
    favoriteChannelIds,
    homeChannelIds,
    lumineChannelIds,
    rooms,
    userId
  ]);
}
