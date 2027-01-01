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
  NEWSPAPER_TOP_ANCHOR_ID,
  newspaperArrival,
  newspaperEditionKey,
  newspaperQuoteAnchorId,
  newspaperStoryAnchorId,
  getStoryPicture,
  normalizeNewspaperEdition,
  parseStoryTarget,
  requestedNewspaperEdition
} from '../src/containers/Newspaper/helpers';
import exploreReducer from '../src/contexts/Explore/reducer';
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
      open_mode: 'route'
    }),
    {
      page_key: 'front',
      story_category: 'subject',
      open_mode: 'route'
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
    path: '/daily-reflections/8786',
    isPost: true
  });
  assert.deepEqual(parseStoryTarget('/subjects/1234'), {
    path: '/subjects/1234',
    isPost: true
  });
  assert.deepEqual(parseStoryTarget('/app/363'), {
    path: '/app/363',
    isPost: false
  });
});

test('a story shows its attached picture, or else the first one in its text', () => {
  const cdn = 'https://d3jvoamd2k4p0s.cloudfront.net/attachments';
  const summary = `![Santa waving](${cdn}/embed/a-b/1-x.jpg)\n\nThe hunt opens tonight. ![two](${cdn}/2.png)`;
  assert.deepEqual(getStoryPicture({ attachment: null, summary }), { url: `${cdn}/embed/a-b/1-x.jpg`, kind: 'photo' });
  assert.deepEqual(
    getStoryPicture({ attachment: { isImage: true, url: `${cdn}/3.png`, kind: 'ai_card' }, summary }),
    { url: `${cdn}/3.png`, kind: 'ai_card' }
  );
  for (const text of [
    'No picture',
    '![](https://www.twin-kle.com/app/363)',
    '![](https://example.com/a.jpg)',
    `[a link](${cdn}/4.jpg)`
  ]) {
    assert.equal(getStoryPicture({ attachment: null, summary: text }), null);
  }
  assert.equal(getStoryPicture(null), null);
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
    path: '/subjects/1234',
    isPost: true
  });
});

test('a link that names a newspaper story opens the paper at that story', () => {
  const story = (eventKey: string, x: any = {}) => ({
    eventKey,
    headline: eventKey,
    url: '/subjects/1',
    ...x
  });
  const edition = normalizeNewspaperEdition({
    id: 1,
    dayIndex: 5,
    edition: {
      pages: [
        { key: 'front', lead: story('subject:1'), stories: [story('subject:2')] },
        {
          key: 'community',
          stories: [
            story('subject:3', { author: { userId: 7, username: 'turtle' } }),
            story('subject:4', {
              comments: [
                { id: 8, userId: 9, username: 'ben', content: 'Hi' },
                { id: 9, userId: 7, username: 'turtle', content: 'Me too' }
              ]
            })
          ]
        }
      ]
    }
  });
  const viewer = { userId: 7, username: 'turtle' };
  const at = (search: string, who: any = viewer) =>
    newspaperArrival(edition, search, who)?.primaryId;

  assert.equal(at(''), undefined);
  assert.equal(at('?page=community'), undefined);
  assert.equal(newspaperArrival(null, '?story=subject:2', viewer), null);
  assert.equal(at('?page=front&story=subject%3A2'), newspaperStoryAnchorId('subject:2'));
  assert.equal(at('?page=community&focus=featured'), newspaperStoryAnchorId('subject:3'));
  assert.equal(at('?page=community&focus=quoted'), newspaperQuoteAnchorId('subject:4', 9));
  // Not in this edition, or not this reader's: the top of the paper.
  assert.equal(at('?page=front&story=subject%3A99'), NEWSPAPER_TOP_ANCHOR_ID);
  assert.equal(at('?page=community&focus=featured', { userId: 1 }), NEWSPAPER_TOP_ANCHOR_ID);
});

test('viewed newspaper editions are kept by viewer, day and run', () => {
  const key = (path: string, search = '') => {
    const { dayIndex, revision } = requestedNewspaperEdition(path, search);
    return newspaperEditionKey(dayIndex, revision);
  };
  assert.equal(
    new Set([
      key('/newspaper'),
      key('/newspaper/5'),
      key('/newspaper/5', '?revision=1'),
      key('/newspaper/5', '?revision=2'),
      key('/newspaper/6')
    ]).size,
    5
  );
  assert.equal(key('/newspaper/5', '?page=front&story=subject:1'), key('/newspaper/5'));

  let state: any = {};
  const save = (viewerId: number, key: string, page: any) => {
    state = exploreReducer(state, {
      type: 'SAVE_NEWSPAPER_EDITION',
      viewerId,
      key,
      page
    });
  };
  save(7, 'a', { edition: null, poll: 1 });
  save(7, 'a', { poll: 2 });
  assert.deepEqual(state.newspaper.editions.a, {
    edition: null,
    poll: 2
  });
  for (const next of ['b', 'c', 'd', 'e']) save(7, next, { edition: null });
  assert.deepEqual(Object.keys(state.newspaper.editions), ['b', 'c', 'd', 'e']);
  // A vote that lands after its paper is gone, or for another account, is dropped.
  const kept = state;
  save(7, 'a', { poll: 3 });
  save(8, 'a', { poll: 3 });
  assert.equal(state, kept);
  // Another account starts with nothing of this one's.
  save(8, 'a', { edition: null });
  assert.deepEqual(state.newspaper, {
    viewerId: 8,
    editions: { a: { edition: null } }
  });
});

test('link-only announcements keep the embed and channel while hiding markup in headings', () => {
  const embed = '![](https://www.twin-kle.com/subjects/37717)';
  const source = {
    category: 'announcement',
    eventKey: 'announcement:55',
    url: '/chat/123/announcements',
    headline: embed,
    summary: embed
  };
  for (const doc of [
    { pages: [{ key: 'front', announcements: [source] }] },
    { announcements: [source] }
  ]) {
    const item = normalizeNewspaperEdition(doc)?.pages[0].announcements[0];
    assert.equal(item?.headline, 'Shared on Twinkle');
    assert.equal(item.announcementSubjectId, 37717);
    assert.equal(item.url, source.url);
    assert.equal(item.summary, embed);
    assert.equal(item.key, source.eventKey);
    assert.equal(source.headline, embed);
  }
  for (const href of [
    'https://other.example/subjects/37717',
    '//other.example/subjects/37717',
    '/subjects/0',
    '/subjects/9007199254740993',
    '/subjects/1/more'
  ]) {
    const headline = `![](${href})`;
    const item = normalizeNewspaperEdition({
      announcements: [{ ...source, headline, summary: headline }]
    })?.pages[0].announcements[0];
    assert.equal(item?.headline, 'Shared on Twinkle');
    assert.equal(item.announcementSubjectId, undefined);
  }
  const ordinary = normalizeNewspaperEdition({
    announcements: [{ ...source, headline: 'See the highlights!' }]
  })?.pages[0].announcements[0];
  assert.equal(ordinary?.headline, 'See the highlights!');
  assert.equal(ordinary.announcementSubjectId, undefined);
});
