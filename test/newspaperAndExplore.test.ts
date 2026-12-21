import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXPLORE_TABS,
  getExploreSubpage,
  isExploreCategoryPath
} from '../src/helpers/exploreNav';
import {
  isNewspaperPath,
  newspaperRedirectPath,
  parseNewspaperPath,
  resolveNewspaperNotificationTarget
} from '../src/helpers/newspaperLinks';
import {
  analyticsEventSchemas,
  GA4_RESERVED_ATTRIBUTION_KEYS,
  validateEvent
} from '../src/helpers/analyticsEvents';
import {
  FEATURE_HEALTH_CLIENT_EVENTS,
  isAllowedFeatureHealthEvent
} from '../src/helpers/featureHealthBeacon';
import {
  buildEditionShareText,
  findViewerMentions,
  normalizeNewspaperEdition,
  parseStoryTarget
} from '../src/containers/Newspaper/helpers';
import { getSpotlightItemTargetPath } from '../src/containers/Home/Stories/Featured/spotlightHighlights';
import { getHomeFeedContentPath } from '../src/containers/Home/Stories/FeedCard/helpers/navigation';
import {
  isContentPanelRecommendActionEnabled,
  isHomeFeedRecommendActionSupported
} from '../src/helpers/contentActionAvailability';

test('EXPLORE_TABS matches locked order and getExploreSubpage resolves /newspaper/:dayIndex', () => {
  assert.deepEqual(
    EXPLORE_TABS.map((t) => t.label),
    [
      'Discover',
      'Newspaper',
      'AI Cards',
      'Trade',
      'Subjects',
      'Videos',
      'Links',
      'Reflections'
    ]
  );
  assert.equal(getExploreSubpage('/newspaper')?.key, 'newspaper');
  assert.equal(getExploreSubpage('/newspaper/142')?.key, 'newspaper');
  assert.equal(getExploreSubpage('/newspaper/142?revision=2')?.key, 'newspaper');
  assert.equal(isExploreCategoryPath('/newspaper/142'), true);
  assert.equal(getExploreSubpage('/explore'), undefined);
});

test('a newspaper credit keeps its exact printed story when the link is shared', () => {
  const base = '/newspaper/1814?revision=2&page=front';
  for (const story of ['subject:37611', 'daily-reflection:8786']) {
    const path = `${base}&story=${encodeURIComponent(story)}`;
    assert.equal(parseNewspaperPath(path)?.canonicalPath, path);
  }
  for (const story of ['comment:12', 'subject:0', 'subject:8#bad']) {
    const path = `${base}&story=${encodeURIComponent(story)}`;
    assert.equal(parseNewspaperPath(path)?.canonicalPath, base);
  }
});

test('newspaperLinks handles /newspaper, /app/1929 redirects, and never touches /build/1929', () => {
  assert.equal(isNewspaperPath('/newspaper'), true);
  assert.equal(isNewspaperPath('/newspaper/142?revision=2&page=community'), true);
  assert.equal(isNewspaperPath('https://www.twin-kle.com/app/1929?edition=142'), true);
  assert.equal(isNewspaperPath('/build/1929'), false);
  assert.equal(isNewspaperPath('/app/363'), false);

  const parsed = parseNewspaperPath(
    'https://www.twin-kle.com/app/1929?edition=142&revision=2&page=community'
  );
  assert.ok(parsed);
  assert.equal(parsed.dayIndex, 142);
  assert.equal(parsed.revision, 2);
  assert.equal(parsed.page, 'community');
  assert.equal(parsed.isLegacyApp1929, true);
  assert.equal(parsed.canonicalPath, '/newspaper/142?revision=2&page=community');

  const redirect = newspaperRedirectPath('/app/1929', '?notificationId=9876', {
    buildLaunchTarget: {
      view: 'edition',
      dayIndex: 142,
      pageKey: 'front',
      focusFeaturedStory: true
    }
  });
  assert.ok(redirect);
  assert.equal(
    redirect.to,
    '/newspaper/142?page=front&focus=featured&notificationId=9876'
  );
  assert.equal(newspaperRedirectPath('/build/1929', ''), null);
  assert.equal(newspaperRedirectPath('/app/363', ''), null);

  assert.equal(
    resolveNewspaperNotificationTarget({
      notificationId: 55,
      launchTarget: { dayIndex: 140, pageKey: 'community', focusQuotedComment: true }
    }),
    '/newspaper/140?page=community&focus=quoted&notificationId=55'
  );
});

test('analyticsEvents schemas avoid GA4_RESERVED_ATTRIBUTION_KEYS and validate new Explore/Newspaper events', () => {
  for (const [eventName, schema] of Object.entries(analyticsEventSchemas)) {
    for (const key of Object.keys(schema)) {
      assert.equal(
        GA4_RESERVED_ATTRIBUTION_KEYS.has(key),
        false,
        `${eventName}.${key} collides with GA4_RESERVED_ATTRIBUTION_KEYS`
      );
    }
  }

  assert.deepEqual(
    validateEvent('discover_select', {
      shelf: 'newspaper_hero',
      action: 'cta',
      tab: 'read_today',
      content_type: 'newspaper'
    }),
    {
      shelf: 'newspaper_hero',
      action: 'cta',
      tab: 'read_today',
      content_type: 'newspaper'
    }
  );
  assert.deepEqual(
    validateEvent('explore_navigate', {
      tab: 'newspaper',
      entry_surface: 'hero'
    }),
    { tab: 'newspaper', entry_surface: 'hero' }
  );
  assert.deepEqual(
    validateEvent('newspaper_read', {
      day_index: 142,
      is_today: true,
      revision_number: 2,
      page_key: 'front',
      entry_surface: 'discover_hero'
    }),
    {
      day_index: 142,
      is_today: true,
      revision_number: 2,
      page_key: 'front',
      entry_surface: 'discover_hero'
    }
  );
  assert.deepEqual(
    validateEvent('newspaper_story_open', {
      page_key: 'front',
      story_category: 'subject',
      open_mode: 'drawer'
    }),
    {
      page_key: 'front',
      story_category: 'subject',
      open_mode: 'drawer'
    }
  );
  assert.deepEqual(
    validateEvent('newspaper_archive_open', {
      action: 'open_drawer',
      day_index: 142
    }),
    { action: 'open_drawer', day_index: 142 }
  );
});

test('featureHealthBeacon allowlists explore_engagement outcomes', () => {
  assert.equal(FEATURE_HEALTH_CLIENT_EVENTS.explore_engagement.length, 8);
  for (const outcome of [
    'tab_view',
    'hero_click',
    'shelf_open',
    'see_all',
    'carousel_scroll',
    'subtab_switch',
    'search_submit',
    'newspaper_action'
  ]) {
    assert.equal(isAllowedFeatureHealthEvent('explore_engagement', outcome), true);
  }
  assert.equal(isAllowedFeatureHealthEvent('explore_engagement', 'unknown'), false);
});

test('Newspaper helpers normalize editions, find viewer mentions, build share text, and route story targets', () => {
  const edition = normalizeNewspaperEdition({
    id: 77,
    dayIndex: 142,
    revisionNumber: 2,
    revisionCount: 2,
    edition: {
      dateKey: '2026-12-18',
      masthead: { headline: 'Big Winter Showcase', deck: 'Busy day across Twinkle.' },
      pages: [
        {
          key: 'front',
          lead: {
            eventKey: 'evt-1',
            category: 'subject',
            headline: 'Build Jam Opens',
            summary: 'Check it out!',
            url: '/subjects/1234',
            author: { userId: 42, username: 'alice' },
            comments: [{ id: 9, userId: 55, username: 'bob', content: 'Awesome!' }]
          },
          stories: []
        }
      ]
    }
  });
  assert.ok(edition);
  assert.equal(edition.id, 77);
  assert.equal(edition.pages.length, 1);

  const aliceMentions = findViewerMentions(edition, { userId: 42, username: 'alice' });
  assert.equal(aliceMentions.storyCount, 1);
  assert.equal(aliceMentions.commentCount, 0);
  assert.equal(aliceMentions.firstMatch?.storyKey, 'evt-1');

  const bobMentions = findViewerMentions(edition, { userId: 55, username: 'bob' });
  assert.equal(bobMentions.commentCount, 1);

  const shareText = buildEditionShareText(edition);
  assert.match(shareText, /Big Winter Showcase/);
  assert.match(shareText, /@alice/);
  assert.match(shareText, /!\[\]\(https:\/\/www\.twin-kle\.com\/newspaper\/142\)/);

  assert.equal(parseStoryTarget('/'), null);
  assert.equal(parseStoryTarget('https://www.twin-kle.com/'), null);
  assert.deepEqual(parseStoryTarget('/daily-reflections/8786'), {
    mode: 'drawer',
    contentType: 'dailyReflection',
    contentId: 8786,
    path: '/daily-reflections/8786'
  });
  assert.deepEqual(parseStoryTarget('/subjects/1234'), {
    mode: 'drawer',
    contentType: 'subject',
    contentId: 1234,
    path: '/subjects/1234'
  });
  assert.deepEqual(parseStoryTarget('/app/363'), {
    mode: 'route',
    path: '/app/363'
  });
});

test('getSpotlightItemTargetPath prefers nativePath over momentPath and legacy path', () => {
  assert.equal(
    getSpotlightItemTargetPath({
      path: '/app/1929?edition=142&revision=2',
      nativePath: '/newspaper/142?revision=2'
    }),
    '/newspaper/142?revision=2'
  );
  assert.equal(
    getSpotlightItemTargetPath({
      path: '/app/1929?edition=142'
    }),
    '/app/1929?edition=142'
  );
});

test('P0-2, P1-4, P2-11: newspaperEdition routes by dayIndex/deepPath, disables Recommend, and validates story hostnames', () => {
  assert.equal(
    getHomeFeedContentPath({
      contentId: 77,
      contentType: 'newspaperEdition',
      dayIndex: 142
    }),
    '/newspaper/142'
  );
  assert.equal(
    getHomeFeedContentPath({
      contentId: 77,
      contentType: 'newspaperEdition',
      deepPath: '/newspaper/142?revision=2'
    }),
    '/newspaper/142?revision=2'
  );
  assert.equal(
    getHomeFeedContentPath({
      contentId: 77,
      contentType: 'newspaperEdition'
    }),
    '/newspaper'
  );

  assert.equal(isHomeFeedRecommendActionSupported('newspaperEdition'), false);
  assert.equal(
    isContentPanelRecommendActionEnabled({ contentType: 'newspaperEdition' }),
    false
  );

  assert.equal(parseStoryTarget('https://evil.example/subjects/1234'), null);
  assert.deepEqual(parseStoryTarget('https://www.twin-kle.com/subjects/1234'), {
    mode: 'drawer',
    contentType: 'subject',
    contentId: 1234,
    path: '/subjects/1234'
  });
});
