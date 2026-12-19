import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createActiveBoardGamesStore,
  isBoardGameChatMessage,
  normalizeViewerBoardGameMatches,
  viewerBoardGamesSignature
} from '../src/helpers/activeBoardGamesFeed';
import { resolveActiveWorldBoardGameLink } from '../src/containers/Chat/Body/MessagesContainer/helpers/activeBoardGameLink';

const ASSET_ORIGIN = 'https://d123.cloudfront.net';
const CHAT_ID_BASE = 1000000;

test('normalizeViewerBoardGameMatches filters blocked/invalid entries, normalizes avatars, dedupes, and sorts', () => {
  const matches = normalizeViewerBoardGameMatches(
    {
      matches: [
        // Blocked user should be excluded
        {
          partnerId: 99,
          partnerUsername: 'BlockedUser',
          partnerProfilePicUrl: '/pictures/99/avatar.jpg',
          game: 'chess',
          channelId: 50,
          pathId: 1000050,
          isMyTurn: true,
          updatedAt: 2000
        },
        // Self should be excluded
        {
          partnerId: 10,
          partnerUsername: 'Myself',
          partnerProfilePicUrl: '/pictures/10/avatar.jpg',
          game: 'chess',
          channelId: 51,
          pathId: 1000051,
          isMyTurn: true,
          updatedAt: 3000
        },
        // Unknown game should be excluded
        {
          partnerId: 20,
          partnerUsername: 'Other',
          game: 'checkers',
          channelId: 52,
          pathId: 1000052,
          isMyTurn: true,
          updatedAt: 3000
        },
        // Duplicate chess:12 (older) should be replaced by newer entry
        {
          partnerId: 21,
          partnerUsername: 'Alice',
          partnerProfilePicUrl: '/pictures/21/old.jpg',
          game: 'chess',
          channelId: 12,
          pathId: 1000012,
          isMyTurn: false,
          updatedAt: 1000
        },
        {
          partnerId: 21,
          partnerUsername: 'Alice',
          partnerProfilePicUrl: '/pictures/21/new.jpg',
          game: 'chess',
          channelId: 12,
          pathId: 1000012,
          isMyTurn: true,
          updatedAt: 1500
        },
        // Valid Omok match (not viewer's turn, fallback pathId via chatIdBaseNumber)
        {
          partnerId: 22,
          partnerUsername: 'Bob',
          partnerProfilePicUrl: null,
          game: 'omok',
          channelId: 15,
          isMyTurn: false,
          updatedAt: 4000
        },
        // Same channel can have both Chess and Omok concurrently
        {
          partnerId: 21,
          partnerUsername: 'Alice',
          partnerProfilePicUrl: '/pictures/21/new.jpg',
          game: 'omok',
          channelId: 12,
          pathId: 1000012,
          isMyTurn: true,
          updatedAt: 1800
        }
      ]
    },
    {
      viewerUserId: 10,
      blockedUserIds: new Set([99]),
      assetOrigin: ASSET_ORIGIN,
      chatIdBaseNumber: CHAT_ID_BASE
    }
  );

  assert.deepEqual(matches, [
    {
      partnerId: 21,
      partnerUsername: 'Alice',
      partnerProfilePicUrl: `${ASSET_ORIGIN}/pictures/21/new.jpg`,
      game: 'omok',
      channelId: 12,
      pathId: 1000012,
      isMyTurn: true,
      updatedAt: 1800
    },
    {
      partnerId: 21,
      partnerUsername: 'Alice',
      partnerProfilePicUrl: `${ASSET_ORIGIN}/pictures/21/new.jpg`,
      game: 'chess',
      channelId: 12,
      pathId: 1000012,
      isMyTurn: true,
      updatedAt: 1500
    },
    {
      partnerId: 22,
      partnerUsername: 'Bob',
      partnerProfilePicUrl: null,
      game: 'omok',
      channelId: 15,
      pathId: 1000015,
      isMyTurn: false,
      updatedAt: 4000
    }
  ]);

  // Signature is deterministic across identical match snapshots
  assert.equal(
    viewerBoardGamesSignature(matches),
    viewerBoardGamesSignature([...matches])
  );
});

test('createActiveBoardGamesStore enforces viewer isolation, live block-list filtering, and refresh notifications', () => {
  const store = createActiveBoardGamesStore();
  let dataEvents = 0;
  let refreshEvents = 0;

  const unsubData = store.subscribe(() => {
    dataEvents += 1;
  });
  const unsubRefresh = store.subscribeRefresh(() => {
    refreshEvents += 1;
  });

  store.setMatches(10, [
    {
      partnerId: 30,
      partnerUsername: 'Carol',
      partnerProfilePicUrl: '/pictures/30/pic.jpg',
      game: 'chess',
      channelId: 70,
      pathId: 1000070,
      isMyTurn: true,
      updatedAt: 5000
    },
    {
      partnerId: 31,
      partnerUsername: 'Dave',
      partnerProfilePicUrl: '/pictures/31/pic.jpg',
      game: 'omok',
      channelId: 71,
      pathId: 1000071,
      isMyTurn: false,
      updatedAt: 4500
    }
  ]);
  assert.equal(dataEvents, 1);

  // Another viewer cannot read owner 10's matches
  assert.deepEqual(
    store.getMatches({ viewerUserId: 99, assetOrigin: ASSET_ORIGIN }),
    []
  );
  // Logged out viewer gets []
  assert.deepEqual(
    store.getMatches({ viewerUserId: 0, assetOrigin: ASSET_ORIGIN }),
    []
  );

  // Owner 10 sees both matches before blocking Dave
  const beforeBlock = store.getMatches({
    viewerUserId: 10,
    assetOrigin: ASSET_ORIGIN
  });
  assert.equal(beforeBlock.length, 2);

  // Blocking Dave hides Dave immediately without re-fetching
  const afterBlock = store.getMatches({
    viewerUserId: 10,
    blockedUserIds: new Set([31]),
    assetOrigin: ASSET_ORIGIN
  });
  assert.equal(afterBlock.length, 1);
  assert.equal(afterBlock[0].partnerId, 30);

  // Socket invalidation notifies refresh subscribers
  store.notifyChanged();
  assert.equal(refreshEvents, 1);

  store.clear();
  assert.equal(dataEvents, 2);
  assert.deepEqual(
    store.getMatches({ viewerUserId: 10, assetOrigin: ASSET_ORIGIN }),
    []
  );

  unsubData();
  unsubRefresh();
  assert.equal(store.subscriberCount(), 0);
  assert.equal(store.refreshSubscriberCount(), 0);
});

test('isBoardGameChatMessage detects chess, omok, and terminal events while ignoring regular chat', () => {
  assert.equal(isBoardGameChatMessage({ isChessMsg: true }), true);
  assert.equal(isBoardGameChatMessage({ chessState: { fen: 'rnbqkbnr' } }), true);
  assert.equal(isBoardGameChatMessage({ omokState: { board: [] } }), true);
  assert.equal(isBoardGameChatMessage({ gameType: 'omok' }), true);
  assert.equal(isBoardGameChatMessage({ gameWinnerId: 42 }), true);
  assert.equal(isBoardGameChatMessage({ isDraw: true }), true);
  assert.equal(isBoardGameChatMessage({ isAbort: true }), true);
  assert.equal(isBoardGameChatMessage({ isResign: true }), true);

  assert.equal(
    isBoardGameChatMessage({ content: 'hello world', userId: 5 }),
    false
  );
  assert.equal(isBoardGameChatMessage(null), false);
});

test('resolveActiveWorldBoardGameLink builds Cozy Hearth Inn 3D Table links only for active non-terminal DM games', () => {
  // Active Chess DM
  assert.deepEqual(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastChessMessageId: 500,
        messagesObj: {
          500: { id: 500, isChessMsg: true, chessState: { move: { number: 3 } } }
        },
        messageIds: [500]
      },
      partner: { id: 42 }
    }),
    {
      game: 'chess',
      landmarkId: 'viaduct.cozy-hearth-chess',
      to: '/app/363?joinLandmark=viaduct.cozy-hearth-chess&joinUser=42'
    }
  );

  // Active Omok DM
  assert.deepEqual(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastOmokMessageId: 600,
        messagesObj: {
          600: { id: 600, isChessMsg: true, omokState: { board: [] } }
        },
        messageIds: [600]
      },
      partner: { id: 77 }
    }),
    {
      game: 'omok',
      landmarkId: 'viaduct.cozy-hearth-omok',
      to: '/app/363?joinLandmark=viaduct.cozy-hearth-omok&joinUser=77'
    }
  );

  // Both active -> picks more recent message id
  assert.deepEqual(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastChessMessageId: 500,
        lastOmokMessageId: 650,
        messagesObj: {},
        messageIds: []
      },
      partner: { id: 88 }
    }),
    {
      game: 'omok',
      landmarkId: 'viaduct.cozy-hearth-omok',
      to: '/app/363?joinLandmark=viaduct.cozy-hearth-omok&joinUser=88'
    }
  );

  // Terminal Chess (winner set) -> null
  assert.equal(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastChessMessageId: 500,
        messagesObj: {
          500: { id: 500, isChessMsg: true, gameWinnerId: 42 }
        },
        messageIds: [500]
      },
      partner: { id: 42 }
    }),
    null
  );

  // Terminal Omok (lastOmokTerminalMessageId >= lastOmokMessageId) -> null
  assert.equal(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastOmokMessageId: 600,
        lastOmokTerminalMessageId: 601,
        messagesObj: {},
        messageIds: []
      },
      partner: { id: 42 }
    }),
    null
  );

  // Pending terminal token -> null
  assert.equal(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: true,
        lastChessMessageId: 500,
        lastChessPendingTerminalToken: 'resign-1',
        messagesObj: {},
        messageIds: []
      },
      partner: { id: 42 }
    }),
    null
  );

  // Non-twoPeople group channel -> null
  assert.equal(
    resolveActiveWorldBoardGameLink({
      currentChannel: {
        twoPeople: false,
        lastChessMessageId: 500
      },
      partner: { id: 42 }
    }),
    null
  );
});
