import assert from 'node:assert/strict';
import test from 'node:test';
import {
  analyticsRoute,
  analyticsReferrer
} from '../src/helpers/analyticsRoutes';
import { getBasePageTitle } from '../src/helpers/pageTitles';
import {
  getNotificationContentTypeLabel,
  getRecommendationTargetLabel
} from '../src/components/Notification/notificationLabels';

test('picture routes redact IDs, query strings and fragments in GA4 page and referral fields', () => {
  const origin = 'https://www.twin-kle.com';
  const path = '/pictures/39873?caption=school#comments';
  const route = analyticsRoute(path, origin);
  assert.equal(route.page_path, '/pictures/detail');
  assert.equal(route.page_location, origin + '/pictures/detail');
  assert.equal(analyticsReferrer(origin + path, origin), route.page_location);
  assert.equal(getBasePageTitle(path), 'Picture | Twinkle');
});

test('News and Rewards describe a gallery picture consistently', () => {
  assert.equal(
    getNotificationContentTypeLabel({ contentType: 'picture' }),
    'picture'
  );
  assert.equal(
    getRecommendationTargetLabel({ rootType: 'picture' }),
    'picture'
  );
});
