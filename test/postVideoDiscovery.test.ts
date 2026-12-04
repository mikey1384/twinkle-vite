import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearPostVideoDiscoveryRouteState,
  getMatchingPostVideoDiscoveryRouteState,
  getValidNextVideos,
  isPostVideoDiscoveryDismissed,
  markPostVideoDiscoveryDismissed,
  resolvePostVideoEndAction,
  selectPostVideoDiscoveryBuilds,
  shouldTriggerPostVideoDiscoveryOnPause
} from '../src/containers/VideoPage/postVideoDiscoveryState';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    }
  };
}

test('preserves playlist auto-next without showing discovery while homework playlist videos remain', () => {
  const action = resolvePostVideoEndAction({
    videoId: 101,
    playlistId: 2492,
    isContinuing: false,
    nextVideos: [{ videoId: 102 }],
    userId: 55,
    dismissed: false,
    pickRandomIndex: () => 0
  });

  assert.equal(action.navigateTo, '/videos/102?playlist=2492');
  assert.equal(action.routeDiscoveryState, null);
  assert.equal(action.inlineDiscoveryState, null);
});

test('shows playlist_complete discovery card when the final unwatched playlist video finishes', () => {
  const action = resolvePostVideoEndAction({
    videoId: 105,
    playlistId: 2492,
    isContinuing: false,
    nextVideos: [],
    userId: 55,
    dismissed: false
  });

  assert.equal(action.navigateTo, null);
  assert.equal(action.routeDiscoveryState, null);
  assert.deepEqual(action.inlineDiscoveryState, {
    targetVideoId: 105,
    completedVideoId: 105,
    trigger: 'playlist_complete'
  });
});

test('hands off discovery to the paused next video on direct ClassDojo links with nextVideos', () => {
  const action = resolvePostVideoEndAction({
    videoId: 28391,
    playlistId: 0,
    isContinuing: false,
    nextVideos: [{ videoId: 28378 }],
    userId: 55,
    dismissed: false,
    pickRandomIndex: () => 0
  });

  assert.equal(action.navigateTo, '/videos/28378');
  assert.deepEqual(action.routeDiscoveryState, {
    targetVideoId: 28378,
    completedVideoId: 28391,
    trigger: 'ended'
  });
  assert.equal(action.inlineDiscoveryState, null);
});

test('respects dismissal and logged-out state on video end', () => {
  const dismissedAction = resolvePostVideoEndAction({
    videoId: 28391,
    playlistId: 0,
    isContinuing: false,
    nextVideos: [],
    userId: 55,
    dismissed: true
  });
  assert.equal(dismissedAction.inlineDiscoveryState, null);

  const loggedOutAction = resolvePostVideoEndAction({
    videoId: 28391,
    playlistId: 0,
    isContinuing: false,
    nextVideos: [],
    userId: 0,
    dismissed: false
  });
  assert.equal(loggedOutAction.inlineDiscoveryState, null);
});

test('credits-pause trigger never fires during homework playback or unfinished playlists', () => {
  // Never fires before user has played this visit (e.g. mobile auto-pause on init)
  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: false,
      playlistId: 0,
      isContinuing: false,
      hasNextVideos: false,
      currentTime: 580,
      duration: 600,
      reachedMaxWatchDuration: true,
      dismissed: false
    }),
    false
  );

  // Never fires mid-video (e.g. taking notes at 50%)
  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: true,
      playlistId: 0,
      isContinuing: false,
      hasNextVideos: false,
      currentTime: 300,
      duration: 600,
      reachedMaxWatchDuration: false,
      dismissed: false
    }),
    false
  );

  // Never fires mid-playlist when more playlist videos remain
  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: true,
      playlistId: 2492,
      isContinuing: false,
      hasNextVideos: true,
      currentTime: 570,
      duration: 600,
      reachedMaxWatchDuration: true,
      dismissed: false
    }),
    false
  );

  // Fires cleanly when pausing during end credits (>=90%)
  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: true,
      playlistId: 0,
      isContinuing: false,
      hasNextVideos: false,
      currentTime: 545,
      duration: 600,
      reachedMaxWatchDuration: false,
      dismissed: false
    }),
    true
  );

  // Fires when max XP reached and paused past 75%
  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: true,
      playlistId: 2492,
      isContinuing: false,
      hasNextVideos: false,
      currentTime: 460,
      duration: 600,
      reachedMaxWatchDuration: true,
      dismissed: false
    }),
    true
  );
});

test('scopes session dismissal per userId on shared family devices', () => {
  const storage = createMemoryStorage();
  assert.equal(isPostVideoDiscoveryDismissed(101, storage), false);
  markPostVideoDiscoveryDismissed(101, storage);
  assert.equal(isPostVideoDiscoveryDismissed(101, storage), true);
  assert.equal(isPostVideoDiscoveryDismissed(202, storage), false);
});

test('matches and clears postVideoDiscovery route state while preserving sibling keys', () => {
  const routeState = {
    postVideoDiscovery: {
      targetVideoId: 28378,
      completedVideoId: 28391,
      trigger: 'ended'
    },
    otherKey: 'keep-me'
  };

  assert.deepEqual(
    getMatchingPostVideoDiscoveryRouteState({
      videoId: 28378,
      state: routeState
    }),
    routeState.postVideoDiscovery
  );
  assert.equal(
    getMatchingPostVideoDiscoveryRouteState({
      videoId: 99999,
      state: routeState
    }),
    null
  );
  assert.deepEqual(clearPostVideoDiscoveryRouteState(routeState), {
    otherKey: 'keep-me'
  });
  assert.equal(
    clearPostVideoDiscoveryRouteState({
      postVideoDiscovery: routeState.postVideoDiscovery
    }),
    null
  );
});

test('selects up to 3 distinct public builds, excluding self and prioritizing thumbnails', () => {
  const builds = selectPostVideoDiscoveryBuilds({
    trendingBuild: {
      id: 10,
      title: 'My Own Build',
      username: 'kidA',
      userId: 55,
      isPublic: 1,
      thumbnailUrl: 'https://cdn.example/10.jpg'
    },
    topBuilds: [
      {
        id: 11,
        title: 'No Thumb Yet',
        username: 'alice',
        userId: 12,
        isPublic: 1,
        thumbnailUrl: null
      },
      {
        id: 12,
        title: 'Star Hopper',
        username: 'bob',
        userId: 13,
        isPublic: 1,
        thumbnailUrl: 'https://cdn.example/12.jpg'
      },
      {
        id: 13,
        title: 'Private Draft',
        username: 'carol',
        userId: 14,
        isPublic: 0,
        thumbnailUrl: 'https://cdn.example/13.jpg'
      }
    ],
    popularBuilds: [
      {
        id: 12,
        title: 'Star Hopper Duplicate',
        username: 'bob',
        userId: 13,
        isPublic: 1,
        thumbnailUrl: 'https://cdn.example/12.jpg'
      },
      {
        id: 14,
        title: 'Pixel Maze',
        username: 'dan',
        userId: 15,
        isPublic: 1,
        thumbnailUrl: 'https://cdn.example/14.jpg'
      },
      {
        id: 15,
        title: 'Math Quest',
        username: 'eve',
        userId: 16,
        isPublic: 1,
        thumbnailUrl: 'https://cdn.example/15.jpg'
      }
    ],
    excludeUserId: 55,
    limit: 3
  });

  assert.deepEqual(
    builds.map((b) => b.id),
    [12, 14, 15]
  );
  assert.equal(builds[0].username, 'bob');
});

test('guards against stale playlist navVideos and self-loop navigation', () => {
  // Never falsely declare "Playlist complete" when right-menu navVideos have not
  // loaded for the current playlist video yet.
  const unloadedPlaylistEnd = resolvePostVideoEndAction({
    videoId: 201,
    playlistId: 3000,
    isContinuing: false,
    nextVideos: [],
    navVideosReady: false,
    userId: 55,
    dismissed: false
  });
  assert.equal(unloadedPlaylistEnd.navigateTo, null);
  assert.equal(unloadedPlaylistEnd.routeDiscoveryState, null);
  assert.equal(unloadedPlaylistEnd.inlineDiscoveryState, null);

  assert.equal(
    shouldTriggerPostVideoDiscoveryOnPause({
      userId: 55,
      hasPlayed: true,
      playlistId: 3000,
      isContinuing: false,
      hasNextVideos: false,
      navVideosReady: false,
      currentTime: 580,
      duration: 600,
      reachedMaxWatchDuration: true,
      dismissed: false
    }),
    false
  );

  // Filter out current videoId from nextVideos so stale state never self-loops.
  assert.deepEqual(
    getValidNextVideos([{ videoId: 202 }, { videoId: 203 }], 202),
    [{ videoId: 203 }]
  );

  const selfOnlyEnd = resolvePostVideoEndAction({
    videoId: 202,
    playlistId: 3000,
    isContinuing: false,
    nextVideos: [{ videoId: 202 }],
    navVideosReady: true,
    userId: 55,
    dismissed: false
  });
  assert.equal(selfOnlyEnd.navigateTo, null);
  assert.deepEqual(selfOnlyEnd.inlineDiscoveryState, {
    targetVideoId: 202,
    completedVideoId: 202,
    trigger: 'playlist_complete'
  });
});
