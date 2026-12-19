import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveWorldSurfacePath } from '../src/containers/Build/PreviewPanel/helpers/worldSurfaceNavigation';
import { parseBuildRuntimeDeepLinkSearch } from '../src/containers/Build/Runtime/helpers/deepLinkQuery';
import { hostSupportsFeature } from '../src/containers/Build/PreviewPanel/helpers/hostReload';
import {
  isForegroundOnlyPreviewRequestType,
  isMutatingPreviewRequestType
} from '../src/containers/Build/PreviewPanel/helpers/previewRequestPolicy';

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
});
