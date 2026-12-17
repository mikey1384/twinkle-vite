import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  countHiddenSpotlightHighlights,
  getSpotlightExtraHighlights,
  SPOTLIGHT_MOBILE_VISIBLE_EXTRA_HIGHLIGHTS,
  spotlightHighlightLabel
} from '../src/containers/Home/Stories/Featured/spotlightHighlights';

const highlight = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  contentType: 'moment',
  title: `Highlight ${id}`,
  signalLabel: `${id} plays`,
  path: `/app/9?moment=${id}`,
  timeStamp: 1,
  ...extra
});

test('an app slot shows at most two clean extra highlights', () => {
  const rows = getSpotlightExtraHighlights({
    id: 1,
    contentType: 'build',
    extraHighlights: [
      highlight(1, { contentType: 'build' }), // the lead story again
      highlight(2),
      highlight(2), // duplicate
      highlight(3, { title: '   ' }), // no title
      highlight(4, { path: 'https://example.com' }), // off-site
      highlight(5, { path: '//evil.example' }),
      highlight(6),
      highlight(7)
    ] as any
  });
  assert.deepEqual(rows.map((row) => row.id), [2, 6]);
  assert.deepEqual(getSpotlightExtraHighlights({ id: 1, contentType: 'build' }), []);
  assert.equal(spotlightHighlightLabel(highlight(2) as any), '2 plays');
  assert.equal(
    spotlightHighlightLabel(highlight(2, { signalLabel: '', badgeLabel: 'Book' }) as any),
    'Book'
  );
});

test('Spotlight renders the rows as their own links that never break the rails', () => {
  const source = readFileSync(
    path.resolve(process.cwd(), 'src/containers/Home/Stories/Featured/Spotlight.tsx'),
    'utf8'
  );
  assert.match(source, /const extraHighlights = getSpotlightExtraHighlights\(activeItem\)/);
  assert.match(source, /<Link\s+key=\{`\$\{highlight\.contentType\}:\$\{highlight\.id\}`\}\s+to=\{highlightTargetPath\}/);
  assert.match(source, /event\.stopPropagation\(\);\s*handleOpenHighlight\(highlight, event\)/);
  assert.match(source, /text-overflow: ellipsis;/);
  assert.match(source, /data-has-app-highlights=\{extraHighlights\.length > 0 \|\| undefined\}/);
  // The rows sit between the story link and the meta row, outside the
  // story's own <Link>, so a tap opens the highlight and not the story.
  const storyLinkEnd = source.indexOf('</Link>', source.indexOf('className={bodyLinkClass}'));
  assert.ok(source.indexOf('className={moreFromAppClass}') > storyLinkEnd);
  assert.match(source, /export interface HomeSpotlightItem extends SpotlightAppGrouping/);
});

test('the "+N" pills count every grouped highlight not on screen', () => {
  // A three-item group: the lead plus two rows on desktop, the lead plus one
  // row on phones (CSS hides the second), so the phone pill says +1.
  assert.deepEqual(countHiddenSpotlightHighlights({ groupTotal: 3, shownCount: 2 }), {
    desktop: 0,
    mobile: 1
  });
  assert.deepEqual(countHiddenSpotlightHighlights({ groupTotal: 5, shownCount: 2 }), {
    desktop: 2,
    mobile: 3
  });
  assert.deepEqual(countHiddenSpotlightHighlights({ groupTotal: 2, shownCount: 1 }), {
    desktop: 0,
    mobile: 0
  });
  // an older payload without a group total still counts the hidden row
  assert.deepEqual(countHiddenSpotlightHighlights({ groupTotal: 0, shownCount: 2 }), {
    desktop: 0,
    mobile: 1
  });
  assert.deepEqual(countHiddenSpotlightHighlights({ groupTotal: 0, shownCount: 0 }), {
    desktop: 0,
    mobile: 0
  });

  const source = readFileSync(
    path.join(process.cwd(), 'src/containers/Home/Stories/Featured/Spotlight.tsx'),
    'utf8'
  );
  assert.equal(SPOTLIGHT_MOBILE_VISIBLE_EXTRA_HIGHLIGHTS, 1);
  // phones show one row at a time; the "+N" is its own control, never
  // inside a row's link, and steps to the next received row
  assert.match(source, /> a\[data-mobile-hidden='true'\] \{\s*display: none;/);
  assert.match(source, /data-mobile-hidden=\{\s*index !== mobileVisibleIndex \|\| undefined\s*\}/);
  assert.match(source, /\+\{mobileMoreHighlightCount\}/);
  assert.doesNotMatch(source, /index === 0 && mobileMoreHighlightCount > 0/);
  const links = source.match(/<Link[\s\S]*?<\/Link>/g) || [];
  assert.ok(links.every((link) => !link.includes('mobileMoreHighlightCount')));
});
