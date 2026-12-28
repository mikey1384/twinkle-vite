import type { ScratchViewer } from './previewCaptureScratchEntries';

// Twinkle.world for a read-only capture (previewCaptureScratch.ts). The socket
// server refuses the capture's read-only pass, so a real join only ever timed
// out, and an app that waits for its world never got past its loading screen.
// Here the viewer joins a room of their own: they are its only player, and
// their own actions come back to them as they would live. Nothing reaches the
// real room and nobody in it sees the capture. Reply shapes and error codes
// follow twinkle-api socket/build/runtime/world.ts. Land worlds join without
// land, and there are no peers to signal.

const MAX_PLAYERS = 48;
const JSON_MAX_BYTES = 4096;

export interface PreviewCaptureScratchWorld {
  request(
    eventName: string,
    payload: Record<string, any>,
    viewer: ScratchViewer,
    onEvent: (event: Record<string, any>) => void
  ): any;
  dispose(): void;
}

interface Session {
  sessionId: string;
  buildId: number;
  worldKey: string;
  roomKey: string;
  instanceId: string;
  roomId: string;
  userId: number | null;
  guestId: null;
  username: string;
  profilePicUrl: string | null;
  presence: Record<string, any>;
  joinedAt: number;
  lastSeenAt: number;
  generation: number;
}

function fail(message: string, code: string): never {
  throw Object.assign(new Error(message), { code });
}

function jsonObject(value: unknown, field: string): Record<string, any> {
  const text = JSON.stringify(value ?? {});
  const parsed = text === undefined ? null : JSON.parse(text);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    fail(`${field} must be a JSON object`, 'WORLD_INVALID_DATA');
  }
  if (new TextEncoder().encode(text).length > JSON_MAX_BYTES) {
    fail(`${field} exceeds max size of ${JSON_MAX_BYTES} bytes`, 'WORLD_INVALID_DATA');
  }
  return parsed;
}

const keyOr = (value: unknown, fallback: string) =>
  String(value ?? '').trim() || fallback;

export function createScratchWorld(): PreviewCaptureScratchWorld {
  const sessions = new Map<string, Session>();
  let count = 0;
  let seq = 0;

  const player = (session: Session) => ({
    sessionId: session.sessionId,
    userId: session.userId,
    guestId: session.guestId,
    username: session.username,
    profilePicUrl: session.profilePicUrl,
    presence: { ...session.presence },
    joinedAt: session.joinedAt,
    lastSeenAt: session.lastSeenAt,
    generation: session.generation
  });
  const roomKeys = (session: Session) => ({
    buildId: session.buildId,
    worldKey: session.worldKey,
    roomKey: session.roomKey,
    instanceId: session.instanceId,
    roomId: session.roomId
  });
  const roomOf = (session: Session) => ({
    ...roomKeys(session),
    maxPlayers: MAX_PLAYERS,
    playerCount: 1,
    seq,
    revision: session.generation,
    chatLogged: false
  });
  const eventOf = (
    type: string,
    session: Session,
    data: Record<string, any> = {}
  ) => {
    seq += 1;
    return {
      ...roomKeys(session),
      room: roomOf(session),
      event: {
        type,
        eventId: `preview-event-${seq}`,
        schemaVersion: 1,
        seq,
        serverTime: Date.now(),
        sessionId: session.sessionId,
        player: player(session),
        ...data
      }
    };
  };
  const requireSession = (sessionId: unknown) => {
    const session = sessions.get(String(sessionId ?? '').trim());
    if (!session) fail('World session not found', 'WORLD_SESSION_NOT_FOUND');
    session!.lastSeenAt = Date.now();
    return session!;
  };

  return {
    request(eventName, payload, viewer, onEvent) {
      if (eventName === 'build_app_world_join') {
        const presence = jsonObject(payload.presence, 'presence');
        const now = Date.now();
        count += 1;
        const buildId = Number(payload.buildId) || 0;
        const worldKey = keyOr(payload.worldKey, 'default');
        const roomKey = keyOr(payload.roomKey, 'main');
        const instanceId = keyOr(payload.instanceId, 'main');
        const session: Session = {
          sessionId: `preview-session-${count}`,
          buildId,
          worldKey,
          roomKey,
          instanceId,
          roomId: `preview:${buildId}:${worldKey}:${roomKey}:${instanceId}`,
          userId: viewer.userId,
          guestId: null,
          username: keyOr(viewer.username ?? payload.player?.name, 'Player'),
          profilePicUrl: viewer.profilePicUrl,
          presence,
          joinedAt: now,
          lastSeenAt: now,
          generation: count
        };
        // Joining a room again replaces this viewer's earlier session there.
        for (const [id, other] of sessions) {
          if (other.roomId === session.roomId) sessions.delete(id);
        }
        sessions.set(session.sessionId, session);
        return {
          ok: true,
          session: { ...player(session), ...roomKeys(session) },
          room: roomOf(session),
          players: [player(session)],
          serverTime: now
        };
      }
      if (eventName === 'build_app_world_leave') {
        sessions.delete(String(payload.sessionId ?? '').trim());
        return { ok: true };
      }
      const session = requireSession(payload.sessionId);
      if (eventName === 'build_app_world_heartbeat') {
        return {
          ok: true,
          serverTime: session.lastSeenAt,
          revision: session.generation,
          playerCount: 1,
          players: [player(session)]
        };
      }
      if (eventName === 'build_app_world_update_presence') {
        session.presence = {
          ...session.presence,
          ...jsonObject(payload.presence, 'presence')
        };
        const sent = eventOf('presence.updated', session);
        const slim = payload.slimPresenceAck === true;
        // Like the live server: a current SDK reads its own change from the
        // reply, an older one from the event.
        if (!slim) onEvent(sent);
        const { player: self, ...rest } = sent.event;
        return {
          ok: true,
          event: !slim || payload.includePlayer === true ? { ...rest, player: self } : rest,
          room: sent.room,
          serverTime: sent.event.serverTime,
          lastSeenAt: session.lastSeenAt
        };
      }
      if (eventName === 'build_app_world_send') {
        const action = payload.action || {};
        const type = String(action.type ?? '').trim();
        if (!type) fail('action.type is required', 'WORLD_INVALID_ACTION');
        const data = jsonObject(action.data, 'data');
        const target = String(
          payload.targetSessionId ?? action.targetSessionId ?? data.targetSessionId ?? ''
        ).trim();
        const excludeSelf =
          payload.excludeSelf === true ||
          action.excludeSelf === true ||
          data.excludeSelf === true;
        const sent = eventOf('action.received', session, {
          action: { type, data, clientEventId: action.clientEventId ?? null }
        });
        const delivered =
          !excludeSelf && (!target || target === session.sessionId);
        if (delivered) onEvent(sent);
        return {
          ok: true,
          ...(target ? { delivered } : {}),
          event: sent.event,
          room: sent.room,
          serverTime: sent.event.serverTime
        };
      }
      fail(
        'This preview plays the shared world alone, so this is not available here.',
        'WORLD_PREVIEW_ONLY'
      );
    },
    dispose() {
      sessions.clear();
    }
  };
}
