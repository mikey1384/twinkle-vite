import { useCallback, useEffect, useRef, useState } from 'react';
import { socket } from '~/constants/sockets/api';
import { useAppContext, useChatContext } from '~/contexts';
import type { PlayerRoomSummary } from '~/contexts/Chat/playerRooms';
import { isPlayerWorld } from '~/contexts/Chat/worldFrame';

export interface PlayerRoomsState {
  rooms: PlayerRoomSummary[];
  failed: boolean;
  loading: boolean;
  refresh: () => Promise<void>;
}

// The player rooms this member can see, joined or not. Whether one is joined
// is always checked against the chat store, so a joined room never shows a
// stale Join row.
export default function usePlayerRooms(userId: number): PlayerRoomsState {
  const loadPlayerRooms = useAppContext((v) => v.requestHelpers.loadPlayerRooms);
  const [result, setResult] = useState<{
    userId: number;
    rooms: PlayerRoomSummary[];
    failed: boolean;
  }>({ userId, rooms: [], failed: false });
  const [loading, setLoading] = useState(false);
  const requestIdRef = useRef(0);
  const own = result.userId === userId;
  const rooms = own ? result.rooms : NO_ROOMS;

  const refresh = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!userId) return;
    setLoading(true);
    try {
      const data = await loadPlayerRooms(userId);
      if (requestId !== requestIdRef.current) return;
      setResult({
        userId,
        failed: false,
        rooms: Array.isArray(data?.rooms)
          ? data.rooms.filter(
              (room: PlayerRoomSummary) =>
                room &&
                isPlayerWorld(room.world) &&
                Number.isSafeInteger(room.channelId) &&
                room.channelId > 0 &&
                Number.isSafeInteger(room.pathId) &&
                room.pathId > 0
            )
          : []
      });
    } catch {
      if (requestId !== requestIdRef.current) return;
      setResult((prev) => ({
        userId,
        failed: true,
        rooms: prev.userId === userId ? prev.rooms : []
      }));
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [loadPlayerRooms, userId]);

  useEffect(() => {
    void refresh();
    const handleConnect = () => void refresh();
    socket.on('connect', handleConnect);
    return () => {
      requestIdRef.current += 1;
      socket.off('connect', handleConnect);
    };
  }, [refresh]);

  // ask again whenever a known room enters or leaves the member's lists
  const membershipSignature = useChatContext((v) =>
    rooms
      .map(({ channelId }) => {
        const inHome = v.state.homeChannelIds.includes(channelId) ? '1' : '0';
        const inFav = v.state.favoriteChannelIds.includes(channelId) ? '1' : '0';
        const loaded = v.state.channelsObj?.[channelId]?.loaded ? '1' : '0';
        return `${channelId}:${inHome}${inFav}${loaded}`;
      })
      .join('|')
  );
  const prevSignatureRef = useRef('');
  useEffect(() => {
    if (!membershipSignature) return;
    if (
      prevSignatureRef.current &&
      prevSignatureRef.current !== membershipSignature
    ) {
      void refresh();
    }
    prevSignatureRef.current = membershipSignature;
  }, [membershipSignature, refresh]);

  return { rooms, failed: own && result.failed, loading, refresh };
}

const NO_ROOMS: PlayerRoomSummary[] = [];
