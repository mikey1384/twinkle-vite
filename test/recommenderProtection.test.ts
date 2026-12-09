import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { getCommentActionPermissions } from '../src/components/Comments/permissions';
import {
  getViewerActualHierarchyLevel,
  isProtectedByHigherRecommender,
  isRecommenderProtectedContentType,
  resolveMaxRecommenderLevel
} from '../src/helpers/contentPermissions';

const level = getViewerActualHierarchyLevel;

test('hierarchy: admin > headmaster > headteacher == supermod', () => {
  const supermod = level({ id: 40, userType: 'supermod', level: 2 });
  const headteacher = level({ id: 41, userType: 'headteacher', level: 3 });
  const headmaster = level({ id: 42, userType: 'headmaster', level: 3 });
  const admin = level({ id: 43, userType: 'admin', level: 4 });
  assert.equal(supermod, 7);
  assert.equal(headteacher, 7);
  assert.equal(headmaster, 9);
  assert.equal(admin, 11);
  assert.ok(admin > headmaster && headmaster > headteacher);
  assert.equal(level({ id: 5, level: 6 }), 11, 'Mikey');
  assert.equal(level({ id: 263, level: 2 }), 11, 'programmer');
  assert.equal(level({ id: 44, managementLevel: 3, level: 2 }), 11);
  assert.equal(level({ id: 45, userType: 'webmaster' }), 11);
  assert.equal(level({ id: 46, level: 4 }), 4, 'members keep their level');
  assert.equal(level(null), 0);
});

test('the session-reported level wins over the fallback', () => {
  assert.equal(level({ id: 40, userType: 'supermod', actualUserHierarchyLevel: 7 }), 7);
  assert.equal(level({ id: 46, level: 2, actualUserHierarchyLevel: 9 }), 9);
  assert.equal(level({ id: 46, level: 2, actualUserHierarchyLevel: 0 }), 2);
});

test('protection holds only above the viewer', () => {
  assert.equal(isProtectedByHigherRecommender({ maxRecommenderLevel: 9, viewerHierarchyLevel: 7 }), true);
  assert.equal(isProtectedByHigherRecommender({ maxRecommenderLevel: 7, viewerHierarchyLevel: 7 }), false);
  assert.equal(isProtectedByHigherRecommender({ maxRecommenderLevel: 0, viewerHierarchyLevel: 0 }), false);
  assert.equal(isProtectedByHigherRecommender({}), false);
});

test('live recommendation levels decide the max; the field covers the rest', () => {
  assert.equal(resolveMaxRecommenderLevel({ maxRecommenderLevel: 9, recommendations: [{ actualUserHierarchyLevel: 3 }] }), 3,
    'a higher pick taken back no longer protects');
  assert.equal(resolveMaxRecommenderLevel({ maxRecommenderLevel: 9, recommendations: [{}] }), 9);
  assert.equal(resolveMaxRecommenderLevel({ maxRecommenderLevel: 2, recommendations: [{ actualUserHierarchyLevel: 11 }, {}] }), 11);
  assert.equal(resolveMaxRecommenderLevel({ maxRecommenderLevel: 7 }), 7);
  assert.equal(resolveMaxRecommenderLevel({ maxRecommenderLevel: 7, recommendations: [] }), 7);
  assert.equal(isRecommenderProtectedContentType('subject'), true);
  assert.equal(isRecommenderProtectedContentType('dailyReflection'), false);
});

test('a higher recommender blocks lower moderators, never the author (12-09)', () => {
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: false, canEdit: false, uploaderId: 12, uploaderLevel: 1, userId: 12, userLevel: 1,
      maxRecommenderLevel: 7, viewerHierarchyLevel: 1
    }),
    { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: true },
    'the author keeps Edit and Delete under a higher pick'
  );
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: true, canEdit: true, uploaderId: 12, uploaderLevel: 1, userId: 40, userLevel: 7,
      maxRecommenderLevel: 9, viewerHierarchyLevel: 7
    }),
    { userCanDeleteThis: false, userCanEditThis: false, userIsUploader: false },
    'a supermod cannot override a headmaster pick'
  );
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: true, canEdit: true, uploaderId: 12, uploaderLevel: 1, userId: 43, userLevel: 4,
      maxRecommenderLevel: 9, viewerHierarchyLevel: 11
    }),
    { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: false },
    'an admin outranks a headmaster pick'
  );
  assert.deepEqual(
    getCommentActionPermissions({
      canDelete: false, canEdit: false, uploaderId: 12, uploaderLevel: 1, userId: 12, userLevel: 7,
      maxRecommenderLevel: 7, viewerHierarchyLevel: 7
    }),
    { userCanDeleteThis: true, userCanEditThis: true, userIsUploader: true },
    'an equal-level pick does not lock its author'
  );
});

test('every edit/delete surface reads the recommender protection', () => {
  const root = path.resolve(import.meta.dirname ?? path.dirname(new URL(import.meta.url).pathname), '..');
  const read = (file: string) => readFileSync(path.join(root, file), 'utf8');
  for (const file of [
    'src/components/Comments/Container/Comment.tsx',
    'src/components/Comments/Container/PinnedComment/Comment.tsx',
    'src/components/Comments/Container/Replies/Reply.tsx',
    'src/components/Comments/Container/Searched/Comment.tsx',
    'src/components/ContentPanel/TargetContent/Comment.tsx'
  ]) {
    const source = read(file);
    assert.match(source, /viewerHierarchyLevel/, file);
    assert.match(source, /resolveMaxRecommenderLevel\(/, file);
  }
  for (const file of [
    'src/components/ContentPanel/Body/BottomInterface.tsx',
    'src/components/Subjects/SubjectPanel.tsx'
  ]) {
    assert.match(read(file), /useRecommenderProtection\(/, file);
  }
  const reducer = read('src/contexts/Content/reducer.ts');
  assert.match(reducer, /maxRecommenderLevel: action\.maxRecommenderLevel/);
  const recommend = read('src/components/ContentActions/useRecommendAction.ts');
  assert.equal((recommend.match(/maxRecommenderLevel: res(?:ponse)?\.maxRecommenderLevel/g) || []).length, 2);
});
