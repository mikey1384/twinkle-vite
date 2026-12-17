import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getBasePageTitle } from '../src/helpers/pageTitles';
import { analyticsRoute } from '../src/helpers/analyticsRoutes';
import {
  getContentPanelCommentActionLabel,
  isContentPanelRecommendActionEnabled,
  isContentPanelRewardActionSupported
} from '../src/helpers/contentActionAvailability';
import { getNotificationContentTypeLabel } from '../src/components/Notification/notificationLabels';
import { getHomeFeedContentPath } from '../src/containers/Home/Stories/FeedCard/helpers/navigation';
import { askIdeasFor } from '../src/containers/App/AssistantDock/askIdeas';
import {
  getSpotlightItemTargetPath,
  isCelebrationMomentItem
} from '../src/containers/Home/Stories/Featured/spotlightHighlights';

test('pageTitles and analyticsRoutes classify /moments/:momentId as Spotlight Moment', () => {
  assert.equal(getBasePageTitle('/moments/123'), 'Spotlight Moment | Twinkle');
  const route = analyticsRoute('/moments/123', 'https://www.twin-kle.com');
  assert.equal(route.quiet, false);
  assert.equal(route.page_path, '/moments/detail');
  assert.equal(route.content_group, 'moments');
});

test('content actions, notifications, feed paths, and assistant ideas support spotlightMoment', () => {
  assert.equal(
    getHomeFeedContentPath({ contentId: 42, contentType: 'spotlightMoment' }),
    '/moments/42'
  );
  assert.equal(
    getNotificationContentTypeLabel({ contentType: 'spotlightMoment' }),
    'Spotlight moment'
  );
  assert.equal(getContentPanelCommentActionLabel('spotlightMoment'), 'Comment');
  assert.equal(
    isContentPanelRecommendActionEnabled({ contentType: 'spotlightMoment' }),
    true
  );
  assert.equal(isContentPanelRewardActionSupported('spotlightMoment'), false);
  assert.ok(askIdeasFor({ kind: 'spotlightMoment' }).length > 0);
});

test('isCelebrationMomentItem and getSpotlightItemTargetPath support rolling-deploy momentPath with legacy path fallback', () => {
  const arenaMoment = {
    contentType: 'moment',
    isCelebrationMoment: true,
    path: '/arena',
    momentPath: '/moments/10'
  };
  assert.equal(isCelebrationMomentItem(arenaMoment), true);
  assert.equal(getSpotlightItemTargetPath(arenaMoment), '/moments/10');
  assert.equal(
    getSpotlightItemTargetPath({ path: '/arena' }),
    '/arena'
  );
  assert.equal(
    isCelebrationMomentItem({
      contentType: 'moment',
      path: '/moments/11'
    }),
    true
  );
  assert.equal(
    isCelebrationMomentItem({
      contentType: 'moment',
      category: 'ai_card',
      path: '/ai-card-summons/77'
    }),
    false
  );
  assert.equal(
    getSpotlightItemTargetPath({ path: '/ai-card-summons/77' }),
    '/ai-card-summons/77'
  );
  assert.equal(
    isCelebrationMomentItem({
      contentType: 'moment',
      category: 'build_milestone',
      path: '/app/42?moment=1'
    }),
    false
  );
  assert.equal(
    isCelebrationMomentItem({
      contentType: 'subject',
      path: '/subjects/9'
    }),
    false
  );
});

test('App routes, ContentPage, ContentLink, ContentPanel, and Spotlight wire /moments/:contentId cleanly', () => {
  const read = (rel: string) =>
    readFileSync(path.resolve(process.cwd(), rel), 'utf8');

  assert.match(read('src/containers/App/index.tsx'), /path="\/moments\/:contentId"/);
  assert.match(read('src/containers/ContentPage.tsx'), /rawContentType === 'moment'/);
  assert.match(read('src/components/ContentLink.tsx'), /contentType === 'spotlightMoment'[\s\S]*result = 'moments'/);
  assert.match(read('src/components/ContentPanel/Body/BottomInterface.tsx'), /contentType === 'spotlightMoment'\) return `\/moments\/\$\{contentId\}`/);
  assert.match(read('src/components/ContentPanel/Body/index.tsx'), /contentType === 'spotlightMoment'\s*\?\s*'Spotlight moment'/);
  assert.match(read('src/components/ContentPanel/Body/MainContent/ContentDisplay/Content.tsx'), /case 'spotlightMoment':[\s\S]*<SpotlightMomentCard/);

  const spotlightSrc = read('src/containers/Home/Stories/Featured/Spotlight.tsx');
  assert.match(spotlightSrc, /data-testid="spotlight-like-button"/);
  assert.match(spotlightSrc, /data-testid="spotlight-comment-link"/);
  assert.match(spotlightSrc, /normalizedPath\.startsWith\('\/moments\/'\)/);
  assert.match(spotlightSrc, /normalizedPath\.startsWith\('\/ai-card-summons\/'\)/);
});
