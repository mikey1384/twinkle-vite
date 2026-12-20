import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveWorldSurfaceAction,
  resolveWorldSurfacePath
} from '../src/containers/Build/PreviewPanel/helpers/worldSurfaceNavigation';
import { parseBuildRuntimeDeepLinkSearch } from '../src/containers/Build/Runtime/helpers/deepLinkQuery';
import { hostSupportsFeature } from '../src/containers/Build/PreviewPanel/helpers/hostReload';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';
import { createWorldModalBridge } from '../src/helpers/worldModalBridge';

test('resolveWorldSurfacePath maps all allowlisted surfaces and safe optional params', () => {
  assert.deepEqual(resolveWorldSurfacePath('build'), {
    ok: true,
    surface: 'build',
    path: '/build'
  });
  assert.deepEqual(resolveWorldSurfacePath('arcade'), {
    ok: true,
    surface: 'arcade',
    path: '/build/community'
  });
  assert.deepEqual(resolveWorldSurfacePath('arcade', { browseMode: 'recent' }), {
    ok: true,
    surface: 'arcade',
    path: '/build/community/recent'
  });
  assert.deepEqual(
    resolveWorldSurfacePath('arcade', { browseMode: 'leaderboard' }),
    {
      ok: true,
      surface: 'arcade',
      path: '/build/community/leaderboard'
    }
  );
  // Unknown browseMode safely falls back to /build/community
  assert.deepEqual(
    resolveWorldSurfacePath('arcade', { browseMode: '../../admin' }),
    {
      ok: true,
      surface: 'arcade',
      path: '/build/community'
    }
  );
  assert.deepEqual(resolveWorldSurfacePath('videos'), {
    ok: true,
    surface: 'videos',
    path: '/videos'
  });
  assert.deepEqual(resolveWorldSurfacePath('news'), {
    ok: true,
    surface: 'news',
    path: '/newspaper'
  });
  assert.deepEqual(resolveWorldSurfacePath('magazine'), {
    ok: true,
    surface: 'magazine',
    path: '/magazine'
  });
  assert.deepEqual(resolveWorldSurfacePath('market'), {
    ok: true,
    surface: 'market',
    path: '/trade'
  });
  assert.deepEqual(
    resolveWorldSurfacePath('market', {
      tab: 'auction',
      category: 'ai_cards'
    }),
    {
      ok: true,
      surface: 'market',
      path: '/trade?tab=auction&category=ai_cards'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('market', {
      tab: 'satchel',
      category: 'project_shares'
    }),
    {
      ok: true,
      surface: 'market',
      path: '/trade?tab=satchel&category=project_shares'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('market', {
      tab: 'evil',
      category: 'materials'
    }),
    {
      ok: true,
      surface: 'market',
      path: '/trade?category=materials'
    }
  );

  // Unknown surfaces are rejected cleanly
  for (const bad of ['admin', 'chat', '../settings', '', null, 123]) {
    const result = resolveWorldSurfacePath(bad);
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.equal(result.code, 'INVALID_WORLD_SURFACE');
    }
  }
});

test('parseBuildRuntimeDeepLinkSearch accepts joinLandmark and joinUser while rejecting unsafe params', () => {
  assert.deepEqual(
    parseBuildRuntimeDeepLinkSearch('?joinLandmark=plaza.fountain_1&joinUser=42'),
    {
      source: 'deepLink',
      target: {
        joinLandmark: 'plaza.fountain_1',
        joinUser: '42'
      }
    }
  );

  // Rejects invalid joinLandmark and non-numeric joinUser while keeping valid params
  assert.deepEqual(
    parseBuildRuntimeDeepLinkSearch(
      '?joinLandmark=../bad/path&joinUser=abc123&worldId=twinkle_hub'
    ),
    {
      source: 'deepLink',
      target: {
        worldId: 'twinkle_hub'
      }
    }
  );

  // Over-long joinUser (> 12 digits) is rejected
  assert.equal(
    parseBuildRuntimeDeepLinkSearch('?joinUser=1234567890123'),
    null
  );

  // Preserves existing edition parsing
  assert.deepEqual(
    parseBuildRuntimeDeepLinkSearch('?edition=15&revision=2'),
    {
      source: 'deepLink',
      target: {
        edition: '15',
        revision: '2',
        view: 'edition',
        dayIndex: 15,
        revisionNumber: 2
      }
    }
  );
});

test('hostReload and previewRequestPolicy register Wave A+B world features and RPC policies', () => {
  assert.equal(hostSupportsFeature('general-chat'), true);
  assert.equal(hostSupportsFeature('world-social'), true);
  assert.equal(hostSupportsFeature('world-surface-nav'), true);

  for (const mutatingType of [
    'world:general-chat:send',
    'world:general-chat:frame',
    'world:send-dm',
    'world:start-trade',
    'world:open-surface'
  ]) {
    assert.equal(isMutatingPreviewRequestType(mutatingType), true);
    assert.equal(isForegroundOnlyPreviewRequestType(mutatingType), true);
  }

  // Unsubscribe is allowed in background for clean teardown
  assert.equal(
    isForegroundOnlyPreviewRequestType('world:general-chat:unsubscribe'),
    false
  );
  assert.equal(hostSupportsFeature('world-board-games'), true);
  assert.equal(
    isForegroundOnlyPreviewRequestType('world:board-games:unsubscribe'),
    false
  );
  assert.equal(
    isForegroundOnlyPreviewRequestType('world:board-games:subscribe'),
    true
  );
});

test('resolveWorldSurfacePath maps all Wave C surfaces and validates optional params safely', () => {
  assert.deepEqual(resolveWorldSurfacePath('grammarbles'), {
    ok: true,
    surface: 'grammarbles',
    path: '/grammarbles'
  });
  assert.deepEqual(resolveWorldSurfacePath('classrooms'), {
    ok: true,
    surface: 'classrooms',
    path: '/my-classes'
  });
  assert.deepEqual(resolveWorldSurfacePath('math-lab'), {
    ok: true,
    surface: 'math-lab',
    path: '/app/2460'
  });
  assert.deepEqual(resolveWorldSurfacePath('reflections'), {
    ok: true,
    surface: 'reflections',
    path: '/daily-reflection'
  });
  for (const mode of ['classic', 'training', 'pictures']) {
    assert.deepEqual(resolveWorldSurfacePath('reflections', { mode }), {
      ok: true,
      surface: 'reflections',
      path: `/daily-reflection?mode=${mode}`
    });
  }
  assert.deepEqual(
    resolveWorldSurfacePath('reflections', { mode: '../evil' }),
    {
      ok: true,
      surface: 'reflections',
      path: '/daily-reflection'
    }
  );
  assert.deepEqual(resolveWorldSurfacePath('reflections-feed'), {
    ok: true,
    surface: 'reflections-feed',
    path: '/reflections'
  });
  assert.deepEqual(resolveWorldSurfacePath('ai-cards'), {
    ok: true,
    surface: 'ai-cards',
    path: '/chat/ai-cards'
  });
  assert.deepEqual(resolveWorldSurfacePath('ai-cards-summon'), {
    ok: true,
    surface: 'ai-cards-summon',
    path: '/chat/ai-cards'
  });
  assert.deepEqual(resolveWorldSurfacePath('ai-cards-collection'), {
    ok: true,
    surface: 'ai-cards-collection',
    path: '/ai-cards'
  });
  assert.deepEqual(resolveWorldSurfacePath('missions'), {
    ok: true,
    surface: 'missions',
    path: '/missions'
  });
  assert.deepEqual(resolveWorldSurfacePath('bounties'), {
    ok: true,
    surface: 'bounties',
    path: '/earn'
  });
  assert.deepEqual(resolveWorldSurfacePath('arena'), {
    ok: true,
    surface: 'arena',
    path: '/arena'
  });
  assert.deepEqual(
    resolveWorldSurfacePath('arena', { mode: 'train', play: 'ai-story' }),
    {
      ok: true,
      surface: 'arena',
      path: '/arena?mode=train&play=ai-story'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('arena', { mode: 'today', play: 'paper' }),
    {
      ok: true,
      surface: 'arena',
      path: '/arena?mode=today&play=paper'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('arena', { mode: 'hack', play: 'deck' }),
    {
      ok: true,
      surface: 'arena',
      path: '/arena?play=deck'
    }
  );
  assert.deepEqual(resolveWorldSurfacePath('store'), {
    ok: true,
    surface: 'store',
    path: '/settings'
  });
  assert.deepEqual(resolveWorldSurfacePath('word-master'), {
    ok: true,
    surface: 'word-master',
    path: '/chat/vocabulary'
  });
  assert.deepEqual(
    resolveWorldSurfacePath('word-master', { word: "mother-in-law's" }),
    {
      ok: true,
      surface: 'word-master',
      path: '/chat/vocabulary?word=mother-in-law%27s'
    }
  );
  // Rejects unsafe word inputs safely (falls back to bare /chat/vocabulary)
  for (const badWord of [
    '<script>',
    '123word',
    '../etc/passwd',
    'a'.repeat(49),
    ''
  ]) {
    assert.deepEqual(resolveWorldSurfacePath('word-master', { word: badWord }), {
      ok: true,
      surface: 'word-master',
      path: '/chat/vocabulary'
    });
  }
  assert.deepEqual(resolveWorldSurfacePath('monster-den'), {
    ok: true,
    surface: 'monster-den',
    path: '/chat/vocabulary?tab=den'
  });
  assert.deepEqual(
    resolveWorldSurfacePath('monster-den', {
      section: 'escaped',
      wordId: 42
    }),
    {
      ok: true,
      surface: 'monster-den',
      path: '/chat/vocabulary?tab=den&section=escaped&wordId=42'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('monster-den', {
      section: 'invalid',
      wordId: -5
    }),
    {
      ok: true,
      surface: 'monster-den',
      path: '/chat/vocabulary?tab=den'
    }
  );
  assert.deepEqual(
    resolveWorldSurfacePath('monster-den', {
      section: 'waiting',
      wordId: true
    }),
    {
      ok: true,
      surface: 'monster-den',
      path: '/chat/vocabulary?tab=den&section=waiting'
    }
  );
});

test('resolveWorldSurfaceAction resolves modals, board games, routes, and rejects unknown surfaces', () => {
  assert.deepEqual(resolveWorldSurfaceAction('chess-puzzles'), {
    ok: true,
    kind: 'modal',
    surface: 'chess-puzzles',
    modal: 'chess-puzzles'
  });
  assert.deepEqual(resolveWorldSurfaceAction('wordle'), {
    ok: true,
    kind: 'modal',
    surface: 'wordle',
    modal: 'wordle'
  });
  assert.deepEqual(
    resolveWorldSurfaceAction('chess', {
      channelId: 123,
      pathId: 1000123,
      partnerId: 42,
      partnerUsername: 'Alice'
    }),
    {
      ok: true,
      kind: 'board-game',
      surface: 'chess',
      game: 'chess',
      channelId: 123,
      pathId: 1000123,
      partnerId: 42,
      partnerUsername: 'Alice'
    }
  );
  assert.deepEqual(
    resolveWorldSurfaceAction('omok', {
      channelId: -1,
      pathId: 'abc',
      partnerId: '77',
      partnerUsername: 'Bob\nEvil'
    }),
    {
      ok: true,
      kind: 'board-game',
      surface: 'omok',
      game: 'omok',
      partnerId: 77
    }
  );
  assert.deepEqual(resolveWorldSurfaceAction('math-lab'), {
    ok: true,
    kind: 'route',
    surface: 'math-lab',
    path: '/app/2460'
  });

  const rejected = resolveWorldSurfaceAction('unknown-surface');
  assert.equal(rejected.ok, false);
  if (!rejected.ok) {
    assert.equal(rejected.code, 'INVALID_WORLD_SURFACE');
  }
});

test('worldModalBridge dispatches requests only when a host subscriber is attached', () => {
  const bridge = createWorldModalBridge();
  assert.equal(bridge.hasListener(), false);
  assert.equal(bridge.dispatch({ type: 'wordle' }), false);

  const received: unknown[] = [];
  const unsubscribe = bridge.subscribe((req) => {
    received.push(req);
    return true;
  });
  assert.equal(bridge.hasListener(), true);
  assert.equal(bridge.dispatch({ type: 'chess-puzzles' }), true);
  assert.equal(bridge.dispatch({ type: 'wordle' }), true);
  assert.equal(
    bridge.dispatch({
      type: 'open-board-game',
      game: 'omok',
      channelId: 88,
      pathId: 1000088
    }),
    true
  );

  assert.deepEqual(received, [
    { type: 'chess-puzzles' },
    { type: 'wordle' },
    {
      type: 'open-board-game',
      game: 'omok',
      channelId: 88,
      pathId: 1000088
    }
  ]);

  unsubscribe();
  assert.equal(bridge.hasListener(), false);
  assert.equal(bridge.dispatch({ type: 'wordle' }), false);
});
